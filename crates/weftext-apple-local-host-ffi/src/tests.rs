use super::*;

#[test]
fn callback_context_completes_once_on_delivery_or_observer_drop() {
    #[derive(Default)]
    struct Observations(Vec<(i32, Vec<u8>)>);

    unsafe extern "C" fn record(context: *mut c_void, status: i32, bytes: *const u8, len: usize) {
        let captured = if len == 0 {
            assert!(bytes.is_null());
            Vec::new()
        } else {
            unsafe { std::slice::from_raw_parts(bytes, len) }.to_vec()
        };
        unsafe { &mut *context.cast::<Observations>() }
            .0
            .push((status, captured));
    }

    let mut seen = Observations::default();
    let mut reply = ForeignReply {
        context: ptr::from_mut(&mut seen).cast(),
        callback: Some(record),
    };
    let original = [0x00, 0x80, 0xff, b'\r', b'\n'];
    reply.call(Status::Ok, BorrowedBytes::new(&original));
    drop(reply);
    assert_eq!(seen.0, [(0, original.to_vec())]);

    ForeignReply {
        context: ptr::from_mut(&mut seen).cast(),
        callback: Some(record),
    }
    .complete(Err(DispatchError::SurfaceUnavailable));
    drop(ForeignReply {
        context: ptr::from_mut(&mut seen).cast(),
        callback: Some(record),
    });
    assert_eq!(
        seen.0,
        [
            (Status::Ok as i32, original.to_vec()),
            (Status::SurfaceUnavailable as i32, vec![]),
            (Status::ResultUnknown as i32, vec![]),
        ]
    );
}

#[cfg(windows)]
mod real_owner {
    use super::*;
    use serde_json::{Value, json};
    use std::sync::atomic::{AtomicUsize, Ordering};
    use tokio::{
        runtime::{Builder, Runtime},
        sync::oneshot,
        time::{Duration, timeout},
    };

    type Delivery = (i32, Vec<u8>);

    unsafe extern "C" fn finish(context: *mut c_void, status: i32, bytes: *const u8, len: usize) {
        let sender = unsafe { Box::from_raw(context.cast::<oneshot::Sender<Delivery>>()) };
        let bytes = if len == 0 {
            Vec::new()
        } else {
            unsafe { std::slice::from_raw_parts(bytes, len) }.to_vec()
        };
        sender.send((status, bytes)).unwrap();
    }

    unsafe extern "C" fn rejected(context: *mut c_void, _: i32, _: *const u8, _: usize) {
        unsafe { &*context.cast::<AtomicUsize>() }.fetch_add(1, Ordering::SeqCst);
    }

    fn fixture() -> (tempfile::TempDir, Runtime, Arc<NativeLocalHost>) {
        let dir = tempfile::tempdir().unwrap();
        let runtime = Builder::new_current_thread().enable_all().build().unwrap();
        let owner = runtime
            .block_on(NativeLocalHost::open(dir.path().join("state"), None))
            .unwrap();
        (dir, runtime, Arc::new(owner))
    }

    fn issue(owner: &AppleLocalHostBindingV1) -> (*const c_void, Value) {
        let mut handle = ptr::null();
        let mut contract = BorrowedBytes::EMPTY;
        let functions = unsafe { &*owner.functions };
        let status = unsafe { (functions.issue_surface)(owner.owner, &mut handle, &mut contract) };
        assert_eq!(status, Status::Ok as i32);
        assert!(!handle.is_null());
        (
            handle,
            serde_json::from_slice(unsafe {
                std::slice::from_raw_parts(contract.data, contract.len)
            })
            .unwrap(),
        )
    }

    fn envelope(contract: &Value, id: &str, kind: &str, body_base64: &str) -> Vec<u8> {
        let binding = &contract["binding"];
        let payload = json!({
            "schemaVersion": 1,
            "requestId": id,
            "ownerId": binding["ownerId"],
            "ownerGeneration": binding["ownerGeneration"],
            "surfaceId": binding["surfaceId"],
            "surfaceEpoch": binding["surfaceEpoch"],
            "kind": kind,
            "bodyBase64": body_base64
        });
        format!("\r\n\t{payload}\r\n").into_bytes()
    }

