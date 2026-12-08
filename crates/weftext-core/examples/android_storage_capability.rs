#![cfg(target_os = "android")]

use std::ffi::{CStr, OsStr};
use std::fs::{File, Metadata};
use std::io::{self, Read, Write};
use std::mem::MaybeUninit;
use std::os::fd::{AsRawFd, BorrowedFd, FromRawFd, RawFd};
use std::os::unix::ffi::OsStrExt;
use std::os::unix::fs::MetadataExt;
use std::path::Path;
use weftext_core::android_storage::{
    AndroidExtIdentity, AndroidFixturePublication, AndroidOriginalDirectory, AndroidPrivateStorage,
    AndroidPublicationError, AndroidStorageToken, exercise_original_draft,
    exercise_original_journal,
};

const FIXTURE: &CStr = c"weftext-core-capability-fixture";
const LEAF: &CStr = c"profile";
const RETAINED_DIRECTORY: &CStr = c"retained-profile";
const SOURCE: &CStr = c"original.typ";
const RETAINED: &CStr = c"retained.typ";
const HARD_LINK: &CStr = c"hard-link";
const SYMLINK: &CStr = c"file-link";
const DIRECTORY_LINK: &CStr = c"directory-link";
const TOKEN_ATTRIBUTE: &CStr = c"user.weftext.app-private-object-v1";
const DIRECTORY_TOKEN: [u8; 16] = [0x33; 16];
const FILE_TOKEN: [u8; 16] = [0x5a; 16];
const OTHER_TOKEN: [u8; 16] = [0x69; 16];
const ORIGINAL: &[u8] = b"Original storage capability fixture.\n";
const PUBLICATION_FIXTURE: &CStr = c"weftext-core-publication-fixture";
const STAGED: &CStr = c"staged.typ";
const RETAINED_STAGE: &CStr = c"retained-stage.typ";
const OCCUPIED: &CStr = c"occupied.typ";
const PUBLISHED: &CStr = c"published.typ";
const OCCUPIED_BYTES: &[u8] = b"Original destination fixture.\n";

fn syscall(status: i32) -> io::Result<()> {
    if status < 0 {
        Err(io::Error::last_os_error())
    } else {
        Ok(())
    }
}

fn create_dir(parent: RawFd, name: &CStr) -> io::Result<File> {
    // SAFETY: parent is held by the test and name is a terminated leaf.
    syscall(unsafe { libc::mkdirat(parent, name.as_ptr(), 0o700) })?;
    // SAFETY: as above. A failed open cannot be mistaken for an owned FD.
    let fd = unsafe {
        libc::openat(
            parent,
            name.as_ptr(),
            libc::O_RDONLY | libc::O_DIRECTORY | libc::O_NOFOLLOW | libc::O_CLOEXEC,
        )
    };
    syscall(fd)?;
    // SAFETY: successful openat created a new owned descriptor.
    Ok(unsafe { File::from_raw_fd(fd) })
}

fn create_file(parent: RawFd, name: &CStr, bytes: &[u8]) -> io::Result<File> {
    // SAFETY: parent is held by the test and name is a terminated leaf.
    let fd = unsafe {
        libc::openat(
            parent,
            name.as_ptr(),
            libc::O_RDWR | libc::O_NOFOLLOW | libc::O_CLOEXEC | libc::O_CREAT | libc::O_EXCL,
            0o600,
        )
    };
    syscall(fd)?;
    // SAFETY: successful openat created a new owned descriptor.
    let mut file = unsafe { File::from_raw_fd(fd) };
    file.write_all(bytes)?;
    Ok(file)
}

fn create_token(file: &File, token: &[u8; 16]) -> io::Result<()> {
    // SAFETY: file, nul-terminated attribute and fixed-size input remain live.
    syscall(unsafe {
        libc::fsetxattr(
            file.as_raw_fd(),
            TOKEN_ATTRIBUTE.as_ptr(),
            token.as_ptr().cast(),
            token.len(),
            libc::XATTR_CREATE,
        )
    })
}

fn seed_token(file: &File, token: &[u8; 16]) -> io::Result<()> {
    create_token(file, token)?;
    file.sync_all()
}

struct Fixture {
    root: RawFd,
    outer: File,
    profile: Option<File>,
}

