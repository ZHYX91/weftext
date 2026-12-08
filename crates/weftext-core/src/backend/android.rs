//! Read authority for an Android app-private storage descriptor.
//!
//! The trusted Application supplies an FD opened from its own
//! `noBackupFilesDir`. Kernel ownership and mount evidence constrain each
//! subsequent open. The advisory lease coordinates other instances of this
//! same owner. The API does not enroll a Core profile or mutate storage.

use std::ffi::{CStr, CString, OsStr};
use std::fs::{File, Metadata};
use std::io::{self, Read};
use std::mem::MaybeUninit;
use std::os::fd::{AsRawFd, FromRawFd, OwnedFd};
use std::os::unix::ffi::OsStrExt;
use std::os::unix::fs::MetadataExt;
use std::path::Path;

#[cfg(any(feature = "android-settled-read", feature = "android-storage-fixture"))]
mod create;
#[cfg(feature = "android-storage-fixture")]
pub(crate) mod draft;
mod identity;
#[cfg(feature = "android-storage-fixture")]
mod journal_fixture;
#[cfg(feature = "android-settled-read")]
mod provision;
#[cfg(feature = "android-storage-fixture")]
pub(crate) mod save;
#[cfg(feature = "android-settled-read")]
pub(crate) mod settled;
#[cfg(feature = "android-settled-read")]
mod source;
#[cfg(feature = "android-storage-fixture")]
mod write;
#[cfg(feature = "android-storage-fixture")]
pub use draft::exercise_original_draft;
pub use identity::AndroidExtIdentity;
#[cfg(feature = "android-storage-fixture")]
pub use journal_fixture::exercise_original_journal;
#[cfg(feature = "android-settled-read")]
pub use provision::AndroidAppOriginal;
#[cfg(feature = "android-storage-fixture")]
pub use save::{AndroidPrivateAuthorProbe, AndroidPrivateAuthorWitness};
#[cfg(feature = "android-settled-read")]
pub use source::{AndroidOriginalSource, AndroidOriginalSourceSelection};
#[cfg(feature = "android-storage-fixture")]
pub use write::{AndroidFixturePublication, AndroidPublicationError};

// Android filesystem app IDs, including secondary users and work profiles.
const APP_ID_OFFSET: u32 = 100_000;
const FIRST_APP_ID: u32 = 10_000;
const LAST_APP_ID: u32 = 19_999;
const PROFILE_LEAF: &CStr = c"weftext-profile";
const JOURNAL_LEAF: &CStr = c"journal";
const INSTANCE_LOCK_LEAF: &CStr = c"instance.lock";
const OBJECT_TOKEN_ATTRIBUTE: &CStr = c"user.weftext.app-private-object-v1";
const TOKEN_BYTES: usize = 16;
const MAX_COMPONENT_BYTES: usize = 255;
const MAX_RELATIVE_PATH_BYTES: usize = 4095;

/// An expected object token supplied by the trusted owner.
/// Its value is an identity witness. Directory and process authorization
/// come from the descriptor and the enclosing application scope.
#[derive(Clone, Copy, PartialEq, Eq)]
pub struct AndroidStorageToken([u8; TOKEN_BYTES]);

impl AndroidStorageToken {
    pub fn from_bytes(bytes: [u8; TOKEN_BYTES]) -> io::Result<Self> {
        if bytes == [0; TOKEN_BYTES] {
            return Err(invalid_input("An Android storage token must be nonzero"));
        }
        Ok(Self(bytes))
    }
}

/// A held Android app-private directory and an independent exclusive lease.
/// The mount ID qualifies this live scope only.
pub struct AndroidPrivateStorage {
    root: File,
    uid: u32,
    mount: u64,
}

impl AndroidPrivateStorage {
    /// The Application supplies its actual framework `noBackupFilesDir` FD.
    /// This constructor deliberately has no path-based or renderer entry point.
    pub fn qualify(no_backup: OwnedFd) -> io::Result<Self> {
        // SAFETY: getuid and geteuid only observe the current process credentials.
        let (real_uid, uid) = unsafe { (libc::getuid(), libc::geteuid()) };
        if uid != real_uid || !(FIRST_APP_ID..=LAST_APP_ID).contains(&(uid % APP_ID_OFFSET)) {
            return Err(denied(
                "Android storage requires the application process UID",
            ));
        }

        let original = File::from(no_backup);
        let original_metadata = qualify_metadata(&original, uid, Kind::Directory)?;
        let mount = observed_mount(&original)?;
        // A dup would share the existing open-file description and its lock.
        // The new description is private to this capability for its lifetime.
        let root = open_relative(&original, c".", Kind::Directory)?;
        let reopened_metadata = qualify_metadata(&root, uid, Kind::Directory)?;
        require_mount(&root, mount)?;
        if reopened_metadata.dev() != original_metadata.dev()
            || reopened_metadata.ino() != original_metadata.ino()
        {
            return Err(denied("The reopened Android lease directory changed"));
        }
        lock_exclusive(&root)?;
        Ok(Self { root, uid, mount })
    }

