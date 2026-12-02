use super::*;
use axum::{http::StatusCode, routing::get};
use serde_json::{Value, json};

fn binding() -> SurfaceBinding {
    SurfaceBinding {
        owner_id: new_id(),
        owner_generation: new_id(),
        surface_id: new_id(),
        surface_epoch: new_id(),
    }
}

fn envelope(binding: &SurfaceBinding, kind: CallKind, body_base64: &str) -> Value {
    json!({
        "schemaVersion": WIRE_VERSION, "requestId": new_id(),
        "ownerId": binding.owner_id, "ownerGeneration": binding.owner_generation,
        "surfaceId": binding.surface_id, "surfaceEpoch": binding.surface_epoch,
        "kind": kind, "bodyBase64": body_base64,
    })
}

#[test]
fn envelope_has_exact_fields_incarnation_and_cut_before_business_bytes() {
    let bound = binding();
    let malformed_payload = "not a valid base64 payload";
    let wrong = envelope(&binding(), CallKind::Save, malformed_payload);
    let wrong = serde_json::to_vec(&wrong).unwrap();
    assert_eq!(
        decode_envelope(&wrong, &bound).err(),
        Some(DispatchError::SurfaceUnavailable)
    );
    let good = envelope(&bound, CallKind::Save, malformed_payload);
    for field in ["path", "method", "token", "headers", "origin"] {
        let mut extra = good.clone();
        extra[field] = json!("caller cannot supply this");
        assert_eq!(
            decode_envelope(extra.to_string().as_bytes(), &bound).err(),
            Some(DispatchError::EnvelopeInvalid)
        );
    }
    let mut duplicate = good.to_string();
    duplicate.insert_str(1, r#""schemaVersion":1,"#);
    assert_eq!(
        decode_envelope(duplicate.as_bytes(), &bound).err(),
        Some(DispatchError::EnvelopeInvalid)
    );
    let mut unknown_version = good.clone();
    unknown_version["schemaVersion"] = json!(WIRE_VERSION + 1);
    assert_eq!(
        decode_envelope(unknown_version.to_string().as_bytes(), &bound).err(),
        Some(DispatchError::EnvelopeInvalid)
    );
    let original = good.to_string();
    let decoded = decode_envelope(original.as_bytes(), &bound).unwrap();
    assert_eq!(
        decode_body(&Method::POST, decoded.body_base64).err(),
        Some(DispatchError::EnvelopeInvalid)
    );
}

#[test]
fn exact_original_json_bytes_and_registered_routes_have_no_fallback() {
    let bound = binding();
    let body = "{\r\n\t\"source\":\"Typst 你好😀\\u0000\", \"duplicate\":1, \"duplicate\":2\r\n}";
    let request = envelope(&bound, CallKind::Save, &STANDARD.encode(body)).to_string();
    let decoded = decode_envelope(request.as_bytes(), &bound).unwrap();
    assert_eq!(
        decode_body(&Method::POST, decoded.body_base64).unwrap(),
        body.as_bytes()
    );
    for bytes in ["YQ", "YR==", "YQ==\n"] {
        assert_eq!(
            decode_body(&Method::POST, bytes),
            Err(DispatchError::EnvelopeInvalid)
        );
    }
    assert_eq!(
        decode_body(&Method::GET, "YQ=="),
        Err(DispatchError::EnvelopeInvalid)
    );
    assert_eq!(operation(CallKind::Save), Ok((Method::POST, "/api/save")));
    assert_eq!(
        operation(CallKind::Render),
        Ok((Method::POST, "/api/render"))
    );
    assert_eq!(
        operation(CallKind::RemoteSyncStart),
        Err(DispatchError::OperationUnavailable)
    );
}

#[tokio::test]
async fn original_status_media_and_binary_body_are_preserved_with_a_delivery_budget() {
    const BINARY: &[u8] = b"\0\xff\r\n";
    let app = Router::new().route(
        "/api/bootstrap",
        get(|| async {
            (
                StatusCode::CONFLICT,
                [(header::CONTENT_TYPE, "application/octet-stream")],
                BINARY,
            )
        }),
    );
    let request_id = new_id();
    let bound = Arc::new(binding());
    let budget = Arc::new(Semaphore::new(MAX_REPLY_BYTES));
    let request = || Request::get("/api/bootstrap").body(Body::empty()).unwrap();
    let reply = execute(
        app.clone(),
        request(),
        request_id.clone(),
        bound.clone(),
        budget.clone(),
    )
    .await
    .unwrap();
    let value: Value = serde_json::from_slice(&reply.bytes).unwrap();
    assert_eq!(value["requestId"], request_id);
    assert_eq!(value["surfaceId"], bound.surface_id);
    assert_eq!(value["status"], 409);
    assert_eq!(value["contentType"], "application/octet-stream");
    assert_eq!(
        STANDARD
            .decode(value["bodyBase64"].as_str().unwrap())
            .unwrap(),
        BINARY
    );
    assert!(budget.available_permits() < MAX_REPLY_BYTES);
    drop(reply);
    assert_eq!(budget.available_permits(), MAX_REPLY_BYTES);
    assert_eq!(
        execute(
            app,
            request(),
            request_id,
            bound,
            Arc::new(Semaphore::new(7))
        )
        .await
        .err(),
        Some(DispatchError::ResultUnknown)
    );
}

#[cfg(not(windows))]
#[tokio::test]
async fn in_process_start_keeps_the_existing_local_backend_authority() {
    let directory = tempfile::tempdir().unwrap();
    let data = directory.path().join("unqualified");
    let error = NativeLocalHost::open(data.clone(), None)
        .await
        .err()
        .unwrap();
    assert_eq!(
        error
            .get_ref()
            .and_then(|cause| cause.downcast_ref::<weftext_core::CoreError>())
            .map(|error| error.code.as_str()),
        Some("controlledRootRequired"),
        "{error}"
    );
    assert!(!data.exists());
}

#[cfg(target_os = "linux")]
#[tokio::test]
async fn controlled_host_requires_explicit_administrator_coordinates_before_opening_core() {
    let directory = tempfile::tempdir().unwrap();
    let profile = directory.path().join("fresh");
    let rejected = NativeLocalHost::open_controlled(
        profile.clone(),
        PathBuf::from("relative-enrollment.json"),
        directory.path().join("policy.json"),
        None,
    )
    .await;
    assert_eq!(rejected.err().unwrap().kind(), io::ErrorKind::InvalidInput);
    assert!(!profile.exists());
}

#[cfg(windows)]
fn call(
    host: &NativeLocalHost,
    surface: &NativeSurface,
    kind: CallKind,
    bytes: &[u8],
) -> NativeCall {
    let wire = envelope(surface.binding(), kind, &STANDARD.encode(bytes)).to_string();
    host.dispatch(surface, wire.as_bytes()).unwrap()
}

#[cfg(windows)]
async fn json_reply(original: NativeCall) -> (u16, Value) {
    let reply = original.reply().await.unwrap();
    let envelope: Value = serde_json::from_slice(reply.as_bytes()).unwrap();
    let body = STANDARD
        .decode(envelope["bodyBase64"].as_str().unwrap())
        .unwrap();
    (
        envelope["status"].as_u64().unwrap() as u16,
        serde_json::from_slice(&body).unwrap(),
    )
}

#[cfg(windows)]
#[tokio::test]
async fn native_host_owns_one_real_core_and_preserves_the_dropped_save_result() {
    use super::super::{LocalService, LocalServiceOptions};
    let directory = tempfile::tempdir().unwrap();
    let data = directory.path().join("state");
    let root = directory.path().join("library");
    let host = NativeLocalHost::open(data.clone(), None).await.unwrap();
    let competitor = LocalService::bind(LocalServiceOptions::new(data.clone()))
        .await
        .err()
        .unwrap();
    assert_eq!(
        competitor
            .get_ref()
            .and_then(|cause| cause.downcast_ref::<weftext_core::CoreError>())
            .map(|error| error.code.as_str()),
        Some("instanceBusy"),
        "{competitor}"
    );
    let surface = host.issue_surface().unwrap();
    assert_eq!(
        host.dispatch(
            &surface,
            envelope(surface.binding(), CallKind::Render, "")
                .to_string()
                .as_bytes()
        )
        .err(),
        Some(DispatchError::OperationUnavailable)
    );
    let other = host.issue_surface().unwrap();
    let replay = envelope(surface.binding(), CallKind::Save, "malformed").to_string();
    assert_eq!(
        host.dispatch(&other, replay.as_bytes()).err(),
        Some(DispatchError::SurfaceUnavailable)
    );
    let from_callback = std::thread::scope(|scope| {
        scope
            .spawn(|| call(&host, &surface, CallKind::Capabilities, b""))
            .join()
            .unwrap()
    });
    let (status, _) = json_reply(from_callback).await;
    assert_eq!(status, 200);
    let mut undelivered = Vec::new();
    for _ in 0..MAX_REQUESTS {
        undelivered.push(
            call(&host, &surface, CallKind::Capabilities, b"")
                .reply()
                .await
                .unwrap(),
        );
    }
    let next = envelope(surface.binding(), CallKind::Capabilities, "").to_string();
    assert_eq!(
        host.dispatch(&surface, next.as_bytes()).err(),
        Some(DispatchError::RequestBusy)
    );
    drop(undelivered.pop());
    let (status, _) = json_reply(host.dispatch(&surface, next.as_bytes()).unwrap()).await;
    assert_eq!(status, 200);
    drop(undelivered);

    let (status, omitted) = json_reply(call(
        &host,
        &surface,
        CallKind::LibraryCreate,
        json!({"path":root}).to_string().as_bytes(),
    ))
    .await;
    assert_eq!(status, 400, "{omitted}");
    assert!(!root.exists());
    let (status, library) = json_reply(call(
        &host,
        &surface,
        CallKind::LibraryCreate,
        json!({"path":root, "operationId":new_id()})
            .to_string()
            .as_bytes(),
    ))
    .await;
    assert_eq!(status, 200, "{library}");
    assert_eq!(library["status"], "committed", "{library}");
    let (status, omitted) = json_reply(call(
        &host,
        &surface,
        CallKind::NoteCreate,
        json!({"root":root, "parent":root, "name":"Missing ID"})
            .to_string()
            .as_bytes(),
    ))
    .await;
    assert_eq!(status, 400, "{omitted}");
    assert!(!root.join("Missing ID").exists());
    let (status, receipt) = json_reply(call(
        &host,
        &surface,
        CallKind::NoteCreate,
        json!({"root":root, "parent":root, "operationId":new_id(), "name":"Sample"})
            .to_string()
            .as_bytes(),
    ))
    .await;
    assert_eq!(status, 200, "{receipt}");
    let document = &receipt["document"];
    let path = PathBuf::from(document["path"].as_str().unwrap());
    let source = format!("{}\r\n作者内容😀\r\n", document["source"].as_str().unwrap());
    let operation_id = new_id();
    let save = json!({
        "sessionId":document["sessionId"], "baseId":document["baseId"],
        "source":source, "operationId":operation_id,
    });
    let invalid = format!(r#"{{"baseId":"wrong",{}"#, &save.to_string()[1..]);
    let (status, error) =
        json_reply(call(&host, &surface, CallKind::Save, invalid.as_bytes())).await;
    assert_eq!(status, 400, "{error}");
    assert_eq!(error["error"]["code"], "invalid_json");

    let wire = envelope(
        surface.binding(),
        CallKind::Save,
        &STANDARD.encode(save.to_string()),
    )
    .to_string();
    let accepted = host.dispatch(&surface, wire.as_bytes()).unwrap();
    assert_eq!(
        host.dispatch(&surface, wire.as_bytes()).err(),
        Some(DispatchError::RequestAlreadyActive)
    );
    host.retire_delivery(&surface).unwrap();
    assert_eq!(
        host.dispatch(&surface, b"invalid outer data").err(),
        Some(DispatchError::SurfaceUnavailable)
    );
    drop(accepted);
    host.stop_admission_and_drain().await.unwrap();
    assert_eq!(std::fs::read(&path).unwrap(), source.as_bytes());
    assert!(weftext_core::Core::new(&data).is_err());
    assert_eq!(host.issue_surface().err(), Some(DispatchError::HostClosing));
    drop(host);

    let host = NativeLocalHost::open(data, None).await.unwrap();
    let current = host.issue_surface().unwrap();
    assert_eq!(
        host.dispatch(&surface, b"invalid outer data").err(),
        Some(DispatchError::SurfaceUnavailable)
    );
    let (status, outcome) = json_reply(call(
        &host,
        &current,
        CallKind::OperationStatus,
        json!({"operationId": operation_id}).to_string().as_bytes(),
    ))
    .await;
    assert_eq!(status, 200, "{outcome}");
    assert_eq!(outcome["operationId"], operation_id);
    assert_eq!(outcome["status"], "committed", "{outcome}");
    let (status, opened) = json_reply(call(
        &host,
        &current,
        CallKind::Open,
        json!({"path":path, "root":root}).to_string().as_bytes(),
    ))
    .await;
    assert_eq!(status, 200, "{opened}");
    assert_eq!(opened["source"], source);
    let original = call(&host, &current, CallKind::Capabilities, b"");
    host.stop_admission_and_drain().await.unwrap();
    drop(host);
    assert_eq!(
        original.reply().await.err(),
        Some(DispatchError::SurfaceUnavailable)
    );
}