impl Drop for Fixture {
    fn drop(&mut self) {
        if let Some(profile) = &self.profile {
            for name in [SOURCE, RETAINED, SYMLINK, HARD_LINK] {
                // SAFETY: exact synthetic names in this run's own directory.
                unsafe { libc::unlinkat(profile.as_raw_fd(), name.as_ptr(), 0) };
            }
        }
        // SAFETY: exact synthetic names beneath the original live descriptors.
        unsafe {
            libc::unlinkat(self.outer.as_raw_fd(), DIRECTORY_LINK.as_ptr(), 0);
            libc::unlinkat(self.outer.as_raw_fd(), LEAF.as_ptr(), libc::AT_REMOVEDIR);
            libc::unlinkat(
                self.outer.as_raw_fd(),
                RETAINED_DIRECTORY.as_ptr(),
                libc::AT_REMOVEDIR,
            );
            libc::unlinkat(self.root, FIXTURE.as_ptr(), libc::AT_REMOVEDIR);
        }
    }
}

fn checked<T>(result: io::Result<T>, stage: i32) -> Result<T, i32> {
    result.map_err(|error| stage * 4096 + error.raw_os_error().unwrap_or(0))
}

fn require(condition: bool, stage: i32) -> Result<(), i32> {
    if condition { Ok(()) } else { Err(stage * 4096) }
}

fn directory_path() -> &'static Path {
    Path::new("weftext-core-capability-fixture/profile")
}

fn original_bytes(
    owner: &AndroidPrivateStorage,
    leaf: &str,
    directory_token: AndroidStorageToken,
    file_token: AndroidStorageToken,
) -> io::Result<Vec<u8>> {
    let directory = owner.open_original_directory(directory_path(), directory_token)?;
    let mut bytes = Vec::new();
    directory
        .open_original_file(OsStr::new(leaf), file_token)?
        .take((ORIGINAL.len() + 1) as u64)
        .read_to_end(&mut bytes)?;
    Ok(bytes)
}

fn observe_ext_identity(
    owner: &AndroidPrivateStorage,
    profile: &File,
    directory_token: AndroidStorageToken,
    file_token: AndroidStorageToken,
) -> io::Result<Option<(AndroidExtIdentity, AndroidExtIdentity)>> {
    let mut filesystem = MaybeUninit::<libc::statfs>::zeroed();
    // SAFETY: profile and the complete statfs output buffer are live.
    syscall(unsafe { libc::fstatfs(profile.as_raw_fd(), filesystem.as_mut_ptr()) })?;
    // SAFETY: the statfs call succeeded.
    let filesystem = unsafe { filesystem.assume_init() };
    let directory = owner.open_original_directory(directory_path(), directory_token)?;
    let file = directory.open_original_file(OsStr::new("original.typ"), file_token)?;
    let directory_identity = directory.ext_identity();
    let file_identity = file.ext_identity();
    if filesystem.f_type == 0xef53 {
        return Ok(Some((directory_identity?, file_identity?)));
    }
    for observation in [directory_identity, file_identity] {
        if !matches!(observation, Err(error) if error.kind() == io::ErrorKind::Unsupported) {
            return Err(io::Error::other("Unexpected non-ext inode evidence"));
        }
    }
    Ok(None)
}

