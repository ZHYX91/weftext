//! Ordinary root siblings only: no evaluation, guessed display text or reformat.
use super::*;

pub(super) fn blocks(source: &str) -> Vec<BodyBlock> {
    let parsed = Source::detached(source);
    let root = LinkedNode::new(parsed.root());
    let mut result = vec![];
    let mut run = vec![];
    fn ordinary(node: &SyntaxNode) -> bool {
        matches!(
            node.kind(),
            SyntaxKind::Text
                | SyntaxKind::Space
                | SyntaxKind::Escape
                | SyntaxKind::Shorthand
                | SyntaxKind::SmartQuote
                | SyntaxKind::Linebreak
        ) || matches!(
            node.kind(),
            SyntaxKind::Strong
                | SyntaxKind::Emph
                | SyntaxKind::Markup
                | SyntaxKind::Star
                | SyntaxKind::Underscore
        ) && node.children().all(ordinary)
    }
    fn flush(run: &mut Vec<LinkedNode<'_>>, source: &str, out: &mut Vec<BodyBlock>) {
        if !run.is_empty() && run.iter().all(|n| ordinary(n.get())) {
            let start = run[0].range().start;
            let end = run.last().unwrap().range().end;
            let raw = &source[start..end];
            let from = start + raw.len() - raw.trim_start().len();
            let to = end - (raw.len() - raw.trim_end().len());
            if from < to {
                let range = source_range(source, from..to);
                out.push(BodyBlock {
                    kind: "paragraph".into(),
                    body: range.clone(),
                    range,
                });
            }
        }
        run.clear();
    }
    let children: Vec<_> = root.children().collect();
    for (index, child) in children.iter().enumerate() {
        let structure = if let Some(h) = child.get().cast::<ast::Heading>() {
            Some(("heading", h.body().to_untyped()))
        } else if let Some(item) = child.get().cast::<ast::ListItem>() {
            Some(("bulletList", item.body().to_untyped()))
        } else {
            child
                .get()
                .cast::<ast::EnumItem>()
                .map(|item| ("numberedList", item.body().to_untyped()))
        };
        if let Some((kind, body)) = structure {
            flush(&mut run, source, &mut result);
            let labelled = children
                .iter()
                .skip(index + 1)
                .find(|n| !n.kind().is_trivia())
                .is_some_and(|n| n.kind() == SyntaxKind::Label);
            if !labelled
                && ordinary(body)
                && let Some(body) = parsed.find(body.span())
            {
                result.push(BodyBlock {
                    kind: kind.into(),
                    range: source_range(source, child.range()),
                    body: source_range(source, body.range()),
                });
            }
        } else if child.kind() == SyntaxKind::Parbreak {
            flush(&mut run, source, &mut result);
        } else {
            run.push(child.clone());
        }
    }
    flush(&mut run, source, &mut result);
    result
}

/// Only native root markup can accept a sibling. Never split nested markup,
/// a label from its owner, a CRLF, or the verified trailing endnote list.
pub(super) fn insertion_allowed(source: &str, map: &EditorMap, at: usize) -> bool {
    if !source.is_char_boundary(at)
        || source[..at].ends_with('\r') && source[at..].starts_with('\n')
    {
        return false;
    }
    if let Some(end) = &map.body_insertion
        && at >= end.from
    {
        return at == end.from;
    }
    if map
        .body_blocks
        .iter()
        .any(|block| at == block.range.from || at == block.range.to)
    {
        return true;
    }
    let parsed = Source::detached(source);
    let root = LinkedNode::new(parsed.root());
    let mut children = root.children();
    while let Some(child) = children.next() {
        let span = child.range();
        if span.start > at {
            break;
        }
        if at > span.end {
            continue;
        }
        if child.kind() == SyntaxKind::Parbreak {
            return children
                .find(|n| !n.kind().is_trivia())
                .is_none_or(|n| n.kind() != SyntaxKind::Label);
        }
        if child.kind() == SyntaxKind::Text
            && map.body_blocks.iter().any(|block| {
                block.kind == "paragraph" && block.range.from < at && at < block.range.to
            })
        {
            return true;
        }
    }
    false
}

