//! Bounded search of saved sources and their independent review ledgers.
use super::*;
use crate::media_api::source_matches::find_hits;
use std::sync::{
    Arc,
    atomic::{AtomicBool, Ordering},
};
use weftext_core::{CoreError, LibrarySearchNote, LibrarySearchPage};

const HIT_LIMIT: usize = 80;

#[derive(Default)]
struct SearchStop(Arc<AtomicBool>);

impl Drop for SearchStop {
    fn drop(&mut self) {
        self.0.store(true, Ordering::Release);
    }
}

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
    let needle = request.needle;
    let stop = SearchStop::default();
    let capture_stop = stop.0.clone();
    let page = core_call(&state, move |core| {
        weftext_data::with_query_stop(capture_stop, || {
            core.library_search_page(&request.root, request.after.as_deref())
        })
    })
    .await?;
    let worker_stop = stop.0.clone();
    let result = crate::work::spawn_blocking(move || {
        weftext_data::with_query_stop(worker_stop, || collect_hits(page, &needle))
    })
    .await
    .map_err(|_| ApiError::internal(UiMessage::error_api_knowledge_body_snapshot_missing()))??;
    Ok(Json(result))
}
fn collect_hits(page: LibrarySearchPage, needle: &str) -> Result<Value, ApiError> {
    let LibrarySearchPage {
        workspace_id,
        notes,
        schema,
        mut complete,
        next,
    } = page;
    let (schema, _) = crate::data_api::knowledge_schema_from_bytes(schema.as_deref(), None)?;
    let mut hits = Vec::new();
    for (index, note) in notes.iter().enumerate() {
        weftext_data::query_checkpoint()
            .map_err(|error| CoreError::from_data("queryCancelled", error))?;
        let LibrarySearchNote {
            node_id,
            title,
            source,
            revision,
            annotations,
        } = note;
        let Ok(source) = std::str::from_utf8(source) else {
            complete = false;
            continue;
        };
        let key = format!("weftext-node://{workspace_id}/{node_id}");
        let hash = std::cell::OnceCell::new();
        // A node cursor can only resume between notes. If the page fills within
        // a note, return that whole note on the next page.
        let note_start = hits.len();
        let finish_page = |mut hits: Vec<Value>, complete: bool| {
            if note_start > 0 {
                hits.truncate(note_start);
                let previous = &notes[index - 1].node_id;
                json!({"complete":complete,"hits":hits,"next":previous})
            } else {
                // One note alone exceeded the hit budget.
                let next = (index + 1 < notes.len() || next.is_some()).then_some(node_id);
                json!({"complete":false,"hits":hits,"next":next})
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
            let projection = weftext_data::project(source, &schema);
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
                } else if projection
                    .fields
                    .iter()
                    .filter_map(|f| f.source_range.as_ref())
                    .chain(projection.unknown_fields.iter().map(|f| &f.range))
                    .any(|r| r.from <= at && end <= r.to)
                {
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
        if let Some(data) = annotations {
            let Ok(ledger) = knowledge::decode_annotations(data) else {
                complete = false;
                continue;
            };
            for record in &ledger.records {
                weftext_data::query_checkpoint()
                    .map_err(|error| CoreError::from_data("queryCancelled", error))?;
                if let Some(h) = find_hits(&record.body, needle, 1).0.first() {
                    let range = record
                        .target
                        .anchor()
                        .filter(|a| {
                            a.node.workspace_id == workspace_id
                                && a.node.node_id == *node_id
                                && Some(&a.revision_id) == revision.as_ref()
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

    fn search_fixture() -> LibrarySearchPage {
        let source = "#metadata((id: \"d405c106-8c3a-4db9-a37f-b3f48358e699\", types: (\"task\",), status: \"open\")) <weftext>\n#set document(title: [open title])\n#title()\n\n= open heading\n\n😀 open body";
        let annotation = json!({"version":1,"annotations":[{"annotationId":"a1","attribution":"reader","createdAt":"2026-03-11","purpose":"comment","body":"open review","reviewState":"open","target":{"kind":"wholeDocument","node":{"workspaceId":"ws","nodeId":"note"}}}]});
        LibrarySearchPage {
            workspace_id: "ws".into(),
            notes: vec![LibrarySearchNote {
                node_id: "note".into(),
                title: "open title".into(),
                source: source.as_bytes().to_vec(),
                revision: Some("r1".into()),
                annotations: Some(serde_json::to_vec(&annotation).unwrap().into()),
            }],
            schema: None,
            complete: true,
            next: None,
        }
    }

    #[test]
    fn a_page_break_replays_the_entire_unfinished_note() {
        let mut cut = search_fixture();
        cut.notes.clear();
        for n in 1..=6 {
            cut.notes.push(LibrarySearchNote {
                node_id: format!("n{n}"),
                title: "Note".into(),
                source: "sample ".repeat(17).into_bytes(),
                revision: None,
                annotations: None,
            });
        }
        let first = collect_hits(cut, "sample").unwrap();
        assert_eq!(first["complete"], true);
        assert_eq!(first["hits"].as_array().unwrap().len(), 68);
        let cursor = first["next"].as_str().unwrap();
        assert_eq!(cursor, "n4");
        let mut cut = search_fixture();
        cut.notes = [5, 6]
            .into_iter()
            .map(|n| LibrarySearchNote {
                node_id: format!("n{n}"),
                title: "Note".into(),
                source: "sample ".repeat(17).into_bytes(),
                revision: None,
                annotations: None,
            })
            .collect();
        let second = collect_hits(cut, "sample").unwrap();
        assert!(second["next"].is_null());
        assert_eq!(second["hits"].as_array().unwrap().len(), 34);
        assert_eq!(second["hits"][0]["entityKey"], "weftext-node://ws/n5");
    }

    #[test]
    fn saved_sources_and_review_ledgers_keep_their_own_coordinates() {
        let cut = search_fixture();
        let source = String::from_utf8(cut.notes[0].source.clone()).unwrap();
        let result = collect_hits(cut, "open").unwrap();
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
