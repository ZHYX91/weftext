use super::*;

#[tokio::test]
#[ignore = "requires the existing macOS APFS probe's fresh synthetic fixture directory"]
async fn apple_private_author_replies_close_and_reopen_under_the_original_lease() {
    use std::ffi::OsStr;
    use std::fs::{DirBuilder, File, OpenOptions};
    use std::io::Write;
    use std::os::unix::fs::{DirBuilderExt, OpenOptionsExt};
    use weftext_core::{DarwinApfsReadDirectory, DocumentDraftEvidence, DocumentDraftFlush};

    let output = PathBuf::from(
        std::env::var_os("WEFTEXT_APFS_PRIVATE_PROFILE_RUN").expect("explicit APFS probe run"),
    );
    assert!(output.is_absolute());
    let operation_id = new_id();
    let support_path = output
        .join("fixtures")
        .join(format!("native-author-{operation_id}"));
    let profile_name = OsStr::new("private");
    let profile = support_path.join(profile_name);
    for path in [&support_path, &profile] {
        DirBuilder::new().mode(0o700).create(path).unwrap();
    }
    for name in [
        "journal",
        "drafts",
        "draft-history",
        "device-state",
        "capture-drafts",
        "capture-staging",
        "capture-staging/local",
    ] {
        DirBuilder::new()
            .mode(0o700)
            .create(profile.join(name))
            .unwrap();
    }
    DirBuilder::new()
        .mode(0o700)
        .create(profile.join("journal").join(&operation_id[..2]))
        .unwrap();
    let source_name = OsStr::new("Ordinary.typ");
    let path = profile.join(source_name);
    let before = "Original synthetic Typst, before the native author saves.\n";
    let after = "Committed Typst.\n";
    let unsaved = "Acknowledged Typst retained through native close.\n";
    for (leaf, bytes) in [
        (&path, before.as_bytes()),
        (&profile.join("instance.lock"), &[]),
    ] {
        let mut file = OpenOptions::new()
            .write(true)
            .create_new(true)
            .mode(0o600)
            .open(leaf)
            .unwrap();
        file.write_all(bytes).unwrap();
        file.sync_all().unwrap();
    }
    let support =
        DarwinApfsReadDirectory::from_authorized_descriptor(File::open(&support_path).unwrap())
            .unwrap();
    let lease = || support.lease_existing_profile(profile_name, 5000);
    let original = lease().unwrap();
    let identities = original
        .qualify_existing_file_for_write(source_name)
        .unwrap()
        .recheck()
        .unwrap();
    let host = NativeLocalHost::open_apple_private_author_probe(
        original,
        operation_id.clone(),
        source_name.to_owned(),
        identities,
    )
    .await
    .unwrap();

    assert_eq!(lease().err().unwrap().kind(), io::ErrorKind::WouldBlock);
    assert_eq!(
        host.issue_surface().err(),
        Some(DispatchError::OperationUnavailable)
    );
    let surface = host.issue_author_surface().unwrap();
    let contract = host.surface_contract(&surface).unwrap();
    let offered = contract
        .calls
        .iter()
        .map(|entry| entry.kind)
        .collect::<Vec<_>>();
    assert_eq!(
        offered,
        [
            CallKind::Capabilities,
            CallKind::Save,
            CallKind::OperationStatus,
            CallKind::DraftPersist,
            CallKind::DraftResume
        ]
    );
    let denied = [
        CallKind::Open,
        CallKind::SaveAs,
        CallKind::LibraryInspect,
        CallKind::NoteCreate,
        CallKind::Render,
        CallKind::EmbeddedQueryDiscover,
        CallKind::QueryRun,
        CallKind::OperationSettle,
    ];
    for kind in denied {
        let wire = envelope(surface.binding(), kind, "*not base64*").to_string();
        assert_eq!(
            host.dispatch(&surface, wire.as_bytes()).err(),
            Some(DispatchError::OperationUnavailable),
            "{kind:?}"
        );
    }

    let send = |kind, body: Value| call(&host, &surface, kind, body.to_string().as_bytes());
    let (status, bootstrap) = json_reply(call(&host, &surface, CallKind::Capabilities, b"")).await;
    assert_eq!(status, 200, "{bootstrap}");
    assert_eq!(
        bootstrap["capabilities"],
        json!({
            "ordinaryFiles":false, "folderNodes":false, "sourceEditing":true,
            "boundedRichEditing":false, "nativeTypst":false, "serverSync":false,
            "officeExport":false, "localNoteTimeline":false, "embeddedQueryViews":false
        }),
    );
    let document = &bootstrap["initialDocument"];
    assert_eq!(document["kind"], "ordinary");
    assert!(document["workspaceId"].is_null() && document["nodeId"].is_null());
    assert_eq!(document["source"], before);
    let session = document["sessionId"].as_str().unwrap();
    let base = document["baseId"].as_str().unwrap();
    let draft = |base: &str, source: &str, input: &str, revision| {
        json!({
            "sessionId":session, "baseId":base, "source":source,
            "inputId":input, "inputRevision":revision
        })
    };
    let close = |base: &str, source: &str, input: &str| DocumentDraftFlush {
        session_id: session.into(),
        base_id: base.into(),
        source_digest: author::wire_digest(source.as_bytes()),
        input_id: Some(input.into()),
    };
    let view_input = document["viewInputId"].as_str().unwrap();
    let (status, ack) = json_reply(send(
        CallKind::DraftPersist,
        draft(base, before, view_input, 1),
    ))
    .await;
    assert_eq!(status, 200, "{ack}");
    assert_eq!(ack["evidence"], json!(DocumentDraftEvidence::SavedView));
    let stale_close = host
        .prepare_author_close(&surface, close(base, before, view_input))
        .await
        .unwrap();
    let input = new_id();
    let (status, ack) =
        json_reply(send(CallKind::DraftPersist, draft(base, after, &input, 2))).await;
    assert_eq!(status, 200, "{ack}");
    assert_eq!(ack["evidence"], json!(DocumentDraftEvidence::AuthorDraft));
    assert!(
        host.retire_author_surface(&surface, stale_close)
            .await
            .is_err()
    );
    assert!(host.stop_admission_and_drain().await.is_err());

    let frozen = |operation: &str| {
        json!({
            "sessionId":session, "baseId":base, "source":after,
            "operationId":operation, "inputRevision":2
        })
    };
    let status_request = |operation: &str| json!({"sessionId":session,"operationId":operation});
    let mut unbound = new_id();
    unbound.replace_range(..2, &operation_id[..2]);
    assert_ne!(unbound, operation_id);
    let (status, refused) = json_reply(send(CallKind::Save, frozen(&unbound))).await;
    assert_ne!(status, 200, "{refused}");
    assert_eq!(refused["error"]["code"], "nativeLocalOperationUnavailable");
    assert_eq!(std::fs::read(&path).unwrap(), before.as_bytes());
    let (status, saved) = json_reply(send(CallKind::Save, frozen(&operation_id))).await;
    assert_eq!(status, 200, "{saved}");
    assert_eq!(saved["status"], "saved");
    assert_eq!(saved["operationId"], operation_id);
    assert!(
        saved["documentError"].is_null() && saved["recoveryIssue"].is_null(),
        "{saved}"
    );
    assert_eq!(saved["document"]["sessionId"], session);
    assert_eq!(saved["committedSource"], after);
    let (status, confirmed) = json_reply(send(
        CallKind::OperationStatus,
        status_request(&operation_id),
    ))
    .await;
    assert_eq!(status, 200, "{confirmed}");
    assert_eq!(confirmed["status"], "committed");
    assert_eq!(confirmed["baseId"], saved["baseId"]);
    assert_eq!(confirmed["document"]["sessionId"], session);
    assert_eq!(confirmed["committedSource"], after);
    assert_eq!(
        json_reply(send(CallKind::OperationStatus, status_request(&unbound)))
            .await
            .0,
        403
    );

    let saved_base = saved["baseId"].as_str().unwrap();
    let final_input = new_id();
    let (status, ack) = json_reply(send(
        CallKind::DraftPersist,
        draft(saved_base, unsaved, &final_input, 3),
    ))
    .await;
    assert_eq!(status, 200, "{ack}");
    assert_eq!(ack["evidence"], json!(DocumentDraftEvidence::AuthorDraft));
    assert!(
        host.prepare_author_close(&surface, close(saved_base, unsaved, &input))
            .await
            .is_err()
    );
    let proof = host
        .prepare_author_close(&surface, close(saved_base, unsaved, &final_input))
        .await
        .unwrap();
    assert_eq!(proof.receipt().evidence, DocumentDraftEvidence::AuthorDraft);
    assert_eq!(
        proof.receipt().source_digest,
        author::wire_digest(unsaved.as_bytes())
    );
    host.retire_author_surface(&surface, proof).await.unwrap();
    host.stop_admission_and_drain().await.unwrap();
    let late = envelope(surface.binding(), CallKind::Capabilities, "").to_string();
    assert_eq!(
        host.dispatch(&surface, late.as_bytes()).err(),
        Some(DispatchError::SurfaceUnavailable)
    );
    assert_eq!(lease().err().unwrap().kind(), io::ErrorKind::WouldBlock);
    drop(host);

    let original = lease().unwrap();
    assert_eq!(
        original
            .qualify_existing_file_for_write(source_name)
            .unwrap()
            .recheck()
            .unwrap(),
        identities
    );
    let (mut reopened, _) = weftext_core::Core::open_apple_author_probe(
        original,
        &operation_id,
        source_name,
        identities,
    )
    .unwrap();
    let fact = reopened.local_operation_status(&operation_id).unwrap();
    assert_eq!(fact["status"], "committed");
    assert_eq!(fact["operationId"], operation_id);
    assert_eq!(fact["baseId"], saved["baseId"]);
    assert_eq!(fact["revisionId"], saved["revisionId"]);
    assert_eq!(
        reopened.local_operation_status(&unbound).unwrap()["status"],
        "unknown"
    );
    let (committed, opened) = reopened.reopen_local_save(&operation_id).unwrap();
    assert_eq!(committed, after);
    assert_eq!(opened.source, after);
    assert_eq!(opened.recovered_draft.as_deref(), Some(unsaved));
    assert_eq!(opened.recovered_draft_base_source.as_deref(), Some(after));
    assert!(!opened.recovered_draft_conflict);
    println!(
        "APFS Core journal original operation {operation_id}: native Save, close ACK, original lease and cold Draft verified"
    );
}
