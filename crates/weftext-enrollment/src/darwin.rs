use std::ffi::c_void;
use std::fs::File;
use std::io;
use std::mem::{MaybeUninit, size_of};
use std::os::fd::AsRawFd;
use std::os::unix::fs::MetadataExt;

mod placement;
pub use placement::{
    DarwinApfsPrivatePublicationError, DarwinApfsPrivateWriter, DarwinApfsProfileDirectory,
    DarwinApfsReadDirectory, DarwinApfsReadLeaf, DarwinApfsReadLease, DarwinApfsWriteQualification,
};

#[cfg(all(test, target_os = "macos"))]
mod private_profile_probe;

const ATTRIBUTE_HEADER: usize = size_of::<u32>() + size_of::<libc::attribute_set_t>();
const VOLUME_UUID_OFFSET: usize = ATTRIBUTE_HEADER + size_of::<libc::vol_capabilities_attr_t>();
const ACL_TYPE_EXTENDED: libc::c_int = 0x00000100; // Darwin <sys/acl.h>

unsafe extern "C" {
    fn acl_get_fd_np(fd: libc::c_int, acl_type: libc::c_int) -> *mut c_void;
    fn acl_free(acl: *mut c_void) -> libc::c_int;
}

fn require_absent_acl(file: &File) -> io::Result<()> {
    // SAFETY: Darwin libc takes a live descriptor and returns owned storage.
    let acl = unsafe { acl_get_fd_np(file.as_raw_fd(), ACL_TYPE_EXTENDED) };
    if !acl.is_null() {
        // SAFETY: exactly one release of the non-null ACL from libc.
        if unsafe { acl_free(acl) } != 0 {
            return Err(io::Error::last_os_error());
        }
        return Err(io::Error::new(
            io::ErrorKind::PermissionDenied,
            "extended APFS ACL is present",
        ));
    }
    let error = io::Error::last_os_error();
    if error.raw_os_error() == Some(libc::ENOENT) {
        return Ok(());
    }
    Err(error)
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum DarwinApfsDescriptorKind {
    Directory,
    RegularFile,
}

/// Native object coordinates observed through one already-open Apple descriptor.
/// This value carries neither namespace placement nor write or persistence authority.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct DarwinApfsReadIdentity {
    pub volume_uuid: [u8; 16],
    pub object_id: u64,
    pub kind: DarwinApfsDescriptorKind,
}

/// Physical identity from an APFS volume that advertises non-recycled IDs.
/// Serialized identities are observations to compare after reopening the exact
/// object. They confer no authority on their own.
#[derive(Clone, Copy, Debug, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct DarwinApfsPersistentIdentity {
    volume_uuid: [u8; 16],
    object_id: u64,
}

struct DescriptorObservation {
    identity: DarwinApfsReadIdentity,
    format_capabilities: u32,
    interface_capabilities: u32,
    mount_flags: u32,
}

fn qualify_apfs_exclusive_rename(file: &File) -> io::Result<()> {
    let observed = observe_apfs_descriptor(file, libc::O_RDONLY)?;
    if observed.interface_capabilities & libc::VOL_CAP_INT_RENAME_EXCL == 0 {
        return Err(io::Error::new(
            io::ErrorKind::Unsupported,
            "APFS volume did not advertise exclusive rename",
        ));
    }
    Ok(())
}

/// Qualifies a read-only directory or singly linked regular file on actual APFS.
/// The caller retains its original descriptor and the duty to qualify its placement.
pub fn qualify_apfs_read_descriptor(file: &File) -> io::Result<DarwinApfsReadIdentity> {
    Ok(observe_apfs_descriptor(file, libc::O_RDONLY)?.identity)
}

fn qualify_apfs_persistent_identity(
    file: &File,
    access: libc::c_int,
    original: DarwinApfsReadIdentity,
) -> io::Result<DarwinApfsPersistentIdentity> {
    let observed = observe_apfs_descriptor(file, access)?;
    if observed.identity != original {
        return Err(io::Error::new(
            io::ErrorKind::InvalidData,
            "APFS file identity changed during qualification",
        ));
    }
    // XNU documents PATH_FROM_ID as implying persistent, non-recycled object IDs.
    // ATTR_CMN_FILEID alone only identifies an object on the mounted volume.
    if observed.format_capabilities & libc::VOL_CAP_FMT_PATH_FROM_ID == 0 {
        return Err(io::Error::new(
            io::ErrorKind::Unsupported,
            "APFS volume did not advertise persistent non-recycled object IDs",
        ));
    }
    if observed.mount_flags & libc::MNT_LOCAL as u32 == 0
        || observed.mount_flags & libc::MNT_RDONLY as u32 != 0
    {
        return Err(io::Error::new(
            io::ErrorKind::Unsupported,
            "APFS write qualification requires a local writable mount",
        ));
    }
    Ok(DarwinApfsPersistentIdentity {
        volume_uuid: original.volume_uuid,
        object_id: original.object_id,
    })
}

