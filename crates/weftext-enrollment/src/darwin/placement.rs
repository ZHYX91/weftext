use super::{DarwinApfsDescriptorKind, DarwinApfsReadIdentity, qualify_apfs_read_descriptor};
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
        let leaf = leaf.as_bytes();
        if leaf.is_empty()
            || leaf.len() >= NATIVE_NAME_CAPACITY
            || leaf == b"."
            || leaf == b".."
            || leaf.contains(&b'/')
        {
            return Err(io::Error::new(
                io::ErrorKind::InvalidInput,
                "expected one APFS directory entry name",
            ));
        }
        let leaf = CString::new(leaf)
            .map_err(|error| io::Error::new(io::ErrorKind::InvalidInput, error))?;
        let (file, identity) = self.0.open_exact(&leaf, directory_entry_budget)?;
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
        let (_, current) = self
            .parent
            .open_exact(&self.leaf, self.directory_entry_budget)?;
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
        directory_entry_budget: usize,
    ) -> io::Result<(File, DarwinApfsReadIdentity)> {
        if qualify_apfs_read_descriptor(&self.file)? != self.identity {
            return Err(changed());
        }
        let observed = exact_entry_id(&self.file, leaf, libc::DT_REG, directory_entry_budget)?;
        let file = open_relative(&self.file, leaf, libc::O_NONBLOCK)?;
        let identity = qualify_apfs_read_descriptor(&file)?;
        if file.metadata()?.dev() != self.device
            || identity.volume_uuid != self.identity.volume_uuid
        {
            return Err(io::Error::new(
                io::ErrorKind::CrossesDevices,
                "relative APFS read crossed a volume",
            ));
        }
        if identity.kind != DarwinApfsDescriptorKind::RegularFile || identity.object_id != observed
        {
            return Err(changed());
        }
        Ok((file, identity))
    }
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
    use std::os::unix::fs::symlink;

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
