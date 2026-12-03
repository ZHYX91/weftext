//! In-process binding to an already-admitted Android Rust App owner.
//!
//! This adapter exports a bounded read surface. It cannot create a Core,
//! authorize a profile or issue a writable/author surface.
#![cfg(any(target_os = "android", test))]

use weftext_app::client_protocol::{CallKind, MAX_WIRE_BYTES};

fn read_call(kind: CallKind, original_open: bool) -> bool {
    kind == CallKind::Capabilities || (kind == CallKind::Open && original_open)
}

fn read_envelope(bytes: &[u8]) -> Option<CallKind> {
    #[derive(serde::Deserialize)]
    struct Intent {
        kind: CallKind,
    }

    if bytes.len() > MAX_WIRE_BYTES {
        return None;
    }
    let kind = serde_json::from_slice::<Intent>(bytes).ok()?.kind;
    read_call(kind, true).then_some(kind)
}

fn retain_read_calls(contract: &mut serde_json::Value, original_open: bool) {
    if let Some(calls) = contract
        .get_mut("calls")
        .and_then(serde_json::Value::as_array_mut)
    {
        calls.retain(|call| {
            call.get("kind")
                .and_then(|kind| serde_json::from_value::<CallKind>(kind.clone()).ok())
                .is_some_and(|kind| read_call(kind, original_open))
        });
    }
}

#[cfg(target_os = "android")]
mod android {
    use super::{read_call, read_envelope, retain_read_calls};
    use std::{
        collections::BTreeMap,
        ffi::{c_int, c_void},
        io,
        sync::{Arc, Mutex, mpsc},
    };
    use weftext_app::{
        client_protocol::MAX_WIRE_BYTES,
        local_service::native::{DispatchError, NativeLocalHost, NativeSurface},
    };

    #[repr(i32)]
    enum Status {
        Accepted = 0,
        Unavailable = 1,
        IntentRejected = 2,
        RequestBusy = 3,
        ResultUnknown = 4,
        OutputFailed = 5,
    }

    impl From<DispatchError> for Status {
        fn from(error: DispatchError) -> Self {
            match error {
                DispatchError::RequestBusy | DispatchError::RequestAlreadyActive => {
                    Self::RequestBusy
                }
                DispatchError::OperationUnavailable | DispatchError::EnvelopeInvalid => {
                    Self::IntentRejected
                }
                DispatchError::ResultUnknown => Self::ResultUnknown,
                _ => Self::Unavailable,
            }
        }
    }

    #[repr(i32)]
    enum Retirement {
        Retired = 0,
        Inactive = 1,
        Retry = 2,
    }

    struct Issued {
        owner_id: i64,
        owner: Arc<NativeLocalHost>,
        surface: NativeSurface,
        binding: Vec<u8>,
        contract: Vec<u8>,
    }

    struct Registry {
        next: i64,
        owners: BTreeMap<i64, Arc<NativeLocalHost>>,
        surfaces: BTreeMap<i64, Arc<Issued>>,
    }

    impl Registry {
        fn next(&mut self) -> Option<i64> {
            self.next = self.next.checked_add(1)?;
            Some(self.next)
        }
    }

    static REGISTRY: Mutex<Registry> = Mutex::new(Registry {
        next: 0,
        owners: BTreeMap::new(),
        surfaces: BTreeMap::new(),
    });

    /// Retains the exact existing Rust owner across Android Activity lifetimes.
    /// The composition root actively drives the original Tokio runtime
    /// throughout dispatch, including JNI waits. It closes admission and
    /// drains accepted work before releasing the root owner.
    pub struct AndroidLocalHostBinding(i64);

    impl AndroidLocalHostBinding {
        pub fn new(owner: Arc<NativeLocalHost>) -> io::Result<Self> {
            let mut registry = REGISTRY
                .lock()
                .map_err(|_| io::Error::other("Android host binding unavailable"))?;
            let id = registry
                .next()
                .ok_or_else(|| io::Error::other("Android host handles exhausted"))?;
            registry.owners.insert(id, owner);
            Ok(Self(id))
        }