fn exercise(root: BorrowedFd<'_>) -> Result<i32, i32> {
    let owner = checked(
        root.try_clone_to_owned()
            .and_then(AndroidPrivateStorage::qualify),
        1,
    )?;
    let second = checked(root.try_clone_to_owned(), 2)?;
    require(
        AndroidPrivateStorage::qualify(second)
            .err()
            .and_then(|error| error.raw_os_error())
            == Some(libc::EWOULDBLOCK),
        2,
    )?;

    // This exact fixture path must be absent. All mutations below belong
    // exclusively to the disposable instrumentation package.
    let mut fixture = Fixture {
        root: root.as_raw_fd(),
        outer: checked(create_dir(root.as_raw_fd(), FIXTURE), 3)?,
        profile: None,
    };
    let outer = fixture.outer.as_raw_fd();
    let profile = fixture.profile.insert(checked(create_dir(outer, LEAF), 4)?);
    checked(seed_token(profile, &DIRECTORY_TOKEN), 5)?;
    let file = checked(create_file(profile.as_raw_fd(), SOURCE, ORIGINAL), 6)?;
    checked(seed_token(&file, &FILE_TOKEN), 7)?;
    drop(file);

    let directory_token = checked(AndroidStorageToken::from_bytes(DIRECTORY_TOKEN), 8)?;
    let file_token = checked(AndroidStorageToken::from_bytes(FILE_TOKEN), 8)?;
    let other_token = checked(AndroidStorageToken::from_bytes(OTHER_TOKEN), 8)?;
    let ext_identity = checked(
        observe_ext_identity(&owner, profile, directory_token, file_token),
        50,
    )?;
    let profile = profile.as_raw_fd();
    require(
        checked(
            original_bytes(&owner, "original.typ", directory_token, file_token),
            9,
        )? == ORIGINAL,
        9,
    )?;
    require(
        owner
            .open_original_directory(directory_path(), other_token)
            .err()
            .is_some_and(|error| error.kind() == io::ErrorKind::InvalidData),
        10,
    )?;
    require(
        original_bytes(&owner, "original.typ", directory_token, other_token)
            .err()
            .is_some_and(|error| error.kind() == io::ErrorKind::InvalidData),
        11,
    )?;
    require(
        owner
            .open_original_directory(
                Path::new("weftext-core-capability-fixture/../profile"),
                directory_token,
            )
            .err()
            .is_some_and(|error| error.kind() == io::ErrorKind::InvalidInput),
        12,
    )?;
    require(
        original_bytes(&owner, "../original.typ", directory_token, file_token)
            .err()
            .is_some_and(|error| error.kind() == io::ErrorKind::InvalidInput),
        13,
    )?;

    // SAFETY: each symlink is explicitly created within the disposable fixture.
    checked(
        syscall(unsafe { libc::symlinkat(LEAF.as_ptr(), outer, DIRECTORY_LINK.as_ptr()) }),
        14,
    )?;
    require(
        owner
            .open_original_directory(
                Path::new("weftext-core-capability-fixture/directory-link"),
                directory_token,
            )
            .err()
            .and_then(|error| error.raw_os_error())
            .is_some_and(|error| [libc::ENOTDIR, libc::ELOOP].contains(&error)),
        14,
    )?;
    // SAFETY: each relative leaf is terminated and profile is still held.
    checked(
        syscall(unsafe { libc::symlinkat(SOURCE.as_ptr(), profile, SYMLINK.as_ptr()) }),
        15,
    )?;
    require(
        original_bytes(&owner, "file-link", directory_token, file_token)
            .err()
            .and_then(|error| error.raw_os_error())
            == Some(libc::ELOOP),
        15,
    )?;
    // SAFETY: both names are fixture leaves beneath one held descriptor.
    let link =
        syscall(unsafe { libc::linkat(profile, SOURCE.as_ptr(), profile, HARD_LINK.as_ptr(), 0) });
    let hard_link_errno = match link {
        Ok(()) => {
            require(
                original_bytes(&owner, "original.typ", directory_token, file_token)
                    .err()
                    .is_some_and(|error| error.kind() == io::ErrorKind::PermissionDenied),
                16,
            )?;
            // SAFETY: this exact link was created above in the fixture.
            checked(
                syscall(unsafe { libc::unlinkat(profile, HARD_LINK.as_ptr(), 0) }),
                23,
            )?;
            0
        }
        Err(error) => match error.raw_os_error() {
            Some(errno @ (libc::EACCES | libc::EPERM)) => {
                require(
                    original_bytes(&owner, "hard-link", directory_token, file_token)
                        .err()
                        .and_then(|error| error.raw_os_error())
                        == Some(libc::ENOENT),
                    24,
                )?;
                errno
            }
            _ => return checked(Err(error), 16),
        },
    };

    // SAFETY: both names are fixture leaves beneath one held descriptor.
    checked(
        syscall(unsafe { libc::renameat(profile, SOURCE.as_ptr(), profile, RETAINED.as_ptr()) }),
        17,
    )?;
    let replacement = checked(create_file(profile, SOURCE, ORIGINAL), 18)?;
    checked(replacement.sync_all(), 18)?;
    let absent = original_bytes(&owner, "original.typ", directory_token, file_token)
        .err()
        .and_then(|error| error.raw_os_error());
    require(absent == Some(libc::ENODATA), 19)?;
    require(
        checked(
            original_bytes(&owner, "retained.typ", directory_token, file_token),
            20,
        )? == ORIGINAL,
        20,
    )?;

    drop(owner);
    let owner = checked(
        root.try_clone_to_owned()
            .and_then(AndroidPrivateStorage::qualify),
        21,
    )?;
    require(
        checked(
            original_bytes(&owner, "retained.typ", directory_token, file_token),
            22,
        )? == ORIGINAL,
        22,
    )?;
    if let Some((directory_identity, file_identity)) = ext_identity {
        let directory = checked(
            owner.open_original_directory(directory_path(), directory_token),
            51,
        )?;
        require(
            checked(directory.ext_identity(), 51)? == directory_identity,
            51,
        )?;
        let retained = checked(
            directory.open_original_file(OsStr::new("retained.typ"), file_token),
            52,
        )?;
        require(checked(retained.ext_identity(), 52)? == file_identity, 52)?;

        checked(seed_token(&replacement, &FILE_TOKEN), 53)?;
        let substitute = checked(
            directory.open_original_file(OsStr::new("original.typ"), file_token),
            53,
        )?;
        require(checked(substitute.ext_identity(), 53)? != file_identity, 53)?;
        // SAFETY: replacement owns this fixture file and the name is terminated.
        checked(
            syscall(unsafe {
                libc::fremovexattr(replacement.as_raw_fd(), TOKEN_ATTRIBUTE.as_ptr())
            }),
            54,
        )?;
        require(
            substitute
                .ext_identity()
                .err()
                .and_then(|error| error.raw_os_error())
                == Some(libc::ENODATA),
            54,
        )?;

        // SAFETY: both exact names belong to this disposable fixture.
        checked(
            syscall(unsafe {
                libc::renameat(outer, LEAF.as_ptr(), outer, RETAINED_DIRECTORY.as_ptr())
            }),
            55,
        )?;
        let substitute = checked(create_dir(outer, LEAF), 56)?;
        checked(seed_token(&substitute, &DIRECTORY_TOKEN), 56)?;
        let substitute = checked(
            owner.open_original_directory(directory_path(), directory_token),
            56,
        )?;
        require(
            checked(substitute.ext_identity(), 56)? != directory_identity,
            56,
        )?;

        let retained = checked(
            owner.open_original_directory(
                Path::new("weftext-core-capability-fixture/retained-profile"),
                directory_token,
            ),
            57,
        )?;
        require(
            checked(retained.ext_identity(), 57)? == directory_identity,
            57,
        )?;
    }
    Ok(hard_link_errno)
}

