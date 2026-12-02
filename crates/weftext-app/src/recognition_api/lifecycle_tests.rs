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
