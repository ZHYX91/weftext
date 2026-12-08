use super::{
    DarwinApfsDescriptorKind, DarwinApfsPersistentIdentity, DarwinApfsReadIdentity,
    qualify_apfs_persistent_identity, qualify_apfs_read_descriptor, require_absent_acl,
};
use std::ffi::{CStr, CString, OsStr, OsString};
use std::fs::{File, Metadata};
use std::io::{self, Read, Seek, SeekFrom, Write};
use std::os::fd::{AsRawFd, FromRawFd, IntoRawFd};
use std::os::unix::ffi::OsStrExt;
use std::os::unix::fs::{FileExt, MetadataExt};
use std::path::PathBuf;
use std::ptr::NonNull;
use std::sync::Arc;

const NATIVE_NAME_CAPACITY: usize = 1024;

mod publication;
pub use publication::{DarwinApfsPrivatePublicationError, DarwinApfsPrivateWriter};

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

/// An existing private file opened with data-write access under the original
/// profile lease, with exact parent and leaf placement.
pub struct DarwinApfsWriteQualification<'lease> {
    lease: &'lease DarwinApfsReadLease,
    directory: Option<&'lease DarwinApfsProfileDirectory>,
    original: DarwinApfsReadLeaf,
    writable: File,
}

/// A temporary borrow of the already-qualified private source descriptor.
pub struct DarwinApfsSource<'file>(&'file mut File);

impl DarwinApfsSource<'_> {
    pub fn size_and_modified(&self) -> io::Result<(u64, u64)> {
        let metadata = self.0.metadata()?;
        Ok((metadata.len(), source_modified(&metadata)?))
    }

    pub fn set_len(&self, len: u64) -> io::Result<()> {
        self.0.set_len(len)
    }

    pub fn sync_all(&self) -> io::Result<()> {
        full_sync(self.0)
    }
}

impl Read for DarwinApfsSource<'_> {
    fn read(&mut self, bytes: &mut [u8]) -> io::Result<usize> {
        self.0.read(bytes)
    }
}

impl Seek for DarwinApfsSource<'_> {
    fn seek(&mut self, position: SeekFrom) -> io::Result<u64> {
        self.0.seek(position)
    }
}

impl Write for DarwinApfsSource<'_> {
    fn write(&mut self, bytes: &[u8]) -> io::Result<usize> {
        self.0.write(bytes)
    }

    fn flush(&mut self) -> io::Result<()> {
        self.0.flush()
    }
}

/// Retained directories from one exact private profile through a relative leaf.
pub struct DarwinApfsProfileDirectory {
    profile: Arc<Directory>,
    names: Vec<CString>,
    directories: Vec<DarwinApfsReadDirectory>,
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
    /// Current coordinates of the retained object, for Core's internal lookup.
    /// No caller can use these coordinates to grant or reacquire authority.
    pub fn profile_coordinates(&self) -> io::Result<PathBuf> {
        self.check()?;
        let mut coordinates = [0u8; libc::PATH_MAX as usize];
        // SAFETY: F_GETPATH writes at most PATH_MAX bytes to the given buffer.
        let status = unsafe {
            libc::fcntl(
                self.profile.0.file.as_raw_fd(),
                libc::F_GETPATH,
                coordinates.as_mut_ptr(),
            )
        };
        if status < 0 {
            return Err(io::Error::last_os_error());
        }
        let path = CStr::from_bytes_until_nul(&coordinates).map_err(io::Error::other)?;
        let path = PathBuf::from(OsStr::from_bytes(path.to_bytes()));
        if !path.is_absolute() {
            return Err(changed());
        }
        self.check()?;
        Ok(path)
    }

    /// Duplication retains the same original read-only open file description.
    pub fn clone_instance_lock(&self) -> io::Result<File> {
        self.check()?;
        self.original_lock.file.try_clone()
    }

