use super::{
    DarwinApfsDescriptorKind, DarwinApfsReadIdentity, qualify_apfs_read_descriptor,
    require_absent_acl,
};
use std::ffi::{CStr, CString, OsStr};
use std::fs::{File, Metadata};
use std::io;
use std::os::fd::{AsRawFd, FromRawFd, IntoRawFd};
use std::os::unix::ffi::OsStrExt;
use std::os::unix::fs::{FileExt, MetadataExt};
use std::ptr::NonNull;
use std::sync::Arc;

const NATIVE_NAME_CAPACITY: usize = 1024;

/// One already-authorized read-only APFS directory. All operations are relative
/// to the original directory object retained here.
pub struct DarwinApfsReadDirectory(Arc<Directory>);

struct Directory {
    file: File,
    identity: DarwinApfsReadIdentity,
    device: u64,
}

/// A read-only file together with its original parent descriptor and exact leaf.
/// This can verify observed placement and bytes through the granted directory.
pub struct DarwinApfsReadLeaf {
    parent: Arc<Directory>,
    leaf: CString,
    file: File,
    identity: DarwinApfsReadIdentity,
    directory_entry_budget: usize,
}

/// One original existing profile with its held read-only instance-lock descriptor.
/// The advisory lease excludes cooperating profile owners. Core must separately
/// admit a settled journal and determine which records can be used.
pub struct DarwinApfsReadLease {
    support: Arc<Directory>,
    name: CString,
    profile: DarwinApfsReadDirectory,
    original_lock: DarwinApfsReadLeaf,
    directory_entry_budget: usize,
    uid: libc::uid_t,
}

impl DarwinApfsReadDirectory {
    /// The caller must supply the original directory capability and retain any
    /// operating-system access scope that governs its use.
    pub fn from_authorized_descriptor(file: File) -> io::Result<Self> {
        let identity = qualify_apfs_read_descriptor(&file)?;
        if identity.kind != DarwinApfsDescriptorKind::Directory {
            return Err(io::Error::new(
                io::ErrorKind::InvalidInput,
                "APFS read authority requires a directory",
            ));
        }
        let device = file.metadata()?.dev();
        Ok(Self(Arc::new(Directory {
            file,
            identity,
            device,
        })))
    }

    /// Open one exact, written name. The budget counts actual directory
    /// entries inspected, excluding the reserved dot entries.
    pub fn open_leaf(
        &self,
        leaf: &OsStr,
        directory_entry_budget: usize,
    ) -> io::Result<DarwinApfsReadLeaf> {
        let leaf = native_leaf(leaf)?;
        let (file, identity) = self.0.open_exact(
            &leaf,
            DarwinApfsDescriptorKind::RegularFile,
            directory_entry_budget,
        )?;
        let bound = DarwinApfsReadLeaf {
            parent: Arc::clone(&self.0),
            leaf,
            file,
            identity,
            directory_entry_budget,
        };
        bound.check_placement()?;
        Ok(bound)
    }

    /// Hold the exact existing private child and original instance lock using
    /// only the already authorized root. Fresh profiles are refused.
    pub fn lease_existing_profile(
        &self,
        name: &OsStr,
        directory_entry_budget: usize,
    ) -> io::Result<DarwinApfsReadLease> {
        // SAFETY: getuid/geteuid only read the process's current credentials.
        let (real, uid) = unsafe { (libc::getuid(), libc::geteuid()) };
        if uid == 0 || uid != real {
            return Err(not_private());
        }
        let name = native_leaf(name)?;
        let (profile, _) = self.0.open_exact(
            &name,
            DarwinApfsDescriptorKind::Directory,
            directory_entry_budget,
        )?;
        require_private(&profile, uid, 0o700)?;
        let profile = Self::from_authorized_descriptor(profile)?;
        let original_lock =
            profile.open_leaf(OsStr::new("instance.lock"), directory_entry_budget)?;
        require_private(&original_lock.file, uid, 0o600)?;
        // SAFETY: the original open file description stays owned by the lease.
        let status = unsafe {
            libc::flock(
                original_lock.file.as_raw_fd(),
                libc::LOCK_EX | libc::LOCK_NB,
            )
        };
        if status != 0 {
            return Err(io::Error::last_os_error());
        }
        let lease = DarwinApfsReadLease {
            support: Arc::clone(&self.0),
            name,
            profile,
            original_lock,
            directory_entry_budget,
            uid,
        };
        lease.check()?;
        Ok(lease)
    }
}

