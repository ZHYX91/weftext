//! The AppKit application's existing settled profile under its App Sandbox.
use crate::{AppleLocalHostBinding, AppleLocalHostBindingV1};
use std::{
    ffi::{OsStr, c_int, c_void},
    fs::File,
    io,
    os::fd::BorrowedFd,
    ptr,
    sync::Arc,
};
use tokio::runtime::Runtime;
use weftext_app::local_service::native::NativeLocalHost;
use weftext_enrollment::DarwinApfsReadDirectory;

struct Application {
    binding: AppleLocalHostBinding,
    host: Arc<NativeLocalHost>,
    runtime: Runtime,
}

fn open(support: BorrowedFd<'_>) -> io::Result<Application> {
    let support = DarwinApfsReadDirectory::from_authorized_descriptor(File::from(
        support.try_clone_to_owned()?,
    ))?;
    let original = support.lease_existing_profile(OsStr::new("Weftext"), 128)?;
    let runtime = tokio::runtime::Builder::new_multi_thread()
        .worker_threads(2)
        .enable_all()
        .build()?;
    let host = Arc::new(runtime.block_on(NativeLocalHost::open_apple_settled(original))?);
    let binding = AppleLocalHostBinding::new(host.clone());
    Ok(Application {
        binding,
        host,
        runtime,
    })
}

/// Open the existing profile below the trusted AppKit owner's support descriptor.
///
/// # Safety
/// A nonnegative descriptor must be live for this synchronous call.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn weftext_macos_application_open_v1(support: c_int) -> *mut c_void {
    if support < 0 {
        return ptr::null_mut();
    }
    let support = unsafe { BorrowedFd::borrow_raw(support) };
    open(support).map_or(ptr::null_mut(), |owner| {
        Box::into_raw(Box::new(owner)).cast()
    })
}

/// Borrow the original binding until the receiver retains it synchronously.
///
/// # Safety
/// The handle must come from a successful open and stay live through the retain.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn weftext_macos_application_binding_v1(
    handle: *const c_void,
) -> AppleLocalHostBindingV1 {
    let owner = unsafe { &*handle.cast::<Application>() };
    owner.binding.borrow_for_adapter()
}

/// Consume the application handle only after the original owner drains.
///
/// # Safety
/// A nonnull handle must be from a successful open. The caller serializes close
/// and does not borrow the binding during or after a successful close.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn weftext_macos_application_close_v1(handle: *mut c_void) -> bool {
    let Some(owner) = (unsafe { handle.cast::<Application>().as_ref() }) else {
        return false;
    };
    if owner
        .runtime
        .block_on(owner.host.stop_admission_and_drain())
        .is_err()
    {
        return false;
    }
    drop(unsafe { Box::from_raw(handle.cast::<Application>()) });
    true
}