    /// Retain each of up to two original private profile subdirectories.
    pub fn open_private_directory(
        &self,
        relative: &[&OsStr],
    ) -> io::Result<DarwinApfsProfileDirectory> {
        if !(1..=2).contains(&relative.len()) {
            return Err(io::Error::new(
                io::ErrorKind::InvalidInput,
                "expected one or two private APFS directories",
            ));
        }
        let names = relative
            .iter()
            .map(|name| native_leaf(name))
            .collect::<io::Result<Vec<_>>>()?;
        self.check()?;
        let mut directories = Vec::with_capacity(names.len());
        let mut parent = &self.profile;
        for name in &names {
            let directory = self.private_child(parent, name)?;
            directories.push(directory);
            parent = directories.last().expect("just retained directory");
        }
        let original = DarwinApfsProfileDirectory {
            profile: Arc::clone(&self.profile.0),
            names,
            directories,
        };
        self.verify_private_directory(&original, false)?;
        Ok(original)
    }

    /// Check the full retained chain and, when requested, the exact empty leaf.
    pub fn verify_private_directory(
        &self,
        original: &DarwinApfsProfileDirectory,
        require_empty: bool,
    ) -> io::Result<()> {
        if !Arc::ptr_eq(&original.profile, &self.profile.0) {
            return Err(changed());
        }
        let verify = || {
            self.check()?;
            let mut parent = &self.profile;
            for (name, directory) in original.names.iter().zip(&original.directories) {
                let current = self.private_child(parent, name)?;
                if current.0.identity != directory.0.identity {
                    return Err(changed());
                }
                parent = directory;
            }
            Ok(())
        };
        verify()?;
        if require_empty {
            let leaf = &original.directories.last().expect("nonempty chain").0.file;
            if DirectoryEntries::open(leaf)?.next()?.is_some() {
                return Err(io::Error::new(
                    io::ErrorKind::DirectoryNotEmpty,
                    "original APFS journal is not empty",
                ));
            }
            verify()?;
        }
        Ok(())
    }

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

    /// Read one bounded record in a retained private directory and return its
    /// durable parent and file identities, in that order.
    pub fn read_private_record(
        &self,
        directory: &DarwinApfsProfileDirectory,
        name: &OsStr,
        maximum_bytes: usize,
    ) -> io::Result<(
        (DarwinApfsPersistentIdentity, DarwinApfsPersistentIdentity),
        Vec<u8>,
    )> {
        self.verify_private_directory(directory, false)?;
        require_private(&self.support.file, self.uid, 0o700)?;
        let parent = directory.directories.last().expect("nonempty chain");
        let (identity, bytes, _) = self.read_qualified_leaf(parent, name, maximum_bytes, None)?;
        self.verify_private_directory(directory, false)?;
        Ok((identity, bytes))
    }

    /// Requalify the retained private profile itself as a persistent parent.
    pub fn private_profile_identity(&self) -> io::Result<DarwinApfsPersistentIdentity> {
        self.check()?;
        require_private(&self.support.file, self.uid, 0o700)?;
        let profile = &self.profile.0;
        let identity =
            qualify_apfs_persistent_identity(&profile.file, libc::O_RDONLY, profile.identity)?;
        self.check()?;
        Ok(identity)
    }

    /// Read a bounded source directly in the private profile after matching
    /// the expected original parent and file against read-only descriptors.
    pub fn read_private_source(
        &self,
        name: &OsStr,
        expected: (DarwinApfsPersistentIdentity, DarwinApfsPersistentIdentity),
        maximum_bytes: usize,
    ) -> io::Result<Vec<u8>> {
        self.read_original_private_source(name, expected, maximum_bytes)
            .map(|(bytes, _)| bytes)
    }

    /// Read the original private source and its modification time in ns.
    pub fn observe_private_source(
        &self,
        name: &OsStr,
        expected: (DarwinApfsPersistentIdentity, DarwinApfsPersistentIdentity),
        maximum_bytes: usize,
    ) -> io::Result<(Vec<u8>, u64)> {
        let (bytes, observed) = self.read_original_private_source(name, expected, maximum_bytes)?;
        Ok((bytes, source_modified(&observed)?))
    }

    fn read_original_private_source(
        &self,
        name: &OsStr,
        expected: (DarwinApfsPersistentIdentity, DarwinApfsPersistentIdentity),
        maximum_bytes: usize,
    ) -> io::Result<(Vec<u8>, Metadata)> {
        if self.private_profile_identity()? != expected.0 {
            return Err(changed());
        }
        let (_, bytes, observed) =
            self.read_qualified_leaf(&self.profile, name, maximum_bytes, Some(expected))?;
        self.check()?;
        Ok((bytes, observed))
    }

