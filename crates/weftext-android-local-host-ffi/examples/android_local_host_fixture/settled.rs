//! Application composition for the disposable Android qualification APK.
use std::{
    ffi::{CStr, OsStr, OsString, c_int, c_void},
    fs::File,
    io::{self, Read, Write},
    os::{
        fd::{AsRawFd, BorrowedFd, FromRawFd, RawFd},
        unix::ffi::OsStrExt,
    },
    path::{Path, PathBuf},
    sync::{Arc, Mutex},
    time::Duration,
};
use tokio::runtime::{Builder, Runtime};
use weftext_android_local_host_ffi::AndroidLocalHostBinding;
use weftext_app::local_service::native::NativeLocalHost;
use weftext_core::android_storage::{
    AndroidOriginalSource, AndroidOriginalSourceSelection, AndroidPrivateStorage,
    AndroidStorageToken,
};

const PROFILE: &CStr = c"weftext-profile";
const JOURNAL: &CStr = c"journal";
const INSTANCE: &CStr = c"instance.lock";
const LIBRARY: &CStr = c"library";
const SOURCE: &CStr = c"original.typ";
const SOURCE_BYTES: &[u8] = b"= Original private source\nExact App-owned Typst bytes.\n";
const ATTRIBUTE: &CStr = c"user.weftext.app-private-object-v1";
const PROFILE_TOKEN: [u8; 16] = [0x30; 16];
const JOURNAL_TOKEN: [u8; 16] = [0x4a; 16];
const LOCK_TOKEN: [u8; 16] = [0x4b; 16];
const WRONG_TOKEN: [u8; 16] = [0xfa; 16];
const LIBRARY_TOKEN: [u8; 16] = [0x51; 16];
const SOURCE_TOKEN: [u8; 16] = [0x52; 16];
const DRAFTS_TOKEN: [u8; 16] = [0x53; 16];
const DRAFT_HISTORY_TOKEN: [u8; 16] = [0x54; 16];

struct Owner {
    binding: Option<AndroidLocalHostBinding>,
    host: Arc<NativeLocalHost>,
    runtime: Runtime,
}

static OWNER: Mutex<Option<Owner>> = Mutex::new(None);

fn syscall(status: i32) -> io::Result<i32> {
    if status >= 0 {
        Ok(status)
    } else {
        Err(io::Error::last_os_error())
    }
}

fn directory(parent: RawFd, name: &CStr) -> io::Result<File> {
    // SAFETY: the fixture holds the exact directory descriptor and leaf.
    let fd = syscall(unsafe {
        libc::openat(
            parent,
            name.as_ptr(),
            libc::O_RDONLY | libc::O_DIRECTORY | libc::O_NOFOLLOW | libc::O_CLOEXEC,
        )
    })?;
    // SAFETY: the successful call returned one new owned descriptor.
    Ok(unsafe { File::from_raw_fd(fd) })
}

fn create_directory(parent: RawFd, name: &CStr) -> io::Result<File> {
    // SAFETY: the fixture holds the exact directory descriptor and leaf.
    syscall(unsafe { libc::mkdirat(parent, name.as_ptr(), 0o700) })?;
    directory(parent, name)
}

fn create_file(parent: RawFd, name: &CStr) -> io::Result<File> {
    // SAFETY: the fixture holds the exact directory descriptor and leaf.
    let fd = syscall(unsafe {
        libc::openat(
            parent,
            name.as_ptr(),
            libc::O_WRONLY | libc::O_CREAT | libc::O_EXCL | libc::O_NOFOLLOW | libc::O_CLOEXEC,
            0o600,
        )
    })?;
    // SAFETY: the successful call returned one new owned descriptor.
    Ok(unsafe { File::from_raw_fd(fd) })
}

fn seed_token(file: &File, token: &[u8; 16]) -> io::Result<()> {
    // SAFETY: the exact descriptor and fixed-size token remain live.
    syscall(unsafe {
        libc::fsetxattr(
            file.as_raw_fd(),
            ATTRIBUTE.as_ptr(),
            token.as_ptr().cast(),
            token.len(),
            libc::XATTR_CREATE,
        )
    })?;
    file.sync_all()
}

