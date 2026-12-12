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
    assert_eq!(
        surface_operation(CallKind::Save, false, None),
        Ok(SurfaceCall {
            kind: CallKind::Save,
            method: LocalMethod::Post,
            path: "/api/save",
        })
    );
    assert_eq!(
        surface_operation(CallKind::SessionRelease, false, None),
        Ok(SurfaceCall {
            kind: CallKind::SessionRelease,
            method: LocalMethod::Post,
            path: "/api/session/release",
        })
    );
    assert_eq!(
        surface_operation(CallKind::Render, true, None),
        Ok(SurfaceCall {
            kind: CallKind::Render,
            method: LocalMethod::Post,
            path: "/api/render",
        })
    );
    assert_eq!(
        surface_operation(CallKind::Render, false, None),
        Err(DispatchError::OperationUnavailable)
    );
    assert_eq!(
        surface_operation(CallKind::RemoteSyncStart, true, None),
        Err(DispatchError::OperationUnavailable)
    );
}

#[test]
fn controlled_editor_calls_have_exact_routes_and_leave_other_products_out() {
    use CallKind::*;

    let routes = [
        (DraftPersist, "/api/draft"),
        (DraftResume, "/api/draft/resume"),
        (EditorSnapshot, "/api/editor-map"),
        (EmbeddedQueryDiscover, "/api/query/embedded/discover"),
        (QueryDefinitionPending, "/api/query/definition/pending"),
        (OperationSettle, "/api/operations/settle"),
    ];
    for (kind, path) in routes {
        assert_eq!(
            surface_operation(kind, true, None),
            Ok(SurfaceCall {
                kind,
                method: LocalMethod::Post,
                path,
            })
        );
        assert_eq!(
            surface_operation(kind, false, None),
            Err(DispatchError::OperationUnavailable)
        );
    }
    for kind in [
        DraftPersist,
        DraftResume,
        EmbeddedQueryDiscover,
        QueryDefinitionPending,
    ] {
        assert_eq!(kind.local_route(), None);
        assert_eq!(kind.remote_route(), None);
    }
    for kind in [SaveAs, QueryRun, StructureSettle, ImportSettle] {
        assert_eq!(
            surface_operation(kind, true, None),
            Err(DispatchError::OperationUnavailable)
        );
    }

    let native = NativeBusinessRequest { controlled: true };
    for kind in ["save", "newNode", "createLibrary"] {
        assert!(native.permits_settlement(kind));
        assert!(!NativeBusinessRequest { controlled: false }.permits_settlement(kind));
    }
    for kind in ["saveAs", "capture", "period", "operation", ""] {
        assert!(!native.permits_settlement(kind));
    }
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

#[test]
fn settled_read_makes_only_the_original_source_openable() {
    let capabilities = NativeSettledReadRequest {
        original_open: false,
    };
    let selected = NativeSettledReadRequest {
        original_open: true,
    };
    for &(kind, _) in NATIVE_CALLS {
        assert_eq!(capabilities.offers(kind), kind == CallKind::Capabilities);
        assert_eq!(
            selected.offers(kind),
            matches!(kind, CallKind::Capabilities | CallKind::Open)
        );
    }
}

#[test]
fn author_mode_offers_only_existing_calls_for_its_initial_document() {
    use CallKind::*;
    let calls: Vec<_> = NATIVE_CALLS
        .iter()
        .map(|&(kind, _)| kind)
        .filter(|&kind| surface_operation(kind, true, Some(author::Profile::Draft)).is_ok())
        .collect();
    assert_eq!(
        calls,
        [
            Capabilities,
            Render,
            DraftPersist,
            DraftResume,
            ClientPreferencesRead,
            ClientPreferencesUpdate,
            EditorSnapshot,
            EmbeddedQueryDiscover
        ]
    );
    for kind in [Open, SessionRelease, Save, OperationSettle] {
        assert_eq!(
            surface_operation(kind, true, Some(author::Profile::Draft)),
            Err(DispatchError::OperationUnavailable)
        );
        assert!(surface_operation(kind, true, None).is_ok());
    }
    let private: Vec<_> = NATIVE_CALLS
        .iter()
        .map(|&(kind, _)| kind)
        .filter(|&kind| surface_operation(kind, false, Some(author::Profile::PrivateSave)).is_ok())
        .collect();
    assert_eq!(
        private,
        [
            Capabilities,
            Save,
            OperationStatus,
            DraftPersist,
            #[cfg(any(target_os = "macos", target_os = "ios"))]
            DraftResume,
        ]
    );
    for &(kind, _) in NATIVE_CALLS {
        let managed = surface_operation(kind, true, Some(author::Profile::ManagedSave));
        assert_eq!(
            managed.is_ok(),
            calls.contains(&kind)
                || matches!(
                    kind,
                    Save | OperationStatus | OperationSettle | QueryDefinitionPending
                )
        );
    }
}

#[test]
fn profile_preferences_require_the_controlled_author_surface() {
    for (kind, path) in [
        (
            CallKind::ClientPreferencesRead,
            "/api/client-preferences/read",
        ),
        (
            CallKind::ClientPreferencesUpdate,
            "/api/client-preferences/update",
        ),
    ] {
        assert_eq!(kind.local_route(), None);
        assert_eq!(kind.remote_route(), None);
        assert!(
            !NativeSettledReadRequest {
                original_open: true
            }
            .offers(kind)
        );
        assert_eq!(
            surface_operation(kind, false, None),
            Err(DispatchError::OperationUnavailable)
        );
        assert_eq!(
            surface_operation(kind, true, None),
            Err(DispatchError::OperationUnavailable)
        );
        for profile in [author::Profile::Draft, author::Profile::ManagedSave] {
            assert_eq!(
                surface_operation(kind, false, Some(profile)),
                Err(DispatchError::OperationUnavailable)
            );
            assert_eq!(
                surface_operation(kind, true, Some(profile)),
                Ok(SurfaceCall {
                    kind,
                    method: LocalMethod::Post,
                    path
                })
            );
        }
    }
}

#[tokio::test]
async fn native_reply_bytes_equal_the_original_base64_envelope() {
    #[derive(Serialize)]
    #[serde(rename_all = "camelCase")]
    struct PreviousReply<'a> {
        schema_version: u32,
        request_id: &'a str,
        #[serde(flatten)]
        binding: &'a SurfaceBinding,
        status: u16,
        content_type: Option<&'a str>,
        body_base64: String,
    }

    const MEDIA: &str = "application/octet-stream; tag=\"input\"";
    let request_id = new_id();
    let bound = Arc::new(binding());
    let budget = Arc::new(Semaphore::new(MAX_REPLY_BYTES));
    for size in [0, 1, 2, 3, 767, 768, 769, 65_537] {
        let body: Vec<u8> = (0..size).map(|index| index as u8).collect();
        let raw = body.clone();
        let router = Router::new().route(
            "/api/bootstrap",
            get(
                move || async move { (StatusCode::CONFLICT, [(header::CONTENT_TYPE, MEDIA)], raw) },
            ),
        );
        let request = Request::get("/api/bootstrap").body(Body::empty()).unwrap();
        let actual = execute(
            router,
            request,
            request_id.clone(),
            bound.clone(),
            budget.clone(),
        )
        .await
        .unwrap();
        let previous = serde_json::to_vec(&PreviousReply {
            schema_version: WIRE_VERSION,
            request_id: &request_id,
            binding: &bound,
            status: StatusCode::CONFLICT.as_u16(),
            content_type: Some(MEDIA),
            body_base64: STANDARD.encode(body),
        })
        .unwrap();
        assert_eq!(actual.bytes, previous, "native reply at body length {size}");
    }
    assert_eq!(budget.available_permits(), MAX_REPLY_BYTES);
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

#[cfg(any(
    windows,
    all(target_os = "macos", feature = "apple-private-author-probe")
))]
fn call(
    host: &NativeLocalHost,
    surface: &NativeSurface,
    kind: CallKind,
    bytes: &[u8],
) -> NativeCall {
    let wire = envelope(surface.binding(), kind, &STANDARD.encode(bytes)).to_string();
    host.dispatch(surface, wire.as_bytes()).unwrap()
}