fn observe_apfs_descriptor(file: &File, access: libc::c_int) -> io::Result<DescriptorObservation> {
    let fd = file.as_raw_fd();
    // SAFETY: F_GETFL takes no third argument and the borrowed descriptor stays open.
    let flags = unsafe { libc::fcntl(fd, libc::F_GETFL) };
    if flags < 0 {
        return Err(io::Error::last_os_error());
    }
    if flags & libc::O_ACCMODE != access || flags & libc::O_EVTONLY != 0 {
        return Err(io::Error::new(
            io::ErrorKind::InvalidInput,
            "APFS data descriptor does not have the required access mode",
        ));
    }

    let before = file.metadata()?;
    let kind = match before.file_type() {
        entry if entry.is_dir() => DarwinApfsDescriptorKind::Directory,
        entry if entry.is_file() && before.nlink() == 1 => DarwinApfsDescriptorKind::RegularFile,
        _ => {
            return Err(io::Error::new(
                io::ErrorKind::InvalidInput,
                "APFS identity requires a directory or a singly linked file",
            ));
        }
    };
    let mut filesystem = MaybeUninit::<libc::statfs>::zeroed();
    // SAFETY: the initialized storage has the size and alignment required by fstatfs.
    let result = unsafe { libc::fstatfs(fd, filesystem.as_mut_ptr()) };
    if result < 0 {
        return Err(io::Error::last_os_error());
    }
    // SAFETY: fstatfs succeeded and the original storage was zero initialized.
    let filesystem = unsafe { filesystem.assume_init() };
    let apfs = [b'a', b'p', b'f', b's', 0].map(|byte| byte as libc::c_char);
    if !filesystem.f_fstypename.starts_with(&apfs) {
        return Err(io::Error::new(io::ErrorKind::Unsupported, "expected APFS"));
    }

    let volume = attributes::<{ VOLUME_UUID_OFFSET + 16 }>(
        fd,
        0,
        libc::ATTR_VOL_INFO | libc::ATTR_VOL_CAPABILITIES | libc::ATTR_VOL_UUID,
    )?;
    let format_offset = ATTRIBUTE_HEADER + libc::VOL_CAPABILITIES_FORMAT * size_of::<u32>();
    let format_valid_offset = format_offset + size_of::<libc::vol_capabilities_set_t>();
    let format_capabilities =
        read_u32(&volume, format_offset) & read_u32(&volume, format_valid_offset);
    let interface_offset = ATTRIBUTE_HEADER + libc::VOL_CAPABILITIES_INTERFACES * size_of::<u32>();
    let interface_capabilities = read_u32(&volume, interface_offset)
        & read_u32(
            &volume,
            interface_offset + size_of::<libc::vol_capabilities_set_t>(),
        );
    if format_capabilities & libc::VOL_CAP_FMT_64BIT_OBJECT_IDS == 0 {
        return Err(io::Error::new(
            io::ErrorKind::Unsupported,
            "APFS volume did not qualify native 64-bit object IDs",
        ));
    }
    let volume_uuid = std::array::from_fn(|index| volume[VOLUME_UUID_OFFSET + index]);
    let object = attributes::<{ ATTRIBUTE_HEADER + 8 }>(fd, libc::ATTR_CMN_FILEID, 0)?;
    let object_id = u64::from_ne_bytes(std::array::from_fn(|index| {
        object[ATTRIBUTE_HEADER + index]
    }));
    if volume_uuid == [0; 16] || object_id == 0 {
        return Err(io::Error::new(
            io::ErrorKind::InvalidData,
            "APFS returned an empty volume or object identity",
        ));
    }

    let after = file.metadata()?;
    if after.dev() != before.dev()
        || after.ino() != before.ino()
        || after.file_type() != before.file_type()
        || (kind == DarwinApfsDescriptorKind::RegularFile && after.nlink() != 1)
    {
        return Err(io::Error::new(
            io::ErrorKind::InvalidData,
            "APFS descriptor metadata changed during qualification",
        ));
    }
    Ok(DescriptorObservation {
        identity: DarwinApfsReadIdentity {
            volume_uuid,
            object_id,
            kind,
        },
        format_capabilities,
        interface_capabilities,
        mount_flags: filesystem.f_flags,
    })
}

