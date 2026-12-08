use super::*;
use weftext_core::CoreError;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(super) struct Request {
    session_id: String,
    resource: String,
    revision: String,
    page_index: Option<usize>,
}

/// Collect ordinary authored links to the selected material in admitted, saved notes.
/// Link scanning runs after releasing the Core snapshot.
pub(super) async fn citations(
    State(state): State<AppState>,
    RequestJson(request): RequestJson<Request>,
) -> ApiResult {
    let loc = location(&state, &request.session_id)?;
    let page_index = request.page_index;
    let ((cut, resource), _) = capture_readonly(&state, move |capture| {
        let path = loc.path.to_string_lossy().into_owned();
        let resources = capture.managed_resources(&loc.root, &[path])?;
        let resource = resources
            .entries
            .into_iter()
            .filter_map(|(_, items)| items.ok())
            .flatten()
            .find(|r| {
                r.resource_ref == request.resource
                    && r.revision.as_deref() == Some(request.revision.as_str())
                    && r.identity_status == "admitted"
            })
            .ok_or_else(|| {
                CoreError::new(
                    "stalePreview",
                    UiMessage::error_api_knowledge_exact_resource_version_unavailable(),
                )
            })?;
        Ok((capture.admitted_snapshot(&loc.root)?, resource))
    })
    .await?;
    let result = crate::work::spawn_blocking(move || -> Result<Value, ApiError> {
        let metadata = crate::media_api::metadata_from_bytes(&resource.bytes);
        let snapshot = knowledge::ResourceSnapshot {
            key: resource.resource_ref,
            path: file_url(&resource.path)?,
            revision_id: resource.revision.unwrap_or_default(),
        };
        Ok(collect_citations(cut, &snapshot, &metadata, page_index))
    })
    .await
    .map_err(|_| ApiError::internal(UiMessage::error_api_knowledge_body_snapshot_missing()))??;
    Ok(Json(result))
}
fn collect_citations(
    cut: weftext_core::AdmittedSnapshot,
    resource: &knowledge::ResourceSnapshot,
    metadata: &crate::media_api::ResourceMetadata,
    page_index: Option<usize>,
) -> Value {
    let mut complete = cut.complete;
    let entries: BTreeMap<_, _> = cut
        .inventory
        .entries
        .iter()
        .filter(|entry| entry.identity_status == "admitted")
        .map(|entry| (entry.path.as_str(), entry))
        .collect();
    let mut nodes = Vec::new();
    let mut bytes_left = 16 * 1024 * 1024;
    for file in &cut.files {
        let (Some(bytes), Some(node), Some(workspace), Some(entry)) = (
            &file.bytes,
            &file.node_id,
            &cut.inventory.workspace_id,
            entries.get(file.path.as_str()),
        ) else {
            complete = false;
            continue;
        };
        if entry.node_id.as_ref() != Some(node) {
            complete = false;
            continue;
        }
        if bytes.len() > bytes_left {
            complete = false;
            break;
        }
        bytes_left -= bytes.len();
        let (Ok(source), Ok(path)) = (String::from_utf8(bytes.clone()), file_url(&file.path))
        else {
            complete = false;
            continue;
        };
        nodes.push(knowledge::NodeSnapshot {
            owner: knowledge::NodeRef {
                workspace_id: workspace.clone(),
                node_id: node.clone(),
            },
            path,
            library_path: entry.relative_path.clone(),
            revision_id: file.revision.clone().unwrap_or_default(),
            source,
            title: Some(
                Path::new(&file.path)
                    .file_stem()
                    .unwrap_or_default()
                    .to_string_lossy()
                    .into_owned(),
            ),
            aliases: vec![],
            labels: vec![],
            labels_complete: false,
        });
    }
    let inventory = knowledge::InventorySnapshot {
        generation: cut.cut_id,
        // Only the selected resource is loaded. An unmatched address is not
        // evidence that another resource is absent from the library.
        coverage: knowledge::Coverage::Partial,
        nodes,
        resources: vec![resource.clone()],
    };
    let resolver = knowledge::LinkResolver::new(&inventory);
    let mut hits = Vec::new();
    let mut edges_left = 20_000usize;
    for node in &inventory.nodes {
        if edges_left == 0 {
            complete = false;
            break;
        }
        let source = node.source.as_str();
        let scan = knowledge::native_links_bounded(source, edges_left, 1024 * 1024);
        complete &= scan.complete;
        edges_left = edges_left.saturating_sub(scan.links.len());
        let source_hash = std::cell::OnceCell::new();
        for link in scan.links {
            let resolution = resolver.resolve(&link.target, node);
            if resolution.resource.as_deref() != Some(resource.key.as_str()) {
                continue;
            }
            let location = if let Some(index) = page_index {
                let location = resource_fragment_metadata(
                    metadata,
                    resolution.fragment.as_deref(),
                    &resource.revision_id,
                );
                if location["status"] != "found" || location["pageIndex"] != index {
                    continue;
                }
                Some(location)
            } else {
                None
            };
            if hits.len() == 100 {
                return json!({"complete":false,"hits":hits});
            }
            let start = source[..link.from]
                .char_indices()
                .rev()
                .nth(25)
                .map_or(0, |(i, _)| i);
            let end = source[link.to..]
                .char_indices()
                .nth(42)
                .map_or(source.len(), |(i, _)| link.to + i);
            let excerpt = format!(
                "{} … {}",
                source[start..link.from].trim(),
                source[link.to..end].trim()
            );
            hits.push(json!({"entityKey":format!("weftext-node://{}/{}",node.owner.workspace_id,node.owner.node_id),"sourceHash":source_hash.get_or_init(|| weftext_engine::source_hash(source)),"label":node.title,
                    "excerpt":excerpt,"from":link.utf16_from,"to":link.utf16_to,"target":link.target,"location":location}));
        }
    }
    json!({"complete":complete,"hits":hits})
}