        /// Pass across the native application boundary only.
        pub fn owner_handle(&self) -> i64 {
            self.0
        }
    }

    impl Drop for AndroidLocalHostBinding {
        fn drop(&mut self) {
            let (owner, surfaces) = {
                let Ok(mut registry) = REGISTRY.lock() else {
                    return;
                };
                let owner = registry.owners.remove(&self.0);
                let surfaces = registry
                    .surfaces
                    .extract_if(.., |_, issued| issued.owner_id == self.0)
                    .map(|(_, issued)| issued)
                    .collect::<Vec<_>>();
                (owner, surfaces)
            };
            for issued in surfaces {
                let _ = issued.owner.retire_delivery(&issued.surface);
            }
            drop(owner);
        }
    }

    fn find(id: i64) -> Option<Arc<Issued>> {
        REGISTRY.lock().ok()?.surfaces.get(&id).cloned()
    }

    fn issue(owner_id: i64) -> Option<i64> {
        let mut registry = REGISTRY.lock().ok()?;
        let owner = registry.owners.get(&owner_id)?.clone();
        let surface = owner.issue_surface().ok()?;
        let binding = serde_json::to_vec(surface.binding()).ok()?;
        let mut contract = serde_json::to_value(owner.surface_contract(&surface).ok()?).ok()?;
        retain_read_calls(&mut contract, owner.offers_android_original_open());
        let contract = serde_json::to_vec(&contract).ok()?;
        let id = registry.next()?;
        registry.surfaces.insert(
            id,
            Arc::new(Issued {
                owner_id,
                owner,
                surface,
                binding,
                contract,
            }),
        );
        Some(id)
    }

    extern "C" fn issue_surface(id: i64) -> i64 {
        issue(id).unwrap_or(0)
    }

    extern "C" fn retire_surface(id: i64) -> c_int {
        let issued = {
            let Ok(registry) = REGISTRY.lock() else {
                return Retirement::Retry as c_int;
            };
            registry.surfaces.get(&id).cloned()
        };
        let Some(issued) = issued else {
            return Retirement::Inactive as c_int;
        };
        let outcome = match issued.owner.retire_delivery(&issued.surface) {
            Ok(()) => Retirement::Retired,
            Err(DispatchError::SurfaceUnavailable) => Retirement::Inactive,
            Err(_) => return Retirement::Retry as c_int,
        };
        if let Ok(mut registry) = REGISTRY.lock() {
            registry.surfaces.remove(&id);
        }
        outcome as c_int
    }

    type CopyOutput = unsafe extern "C" fn(*mut c_void, *const u8, usize) -> c_int;

    fn output(copy: CopyOutput, context: *mut c_void, bytes: &[u8]) -> Status {
        // SAFETY: this synchronous callback borrows the live Rust bytes and
        // the JNI call's own live output context for the duration of the copy.
        if unsafe { copy(context, bytes.as_ptr(), bytes.len()) } == 0 {
            Status::Accepted
        } else {
            Status::OutputFailed
        }
    }

    extern "C" fn metadata(
        id: i64,
        contract: c_int,
        context: *mut c_void,
        copy: CopyOutput,
    ) -> c_int {
        let Some(issued) = find(id) else {
            return Status::Unavailable as c_int;
        };
        let bytes = if contract == 0 {
            &issued.binding
        } else {
            &issued.contract
        };
        output(copy, context, bytes) as c_int
    }

