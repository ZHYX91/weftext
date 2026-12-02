//! Consume the actual enrolled Linux native App host in the deployed broker QA.

#[cfg(target_os = "linux")]
mod linux {
    use base64::{Engine, engine::general_purpose::STANDARD};
    use serde::Deserialize;
    use serde_json::{Value, json};
    use sha2::{Digest, Sha256};
    use std::{
        error::Error,
        path::{Path, PathBuf},
        time::Duration,
    };
    use weftext_app::{
        client_protocol::{CallKind, WIRE_VERSION},
        local_service::native::{DispatchError, NativeCall, NativeLocalHost, NativeSurface},
        native_assets::NativeAssetPack,
    };
    use weftext_core::{BackendContext, Core};

    const DRAFT_HEADING: &str = "Native draft recovery witness";
    const NOTES_IMPORT: &str = "#import \"weftext-endnotes.typ\": endnote, endnote-ref, endnotes\n";
    const QUERY_LABEL: &str = "weftext-query-native-pilot";
    const QUERY_KEY: &str = "f8597b15-6b7f-4a6a-9b52-c2732730fe41";
    const SAVE_INPUT_REVISION: u64 = 1;

    #[derive(Deserialize)]
    #[serde(rename_all = "camelCase", deny_unknown_fields)]
    struct EditorFixture {
        settlement_operation_id: String,
        draft_suffix: String,
        query_carrier: String,
        continuation_suffix: String,
    }

    fn qualify_contract(
        host: &NativeLocalHost,
        surface: &NativeSurface,
    ) -> Result<Value, Box<dyn Error>> {
        let calls = [
            ("capabilities", "get", "/api/bootstrap"),
            ("libraryInspect", "post", "/api/library/open"),
            ("libraryCreate", "post", "/api/library/create"),
            ("noteCreate", "post", "/api/note/create"),
            ("open", "post", "/api/open"),
            ("sessionRelease", "post", "/api/session/release"),
            ("render", "post", "/api/render"),
            ("save", "post", "/api/save"),
            ("operationStatus", "post", "/api/operations/status"),
            ("draftPersist", "post", "/api/draft"),
            ("draftResume", "post", "/api/draft/resume"),
            ("editorSnapshot", "post", "/api/editor-map"),
            (
                "embeddedQueryDiscover",
                "post",
                "/api/query/embedded/discover",
            ),
            (
                "queryDefinitionPending",
                "post",
                "/api/query/definition/pending",
            ),
            ("operationSettle", "post", "/api/operations/settle"),
        ];
        let expected =
            calls.map(|(kind, method, path)| json!({"kind":kind,"method":method,"path":path}));
        let contract = serde_json::to_value(host.surface_contract(surface)?)?;
        if contract
            != json!({"schemaVersion":WIRE_VERSION,"binding":surface.binding(),"calls":expected})
        {
            return Err(
                "controlled native surface contract differs from the fixed business calls".into(),
            );
        }
        Ok(json!({"wireVersion":WIRE_VERSION,"bindingMatched":true,"callCount":calls.len()}))
    }

    fn submit_bytes(
        host: &NativeLocalHost,
        surface: &NativeSurface,
        kind: CallKind,
        body: &[u8],
    ) -> Result<(String, NativeCall), Box<dyn Error>> {
        let contract = serde_json::to_value(host.surface_contract(surface)?)?;
        let mut wire = contract["binding"].clone();
        wire["schemaVersion"] = contract["schemaVersion"].clone();
        let request_id = uuid::Uuid::new_v4().to_string();
        wire["requestId"] = json!(request_id);
        wire["kind"] = json!(kind);
        wire["bodyBase64"] = json!(STANDARD.encode(body));
        let accepted = host.dispatch(surface, &serde_json::to_vec(&wire)?)?;
        Ok((request_id, accepted))
    }

    async fn call(
        host: &NativeLocalHost,
        surface: &NativeSurface,
        kind: CallKind,
        body: Option<Value>,
    ) -> Result<(u16, Value), Box<dyn Error>> {
        let bytes = body.as_ref().map(serde_json::to_vec).transpose()?;
        call_bytes(host, surface, kind, bytes.as_deref().unwrap_or_default()).await
    }

