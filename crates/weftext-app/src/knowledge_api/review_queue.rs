//! Local library review inbox. Read annotation files only for admitted notes.
//! Opening an item resolves the live node and discussion again in the editor.
use super::*;

const NOTES_PER_PAGE: usize = 16;
const ITEMS_PER_PAGE: usize = 40;
const BYTE_BUDGET: usize = 16 * 1024 * 1024;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(super) struct Request {
    root: PathBuf,
    workspace_id: String,
    after: Option<Cursor>,
    #[serde(default)]
    include_pdf_materials: bool,
}

#[derive(Deserialize, serde::Serialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct Cursor {
    node_id: String,
    annotation_id: Option<String>,
}

struct NoteLedger {
    node_id: String,
    source_path: String,
    title: String,
    bytes: Option<Vec<u8>>,
    after: Option<String>,
}

struct PdfCandidate {
    index: usize,
    source_path: String,
    node_id: String,
    target: knowledge::AnnotationTarget,
}

pub(super) async fn read(
    State(state): State<AppState>,
    RequestJson(req): RequestJson<Request>,
) -> ApiResult {
    let expected = req.workspace_id;
    let after = req.after;
    let include_pdf_materials = req.include_pdf_materials;
    let root = req.root.clone();
    let ((inventory, files, more, complete), _evidence) =
        capture_readonly(&state, move |capture| {
            let inventory = capture.core.inventory(&req.root)?;
            let mut complete = inventory.complete;
            let mut notes: Vec<_> = inventory
                .entries
                .iter()
                .filter_map(|entry| {
                    let id = entry.node_id.as_deref()?;
                    (entry.kind == "node"
                        && entry.identity_status == "admitted"
                        && after.as_ref().is_none_or(|cursor| {
                            id > cursor.node_id.as_str()
                                || id == cursor.node_id && cursor.annotation_id.is_some()
                        }))
                    .then_some((id, entry))
                })
                .collect();
            notes.sort_unstable_by_key(|(id, _)| *id);
            let mut more = notes.len() > NOTES_PER_PAGE;
            let mut files = Vec::new();
            let mut remaining = BYTE_BUDGET;
            if inventory.workspace_id.as_deref() == Some(expected.as_str()) {
                notes.truncate(NOTES_PER_PAGE);
                'page: for group in notes.chunks(4) {
                    let paths: Vec<_> = group
                        .iter()
                        .filter_map(|(_, entry)| {
                            Path::new(&entry.path).parent().map(|p| {
                                p.join("weftext.annotations.json")
                                    .to_string_lossy()
                                    .into_owned()
                            })
                        })
                        .collect();
                    if paths.len() != group.len() {
                        complete = false;
                    }
                    let mut ledgers = read_ledgers(capture, &req.root, &paths, &mut complete);
                    for (id, entry) in group {
                        let mut bytes = Path::new(&entry.path).parent().and_then(|p| {
                            ledgers.remove(
                                p.join("weftext.annotations.json")
                                    .to_string_lossy()
                                    .as_ref(),
                            )
                        });
                        if let Some(size) = bytes.as_ref().map(Vec::len) {
                            if size > BYTE_BUDGET {
                                complete = false;
                                bytes = None;
                            } else if size > remaining {
                                // Resume at this note on a fresh page.
                                more = true;
                                break 'page;
                            } else {
                                remaining -= size;
                            }
                        }
                        let skip = after
                            .as_ref()
                            .filter(|cursor| cursor.node_id == *id)
                            .and_then(|cursor| cursor.annotation_id.clone());
                        files.push(NoteLedger {
                            node_id: (*id).to_owned(),
                            source_path: entry.path.clone(),
                            title: entry.title.as_ref().unwrap_or(&entry.name).clone(),
                            bytes,
                            after: skip,
                        });
                    }
                }
            }
            Ok((
                inventory.workspace_id.filter(|id| id == &expected),
                files,
                more,
                complete,
            ))
        })
        .await?;
    if inventory.is_none() {
        return Err(ApiError::bad(UiMessage::query_hit_changed()));
    }
    let (mut page, candidates) = crate::work::spawn_blocking(move || {
        collect_page(files, more, complete, include_pdf_materials)
    })
    .await
    .map_err(|_| ApiError::internal(UiMessage::error_api_knowledge_body_snapshot_missing()))?;
    let mut materials_complete = candidates.is_empty();
    if !candidates.is_empty() {
        let expected_materials = candidates.len();
        let paths: Vec<_> = candidates
            .iter()
            .map(|row| row.source_path.clone())
            .collect::<BTreeSet<_>>()
            .into_iter()
            .collect();
        if let Ok((resources, evidence)) = capture_readonly(&state, move |capture| {
            capture.managed_resources(&root, &paths)
        })
        .await
        {
            let budget_exhausted = resources.budget_exhausted;
            let projected = crate::work::spawn_blocking(move || {
                let _evidence = evidence;
                project_pdf_materials(candidates, resources)
            })
            .await;
            if let Ok(projected) = projected {
                materials_complete = !budget_exhausted && projected.len() == expected_materials;
                for (index, material) in projected {
                    page["items"][index]["material"] = material;
                }
            }
        }
    }
    if include_pdf_materials {
        page["materialsComplete"] = json!(materials_complete);
    }
    Ok(Json(page))
}