#[cfg(any(
    windows,
    all(target_os = "macos", feature = "apple-private-author-probe")
))]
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
async fn native_editor_settlement_only_fences_admitted_original_attempts() {
    use sha2::{Digest, Sha256};

    let directory = tempfile::tempdir().unwrap();
    let root = directory.path().join("library");
    std::fs::create_dir(&root).unwrap();
    let path = root.join("note.typ");
    std::fs::write(&path, "original source").unwrap();
    let host = NativeLocalHost::open(directory.path().join("state"), None)
        .await
        .unwrap();
    let surface = host.issue_surface().unwrap();
    let open = json!({"path": path, "root": root}).to_string();
    let (status, document) =
        json_reply(call(&host, &surface, CallKind::Open, open.as_bytes())).await;
    assert_eq!(status, 200, "{document}");
    let operation_id = new_id();
    let save = json!({
        "sessionId": document["sessionId"], "baseId": document["baseId"],
        "source": "delayed author input", "operationId": operation_id,
    })
    .to_string();
    let wire_digest = format!("{:x}", Sha256::digest(save.as_bytes()));
    let body = |kind: &str| {
        json!({
            "operationId": operation_id, "requestKind": kind, "wireDigest": wire_digest,
        })
        .to_string()
    };
    let denied_wire = envelope(surface.binding(), CallKind::OperationSettle, "not base64");
    assert_eq!(
        host.dispatch(&surface, denied_wire.to_string().as_bytes())
            .err(),
        Some(DispatchError::OperationUnavailable)
    );

    // Exercise the canonical business boundary with a trusted extension. The
    // ordinary Windows fixture does not qualify as a controlled composition.
    let request = |kind| {
        Request::post("/api/operations/settle")
            .header(header::CONTENT_TYPE, "application/json")
            .extension(NativeBusinessRequest { controlled: true })
            .body(Body::from(body(kind)))
            .unwrap()
    };
    let response = host
        .router
        .clone()
        .call(request("operation"))
        .await
        .unwrap();
    assert_eq!(response.status(), StatusCode::FORBIDDEN);
    let rejected: Value =
        serde_json::from_slice(&to_bytes(response.into_body(), 4096).await.unwrap()).unwrap();
    assert_eq!(rejected["error"]["code"], "nativeLocalOperationUnavailable");

    let status_request = json!({"operationId": operation_id}).to_string();
    let status = || {
        call(
            &host,
            &surface,
            CallKind::OperationStatus,
            status_request.as_bytes(),
        )
    };
    assert_eq!(json_reply(status()).await.1["status"], "unknown");

    let response = host.router.clone().call(request("save")).await.unwrap();
    assert_eq!(response.status(), StatusCode::OK);
    let settled: Value =
        serde_json::from_slice(&to_bytes(response.into_body(), 4096).await.unwrap()).unwrap();
    assert_eq!(settled["operationId"], operation_id);
    assert_eq!(settled["status"], "resolved");
    assert_eq!(json_reply(status()).await.1["status"], "resolved");
    let (status, delayed) =
        json_reply(call(&host, &surface, CallKind::Save, save.as_bytes())).await;
    assert_eq!(status, 409, "{delayed}");
    assert_eq!(delayed["error"]["code"], "operationCancelled");
    assert_eq!(std::fs::read_to_string(&path).unwrap(), "original source");
    host.stop_admission_and_drain().await.unwrap();
}