    async fn call_bytes(
        host: &NativeLocalHost,
        surface: &NativeSurface,
        kind: CallKind,
        body: &[u8],
    ) -> Result<(u16, Value), Box<dyn Error>> {
        let (request_id, accepted) = submit_bytes(host, surface, kind, body)?;
        let reply = accepted.reply().await?;
        let frame: Value = serde_json::from_slice(reply.as_bytes())?;
        let binding = serde_json::to_value(surface.binding())?;
        if frame["requestId"] != request_id
            || frame["schemaVersion"] != WIRE_VERSION
            || binding.as_object().is_none_or(|fields| {
                fields
                    .iter()
                    .any(|(name, value)| frame.get(name) != Some(value))
            })
        {
            return Err("the actual native reply does not bind its original request".into());
        }
        let status = frame["status"].as_u64().ok_or("missing business status")?;
        let bytes = STANDARD.decode(
            frame["bodyBase64"]
                .as_str()
                .ok_or("missing native business bytes")?,
        )?;
        Ok((status.try_into()?, serde_json::from_slice(&bytes)?))
    }

    async fn render(
        host: &NativeLocalHost,
        surface: &NativeSurface,
        cut: &Value,
        marker: &str,
    ) -> Result<String, Box<dyn Error>> {
        let (status, rendered) = call(host, surface, CallKind::Render, Some(cut.clone())).await?;
        let html = rendered["html"]
            .as_str()
            .ok_or_else(|| format!("controlled render lacks HTML: {status} {rendered}"))?;
        if status != 200
            || rendered["sessionId"] != cut["sessionId"]
            || rendered["source"] != cut["source"]
            || rendered["serial"] != cut["serial"]
            || !html.contains(marker)
        {
            return Err(
                "the real broker render did not match the synthetic marker and session".into(),
            );
        }
        Ok(format!("{:x}", Sha256::digest(html.as_bytes())))
    }

    async fn release_session(
        host: &NativeLocalHost,
        surface: &NativeSurface,
        session: &Value,
    ) -> Result<(), Box<dyn Error>> {
        let (status, reply) = call(
            host,
            surface,
            CallKind::SessionRelease,
            Some(json!({"sessionId":session})),
        )
        .await?;
        if status != 200 || reply != json!({"released":true,"sessionId":session}) {
            return Err("native release did not acknowledge its exact session".into());
        }
        Ok(())
    }

    async fn persist_draft(
        host: &NativeLocalHost,
        surface: &NativeSurface,
        opened: &Value,
        source: &str,
        revision: u64,
    ) -> Result<(), Box<dyn Error>> {
        let (status, ack) = call(
            host,
            surface,
            CallKind::DraftPersist,
            Some(json!({
                "sessionId":opened["sessionId"],"baseId":opened["baseId"],"source":source,
                "inputRevision":revision,"inputId":uuid::Uuid::new_v4().to_string(),
            })),
        )
        .await?;
        if status != 200
            || ack != json!({"ok":true,"inputRevision":revision,"evidence":"authorDraft"})
        {
            return Err(format!(
                "native Draft persist did not acknowledge input {revision}: {status} {ack}"
            )
            .into());
        }
        Ok(())
    }

    async fn qualify_editor_cut(
        host: &NativeLocalHost,
        surface: &NativeSurface,
        document: &Value,
        draft: &str,
        query: &str,
    ) -> Result<String, Box<dyn Error>> {
        let cut = json!({"sessionId":document["sessionId"],"source":draft,"serial":3});
        let digest = format!("{:x}", Sha256::digest(draft.as_bytes()));
        let (status, map) =
            call(host, surface, CallKind::EditorSnapshot, Some(cut.clone())).await?;
        let has_heading = map["structures"].as_array().is_some_and(|entries| {
            entries.iter().any(|entry| {
                entry["kind"] == "heading"
                    && entry["range"]["raw"]
                        .as_str()
                        .is_some_and(|raw| raw.contains(DRAFT_HEADING))
            })
        });
        if status != 200
            || map["sourceHash"] != digest
            || map["serial"] != cut["serial"]
            || map["syntaxValid"] != true
            || !has_heading
        {
            return Err(format!(
                "native EditorSnapshot did not bind the draft cut: {status} {map}"
            )
            .into());
        }
        require_query_cut(host, surface, &cut, query, true, "unadmitted").await?;
        render(host, surface, &cut, DRAFT_HEADING).await
    }