    /// Open an existing directory by canonical, UTF-8 components under the held
    /// root. Its original token must already be attached to the selected FD.
    pub fn open_original_directory(
        &self,
        relative: &Path,
        expected: AndroidStorageToken,
    ) -> io::Result<AndroidOriginalDirectory<'_>> {
        self.open_original_directory_from(&self.root, relative, expected)
    }

    /// Retain the exact previously enrolled child of this framework root.
    /// The caller supplies the original token from trusted enrollment.
    pub fn open_existing_profile(
        self,
        expected: AndroidStorageToken,
    ) -> io::Result<AndroidPrivateProfile> {
        let directory = self.open_owned(&self.root, PROFILE_LEAF, Kind::Directory)?;
        require_original_token(&directory, expected)?;
        Ok(AndroidPrivateProfile {
            owner: self,
            directory,
            expected,
        })
    }

    fn open_original_directory_from(
        &self,
        root: &File,
        relative: &Path,
        expected: AndroidStorageToken,
    ) -> io::Result<AndroidOriginalDirectory<'_>> {
        let bytes = relative.as_os_str().as_bytes();
        if bytes.len() > MAX_RELATIVE_PATH_BYTES {
            return Err(invalid_input(
                "Android storage relative path exceeds its byte limit",
            ));
        }
        let components = bytes
            .split(|byte| *byte == b'/')
            .map(name_component)
            .collect::<io::Result<Vec<_>>>()?;
        let mut directory = root.try_clone()?;
        for component in components {
            directory = self.open_owned(&directory, &component, Kind::Directory)?;
        }
        require_original_token(&directory, expected)?;
        Ok(AndroidOriginalDirectory {
            directory,
            owner: self,
            token: expected,
        })
    }

    fn open_original_file_from(
        &self,
        parent: &File,
        leaf: &OsStr,
        expected: AndroidStorageToken,
    ) -> io::Result<AndroidOriginalFile<'_>> {
        let name = name_component(leaf.as_bytes())?;
        let file = self.open_owned(parent, &name, Kind::File)?;
        require_original_token(&file, expected)?;
        Ok(AndroidOriginalFile {
            file,
            owner: self,
            token: expected,
        })
    }

    fn open_owned(&self, parent: &File, name: &CStr, kind: Kind) -> io::Result<File> {
        let opened = open_relative(parent, name, kind)?;
        qualify_metadata(&opened, self.uid, kind)?;
        require_mount(&opened, self.mount)?;
        Ok(opened)
    }
}

/// The fixed enrolled Android profile and its original application lease.
/// New opens stay relative to that profile and require its original token.
pub struct AndroidPrivateProfile {
    owner: AndroidPrivateStorage,
    directory: File,
    expected: AndroidStorageToken,
}

impl AndroidPrivateProfile {
    /// Admit the first settled reader only for an original, empty journal.
    /// The retained directory is inspected directly, without layout repair.
    pub fn require_empty_journal(
        self,
        journal_token: AndroidStorageToken,
        instance_token: AndroidStorageToken,
    ) -> io::Result<AndroidEmptyJournalProfile> {
        let lease = self.lease_journal(journal_token, instance_token)?;
        require_empty_directory(&lease.journal)?;
        Ok(AndroidEmptyJournalProfile { lease })
    }

    fn lease_journal(
        self,
        journal_token: AndroidStorageToken,
        instance_token: AndroidStorageToken,
    ) -> io::Result<AndroidJournalLease> {
        self.require_original_profile()?;
        let journal = self
            .owner
            .open_owned(&self.directory, JOURNAL_LEAF, Kind::Directory)?;
        require_original_token(&journal, journal_token)?;
        let instance = self
            .owner
            .open_owned(&self.directory, INSTANCE_LOCK_LEAF, Kind::File)?;
        require_original_token(&instance, instance_token)?;
        Ok(AndroidJournalLease {
            profile: self,
            journal,
            journal_token,
            instance,
            instance_token,
            #[cfg(feature = "android-storage-fixture")]
            save_bucket: std::sync::OnceLock::new(),
        })
    }

