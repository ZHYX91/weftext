use crate::CoreTestFixture;

#[tokio::test]
async fn local_reply_read_failure_still_finishes_its_one_accepted_execution() {
    let temporary = tempfile::tempdir().unwrap();
    let root = temporary.path().join("library");
    let mut core = Core::new(temporary.path().join("state")).unwrap();
    core.create_library(&root).unwrap();
    let document = value(core.create_note_fixture(&root, &root, "Original").unwrap()).unwrap();
    let state = AppState {
        core: Arc::new(Mutex::new(core)),
        draft_lane: Default::default(),
        token: Arc::from("test-token"),
        port: 0,
        locations: Default::default(),
        renders: Default::default(),
        editor_versions: Default::default(),
        exports: Default::default(),
        render_gate: Arc::new(tokio::sync::Semaphore::new(1)),
        native_status: Default::default(),
        sync_remote: Default::default(),
        initial: None,
    };
    remember(&state, &document).await.unwrap();
    state.exports.lock().unwrap().recognition = Store::new(temporary.path().join("recognition"));
    let request: Start = serde_json::from_value(json!({
        "jobId": uuid::Uuid::new_v4().to_string(),
        "target":{"sessionId":document["sessionId"],"parent":root,"name":"Retained"},
        "format":"pdf", "bytesBase64":"JVBERi1URVNU", "options":{"purpose":"resource"}
    }))
    .unwrap();
    let context = local_context(&state, &request.target).unwrap();
    let job_id = request.job_id.clone();
    let directory = state
        .exports
        .lock()
        .unwrap()
        .recognition
        .directory(&context.scope, &request.job_id)
        .unwrap();
    std::fs::create_dir_all(&directory).unwrap();
    let retained = b"TEST invalid retained result, not JSON";
    std::fs::write(directory.join("result.json"), retained).unwrap();
    let failed = local_start(State(state.clone()), RequestJson(request))
        .await
        .unwrap_err();
    assert_eq!(failed.code, "recognitionChanged");
    tokio::time::timeout(Duration::from_secs(5), crate::work::registry().drain())
        .await
        .unwrap()
        .unwrap();
    let store = state.exports.lock().unwrap();
    assert_eq!(store.recognition.active_execution_count(), 0);
    assert_eq!(store.recognition.execution_starts.load(Ordering::SeqCst), 1);
    assert!(directory.join("claim.json").is_file());
    let claim = store.recognition.claim(&context.scope, &job_id).unwrap();
    assert_eq!(claim.input_sha256, hash(b"%PDF-TEST"));
    assert_eq!(
        store.recognition.reply(&claim).unwrap_err().code,
        "recognitionChanged"
    );
    assert_eq!(
        std::fs::read(directory.join("result.json")).unwrap(),
        retained
    );
}

