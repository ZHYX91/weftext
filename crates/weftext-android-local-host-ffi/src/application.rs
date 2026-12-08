#![cfg(target_os = "android")]

//! Composition of the original Rust App and its Android process. The JNI is
//! private to the production launcher and separate from the disposable probes.
use std::{
    ffi::{c_int, c_void},
    io,
    os::fd::{BorrowedFd, RawFd},
    path::PathBuf,
    sync::{Arc, Mutex},
};
use tokio::runtime::{Builder, Runtime};
use weftext_android_local_host_ffi::{AndroidLocalHostBinding, register_android_local_host};
use weftext_app::local_service::native::NativeLocalHost;
use weftext_core::android_storage::{AndroidAppOriginal, AndroidPrivateStorage};

struct Owner {
    binding: AndroidLocalHostBinding,
    host: Arc<NativeLocalHost>,
    runtime: Runtime,
    original: String,
}

static OWNER: Mutex<Option<Owner>> = Mutex::new(None);
const UNAVAILABLE: i64 = -1;
const AWAITING_ORIGINAL: i64 = -2;

fn owner_error() -> io::Error {
    io::Error::other("Android Application owner unavailable")
}

fn start(
    root: BorrowedFd<'_>,
    coordinates: &str,
    initialize: bool,
    input: Option<(&str, &[u8])>,
) -> io::Result<i64> {
    let mut owner = OWNER.lock().map_err(|_| owner_error())?;
    if let Some(existing) = owner.as_ref() {
        return if input.is_none() && !initialize {
            Ok(existing.binding.owner_handle())
        } else {
            Err(owner_error())
        };
    }
    let original = AndroidPrivateStorage::qualify(root.try_clone_to_owned()?)?
        .admit_app_original(initialize, input)?;
    let (request_id, source) = match original {
        AndroidAppOriginal::NoProfile => return Ok(0),
        AndroidAppOriginal::AwaitingOriginal => return Ok(AWAITING_ORIGINAL),
        AndroidAppOriginal::Original { request_id, source } => (request_id, source),
    };
    let runtime = Builder::new_multi_thread()
        .worker_threads(2)
        .enable_all()
        .build()?;
    let host = Arc::new(
        runtime.block_on(NativeLocalHost::open_android_original_source(
            PathBuf::from(coordinates),
            *source,
        ))?,
    );
    let binding = AndroidLocalHostBinding::new(host.clone())?;
    let id = binding.owner_handle();
    *owner = Some(Owner {
        binding,
        host,
        runtime,
        original: request_id.to_string(),
    });
    Ok(id)
}

unsafe extern "C" fn open(
    fd: RawFd,
    coordinates: *const u8,
    size: usize,
    initialize: c_int,
    request: *const u8,
    bytes: *const u8,
    length: usize,
) -> i64 {
    if fd < 0
        || coordinates.is_null()
        || !(1..=4096).contains(&size)
        || length > weftext_core::MAX_SOURCE_BYTES
    {
        return UNAVAILABLE;
    }
    // SAFETY: the Java launcher retains the framework FD and the bridge's
    // buffers for the duration of this synchronous call.
    let coordinates = unsafe { std::slice::from_raw_parts(coordinates, size) };
    let Ok(coordinates) = std::str::from_utf8(coordinates) else {
        return UNAVAILABLE;
    };
    let input = if request.is_null() {
        None
    } else {
        if bytes.is_null() {
            return UNAVAILABLE;
        }
        // SAFETY: the C bridge supplied exactly 36 request bytes and the bounded input.
        let id = unsafe { std::slice::from_raw_parts(request, 36) };
        let Ok(id) = std::str::from_utf8(id) else {
            return UNAVAILABLE;
        };
        Some((id, unsafe { std::slice::from_raw_parts(bytes, length) }))
    };
    // SAFETY: the supplied original FD remains live until the bridge returns.
    start(
        unsafe { BorrowedFd::borrow_raw(fd) },
        coordinates,
        initialize != 0,
        input,
    )
    .unwrap_or(UNAVAILABLE)
}

unsafe extern "C" fn original_id(handle: i64, result: *mut u8) -> c_int {
    if result.is_null() {
        return -1;
    }
    let Ok(owner) = OWNER.lock() else {
        return -1;
    };
    let Some(owner) = owner
        .as_ref()
        .filter(|owner| owner.binding.owner_handle() == handle)
    else {
        return -1;
    };
    if owner.original.len() != 36 {
        return -1;
    }
    // SAFETY: the C bridge supplies an independent 36-byte output buffer.
    unsafe { std::ptr::copy_nonoverlapping(owner.original.as_ptr(), result, 36) };
    0
}

extern "C" fn close(handle: i64) -> c_int {
    let Ok(mut slot) = OWNER.lock() else {
        return -1;
    };
    let Some(owner) = slot
        .as_ref()
        .filter(|owner| owner.binding.owner_handle() == handle)
    else {
        return -1;
    };
    if owner
        .runtime
        .block_on(owner.host.stop_admission_and_drain())
        .is_err()
    {
        return -1;
    }
    // Keep other opens excluded until the actual binding, Core and lease are released.
    drop(slot.take());
    0
}

#[repr(C)]
struct Functions {
    open: unsafe extern "C" fn(RawFd, *const u8, usize, c_int, *const u8, *const u8, usize) -> i64,
    original_id: unsafe extern "C" fn(i64, *mut u8) -> c_int,
    close: extern "C" fn(i64) -> c_int,
}

unsafe extern "C" {
    fn weftext_register_android_application(vm: *mut c_void, functions: *const Functions) -> c_int;
}

/// # Safety
/// The JVM supplies its original VM pointer during library load.
#[unsafe(no_mangle)]
pub unsafe extern "system" fn JNI_OnLoad(vm: *mut c_void, _reserved: *mut c_void) -> c_int {
    static FUNCTIONS: Functions = Functions {
        open,
        original_id,
        close,
    };
    let status = unsafe { register_android_local_host(vm) };
    if status < 0 {
        return status;
    }
    unsafe { weftext_register_android_application(vm, &FUNCTIONS) }
}
