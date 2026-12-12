//! Native create-only publication under an already-held private profile lease.

use super::{
    DarwinApfsPersistentIdentity, DarwinApfsProfileDirectory, DarwinApfsReadLease,
    DarwinApfsWriteQualification, changed, exact_entry_id, full_sync, native_leaf, require_private,
};
use crate::darwin::{
    qualify_apfs_exclusive_rename, qualify_apfs_persistent_identity, qualify_apfs_swap_rename,
};
use std::ffi::{CStr, OsStr};
use std::fmt;
use std::fs::File;
use std::io::{self, Write};
use std::mem::MaybeUninit;
use std::os::fd::{AsRawFd, FromRawFd};

/// The original APFS profile and advisory instance lock, authorized to publish
/// existing private stages beneath the retained directory. It has no author
/// path, record format, or recovery policy of its own.
pub struct DarwinApfsPrivateWriter {
    lease: DarwinApfsReadLease,
}

#[derive(Debug)]
pub enum DarwinApfsPrivatePublicationError {
    /// The native move was not attempted or explicitly refused a collision.
    NotPublished(io::Error),
    /// The native move may have run and its result or durability could not be
    /// confirmed. The original identities let the caller compare the entries.
    OutcomeUnknown {
        cause: io::Error,
        parent: DarwinApfsPersistentIdentity,
        staged: DarwinApfsPersistentIdentity,
    },
}

impl fmt::Display for DarwinApfsPrivatePublicationError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::NotPublished(cause) => {
                write!(formatter, "Private APFS publication refused: {cause}")
            }
            Self::OutcomeUnknown { cause, .. } => {
                write!(
                    formatter,
                    "Private APFS publication outcome is unknown: {cause}"
                )
            }
        }
    }
}

impl std::error::Error for DarwinApfsPrivatePublicationError {
    fn source(&self) -> Option<&(dyn std::error::Error + 'static)> {
        match self {
            Self::NotPublished(cause) | Self::OutcomeUnknown { cause, .. } => Some(cause),
        }
    }
}

impl DarwinApfsReadLease {
    /// Retain the same locked file description while qualifying publication on
    /// the original local APFS mount. A read-only caller never enters this path.
    pub fn into_private_writer(self) -> io::Result<DarwinApfsPrivateWriter> {
        self.check()?;
        require_private(&self.support.file, self.uid, 0o700)?;
        let profile = &self.profile.0;
        qualify_apfs_persistent_identity(&profile.file, libc::O_RDONLY, profile.identity)?;
        qualify_apfs_exclusive_rename(&profile.file)?;
        self.check()?;
        Ok(DarwinApfsPrivateWriter { lease: self })
    }
}

impl DarwinApfsPrivateWriter {
    pub fn read_lease(&self) -> &DarwinApfsReadLease {
        &self.lease
    }

    pub fn open_private_directory(
        &self,
        relative: &[&OsStr],
    ) -> io::Result<DarwinApfsProfileDirectory> {
        self.lease.open_private_directory(relative)
    }