#[cfg(test)]
mod tests {
    use super::*;

    const WORKSPACE: &str = "11111111-1111-4111-8111-111111111111";
    const NOTE: &str = "22222222-2222-4222-8222-222222222222";

    fn resource_snapshot() -> knowledge::ResourceSnapshot {
        let path = std::env::temp_dir()
            .join("resource-citations-fixture")
            .join("Paper")
            .join("evidence file.pdf");
        knowledge::ResourceSnapshot {
            key: format!("weftext-resource://{WORKSPACE}/33333333-3333-4333-8333-333333333333"),
            path: file_url(&path.to_string_lossy()).unwrap(),
            revision_id: "r1".into(),
        }
    }

    fn pdf_metadata() -> crate::media_api::ResourceMetadata {
        crate::media_api::ResourceMetadata::Pdf {
            pages: vec![knowledge::PdfPageFacts {
                width: 120.0,
                height: 180.0,
                rotation: 0,
                extraction_id: None,
                extracted_scalars: None,
            }],
        }
    }

    fn source_cut(source: &str) -> weftext_core::AdmittedSnapshot {
        let root = std::env::temp_dir().join("resource-citations-fixture");
        let path = root
            .join("Paper")
            .join("Paper.typ")
            .to_string_lossy()
            .into_owned();
        weftext_core::AdmittedSnapshot {
            cut_id: "cut".into(),
            membership_ids: vec![NOTE.into()],
            inventory: weftext_core::Inventory {
                root: root.to_string_lossy().into_owned(),
                workspace_id: Some(WORKSPACE.into()),
                status: "admitted".into(),
                entries: vec![weftext_core::InventoryEntry {
                    path: path.clone(),
                    relative_path: "Paper/Paper.typ".into(),
                    name: "Paper.typ".into(),
                    parent_path: root.join("Paper").to_string_lossy().into_owned(),
                    kind: "node".into(),
                    node_id: Some(NOTE.into()),
                    identity_status: "admitted".into(),
                    title: None,
                    excerpt: None,
                    source: None,
                }],
                warnings: vec![],
                complete: true,
            },
            files: vec![SnapshotFile {
                path,
                bytes: Some(source.as_bytes().to_vec()),
                node_id: Some(NOTE.into()),
                revision: Some("source-r1".into()),
                created: None,
                modified: None,
                kind: "managed".into(),
                currentness: "current".into(),
                base_id: "disposable".into(),
            }],
            schema: None,
            tags: None,
            complete: true,
            warnings: vec![],
            raw_complete: true,
            raw_pending: 0,
        }
    }

