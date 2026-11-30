use super::*;
use weftext_core::CoreError;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(super) struct Request {
    session_id: String,
    resource: String,
    revision: String,
}

/// Collect ordinary authored links to the selected material in admitted, saved notes.
/// Link scanning runs after releasing the Core snapshot.
pub(super) async fn citations(
    State(state): State<AppState>,
    RequestJson(request): RequestJson<Request>,
) -> ApiResult {
    let loc = location(&state, &request.session_id)?;
    let resource = request.resource;
    let expected = resource.clone();
    let (cut, _) = capture_readonly(&state, move |capture| {
        let path = loc.path.to_string_lossy().into_owned();
        let resources = capture.managed_resources(&loc.root, &[path])?;
        let qualified = resources.entries.into_iter().any(|(_, items)| {
            items.is_ok_and(|list| {
                list.iter().any(|r| {
                    r.resource_ref == expected
                        && r.revision.as_deref() == Some(request.revision.as_str())
                        && r.identity_status == "admitted"
                })
            })
        });
        if !qualified {
            return Err(CoreError::new(
                "stalePreview",
                UiMessage::error_api_knowledge_exact_resource_version_unavailable(),
            ));
        }
        capture.admitted_snapshot(&loc.root)
    })
    .await?;
    let result = crate::work::spawn_blocking(move || {
        let mut complete = cut.complete;
        let mut hits = Vec::new();
        let mut bytes_left = 16 * 1024 * 1024;
        let mut edges_left = 20_000usize;
        for file in &cut.files {
            let (Some(bytes),Some(node),Some(workspace)) = (&file.bytes, &file.node_id, &cut.inventory.workspace_id) else { complete = false; continue };
            if bytes.len() > bytes_left || edges_left == 0 { complete = false; break }
            bytes_left -= bytes.len();
            let Ok(source) = std::str::from_utf8(bytes) else { complete = false; continue };
            let scan = knowledge::native_links_bounded(source, edges_left, 1024 * 1024);
            complete &= scan.complete;
            edges_left = edges_left.saturating_sub(scan.links.len());
            let source_hash = std::cell::OnceCell::new();
            for link in scan.links {
                if link.target.split('#').next() != Some(resource.as_str()) { continue }
                if hits.len() == 100 { return json!({"complete":false,"hits":hits}) }
                let label = std::path::Path::new(&file.path).file_stem().unwrap_or_default().to_string_lossy();
                hits.push(json!({"entityKey":format!("weftext-node://{workspace}/{node}"),"sourceHash":source_hash.get_or_init(|| weftext_engine::source_hash(source)),"label":label,
                    "from":link.utf16_from,"to":link.utf16_to,"target":link.target}));
            }
        }
        json!({"complete":complete,"hits":hits})
    }).await.map_err(|_| ApiError::internal(UiMessage::error_api_knowledge_body_snapshot_missing()))?;
    Ok(Json(result))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn pinned_pdf_anchors_check_the_material_revision_and_geometry() {
        let pdf = crate::media_api::ResourceMetadata::Pdf {
            pages: vec![knowledge::PdfPageFacts {
                width: 120.0,
                height: 180.0,
                rotation: 0,
                extraction_id: None,
                extracted_scalars: None,
            }],
        };
        let resolve = |fragment| resource_fragment_metadata(&pdf, Some(fragment), "r1");
        assert_eq!(resolve("page=1&rev=r1&text=2,7")["textRange"]["to"], 7);
        assert_eq!(
            resolve("page=1&rev=r1&rect=2,4,20,30")["rectangle"]["y"],
            4.0
        );
        assert_eq!(resolve("page=1")["pageIndex"], 0);
        for invalid in [
            "page=1&rev=r2",
            "page=1&rev=r1&rect=119,0,2,8",
            "page=1&rev=r1&text=7,2",
            "page=1&rev=r1&rect=NaN,1,2,3",
        ] {
            assert_eq!(resolve(invalid)["status"], "unavailable");
        }
    }
}