    pub fn open_original_directory(
        &self,
        relative: &Path,
        expected: AndroidStorageToken,
    ) -> io::Result<AndroidOriginalDirectory<'_>> {
        self.require_original_profile()?;
        self.owner
            .open_original_directory_from(&self.directory, relative, expected)
    }

    pub fn open_original_file(
        &self,
        leaf: &OsStr,
        expected: AndroidStorageToken,
    ) -> io::Result<AndroidOriginalFile<'_>> {
        self.require_original_profile()?;
        self.owner
            .open_original_file_from(&self.directory, leaf, expected)
    }

    fn require_original_profile(&self) -> io::Result<()> {
        let current = self
            .owner
            .open_owned(&self.owner.root, PROFILE_LEAF, Kind::Directory)?;
        require_same_file(&current, &self.directory)?;
        require_original_token(&current, self.expected)
    }
}

/// Holds an original profile lease and its known empty journal FD.
pub struct AndroidEmptyJournalProfile {
    lease: AndroidJournalLease,
}

struct AndroidJournalLease {
    profile: AndroidPrivateProfile,
    journal: File,
    journal_token: AndroidStorageToken,
    instance: File,
    instance_token: AndroidStorageToken,
    #[cfg(feature = "android-storage-fixture")]
    save_bucket: std::sync::OnceLock<(File, AndroidExtIdentity)>,
}

impl AndroidEmptyJournalProfile {
    /// Verify the cut again immediately before handing it to Core.
    pub fn verify(&self) -> io::Result<()> {
        self.lease.verify(true)
    }
}

impl AndroidJournalLease {
    fn verify(&self, require_empty: bool) -> io::Result<()> {
        self.profile.require_original_profile()?;
        let journal = self.profile.owner.open_owned(
            &self.profile.directory,
            JOURNAL_LEAF,
            Kind::Directory,
        )?;
        require_same_file(&journal, &self.journal)?;
        require_original_token(&journal, self.journal_token)?;
        if require_empty {
            require_empty_directory(&journal)?;
        }
        let instance = self.profile.owner.open_owned(
            &self.profile.directory,
            INSTANCE_LOCK_LEAF,
            Kind::File,
        )?;
        require_same_file(&instance, &self.instance)?;
        require_original_token(&instance, self.instance_token)
    }
}

/// The original directory, tied to its live `noBackupFilesDir` owner and lease.
pub struct AndroidOriginalDirectory<'owner> {
    directory: File,
    owner: &'owner AndroidPrivateStorage,
    token: AndroidStorageToken,
}

impl AndroidOriginalDirectory<'_> {
    /// Read an existing single-link regular file relative to the original
    /// directory. This method accepts one exact entry name.
    pub fn open_original_file(
        &self,
        leaf: &OsStr,
        expected: AndroidStorageToken,
    ) -> io::Result<AndroidOriginalFile<'_>> {
        self.owner
            .open_original_file_from(&self.directory, leaf, expected)
    }
}

/// A read-only original file. It cannot escape its directory owner's lease.
pub struct AndroidOriginalFile<'owner> {
    file: File,
    owner: &'owner AndroidPrivateStorage,
    token: AndroidStorageToken,
}

impl Read for AndroidOriginalFile<'_> {
    fn read(&mut self, buffer: &mut [u8]) -> io::Result<usize> {
        self.file.read(buffer)
    }
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum Kind {
    Directory,
    File,
}

fn invalid_input(message: &'static str) -> io::Error {
    io::Error::new(io::ErrorKind::InvalidInput, message)
}

fn denied(message: &'static str) -> io::Error {
    io::Error::new(io::ErrorKind::PermissionDenied, message)
}

fn name_component(bytes: &[u8]) -> io::Result<CString> {
    if bytes.is_empty()
        || bytes.len() > MAX_COMPONENT_BYTES
        || bytes == b"."
        || bytes == b".."
        || bytes.contains(&b'/')
        || std::str::from_utf8(bytes).is_err()
    {
        return Err(invalid_input("Invalid Android storage name component"));
    }
    CString::new(bytes).map_err(|_| invalid_input("Android storage name contains NUL"))
}