    unsafe extern "C" fn dispatch(
        id: i64,
        original: *const u8,
        len: usize,
        context: *mut c_void,
        copy: CopyOutput,
    ) -> c_int {
        if original.is_null() || len == 0 || len > MAX_WIRE_BYTES {
            return Status::IntentRejected as c_int;
        }
        // SAFETY: the synchronous JNI caller owns this exact read-only
        // allocation for len bytes. Rust does not keep the foreign pointer.
        let original = unsafe { std::slice::from_raw_parts(original, len) };
        let Some(kind) = read_envelope(original) else {
            return Status::IntentRejected as c_int;
        };
        let Some(issued) = find(id) else {
            return Status::Unavailable as c_int;
        };
        if !read_call(kind, issued.owner.offers_android_original_open()) {
            return Status::IntentRejected as c_int;
        }
        let accepted = match issued.owner.dispatch(&issued.surface, original) {
            Ok(call) => call,
            Err(error) => return Status::from(error) as c_int,
        };
        let (send, receive) = mpsc::sync_channel(1);
        accepted.observe_reply(move |reply| {
            let _ = send.send(reply);
        });
        match receive.recv() {
            Ok(Ok(reply)) if find(id).is_some() => output(copy, context, reply.as_bytes()) as c_int,
            Ok(Ok(_)) => Status::Unavailable as c_int,
            Ok(Err(error)) => Status::from(error) as c_int,
            Err(_) => Status::ResultUnknown as c_int,
        }
    }

    #[repr(C)]
    struct Functions {
        issue: extern "C" fn(i64) -> i64,
        retire: extern "C" fn(i64) -> c_int,
        metadata: extern "C" fn(i64, c_int, *mut c_void, CopyOutput) -> c_int,
        dispatch: unsafe extern "C" fn(i64, *const u8, usize, *mut c_void, CopyOutput) -> c_int,
    }

    static FUNCTIONS: Functions = Functions {
        issue: issue_surface,
        retire: retire_surface,
        metadata,
        dispatch,
    };

    unsafe extern "C" {
        fn weftext_android_local_host_register(vm: *mut c_void, owner: *const Functions) -> c_int;
    }

    /// Register the Java endpoints in the profile owner's own JNI library.
    ///
    /// # Safety
    /// Call once from the composition library's JNI_OnLoad, with the
    /// original JVM pointer and the owning application's class loader.
    pub unsafe fn register_android_local_host(vm: *mut c_void) -> c_int {
        if vm.is_null() {
            return -1;
        }
        // SAFETY: the VM is original and the function table lives forever.
        unsafe { weftext_android_local_host_register(vm, &FUNCTIONS) }
    }
}

#[cfg(target_os = "android")]
pub use android::{AndroidLocalHostBinding, register_android_local_host};

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn android_does_not_offer_unqualified_writes_or_draft_admission() {
        for kind in [
            "save",
            "draftPersist",
            "noteCreate",
            "libraryCreate",
            "libraryInspect",
            "render",
        ] {
            assert!(read_envelope(format!(r#"{{"kind":"{kind}"}}"#).as_bytes()).is_none());
        }
        assert_eq!(
            read_envelope(br#"{"kind":"capabilities"}"#),
            Some(CallKind::Capabilities)
        );
        assert_eq!(read_envelope(br#"{"kind":"open"}"#), Some(CallKind::Open));
        assert!(!read_call(CallKind::Open, false));
        assert!(read_call(CallKind::Open, true));
        assert!(read_envelope(br#"{"kind":"capabilities","kind":"save"}"#).is_none());
    }

    #[test]
    fn publication_and_dispatch_use_the_same_read_admission() {
        let mut contract = serde_json::json!({
            "schemaVersion": 1,
            "binding": {"ownerId": "original-owner"},
            "calls": [{"kind": "capabilities"}, {"kind": "draftPersist"}, {"kind": "libraryInspect"},
                      {"kind": "open"}, {"kind": "futureWrite"}]
        });
        let mut original_source = contract.clone();
        retain_read_calls(&mut original_source, true);
        assert_eq!(
            original_source["calls"],
            serde_json::json!([{"kind": "capabilities"}, {"kind": "open"}])
        );
        retain_read_calls(&mut contract, false);
        assert_eq!(contract["binding"]["ownerId"], "original-owner");
        assert_eq!(
            contract["calls"],
            serde_json::json!([{"kind": "capabilities"}])
        );
    }
}