fn pdf_coordinates(target: &knowledge::AnnotationTarget) -> Option<(&str, &str, u32)> {
    match target {
        knowledge::AnnotationTarget::PdfRegion {
            resource,
            revision_id,
            page_index,
            ..
        }
        | knowledge::AnnotationTarget::PdfTextRange {
            resource,
            revision_id,
            page_index,
            ..
        } => Some((resource, revision_id, *page_index)),
        _ => None,
    }
}

fn project_pdf_materials(
    candidates: Vec<PdfCandidate>,
    batch: weftext_core::ManagedResourceSnapshotBatch,
) -> Vec<(usize, Value)> {
    let wanted: BTreeSet<_> = candidates
        .iter()
        .filter_map(|row| {
            let (resource, revision, _) = pdf_coordinates(&row.target)?;
            Some((row.node_id.as_str(), resource, revision))
        })
        .collect();
    let mut facts = BTreeMap::new();
    for resource in batch
        .entries
        .into_iter()
        .filter_map(|(_, entries)| entries.ok())
        .flatten()
    {
        let Some(revision) = resource.revision.as_deref() else {
            continue;
        };
        if resource.identity_status != "admitted"
            || !wanted.contains(&(
                resource.node_id.as_str(),
                resource.resource_ref.as_str(),
                revision,
            ))
        {
            continue;
        }
        let Some(name) = Path::new(&resource.path)
            .file_name()
            .and_then(|name| name.to_str())
        else {
            continue;
        };
        facts
            .entry((
                resource.node_id,
                resource.resource_ref.clone(),
                revision.to_owned(),
            ))
            .or_insert_with(|| {
                let metadata = crate::media_api::metadata_from_bytes(&resource.bytes);
                crate::media_api::metadata_facts(&metadata, &resource.resource_ref, revision)
                    .map(|proof| (name.to_owned(), proof))
            });
    }
    candidates
        .into_iter()
        .filter_map(|row| {
            let (resource, revision, _) = pdf_coordinates(&row.target)?;
            let (name, proof) = facts
                .get(&(row.node_id, resource.to_owned(), revision.to_owned()))?
                .as_ref()?;
            Some((row.index, pdf_material(&row.target, name, proof)?))
        })
        .collect()
}

fn pdf_material(
    target: &knowledge::AnnotationTarget,
    name: &str,
    proof: &knowledge::ResourceFacts,
) -> Option<Value> {
    let (resource, revision, page_index) = pdf_coordinates(target)?;
    knowledge::validate_resource_target(target, proof).ok()?;
    Some(json!({"resource":resource,"revision":revision,"pageIndex":page_index,"name":name}))
}