/// JNI entry used only by the disposable Android instrumentation APK.
/// A completed run returns zero for Core rejection or the original
/// permission errno for an OS-denied hard link. Failures encode the stage.
///
/// # Safety
/// The test must hold `root_fd` open for the duration of this synchronous call.
#[unsafe(no_mangle)]
pub unsafe extern "system" fn Java_org_weftext_android_storage_NativeCoreStorageCapability_exercise(
    _env: *mut core::ffi::c_void,
    _instance: *mut core::ffi::c_void,
    root_fd: i32,
) -> i32 {
    if root_fd < 0 {
        return -1;
    }
    // SAFETY: the test holds the ParcelFileDescriptor through this call.
    let root = unsafe { BorrowedFd::borrow_raw(root_fd) };
    match exercise(root) {
        Ok(hard_link_errno) => hard_link_errno,
        Err(stage) => stage,
    }
}

fn rename_fixture_leaf(parent: &File, old: &CStr, new: &CStr) -> io::Result<()> {
    let fd = parent.as_raw_fd();
    // SAFETY: these exact synthetic names and the parent FD stay live.
    syscall(unsafe { libc::renameat(fd, old.as_ptr(), fd, new.as_ptr()) })
}

struct PublicationOriginal<'a> {
    identity: Metadata,
    token: AndroidStorageToken,
    bytes: &'a [u8],
}

