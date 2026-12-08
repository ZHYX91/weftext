#![cfg(target_os = "android")]

use std::ffi::{c_int, c_void};
use weftext_android_local_host_ffi::register_android_local_host;

#[path = "android_local_host_fixture/settled.rs"]
mod settled;

/// Register the actual Rust adapter in the fixture's own JNI library.
///
/// # Safety
/// The JVM supplies its original VM pointer at library load.
#[unsafe(no_mangle)]
pub unsafe extern "system" fn JNI_OnLoad(vm: *mut c_void, _reserved: *mut c_void) -> c_int {
    let registered = unsafe { register_android_local_host(vm) };
    if registered >= 0 {
        return unsafe { settled::register(vm) };
    }
    registered
}