#[cfg(windows)]
#[tokio::test]
async fn native_release_retires_exact_sessions_and_keeps_the_original_author_draft() {
    use crate::{CoreTestFixture, RenderCache, record_session_render, writing_api};

    let directory = tempfile::tempdir().unwrap();
    let root = directory.path().join("library");
    std::fs::create_dir(&root).unwrap();
    let path = root.join("note.typ");
    let saved = "original source";
    let draft = "original source\nretained author input";
    std::fs::write(&path, saved).unwrap();
    let host = NativeLocalHost::open(directory.path().join("state"), None)
        .await
        .unwrap();
    let surface = host.issue_surface().unwrap();
    let mut previous = None;

    for round in 0..3 {
        let open = json!({"path": path, "root": root}).to_string();
        let (status, document) =
            json_reply(call(&host, &surface, CallKind::Open, open.as_bytes())).await;
        assert_eq!(status, 200, "{document}");
        let id = document["sessionId"].as_str().unwrap();
        let base = document["baseId"].as_str().unwrap();
        assert_ne!(previous.as_deref(), Some(id));
        assert_eq!(document["source"], saved);

        if round == 0 {
            let invalid = json!({"sessionId": id, "closePermit": true}).to_string();
            let (status, _) = json_reply(call(
                &host,
                &surface,
                CallKind::SessionRelease,
                invalid.as_bytes(),
            ))
            .await;
            assert_eq!(status, 422);
            let foreign = json!({"sessionId": new_id()}).to_string();
            let (status, result) = json_reply(call(
                &host,
                &surface,
                CallKind::SessionRelease,
                foreign.as_bytes(),
            ))
            .await;
            assert_eq!(status, 409, "{result}");
            assert_eq!(result["error"]["code"], "sessionMissing");
            host.state
                .core
                .lock()
                .unwrap()
                .persist_draft_fixture(id, base, draft)
                .unwrap();
        } else {
            assert_eq!(document["recoveredDraft"], draft);
        }

        // Non-controlled native ports do not expose a compiler. Cache the
        // exact draft through the same publication path as a real worker.
        let projection = RenderCache {
            source: draft.into(),
            serial: 1,
            output: json!({"ok":true}),
        };
        writing_api::observe_snapshot(&host.state, id, draft, 1, None).unwrap();
        record_session_render(&host.state, id, projection.clone()).unwrap();
        assert!(host.state.renders.lock().unwrap().contains_key(id));

        let request = json!({"sessionId": id}).to_string();
        let (status, result) = json_reply(call(
            &host,
            &surface,
            CallKind::SessionRelease,
            request.as_bytes(),
        ))
        .await;
        assert_eq!(status, 200, "{result}");
        assert_eq!(result, json!({"released": true, "sessionId": id}));
        let (status, repeated) = json_reply(call(
            &host,
            &surface,
            CallKind::SessionRelease,
            request.as_bytes(),
        ))
        .await;
        assert_eq!(status, 409, "{repeated}");
        assert_eq!(repeated["error"]["code"], "sessionMissing");

        assert!(host.state.locations.lock().unwrap().is_empty());
        assert!(host.state.renders.lock().unwrap().is_empty());
        assert!(host.state.editor_versions.lock().unwrap().is_empty());
        assert!(writing_api::observe_snapshot(&host.state, id, draft, 2, None).is_err());
        assert!(record_session_render(&host.state, id, projection).is_err());
        assert!(host.state.editor_versions.lock().unwrap().is_empty());
        assert!(host.state.renders.lock().unwrap().is_empty());
        assert_eq!(std::fs::read_to_string(&path).unwrap(), saved);
        previous = Some(id.to_owned());
    }

    host.stop_admission_and_drain().await.unwrap();
}