fn open_relative(parent: &File, name: &CStr, kind: Kind) -> io::Result<File> {
    open_relative_with_access(parent, name, kind, Access::Read)
}

enum Access {
    Read,
    #[cfg(feature = "android-storage-fixture")]
    ReadWrite,
}

fn open_relative_with_access(
    parent: &File,
    name: &CStr,
    kind: Kind,
    access: Access,
) -> io::Result<File> {
    let kind_flags = match kind {
        Kind::Directory => libc::O_DIRECTORY,
        Kind::File => libc::O_NONBLOCK,
    };
    let access_flags = match access {
        Access::Read => libc::O_RDONLY,
        #[cfg(feature = "android-storage-fixture")]
        Access::ReadWrite => libc::O_RDWR,
    };
    // SAFETY: name is terminated and parent remains open across the call.
    // The flags cannot create, truncate or follow a symlink at this leaf.
    let fd = unsafe {
        libc::openat(
            parent.as_raw_fd(),
            name.as_ptr(),
            access_flags | libc::O_CLOEXEC | libc::O_NOFOLLOW | kind_flags,
        )
    };
    if fd < 0 {
        return Err(io::Error::last_os_error());
    }
    // SAFETY: successful openat returned a new descriptor owned by the caller.
    Ok(unsafe { File::from_raw_fd(fd) })
}

#[cfg(any(feature = "android-settled-read", feature = "android-storage-fixture"))]
fn rename_noreplace(parent: &File, staged: &CStr, destination: &CStr) -> io::Result<()> {
    rename_relative(
        parent,
        staged,
        destination,
        libc::RENAME_NOREPLACE as libc::c_uint,
    )
}

#[cfg(any(feature = "android-settled-read", feature = "android-storage-fixture"))]
fn rename_relative(
    parent: &File,
    staged: &CStr,
    destination: &CStr,
    flags: libc::c_uint,
) -> io::Result<()> {
    let fd = parent.as_raw_fd();
    // SAFETY: the same parent FD and both terminated leaves stay live across the call.
    let status = unsafe { libc::renameat2(fd, staged.as_ptr(), fd, destination.as_ptr(), flags) };
    if status != 0 {
        return Err(io::Error::last_os_error());
    }
    Ok(())
}

fn qualify_metadata(file: &File, uid: u32, kind: Kind) -> io::Result<Metadata> {
    let metadata = file.metadata()?;
    let matching_kind = match kind {
        Kind::Directory => metadata.is_dir(),
        Kind::File => metadata.is_file() && metadata.nlink() == 1,
    };
    let mode = metadata.mode();
    if !matching_kind
        || metadata.uid() != uid
        || mode & libc::S_IWOTH != 0
        || (mode & libc::S_IWGRP != 0 && metadata.gid() != uid)
    {
        return Err(denied(
            "Android storage object has unqualified type, owner or mode",
        ));
    }
    Ok(metadata)
}

fn require_same_file(current: &File, original: &File) -> io::Result<()> {
    let current = current.metadata()?;
    let original = original.metadata()?;
    if current.dev() != original.dev() || current.ino() != original.ino() {
        return Err(denied("The enrolled Android storage object changed"));
    }
    Ok(())
}

fn lock_exclusive(file: &File) -> io::Result<()> {
    // SAFETY: the caller retains the original file throughout the lease.
    if unsafe { libc::flock(file.as_raw_fd(), libc::LOCK_EX | libc::LOCK_NB) } != 0 {
        return Err(io::Error::last_os_error());
    }
    Ok(())
}

fn require_empty_directory(directory: &File) -> io::Result<()> {
    if !walk_directory(directory, |_| Ok(false))? {
        return Err(io::Error::new(
            io::ErrorKind::InvalidData,
            "An original Android storage directory requires reconciliation",
        ));
    }
    Ok(())
}