fn token(bytes: [u8; 16]) -> AndroidStorageToken {
    AndroidStorageToken::from_bytes(bytes).expect("nonzero fixture token")
}

fn seed(root: BorrowedFd<'_>) -> io::Result<()> {
    let _lease = AndroidPrivateStorage::qualify(root.try_clone_to_owned()?)?;
    let profile = create_directory(root.as_raw_fd(), PROFILE)?;
    seed_token(&profile, &PROFILE_TOKEN)?;
    let profile_fd = profile.as_raw_fd();
    seed_token(&create_file(profile_fd, INSTANCE)?, &LOCK_TOKEN)?;
    seed_token(&create_directory(profile_fd, JOURNAL)?, &JOURNAL_TOKEN)?;
    for name in [c"device-state", c"capture-drafts"] {
        create_directory(profile_fd, name)?.sync_all()?;
    }
    seed_token(&create_directory(profile_fd, c"drafts")?, &DRAFTS_TOKEN)?;
    seed_token(
        &create_directory(profile_fd, c"draft-history")?,
        &DRAFT_HISTORY_TOKEN,
    )?;
    let library = create_directory(profile_fd, LIBRARY)?;
    let mut source = create_file(library.as_raw_fd(), SOURCE)?;
    source.write_all(SOURCE_BYTES)?;
    seed_token(&source, &SOURCE_TOKEN)?;
    seed_token(&library, &LIBRARY_TOKEN)?;
    let capture = create_directory(profile_fd, c"capture-staging")?;
    create_directory(capture.as_raw_fd(), c"local")?.sync_all()?;
    capture.sync_all()?;
    profile.sync_all()?;
    File::from(root.try_clone_to_owned()?).sync_all()
}

fn make_journal_nonempty(root: BorrowedFd<'_>) -> io::Result<()> {
    let _lease = AndroidPrivateStorage::qualify(root.try_clone_to_owned()?)?;
    let profile = directory(root.as_raw_fd(), PROFILE)?;
    let journal = directory(profile.as_raw_fd(), JOURNAL)?;
    let mut retained = create_file(journal.as_raw_fd(), c"original-unresolved-entry")?;
    retained.write_all(b"Retained original pending fixture entry.\n")?;
    retained.sync_all()?;
    journal.sync_all()
}

fn rename_original(parent: &File, from: &CStr, to: &CStr) -> io::Result<()> {
    rename_original_to(parent, from, parent, to)
}

fn rename_original_to(parent: &File, from: &CStr, destination: &File, to: &CStr) -> io::Result<()> {
    // SAFETY: these fixture leaves and the original parent remain live.
    syscall(unsafe {
        libc::renameat2(
            parent.as_raw_fd(),
            from.as_ptr(),
            destination.as_raw_fd(),
            to.as_ptr(),
            libc::RENAME_NOREPLACE as libc::c_uint,
        )
    })?;
    parent.sync_all()?;
    destination.sync_all()
}

fn original_source_selection() -> AndroidOriginalSourceSelection {
    AndroidOriginalSourceSelection {
        leaf: OsString::from(OsStr::from_bytes(SOURCE.to_bytes())),
        library_token: token(LIBRARY_TOKEN),
        source_token: token(SOURCE_TOKEN),
        drafts_token: token(DRAFTS_TOKEN),
        draft_history_token: token(DRAFT_HISTORY_TOKEN),
    }
}

fn bind_original_source(root: BorrowedFd<'_>) -> io::Result<AndroidOriginalSource> {
    let original = AndroidPrivateStorage::qualify(root.try_clone_to_owned()?)?
        .open_existing_profile(token(PROFILE_TOKEN))?
        .require_empty_journal(token(JOURNAL_TOKEN), token(LOCK_TOKEN))?;
    original.bind_original_source(original_source_selection())
}