impl DarwinApfsReadLease {
    /// Observe a bounded exact original leaf under the held private lease.
    pub fn read_leaf(&self, name: &OsStr, maximum_bytes: usize) -> io::Result<Vec<u8>> {
        self.check()?;
        let leaf = self.profile.open_leaf(name, self.directory_entry_budget)?;
        require_private(&leaf.file, self.uid, 0o600)?;
        let bytes = leaf.read_bounded(maximum_bytes)?;
        require_private(&leaf.file, self.uid, 0o600)?;
        self.check()?;
        Ok(bytes)
    }

    fn check(&self) -> io::Result<()> {
        let (current, identity) = self.support.open_exact(
            &self.name,
            DarwinApfsDescriptorKind::Directory,
            self.directory_entry_budget,
        )?;
        if identity != self.profile.0.identity {
            return Err(changed());
        }
        require_private(&current, self.uid, 0o700)?;
        self.original_lock.check_placement()?;
        require_private(&self.original_lock.file, self.uid, 0o600)
    }
}

impl DarwinApfsReadLeaf {
    pub fn identity(&self) -> DarwinApfsReadIdentity {
        self.identity
    }

    /// Read from the original open descriptor and check exact placement and
    /// metadata around the read. Other processes may still write or rename.
    pub fn read_bounded(&self, maximum_bytes: usize) -> io::Result<Vec<u8>> {
        self.check_placement()?;
        let before = self.file.metadata()?;
        let length = usize::try_from(before.len())
            .ok()
            .filter(|length| *length <= maximum_bytes)
            .ok_or_else(|| {
                io::Error::new(
                    io::ErrorKind::FileTooLarge,
                    "APFS read exceeded byte budget",
                )
            })?;
        let mut bytes = Vec::new();
        bytes.try_reserve_exact(length).map_err(io::Error::other)?;
        bytes.resize(length, 0);
        self.file.read_exact_at(&mut bytes, 0)?;
        self.check_placement()?;
        if read_stamp(&before) != read_stamp(&self.file.metadata()?) {
            return Err(changed());
        }
        Ok(bytes)
    }

    fn check_placement(&self) -> io::Result<()> {
        let (_, current) = self.parent.open_exact(
            &self.leaf,
            DarwinApfsDescriptorKind::RegularFile,
            self.directory_entry_budget,
        )?;
        if current != self.identity || qualify_apfs_read_descriptor(&self.file)? != self.identity {
            return Err(changed());
        }
        Ok(())
    }
}

impl Directory {
    fn open_exact(
        &self,
        leaf: &CStr,
        expected_kind: DarwinApfsDescriptorKind,
        directory_entry_budget: usize,
    ) -> io::Result<(File, DarwinApfsReadIdentity)> {
        if qualify_apfs_read_descriptor(&self.file)? != self.identity {
            return Err(changed());
        }
        let (entry_kind, flags) = match expected_kind {
            DarwinApfsDescriptorKind::Directory => (libc::DT_DIR, libc::O_DIRECTORY),
            DarwinApfsDescriptorKind::RegularFile => (libc::DT_REG, libc::O_NONBLOCK),
        };
        let observed = exact_entry_id(&self.file, leaf, entry_kind, directory_entry_budget)?;
        let file = open_relative(&self.file, leaf, flags)?;
        let identity = qualify_apfs_read_descriptor(&file)?;
        if file.metadata()?.dev() != self.device
            || identity.volume_uuid != self.identity.volume_uuid
        {
            return Err(io::Error::new(
                io::ErrorKind::CrossesDevices,
                "relative APFS read crossed a volume",
            ));
        }
        if identity.kind != expected_kind || identity.object_id != observed {
            return Err(changed());
        }
        Ok((file, identity))
    }
}