    async fn require_query_cut(
        host: &NativeLocalHost,
        surface: &NativeSurface,
        cut: &Value,
        query: &str,
        writable: bool,
        pending_state: &str,
    ) -> Result<(), Box<dyn Error>> {
        let source = cut["source"]
            .as_str()
            .ok_or("missing native Query source")?;
        let digest = format!("{:x}", Sha256::digest(source.as_bytes()));
        let (status, discovery) = call(
            host,
            surface,
            CallKind::EmbeddedQueryDiscover,
            Some(cut.clone()),
        )
        .await?;
        let Some([occurrence]) = discovery["occurrences"].as_array().map(Vec::as_slice) else {
            return Err(format!(
                "native Query discovery did not find one real carrier: {status} {discovery}"
            )
            .into());
        };
        if status != 200
            || discovery["sourceHash"] != digest
            || discovery["source"] != source
            || discovery["serial"] != cut["serial"]
            || discovery["syntaxValid"] != true
            || occurrence["label"] != QUERY_LABEL
            || occurrence["kind"] != "definition"
            || occurrence["key"] != QUERY_KEY
            || occurrence["range"]["raw"] != query
            || occurrence["writable"] != writable
        {
            return Err(format!(
                "native Query discovery did not bind the draft cut: {status} {discovery}"
            )
            .into());
        }
        let (status, pending) = call(
            host,
            surface,
            CallKind::QueryDefinitionPending,
            Some(cut.clone()),
        )
        .await?;
        if status != 200 || pending != json!({"operationId":null,"queryState":pending_state}) {
            return Err(format!(
                "native pending lookup expected {pending_state} without an operation: {status} {pending}"
            )
            .into());
        }
        Ok(())
    }

    async fn require_status(
        host: &NativeLocalHost,
        surface: &NativeSurface,
        id: &str,
        expected: &str,
    ) -> Result<(), Box<dyn Error>> {
        let (status, fact) = call(
            host,
            surface,
            CallKind::OperationStatus,
            Some(json!({"operationId":id})),
        )
        .await?;
        if status != 200 || fact != json!({"operationId":id,"status":expected}) {
            return Err(format!("original settlement status differs: {status} {fact}").into());
        }
        Ok(())
    }

    async fn settle_unsent_save(
        host: &NativeLocalHost,
        surface: &NativeSurface,
        document: &Value,
        operation_id: &str,
        draft: &str,
    ) -> Result<String, Box<dyn Error>> {
        // Freeze the business wire exactly once. This Save is never dispatched.
        let wire = serde_json::to_vec(&json!({"sessionId":document["sessionId"],
            "baseId":document["baseId"],"source":draft,"operationId":operation_id}))?;
        let digest = format!("{:x}", Sha256::digest(&wire));
        require_status(host, surface, operation_id, "unknown").await?;
        let (status, denied) = call(
            host,
            surface,
            CallKind::OperationSettle,
            Some(json!({"operationId":operation_id,"requestKind":"saveAs","wireDigest":digest})),
        )
        .await?;
        if status != 403 || denied["error"]["code"] != "nativeLocalOperationUnavailable" {
            return Err(format!(
                "unoffered native settlement kind was not denied: {status} {denied}"
            )
            .into());
        }
        require_status(host, surface, operation_id, "unknown").await?;
        let (status, settled) = call(
            host,
            surface,
            CallKind::OperationSettle,
            Some(json!({"operationId":operation_id,"requestKind":"save","wireDigest":digest})),
        )
        .await?;
        if status != 200 || settled != json!({"operationId":operation_id,"status":"resolved"}) {
            return Err(format!(
                "the unsent Save did not receive its original fence: {status} {settled}"
            )
            .into());
        }
        Ok(digest)
    }

    fn require_recovered_draft(
        document: &Value,
        saved: &str,
        draft: &str,
    ) -> Result<(), Box<dyn Error>> {
        if document["source"] != saved
            || document["recoveredDraft"] != draft
            || document["recoveredDraftBaseSource"] != saved
            || document["recoveredDraftConflict"] != false
            || document["recoveredDraftVariants"] != json!([])
        {
            return Err(
                "the native host did not return exactly one recoverable original draft".into(),
            );
        }
        Ok(())
    }