fn walk_directory(
    directory: &File,
    mut visit: impl FnMut(&CStr) -> io::Result<bool>,
) -> io::Result<bool> {
    struct Stream(*mut libc::DIR);
    impl Drop for Stream {
        fn drop(&mut self) {
            // SAFETY: a successful fdopendir owns exactly one descriptor.
            unsafe { libc::closedir(self.0) };
        }
    }

    // Start a fresh directory position. fdopendir takes ownership only when
    // it succeeds, and never shares the held directory's read position.
    let reader = open_relative(directory, c".", Kind::Directory)?;
    require_same_file(&reader, directory)?;
    // SAFETY: reader still owns the live, readable directory descriptor.
    let stream = unsafe { libc::fdopendir(reader.as_raw_fd()) };
    if stream.is_null() {
        return Err(io::Error::last_os_error());
    }
    std::mem::forget(reader);
    let stream = Stream(stream);
    loop {
        // SAFETY: readdir uses the original live stream and thread-local errno.
        let entry = unsafe {
            *libc::__errno() = 0;
            libc::readdir(stream.0)
        };
        if entry.is_null() {
            // SAFETY: __errno returns the current thread's errno slot.
            let error = unsafe { *libc::__errno() };
            return if error == 0 {
                Ok(true)
            } else {
                Err(io::Error::from_raw_os_error(error))
            };
        }
        // SAFETY: readdir returned a live dirent whose d_name is terminated.
        // The name is used before advancing the stream.
        let name = unsafe { CStr::from_ptr((*entry).d_name.as_ptr()) };
        if name != c"." && name != c".." && !visit(name)? {
            return Ok(false);
        }
    }
}

fn observed_mount(file: &File) -> io::Result<u64> {
    let mut observation = MaybeUninit::<libc::statx>::zeroed();
    // SAFETY: the FD is live, the empty path selects that exact FD and the
    // output points to a full writable statx buffer for the pinned Android ABI.
    let status = unsafe {
        libc::statx(
            file.as_raw_fd(),
            c"".as_ptr(),
            libc::AT_EMPTY_PATH,
            libc::STATX_MNT_ID,
            observation.as_mut_ptr(),
        )
    };
    if status != 0 {
        return Err(io::Error::last_os_error());
    }
    // SAFETY: statx succeeded, and unreported integer fields started at zero.
    let observation = unsafe { observation.assume_init() };
    if observation.stx_mask & libc::STATX_MNT_ID == 0 || observation.stx_mnt_id == 0 {
        return Err(io::Error::new(
            io::ErrorKind::Unsupported,
            "Android storage mount identity is unavailable",
        ));
    }
    Ok(observation.stx_mnt_id)
}

fn require_mount(file: &File, expected: u64) -> io::Result<()> {
    if observed_mount(file)? != expected {
        return Err(io::Error::from_raw_os_error(libc::EXDEV));
    }
    Ok(())
}

fn observed_token(file: &File) -> io::Result<AndroidStorageToken> {
    let mut actual = [0; TOKEN_BYTES];
    // SAFETY: the FD and C string live across the call and the buffer is
    // writable for the exact length passed to fgetxattr.
    let size = unsafe {
        libc::fgetxattr(
            file.as_raw_fd(),
            OBJECT_TOKEN_ATTRIBUTE.as_ptr(),
            actual.as_mut_ptr().cast(),
            actual.len(),
        )
    };
    if size < 0 {
        return Err(io::Error::last_os_error());
    }
    if size as usize != TOKEN_BYTES || actual == [0; TOKEN_BYTES] {
        return Err(io::Error::new(
            io::ErrorKind::InvalidData,
            "Android storage original token changed",
        ));
    }
    Ok(AndroidStorageToken(actual))
}

fn require_original_token(file: &File, expected: AndroidStorageToken) -> io::Result<()> {
    if observed_token(file)? != expected {
        return Err(io::Error::new(
            io::ErrorKind::InvalidData,
            "Android storage original token changed",
        ));
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn relative_components_require_an_exact_utf8_name() {
        assert_eq!(
            name_component("笔记.typ".as_bytes()).unwrap().to_bytes(),
            "笔记.typ".as_bytes()
        );
        for invalid in [b"".as_slice(), b".", b"..", b"a/b", b"x\0y", b"\xff"] {
            assert_eq!(
                name_component(invalid).unwrap_err().kind(),
                io::ErrorKind::InvalidInput
            );
        }
        assert!(name_component(&[b'a'; MAX_COMPONENT_BYTES + 1]).is_err());
    }

    #[test]
    fn the_empty_object_token_is_unsupported() {
        assert!(AndroidStorageToken::from_bytes([0; TOKEN_BYTES]).is_err());
        assert!(AndroidStorageToken::from_bytes([1; TOKEN_BYTES]).is_ok());
    }
}
