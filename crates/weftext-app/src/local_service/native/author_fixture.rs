//! Android JNI instrumentation drives the same Rust author owner as native surfaces.
use super::*;
use axum::http::StatusCode;
use serde_json::{Value, json};
use std::os::fd::OwnedFd;
use weftext_core::{
    DocumentDraftEvidence, DocumentDraftFlush, android_storage::AndroidPrivateAuthorProbe,
};

fn at<T, E>(result: Result<T, E>, stage: i32) -> Result<T, i32> {
    result.map_err(|_| stage)
}

fn require(condition: bool, stage: i32) -> Result<(), i32> {
    if condition { Ok(()) } else { Err(stage) }
}

fn envelope(surface: &NativeSurface, kind: CallKind, body: Option<Value>) -> Value {
    let binding = surface.binding();
    json!({
        "schemaVersion": WIRE_VERSION,
        "requestId": new_id(),
        "ownerId": binding.owner_id,
        "ownerGeneration": binding.owner_generation,
        "surfaceId": binding.surface_id,
        "surfaceEpoch": binding.surface_epoch,
        "kind": kind,
        "bodyBase64": body.map_or_else(String::new, |body| STANDARD.encode(body.to_string())),
    })
}

async fn call(
    host: &NativeLocalHost,
    surface: &NativeSurface,
    kind: CallKind,
    body: Option<Value>,
    stage: i32,
) -> Result<(u16, Value), i32> {
    let wire = envelope(surface, kind, body);
    let accepted = at(host.dispatch(surface, wire.to_string().as_bytes()), stage)?;
    let reply = at(accepted.reply().await, stage)?;
    let reply: Value = at(serde_json::from_slice(reply.as_bytes()), stage)?;
    for key in [
        "schemaVersion",
        "requestId",
        "ownerId",
        "ownerGeneration",
        "surfaceId",
        "surfaceEpoch",
    ] {
        require(reply[key] == wire[key], stage)?;
    }
    let status = reply["status"]
        .as_u64()
        .and_then(|value| u16::try_from(value).ok())
        .ok_or(stage)?;
    let bytes = at(
        STANDARD.decode(reply["bodyBase64"].as_str().ok_or(stage)?),
        stage,
    )?;
    Ok((status, at(serde_json::from_slice(&bytes), stage)?))
}

