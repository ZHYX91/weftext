//! Consume the actual enrolled Linux native App host in the deployed broker QA.

#[cfg(target_os = "linux")]
mod linux {
    use base64::{Engine, engine::general_purpose::STANDARD};
    use serde_json::{Value, json};
    use sha2::{Digest, Sha256};
    use std::{error::Error, path::PathBuf};
    use weftext_app::{
        client_protocol::{CallKind, WIRE_VERSION},
        local_service::native::{NativeLocalHost, NativeSurface},
        native_assets::NativeAssetPack,
    };

    async fn call(
        host: &NativeLocalHost,
        surface: &NativeSurface,
        kind: CallKind,
        body: Option<Value>,
    ) -> Result<(u16, Value), Box<dyn Error>> {
        let mut wire = serde_json::to_value(surface.binding())?;
        let body = body.as_ref().map(serde_json::to_vec).transpose()?;
        wire["schemaVersion"] = json!(WIRE_VERSION);
        let request_id = uuid::Uuid::new_v4().to_string();
        wire["requestId"] = json!(request_id);
        wire["kind"] = json!(kind);
        wire["bodyBase64"] = json!(STANDARD.encode(body.as_deref().unwrap_or_default()));
        let reply = host
            .dispatch(surface, &serde_json::to_vec(&wire)?)?
            .reply()
            .await?;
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

    pub(crate) async fn run() -> Result<(), Box<dyn Error>> {
        let args: Vec<_> = std::env::args_os().skip(1).collect();
        let [
            enrollment,
            profile,
            policy,
            library,
            ordinary,
            source_digest,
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
        let (status, rendered) = call(
            &host,
            &surface,
            CallKind::Render,
            Some(json!({"sessionId": opened["sessionId"], "source": source, "serial": 1})),
        )
        .await?;
        let html = rendered["html"]
            .as_str()
            .ok_or_else(|| format!("controlled render lacks HTML: {status} {rendered}"))?;
        if status != 200 || !html.contains("Linux service acceptance marker.") {
            return Err("the real broker render did not return the synthetic marker".into());
        }
        host.retire_delivery(&surface)?;
        host.stop_admission_and_drain().await?;
        drop(host);
        let reopened = NativeLocalHost::open_controlled(profile, enrollment, policy, None).await?;
        let second = reopened.issue_surface()?;
        let (status, original) = call(
            &reopened,
            &second,
            CallKind::Open,
            Some(json!({"path": path, "root": library})),
        )
        .await?;
        if status != 200 || original["source"] != source {
            return Err("the same profile did not reopen with the original author bytes".into());
        }
        reopened.retire_delivery(&second)?;
        reopened.stop_admission_and_drain().await?;
        println!(
            "{}",
            json!({
                "kind": "weftext-controlled-native-host-qa/v1",
                "rendered": true,
                "sameProfileReopened": true,
                "competingWriterRejected": true,
                "outsideRootRejected": true,
                "sourceSha256": source_digest,
                "renderedHtmlSha256": format!("{:x}", Sha256::digest(html.as_bytes())),
                "assetManifestSha256": pack.manifest_sha256(),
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
