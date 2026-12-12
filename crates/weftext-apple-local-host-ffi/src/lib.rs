//! Apple in-process bridge into the single, already admitted Rust owner.
//! The matching C declarations are in the Apple package's Clang module.

use std::{ffi::c_void, ptr, sync::Arc};
use weftext_app::local_service::native::{
    DispatchError, NativeLocalHost, NativeReply, NativeSurface,
};

#[cfg(all(
    any(target_os = "macos", target_os = "ios"),
    feature = "apple-application"
))]
mod application;

const ABI_VERSION: u32 = 1;

#[repr(i32)]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
enum Status {
    Ok = 0,
    InvalidArgument = 1,
    HostClosing = 2,
    OwnerUnavailable = 3,
    SurfaceUnavailable = 4,
    EnvelopeInvalid = 5,
    OperationUnavailable = 6,
    RequestBusy = 7,
    RequestAlreadyActive = 8,
    ResultUnknown = 9,
    AuthorFrozen = 10,
}

impl From<DispatchError> for Status {
    fn from(value: DispatchError) -> Self {
        match value {
            DispatchError::HostClosing => Self::HostClosing,
            DispatchError::OwnerUnavailable => Self::OwnerUnavailable,
            DispatchError::SurfaceUnavailable => Self::SurfaceUnavailable,
            DispatchError::EnvelopeInvalid => Self::EnvelopeInvalid,
            DispatchError::OperationUnavailable => Self::OperationUnavailable,
            DispatchError::RequestBusy => Self::RequestBusy,
            DispatchError::RequestAlreadyActive => Self::RequestAlreadyActive,
            DispatchError::ResultUnknown => Self::ResultUnknown,
            DispatchError::AuthorFrozen => Self::AuthorFrozen,
        }
    }
}

#[repr(C)]
struct BorrowedBytes {
    data: *const u8,
    len: usize,
}

impl BorrowedBytes {
    const EMPTY: Self = Self {
        data: ptr::null(),
        len: 0,
    };

    fn new(bytes: &[u8]) -> Self {
        Self {
            data: bytes.as_ptr(),
            len: bytes.len(),
        }
    }
}

type Reply = unsafe extern "C" fn(*mut c_void, i32, *const u8, usize);

#[derive(Clone, Copy)]
#[repr(C)]
struct Functions {
    retain_owner: unsafe extern "C" fn(*const c_void),
    release_owner: unsafe extern "C" fn(*const c_void),
    issue_surface:
        unsafe extern "C" fn(*const c_void, *mut *const c_void, *mut BorrowedBytes) -> i32,
    retire_surface: unsafe extern "C" fn(*const c_void) -> i32,
    release_surface: unsafe extern "C" fn(*const c_void),
    dispatch:
        unsafe extern "C" fn(*const c_void, *const u8, usize, *mut c_void, Option<Reply>) -> i32,
}

static FUNCTIONS: Functions = Functions {
    retain_owner,
    release_owner,
    issue_surface,
    retire_surface,
    release_surface,
    dispatch,
};

#[cfg(all(
    any(target_os = "macos", all(target_os = "ios", target_abi = "sim")),
    feature = "apple-private-author-application"
))]
static AUTHOR_FUNCTIONS: Functions = Functions {
    issue_surface: issue_author_surface,
    ..FUNCTIONS
};

/// Matches `WeftextAppleLocalHostBindingV1` from the C header. Pass by value
/// to the native adapter while the originating `AppleLocalHostBinding` lives.
#[repr(C)]
pub struct AppleLocalHostBindingV1 {
    abi_version: u32,
    owner: *const c_void,
    functions: *const Functions,
}

/// An adapter binding for a real preexisting owner. Profile admission,
/// keeping the owner's runtime alive, and stopping/draining the owner remain
/// the Rust composition root's responsibility.
pub struct AppleLocalHostBinding {
    owner: *const NativeLocalHost,
    functions: &'static Functions,
}

impl AppleLocalHostBinding {
    pub fn new(owner: Arc<NativeLocalHost>) -> Self {
        Self {
            owner: Arc::into_raw(owner),
            functions: &FUNCTIONS,
        }
    }

    #[cfg(all(
        any(target_os = "macos", all(target_os = "ios", target_abi = "sim")),
        feature = "apple-private-author-application"
    ))]
    fn new_author(owner: Arc<NativeLocalHost>) -> Self {
        Self {
            owner: Arc::into_raw(owner),
            functions: &AUTHOR_FUNCTIONS,
        }
    }

    /// The receiver must retain the owner synchronously before keeping this value.
    pub fn borrow_for_adapter(&self) -> AppleLocalHostBindingV1 {
        AppleLocalHostBindingV1 {
            abi_version: ABI_VERSION,
            owner: self.owner.cast(),
            functions: self.functions,
        }
    }
}

impl Drop for AppleLocalHostBinding {
    fn drop(&mut self) {
        // The original retain came from Arc::into_raw in new.
        unsafe { Arc::decrement_strong_count(self.owner) };
    }
}

struct Surface {
    surface: NativeSurface,
    owner: Arc<NativeLocalHost>,
    contract: Vec<u8>,
}

unsafe extern "C" fn retain_owner(owner: *const c_void) {
    // The receiver holds a binding borrow or a prior retain.
    unsafe { Arc::increment_strong_count(owner.cast::<NativeLocalHost>()) };
}

