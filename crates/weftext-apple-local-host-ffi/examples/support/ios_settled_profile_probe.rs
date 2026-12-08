//! Fixture-only staging inside the disposable installed or signed process's actual container.
use std::ffi::{CStr, OsStr, c_int, c_void};
use std::fs::File;
use std::io;
use std::os::fd::{AsRawFd, BorrowedFd, FromRawFd};
use std::os::unix::ffi::OsStrExt;
use std::sync::Arc;
use tokio::runtime::Runtime;
use weftext_app::local_service::native::NativeLocalHost;
use weftext_apple_local_host_ffi::{AppleLocalHostBinding, AppleLocalHostBindingV1};
use weftext_enrollment::{DarwinApfsReadDirectory, DarwinApfsReadLease};

const ORIGINAL_PROFILE: &CStr = c"LinkedSettledCoreProfile";

struct Fixture {
    host: Arc<NativeLocalHost>,
    binding: AppleLocalHostBinding,
    runtime: Runtime,
    authority: DarwinApfsReadDirectory,
}

/// # Safety
/// The signed Swift fixture passes its live original read-only support FD.
/// Its independent output owns `capacity` writable bytes throughout the call.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn weftext_apple_settled_probe_open_v1(
    support: c_int,
    diagnostic: *mut u8,
    capacity: usize,
) -> *mut c_void {
    if support < 0 || diagnostic.is_null() || capacity == 0 {
        return std::ptr::null_mut();
    }
    // SAFETY: the Swift caller retains the exact live descriptor through this call.
    let original = unsafe { BorrowedFd::borrow_raw(support) };
    match open_fixture(original) {
        Ok(fixture) => Box::into_raw(Box::new(fixture)).cast(),
        Err(error) => {
            let message = format!("{error:?}");
            let length = message.len().min(capacity - 1);
            // SAFETY: the Swift caller reserves capacity bytes independently
            // of this Rust-owned message. The final byte is inside the output.
            unsafe {
                std::ptr::copy_nonoverlapping(message.as_ptr(), diagnostic, length);
                diagnostic.add(length).write(0);
            }
            std::ptr::null_mut()
        }
    }
}

/// # Safety
/// The fixture handle and its returned owner borrow remain live through adapter init.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn weftext_apple_settled_probe_binding_v1(
    handle: *const c_void,
) -> AppleLocalHostBindingV1 {
    // SAFETY: the fixture's sole Swift owner has not yet returned this handle.
    let fixture = unsafe { &*handle.cast::<Fixture>() };
    fixture.binding.borrow_for_adapter()
}

/// # Safety
/// The caller returns the original live fixture allocation exactly once.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn weftext_apple_settled_probe_close_v1(handle: *mut c_void) -> bool {
    // SAFETY: this reconstructs the original Box and consumes that ownership.
    let fixture = unsafe { Box::from_raw(handle.cast::<Fixture>()) };
    let Fixture {
        host,
        binding,
        runtime,
        authority,
    } = *fixture;
    let drained = runtime.block_on(host.stop_admission_and_drain()).is_ok();
    drop(binding);
    drop(host);
    drop(runtime);
    drained
        && authority
            .lease_existing_profile(OsStr::from_bytes(ORIGINAL_PROFILE.to_bytes()), 128)
            .is_ok()
}

fn open_fixture(support: BorrowedFd<'_>) -> io::Result<Fixture> {
    let support = File::from(support.try_clone_to_owned()?);
    let authority = DarwinApfsReadDirectory::from_authorized_descriptor(support.try_clone()?)?;
    let incomplete = c"LinkedSettledIncomplete";
    let populated = c"LinkedSettledPopulated";
    let exact = ORIGINAL_PROFILE;
    create_profile(&support, incomplete, false, false)?;
    create_profile(&support, populated, true, true)?;
    create_profile(&support, exact, true, false)?;
    let runtime = tokio::runtime::Builder::new_multi_thread()
        .worker_threads(2)
        .enable_all()
        .build()?;
    let lease = |name: &CStr| -> io::Result<DarwinApfsReadLease> {
        authority.lease_existing_profile(OsStr::from_bytes(name.to_bytes()), 128)
    };
    for (name, expected) in [
        (incomplete, "missing"),
        (populated, "unsupportedFileSaveEvidence"),
    ] {
        match runtime.block_on(NativeLocalHost::open_apple_settled(lease(name)?)) {
            Ok(host) => {
                runtime.block_on(host.stop_admission_and_drain())?;
                return Err(io::Error::other(
                    "unsettled APFS profile admitted a NativeLocalHost",
                ));
            }
            Err(error) => {
                let code = error
                    .get_ref()
                    .and_then(|source| source.downcast_ref::<weftext_core::CoreError>())
                    .map(|error| error.code.as_str());
                if code != Some(expected) {
                    return Err(error);
                }
            }
        }
    }
    let original = lease(exact)?;
    match lease(exact) {
        Err(error) if error.kind() == io::ErrorKind::WouldBlock => {}
        _ => {
            return Err(io::Error::other(
                "original APFS lease did not fence another holder",
            ));
        }
    }
    let host = Arc::new(runtime.block_on(NativeLocalHost::open_apple_settled(original))?);
    let binding = AppleLocalHostBinding::new(host.clone());
    Ok(Fixture {
        host,
        binding,
        runtime,
        authority,
    })
}

fn create_profile(parent: &File, name: &CStr, complete: bool, populated: bool) -> io::Result<()> {
    let profile = create_directory(parent, name)?;
    create_leaf(&profile, c"instance.lock")?;
    if !complete {
        return Ok(());
    }
    let journal = create_directory(&profile, c"journal")?;
    if populated {
        create_leaf(&journal, c"unsettled.plan.json")?;
    }
    for name in [
        c"drafts",
        c"draft-history",
        c"device-state",
        c"capture-drafts",
    ] {
        create_directory(&profile, name)?;
    }
    let stage = create_directory(&profile, c"capture-staging")?;
    create_directory(&stage, c"local")?;
    Ok(())
}

fn create_directory(parent: &File, name: &CStr) -> io::Result<File> {
    // SAFETY: the fixed fixture name and the retained parent FD remain valid.
    if unsafe { libc::mkdirat(parent.as_raw_fd(), name.as_ptr(), 0o700) } != 0 {
        return Err(io::Error::last_os_error());
    }
    open_fixture_entry(parent, name, libc::O_RDONLY | libc::O_DIRECTORY, 0)
}

fn create_leaf(parent: &File, name: &CStr) -> io::Result<()> {
    open_fixture_entry(
        parent,
        name,
        libc::O_WRONLY | libc::O_CREAT | libc::O_EXCL,
        0o600,
    )?;
    Ok(())
}

fn open_fixture_entry(
    parent: &File,
    name: &CStr,
    flags: c_int,
    mode: libc::mode_t,
) -> io::Result<File> {
    // SAFETY: the fixture owns parent and supplies a live fixed C name; Darwin
    // openat's variadic mode argument uses the C integer promotion.
    let fd = unsafe {
        libc::openat(
            parent.as_raw_fd(),
            name.as_ptr(),
            flags | libc::O_NOFOLLOW | libc::O_CLOEXEC,
            c_int::from(mode),
        )
    };
    if fd < 0 {
        return Err(io::Error::last_os_error());
    }
    // SAFETY: successful openat transferred a new descriptor to this scope.
    Ok(unsafe { File::from_raw_fd(fd) })
}