impl PublicationOriginal<'_> {
    fn verify(
        &self,
        directory: &AndroidOriginalDirectory<'_>,
        parent: &File,
        name: &CStr,
    ) -> io::Result<()> {
        let mut actual = Vec::new();
        directory
            .open_original_file(OsStr::from_bytes(name.to_bytes()), self.token)?
            .take((self.bytes.len() + 1) as u64)
            .read_to_end(&mut actual)?;
        // SAFETY: the disposable synthetic leaf and its original parent are live.
        let fd = unsafe {
            libc::openat(
                parent.as_raw_fd(),
                name.as_ptr(),
                libc::O_RDONLY | libc::O_NONBLOCK | libc::O_NOFOLLOW | libc::O_CLOEXEC,
            )
        };
        syscall(fd)?;
        // SAFETY: the positive result is a new descriptor owned by the fixture.
        let observed = unsafe { File::from_raw_fd(fd) }.metadata()?;
        if actual != self.bytes
            || observed.dev() != self.identity.dev()
            || observed.ino() != self.identity.ino()
        {
            return Err(io::Error::new(
                io::ErrorKind::InvalidData,
                "Published fixture is not the original file",
            ));
        }
        Ok(())
    }

    fn absent(&self, directory: &AndroidOriginalDirectory<'_>, name: &CStr) -> io::Result<()> {
        let observed = directory.open_original_file(OsStr::from_bytes(name.to_bytes()), self.token);
        match observed {
            Err(error) if error.raw_os_error() == Some(libc::ENOENT) => Ok(()),
            Err(error) => Err(error),
            Ok(_) => Err(io::Error::new(
                io::ErrorKind::AlreadyExists,
                "Publication fixture name is still present",
            )),
        }
    }
}