    /// Return a complete, bounded inventory of private directories and regular
    /// files under this lease. Never follow links or omit an unqualified entry.
    pub fn private_directory_entries(
        &self,
        directory: &DarwinApfsProfileDirectory,
        maximum_entries: usize,
    ) -> io::Result<Vec<(OsString, DarwinApfsDescriptorKind)>> {
        self.verify_private_directory(directory, false)?;
        require_private(&self.support.file, self.uid, 0o700)?;
        let directory_identity = &directory.directories.last().expect("nonempty chain").0;
        let before = read_stamp(&directory_identity.file.metadata()?);
        let mut stream = DirectoryEntries::open(&directory_identity.file)?;
        let mut entries = Vec::new();
        while let Some((name, kind, observed)) = stream.next()? {
            if entries.len() == maximum_entries.min(self.directory_entry_budget) {
                return Err(io::Error::new(
                    io::ErrorKind::FileTooLarge,
                    "APFS directory entry budget exhausted",
                ));
            }
            let (kind, mode) = match kind {
                libc::DT_DIR => (DarwinApfsDescriptorKind::Directory, 0o700),
                libc::DT_REG => (DarwinApfsDescriptorKind::RegularFile, 0o600),
                _ => return Err(not_private()),
            };
            let name = OsStr::from_bytes(name);
            let (entry, _) =
                directory_identity.open_observed(&native_leaf(name)?, kind, observed)?;
            require_private(&entry, self.uid, mode)?;
            entries.push((name.to_owned(), kind));
        }
        if read_stamp(&directory_identity.file.metadata()?) != before {
            return Err(changed());
        }
        self.verify_private_directory(directory, false)?;
        Ok(entries)
    }

    fn read_qualified_leaf(
        &self,
        parent: &DarwinApfsReadDirectory,
        name: &OsStr,
        maximum_bytes: usize,
        expected: Option<(DarwinApfsPersistentIdentity, DarwinApfsPersistentIdentity)>,
    ) -> io::Result<(
        (DarwinApfsPersistentIdentity, DarwinApfsPersistentIdentity),
        Vec<u8>,
        Metadata,
    )> {
        let leaf = parent.open_leaf(name, self.directory_entry_budget)?;
        let qualify = || {
            require_private(&self.support.file, self.uid, 0o700)?;
            require_private(&leaf.file, self.uid, 0o600)?;
            leaf.check_placement()?;
            Ok::<_, io::Error>((
                qualify_apfs_persistent_identity(
                    &parent.0.file,
                    libc::O_RDONLY,
                    parent.0.identity,
                )?,
                qualify_apfs_persistent_identity(&leaf.file, libc::O_RDONLY, leaf.identity)?,
            ))
        };
        let identities = qualify()?;
        if expected.is_some_and(|expected| expected != identities) {
            return Err(changed());
        }
        let (bytes, metadata) = leaf.read_bounded_with_metadata(maximum_bytes)?;
        if qualify()? != identities {
            return Err(changed());
        }
        Ok((identities, bytes, metadata))
    }

    /// Check write access to an existing exact file without creating,
    /// truncating, or modifying it. The lease's own instance lock is reserved.
    pub fn qualify_existing_file_for_write(
        &self,
        name: &OsStr,
    ) -> io::Result<DarwinApfsWriteQualification<'_>> {
        self.qualify_file_for_write(None, name)
    }

    fn qualify_file_for_write<'lease>(
        &'lease self,
        directory: Option<&'lease DarwinApfsProfileDirectory>,
        name: &OsStr,
    ) -> io::Result<DarwinApfsWriteQualification<'lease>> {
        self.check()?;
        require_private(&self.support.file, self.uid, 0o700)?;
        let parent = match directory {
            Some(directory) => {
                self.verify_private_directory(directory, false)?;
                directory.directories.last().expect("nonempty chain")
            }
            None => &self.profile,
        };
        let original = parent.open_leaf(name, self.directory_entry_budget)?;
        if original.identity == self.original_lock.identity {
            return Err(not_private());
        }
        require_private(&original.file, self.uid, 0o600)?;
        let writable = open_relative(
            &original.parent.file,
            &original.leaf,
            libc::O_RDWR | libc::O_NONBLOCK,
        )?;
        let qualification = DarwinApfsWriteQualification {
            lease: self,
            directory,
            original,
            writable,
        };
        qualification.recheck()?;
        Ok(qualification)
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

    fn private_child(
        &self,
        parent: &DarwinApfsReadDirectory,
        name: &CStr,
    ) -> io::Result<DarwinApfsReadDirectory> {
        let (file, _) = parent.0.open_exact(
            name,
            DarwinApfsDescriptorKind::Directory,
            self.directory_entry_budget,
        )?;
        require_private(&file, self.uid, 0o700)?;
        DarwinApfsReadDirectory::from_authorized_descriptor(file)
    }
}