    async fn resume_draft(
        host: &NativeLocalHost,
        surface: &NativeSurface,
        document: &Value,
        source: &str,
    ) -> Result<(), Box<dyn Error>> {
        let witness = document["recoveredDraftWitness"]
            .as_str()
            .filter(|text| text.len() == 64 && text.bytes().all(|byte| byte.is_ascii_hexdigit()))
            .ok_or("missing actual original Draft witness")?;
        let altered = format!(
            "{}{}",
            if witness.starts_with('0') { '1' } else { '0' },
            &witness[1..]
        );
        let (status, refused) = call(
            host,
            surface,
            CallKind::DraftResume,
            Some(
                json!({"sessionId":document["sessionId"],"recordWitness":altered,
                        "recoveredSource":source}),
            ),
        )
        .await?;
        if status != 409 || refused["error"]["code"] != "draftChanged" {
            return Err(format!("changed Draft witness was not denied: {status} {refused}").into());
        }
        let (status, ack) = call(host, surface, CallKind::DraftResume,
            Some(json!({"sessionId":document["sessionId"],"recordWitness":witness,"recoveredSource":source}))).await?;
        if status != 200 || ack != json!({"ok":true}) {
            return Err(
                format!("exact original Draft witness did not resume: {status} {ack}").into(),
            );
        }
        Ok(())
    }

    fn same_save_receipt(original: &Value, recovered: &Value) -> bool {
        [
            "operationId",
            "revisionId",
            "baseId",
            "path",
            "committedSource",
        ]
        .iter()
        .all(|&field| original[field].is_string() && original[field] == recovered[field])
    }

    async fn await_original_commit(
        host: &NativeLocalHost,
        surface: &NativeSurface,
        operation_id: &str,
        session: &str,
    ) -> Result<Value, Box<dyn Error>> {
        tokio::time::timeout(Duration::from_secs(10), async {
            loop {
                let (status, fact) = call(
                    host,
                    surface,
                    CallKind::OperationStatus,
                    Some(json!({"operationId":operation_id,"sessionId":session})),
                )
                .await?;
                match (
                    status,
                    fact["operationId"].as_str(),
                    fact["status"].as_str(),
                ) {
                    (200, Some(id), Some("committed")) if id == operation_id => return Ok(fact),
                    (200, Some(id), Some("unknown" | "recoveryPending")) if id == operation_id => {
                        tokio::time::sleep(Duration::from_millis(25)).await;
                    }
                    _ => {
                        return Err(
                            format!("unexpected live native Save status: {status} {fact}").into(),
                        );
                    }
                }
            }
        })
        .await
        .map_err(|_| "original ordered Save was not committed before replay")?
    }

    async fn verify_save_after_process_exit(
        enrollment: PathBuf,
        profile: PathBuf,
        policy: PathBuf,
        path: &Path,
        operation_id: &str,
        revision: &str,
        saved_digest: &str,
    ) -> Result<(), Box<dyn Error>> {
        let host = NativeLocalHost::open_controlled(profile, enrollment, policy, None).await?;
        let surface = host.issue_surface()?;
        let (status, receipt) = call(
            &host,
            &surface,
            CallKind::OperationStatus,
            Some(json!({"operationId":operation_id})),
        )
        .await?;
        let source = receipt["committedSource"]
            .as_str()
            .ok_or("missing recovered Save source")?;
        let author_bytes = std::fs::read(path)?;
        let actual_digest = format!("{:x}", Sha256::digest(&author_bytes));
        if status != 200
            || receipt["operationId"] != operation_id
            || receipt["revisionId"] != revision
            || receipt["status"] != "committed"
            || receipt["path"].as_str().map(Path::new) != Some(path)
            || receipt["documentSourceMatchesCommit"] != true
            || source.as_bytes() != author_bytes.as_slice()
            || actual_digest != saved_digest
        {
            return Err(
                "new process did not recover the exact original ordered Save and author bytes"
                    .into(),
            );
        }
        host.retire_delivery(&surface)?;
        host.stop_admission_and_drain().await?;
        drop(host);
        println!(
            "{}",
            json!({
                "kind":"weftext-controlled-native-save-process-recovery/v1",
                "processId":std::process::id(),
                "operationId":receipt["operationId"],
                "revisionId":receipt["revisionId"],
                "status":receipt["status"],
                "savedSourceSha256":actual_digest,
            })
        );
        Ok(())
    }