fn attributes<const N: usize>(fd: libc::c_int, common: u32, volume: u32) -> io::Result<[u8; N]> {
    let mut request = libc::attrlist {
        bitmapcount: libc::ATTR_BIT_MAP_COUNT,
        reserved: 0,
        commonattr: libc::ATTR_CMN_RETURNED_ATTRS | common,
        volattr: volume,
        dirattr: 0,
        fileattr: 0,
        forkattr: 0,
    };
    let mut bytes = [0; N];
    // SAFETY: both pointers refer to writable buffers of the declared sizes. The
    // kernel's output is parsed as bytes because attrlist data uses 4-byte packing.
    let result = unsafe {
        libc::fgetattrlist(
            fd,
            (&mut request as *mut libc::attrlist).cast(),
            bytes.as_mut_ptr().cast(),
            bytes.len(),
            libc::FSOPT_REPORT_FULLSIZE,
        )
    };
    if result < 0 {
        return Err(io::Error::last_os_error());
    }
    let expected_volume = volume & !libc::ATTR_VOL_INFO;
    if read_u32(&bytes, 0) as usize != bytes.len()
        || read_u32(&bytes, 4) & common != common
        || read_u32(&bytes, 8) & expected_volume != expected_volume
    {
        return Err(io::Error::new(
            io::ErrorKind::InvalidData,
            "APFS did not return all requested identity attributes",
        ));
    }
    Ok(bytes)
}

fn read_u32(bytes: &[u8], offset: usize) -> u32 {
    u32::from_ne_bytes(std::array::from_fn(|index| bytes[offset + index]))
}

#[cfg(all(test, target_os = "macos"))]
mod tests {
    use super::*;
    use std::fs;

    #[test]
    fn same_apfs_object_reopens_across_rename_and_refuses_same_name_replacement() -> io::Result<()>
    {
        let root = tempfile::tempdir()?;
        let source = root.path().join("source.typ");
        let published = root.path().join("published.typ");
        fs::write(&source, "original")?;
        let directory = File::open(root.path())?;
        let original = File::open(&source)?;
        let parent_identity = qualify_apfs_read_descriptor(&directory)?;
        let original_identity = qualify_apfs_read_descriptor(&original)?;
        assert_eq!(parent_identity.kind, DarwinApfsDescriptorKind::Directory);
        assert_eq!(
            original_identity.kind,
            DarwinApfsDescriptorKind::RegularFile
        );
        assert_eq!(parent_identity.volume_uuid, original_identity.volume_uuid);
        assert_ne!(parent_identity.object_id, original_identity.object_id);

        fs::rename(&source, &published)?;
        assert_eq!(
            qualify_apfs_read_descriptor(&File::open(&published)?)?,
            original_identity
        );
        fs::rename(&published, root.path().join("preserved.typ"))?;
        fs::write(&published, "original")?;
        assert_ne!(
            qualify_apfs_read_descriptor(&File::open(&published)?)?,
            original_identity
        );
        assert_eq!(qualify_apfs_read_descriptor(&original)?, original_identity);
        Ok(())
    }

    #[test]
    fn refuses_write_access_linked_files_and_special_descriptors() -> io::Result<()> {
        let root = tempfile::tempdir()?;
        let file = root.path().join("source.typ");
        let writable = File::create(&file)?;
        assert_eq!(
            qualify_apfs_read_descriptor(&writable).unwrap_err().kind(),
            io::ErrorKind::InvalidInput
        );
        let readable = File::open(&file)?;
        assert_eq!(
            qualify_apfs_read_descriptor(&readable)?.kind,
            DarwinApfsDescriptorKind::RegularFile
        );
        fs::hard_link(&file, root.path().join("alternate.typ"))?;
        assert_eq!(
            qualify_apfs_read_descriptor(&readable).unwrap_err().kind(),
            io::ErrorKind::InvalidInput
        );

        let special = File::open("/dev/null")?;
        assert_eq!(
            qualify_apfs_read_descriptor(&special).unwrap_err().kind(),
            io::ErrorKind::InvalidInput
        );
        Ok(())
    }
}
