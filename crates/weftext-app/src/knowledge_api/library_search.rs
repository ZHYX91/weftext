//! Bounded, explicit full-library search. The inventory owns source admission and
//! the annotation ledger owns review text. No background job opens note sessions.
use super::*;
use crate::media_api::source_matches::find_hits;

const NOTE_LIMIT: usize = 48;
const HIT_LIMIT: usize = 80;
const BYTE_LIMIT: usize = 16 * 1024 * 1024;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(super) struct Request {
    root: PathBuf,
    needle: String,
    after: Option<String>,
}

pub(super) async fn search(
    State(state): State<AppState>,
    RequestJson(request): RequestJson<Request>,
) -> ApiResult {
    if request.needle.trim().is_empty()
        || request.needle.len() > 2048
        || request
            .after
            .as_ref()
            .is_some_and(|n| n.is_empty() || n.len() > 128)
    {
        return Err(ApiError::bad(UiMessage::query_hit_invalid_needle()));
    }
    let ((cut, annotations, complete, next), _evidence) =
        capture_readonly(&state, move |capture| {
            let mut cut = capture.admitted_snapshot(&request.root)?;
            let mut complete = cut.complete && cut.files.iter().all(|file| file.node_id.is_some());
            cut.files.retain(|file| {
                file.node_id
                    .as_ref()
                    .is_some_and(|id| request.after.as_ref().is_none_or(|after| id > after))
            });
            cut.files.sort_by(|a, b| a.node_id.cmp(&b.node_id));
            let more = cut.files.len() > NOTE_LIMIT;
            cut.files.truncate(NOTE_LIMIT);
            let next = more
                .then(|| cut.files.last().and_then(|file| file.node_id.clone()))
                .flatten();
            let paths: Vec<_> = cut
                .files
                .iter()
                .take(NOTE_LIMIT)
                .filter_map(|f| {
                    Path::new(&f.path).parent().map(|p| {
                        p.join("weftext.annotations.json")
                            .to_string_lossy()
                            .into_owned()
                    })
                })
                .collect::<BTreeSet<_>>()
                .into_iter()
                .collect();
            let mut annotations = BTreeMap::new();
            let mut bytes_left = BYTE_LIMIT;
            for group in paths.chunks(32) {
                match capture.read_snapshot(&request.root, group) {
                    Ok(set) => {
                        complete &= set.complete;
                        for side in set.files {
                            if let Some(bytes) = side.bytes {
                                if bytes.len() > bytes_left {
                                    complete = false;
                                    continue;
                                }
                                bytes_left -= bytes.len();
                                annotations.insert(side.path, bytes);
                            }
                        }
                    }
                    Err(_) => complete = false,
                }
            }
            Ok((cut, annotations, complete, next))
        })
        .await?;
    let needle = request.needle;
    let result = crate::work::spawn_blocking(move || {
        collect_hits(cut, annotations, complete, &needle, next)
    })
    .await
    .map_err(|_| ApiError::internal(UiMessage::error_api_knowledge_body_snapshot_missing()))??;
    Ok(Json(result))
}
fn collect_hits(
    cut: weftext_core::AdmittedSnapshot,
    annotations: BTreeMap<String, Vec<u8>>,
    mut complete: bool,
    needle: &str,
    next: Option<String>,
) -> Result<Value, ApiError> {
    let workspace =
        cut.inventory.workspace_id.as_deref().ok_or_else(|| {
            ApiError::bad(UiMessage::error_api_knowledge_admitted_library_required())
        })?;
    let schema = cut
        .schema
        .as_ref()
        .map(crate::data_api::knowledge_schema_from_snapshot)
        .transpose()?
        .map(|s| s.0);
    let entries: BTreeMap<_, _> = cut
        .inventory
        .entries
        .iter()
        .filter(|e| e.identity_status == "admitted")
        .map(|e| (e.path.as_str(), e))
        .collect();
    let mut hits = Vec::new();
    let mut bytes_left = BYTE_LIMIT;
    for (index, file) in cut.files.iter().take(NOTE_LIMIT).enumerate() {
        let (Some(entry), Some(node), Some(bytes)) = (
            entries.get(file.path.as_str()),
            file.node_id.as_ref(),
            file.bytes.as_deref(),
        ) else {
            complete = false;
            continue;
        };
        if bytes.len() > bytes_left {
            if bytes.len() <= BYTE_LIMIT && index > 0 {
                let previous = cut.files[index - 1].node_id.as_deref();
                return Ok(json!({"complete":complete,"hits":hits,"next":previous}));
            }
            complete = false;
            continue;
        }
        bytes_left -= bytes.len();
        let Ok(source) = std::str::from_utf8(bytes) else {
            complete = false;
            continue;
        };
        let key = format!("weftext-node://{workspace}/{node}");
        let title = entry.title.as_deref().unwrap_or(&entry.name);
        let hash = std::cell::OnceCell::new();
        // A node cursor can only resume between notes. If the page fills within
        // a note, return that whole note on the next page.
        let note_start = hits.len();
        let finish_page = |mut hits: Vec<Value>, complete: bool| {
            if note_start > 0 {
                hits.truncate(note_start);
                let previous = cut.files[index - 1].node_id.as_deref();
                json!({"complete":complete,"hits":hits,"next":previous})
            } else {
                // One note alone exceeded the hit budget.
                json!({"complete":false,"hits":hits,"next":node})
            }
        };
        let mut push = |kind: &str,
                        prefix: &str,
                        suffix: &str,
                        range: Option<(usize, usize)>,
                        annotation: Option<&str>| {
            if hits.len() == HIT_LIMIT {
                return false;
            }
            hits.push(json!({"kind":kind,"title":title,"entityKey":key,"sourceHash":hash.get_or_init(||weftext_engine::source_hash(source)),
                    "prefix":prefix,"suffix":suffix,"from":range.map(|r|r.0),"to":range.map(|r|r.1),"annotation":annotation}));
            true
        };
        let (matches, limited) = find_hits(source, needle, 20);
        complete &= !limited;
        let mut title_found = false;
        if !matches.is_empty() {
            let editor = weftext_engine::inspect_editor(source);
            let projection = schema.as_ref().map(|s| weftext_data::project(source, s));
            for h in matches {
                let at = h.byte_from;
                let end = at + needle.len();
                let within = |r: &weftext_engine::SourceRange| r.from <= at && end <= r.to;
                let kind = if editor.title.range.as_ref().is_some_and(within) {
                    title_found = true;
                    "title"
                } else if editor
                    .structures
                    .iter()
                    .any(|s| s.kind == "heading" && within(&s.range))
                {
                    "heading"
                } else if projection.as_ref().is_some_and(|p| {
                    p.fields
                        .iter()
                        .filter_map(|f| f.source_range.as_ref())
                        .chain(p.unknown_fields.iter().map(|f| &f.range))
                        .any(|r| r.from <= at && end <= r.to)
                }) {
                    "field"
                } else {
                    "body"
                };
                if !push(kind, h.prefix, h.suffix, Some((h.from, h.to)), None) {
                    return Ok(finish_page(hits, complete));
                }
            }
        }
        if !title_found
            && let Some(h) = find_hits(title, needle, 1).0.first()
            && !push("title", h.prefix, h.suffix, None, None)
        {
            return Ok(finish_page(hits, complete));
        }
        let sidecar = annotations_path(Path::new(&entry.path))?;
        if let Some(data) = annotations.get(&sidecar) {
            let Ok(ledger) = knowledge::decode_annotations(data) else {
                complete = false;
                continue;
            };
            for record in &ledger.records {
                if let Some(h) = find_hits(&record.body, needle, 1).0.first() {
                    let range = record
                        .target
                        .anchor()
                        .filter(|a| {
                            a.node.workspace_id == workspace
                                && a.node.node_id == *node
                                && Some(&a.revision_id) == file.revision.as_ref()
                                && a.source_range.verify(source)
                        })
                        .map(|a| (a.source_range.utf16_from, a.source_range.utf16_to));
                    if !push(
                        "annotation",
                        h.prefix,
                        h.suffix,
                        range,
                        Some(&record.annotation_id),
                    ) {
                        return Ok(finish_page(hits, complete));
                    }
                }
            }
        }
    }
    Ok(json!({"complete":complete,"hits":hits,"next":next}))
}