#[tokio::test]
async fn original_recognition_result_reopens_as_a_writable_local_author() {
    use crate::local_service::{LocalService, LocalServiceOptions};

    async fn post(
        client: &reqwest::Client,
        base: &str,
        token: &str,
        route: &str,
        body: Value,
    ) -> (u16, Value) {
        let response = client
            .post(format!("{base}{route}"))
            .header("x-weftext-token", token)
            .json(&body)
            .send()
            .await
            .unwrap();
        (response.status().as_u16(), response.json().await.unwrap())
    }

    let directory = tempfile::tempdir().unwrap();
    let root = directory.path().join("library");
    let foreign_root = directory.path().join("other-library");
    let service = LocalService::bind(LocalServiceOptions::new(directory.path().join("state")))
        .await
        .unwrap();
    let state = service.authority();
    let url = url::Url::parse(service.browser_url()).unwrap();
    let base = format!("http://127.0.0.1:{}", url.port().unwrap());
    let token = url.fragment().unwrap().strip_prefix("token=").unwrap();
    let (stop, stopped) = tokio::sync::oneshot::channel();
    let host = tokio::spawn(service.serve_until(async {
        let _ = stopped.await;
    }));
    let client = reqwest::Client::new();
    let request = |route: &'static str, body| post(&client, &base, token, route, body);

    let (origin, foreign) = core_call(&state, {
        let root = root.clone();
        let foreign_root = foreign_root.clone();
        move |core| {
            core.create_library(&root)?;
            core.create_library(&foreign_root)?;
            Ok((
                core.create_note_fixture(&root, &root, "Original target")?,
                core.create_note_fixture(&foreign_root, &foreign_root, "Foreign target")?,
            ))
        }
    })
    .await
    .unwrap();
    for opened in [&origin, &foreign] {
        remember(&state, &value(opened).unwrap()).await.unwrap();
    }

    let target: Target = serde_json::from_value(json!({
        "sessionId":origin.session_id, "parent":root, "name":"Recognized",
    }))
    .unwrap();
    let context = local_context(&state, &target).unwrap();
    let operation_id = uuid::Uuid::new_v4().to_string();
    let original = b"%PDF TEST producer bytes".to_vec();
    // Exercise the real recognition import transaction using a bounded
    // synthetic worker result. No external OCR runtime is needed.
    let evidence = json!({"inputSha256":hash(&original),
        "result":{"status":"complete","pages":[{"page":1,"regions":[{"id":"r1",
            "blocks":[{"id":"b1","text":"recognized exact text"}],"tables":[]}]}]},
        "scheme":{"applicability":"supported","fields":{}},
    });
    let review: RecognitionReview = serde_json::from_value(json!({
        "purpose":"note", "title":"Recognized",
        "blocks":[{"id":"b1", "text":"recognized exact text"}],
        "fields":[], "acceptPartial":false,
    }))
    .unwrap();
    let prepared = core_call(&state, {
        let operation_id = operation_id.clone();
        let original = original.clone();
        move |core| {
            let request = OperationRequest {
                operation_id: operation_id.clone(),
                root: context.root.to_string_lossy().into_owned(),
                intent: OperationIntent::ImportRecognized {
                    parent: context.parent.to_string_lossy().into_owned(),
                    name: context.name,
                    format: "pdf".into(),
                    bytes: original,
                    evidence,
                    review,
                    allow_losses: true,
                },
            };
            let preview = json!({"_recognition":{
                "epoch":context.epoch, "binding":context.binding, "expires":now()+TTL,
                "implementationDigest":implementation_digest(),
            }});
            core.with_actor_for_root(&context.scope, &context.root, |actor| {
                actor.actor_feature_prepare(
                    &context.resource,
                    &operation_id,
                    &"a".repeat(64),
                    request,
                    preview,
                    &[],
                )
            })
        }
    })
    .await
    .unwrap();
    let (status, committed) = request(
        "/api/recognition/commit",
        json!({"target":target,"operationId":operation_id,"planId":prepared.plan_id,"acceptLosses":true}),
    )
    .await;
    assert_eq!(status, 200, "{committed}");
    assert_eq!(committed["status"], "committed");
    assert_eq!(committed["nodeRefs"].as_array().unwrap().len(), 1);
    let node = &committed["nodeRefs"][0];
    let claim = json!({"target":target,"operationId":operation_id,"node":node});

    let (denied, _) = post(
        &client,
        &base,
        "wrong",
        "/api/recognition/open",
        claim.clone(),
    )
    .await;
    assert_eq!(denied, 403);
    let mut wrong_member = claim.clone();
    wrong_member["node"]["nodeId"] = json!(origin.node_id);
    let (denied, wrong) = request("/api/recognition/open", wrong_member).await;
    assert_eq!(denied, 409, "{wrong}");
    assert_eq!(wrong["error"]["code"], "operationConflict");
    assert!(!wrong.to_string().contains("recognized exact text"));
    let mut wrong_actor = claim.clone();
    wrong_actor["target"]["sessionId"] = json!(foreign.session_id);
    wrong_actor["target"]["parent"] = json!(foreign_root);
    let (denied, wrong) = request("/api/recognition/open", wrong_actor).await;
    assert_eq!(denied, 409, "{wrong}");
    assert_eq!(wrong["error"]["code"], "operationConflict");
    let mut no_receipt = claim.clone();
    no_receipt["operationId"] = json!(uuid::Uuid::new_v4());
    let (denied, wrong) = request("/api/recognition/open", no_receipt).await;
    assert_eq!(denied, 409, "{wrong}");
    assert_eq!(wrong["error"]["code"], "operationConflict");

    let (status, opened) = request("/api/recognition/open", claim.clone()).await;
    assert_eq!(status, 200, "{opened}");
    assert_eq!(opened["kind"], "managed");
    assert_eq!(opened["nodeId"], node["nodeId"]);
    let id = opened["sessionId"].as_str().unwrap();
    let path = PathBuf::from(opened["path"].as_str().unwrap());
    let before = state
        .core
        .lock()
        .unwrap()
        .list_history(id)
        .unwrap()
        .versions
        .len();
    let source = format!(
        "{}\r\n后续本地作者输入。\r\n",
        opened["source"].as_str().unwrap()
    );
    let (status, ack) = request(
        "/api/draft",
        json!({"sessionId":id,"source":source,"inputRevision":1,"inputId":uuid::Uuid::new_v4(),"baseId":opened["baseId"]}),
    )
    .await;
    assert_eq!(status, 200, "{ack}");
    assert_eq!(
        ack,
        json!({"ok":true,"inputRevision":1,"evidence":"authorDraft"})
    );
    let save_id = uuid::Uuid::new_v4().to_string();
    let (status, saved) = request(
        "/api/save",
        json!({"sessionId":id,"baseId":opened["baseId"],"source":source,"operationId":save_id,"inputRevision":1}),
    )
    .await;
    assert_eq!(status, 200, "{saved}");
    assert_eq!(saved["operationId"], save_id);
    assert_eq!(saved["document"]["sessionId"], id);
    assert_eq!(std::fs::read(&path).unwrap(), source.as_bytes());
    assert_eq!(
        std::fs::read(path.with_file_name("original.pdf")).unwrap(),
        original
    );

    // Retire the current locator. A newly opened local Session in the same
    // qualified library may still recover the originally committed result.
    let revoke = json!({"sessionId":origin.session_id});
    assert_eq!(request("/api/session/release", revoke).await.0, 200);
    let (denied, after_close) = request("/api/recognition/open", claim.clone()).await;
    assert_eq!(denied, 400, "{after_close}");
    let (status, fresh) = request("/api/open", json!({"path":origin.path,"root":root})).await;
    assert_eq!(status, 200, "{fresh}");
    let mut reopen = claim;
    reopen["target"]["sessionId"] = fresh["sessionId"].clone();
    let (status, reopened) = request("/api/recognition/open", reopen.clone()).await;
    assert_eq!(status, 200, "{reopened}");
    assert_ne!(reopened["sessionId"], id);
    assert_eq!(reopened["source"], source);
    assert_eq!(reopened["nodeId"], node["nodeId"]);
    {
        let core = state.core.lock().unwrap();
        assert_eq!(
            core.list_history(reopened["sessionId"].as_str().unwrap())
                .unwrap()
                .versions
                .len(),
            before + 1
        );
        assert_eq!(
            core.inventory(&root)
                .unwrap()
                .entries
                .into_iter()
                .filter(|entry| entry.node_id.as_deref() == node["nodeId"].as_str())
                .count(),
            1
        );
    }

    let permissions = std::fs::metadata(&path).unwrap().permissions();
    let mut read_only = permissions.clone();
    read_only.set_readonly(true);
    std::fs::set_permissions(&path, read_only).unwrap();
    let (denied, wrong) = request("/api/recognition/open", reopen.clone()).await;
    std::fs::set_permissions(&path, permissions).unwrap();
    assert_eq!(denied, 409, "{wrong}");
    assert!(wrong.get("source").is_none());

    // An identical path and bytes never transfer the committed physical birth.
    let retained = path.with_extension("original.typ");
    std::fs::rename(&path, &retained).unwrap();
    std::fs::write(&path, &source).unwrap();
    let (denied, wrong) = request("/api/recognition/open", reopen).await;
    assert_eq!(denied, 409, "{wrong}");
    assert!(wrong.get("source").is_none());
    assert_eq!(std::fs::read(retained).unwrap(), source.as_bytes());

    drop(state);
    stop.send(()).unwrap();
    host.await.unwrap().unwrap();
}