impl DarwinApfsWriteQualification<'_> {
    /// Borrow the original source directly in the private profile after
    /// comparing the expected durable parent and leaf. Recheck the original
    /// placement before reporting success to the transaction.
    pub fn with_original_contents<T, E>(
        &mut self,
        expected: (DarwinApfsPersistentIdentity, DarwinApfsPersistentIdentity),
        apply: impl FnOnce(&mut DarwinApfsSource<'_>) -> Result<T, E>,
    ) -> Result<T, E>
    where
        E: From<io::Error>,
    {
        if self.directory.is_some() {
            return Err(io::Error::new(
                io::ErrorKind::InvalidInput,
                "APFS private source must be a direct child of the held profile",
            )
            .into());
        }
        if self.recheck()? != expected {
            return Err(changed().into());
        }
        let result = apply(&mut DarwinApfsSource(&mut self.writable))?;
        if self.recheck()? != expected {
            return Err(changed().into());
        }
        Ok(result)
    }

    /// Return the original parent and file identities in that order, after
    /// rechecking the lease, the exact entry and its open writable descriptor.
    pub fn recheck(
        &self,
    ) -> io::Result<(DarwinApfsPersistentIdentity, DarwinApfsPersistentIdentity)> {
        self.recheck_at(&self.original.leaf)
    }

    fn recheck_at(
        &self,
        name: &CStr,
    ) -> io::Result<(DarwinApfsPersistentIdentity, DarwinApfsPersistentIdentity)> {
        self.lease.check()?;
        require_private(&self.lease.support.file, self.lease.uid, 0o700)?;
        let parent = &self.original.parent;
        let parent_identity =
            qualify_apfs_persistent_identity(&parent.file, libc::O_RDONLY, parent.identity)?;
        require_private(&self.writable, self.lease.uid, 0o600)?;
        if self.writable.metadata()?.dev() != parent.device {
            return Err(changed());
        }
        let file_identity =
            qualify_apfs_persistent_identity(&self.writable, libc::O_RDWR, self.original.identity)?;
        let (_, at_name) = parent.open_exact(
            name,
            DarwinApfsDescriptorKind::RegularFile,
            self.lease.directory_entry_budget,
        )?;
        if at_name != self.original.identity
            || qualify_apfs_read_descriptor(&self.original.file)? != self.original.identity
        {
            return Err(changed());
        }
        require_private(&self.writable, self.lease.uid, 0o600)?;
        if let Some(directory) = self.directory {
            self.lease.verify_private_directory(directory, false)?;
        }
        self.lease.check()?;
        Ok((parent_identity, file_identity))
    }
}

fn full_sync(file: &File) -> io::Result<()> {
    // SAFETY: F_FULLFSYNC uses a live file descriptor and ignores its argument.
    if unsafe { libc::fcntl(file.as_raw_fd(), libc::F_FULLFSYNC, 0) } == 0 {
        Ok(())
    } else {
        Err(io::Error::last_os_error())
    }
}

impl DarwinApfsReadLeaf {
    pub fn identity(&self) -> DarwinApfsReadIdentity {
        self.identity
    }

    /// Read from the original open descriptor and check exact placement and
    /// metadata around the read. Other processes may still write or rename.
    pub fn read_bounded(&self, maximum_bytes: usize) -> io::Result<Vec<u8>> {
        self.read_bounded_with_metadata(maximum_bytes)
            .map(|(bytes, _)| bytes)
    }