#[cfg(test)]
mod tests {
    use super::*;
    use weftext_core::{AdmittedSnapshot, Inventory, InventoryEntry};

    fn search_fixture() -> (AdmittedSnapshot, BTreeMap<String, Vec<u8>>) {
        let root = std::env::temp_dir().join("library-search-fixture");
        let path = root
            .join("Paper")
            .join("Paper.typ")
            .to_string_lossy()
            .into_owned();
        let source = "#metadata((id: \"d405c106-8c3a-4db9-a37f-b3f48358e699\", types: (\"task\",), status: \"open\")) <weftext>\n#set document(title: [open title])\n#title()\n\n= open heading\n\n😀 open body";
        let file = SnapshotFile {
            path: path.clone(),
            bytes: Some(source.as_bytes().to_vec()),
            node_id: Some("note".into()),
            revision: Some("r1".into()),
            created: None,
            modified: None,
            kind: "managed".into(),
            currentness: "current".into(),
            base_id: "disposable".into(),
        };
        let schema = SnapshotFile {
            bytes: None,
            ..file.clone()
        };
        let entry = InventoryEntry {
            path: path.clone(),
            relative_path: "Paper/Paper.typ".into(),
            parent_path: root.to_string_lossy().into_owned(),
            name: "Paper".into(),
            kind: "node".into(),
            node_id: file.node_id.clone(),
            identity_status: "admitted".into(),
            title: Some("open title".into()),
            excerpt: None,
            source: None,
        };
        let cut = AdmittedSnapshot {
            cut_id: "cut".into(),
            membership_ids: vec![],
            inventory: Inventory {
                root: root.to_string_lossy().into_owned(),
                workspace_id: Some("ws".into()),
                status: "admitted".into(),
                entries: vec![entry],
                warnings: vec![],
                complete: true,
            },
            files: vec![file],
            schema: Some(schema),
            tags: None,
            complete: true,
            warnings: vec![],
            raw_complete: true,
            raw_pending: 0,
        };
        let annotation = json!({"version":1,"annotations":[{"annotationId":"a1","attribution":"reader","createdAt":"2026-03-11","purpose":"comment","body":"open review","reviewState":"open","target":{"kind":"wholeDocument","node":{"workspaceId":"ws","nodeId":"note"}}}]});
        let annotations = [(
            annotations_path(Path::new(&path)).unwrap(),
            serde_json::to_vec(&annotation).unwrap(),
        )]
        .into_iter()
        .collect();
        (cut, annotations)
    }