fn exercise_publication(root: BorrowedFd<'_>) -> Result<(), i32> {
    let reopen = || {
        root.try_clone_to_owned()
            .and_then(AndroidPrivateStorage::qualify)
    };
    let owner = checked(reopen(), 30)?;

    // Preserve synthetic names for readback on the failure path.
    // The hosted owner removes the disposable package after instrumentation.
    let outer = checked(create_dir(root.as_raw_fd(), PUBLICATION_FIXTURE), 31)?;
    let parent = checked(create_dir(outer.as_raw_fd(), LEAF), 32)?;
    checked(seed_token(&parent, &DIRECTORY_TOKEN), 32)?;
    checked(outer.sync_all(), 32)?;
    let root_file = File::from(checked(root.try_clone_to_owned(), 32)?);
    checked(root_file.sync_all(), 32)?;

    let directory_path = Path::new("weftext-core-publication-fixture/profile");
    let directory_token = checked(AndroidStorageToken::from_bytes(DIRECTORY_TOKEN), 32)?;
    let directory = checked(
        owner.open_original_directory(directory_path, directory_token),
        32,
    )?;
    let source = checked(create_file(parent.as_raw_fd(), STAGED, ORIGINAL), 33)?;
    checked(create_token(&source, &FILE_TOKEN), 33)?;
    let staged = PublicationOriginal {
        identity: checked(source.metadata(), 33)?,
        token: checked(AndroidStorageToken::from_bytes(FILE_TOKEN), 33)?,
        bytes: ORIGINAL,
    };
    let target = checked(
        create_file(parent.as_raw_fd(), OCCUPIED, OCCUPIED_BYTES),
        33,
    )?;
    checked(seed_token(&target, &OTHER_TOKEN), 33)?;
    checked(parent.sync_all(), 33)?;
    let occupied = PublicationOriginal {
        identity: checked(target.metadata(), 33)?,
        token: checked(AndroidStorageToken::from_bytes(OTHER_TOKEN), 33)?,
        bytes: OCCUPIED_BYTES,
    };
    let verify_unpublished = || -> io::Result<()> {
        occupied.verify(&directory, &parent, OCCUPIED)?;
        staged.verify(&directory, &parent, STAGED)?;
        staged.absent(&directory, PUBLISHED)
    };
    let verify_published = |directory: &AndroidOriginalDirectory<'_>| -> io::Result<()> {
        occupied.verify(directory, &parent, OCCUPIED)?;
        staged.verify(directory, &parent, PUBLISHED)?;
        staged.absent(directory, STAGED)
    };
    let original = checked(
        directory.open_original_file(OsStr::new("staged.typ"), staged.token),
        34,
    )?;
    let mut fixture = checked(
        AndroidFixturePublication::qualify(&directory, &original),
        34,
    )?;
    checked(verify_unpublished(), 34)?;

    match fixture.try_occupied_name() {
        Err(AndroidPublicationError::FileSync(error)) => {
            checked(verify_unpublished(), 35)?;
            return checked(Err(error), 36);
        }
        Err(AndroidPublicationError::Occupied(error)) => {
            checked(verify_unpublished(), 35)?;
            if error.raw_os_error() != Some(libc::EEXIST) {
                return checked(Err(error), 37);
            }
        }
        Err(AndroidPublicationError::BeforeRename(error)) => return checked(Err(error), 37),
        Err(AndroidPublicationError::Unconfirmed(error)) => return checked(Err(error), 40),
        Ok(()) => return Err(38 * 4096),
    }

    checked(rename_fixture_leaf(&parent, STAGED, RETAINED_STAGE), 44)?;
    let substitute = checked(create_file(parent.as_raw_fd(), STAGED, ORIGINAL), 44)?;
    checked(seed_token(&substitute, &FILE_TOKEN), 44)?;
    require(
        matches!(fixture.publish(), Err(AndroidPublicationError::BeforeRename(error))
            if error.kind() == io::ErrorKind::InvalidData),
        45,
    )?;
    let replacement = PublicationOriginal {
        identity: checked(substitute.metadata(), 45)?,
        token: staged.token,
        bytes: ORIGINAL,
    };
    checked(replacement.verify(&directory, &parent, STAGED), 45)?;
    checked(staged.verify(&directory, &parent, RETAINED_STAGE), 45)?;
    checked(staged.absent(&directory, PUBLISHED), 45)?;
    // SAFETY: the substitute was created at this exact synthetic leaf above.
    checked(
        syscall(unsafe { libc::unlinkat(parent.as_raw_fd(), STAGED.as_ptr(), 0) }),
        46,
    )?;
    checked(rename_fixture_leaf(&parent, RETAINED_STAGE, STAGED), 46)?;

    checked(rename_fixture_leaf(&outer, LEAF, RETAINED_DIRECTORY), 47)?;
    let substitute_parent = checked(create_dir(outer.as_raw_fd(), LEAF), 47)?;
    checked(seed_token(&substitute_parent, &DIRECTORY_TOKEN), 47)?;
    require(
        matches!(fixture.publish(), Err(AndroidPublicationError::BeforeRename(error))
            if error.kind() == io::ErrorKind::InvalidData),
        48,
    )?;
    checked(verify_unpublished(), 48)?;
    // SAFETY: LEAF is the exact empty substitute directory created above.
    checked(
        syscall(unsafe { libc::unlinkat(outer.as_raw_fd(), LEAF.as_ptr(), libc::AT_REMOVEDIR) }),
        49,
    )?;
    checked(rename_fixture_leaf(&outer, RETAINED_DIRECTORY, LEAF), 49)?;

    match fixture.publish() {
        Err(AndroidPublicationError::FileSync(error)) => {
            checked(verify_unpublished(), 35)?;
            return checked(Err(error), 36);
        }
        Err(
            AndroidPublicationError::BeforeRename(error) | AndroidPublicationError::Occupied(error),
        ) => {
            return checked(Err(error), 37);
        }
        Err(AndroidPublicationError::Unconfirmed(error)) => return checked(Err(error), 40),
        Ok(()) => checked(verify_published(&directory), 39)?,
    }

    drop(source);
    drop(target);
    drop(fixture);
    drop(original);
    drop(directory);
    drop(owner);
    let reopened = checked(reopen(), 41)?;
    let directory = checked(
        reopened.open_original_directory(directory_path, directory_token),
        41,
    )?;
    checked(verify_published(&directory), 42)
}

/// JNI entry for the disposable publication test.
///
/// # Safety
/// The test must hold `root_fd` open for the duration of this synchronous call.
#[unsafe(no_mangle)]
pub unsafe extern "system" fn Java_org_weftext_android_storage_NativeCoreStorageCapability_exercisePublication(
    _env: *mut core::ffi::c_void,
    _instance: *mut core::ffi::c_void,
    root_fd: i32,
) -> i32 {
    if root_fd < 0 {
        return -1;
    }
    // SAFETY: the test holds the ParcelFileDescriptor through this call.
    let root = unsafe { BorrowedFd::borrow_raw(root_fd) };
    if let Err(stage) = exercise_publication(root) {
        return stage;
    }
    let journal = match checked(root.try_clone_to_owned(), 60) {
        Ok(original) => exercise_original_journal(original),
        Err(stage) => stage,
    };
    if journal != 0 {
        return journal;
    }
    match checked(root.try_clone_to_owned(), 70) {
        Ok(original) => exercise_original_draft(original),
        Err(stage) => stage,
    }
}