pub(super) fn convert(
    source: &str,
    map: &EditorMap,
    range: &SourceRange,
    target: &str,
    level: Option<usize>,
    patches: &mut Vec<SourcePatch>,
) -> Result<(), EngineError> {
    let block = map
        .body_blocks
        .iter()
        .find(|b| same_range(&b.range, range))
        .ok_or_else(|| {
            EngineError::new(
                weftext_messages::UiMessage::error_engine_everyday_root_block_unavailable(),
            )
        })?;
    // Reusing a multiline body as a single list/heading would change semantics.
    if target != "paragraph" && block.body.raw.contains(['\r', '\n']) {
        return Err(EngineError::new(
            weftext_messages::UiMessage::error_engine_everyday_multiline_conversion_unsupported(),
        ));
    }
    let prefix = match target {
        "paragraph" => String::new(),
        "heading" => {
            if !standard_binding_available(source, "heading")
                || !heading_levels_unmodified(Source::detached(source).root())
            {
                return Err(EngineError::new(
                    weftext_messages::UiMessage::error_engine_everyday_heading_conversion_unverified(),
                ));
            }
            let level = level.unwrap_or(1);
            check_level(level)?;
            format!("{} ", "=".repeat(level))
        }
        "bulletList" => {
            if !standard_binding_available(source, "list") {
                return Err(EngineError::new(
                    weftext_messages::UiMessage::error_engine_everyday_list_binding_unverified(),
                ));
            }
            "- ".into()
        }
        "numberedList" => {
            if !standard_binding_available(source, "enum") {
                return Err(EngineError::new(
                    weftext_messages::UiMessage::error_engine_everyday_list_binding_unverified(),
                ));
            }
            "+ ".into()
        }
        _ => {
            return Err(EngineError::new(
                weftext_messages::UiMessage::error_engine_everyday_block_conversion_unsupported(),
            ));
        }
    };
    // Removing markup must not turn author text into a different native node.
    let insert = format!("{prefix}{}", block.body.raw);
    let parsed = Source::detached(&insert);
    if !parsed.root().errors_and_warnings().0.is_empty()
        || blocks(&insert).len() != 1
        || blocks(&insert)[0].kind != target
    {
        return Err(EngineError::new(
            weftext_messages::UiMessage::error_engine_everyday_conversion_changes_structure(),
        ));
    }
    push_patch(patches, source, range.from..range.to, insert);
    Ok(())
}

pub(super) fn move_block(
    source: &str,
    map: &EditorMap,
    range: &SourceRange,
    direction: &str,
    patches: &mut Vec<SourcePatch>,
) -> Result<(), EngineError> {
    let index = map
        .body_blocks
        .iter()
        .position(|b| same_range(&b.range, range))
        .ok_or_else(|| {
            EngineError::new(
                weftext_messages::UiMessage::error_engine_everyday_root_block_not_current(),
            )
        })?;
    let other = match direction {
        "up" => index.checked_sub(1),
        "down" => (index + 1 < map.body_blocks.len()).then_some(index + 1),
        _ => {
            return Err(EngineError::new(
                weftext_messages::UiMessage::error_engine_everyday_move_direction_unknown(),
            ));
        }
    }
    .ok_or_else(|| {
        EngineError::new(
            weftext_messages::UiMessage::error_engine_everyday_adjacent_block_unavailable(),
        )
    })?;
    let a = &map.body_blocks[index.min(other)].range;
    let b = &map.body_blocks[index.max(other)].range;
    let gap = &source[a.to..b.from];
    if !gap.chars().all(char::is_whitespace) || gap.matches('\n').count() < 2 {
        return Err(EngineError::new(
            weftext_messages::UiMessage::error_engine_everyday_block_movement_barrier(),
        ));
    }
    push_patch(
        patches,
        source,
        a.from..b.to,
        format!("{}{gap}{}", b.raw, a.raw),
    );
    Ok(())
}