    #[test]
    fn a_page_break_replays_the_entire_unfinished_note() {
        let (mut cut, _) = search_fixture();
        let mut file = cut.files.pop().unwrap();
        let mut entry = cut.inventory.entries.pop().unwrap();
        for n in 1..=6 {
            let id = format!("n{n}");
            let path = format!("{}/{id}/{id}.typ", cut.inventory.root);
            file.node_id = Some(id.clone());
            file.path = path.clone();
            file.bytes = Some("sample ".repeat(17).into_bytes());
            entry.node_id = Some(id);
            entry.path = path;
            cut.files.push(file.clone());
            cut.inventory.entries.push(entry.clone());
        }
        let first = collect_hits(cut.clone(), BTreeMap::new(), true, "sample", None).unwrap();
        assert_eq!(first["complete"], true);
        assert_eq!(first["hits"].as_array().unwrap().len(), 68);
        let cursor = first["next"].as_str().unwrap();
        assert_eq!(cursor, "n4");
        cut.files.retain(|f| f.node_id.as_deref().unwrap() > cursor);
        let second = collect_hits(cut, BTreeMap::new(), true, "sample", None).unwrap();
        assert!(second["next"].is_null());
        assert_eq!(second["hits"].as_array().unwrap().len(), 34);
        assert_eq!(second["hits"][0]["entityKey"], "weftext-node://ws/n5");
    }

    #[test]
    fn saved_sources_and_review_ledgers_keep_their_own_coordinates() {
        let (cut, annotations) = search_fixture();
        let source = String::from_utf8(cut.files[0].bytes.clone().unwrap()).unwrap();
        let result = collect_hits(cut, annotations, true, "open", None).unwrap();
        assert_eq!(result["complete"], true);
        let hits = result["hits"].as_array().unwrap();
        assert_eq!(
            hits.iter()
                .map(|h| h["kind"].as_str().unwrap())
                .collect::<BTreeSet<_>>(),
            ["annotation", "body", "field", "heading", "title"]
                .into_iter()
                .collect()
        );
        for hit in hits {
            assert_eq!(hit["entityKey"], "weftext-node://ws/note");
            assert_eq!(hit["sourceHash"], weftext_engine::source_hash(&source));
            if hit["kind"] == "annotation" {
                assert!(hit["from"].is_null());
                assert_eq!(hit["annotation"], "a1");
            } else {
                let a = hit["from"].as_u64().unwrap() as usize;
                let b = hit["to"].as_u64().unwrap() as usize;
                assert_eq!(
                    String::from_utf16(&source.encode_utf16().collect::<Vec<_>>()[a..b]).unwrap(),
                    "open"
                );
            }
        }
    }
}