#[cfg(windows)]
#[tokio::test]
async fn controlled_author_close_owns_real_ack_and_rejects_late_stale_or_foreign_proofs() {
    use crate::CoreTestFixture;
    use sha2::{Digest, Sha256};
    use std::{
        future::{Future, poll_fn},
        task::Poll,
    };
    use weftext_core::{Core, DocumentDraftEvidence, DocumentDraftFlush, DraftInputRequest};

    let directory = tempfile::tempdir().unwrap();
    let data = directory.path().join("private");
    let root = directory.path().join("library");
    let (path, original_source) = {
        let mut seed = Core::new(&data).unwrap();
        seed.create_library(&root).unwrap();
        let note = seed.create_note_fixture(&root, &root, "Note").unwrap();
        (PathBuf::from(note.path), note.source)
    };
    let initial = InitialDocument {
        path: path.clone(),
        root: Some(root.clone()),
    };
    let host = NativeLocalHost::open(data.clone(), Some(initial))
        .await
        .unwrap();
    assert_eq!(
        host.issue_author_surface().err(),
        Some(DispatchError::OperationUnavailable)
    );
    // Exercise the shared state machine with the real Core for this test. A
    // production Windows owner cannot select the Linux-controlled mode.
    let surface = host.issue_surface_mode(true).unwrap();
    assert_eq!(
        host.issue_surface().err(),
        Some(DispatchError::OperationUnavailable)
    );
    assert_eq!(
        host.retire_delivery(&surface).err(),
        Some(DispatchError::OperationUnavailable)
    );
    assert!(host.stop_admission_and_drain().await.is_err());
    let read_preferences = || {
        envelope(
            surface.binding(),
            CallKind::ClientPreferencesRead,
            &STANDARD.encode(b"{}"),
        )
        .to_string()
    };
    assert_eq!(
        host.dispatch(&surface, read_preferences().as_bytes()).err(),
        Some(DispatchError::OperationUnavailable)
    );
    let (status, bootstrap) = json_reply(call(&host, &surface, CallKind::Capabilities, b"")).await;
    assert_eq!(status, 200, "{bootstrap}");
    let session = bootstrap["initialDocument"]["sessionId"].as_str().unwrap();
    let base = bootstrap["initialDocument"]["baseId"].as_str().unwrap();
    let (status, preferences) = json_reply(
        host.dispatch(&surface, read_preferences().as_bytes())
            .unwrap(),
    )
    .await;
    assert_eq!(status, 200);
    assert_eq!(
        preferences,
        json!({"revision":0,"preferences":{"uiLocale":"zh-CN"}})
    );
    let language = br#"{"expectedRevision":0,"preferences":{"uiLocale":"en-US"}}"#;
    let (status, saved_locale) = json_reply(call(
        &host,
        &surface,
        CallKind::ClientPreferencesUpdate,
        language,
    ))
    .await;
    assert_eq!(status, 200, "{saved_locale}");
    assert_eq!(
        saved_locale,
        json!({"revision":1,"preferences":{"uiLocale":"en-US"}})
    );
    let (status, stale_locale) = json_reply(call(
        &host,
        &surface,
        CallKind::ClientPreferencesUpdate,
        language,
    ))
    .await;
    assert!(status >= 400);
    assert_eq!(stale_locale["error"]["code"], "clientPreferencesConflict");
    assert_eq!(std::fs::read(&path).unwrap(), original_source.as_bytes());
    let other = host
        .state
        .core
        .lock()
        .unwrap()
        .open(&path, Some(root.clone()))
        .unwrap();
    let first_source = format!("{original_source}\nfirst actual input 甲\n");
    let latest_source = format!("{original_source}\nlatest actual input 乙\n");
    let first_input = new_id();
    let latest_input = new_id();
    let request = |source: &str, input: &str| DocumentDraftFlush {
        session_id: session.into(),
        base_id: base.into(),
        source_digest: format!("{:x}", Sha256::digest(source.as_bytes())),
        input_id: Some(input.into()),
    };
    let first_request = || request(&first_source, &first_input);
    let latest_request = || request(&latest_source, &latest_input);
    assert!(
        host.prepare_author_close(&surface, first_request())
            .await
            .is_err()
    );
    let view_input = bootstrap["initialDocument"]["viewInputId"]
        .as_str()
        .unwrap();
    let saved_view = || request(&original_source, view_input);
    let core_view = {
        let mut core = host.state.core.lock().unwrap();
        assert_eq!(
            core.flush_document_draft(saved_view()).unwrap_err().code,
            "draftChanged"
        );
        // Establish an actual saved-view cut in Core without a native surface
        // acknowledgement. That distinction is what the next assertion tests.
        core.persist_draft_ordered(DraftInputRequest {
            session_id: session.into(),
            base_id: Some(base.into()),
            source: original_source.clone(),
            input_revision: 1,
            input_id: view_input.into(),
            retained_base_source: None,
        })
        .unwrap();
        core.flush_document_draft(saved_view()).unwrap()
    };
    assert_eq!(core_view.evidence, DocumentDraftEvidence::SavedView);
    assert!(
        host.prepare_author_close(&surface, saved_view())
            .await
            .is_err()
    );
    let body = |target: &str, source: &str, input: &str, revision| {
        json!({"sessionId":target,"baseId":base,"source":source,"inputId":input,"inputRevision":revision}).to_string()
    };
    let foreign_draft = envelope(
        surface.binding(),
        CallKind::DraftPersist,
        &STANDARD.encode(body(&other.session_id, &first_source, &first_input, 2)),
    )
    .to_string();
    assert_eq!(
        host.dispatch(&surface, foreign_draft.as_bytes()).err(),
        Some(DispatchError::OperationUnavailable)
    );
    let first = body(session, &first_source, &first_input, 2);
    let (status, ack) = json_reply(call(
        &host,
        &surface,
        CallKind::DraftPersist,
        first.as_bytes(),
    ))
    .await;
    assert_eq!(status, 200, "{ack}");
    assert_eq!(
        ack,
        json!({"ok":true,"inputRevision":2,"evidence":"authorDraft"})
    );
    let first_proof = host
        .prepare_author_close(&surface, first_request())
        .await
        .unwrap();
    let unrelated_surface = NativeSurface {
        binding: Arc::new(binding()),
        owner: Weak::new(),
    };
    assert!(
        host.retire_author_surface(&unrelated_surface, first_proof.clone())
            .await
            .is_err()
    );

    let latest = body(session, &latest_source, &latest_input, 3);
    let next = call(&host, &surface, CallKind::DraftPersist, latest.as_bytes());
    let nested = host.jobs.enter();
    let mut cancelled = Box::pin(host.retire_author_surface(&surface, first_proof.clone()));
    assert!(
        poll_fn(|cx| Poll::Ready(cancelled.as_mut().poll(cx)))
            .await
            .is_pending()
    );
    let late = envelope(
        surface.binding(),
        CallKind::DraftPersist,
        &STANDARD.encode(latest),
    )
    .to_string();
    assert_eq!(
        host.dispatch(&surface, late.as_bytes()).err(),
        Some(DispatchError::AuthorFrozen)
    );
    let overlapping = host
        .retire_author_surface(&surface, first_proof.clone())
        .await
        .unwrap_err();
    assert_eq!(
        overlapping
            .get_ref()
            .and_then(|err| err.downcast_ref::<DispatchError>()),
        Some(&DispatchError::AuthorFrozen)
    );
    drop(cancelled);
    assert!(host.surface_contract(&surface).is_ok());
    drop(nested);
    assert!(
        host.retire_author_surface(&surface, first_proof.clone())
            .await
            .is_err()
    );
    let (status, ack) = json_reply(next).await;
    assert_eq!(status, 200, "{ack}");
    assert_eq!(
        ack,
        json!({"ok":true,"inputRevision":3,"evidence":"authorDraft"})
    );
    // The Core may acknowledge an exact retry without adopting it as the
    // current input. This older reply must never replace the newest proof.
    let (status, duplicate) = json_reply(call(
        &host,
        &surface,
        CallKind::DraftPersist,
        first.as_bytes(),
    ))
    .await;
    assert_eq!(status, 200, "{duplicate}");
    assert!(
        host.retire_author_surface(&surface, first_proof)
            .await
            .is_err()
    );
    assert!(host.surface_contract(&surface).is_ok());

    let stale = host
        .prepare_author_close(&surface, latest_request())
        .await
        .unwrap();
    assert_eq!(stale.receipt().evidence, DocumentDraftEvidence::AuthorDraft);
    let generation = body(session, &latest_source, &latest_input, 4);
    let (status, ack) = json_reply(call(
        &host,
        &surface,
        CallKind::DraftPersist,
        generation.as_bytes(),
    ))
    .await;
    assert_eq!(status, 200, "{ack}");
    assert_eq!(ack["inputRevision"], 4);
    assert!(host.retire_author_surface(&surface, stale).await.is_err());
    let proof = host
        .prepare_author_close(&surface, latest_request())
        .await
        .unwrap();
    host.retire_author_surface(&surface, proof.clone())
        .await
        .unwrap();
    assert_eq!(
        host.dispatch(&surface, late.as_bytes()).err(),
        Some(DispatchError::SurfaceUnavailable)
    );
    assert!(host.retire_author_surface(&surface, proof).await.is_err());
    assert_eq!(
        host.dispatch(&surface, read_preferences().as_bytes()).err(),
        Some(DispatchError::SurfaceUnavailable)
    );
    assert!(!host.state.locations.lock().unwrap().contains_key(session));
    assert_eq!(
        host.state
            .core
            .lock()
            .unwrap()
            .flush_document_draft(latest_request())
            .unwrap_err()
            .code,
        "sessionMissing"
    );
    host.stop_admission_and_drain().await.unwrap();
    drop(host);
    let mut core = Core::new(data).unwrap();
    assert_eq!(
        serde_json::to_value(core.client_preferences().unwrap()).unwrap(),
        saved_locale
    );
    let recovered = core.open(&path, Some(root)).unwrap();
    assert_eq!(
        recovered.recovered_draft.as_deref(),
        Some(latest_source.as_str())
    );
    assert_eq!(std::fs::read(&path).unwrap(), original_source.as_bytes());
}