fn measure_original_source(root: BorrowedFd<'_>) -> io::Result<()> {
    let independent = lock_instance(root)?;
    if bind_original_source(root)
        .err()
        .and_then(|error| error.raw_os_error())
        != Some(libc::EWOULDBLOCK)
    {
        return Err(io::Error::new(
            io::ErrorKind::InvalidData,
            "The original Android source instance lock was bypassed",
        ));
    }
    drop(independent);
    let selected = bind_original_source(root)?;
    let read_original = || -> io::Result<()> {
        let mut read = Vec::new();
        selected
            .open()?
            .take((SOURCE_BYTES.len() + 1) as u64)
            .read_to_end(&mut read)?;
        if read == SOURCE_BYTES {
            Ok(())
        } else {
            Err(io::Error::new(
                io::ErrorKind::InvalidData,
                "Android original source bytes changed",
            ))
        }
    };
    read_original()?;
    let profile = directory(root.as_raw_fd(), PROFILE)?;
    let library = directory(profile.as_raw_fd(), LIBRARY)?;
    rename_original(&library, SOURCE, c"retained.typ")?;
    let mut substitute = create_file(library.as_raw_fd(), SOURCE)?;
    substitute.write_all(SOURCE_BYTES)?;
    seed_token(&substitute, &SOURCE_TOKEN)?;
    library.sync_all()?;
    if !selected
        .open()
        .err()
        .is_some_and(|error| error.kind() == io::ErrorKind::PermissionDenied)
    {
        return Err(io::Error::new(
            io::ErrorKind::InvalidData,
            "Replacement crossed the Android source admission",
        ));
    }
    drop(substitute);
    rename_original(&library, SOURCE, c"substitute.typ")?;
    rename_original(&library, c"retained.typ", SOURCE)?;
    read_original()?;
    let drafts = directory(profile.as_raw_fd(), c"drafts")?;
    let mut retained = create_file(drafts.as_raw_fd(), c"original-draft-marker")?;
    retained.write_all(b"Existing synthetic Draft evidence.\n")?;
    retained.sync_all()?;
    drafts.sync_all()?;
    if !selected
        .open()
        .err()
        .is_some_and(|error| error.kind() == io::ErrorKind::InvalidData)
    {
        return Err(io::Error::new(
            io::ErrorKind::InvalidData,
            "Nonempty Draft evidence crossed the Android read scope",
        ));
    }
    drop(retained);
    rename_original_to(
        &drafts,
        c"original-draft-marker",
        &profile,
        c"original-draft-marker",
    )?;
    read_original()
}

#[derive(Clone, Copy)]
enum Scope {
    Capabilities,
    WrongProfileToken,
    OriginalSource,
}

fn open(root: BorrowedFd<'_>, coordinates: &[u8], scope: Scope) -> Result<i64, i64> {
    let mut slot = OWNER.lock().map_err(|_| -25)?;
    if slot.is_some() {
        return Err(-24);
    }
    let lease = root
        .try_clone_to_owned()
        .and_then(AndroidPrivateStorage::qualify)
        .map_err(|_| -19)?;
    let expected = token(match scope {
        Scope::WrongProfileToken => WRONG_TOKEN,
        _ => PROFILE_TOKEN,
    });
    let profile = lease.open_existing_profile(expected).map_err(|_| -20)?;
    let original = profile
        .require_empty_journal(token(JOURNAL_TOKEN), token(LOCK_TOKEN))
        .map_err(|_| -21)?;
    let path = PathBuf::from(OsStr::from_bytes(coordinates));
    // Worker threads actively drive this same owner through the Java JNI
    // reply wait, independently of the calling Android Executor thread.
    let runtime = Builder::new_multi_thread()
        .worker_threads(2)
        .enable_all()
        .build()
        .map_err(|_| -22)?;
    let host = match scope {
        Scope::OriginalSource => {
            let selected = original
                .bind_original_source(original_source_selection())
                .map_err(|_| -28)?;
            runtime.block_on(NativeLocalHost::open_android_original_source(
                path, selected,
            ))
        }
        _ => runtime.block_on(NativeLocalHost::open_android_settled(path, original)),
    }
    .map(Arc::new)
    .map_err(|error| {
        if error
            .get_ref()
            .and_then(|cause| cause.downcast_ref::<weftext_core::CoreError>())
            .is_some_and(|cause| cause.code == "instanceBusy")
        {
            -26
        } else {
            -23
        }
    })?;
    let binding = AndroidLocalHostBinding::new(host.clone()).map_err(|_| -25)?;
    let id = binding.owner_handle();
    *slot = Some(Owner {
        binding: Some(binding),
        host,
        runtime,
    });
    Ok(id)
}