fn native_leaf(leaf: &OsStr) -> io::Result<CString> {
    let bytes = leaf.as_bytes();
    if bytes.is_empty()
        || bytes.len() >= NATIVE_NAME_CAPACITY
        || bytes == b"."
        || bytes == b".."
        || bytes.contains(&b'/')
    {
        return Err(io::Error::new(
            io::ErrorKind::InvalidInput,
            "expected one APFS directory entry name",
        ));
    }
    CString::new(bytes).map_err(|error| io::Error::new(io::ErrorKind::InvalidInput, error))
}

fn require_private(file: &File, uid: libc::uid_t, mode: u32) -> io::Result<()> {
    let metadata = file.metadata()?;
    if metadata.uid() != uid || metadata.mode() & 0o7777 != mode {
        return Err(not_private());
    }
    require_absent_acl(file)
}

fn not_private() -> io::Error {
    io::Error::new(
        io::ErrorKind::PermissionDenied,
        "APFS profile owner or mode is not private",
    )
}

fn open_relative(directory: &File, name: &CStr, flags: libc::c_int) -> io::Result<File> {
    // SAFETY: directory owns an open descriptor and name is NUL terminated.
    // The fixed flags do not request file creation or write access.
    let fd = unsafe {
        libc::openat(
            directory.as_raw_fd(),
            name.as_ptr(),
            flags | libc::O_RDONLY | libc::O_NOFOLLOW | libc::O_CLOEXEC,
        )
    };
    if fd < 0 {
        return Err(io::Error::last_os_error());
    }
    // SAFETY: openat returned a new descriptor that is owned here.
    Ok(unsafe { File::from_raw_fd(fd) })
}

struct DirectoryEntries(NonNull<libc::DIR>);

impl DirectoryEntries {
    fn open(directory: &File) -> io::Result<Self> {
        // Open a new file description to avoid advancing the original FD offset.
        let independent = open_relative(directory, c".", libc::O_DIRECTORY)?;
        // SAFETY: independent owns an open read-only directory descriptor. On
        // success fdopendir takes ownership, which we then transfer from File.
        let stream = NonNull::new(unsafe { libc::fdopendir(independent.as_raw_fd()) })
            .ok_or_else(io::Error::last_os_error)?;
        let _ = independent.into_raw_fd();
        Ok(Self(stream))
    }
}

impl Drop for DirectoryEntries {
    fn drop(&mut self) {
        // SAFETY: this is the single owner of the stream created by fdopendir.
        unsafe { libc::closedir(self.0.as_ptr()) };
    }
}

pub(super) fn exact_entry_id(
    directory: &File,
    leaf: &CStr,
    expected_kind: u8,
    mut remaining: usize,
) -> io::Result<u64> {
    let entries = DirectoryEntries::open(directory)?;
    loop {
        // SAFETY: the stream exclusively owns its iterator and errno is per-thread.
        let entry = unsafe {
            *libc::__error() = 0;
            libc::readdir(entries.0.as_ptr())
        };
        if entry.is_null() {
            let error = io::Error::last_os_error();
            return Err(if error.raw_os_error() == Some(0) {
                io::Error::new(
                    io::ErrorKind::NotFound,
                    "exact APFS directory entry not found",
                )
            } else {
                error
            });
        }
        // SAFETY: readdir returned a live record until the next iterator call.
        // Read individual fields because the native record has variable length.
        let (length, record_length, kind, number) = unsafe {
            (
                usize::from(std::ptr::addr_of!((*entry).d_namlen).read_unaligned()),
                usize::from(std::ptr::addr_of!((*entry).d_reclen).read_unaligned()),
                std::ptr::addr_of!((*entry).d_type).read_unaligned(),
                std::ptr::addr_of!((*entry).d_ino).read_unaligned(),
            )
        };
        if length == 0
            || length >= NATIVE_NAME_CAPACITY
            || std::mem::offset_of!(libc::dirent, d_name) + length + 1 > record_length
        {
            return Err(io::Error::new(
                io::ErrorKind::InvalidData,
                "malformed APFS directory entry",
            ));
        }
        // SAFETY: length is within the d_name array and the reported record.
        let name = unsafe {
            std::slice::from_raw_parts(std::ptr::addr_of!((*entry).d_name).cast::<u8>(), length)
        };
        if name == b"." || name == b".." {
            continue;
        }
        remaining = remaining.checked_sub(1).ok_or_else(|| {
            io::Error::new(
                io::ErrorKind::FileTooLarge,
                "APFS directory entry budget exhausted",
            )
        })?;
        if name == leaf.to_bytes() {
            if kind != expected_kind || number == 0 {
                return Err(io::Error::new(
                    io::ErrorKind::InvalidInput,
                    "unexpected kind or identity of exact APFS directory entry",
                ));
            }
            return Ok(number);
        }
    }
}