    /// Bind the stage before accepting it for publication. Hold the resulting
    /// qualification rather than reopening a pending path at commit time.
    pub fn qualify_staged_file<'lease>(
        &'lease self,
        directory: &'lease DarwinApfsProfileDirectory,
        name: &OsStr,
    ) -> io::Result<DarwinApfsWriteQualification<'lease>> {
        self.lease.qualify_file_for_write(Some(directory), name)
    }

    /// Write one complete private record through its create-only descriptor.
    /// A refused or unconfirmed publication leaves surviving originals intact.
    pub fn write_private_create(
        &self,
        directory: &DarwinApfsProfileDirectory,
        temporary: &OsStr,
        destination: &OsStr,
        bytes: &[u8],
    ) -> Result<
        (DarwinApfsPersistentIdentity, DarwinApfsPersistentIdentity),
        DarwinApfsPrivatePublicationError,
    > {
        use DarwinApfsPrivatePublicationError::NotPublished;

        if temporary == destination {
            return Err(NotPublished(changed()));
        }
        native_leaf(destination).map_err(NotPublished)?;
        let staged = self.write_stage(directory, temporary, bytes)?;
        self.publish_private_create(staged, destination)
    }

    /// Publish a replacement while retaining the checked previous object under
    /// the stage name. The owner can reconcile both originals after uncertainty.
    pub fn replace_private_record(
        &self,
        directory: &DarwinApfsProfileDirectory,
        temporary: &OsStr,
        destination: &OsStr,
        expected: (
            (DarwinApfsPersistentIdentity, DarwinApfsPersistentIdentity),
            &[u8],
        ),
        bytes: &[u8],
    ) -> Result<
        (DarwinApfsPersistentIdentity, DarwinApfsPersistentIdentity),
        DarwinApfsPrivatePublicationError,
    > {
        use DarwinApfsPrivatePublicationError::{NotPublished, OutcomeUnknown};

        if temporary == destination {
            return Err(NotPublished(changed()));
        }
        let target = native_leaf(destination).map_err(NotPublished)?;
        let prior = self
            .qualify_staged_file(directory, destination)
            .map_err(NotPublished)?;
        let verify_prior = || {
            if prior.recheck()? != expected.0
                || prior.original.read_bounded(expected.1.len())? != expected.1
            {
                return Err(changed());
            }
            Ok(())
        };
        verify_prior().map_err(NotPublished)?;
        if expected.1 == bytes {
            return Ok(expected.0);
        }
        let parent = &prior.original.parent.file;
        qualify_apfs_swap_rename(parent).map_err(NotPublished)?;
        let staged = self.write_stage(directory, temporary, bytes)?;
        let identities = staged.recheck().map_err(NotPublished)?;
        full_sync(&staged.writable).map_err(NotPublished)?;
        verify_prior().map_err(NotPublished)?;
        staged.recheck().map_err(NotPublished)?;
        let unknown = |cause| OutcomeUnknown {
            cause,
            parent: identities.0,
            staged: identities.1,
        };
        // SAFETY: both names are single components of the same held directory.
        // RENAME_SWAP retains the previous destination even if an uncooperative
        // process changes a name between verification and the system call.
        let status = unsafe {
            libc::renameatx_np(
                parent.as_raw_fd(),
                staged.original.leaf.as_ptr(),
                parent.as_raw_fd(),
                target.as_ptr(),
                libc::RENAME_SWAP,
            )
        };
        if status != 0 {
            return Err(unknown(io::Error::last_os_error()));
        }
        let verify = || {
            if staged.recheck_at(&target)? != identities
                || prior.recheck_at(&staged.original.leaf)? != expected.0
            {
                return Err(changed());
            }
            Ok(())
        };
        verify().map_err(unknown)?;
        sync_parent_and_file(parent, &staged.writable).map_err(unknown)?;
        verify().map_err(unknown)?;
        Ok(identities)
    }

    fn write_stage<'lease>(
        &'lease self,
        directory: &'lease DarwinApfsProfileDirectory,
        temporary: &OsStr,
        bytes: &[u8],
    ) -> Result<DarwinApfsWriteQualification<'lease>, DarwinApfsPrivatePublicationError> {
        use DarwinApfsPrivatePublicationError::NotPublished;

        let stage_name = native_leaf(temporary).map_err(NotPublished)?;
        self.lease
            .verify_private_directory(directory, false)
            .map_err(NotPublished)?;
        require_private(&self.lease.support.file, self.lease.uid, 0o700).map_err(NotPublished)?;
        let parent = directory.directories.last().expect("nonempty chain");
        qualify_apfs_persistent_identity(&parent.0.file, libc::O_RDONLY, parent.0.identity)
            .map_err(NotPublished)?;
        qualify_apfs_exclusive_rename(&parent.0.file).map_err(NotPublished)?;
        // SAFETY: the retained parent is open, and the exclusive relative
        // create accepts only the validated, NUL-terminated single component.
        let fd = unsafe {
            libc::openat(
                parent.0.file.as_raw_fd(),
                stage_name.as_ptr(),
                libc::O_RDWR | libc::O_CREAT | libc::O_EXCL | libc::O_NOFOLLOW | libc::O_CLOEXEC,
                0o600 as libc::c_int,
            )
        };
        if fd < 0 {
            return Err(NotPublished(io::Error::last_os_error()));
        }
        // SAFETY: openat returned one new owned descriptor.
        let writable = unsafe { File::from_raw_fd(fd) };
        let original = parent
            .open_leaf(temporary, self.lease.directory_entry_budget)
            .map_err(NotPublished)?;
        let mut staged = DarwinApfsWriteQualification {
            lease: &self.lease,
            directory: Some(directory),
            original,
            writable,
        };
        staged.recheck().map_err(NotPublished)?;
        staged.writable.write_all(bytes).map_err(NotPublished)?;
        Ok(staged)
    }

    /// Publish the same already-open stage at an unused name in its original
    /// parent. The caller supplies a fully written private stage and keeps its
    /// own record and operation semantics. This never retries or removes either
    /// name if verification fails.
    pub fn publish_private_create(
        &self,
        staged: DarwinApfsWriteQualification<'_>,
        destination: &OsStr,
    ) -> Result<
        (DarwinApfsPersistentIdentity, DarwinApfsPersistentIdentity),
        DarwinApfsPrivatePublicationError,
    > {
        use DarwinApfsPrivatePublicationError::{NotPublished, OutcomeUnknown};

        if !std::ptr::eq(staged.lease, &self.lease) || staged.directory.is_none() {
            return Err(NotPublished(changed()));
        }
        let target = native_leaf(destination).map_err(NotPublished)?;
        let parent = &staged.original.parent.file;
        let identities = staged.recheck().map_err(NotPublished)?;
        qualify_apfs_exclusive_rename(parent).map_err(NotPublished)?;
        require_absent(parent, &target).map_err(NotPublished)?;
        full_sync(&staged.writable).map_err(NotPublished)?;
        staged.recheck().map_err(NotPublished)?;

        let unknown = |cause| OutcomeUnknown {
            cause,
            parent: identities.0,
            staged: identities.1,
        };
        // SAFETY: both relative names are single NUL-terminated components of
        // the same live parent, and RENAME_EXCL never displaces an occupant.
        let status = unsafe {
            libc::renameatx_np(
                parent.as_raw_fd(),
                staged.original.leaf.as_ptr(),
                parent.as_raw_fd(),
                target.as_ptr(),
                libc::RENAME_EXCL,
            )
        };
        if status != 0 {
            let cause = io::Error::last_os_error();
            return Err(if cause.raw_os_error() == Some(libc::EEXIST) {
                NotPublished(cause)
            } else {
                unknown(cause)
            });
        }

        let verify = || {
            if staged.recheck_at(&target)? != identities {
                return Err(changed());
            }
            // Check the exact old name without trusting an unbounded scan or
            // treating an unexpected entry kind as absence.
            match exact_entry_id(
                parent,
                &staged.original.leaf,
                libc::DT_REG,
                self.lease.directory_entry_budget,
            ) {
                Err(error) if error.kind() == io::ErrorKind::NotFound => Ok(()),
                Err(error) => Err(error),
                Ok(_) => Err(changed()),
            }
        };
        verify().map_err(unknown)?;
        sync_parent_and_file(parent, &staged.writable).map_err(unknown)?;
        verify().map_err(unknown)?;
        Ok(identities)
    }
}

fn sync_parent_and_file(parent: &File, file: &File) -> io::Result<()> {
    // SAFETY: the original directory descriptor remains open and leased.
    if unsafe { libc::fsync(parent.as_raw_fd()) } != 0 {
        return Err(io::Error::last_os_error());
    }
    // F_FULLFSYNC also flushes previously fsynced data on the same device.
    full_sync(file)
}

fn require_absent(parent: &File, name: &CStr) -> io::Result<()> {
    let mut state = MaybeUninit::<libc::stat>::uninit();
    // SAFETY: fstatat receives live storage and one relative name. It does not
    // follow even a dangling destination link or create an entry.
    let status = unsafe {
        libc::fstatat(
            parent.as_raw_fd(),
            name.as_ptr(),
            state.as_mut_ptr(),
            libc::AT_SYMLINK_NOFOLLOW,
        )
    };
    if status == 0 {
        return Err(io::Error::from_raw_os_error(libc::EEXIST));
    }
    let error = io::Error::last_os_error();
    if error.raw_os_error() == Some(libc::ENOENT) {
        Ok(())
    } else {
        Err(error)
    }
}
