//! The Apple application's existing settled profile under its App Sandbox.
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

enum Profile {
    Settled,
    #[cfg(all(
        any(target_os = "macos", all(target_os = "ios", target_abi = "sim")),
        feature = "apple-private-author-application"
    ))]
    PrivateAuthor(String),
}

struct Application {
    binding: AppleLocalHostBinding,
    host: Arc<NativeLocalHost>,
    runtime: Runtime,
    #[cfg(all(
        any(target_os = "macos", all(target_os = "ios", target_abi = "sim")),
        feature = "apple-private-author-application"
    ))]
    author_proof: Option<
        std::sync::Mutex<Option<weftext_app::local_service::native::NativeAuthorCloseProof>>,
    >,
}

fn open(support: BorrowedFd<'_>, profile: Profile) -> io::Result<Application> {
    let support = DarwinApfsReadDirectory::from_authorized_descriptor(File::from(
        support.try_clone_to_owned()?,
    ))?;
    let original = support.lease_existing_profile(OsStr::new("Weftext"), 128)?;
    let runtime = tokio::runtime::Builder::new_multi_thread()
        .worker_threads(2)
        .enable_all()
        .build()?;
    let host = Arc::new(match &profile {
        Profile::Settled => runtime.block_on(NativeLocalHost::open_apple_settled(original))?,
        #[cfg(all(
            any(target_os = "macos", all(target_os = "ios", target_abi = "sim")),
            feature = "apple-private-author-application"
        ))]
        Profile::PrivateAuthor(operation) => {
            let source = OsStr::new("Ordinary.typ");
            let identities = original
                .qualify_existing_file_for_write(source)?
                .recheck()?;
            runtime.block_on(NativeLocalHost::open_apple_private_author_probe(
                original,
                operation.clone(),
                source.to_owned(),
                identities,
            ))?
        }
    });
    #[cfg(all(
        any(target_os = "macos", all(target_os = "ios", target_abi = "sim")),
        feature = "apple-private-author-application"
    ))]
    let author_proof = matches!(profile, Profile::PrivateAuthor(_)).then(std::sync::Mutex::default);
    let binding = AppleLocalHostBinding::new(host.clone());
    #[cfg(all(
        any(target_os = "macos", all(target_os = "ios", target_abi = "sim")),
        feature = "apple-private-author-application"
    ))]
    let binding = if author_proof.is_some() {
        AppleLocalHostBinding::new_author(host.clone())
    } else {
        binding
    };
    Ok(Application {
        binding,
        host,
        runtime,
        #[cfg(all(
            any(target_os = "macos", all(target_os = "ios", target_abi = "sim")),
            feature = "apple-private-author-application"
        ))]
        author_proof,
    })
}

/// Open the existing profile below the trusted application's support descriptor.
///
/// # Safety
/// A nonnegative descriptor must be live for this synchronous call.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn weftext_apple_application_open_v1(support: c_int) -> *mut c_void {
    if support < 0 {
        return ptr::null_mut();
    }
    let support = unsafe { BorrowedFd::borrow_raw(support) };
    open(support, Profile::Settled).map_or(ptr::null_mut(), |owner| {
        Box::into_raw(Box::new(owner)).cast()
    })
}

/// Borrow the original binding until the receiver retains it synchronously.
///
/// # Safety
/// The handle must come from a successful open and stay live through the retain.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn weftext_apple_application_binding_v1(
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
pub unsafe extern "C" fn weftext_apple_application_close_v1(handle: *mut c_void) -> bool {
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

#[cfg(all(
    any(target_os = "macos", all(target_os = "ios", target_abi = "sim")),
    feature = "apple-private-author-application"
))]
mod author {
    use super::*;
    use crate::{Reply, Status, Surface};
    use std::ffi::{CStr, c_char};

    /// The qualification bundle fixes the private profile and its single leaf.
    #[unsafe(no_mangle)]
    pub unsafe extern "C" fn weftext_apple_application_open_private_author_v1(
        support: c_int,
        operation: *const c_char,
    ) -> *mut c_void {
        if support < 0 || operation.is_null() {
            return ptr::null_mut();
        }
        let operation = unsafe { CStr::from_ptr(operation) };
        let Ok(operation) = operation.to_str() else {
            return ptr::null_mut();
        };
        if operation.len() != 36 {
            return ptr::null_mut();
        }
        let support = unsafe { BorrowedFd::borrow_raw(support) };
        open(support, Profile::PrivateAuthor(operation.into())).map_or(ptr::null_mut(), |owner| {
            Box::into_raw(Box::new(owner)).cast()
        })
    }

    fn surface_for(application: &Application, surface: &Surface) -> bool {
        application.author_proof.is_some() && Arc::ptr_eq(&application.host, &surface.owner)
    }

    /// The caller retains both opaque originals and lends the buffer and
    /// synchronous callback for this entire off-main-thread call.
    #[unsafe(no_mangle)]
    pub unsafe extern "C" fn weftext_apple_application_prepare_author_close_v1(
        application: *const c_void,
        surface: *const c_void,
        input: *const u8,
        len: usize,
        context: *mut c_void,
        reply: Option<Reply>,
    ) -> bool {
        let (Some(application), Some(surface), Some(reply)) = (
            unsafe { application.cast::<Application>().as_ref() },
            unsafe { surface.cast::<Surface>().as_ref() },
            reply,
        ) else {
            return false;
        };
        if !surface_for(application, surface) || input.is_null() || !(1..=4096).contains(&len) {
            return false;
        }
        let Some(mut held) = application
            .author_proof
            .as_ref()
            .and_then(|guard| guard.lock().ok())
        else {
            return false;
        };
        *held = None;
        let Ok(request) = serde_json::from_slice(unsafe { std::slice::from_raw_parts(input, len) })
        else {
            return false;
        };
        let Ok(proof) = application.runtime.block_on(
            application
                .host
                .prepare_author_close(&surface.surface, request),
        ) else {
            return false;
        };
        let Ok(receipt) = serde_json::to_vec(proof.receipt()) else {
            return false;
        };
        *held = Some(proof);
        unsafe { reply(context, Status::Ok as i32, receipt.as_ptr(), receipt.len()) };
        true
    }

    /// Consumes the opaque proof from the original owner, using the original
    /// Rust surface. The platform calls this after its actual input freezes.
    #[unsafe(no_mangle)]
    pub unsafe extern "C" fn weftext_apple_application_retire_author_v1(
        application: *const c_void,
        surface: *const c_void,
    ) -> bool {
        let (Some(application), Some(surface)) = (
            unsafe { application.cast::<Application>().as_ref() },
            unsafe { surface.cast::<Surface>().as_ref() },
        ) else {
            return false;
        };
        if !surface_for(application, surface) {
            return false;
        }
        let Some(proof) = application
            .author_proof
            .as_ref()
            .and_then(|guard| guard.lock().ok()?.take())
        else {
            return false;
        };
        application
            .runtime
            .block_on(
                application
                    .host
                    .retire_author_surface(&surface.surface, proof),
            )
            .is_ok()
    }
}