/// Missing optional ledgers have no bytes. Isolate a failed batch so one
/// inaccessible sidecar cannot hide readable discussions in neighboring notes.
fn read_ledgers(
    capture: &mut crate::readonly_evidence::ReadonlyCapture<'_>,
    root: &Path,
    paths: &[String],
    complete: &mut bool,
) -> BTreeMap<String, Vec<u8>> {
    if paths.is_empty() {
        return BTreeMap::new();
    }
    match capture.read_snapshot(root, paths) {
        Ok(set) => {
            *complete &= set.complete;
            set.files
                .into_iter()
                .filter_map(|file| file.bytes.map(|bytes| (file.path, bytes)))
                .collect()
        }
        Err(_) if paths.len() > 1 => {
            let (left, right) = paths.split_at(paths.len() / 2);
            let mut files = read_ledgers(capture, root, left, complete);
            files.extend(read_ledgers(capture, root, right, complete));
            files
        }
        Err(_) => {
            *complete = false;
            BTreeMap::new()
        }
    }
}

fn collect_page(
    files: Vec<NoteLedger>,
    more: bool,
    mut complete: bool,
    include_pdf_materials: bool,
) -> (Value, Vec<PdfCandidate>) {
    let mut items = Vec::new();
    let mut candidates = Vec::new();
    let mut next = None;
    for NoteLedger {
        node_id,
        source_path,
        title,
        bytes,
        after: skip,
    } in files
    {
        if let Some(bytes) = bytes {
            match knowledge::decode_annotations(&bytes) {
                Ok(ledger) => {
                    let mut threads: Vec<_> = ledger
                        .records
                        .iter()
                        .filter_map(|record| {
                            let kind = pending_kind(record)?;
                            skip.as_ref()
                                .is_none_or(|id| record.annotation_id > *id)
                                .then_some((record, kind))
                        })
                        .collect();
                    threads
                        .sort_unstable_by(|(a, _), (b, _)| a.annotation_id.cmp(&b.annotation_id));
                    for (record, kind) in threads {
                        if items.len() == ITEMS_PER_PAGE {
                            return (
                                json!({"items":items,"complete":complete,"next":next}),
                                candidates,
                            );
                        }
                        if include_pdf_materials && pdf_coordinates(&record.target).is_some() {
                            candidates.push(PdfCandidate {
                                index: items.len(),
                                source_path: source_path.clone(),
                                node_id: node_id.clone(),
                                target: record.target.clone(),
                            });
                        }
                        items.push(json!({"nodeId":node_id,"note":title,"id":record.annotation_id,
                            "excerpt":record.body.chars().take(120).collect::<String>(), "kind":kind}));
                        next = Some(Cursor {
                            node_id: node_id.clone(),
                            annotation_id: Some(record.annotation_id.clone()),
                        });
                    }
                }
                Err(_) => complete = false,
            }
        }
        next = Some(Cursor {
            node_id,
            annotation_id: None,
        });
    }
    (
        json!({"items":items,"complete":complete,"next":if more { next } else { None }}),
        candidates,
    )
}