    #[test]
    fn page_citations_require_the_same_resolvable_anchor_as_navigation() {
        let resource = resource_snapshot();
        let valid = [
            "page=1",
            "page=1&rev=r1",
            "page=1&rev=r1&text=2,7",
            "page=1&rev=r1&text=8,12",
            "page=1&rev=r1&rect=2,4,20,30",
        ];
        let invalid = [
            "page=2",
            "page=1&rev=r2",
            "page=+1",
            "page=1&unknown=value",
            "page=1&rev=r1&text=7,2",
            "page=1&rev=r1&rect=119,0,2,8",
            "page=1&rev=r1&rect=NaN,1,2,3",
            "page=1&rev=r1&text=2,7&extra=value",
        ];
        let targets: Vec<_> = valid
            .iter()
            .chain(&invalid)
            .map(|fragment| format!("{}#{fragment}", resource.key))
            .collect();
        let source = format!(
            "😀引文\n{}",
            targets
                .iter()
                .enumerate()
                .map(|(index, target)| format!("#link({target:?})[Citation {index}]"))
                .collect::<Vec<_>>()
                .join("\n")
        );
        let result = collect_citations(source_cut(&source), &resource, &pdf_metadata(), Some(0));
        assert_eq!(result["complete"], true);
        let hits = result["hits"].as_array().unwrap();
        assert_eq!(
            hits.iter()
                .map(|hit| hit["target"].as_str().unwrap())
                .collect::<Vec<_>>(),
            targets[..valid.len()]
                .iter()
                .map(String::as_str)
                .collect::<Vec<_>>()
        );
        let units: Vec<_> = source.encode_utf16().collect();
        assert!(hits[0]["location"].get("textRange").is_none());
        assert_eq!(hits[2]["location"]["textRange"], json!({"from":2,"to":7}));
        assert_eq!(hits[3]["location"]["textRange"], json!({"from":8,"to":12}));
        for hit in hits {
            assert_eq!(
                hit["entityKey"],
                format!("weftext-node://{WORKSPACE}/{NOTE}")
            );
            assert_eq!(hit["sourceHash"], weftext_engine::source_hash(&source));
            assert_eq!(hit["label"], "Paper");
            let from = hit["from"].as_u64().unwrap() as usize;
            let to = hit["to"].as_u64().unwrap() as usize;
            let selected = String::from_utf16(&units[from..to]).unwrap();
            assert!(selected.contains(hit["target"].as_str().unwrap()));
        }
        let absent_page =
            collect_citations(source_cut(&source), &resource, &pdf_metadata(), Some(1));
        assert_eq!(absent_page["complete"], true);
        assert_eq!(absent_page["hits"], json!([]));
    }

    #[test]
    fn resource_citations_use_native_address_forms_and_decode_fragments_once() {
        let resource = resource_snapshot();
        let valid = [
            format!("{}#page%3D1%26rev%3Dr1", resource.key),
            format!("{}#page=1", resource.key.to_uppercase()),
            "evidence%20file.pdf#page=1".to_owned(),
            format!("weftext-workspace://{WORKSPACE}/Paper/evidence%20file.pdf#page=1"),
            format!("{}#page=1", resource.path),
        ];
        let invalid = [
            format!("{}#page%253D1", resource.key),
            format!("{}#page%3D1%", resource.key),
            format!("{}#page=1#extra", resource.key),
            format!(
                "{}#page=1",
                resource
                    .key
                    .replace(WORKSPACE, "99999999-9999-4999-8999-999999999999")
            ),
        ];
        let source = valid
            .iter()
            .chain(&invalid)
            .map(|target| format!("#link({target:?})[Citation]"))
            .collect::<Vec<_>>()
            .join("\n");
        let result = collect_citations(source_cut(&source), &resource, &pdf_metadata(), Some(0));
        assert_eq!(result["complete"], true);
        assert_eq!(
            result["hits"]
                .as_array()
                .unwrap()
                .iter()
                .map(|hit| hit["target"].as_str().unwrap())
                .collect::<Vec<_>>(),
            valid.iter().map(String::as_str).collect::<Vec<_>>()
        );
    }

    #[test]
    fn pinned_pdf_anchors_check_the_material_revision_and_geometry() {
        let pdf = pdf_metadata();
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
