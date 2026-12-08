use serde::Serialize;
use std::ops::Range;
use typst_syntax::{
    LinkedNode, Source, SyntaxKind,
    ast::{self, AstNode},
};

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct BacklinkSection {
    start: usize,
    line: usize,
    title: String,
}

#[derive(Default)]
pub(super) struct BacklinkSections {
    headings: Vec<(Range<usize>, Option<BacklinkSection>)>,
}

impl BacklinkSections {
    /// Call only for an admitted source with a complete authored link projection.
    /// These are literal headings in the author source, not a rendered outline.
    pub(super) fn new(source: &str) -> Self {
        let parsed = Source::detached(source);
        if !parsed.root().errors_and_warnings().0.is_empty() {
            return Self::default();
        }
        let root = LinkedNode::new(parsed.root());
        fn has_heading(node: LinkedNode<'_>) -> bool {
            node.kind() == SyntaxKind::Heading || node.children().any(has_heading)
        }
        if root
            .children()
            .any(|child| child.children().any(has_heading))
        {
            return Self::default();
        }
        let headings = root
            .children()
            .filter_map(|node| {
                let heading = node.get().cast::<ast::Heading>()?;
                let range = node.range();
                // Keep even unsupported headings as boundaries. Never attach a link
                // after an unsupported heading to the preceding representable one.
                let title = literal_title(&parsed, source, heading);
                let section =
                    title
                        .zip(parsed.lines().byte_to_line(range.start))
                        .map(|(title, line)| BacklinkSection {
                            start: range.start,
                            line: line + 1,
                            title,
                        });
                Some((range, section))
            })
            .collect();
        Self { headings }
    }

    pub(super) fn for_occurrence(&self, from: usize, to: usize) -> Option<&BacklinkSection> {
        let next = self
            .headings
            .partition_point(|(range, _)| range.start < from);
        if from >= to
            || self
                .headings
                .get(next)
                .is_some_and(|(range, _)| to > range.start)
        {
            return None;
        }
        let (range, section) = self.headings.get(next.checked_sub(1)?)?;
        if range.end <= from {
            section.as_ref()
        } else {
            None
        }
    }
}

fn literal_title(parsed: &Source, source: &str, heading: ast::Heading<'_>) -> Option<String> {
    let body = parsed.find(heading.body().to_untyped().span())?;
    if !body
        .children()
        .all(|node| matches!(node.kind(), SyntaxKind::Text | SyntaxKind::Space))
    {
        return None;
    }
    let text = source.get(body.range())?.trim();
    if text.is_empty() || text.chars().nth(160).is_some() {
        return None;
    }
    Some(text.to_owned())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn equal_heading_text_keeps_separate_source_positions() {
        let source = "First introduction\r\n\r\n= 同名\r\nfirst link\r\n== Detail\r\nfull detail\r\n= 同名\r\nsecond link";
        let sections = BacklinkSections::new(source);
        let first = source.find("first link").unwrap();
        let second = source.find("second link").unwrap();
        let a = sections.for_occurrence(first, first + 10).unwrap();
        let b = sections.for_occurrence(second, second + 11).unwrap();
        assert_eq!((&*a.title, a.line), ("同名", 3));
        assert_eq!((&*b.title, b.line), ("同名", 7));
        assert_ne!(a.start, b.start);
        assert!(sections.for_occurrence(0, 3).is_none());
        assert!(sections.for_occurrence(first, second).is_none());
    }

    #[test]
    fn unsupported_headings_are_boundaries_and_nested_headings_withhold_the_projection() {
        let source = "= Literal\na link\n= *Formatted*\nanother link";
        let sections = BacklinkSections::new(source);
        let after = source.find("another link").unwrap();
        assert!(sections.for_occurrence(after, source.len()).is_none());
        let nested = "= Literal\n#block[\n= Inner\n]\nanother link";
        assert!(BacklinkSections::new(nested).headings.is_empty());
    }
}