#[cfg(windows)]
#[tokio::test]
async fn managed_author_resolves_only_its_original_save_and_delivers_the_same_writer() {
    use crate::CoreTestFixture;
    use weftext_core::{Core, DocumentDraftFlush};

    let temp = tempfile::tempdir().unwrap();
    let data = temp.path().join("state");
    let root = temp.path().join("library");
    let note = {
        let mut core = Core::new(&data).unwrap();
        core.create_library(&root).unwrap();
        core.create_note_fixture(&root, &root, "Managed author")
            .unwrap()
    };
    let path = PathBuf::from(&note.path);
    let mut host = NativeLocalHost::open(
        data,
        Some(InitialDocument {
            path: path.clone(),
            root: Some(root),
        }),
    )
    .await
    .unwrap();
    host.managed_save_ready = true;
    let surface = host.issue_surface_mode(true).unwrap();
    let send = |kind, body: Value| call(&host, &surface, kind, body.to_string().as_bytes());
    let (status, opened) = json_reply(call(&host, &surface, CallKind::Capabilities, b"")).await;
    assert_eq!(status, 200, "{opened}");
    let opened = &opened["initialDocument"];
    let session = opened["sessionId"].as_str().unwrap();
    let base = opened["baseId"].as_str().unwrap();
    let input = new_id();
    let source = format!("{}\n保存回执测试。\n", note.source);
    let draft = |base_id, revision| {
        json!({
            "sessionId": session, "baseId": base_id, "source": source,
            "inputId": input, "inputRevision": revision
        })
    };
    assert_eq!(
        json_reply(send(CallKind::DraftPersist, draft(base, 1)))
            .await
            .0,
        200
    );

    let status_request = |operation: &str| json!({"sessionId":session,"operationId":operation});
    let unrelated = new_id();
    assert_eq!(
        json_reply(send(CallKind::OperationStatus, status_request(&unrelated)))
            .await
            .0,
        403
    );

    let stale = new_id();
    let frozen = |operation: &str, base_id: &str| {
        json!({
            "sessionId":session,"baseId":base_id,"source":source,
            "operationId":operation,"inputRevision":1
        })
    };
    let original_wire = frozen(&stale, &new_id()).to_string();
    let (status, refusal) = json_reply(call(
        &host,
        &surface,
        CallKind::Save,
        original_wire.as_bytes(),
    ))
    .await;
    assert_eq!(status, 409, "{refusal}");
    assert_eq!(refusal["error"]["code"], "staleBase");
    let followup = new_id();
    assert_ne!(
        json_reply(send(CallKind::Save, frozen(&followup, base)))
            .await
            .0,
        200
    );
    assert_eq!(std::fs::read(&path).unwrap(), note.source.as_bytes());
    let (status, fact) = json_reply(send(CallKind::OperationStatus, status_request(&stale))).await;
    assert_eq!(status, 200, "{fact}");
    assert_eq!(fact["status"], "unknown");

    let close_cut = |base_id: &str| DocumentDraftFlush {
        session_id: session.into(),
        base_id: base_id.into(),
        source_digest: author::wire_digest(source.as_bytes()),
        input_id: Some(input.clone()),
    };
    let blocked_close = host
        .prepare_author_close(&surface, close_cut(base))
        .await
        .unwrap();
    assert!(
        host.retire_author_surface(&surface, blocked_close)
            .await
            .is_err()
    );

    let settle = |operation: &str, digest: String| {
        json!({
            "operationId": operation, "requestKind":"save", "wireDigest": digest,
        })
    };
    for (id, digest) in [
        (&stale, "0".repeat(64)),
        (&unrelated, author::wire_digest(original_wire.as_bytes())),
    ] {
        assert_eq!(
            json_reply(send(CallKind::OperationSettle, settle(id, digest)))
                .await
                .0,
            403
        );
    }
    let (status, fact) = json_reply(send(
        CallKind::OperationSettle,
        settle(&stale, author::wire_digest(original_wire.as_bytes())),
    ))
    .await;
    assert_eq!(status, 200, "{fact}");
    assert_eq!(fact["status"], "resolved");

    let (status, saved) = json_reply(send(CallKind::Save, frozen(&followup, base))).await;
    assert_eq!(status, 200, "{saved}");
    assert_eq!(saved["status"], "saved");
    assert_eq!(saved["document"]["sessionId"], session);
    assert_eq!(std::fs::read(&path).unwrap(), source.as_bytes());
    let (status, confirmed) =
        json_reply(send(CallKind::OperationStatus, status_request(&followup))).await;
    assert_eq!(status, 200, "{confirmed}");
    assert_eq!(confirmed["status"], "committed");
    assert_eq!(confirmed["document"]["sessionId"], session);
    assert_eq!(confirmed["committedSource"], source);
    assert_eq!(
        json_reply(send(CallKind::OperationStatus, status_request(&stale)))
            .await
            .0,
        403
    );
    assert_eq!(
        json_reply(send(
            CallKind::DraftPersist,
            draft(saved["baseId"].as_str().unwrap(), 2)
        ))
        .await
        .0,
        200
    );
    let proof = host
        .prepare_author_close(&surface, close_cut(saved["baseId"].as_str().unwrap()))
        .await
        .unwrap();
    host.retire_author_surface(&surface, proof).await.unwrap();
    host.stop_admission_and_drain().await.unwrap();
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
        serde_json::to_value(host.surface_contract(&surface).unwrap()).unwrap(),
        json!({
            "schemaVersion": 1,
            "binding": {
                "ownerId": surface.binding.owner_id,
                "ownerGeneration": surface.binding.owner_generation,
                "surfaceId": surface.binding.surface_id,
                "surfaceEpoch": surface.binding.surface_epoch,
            },
            "calls": [
                {"kind":"capabilities", "method":"get", "path":"/api/bootstrap"},
                {"kind":"libraryInspect", "method":"post", "path":"/api/library/open"},
                {"kind":"libraryCreate", "method":"post", "path":"/api/library/create"},
                {"kind":"noteCreate", "method":"post", "path":"/api/note/create"},
                {"kind":"open", "method":"post", "path":"/api/open"},
                {"kind":"sessionRelease", "method":"post", "path":"/api/session/release"},
                {"kind":"save", "method":"post", "path":"/api/save"},
                {"kind":"operationStatus", "method":"post", "path":"/api/operations/status"},
            ]
        })
    );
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
        host.surface_contract(&surface).err(),
        Some(DispatchError::SurfaceUnavailable)
    );
    assert_eq!(
        host.dispatch(&surface, b"invalid outer data").err(),
        Some(DispatchError::SurfaceUnavailable)
    );
    drop(accepted);
    host.stop_admission_and_drain().await.unwrap();
    assert_eq!(std::fs::read(&path).unwrap(), source.as_bytes());
    assert!(weftext_core::Core::new(&data).is_err());
    assert_eq!(host.issue_surface().err(), Some(DispatchError::HostClosing));
    assert_eq!(
        host.surface_contract(&other).err(),
        Some(DispatchError::HostClosing)
    );
    drop(host);

    let host = NativeLocalHost::open(data, None).await.unwrap();
    let current = host.issue_surface().unwrap();
    assert_eq!(
        host.surface_contract(&other).err(),
        Some(DispatchError::SurfaceUnavailable)
    );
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

#[cfg(all(target_os = "macos", feature = "apple-private-author-probe"))]
mod apple_private_author;