    pub(crate) async fn run() -> Result<(), Box<dyn Error>> {
        let args: Vec<_> = std::env::args_os().skip(1).collect();
        if let [
            mode,
            enrollment,
            profile,
            policy,
            library,
            operation_id,
            revision,
            saved_digest,
        ] = args.as_slice()
            && mode == "--verify-original-save"
        {
            return verify_save_after_process_exit(
                PathBuf::from(enrollment),
                PathBuf::from(profile),
                PathBuf::from(policy),
                &PathBuf::from(library).join("Probe/Probe.typ"),
                operation_id
                    .to_str()
                    .ok_or("invalid original operation ID")?,
                revision.to_str().ok_or("invalid original revision ID")?,
                saved_digest
                    .to_str()
                    .ok_or("invalid original source digest")?,
            )
            .await;
        }
        let [
            enrollment,
            profile,
            policy,
            library,
            ordinary,
            source_digest,
            operation_id,
            save_suffix,
            editor_fixture,
        ] = args.as_slice()
        else {
            return Err("expected the exact synthetic deployment and digest".into());
        };
        let (enrollment, profile, policy, library, ordinary) = (
            PathBuf::from(enrollment),
            PathBuf::from(profile),
            PathBuf::from(policy),
            PathBuf::from(library),
            PathBuf::from(ordinary),
        );
        let source_digest = source_digest.to_str().ok_or("invalid source digest")?;
        let operation_id = operation_id.to_str().ok_or("invalid save operation ID")?;
        let suffix = String::from_utf8(STANDARD.decode(save_suffix.as_encoded_bytes())?)?;
        let editor: EditorFixture = serde_json::from_slice(editor_fixture.as_encoded_bytes())?;
        if editor.settlement_operation_id == operation_id
            || editor.draft_suffix.is_empty()
            || editor.query_carrier.is_empty()
            || editor.continuation_suffix.is_empty()
        {
            return Err(
                "editor qualification requires distinct original inputs and operations".into(),
            );
        }
        let path = library.join("Probe/Probe.typ");
        let pack = NativeAssetPack::product()?;
        let entry = pack
            .get("/index.html")
            .ok_or("missing sealed native page")?;
        if entry.media_type() != "text/html"
            || entry.bytes().is_empty()
            || pack.get("/index.html?foreign=1").is_some()
        {
            return Err("unqualified native asset bundle".into());
        }
        let ordinary_bytes = std::fs::read(&ordinary)?;
        let host = NativeLocalHost::open_controlled(
            profile.clone(),
            enrollment.clone(),
            policy.clone(),
            None,
        )
        .await?;
        let competing = NativeLocalHost::open_controlled(
            profile.clone(),
            enrollment.clone(),
            policy.clone(),
            None,
        )
        .await
        .err()
        .ok_or("a competing native Core opened the original enrollment")?;
        if competing
            .get_ref()
            .and_then(|cause| cause.downcast_ref::<weftext_core::CoreError>())
            .map(|error| error.code.as_str())
            != Some("instanceBusy")
        {
            return Err(
                format!("original controlled writer rejection differs: {competing}").into(),
            );
        }
        let surface = host.issue_surface()?;
        let surface_contract = qualify_contract(&host, &surface)?;
        let (status, boot) = call(&host, &surface, CallKind::Capabilities, None).await?;
        if status != 200 || boot["capabilities"]["ordinaryFiles"] != false {
            return Err(format!("controlled native capabilities differ: {status} {boot}").into());
        }
        let (status, outside) = call(
            &host,
            &surface,
            CallKind::Open,
            Some(json!({"path": ordinary, "root": ordinary.parent()})),
        )
        .await?;
        if status == 200
            || outside["error"]["code"] != "outsideRoot"
            || std::fs::read(&ordinary)? != ordinary_bytes
        {
            return Err(format!("outside-root refusal differs: {status} {outside}").into());
        }
        let (status, opened) = call(
            &host,
            &surface,
            CallKind::Open,
            Some(json!({"path": path, "root": library})),
        )
        .await?;
        let source = opened["source"]
            .as_str()
            .ok_or("missing actual Core source")?;
        if status != 200 || format!("{:x}", Sha256::digest(source.as_bytes())) != source_digest {
            return Err(format!("exact native Core open differs: {status}").into());
        }
        let old_session = opened["sessionId"].as_str().ok_or("missing Core session")?;
        let rendered_digest = render(
            &host,
            &surface,
            &json!({"sessionId":old_session,"source":source,"serial":1}),
            "Linux service acceptance marker.",
        )
        .await?;
        release_session(&host, &surface, &opened["sessionId"]).await?;
        let (old_render_status, old_render) = call(
            &host,
            &surface,
            CallKind::Render,
            Some(json!({"sessionId": old_session, "source": source, "serial": 1})),
        )
        .await?;
        let (old_open_status, old_open) = call(
            &host,
            &surface,
            CallKind::Open,
            Some(json!({"sessionId": old_session})),
        )
        .await?;
        if old_render_status != 400
            || old_render["error"]["code"] != "invalid_request"
            || old_render.get("html").is_some()
            || old_render.get("source").is_some()
            || old_open_status != 409
            || old_open["error"]["code"] != "sessionMissing"
            || old_open.get("source").is_some()
        {
            return Err(
                "the released native session could still deliver a document or render".into(),
            );
        }
        let (status, fresh) = call(
            &host,
            &surface,
            CallKind::Open,
            Some(json!({"path": path, "root": library})),
        )
        .await?;
        let fresh_session = fresh["sessionId"]
            .as_str()
            .ok_or("missing fresh Core session")?;
        if status != 200
            || fresh_session == old_session
            || fresh["nodeId"] != opened["nodeId"]
            || fresh["workspaceId"] != opened["workspaceId"]
            || fresh["source"] != source
            || std::fs::read(&path)? != source.as_bytes()
        {
            return Err(
                "native release did not preserve the original admitted source for a fresh open"
                    .into(),
            );
        }
        let fresh_rendered_digest = render(
            &host,
            &surface,
            &json!({"sessionId":fresh_session,"source":source,"serial":1}),
            "Linux service acceptance marker.",
        )
        .await?;

        if suffix.is_empty() || source.contains(&suffix) {
            return Err("the native save fixture requires a distinct afterimage".into());
        }
        let saved_source = format!("{source}{suffix}");
        let saved_digest = format!("{:x}", Sha256::digest(saved_source.as_bytes()));
        let (status, absent) = call(
            &host,
            &surface,
            CallKind::OperationStatus,
            Some(json!({"operationId": operation_id})),
        )
        .await?;
        if status != 200 || absent["operationId"] != operation_id || absent["status"] != "unknown" {
            return Err("the original native Save was not a fresh operation".into());
        }
        persist_draft(&host, &surface, &fresh, &saved_source, SAVE_INPUT_REVISION).await?;
        let save_bytes = serde_json::to_vec(&json!({
            "sessionId": fresh_session, "baseId": fresh["baseId"],
            "source": saved_source, "operationId": operation_id, "inputRevision": SAVE_INPUT_REVISION,
        }))?;
        let (_, accepted) = submit_bytes(&host, &surface, CallKind::Save, &save_bytes)?;
        host.retire_delivery(&surface)?;
        drop(accepted);
        if host.surface_contract(&surface).err() != Some(DispatchError::SurfaceUnavailable) {
            return Err("retired native surface could still obtain its contract".into());
        }
        let live_surface = host.issue_surface()?;
        let original_commit =
            await_original_commit(&host, &live_surface, operation_id, fresh_session).await?;
        if original_commit["path"].as_str().map(Path::new) != Some(path.as_path())
            || original_commit["committedSource"] != saved_source
            || original_commit["documentSourceMatchesCommit"] != true
            || original_commit["document"]["sessionId"] != fresh_session
            || std::fs::read(&path)? != saved_source.as_bytes()
        {
            return Err("live Core did not confirm the original ordered Save before replay".into());
        }
        // A fresh transport request on a fresh surface reuses the original business JSON bytes.
        let (status, replay) =
            call_bytes(&host, &live_surface, CallKind::Save, &save_bytes).await?;
        if status != 200
            || replay["status"] != "saved"
            || replay.get("recoveryIssue").is_some()
            || !same_save_receipt(&original_commit, &replay)
            || replay["documentSourceMatchesCommit"] != true
            || replay["document"]["sessionId"] != fresh_session
        {
            return Err(format!("original ordered Save replay differed: {status} {replay}").into());
        }
        host.retire_delivery(&live_surface)?;
        host.stop_admission_and_drain().await?;
        drop(host);
        let reopened = NativeLocalHost::open_controlled(
            profile.clone(),
            enrollment.clone(),
            policy.clone(),
            None,
        )
        .await?;
        let second = reopened.issue_surface()?;
        let (status, receipt) = call(
            &reopened,
            &second,
            CallKind::OperationStatus,
            Some(json!({"operationId": operation_id})),
        )
        .await?;
        let revision = receipt["revisionId"]
            .as_str()
            .ok_or("the original native Save receipt lacks its revision")?;
        if status != 200
            || receipt["status"] != "committed"
            || !same_save_receipt(&original_commit, &receipt)
            || receipt["documentSourceMatchesCommit"] != true
        {
            return Err("the original native Save receipt did not match its exact request".into());
        }
        let (status, original) = call(
            &reopened,
            &second,
            CallKind::Open,
            Some(json!({"path": path, "root": library})),
        )
        .await?;
        if status != 200
            || original["source"] != saved_source
            || original["nodeId"] != opened["nodeId"]
            || original["workspaceId"] != opened["workspaceId"]
            || std::fs::read(&path)? != saved_source.as_bytes()
            || std::fs::read(&ordinary)? != ordinary_bytes
        {
            return Err(
                "the same profile did not reopen the original note with exact saved bytes".into(),
            );
        }

        // A carrier after the existing import/body is discoverable, but cannot
        // qualify as a saved definition in the complete source.
        let late = format!(
            "{saved_source}{}{}\r\n",
            editor.draft_suffix, editor.query_carrier
        );
        let late_cut = json!({"sessionId":original["sessionId"],"source":late,"serial":1});
        require_query_cut(
            &reopened,
            &second,
            &late_cut,
            &editor.query_carrier,
            false,
            "unparsed",
        )
        .await?;
        let header = weftext_engine::certify_metadata_declaration(&saved_source, "weftext")
            .ok_or("original note lacks a certified root metadata declaration")?;
        let (head, tail) = saved_source.split_at(header.to);
        let imported_draft = format!(
            "{head}\r\n\r\n{}\r\n{tail}{}",
            editor.query_carrier, editor.draft_suffix
        );
        let imported_cut =
            json!({"sessionId":original["sessionId"],"source":imported_draft,"serial":2});
        require_query_cut(
            &reopened,
            &second,
            &imported_cut,
            &editor.query_carrier,
            false,
            "unadmitted",
        )
        .await?;
        // Leave the original author file and Hosted Notes fixture intact. The
        // independent positive Draft removes only this unused import so the
        // Editor can certify the standard metadata binding in the full cut.
        let (before_import, after_import) = tail
            .split_once(NOTES_IMPORT)
            .filter(|(_, after)| !after.contains(NOTES_IMPORT))
            .ok_or("expected one original unused Notes import in the draft fixture")?;
        let draft = format!(
            "{head}\r\n\r\n{}\r\n{before_import}{after_import}{}",
            editor.query_carrier, editor.draft_suffix
        );
        let continued = format!("{draft}{}", editor.continuation_suffix);
        persist_draft(&reopened, &second, &original, &draft, 1).await?;
        let editor_rendered_digest =
            qualify_editor_cut(&reopened, &second, &original, &draft, &editor.query_carrier)
                .await?;
        let settlement_digest = settle_unsent_save(
            &reopened,
            &second,
            &original,
            &editor.settlement_operation_id,
            &draft,
        )
        .await?;
        release_session(&reopened, &second, &original["sessionId"]).await?;
        reopened.retire_delivery(&second)?;
        reopened.stop_admission_and_drain().await?;
        drop(reopened);

        let resumed =
            NativeLocalHost::open_controlled(profile.clone(), enrollment.clone(), policy, None)
                .await?;
        let third = resumed.issue_surface()?;
        if resumed.surface_contract(&second).err() != Some(DispatchError::SurfaceUnavailable) {
            return Err("a reopened native host accepted another host's surface".into());
        }
        require_status(
            &resumed,
            &third,
            &editor.settlement_operation_id,
            "resolved",
        )
        .await?;
        let (status, recovery) = call(
            &resumed,
            &third,
            CallKind::Open,
            Some(json!({"path":path,"root":library})),
        )
        .await?;
        if status != 200
            || recovery["sessionId"] == original["sessionId"]
            || recovery["nodeId"] != original["nodeId"]
            || recovery["workspaceId"] != original["workspaceId"]
        {
            return Err(
                "native Draft recovery did not qualify a fresh session for the same note".into(),
            );
        }
        require_recovered_draft(&recovery, &saved_source, &draft)?;
        resume_draft(&resumed, &third, &recovery, &draft).await?;
        persist_draft(&resumed, &third, &recovery, &continued, 2).await?;
        release_session(&resumed, &third, &recovery["sessionId"]).await?;
        let (status, readback) = call(
            &resumed,
            &third,
            CallKind::Open,
            Some(json!({"path":path,"root":library})),
        )
        .await?;
        if status != 200
            || readback["sessionId"] == recovery["sessionId"]
            || readback["nodeId"] != original["nodeId"]
            || readback["workspaceId"] != original["workspaceId"]
            || std::fs::read(&path)? != saved_source.as_bytes()
        {
            return Err(
                "Draft continuation changed the saved note or failed its separate readback".into(),
            );
        }
        require_recovered_draft(&readback, &saved_source, &continued)?;
        resumed.retire_delivery(&third)?;
        resumed.stop_admission_and_drain().await?;
        drop(resumed);

        // The retained journal verifies exactly one new save for the existing
        // note. A second operation with the same afterimage would also count.
        let backend = BackendContext::controlled_service_for_profile(&enrollment, &profile)?;
        let mut core = Core::with_backend(&profile, backend)?;
        let document = core.open(&path, Some(library))?;
        let timeline = core.list_history(&document.session_id)?;
        let targets = timeline
            .versions
            .iter()
            .filter(|version| {
                version.operation_id == operation_id
                    || version.sha256.as_deref() == Some(saved_digest.as_str())
            })
            .collect::<Vec<_>>();
        let [saved] = targets.as_slice() else {
            return Err("the original Save has missing or duplicate retained results".into());
        };
        if saved.kind != "save"
            || saved.status != "available"
            || saved.operation_id != operation_id
            || saved.revision_id.as_deref() != Some(revision)
            || saved.sha256.as_deref() != Some(saved_digest.as_str())
            || timeline.current_saved_version_id.as_deref() != Some(saved.version_id.as_str())
            || timeline
                .versions
                .iter()
                .filter(|version| version.kind == "save")
                .count()
                != 2
            || !timeline.versions.iter().any(|version| {
                version.kind == "save" && version.sha256.as_deref() == Some(source_digest)
            })
            || timeline
                .versions
                .iter()
                .any(|version| version.operation_id == editor.settlement_operation_id)
        {
            return Err(
                "the fixture history does not contain its original and single native save".into(),
            );
        }
        let retained = core.read_history(&document.session_id, &saved.version_id)?;
        if !retained.read_only || retained.source != saved_source {
            return Err("the retained native Save source does not match its original bytes".into());
        }
        drop(core);
        println!(
            "{}",
            json!({
                "kind": "weftext-controlled-native-host-qa/v5",
                "processId": std::process::id(),
                "rendered": true,
                "sameProfileReopened": true,
                "competingWriterRejected": true,
                "outsideRootRejected": true,
                "sourceSha256": source_digest,
                "renderedHtmlSha256": rendered_digest,
                "assetManifestSha256": pack.manifest_sha256(),
                "surfaceContract": surface_contract,
                "sessionRelease": {
                    "matchedOriginalSession": true,
                    "staleRenderStatus": old_render_status,
                    "staleRenderCode": old_render["error"]["code"],
                    "staleOpenStatus": old_open_status,
                    "staleOpenCode": old_open["error"]["code"],
                    "freshRenderedHtmlSha256": fresh_rendered_digest,
                },
                "nativeSave": {
                    "operationId": operation_id,
                    "revisionId": revision,
                    "status": receipt["status"],
                    "replyAbandoned": true,
                    "draftEvidence": "authorDraft",
                    "inputRevision": SAVE_INPUT_REVISION,
                    "originalRequestBodySha256": format!("{:x}", Sha256::digest(&save_bytes)),
                    "sameCoreBeforeReplayStatus": original_commit["status"],
                    "sameCoreReplayStatus": replay["status"],
                    "savedSourceSha256": saved_digest,
                    "retainedResultVersions": targets.len(),
                },
                "nativeEditor": {
                    "draftEvidence": "authorDraft",
                    "draftSourceSha256": format!("{:x}", Sha256::digest(draft.as_bytes())),
                    "editorRenderedHtmlSha256": editor_rendered_digest,
                    "queryLabel": QUERY_LABEL,
                    "lateQueryState": "unparsed",
                    "lateQueryWritable": false,
                    "importedHeaderQueryState": "unadmitted",
                    "importedHeaderQueryWritable": false,
                    "queryState": "unadmitted",
                    "changedWitnessCode": "draftChanged",
                    "continuedInputRevision": 2,
                    "continuedSourceSha256": format!("{:x}", Sha256::digest(continued.as_bytes())),
                    "savedSourcePreserved": true,
                },
                "operationSettlement": {
                    "operationId": editor.settlement_operation_id,
                    "requestKind": "save",
                    "originalWireSha256": settlement_digest,
                    "unofferedKindCode": "nativeLocalOperationUnavailable",
                    "saveNotDispatched": true,
                    "statusAfterReopen": "resolved",
                },
            })
        );
        Ok(())
    }
}

#[cfg(target_os = "linux")]
#[tokio::main]
async fn main() {
    if let Err(error) = linux::run().await {
        eprintln!("{error}");
        std::process::exit(1);
    }
}

#[cfg(not(target_os = "linux"))]
fn main() {
    eprintln!("the deployed Linux service authority is required");
    std::process::exit(1);
}