    fn read_bounded_with_metadata(&self, maximum_bytes: usize) -> io::Result<(Vec<u8>, Metadata)> {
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
        Ok((bytes, before))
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
        let entry_kind = match expected_kind {
            DarwinApfsDescriptorKind::Directory => libc::DT_DIR,
            DarwinApfsDescriptorKind::RegularFile => libc::DT_REG,
        };
        let observed = exact_entry_id(&self.file, leaf, entry_kind, directory_entry_budget)?;
        self.open_observed(leaf, expected_kind, observed)
    }

    fn open_observed(
        &self,
        leaf: &CStr,
        expected_kind: DarwinApfsDescriptorKind,
        observed: u64,
    ) -> io::Result<(File, DarwinApfsReadIdentity)> {
        let flags = match expected_kind {
            DarwinApfsDescriptorKind::Directory => libc::O_DIRECTORY,
            DarwinApfsDescriptorKind::RegularFile => libc::O_NONBLOCK,
        };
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
    // The callers do not request file creation or truncation.
    let fd = unsafe {
        libc::openat(
            directory.as_raw_fd(),
            name.as_ptr(),
            flags | libc::O_NOFOLLOW | libc::O_CLOEXEC,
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
    fn next(&mut self) -> io::Result<Option<(&[u8], u8, u64)>> {
        loop {
            // SAFETY: the stream exclusively owns its iterator and errno is per-thread.
            let entry = unsafe {
                *libc::__error() = 0;
                libc::readdir(self.0.as_ptr())
            };
            if entry.is_null() {
                let error = io::Error::last_os_error();
                return if error.raw_os_error() == Some(0) {
                    Ok(None)
                } else {
                    Err(error)
                };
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
            return Ok(Some((name, kind, number)));
        }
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
    let mut entries = DirectoryEntries::open(directory)?;
    while let Some((name, kind, number)) = entries.next()? {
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
    Err(io::Error::new(
        io::ErrorKind::NotFound,
        "exact APFS directory entry not found",
    ))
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

fn source_modified(metadata: &Metadata) -> io::Result<u64> {
    let invalid = || io::Error::new(io::ErrorKind::InvalidData, "APFS source modification time");
    let seconds = u64::try_from(metadata.mtime()).map_err(|_| invalid())?;
    let nanos = u64::try_from(metadata.mtime_nsec()).map_err(|_| invalid())?;
    if nanos >= 1_000_000_000 {
        return Err(invalid());
    }
    seconds
        .checked_mul(1_000_000_000)
        .and_then(|seconds| seconds.checked_add(nanos))
        .ok_or_else(invalid)
}

fn changed() -> io::Error {
    io::Error::new(
        io::ErrorKind::InvalidData,
        "observed APFS file or placement changed",
    )
}

#[cfg(all(test, target_os = "macos"))]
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
    fn readonly_lease_keeps_original_nested_directory_and_rechecks_emptiness() -> io::Result<()> {
        let fixture = tempfile::tempdir()?;
        let profile = private_profile(fixture.path())?;
        let stage = profile.join("Stage");
        let journal = stage.join("Journal");
        fs::DirBuilder::new().mode(0o700).create(&stage)?;
        fs::DirBuilder::new().mode(0o700).create(&journal)?;
        let support =
            DarwinApfsReadDirectory::from_authorized_descriptor(File::open(fixture.path())?)?;
        let lease = support.lease_existing_profile(OsStr::new("PrivateProfile"), 16)?;
        assert_eq!(lease.profile_coordinates()?, fs::canonicalize(&profile)?);
        let original =
            lease.open_private_directory(&[OsStr::new("Stage"), OsStr::new("Journal")])?;
        lease.verify_private_directory(&original, true)?;
        let residue = journal.join("unsettled");
        fs::write(&residue, b"unsettled")?;
        assert_eq!(
            lease
                .verify_private_directory(&original, true)
                .unwrap_err()
                .kind(),
            io::ErrorKind::DirectoryNotEmpty
        );
        fs::remove_file(residue)?;
        lease.verify_private_directory(&original, true)?;
        fs::rename(&stage, profile.join("OriginalStage"))?;
        fs::DirBuilder::new().mode(0o700).create(&stage)?;
        fs::DirBuilder::new().mode(0o700).create(&journal)?;
        assert_eq!(
            lease
                .verify_private_directory(&original, true)
                .unwrap_err()
                .kind(),
            io::ErrorKind::InvalidData
        );
        assert!(
            lease
                .open_private_directory(&[OsStr::new("stage")])
                .is_err()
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