impl NativeLocalHost {
    /// Entry used solely by the disposable Android JNI fixture.
    pub async fn exercise_android_private_author(
        no_backup: OwnedFd,
        operation_id: String,
    ) -> Result<(), i32> {
        const BEFORE: &str = "Original private native-author Typst source.\n";
        const SAVED: &str = "Committed Typst.\n";
        const UNSAVED: &str = "Latest acknowledged author Draft.\n";

        let fixture = Arc::new(at(
            AndroidPrivateAuthorProbe::new(no_backup, &operation_id),
            90,
        )?);
        let path = fixture.source_path();
        let initial = InitialDocument {
            root: path.parent().map(std::path::Path::to_path_buf),
            path,
        };
        let original = fixture.clone();
        let host = at(
            Self::open_private_author_probe(initial, operation_id.clone(), move || {
                original.open_initial(BEFORE)
            })
            .await,
            91,
        )?;
        require(at(fixture.original_lease_held(), 91)?, 91)?;
        require(
            host.issue_surface().err() == Some(DispatchError::OperationUnavailable),
            92,
        )?;
        let surface = at(host.issue_author_surface(), 92)?;
        let contract = at(host.surface_contract(&surface), 92)?;
        require(
            contract
                .calls
                .iter()
                .map(|call| call.kind)
                .collect::<Vec<_>>()
                == [
                    CallKind::Capabilities,
                    CallKind::Save,
                    CallKind::OperationStatus,
                    CallKind::DraftPersist,
                ],
            92,
        )?;
        for kind in [
            CallKind::Open,
            CallKind::SaveAs,
            CallKind::DraftResume,
            CallKind::LibraryInspect,
            CallKind::Render,
            CallKind::OperationSettle,
        ] {
            let wire = envelope(&surface, kind, None).to_string();
            require(
                host.dispatch(&surface, wire.as_bytes()).err()
                    == Some(DispatchError::OperationUnavailable),
                92,
            )?;
        }

        let (status, bootstrap) = call(&host, &surface, CallKind::Capabilities, None, 93).await?;
        let document = &bootstrap["initialDocument"];
        require(
            status == 200
                && bootstrap["capabilities"]["sourceEditing"] == true
                && bootstrap["capabilities"]["ordinaryFiles"] == false
                && document["kind"] == "ordinary"
                && document["source"] == BEFORE
                && document["workspaceId"].is_null()
                && document["nodeId"].is_null(),
            93,
        )?;
        let session = document["sessionId"].as_str().ok_or(93)?;
        let base = document["baseId"].as_str().ok_or(93)?;
        let view = document["viewInputId"].as_str().ok_or(93)?;
        let draft = |base: &str, source: &str, input: &str, revision: u64| {
            json!({
                "sessionId":session, "baseId":base, "source":source, "inputId":input, "inputRevision":revision
            })
        };
        let close = |base: &str, source: &str, input: &str| DocumentDraftFlush {
            session_id: session.into(),
            base_id: base.into(),
            source_digest: author::wire_digest(source.as_bytes()),
            input_id: Some(input.into()),
        };
        let (status, ack) = call(
            &host,
            &surface,
            CallKind::DraftPersist,
            Some(draft(base, BEFORE, view, 1)),
            94,
        )
        .await?;
        require(
            status == 200 && ack["evidence"] == json!(DocumentDraftEvidence::SavedView),
            94,
        )?;
        let stale = at(
            host.prepare_author_close(&surface, close(base, BEFORE, view))
                .await,
            94,
        )?;
        let input = new_id();
        let (status, ack) = call(
            &host,
            &surface,
            CallKind::DraftPersist,
            Some(draft(base, SAVED, &input, 2)),
            95,
        )
        .await?;
        require(
            status == 200 && ack["evidence"] == json!(DocumentDraftEvidence::AuthorDraft),
            95,
        )?;
        require(
            host.retire_author_surface(&surface, stale).await.is_err(),
            95,
        )?;
        require(host.stop_admission_and_drain().await.is_err(), 95)?;

        let save = |id: &str| {
            json!({
                "sessionId":session, "baseId":base, "source":SAVED, "operationId":id, "inputRevision":2
            })
        };
        let mut unbound = new_id();
        unbound.replace_range(..2, &operation_id[..2]);
        require(unbound != operation_id, 96)?;
        let (status, err) = call(&host, &surface, CallKind::Save, Some(save(&unbound)), 96).await?;
        // Ordered Save rejects this operation under the original Core lock.
        require(
            status == StatusCode::CONFLICT.as_u16()
                && err["error"]["code"] == "nativeLocalOperationUnavailable",
            96,
        )?;
        let (status, saved) = call(
            &host,
            &surface,
            CallKind::Save,
            Some(save(&operation_id)),
            97,
        )
        .await?;
        require(
            status == 200
                && saved["status"] == "saved"
                && saved["operationId"] == operation_id
                && saved["document"]["sessionId"] == session
                && saved["committedSource"] == SAVED
                && saved["documentSourceMatchesCommit"] == true
                && saved["documentError"].is_null()
                && saved["recoveryIssue"].is_null(),
            97,
        )?;
        let lookup = |id: &str| json!({"sessionId": session, "operationId": id});
        let (status, committed) = call(
            &host,
            &surface,
            CallKind::OperationStatus,
            Some(lookup(&operation_id)),
            98,
        )
        .await?;
        require(
            status == 200
                && committed["status"] == "committed"
                && committed["operationId"] == operation_id
                && committed["baseId"] == saved["baseId"]
                && committed["revisionId"] == saved["revisionId"]
                && committed["document"]["sessionId"] == session
                && committed["committedSource"] == SAVED,
            98,
        )?;
        let (status, err) = call(
            &host,
            &surface,
            CallKind::OperationStatus,
            Some(lookup(&unbound)),
            98,
        )
        .await?;
        require(
            status == StatusCode::FORBIDDEN.as_u16()
                && err["error"]["code"] == "nativeLocalOperationUnavailable",
            98,
        )?;

        let saved_base = saved["baseId"].as_str().ok_or(99)?;
        let latest = new_id();
        let (status, ack) = call(
            &host,
            &surface,
            CallKind::DraftPersist,
            Some(draft(saved_base, UNSAVED, &latest, 3)),
            99,
        )
        .await?;
        require(
            status == 200 && ack["evidence"] == json!(DocumentDraftEvidence::AuthorDraft),
            99,
        )?;
        require(
            host.prepare_author_close(&surface, close(saved_base, UNSAVED, &input))
                .await
                .is_err(),
            99,
        )?;
        let proof = at(
            host.prepare_author_close(&surface, close(saved_base, UNSAVED, &latest))
                .await,
            99,
        )?;
        require(
            proof.receipt().evidence == DocumentDraftEvidence::AuthorDraft
                && proof.receipt().source_digest == author::wire_digest(UNSAVED.as_bytes()),
            99,
        )?;
        let original = fixture.clone();
        let witness = at(
            crate::core_call(&host.state, move |core| original.capture(core)).await,
            99,
        )?;
        at(host.retire_author_surface(&surface, proof).await, 100)?;
        at(host.stop_admission_and_drain().await, 100)?;
        let late = envelope(&surface, CallKind::Capabilities, None).to_string();
        require(
            host.dispatch(&surface, late.as_bytes()).err()
                == Some(DispatchError::SurfaceUnavailable),
            100,
        )?;
        require(at(fixture.original_lease_held(), 100)?, 100)?;
        drop(host);

        let mut core = at(fixture.reopen(witness), 101)?;
        let fact = at(core.local_operation_status(&operation_id), 101)?;
        require(
            fact["status"] == "committed"
                && fact["operationId"] == operation_id
                && fact["revisionId"] == saved["revisionId"]
                && fact["baseId"] == saved["baseId"],
            101,
        )?;
        let (body, opened) = at(core.reopen_local_save(&operation_id), 102)?;
        require(
            body == SAVED
                && opened.source == SAVED
                && opened.recovered_draft.as_deref() == Some(UNSAVED)
                && opened.recovered_draft_base_source.as_deref() == Some(SAVED)
                && !opened.recovered_draft_conflict,
            102,
        )
    }
}
