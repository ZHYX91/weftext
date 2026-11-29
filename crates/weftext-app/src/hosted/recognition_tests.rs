fn fixture() -> (tempfile::TempDir, HostedState, Auth, api::Start) {
    let (temporary, state, auth, _, _, _) = history_api::test_fixture();
    {
        let mut inner = state.inner.lock().unwrap();
        let root = inner.config.root.clone();
        let admission = inner
            .core
            .prepare_directory_admission(&root, &root, &uuid::Uuid::new_v4().to_string())
            .unwrap();
        inner
            .core
            .execute_operation(&admission.preview.operation_id, &admission.preview.plan_id)
            .unwrap();
        inner.config.directories.insert(
            "root".into(),
            query_scopes::Directory {
                path: String::new(),
                title: "owned fixture parent".into(),
                reference: admission.target_ref,
                lifecycle: "live".into(),
            },
        );
        inner.config.content_import_slots.insert(
            "Native".into(),
            content_import::Slot {
                parent: "root".into(),
                name: "Native".into(),
                title: "owned fixture upload".into(),
                inputs: vec![],
            },
        );
        inner
            .policy
            .users
            .get_mut("alice")
            .unwrap()
            .content_imports
            .insert(
                "Native".into(),
                content_import::Rights {
                    recognition: Rights {
                        run: true,
                        read: true,
                        ..Default::default()
                    },
                    ..Default::default()
                },
            );
        inner.office.recognition = api::Store::new(temporary.path().join("recognition"));
    }
    let request: api::Start = serde_json::from_value(json!({
        "jobId": uuid::Uuid::new_v4().to_string(), "target": {"slot":"Native"},
        "format":"pdf", "bytesBase64":"JVBERi1URVNU", "options":{"purpose":"resource"}
    }))
    .unwrap();
    (temporary, state, auth, request)
}

#[tokio::test]
async fn dropped_start_waiter_keeps_one_owned_execution_and_finishes_original_job() {
    use std::{
        future::Future,
        task::{Context, Waker},
    };
    let (_temporary, state, auth, request) = fixture();
    let id = request.job_id.clone();
    let (original_scope, directory, accepted_epoch) = {
        let mut held = state.inner.lock().unwrap();
        let actor = held.actor(&auth).unwrap();
        let original_scope = scope(&held, &actor);
        let directory = held
            .office
            .recognition
            .directory(&original_scope, &id)
            .unwrap();
        let mut waiting = Box::pin(start(
            State(state.clone()),
            Extension(auth.clone()),
            RequestJson(request.clone()),
        ));
        assert!(
            waiting
                .as_mut()
                .poll(&mut Context::from_waker(Waker::noop()))
                .is_pending()
        );
        // The exact blocking closure is submitted but cannot pass admission yet.
        drop(waiting);
        held.policy.users.get_mut("alice").unwrap().epoch += 1;
        let accepted_epoch = held.actor_generation("alice");
        (original_scope, directory, accepted_epoch)
    };
    tokio::time::timeout(Duration::from_secs(5), crate::work::registry().drain())
        .await
        .unwrap()
        .unwrap();
    let claim_bytes = std::fs::read(directory.join("claim.json")).unwrap();
    let result_bytes = std::fs::read(directory.join("result.json")).unwrap();
    {
        let inner = state.inner.lock().unwrap();
        let claim = inner
            .office
            .recognition
            .claim(&original_scope, &id)
            .unwrap();
        assert_eq!(claim.context.epoch, accepted_epoch);
        assert_eq!(
            inner.office.recognition.reply(&claim).unwrap()["status"],
            "complete"
        );
        assert_eq!(inner.office.recognition.active_execution_count(), 0);
        assert_eq!(
            inner
                .office
                .recognition
                .execution_starts
                .load(std::sync::atomic::Ordering::SeqCst),
            1
        );
    }
    let Json(replayed) = start(State(state.clone()), Extension(auth), RequestJson(request))
        .await
        .unwrap();
    assert_eq!(replayed["jobId"], id);
    assert_eq!(replayed["status"], "complete");
    tokio::time::timeout(Duration::from_secs(5), crate::work::registry().drain())
        .await
        .unwrap()
        .unwrap();
    let inner = state.inner.lock().unwrap();
    assert_eq!(
        inner
            .office
            .recognition
            .execution_starts
            .load(std::sync::atomic::Ordering::SeqCst),
        1
    );
    assert_eq!(
        std::fs::read(directory.join("claim.json")).unwrap(),
        claim_bytes
    );
    assert_eq!(
        std::fs::read(directory.join("result.json")).unwrap(),
        result_bytes
    );
}

#[tokio::test]
async fn queued_start_rechecks_revocation_and_closing_before_admission() {
    use std::{
        future::Future,
        task::{Context, Waker},
    };
    for close_owner in [false, true] {
        let (_temporary, state, auth, request) = fixture();
        let directory = {
            let mut held = state.inner.lock().unwrap();
            let directory = held
                .office
                .recognition
                .directory(&scope(&held, "alice"), &request.job_id)
                .unwrap();
            let mut waiting = Box::pin(start(
                State(state.clone()),
                Extension(auth),
                RequestJson(request),
            ));
            assert!(
                waiting
                    .as_mut()
                    .poll(&mut Context::from_waker(Waker::noop()))
                    .is_pending()
            );
            drop(waiting);
            if close_owner {
                held.office.recognition.close();
            } else {
                held.policy.users.get_mut("alice").unwrap().enabled = false;
            }
            directory
        };
        tokio::time::timeout(Duration::from_secs(5), crate::work::registry().drain())
            .await
            .unwrap()
            .unwrap();
        let inner = state.inner.lock().unwrap();
        assert!(!directory.exists());
        assert_eq!(inner.office.recognition.active_execution_count(), 0);
        assert_eq!(
            inner
                .office
                .recognition
                .execution_starts
                .load(std::sync::atomic::Ordering::SeqCst),
            0
        );
    }
}