unsafe extern "C" fn release_owner(owner: *const c_void) {
    // The receiver returns one prior retain.
    unsafe { Arc::decrement_strong_count(owner.cast::<NativeLocalHost>()) };
}

unsafe extern "C" fn issue_surface(
    owner: *const c_void,
    surface: *mut *const c_void,
    contract: *mut BorrowedBytes,
) -> i32 {
    unsafe { issue(owner, surface, contract, NativeLocalHost::issue_surface) }
}

#[cfg(all(
    any(target_os = "macos", all(target_os = "ios", target_abi = "sim")),
    feature = "apple-private-author-application"
))]
unsafe extern "C" fn issue_author_surface(
    owner: *const c_void,
    surface: *mut *const c_void,
    contract: *mut BorrowedBytes,
) -> i32 {
    unsafe {
        issue(
            owner,
            surface,
            contract,
            NativeLocalHost::issue_author_surface,
        )
    }
}

unsafe fn issue(
    owner: *const c_void,
    surface: *mut *const c_void,
    contract: *mut BorrowedBytes,
    bind: fn(&NativeLocalHost) -> Result<NativeSurface, DispatchError>,
) -> i32 {
    if owner.is_null() || surface.is_null() || contract.is_null() {
        return Status::InvalidArgument as i32;
    }
    // Both independent outputs are call-lived and writable. The original
    // owner pointer is held live by the documented binding or foreign retain.
    unsafe {
        surface.write(ptr::null());
        contract.write(BorrowedBytes::EMPTY);
        retain_owner(owner);
    }
    let owner = unsafe { Arc::from_raw(owner.cast::<NativeLocalHost>()) };
    let entry = match make_surface(owner, bind) {
        Ok(entry) => Box::new(entry),
        Err(error) => return error as i32,
    };
    unsafe {
        contract.write(BorrowedBytes::new(&entry.contract));
        surface.write(Box::into_raw(entry).cast());
    }
    Status::Ok as i32
}

fn make_surface(
    owner: Arc<NativeLocalHost>,
    bind: fn(&NativeLocalHost) -> Result<NativeSurface, DispatchError>,
) -> Result<Surface, Status> {
    let surface = bind(&owner)?;
    let contract = serde_json::to_vec(&owner.surface_contract(&surface)?)
        .map_err(|_| Status::OwnerUnavailable)?;
    Ok(Surface {
        owner,
        surface,
        contract,
    })
}

unsafe extern "C" fn retire_surface(surface: *const c_void) -> i32 {
    let Some(surface) = (unsafe { surface.cast::<Surface>().as_ref() }) else {
        return Status::InvalidArgument as i32;
    };
    surface
        .owner
        .retire_delivery(&surface.surface)
        .map_or_else(|error| Status::from(error) as i32, |()| Status::Ok as i32)
}

unsafe extern "C" fn release_surface(surface: *const c_void) {
    // This is the single release of the surface allocated by issue_surface.
    // NativeSurface drops its opaque delivery admission as well.
    drop(unsafe { Box::from_raw(surface.cast::<Surface>().cast_mut()) });
}

unsafe extern "C" fn dispatch(
    surface: *const c_void,
    original: *const u8,
    len: usize,
    context: *mut c_void,
    reply: Option<Reply>,
) -> i32 {
    let (Some(surface), Some(reply)) = (unsafe { surface.cast::<Surface>().as_ref() }, reply)
    else {
        return Status::InvalidArgument as i32;
    };
    let bytes = if len == 0 {
        &[]
    } else if original.is_null() || len > isize::MAX as usize {
        return Status::InvalidArgument as i32;
    } else {
        // The trusted adapter lends the exact buffer for the dispatch call.
        unsafe { std::slice::from_raw_parts(original, len) }
    };
    let call = match surface.owner.dispatch(&surface.surface, bytes) {
        Ok(call) => call,
        Err(error) => return Status::from(error) as i32,
    };
    let owner = surface.owner.clone();
    let pending = ForeignReply {
        context,
        callback: Some(reply),
    };
    call.observe_reply(move |result| {
        pending.complete(result);
        drop(owner);
    });
    Status::Ok as i32
}

struct ForeignReply {
    context: *mut c_void,
    callback: Option<Reply>,
}

// The C ABI makes the caller transfer one thread-safe callback context after
// acceptance. Only this observer invokes it, with no access to its contents.
unsafe impl Send for ForeignReply {}

impl ForeignReply {
    fn complete(mut self, result: Result<NativeReply, DispatchError>) {
        match result {
            Ok(reply) => self.call(Status::Ok, BorrowedBytes::new(reply.as_bytes())),
            Err(error) => self.call(error.into(), BorrowedBytes::EMPTY),
        }
    }

    fn call(&mut self, status: Status, bytes: BorrowedBytes) {
        if let Some(callback) = self.callback.take() {
            unsafe { callback(self.context, status as i32, bytes.data, bytes.len) };
        }
    }
}

impl Drop for ForeignReply {
    fn drop(&mut self) {
        // Observer shutdown can detach from accepted Core work. Releasing the
        // foreign context cannot assert an operation outcome or cancel work.
        self.call(Status::ResultUnknown, BorrowedBytes::EMPTY);
    }
}

#[cfg(test)]
mod tests;