/// Two adjacent siblings of the same native depth, including each heading's
/// descendants. Keep the separator in place and refuse dynamic scope changes.
pub(super) fn move_section(
    source: &str,
    map: &EditorMap,
    range: &SourceRange,
    direction: &str,
    neighbor: Option<&SourceRange>,
    patches: &mut Vec<SourcePatch>,
) -> Result<usize, EngineError> {
    let barrier = || {
        EngineError::new(
            weftext_messages::UiMessage::error_engine_everyday_block_movement_barrier(),
        )
    };
    let adjacent = || {
        EngineError::new(
            weftext_messages::UiMessage::error_engine_everyday_adjacent_block_unavailable(),
        )
    };
    let heading = map
        .structures
        .iter()
        .find(|s| s.kind == "heading" && s.level_writable && same_range(&s.range, range))
        .ok_or_else(barrier)?;
    let parsed = Source::detached(source);
    let root = LinkedNode::new(parsed.root());
    // Only root headings delimit sections. Nested headings inside cells, content
    // blocks or function arguments must not shorten the selected section.
    let headings: Vec<_> = root
        .children()
        .filter_map(|child| {
            let h = child.get().cast::<ast::Heading>()?;
            Some((child.range().start, h.depth().get()))
        })
        .collect();
    let index = headings
        .iter()
        .position(|(at, _)| *at == heading.range.from)
        .ok_or_else(barrier)?;
    let level = headings[index].1;
    let (first, second) = match direction {
        "up" => (
            headings[..index]
                .iter()
                .rposition(|(_, l)| *l <= level)
                .ok_or_else(adjacent)?,
            index,
        ),
        "down" => (
            index,
            (index + 1..headings.len())
                .find(|i| headings[*i].1 <= level)
                .ok_or_else(adjacent)?,
        ),
        _ => return Err(adjacent()),
    };
    if headings[first].1 != level || headings[second].1 != level {
        return Err(adjacent());
    }
    if let Some(neighbor) = neighbor {
        let other = if index == first { second } else { first };
        if !map.structures.iter().any(|heading| {
            heading.kind == "heading"
                && heading.level_writable
                && heading.range.from == headings[other].0
                && same_range(&heading.range, neighbor)
        }) {
            return Err(adjacent());
        }
    }
    let start = headings[first].0;
    let middle = headings[second].0;
    let boundary = headings[second + 1..]
        .iter()
        .find(|(_, l)| *l <= level)
        .map_or(source.len(), |(at, _)| *at);
    let a = source[start..middle].trim_end();
    let b = source[middle..boundary].trim_end();
    let end = middle + b.len();
    let gap = &source[start + a.len()..middle];
    let mut nodes = root
        .children()
        .skip_while(|n| n.range().end <= start)
        .take_while(|n| n.range().start < end);
    fn contains_hash(node: &SyntaxNode) -> bool {
        node.kind() == SyntaxKind::Hash || node.children().any(contains_hash)
    }
    while let Some(node) = nodes.next() {
        if node.kind() == SyntaxKind::Hash {
            let call = nodes.next().ok_or_else(barrier)?;
            // Plain rectangular tables have static columns and native content
            // cells. A nested code expression could change meaning when moved.
            if contains_hash(call.get())
                || !map.structures.iter().any(|s| {
                    s.range.from == call.range().start
                        && s.range.to == call.range().end
                        && s.table.as_ref().is_some_and(|table| table.grid_writable)
                })
            {
                return Err(barrier());
            }
        } else if contains_hash(node.get()) {
            return Err(barrier());
        }
    }
    push_patch(patches, source, start..end, format!("{b}{gap}{a}"));
    Ok(if index == second {
        start
    } else {
        start + b.len() + gap.len()
    })
}

/// A new note has a separate Typst scope. Only standalone ordinary markup is
/// copied verbatim. Unverified labels, references, calls and dependent code stay put.
pub(super) fn extractable_range(
    source: &str,
    map: &EditorMap,
    range: &SourceRange,
    section: bool,
) -> Result<Range<usize>, EngineError> {
    let barrier = || {
        EngineError::new(
            weftext_messages::UiMessage::error_engine_everyday_block_movement_barrier(),
        )
    };
    if range.from >= range.to {
        return Err(barrier());
    }
    let parsed = Source::detached(source);
    let root = LinkedNode::new(parsed.root());
    let start = range.from;
    let mut end = range.to;
    if section {
        let mut children = root.children().skip_while(|n| n.range().start < start);
        let node = children.next().ok_or_else(barrier)?;
        let heading = node
            .get()
            .cast::<ast::Heading>()
            .filter(|_| node.range() == (start..end))
            .ok_or_else(barrier)?;
        let boundary = children
            .find_map(|child| {
                let next = child.get().cast::<ast::Heading>()?;
                (next.depth().get() <= heading.depth().get()).then_some(child.range().start)
            })
            .unwrap_or(source.len());
        end = start + source[start..boundary].trim_end().len();
    } else if root
        .children()
        .filter(|n| n.range().start < end && n.range().end > start)
        .all(|n| matches!(n.kind(), SyntaxKind::Text | SyntaxKind::Space))
        && map
            .body_blocks
            .iter()
            .any(|b| b.kind == "paragraph" && b.range.from <= start && b.range.to >= end)
    {
        return Ok(start..end);
    }
    let mut cursor = start;
    for block in map
        .body_blocks
        .iter()
        .filter(|b| b.range.from >= start && b.range.to <= end)
    {
        if !source[cursor..block.range.from].trim().is_empty() {
            return Err(barrier());
        }
        cursor = block.range.to;
    }
    if cursor == start || !source[cursor..end].trim().is_empty() {
        return Err(barrier());
    }
    Ok(start..end)
}
