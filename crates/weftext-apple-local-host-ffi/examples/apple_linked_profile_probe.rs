//! Link fixture only. The original Apple bridge can issue a binding solely
//! from an admitted NativeLocalHost. This fixture cannot create one instead.
#![cfg(target_vendor = "apple")]

use std::{io, mem::size_of, sync::Arc};
use weftext_app::local_service::native::NativeLocalHost;
use weftext_apple_local_host_ffi::{AppleLocalHostBinding, AppleLocalHostBindingV1};
use weftext_core::CoreError;

#[cfg(all(target_os = "ios", feature = "ios-settled-profile-probe"))]
#[path = "support/ios_settled_profile_probe.rs"]
mod ios_settled_profile_probe;

const ORIGINAL_BACKEND_REFUSAL: u32 = 1;
const WRONG_ERROR: u32 = 2;
const PROFILE_CHANGED: u32 = 3;
const UNEXPECTED_OWNER: u32 = 4;
const PROBE_ERROR: u32 = 5;

#[repr(C)]
pub struct AppleLinkedProfileProbeV1 {
    binding_bytes: usize,
    outcome: u32,
}

#[unsafe(no_mangle)]
pub extern "C" fn weftext_apple_linked_profile_probe_v1() -> AppleLinkedProfileProbeV1 {
    AppleLinkedProfileProbeV1 {
        binding_bytes: size_of::<AppleLocalHostBindingV1>(),
        outcome: verify_original_profile_refusal().unwrap_or(PROBE_ERROR),
    }
}

fn verify_original_profile_refusal() -> io::Result<u32> {
    let profile_parent = tempfile::tempdir()?;
    let profile = profile_parent.path().join("original-profile");
    let runtime = tokio::runtime::Builder::new_current_thread()
        .enable_all()
        .build()?;
    match runtime.block_on(NativeLocalHost::open(profile, None)) {
        Ok(host) => {
            let owner = Arc::new(host);
            let binding = AppleLocalHostBinding::new(owner.clone());
            // Keep the actual Rust binding/dispatch table linked even though
            // original Apple profile admission currently refuses this call.
            std::hint::black_box(binding.borrow_for_adapter());
            runtime.block_on(owner.stop_admission_and_drain())?;
            Ok(UNEXPECTED_OWNER)
        }
        Err(error) => {
            let original = error
                .get_ref()
                .and_then(|source| source.downcast_ref::<CoreError>());
            if original.is_none_or(|core| core.code != "controlledRootRequired") {
                return Ok(WRONG_ERROR);
            }
            if profile_parent
                .path()
                .read_dir()?
                .next()
                .transpose()?
                .is_some()
            {
                return Ok(PROFILE_CHANGED);
            }
            Ok(ORIGINAL_BACKEND_REFUSAL)
        }
    }
}