    fn submit(
        functions: &Functions,
        surface: *const c_void,
        original: &[u8],
    ) -> oneshot::Receiver<Delivery> {
        let (sender, receiver) = oneshot::channel::<Delivery>();
        let context = Box::into_raw(Box::new(sender)).cast();
        let status = unsafe {
            (functions.dispatch)(
                surface,
                original.as_ptr(),
                original.len(),
                context,
                Some(finish),
            )
        };
        if status != Status::Ok as i32 {
            drop(unsafe { Box::from_raw(context.cast::<oneshot::Sender<Delivery>>()) });
        }
        assert_eq!(status, Status::Ok as i32);
        receiver
    }

    #[test]
    fn passes_actual_local_service_reply_and_keeps_late_delivery_on_original_surface() {
        const FIRST: &str = "10000000-0000-4000-8000-000000000001";
        const SECOND: &str = "20000000-0000-4000-8000-000000000002";
        let (_dir, runtime, owner) = fixture();
        let binding = AppleLocalHostBinding::new(owner.clone());
        let ffi = binding.borrow_for_adapter();
        let functions = unsafe { &*ffi.functions };
        unsafe { (functions.retain_owner)(ffi.owner) };
        drop(binding);
        let (original, contract) = issue(&ffi);
        assert_eq!(contract["schemaVersion"], 1);
        let calls = contract["calls"].as_array().unwrap();
        let capabilities =
            json!({"kind": "capabilities", "method": "get", "path": "/api/bootstrap"});
        assert!(calls.contains(&capabilities), "{calls:?}");
        let (current, current_contract) = issue(&ffi);
        assert_ne!(
            contract["binding"]["surfaceId"],
            current_contract["binding"]["surfaceId"]
        );

        let request_first = envelope(&contract, FIRST, "capabilities", "");
        let invocations = AtomicUsize::new(0);
        let wrong = unsafe {
            (functions.dispatch)(
                current,
                request_first.as_ptr(),
                request_first.len(),
                ptr::from_ref(&invocations).cast_mut().cast(),
                Some(rejected),
            )
        };
        assert_eq!(wrong, Status::SurfaceUnavailable as i32);

        let pending = submit(functions, original, &request_first);
        let (status, bytes) = runtime.block_on(async {
            timeout(Duration::from_secs(10), pending)
                .await
                .unwrap()
                .unwrap()
        });
        assert_eq!(status, Status::Ok as i32);
        let reply: Value = serde_json::from_slice(&bytes).unwrap();
        assert_eq!(reply["requestId"], FIRST);
        for field in ["ownerId", "ownerGeneration", "surfaceId", "surfaceEpoch"] {
            assert_eq!(reply[field], contract["binding"][field]);
        }
        assert_eq!(reply["status"], 200);
        assert!(
            reply["bodyBase64"]
                .as_str()
                .is_some_and(|body| !body.is_empty())
        );

        let pending = submit(
            functions,
            original,
            &envelope(&contract, SECOND, "capabilities", ""),
        );
        assert_eq!(
            unsafe { (functions.retire_surface)(original) },
            Status::Ok as i32
        );
        unsafe { (functions.release_surface)(original) };
        let late = runtime.block_on(async {
            timeout(Duration::from_secs(10), pending)
                .await
                .unwrap()
                .unwrap()
        });
        assert_eq!(late, (Status::SurfaceUnavailable as i32, Vec::new()));
        assert_eq!(invocations.load(Ordering::SeqCst), 0);

        unsafe {
            (functions.release_surface)(current);
            (functions.release_owner)(ffi.owner);
        }
        runtime.block_on(owner.stop_admission_and_drain()).unwrap();
    }

    #[test]
    fn observer_runtime_drop_completes_the_foreign_context_without_a_business_verdict() {
        const FIRST: &str = "30000000-0000-4000-8000-000000000003";
        let (_dir, runtime, owner) = fixture();
        let binding = AppleLocalHostBinding::new(owner);
        let ffi = binding.borrow_for_adapter();
        let functions = unsafe { &*ffi.functions };
        let (surface, contract) = issue(&ffi);
        let pending = submit(
            functions,
            surface,
            &envelope(&contract, FIRST, "capabilities", ""),
        );
        unsafe { (functions.release_surface)(surface) };
        drop(runtime);
        assert_eq!(
            pending.blocking_recv().unwrap(),
            (Status::ResultUnknown as i32, Vec::new())
        );
    }
}
