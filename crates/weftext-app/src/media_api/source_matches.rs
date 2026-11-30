use super::{ApiError, ApiResult, AppState, CoreError, Json, RequestJson, State, UiMessage};
use serde::{Deserialize, Serialize};
use serde_json::json;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(super) struct MatchRequest {
    root: String,
    entity_key: String,
    revision: String,
    needle: String,
}

#[derive(Serialize)]
struct SourceHit<'a> {
    from: usize,
    to: usize,
    prefix: &'a str,
    suffix: &'a str,
}

fn find_hits<'a>(text: &'a str, needle: &str, limit: usize) -> (Vec<SourceHit<'a>>, bool) {
    let mut hits = Vec::new();
    let mut cursor = 0;
    let mut units = 0;
    let length = needle.encode_utf16().count();
    for (at, matched) in text.match_indices(needle) {
        if hits.len() == limit {
            return (hits, true);
        }
        let end = at + matched.len();
        units += text[cursor..at].encode_utf16().count();
        let prefix_start = text[..at].char_indices().rev().take(48).last().map_or(at, |p| p.0);
        let suffix_end = text[end..].char_indices().nth(72).map_or(text.len(), |p| end + p.0);
        hits.push(SourceHit {
            from: units,
            to: units + length,
            prefix: &text[prefix_start..at],
            suffix: &text[end..suffix_end],
        });
        cursor = end;
        units += length;
    }
    (hits, false)
}

/// This local-only read returns bounded excerpts from one qualified row. It does
/// not open an editor session, read attached resources, or search another revision.
pub(super) async fn source_matches(
    State(state): State<AppState>,
    RequestJson(request): RequestJson<MatchRequest>,
) -> ApiResult {
    if request.needle.trim().is_empty() || request.needle.len() > 2048 {
        return Err(ApiError::bad(UiMessage::query_hit_invalid_needle()));
    }
    let result = crate::core_call(&state, move |core| {
        let stale = || CoreError::new("stalePreview", UiMessage::error_api_media_query_preview_basis_changed());
        let inventory = core.inventory(&request.root)?;
        let entity = crate::data_api::resolve_entity(&inventory, &request.entity_key)?;
        let cut = core.read_snapshot(&request.root, std::slice::from_ref(&entity.path))?;
        let file = cut.files.first().ok_or_else(stale)?;
        let same = match request.revision.strip_prefix("observed-source:") {
            Some(base) => !base.is_empty() && file.base_id == base,
            None => !request.revision.is_empty() && file.revision.as_deref() == Some(request.revision.as_str()),
        };
        if !same || file.node_id.is_none() || file.node_id != entity.node_id {
            return Err(stale());
        }
        let source = file.bytes.as_deref().and_then(|bytes| std::str::from_utf8(bytes).ok()).ok_or_else(stale)?;
        let (hits, limited) = find_hits(source, &request.needle, 12);
        Ok(json!({"baseId":file.base_id,"hits":hits,"limited":limited}))
    }).await?;
    Ok(Json(result))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn exact_excerpts_preserve_utf16_offsets_and_bound_the_number_of_matches() {
        let text = "😀\r\n同一句。\n第二次同一句。";
        let (hits, limited) = find_hits(text, "同一句", 2);
        assert!(!limited);
        assert_eq!((hits[0].from, hits[0].to), (4, 7));
        assert_eq!(hits[0].prefix, "😀\r\n");
        assert_eq!(hits[1].to - hits[1].from, 3);
        let (one, limited) = find_hits(text, "同一句", 1);
        assert!(limited);
        assert_eq!(one.len(), 1);
        assert!(find_hits(text, "不存在", 1).0.is_empty());
    }
}