fn read_stamp(metadata: &Metadata) -> (u64, u64, u64, u64, i64, i64, i64, i64) {
    (
        metadata.dev(),
        metadata.ino(),
        metadata.nlink(),
        metadata.len(),
        metadata.mtime(),
        metadata.mtime_nsec(),
        metadata.ctime(),
        metadata.ctime_nsec(),
    )
}

fn changed() -> io::Error {
    io::Error::new(
        io::ErrorKind::InvalidData,
        "observed APFS file or placement changed",
    )
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;
    use std::io::Write;
    use std::os::unix::fs::{DirBuilderExt, OpenOptionsExt, PermissionsExt, symlink};

    fn private_profile(parent: &std::path::Path) -> io::Result<std::path::PathBuf> {
        let profile = parent.join("PrivateProfile");
        fs::DirBuilder::new().mode(0o700).create(&profile)?;
        for (name, bytes) in [
            ("instance.lock", b"".as_slice()),
            ("original.json", b"original"),
        ] {
            fs::OpenOptions::new()
                .write(true)
                .create_new(true)
                .mode(0o600)
                .open(profile.join(name))?
                .write_all(bytes)?;
        }
        Ok(profile)
    }

    #[test]
    fn original_readonly_lock_excludes_an_independent_holder_and_bounds_exact_bytes()
    -> io::Result<()> {
        let fixture = tempfile::tempdir()?;
        let profile = private_profile(fixture.path())?;
        let support =
            DarwinApfsReadDirectory::from_authorized_descriptor(File::open(fixture.path())?)?;
        let name = OsStr::new("PrivateProfile");
        let lease = support.lease_existing_profile(name, 16)?;
        assert_eq!(
            support
                .lease_existing_profile(name, 16)
                .err()
                .unwrap()
                .kind(),
            io::ErrorKind::WouldBlock
        );
        assert_eq!(
            lease.read_leaf(OsStr::new("original.json"), 8)?,
            b"original"
        );
        assert_eq!(
            lease
                .read_leaf(OsStr::new("original.json"), 7)
                .unwrap_err()
                .kind(),
            io::ErrorKind::FileTooLarge
        );
        assert!(lease.read_leaf(OsStr::new("Original.json"), 16).is_err());
        assert!(lease.read_leaf(OsStr::new("../original.json"), 16).is_err());
        assert!(
            support
                .lease_existing_profile(OsStr::new("privateprofile"), 16)
                .is_err()
        );
        fs::set_permissions(&profile, fs::Permissions::from_mode(0o750))?;
        assert_eq!(
            lease
                .read_leaf(OsStr::new("original.json"), 16)
                .unwrap_err()
                .kind(),
            io::ErrorKind::PermissionDenied
        );
        fs::set_permissions(&profile, fs::Permissions::from_mode(0o700))?;
        assert!(
            support
                .lease_existing_profile(OsStr::new("missing"), 16)
                .is_err()
        );
        assert!(!fixture.path().join("missing").exists());
        drop(lease);
        assert!(support.lease_existing_profile(name, 16).is_ok());
        assert_eq!(fs::read(profile.join("original.json"))?, b"original");
        Ok(())
    }

    #[test]
    fn readonly_lease_refuses_a_replaced_lock_or_profile_even_with_equal_bytes() -> io::Result<()> {
        let fixture = tempfile::tempdir()?;
        let profile = private_profile(fixture.path())?;
        let support =
            DarwinApfsReadDirectory::from_authorized_descriptor(File::open(fixture.path())?)?;
        let name = OsStr::new("PrivateProfile");
        let lock = profile.join("instance.lock");
        let lease = support.lease_existing_profile(name, 16)?;
        fs::rename(&lock, profile.join("old.lock"))?;
        assert!(support.lease_existing_profile(name, 16).is_err());
        assert!(!lock.exists());
        fs::OpenOptions::new()
            .write(true)
            .create_new(true)
            .mode(0o600)
            .open(&lock)?;
        assert_eq!(
            lease
                .read_leaf(OsStr::new("original.json"), 16)
                .unwrap_err()
                .kind(),
            io::ErrorKind::InvalidData
        );
        drop(lease);
        let lease = support.lease_existing_profile(name, 16)?;
        fs::rename(&profile, fixture.path().join("OriginalProfile"))?;
        private_profile(fixture.path())?;
        assert_eq!(
            lease
                .read_leaf(OsStr::new("original.json"), 16)
                .unwrap_err()
                .kind(),
            io::ErrorKind::InvalidData
        );
        Ok(())
    }

    #[test]
    fn only_exact_relative_regular_leaf_reads_under_the_original_directory() -> io::Result<()> {
        let fixture = tempfile::tempdir()?;
        fs::write(fixture.path().join("Exact-é.typ"), b"exact bytes")?;
        fs::write(fixture.path().join("other.typ"), b"other bytes")?;
        symlink("Exact-é.typ", fixture.path().join("symbolic.typ"))?;
        let directory =
            DarwinApfsReadDirectory::from_authorized_descriptor(File::open(fixture.path())?)?;
        assert!(directory.open_leaf(OsStr::new("exact-é.typ"), 16).is_err());
        assert!(
            directory
                .open_leaf(OsStr::new("Exact-e\u{301}.typ"), 16)
                .is_err()
        );
        for invalid in [
            "/Exact-é.typ",
            "../Exact-é.typ",
            "nested/Exact-é.typ",
            ".",
            "",
        ] {
            assert!(directory.open_leaf(OsStr::new(invalid), 16).is_err());
        }
        assert!(directory.open_leaf(OsStr::new("symbolic.typ"), 16).is_err());
        let exhausted = directory
            .open_leaf(OsStr::new("absent.typ"), 1)
            .err()
            .expect("bounded directory scan");
        assert_eq!(exhausted.kind(), io::ErrorKind::FileTooLarge);
        let opened = directory.open_leaf(OsStr::new("Exact-é.typ"), 16)?;
        assert_eq!(opened.read_bounded(11)?, b"exact bytes");
        assert_eq!(
            directory
                .open_leaf(OsStr::new("other.typ"), 16)?
                .read_bounded(11)?,
            b"other bytes"
        );
        assert_eq!(
            opened.read_bounded(10).unwrap_err().kind(),
            io::ErrorKind::FileTooLarge
        );
        fs::hard_link(
            fixture.path().join("Exact-é.typ"),
            fixture.path().join("hard.typ"),
        )?;
        assert!(opened.read_bounded(11).is_err());
        assert!(directory.open_leaf(OsStr::new("hard.typ"), 16).is_err());
        Ok(())
    }

    #[test]
    fn same_bytes_under_a_replaced_leaf_cannot_satisfy_original_placement() -> io::Result<()> {
        let fixture = tempfile::tempdir()?;
        let parent = fixture.path().join("parent");
        fs::create_dir(&parent)?;
        let leaf = parent.join("Source.typ");
        fs::write(&leaf, b"same")?;
        let directory = DarwinApfsReadDirectory::from_authorized_descriptor(File::open(&parent)?)?;
        let original = directory.open_leaf(OsStr::new("Source.typ"), 16)?;
        fs::rename(&leaf, parent.join("retained.typ"))?;
        fs::write(&leaf, b"same")?;
        assert_eq!(
            original.read_bounded(4).unwrap_err().kind(),
            io::ErrorKind::InvalidData
        );
        let replacement = directory.open_leaf(OsStr::new("Source.typ"), 16)?;
        assert_ne!(replacement.identity(), original.identity());
        assert_eq!(replacement.read_bounded(4)?, b"same");

        fs::rename(&parent, fixture.path().join("retained-parent"))?;
        fs::create_dir(&parent)?;
        fs::write(&leaf, b"new!")?;
        assert_eq!(replacement.read_bounded(4)?, b"same");
        Ok(())
    }
}