unsafe extern "C" fn seed_profile(fd: c_int) -> c_int {
    if fd < 0 {
        return -1;
    }
    // SAFETY: the Java fixture keeps its original ParcelFileDescriptor live.
    seed(unsafe { BorrowedFd::borrow_raw(fd) })
        .map_or_else(|error| error.raw_os_error().unwrap_or(1), |()| 0)
}

unsafe extern "C" fn open_profile(fd: c_int, path: *const u8, len: usize, mode: c_int) -> i64 {
    if fd < 0 || path.is_null() || len == 0 || len > 4096 {
        return -1;
    }
    // SAFETY: the original buffer and descriptor are retained through this call.
    let (root, path) = unsafe {
        (
            BorrowedFd::borrow_raw(fd),
            std::slice::from_raw_parts(path, len),
        )
    };
    let scope = match mode {
        0 => Scope::Capabilities,
        1 => Scope::WrongProfileToken,
        2 => Scope::OriginalSource,
        _ => return -1,
    };
    open(root, path, scope).unwrap_or_else(|status| status)
}

extern "C" fn revoke_binding() -> c_int {
    match OWNER
        .lock()
        .ok()
        .and_then(|mut slot| slot.as_mut()?.binding.take())
    {
        Some(binding) => {
            drop(binding);
            0
        }
        None => -1,
    }
}

extern "C" fn stop_owner() -> c_int {
    let Some(owner) = OWNER.lock().ok().and_then(|mut slot| slot.take()) else {
        return -1;
    };
    drop(owner.binding);
    let status = owner
        .runtime
        .block_on(owner.host.stop_admission_and_drain());
    drop(owner.host);
    owner
        .runtime
        .shutdown_timeout(std::time::Duration::from_secs(5));
    if status.is_ok() { 0 } else { -1 }
}

unsafe extern "C" fn fill_journal(fd: c_int) -> c_int {
    if fd < 0 {
        return -1;
    }
    // SAFETY: the Java fixture keeps its original ParcelFileDescriptor live.
    make_journal_nonempty(unsafe { BorrowedFd::borrow_raw(fd) }).map_or(-1, |()| 0)
}

unsafe extern "C" fn source(fd: c_int) -> c_int {
    if fd < 0 {
        return -1;
    }
    // SAFETY: the original Java descriptor is retained through this call.
    measure_original_source(unsafe { BorrowedFd::borrow_raw(fd) })
        .map_or_else(|error| error.raw_os_error().unwrap_or(1), |()| 0)
}

fn lock_instance(root: BorrowedFd<'_>) -> io::Result<File> {
    let profile = directory(root.as_raw_fd(), PROFILE)?;
    // SAFETY: this creates a separate open file description to the known leaf.
    let fd = syscall(unsafe {
        libc::openat(
            profile.as_raw_fd(),
            INSTANCE.as_ptr(),
            libc::O_RDONLY | libc::O_NOFOLLOW | libc::O_CLOEXEC,
        )
    })?;
    // SAFETY: successful openat returns one owned descriptor.
    let independent = unsafe { File::from_raw_fd(fd) };
    // SAFETY: independent retains the exact descriptor for the lock lifetime.
    syscall(unsafe { libc::flock(independent.as_raw_fd(), libc::LOCK_EX | libc::LOCK_NB) })?;
    Ok(independent)
}

