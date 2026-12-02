//! Consume the actual enrolled Linux native App host in the deployed broker QA.

#[cfg(target_os = "linux")]
mod linux {
    use base64::{Engine, engine::general_purpose::STANDARD};
    use serde_json::{Value, json};
    use sha2::{Digest, Sha256};
    use std::{error::Error, path::PathBuf};
    use weftext_app::{
        client_protocol::{CallKind, WIRE_VERSION},
        local_service::native::{NativeCall, NativeLocalHost, NativeSurface},
        native_assets::NativeAssetPack,
    };
    use weftext_core::{BackendContext, Core};

    fn submit(
        host: &NativeLocalHost,
        surface: &NativeSurface,
        kind: CallKind,
        body: Option<Value>,
    ) -> Result<(String, NativeCall), Box<dyn Error>> {
        let mut wire = serde_json::to_value(surface.binding())?;
        let body = body.as_ref().map(serde_json::to_vec).transpose()?;
        wire["schemaVersion"] = json!(WIRE_VERSION);
        let request_id = uuid::Uuid::new_v4().to_string();
        wire["requestId"] = json!(request_id);
        wire["kind"] = json!(kind);
        wire["bodyBase64"] = json!(STANDARD.encode(body.as_deref().unwrap_or_default()));
        let accepted = host.dispatch(surface, &serde_json::to_vec(&wire)?)?;
        Ok((request_id, accepted))
    }

    async fn call(
        host: &NativeLocalHost,
        surface: &NativeSurface,
        kind: CallKind,
        body: Option<Value>,
    ) -> Result<(u16, Value), Box<dyn Error>> {
        let (request_id, accepted) = submit(host, surface, kind, body)?;
        let reply = accepted.reply().await?;
        let frame: Value = serde_json::from_slice(reply.as_bytes())?;
        if frame["requestId"] != request_id || frame["schemaVersion"] != WIRE_VERSION {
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
        session: &str,
        source: &str,
    ) -> Result<String, Box<dyn Error>> {
        let (status, rendered) = call(
            host,
            surface,
            CallKind::Render,
            Some(json!({"sessionId": session, "source": source, "serial": 1})),
        )
        .await?;
        let html = rendered["html"]
            .as_str()
            .ok_or_else(|| format!("controlled render lacks HTML: {status} {rendered}"))?;
        if status != 200
            || rendered["sessionId"] != session
            || !html.contains("Linux service acceptance marker.")
        {
            return Err(
                "the real broker render did not match the synthetic marker and session".into(),
            );
        }
        Ok(format!("{:x}", Sha256::digest(html.as_bytes())))
    }

    pub(crate) async fn run() -> Result<(), Box<dyn Error>> {
        let args: Vec<_> = std::env::args_os().skip(1).collect();
        let [
            enrollment,
            profile,
            policy,
            library,
            ordinary,
            source_digest,
            operation_id,
            save_suffix,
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
        let rendered_digest = render(&host, &surface, old_session, source).await?;

        let (status, released) = call(
            &host,
            &surface,
            CallKind::SessionRelease,
            Some(json!({"sessionId": old_session})),
        )
        .await?;
        if status != 200 || released != json!({"released":true,"sessionId":old_session}) {
            return Err("native release did not acknowledge the exact rendered session".into());
        }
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
        let fresh_rendered_digest = render(&host, &surface, fresh_session, source).await?;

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
        let (_, accepted) = submit(
            &host,
            &surface,
            CallKind::Save,
            Some(json!({
                "sessionId": fresh_session, "baseId": fresh["baseId"],
                "source": saved_source, "operationId": operation_id,
            })),
        )?;
        host.retire_delivery(&surface)?;
        drop(accepted);
        host.stop_admission_and_drain().await?;
        drop(host);
        let reopened =
            NativeLocalHost::open_controlled(profile.clone(), enrollment.clone(), policy, None)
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
            || receipt["operationId"] != operation_id
            || receipt["status"] != "committed"
            || receipt["path"].as_str().map(PathBuf::from).as_ref() != Some(&path)
            || receipt["committedSource"] != saved_source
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
        reopened.retire_delivery(&second)?;
        reopened.stop_admission_and_drain().await?;
        drop(reopened);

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
                "kind": "weftext-controlled-native-host-qa/v3",
                "rendered": true,
                "sameProfileReopened": true,
                "competingWriterRejected": true,
                "outsideRootRejected": true,
                "sourceSha256": source_digest,
                "renderedHtmlSha256": rendered_digest,
                "assetManifestSha256": pack.manifest_sha256(),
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
                    "savedSourceSha256": saved_digest,
                    "retainedResultVersions": targets.len(),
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