fn pending_kind(record: &knowledge::AnnotationRecord) -> Option<&'static str> {
    if record.reply_to.is_some() {
        return None;
    }
    if record.purpose == "suggestion"
        && record
            .suggestion
            .as_ref()
            .is_some_and(|s| s.state == "pending")
    {
        Some("suggestion")
    } else if record.review_state == "open" {
        Some("discussion")
    } else {
        None
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn thread(id: &str, state: &str) -> Value {
        json!({"annotationId":id,"attribution":"editor","createdAt":"2026-11-30","purpose":"comment",
            "body":"Please review","reviewState":state,"target":{"kind":"wholeDocument","node":{"workspaceId":"ws","nodeId":"n"}}})
    }
    fn note(records: &[Value], after: Option<&str>) -> NoteLedger {
        NoteLedger {
            node_id: "n".into(),
            source_path: "n/n.typ".into(),
            title: "Research".into(),
            bytes: Some(serde_json::to_vec(&json!({"version":1,"annotations":records})).unwrap()),
            after: after.map(str::to_owned),
        }
    }

    #[test]
    fn pending_suggestions_and_open_threads_appear_once_without_resolved_comments_or_replies() {
        let mut reply = thread("reply", "open");
        reply["replyTo"] = json!("open");
        let mut suggestion = thread("suggestion", "resolved");
        suggestion["purpose"] = json!("suggestion");
        suggestion["suggestion"] =
            json!({"replacement":"new","state":"pending","confirmedRevision":"r1"});
        let rows = [
            thread("open", "open"),
            thread("done", "resolved"),
            reply,
            suggestion,
        ];
        let (page, candidates) = collect_page(vec![note(&rows, None)], false, true, false);
        assert!(candidates.is_empty());
        let items = page["items"].as_array().unwrap();
        assert_eq!(items.len(), 2);
        assert_eq!(items[0]["id"], "open");
        assert_eq!(items[1]["kind"], "suggestion");
        assert_eq!(page["complete"], true);
    }

    #[test]
    fn continuation_preserves_more_threads_in_the_same_note_and_reports_unreadable_files() {
        let rows: Vec<_> = (0..43)
            .rev()
            .map(|i| thread(&format!("t{i:02}"), "open"))
            .collect();
        let (first, _) = collect_page(vec![note(&rows, None)], false, true, false);
        assert_eq!(first["items"].as_array().unwrap().len(), ITEMS_PER_PAGE);
        assert_eq!(first["next"], json!({"nodeId":"n","annotationId":"t39"}));
        let mut damaged = note(&[], None);
        damaged.bytes = Some(b"broken".to_vec());
        let (last, _) = collect_page(vec![note(&rows, Some("t39")), damaged], false, true, false);
        assert_eq!(last["items"].as_array().unwrap().len(), 3);
        assert_eq!(last["items"][0]["id"], "t40");
        assert!(last["next"].is_null());
        assert_eq!(last["complete"], false);
    }

    #[test]
    fn pdf_targets_are_qualified_only_on_request_against_the_exact_resource_revision_and_page() {
        let reference = "weftext-resource://ws/pdf";
        let mut pdf = thread("pdf", "open");
        pdf["target"] = json!({"kind":"pdfRegion","resource":reference,"revisionId":"r1","pageIndex":1,
            "pageWidth":120.0,"pageHeight":180.0,"rotation":0,"rect":{"x":10.0,"y":20.0,"width":20.0,"height":30.0}});
        let rows = [pdf, thread("text", "open")];
        let (plain, candidates) = collect_page(vec![note(&rows, None)], false, true, false);
        assert!(candidates.is_empty());
        let (enriched, candidates) = collect_page(vec![note(&rows, None)], false, true, true);
        assert_eq!(
            plain, enriched,
            "unqualified metadata never enters the wire"
        );
        assert_eq!(candidates.len(), 1);
        let supplied = &candidates[0].target;
        let page = knowledge::PdfPageFacts {
            width: 120.0,
            height: 180.0,
            rotation: 0,
            extraction_id: None,
            extracted_scalars: None,
        };
        let facts = |resource: &str, revision: &str, pages| knowledge::ResourceFacts::Pdf {
            resource: resource.into(),
            revision_id: revision.into(),
            pages,
        };
        assert_eq!(
            pdf_material(
                supplied,
                "Manual.pdf",
                &facts(reference, "r1", vec![page.clone(), page.clone()])
            ),
            Some(json!({"resource":reference,"revision":"r1","pageIndex":1,"name":"Manual.pdf"}))
        );
        assert!(
            pdf_material(
                supplied,
                "Manual.pdf",
                &facts(reference, "r2", vec![page.clone(), page.clone()])
            )
            .is_none()
        );
        assert!(
            pdf_material(
                supplied,
                "Manual.pdf",
                &facts(
                    "weftext-resource://ws/replacement",
                    "r1",
                    vec![page.clone(), page.clone()]
                )
            )
            .is_none()
        );
        assert!(
            pdf_material(supplied, "Manual.pdf", &facts(reference, "r1", vec![page])).is_none()
        );
    }
}