unsafe extern "C" fn try_instance_lock(fd: c_int) -> c_int {
    if fd < 0 {
        return -1;
    }
    // SAFETY: the original Java descriptor is retained through this call.
    lock_instance(unsafe { BorrowedFd::borrow_raw(fd) })
        .map_or_else(|error| error.raw_os_error().unwrap_or(-1), |_| 0)
}

unsafe extern "C" fn open_while_instance_locked(fd: c_int, path: *const u8, len: usize) -> i64 {
    if fd < 0 || path.is_null() || len == 0 || len > 4096 {
        return -1;
    }
    // SAFETY: the original buffer and descriptor are retained through this call.
    let (root, path) = unsafe {
        (
            BorrowedFd::borrow_raw(fd),
            std::slice::from_raw_parts(path, len),
        )
    };
    let Ok(_independent) = lock_instance(root) else {
        return -27;
    };
    open(root, path, Scope::Capabilities).unwrap_or_else(|status| status)
}

fn retain_read_fixture(root: BorrowedFd<'_>) -> io::Result<()> {
    let original = AndroidPrivateStorage::qualify(root.try_clone_to_owned()?)?
        .open_existing_profile(token(PROFILE_TOKEN))?;
    let _journal = original.open_original_directory(Path::new("journal"), token(JOURNAL_TOKEN))?;
    let parent = File::from(root.try_clone_to_owned()?);
    rename_original(&parent, PROFILE, c"weftext-original-read-fixture")
}

unsafe extern "C" fn author(fd: c_int, operation: *const u8, len: usize) -> c_int {
    const SETUP: c_int = 89;
    if fd < 0 || operation.is_null() || len != 36 {
        return SETUP;
    }
    // SAFETY: JNI retains both the framework descriptor and the operation buffer.
    let (root, bytes) = unsafe {
        (
            BorrowedFd::borrow_raw(fd),
            std::slice::from_raw_parts(operation, len),
        )
    };
    let Ok(operation) = std::str::from_utf8(bytes) else {
        return SETUP;
    };
    let Ok(owner) = OWNER.lock() else {
        return SETUP;
    };
    if owner.is_some() || retain_read_fixture(root).is_err() {
        return SETUP;
    }
    let (Ok(root), Ok(runtime)) = (
        root.try_clone_to_owned(),
        Builder::new_multi_thread()
            .worker_threads(2)
            .enable_all()
            .build(),
    ) else {
        return SETUP;
    };
    let result = runtime.block_on(NativeLocalHost::exercise_android_private_author(
        root,
        operation.to_owned(),
    ));
    runtime.shutdown_timeout(Duration::from_secs(5));
    result.err().unwrap_or(0)
}

#[repr(C)]
struct Callbacks {
    seed: unsafe extern "C" fn(c_int) -> c_int,
    open: unsafe extern "C" fn(c_int, *const u8, usize, c_int) -> i64,
    revoke: extern "C" fn() -> c_int,
    stop: extern "C" fn() -> c_int,
    fill: unsafe extern "C" fn(c_int) -> c_int,
    source: unsafe extern "C" fn(c_int) -> c_int,
    lock: unsafe extern "C" fn(c_int) -> c_int,
    prelocked: unsafe extern "C" fn(c_int, *const u8, usize) -> i64,
    author: unsafe extern "C" fn(c_int, *const u8, usize) -> c_int,
}

static CALLBACKS: Callbacks = Callbacks {
    seed: seed_profile,
    open: open_profile,
    revoke: revoke_binding,
    stop: stop_owner,
    fill: fill_journal,
    source,
    lock: try_instance_lock,
    prelocked: open_while_instance_locked,
    author,
};

unsafe extern "C" {
    fn weftext_register_settled_fixture(vm: *mut c_void, callbacks: *const Callbacks) -> c_int;
}

pub(super) unsafe fn register(vm: *mut c_void) -> c_int {
    // SAFETY: the fixture passes the original JVM and immutable callback table.
    unsafe { weftext_register_settled_fixture(vm, &CALLBACKS) }
}
