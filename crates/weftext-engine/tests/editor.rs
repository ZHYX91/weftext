use std::sync::OnceLock;
use tempfile::TempDir;
use weftext_engine::*;

fn apply(source: &str, intent: EditIntent) -> EditOutput {
    edit(
        source,
        &EditRequest {
            source_hash: source_hash(source),
            intent,
        },
    )
    .unwrap()
}
fn native(source: &str) {
    native_html(source);
}
fn native_html(source: &str) -> String {
    static ENGINE: OnceLock<Engine> = OnceLock::new();
    let dir = TempDir::new().unwrap();
    let out = ENGINE
        .get_or_init(|| Engine::new().unwrap())
        .render(source, &dir.path().join("note.typ"), dir.path())
        .unwrap();
    assert!(out.ok, "{source}\n{:?}", out.diagnostics);
    out.html
}

#[test]
fn literal_regions_coalesce_escaped_chinese_and_roundtrip_empty() {
    let raw = encode_literal("中文 a*b # [标题] 😀").unwrap();
    let map = inspect_editor(&raw);
    assert_eq!(map.literal_regions.len(), 1, "{map:?}");
    assert_eq!(map.literal_regions[0].text, "中文 a*b # [标题] 😀");
    let out = apply(
        &raw,
        EditIntent::ReplaceLiteral {
            range: map.literal_regions[0].range.clone(),
            text: "连续输入 _ 字符".into(),
        },
    );
    assert_eq!(out.map.literal_regions.len(), 1);
    assert_eq!(out.map.literal_regions[0].text, "连续输入 _ 字符");
    native(&out.source);
    let empty = apply(
        &out.source,
        EditIntent::ReplaceLiteral {
            range: out.map.literal_regions[0].range.clone(),
            text: String::new(),
        },
    );
    assert!(empty.source.is_empty());
    assert_eq!(empty.map.literal_regions[0].text, "");
    let again = apply(
        &empty.source,
        EditIntent::ReplaceLiteral {
            range: empty.map.literal_regions[0].range.clone(),
            text: "再输入".into(),
        },
    );
    native(&again.source);
}

#[test]
fn stale_hash_and_tampered_ranges_are_rejected() {
    let map = inspect_editor("中文");
    let mut range = map.literal_regions[0].range.clone();
    range.from += 1;
    assert!(
        edit(
            "中文",
            &EditRequest {
                source_hash: map.source_hash.clone(),
                intent: EditIntent::ReplaceLiteral {
                    range,
                    text: "x".into()
                }
            }
        )
        .is_err()
    );
    assert!(
        edit(
            "后继输入",
            &EditRequest {
                source_hash: map.source_hash,
                intent: EditIntent::SetTitle {
                    text: Some("旧标题".into())
                }
            }
        )
        .is_err()
    );
}

#[test]
fn heading_levels_empty_heading_and_list_are_native() {
    let out = apply(
        "",
        EditIntent::InsertBlock {
            at: 0,
            block: BlockInsert::Heading {
                text: "深标题".into(),
                level: 12,
            },
        },
    );
    native(&out.source);
    let heading = &out.map.structures[0];
    assert_eq!(heading.level, Some(12));
    let down = apply(
        &out.source,
        EditIntent::SetHeadingLevel {
            range: heading.range.clone(),
            level: 9,
        },
    );
    native(&down.source);
    let region = down
        .map
        .literal_regions
        .iter()
        .find(|r| r.role == "heading")
        .unwrap();
    let empty = apply(
        &down.source,
        EditIntent::ReplaceLiteral {
            range: region.range.clone(),
            text: String::new(),
        },
    );
    native(&empty.source);
    assert!(
        empty.map.literal_regions.iter().any(|r| r.text.is_empty()),
        "{:?}",
        empty.map
    );
    let list = apply(
        "",
        EditIntent::InsertBlock {
            at: 0,
            block: BlockInsert::BulletList {
                items: vec![String::new(), "列表第二项".into()],
            },
        },
    );
    native(&list.source);
    assert!(list.map.literal_regions.iter().any(|r| r.text.is_empty()));
}

#[test]
fn title_subtitle_roles_are_unique_and_not_headings() {
    let a = apply(
        "正文",
        EditIntent::SetTitle {
            text: Some("文档标题".into()),
        },
    );
    native(&a.source);
    assert_eq!(a.map.title.status, "writable");
    let b = apply(
        &a.source,
        EditIntent::SetSubtitle {
            text: Some("关联副标题".into()),
        },
    );
    native(&b.source);
    assert_eq!(b.map.subtitle.status, "writable");
    assert_eq!(
        b.map
            .structures
            .iter()
            .filter(|s| s.kind == "heading")
            .count(),
        0
    );
    let removed = apply(&b.source, EditIntent::SetTitle { text: None });
    native(&removed.source);
    assert!(!removed.source.contains("weftext-subtitle"));
    assert!(removed.source.contains("正文"));
    assert_eq!(
        inspect_editor("#title[A]\n#title[B]").title.status,
        "ambiguous"
    );
    assert_eq!(
        inspect_editor("#block[孤立] <weftext-subtitle>")
            .subtitle
            .status,
        "missing-unique-title"
    );
}

#[test]
fn run_in_is_per_heading_reversible_and_preserves_reference_label() {
    let source = "#set heading(numbering: \"1.1\")\n== 方法 <methods>\n\n正文 *强调*。\n\n== 下一节\n第二段。";
    let map = inspect_editor(source);
    let first = map.structures.iter().find(|s| s.kind == "heading").unwrap();
    assert_eq!(first.label.as_deref(), Some("methods"), "{first:?}");
    let a = apply(
        source,
        EditIntent::SetRunIn {
            range: first.range.clone(),
            enabled: true,
        },
    );
    native(&a.source);
    assert!(a.source.contains("show <methods>"));
    assert!(
        a.map
            .structures
            .iter()
            .find(|s| s.kind == "heading")
            .unwrap()
            .run_in
    );
    let first = a
        .map
        .structures
        .iter()
        .find(|s| s.kind == "heading")
        .unwrap();
    let b = apply(
        &a.source,
        EditIntent::SetRunIn {
            range: first.range.clone(),
            enabled: false,
        },
    );
    native(&b.source);
    assert!(!b.source.contains("show <methods>"));
    assert!(b.source.contains("<methods>"));
    let generated = "== 无标记\n正文。";
    let h = inspect_editor(generated).structures[0].range.clone();
    let a = apply(
        generated,
        EditIntent::SetRunIn {
            range: h,
            enabled: true,
        },
    );
    native(&a.source);
    assert!(a.source.contains("weftext-heading-1"));
    let no_body = "== 标题\n- 列表";
    let h = inspect_editor(no_body).structures[0].range.clone();
    assert!(
        edit(
            no_body,
            &EditRequest {
                source_hash: source_hash(no_body),
                intent: EditIntent::SetRunIn {
                    range: h,
                    enabled: true
                }
            }
        )
        .is_err()
    );
}

#[test]
fn math_table_inline_and_duplicate_cells_keep_exact_ownership() {
    let source = "前文\n\n#table(columns: 2, [相同], [相同], [丙], [丁])\n\n后文";
    let map = inspect_editor(source);
    let table = map.structures.iter().find(|s| s.kind == "table").unwrap();
    let cells = &table.table.as_ref().unwrap().cells;
    let a = apply(
        source,
        EditIntent::SetTableCell {
            range: cells[1].clone(),
            text: "改第二格".into(),
        },
    );
    native(&a.source);
    assert_eq!(a.patches.len(), 1);
    assert!(a.source.contains("[相同], [改第二格]"));
    assert_eq!(&a.source[..a.patches[0].from], &source[..a.patches[0].from]);
    let table = a.map.structures.iter().find(|s| s.kind == "table").unwrap();
    let b = apply(
        &a.source,
        EditIntent::TableEdit {
            range: table.range.clone(),
            action: TableAction::InsertRow { index: 1 },
        },
    );
    native(&b.source);
    assert_eq!(
        b.map
            .structures
            .iter()
            .find(|s| s.kind == "table")
            .unwrap()
            .table
            .as_ref()
            .unwrap()
            .rows,
        3
    );
    let math = apply(
        "",
        EditIntent::InsertBlock {
            at: 0,
            block: BlockInsert::Math {
                text: "\"总价\" = frac(1, 2) + sqrt(x)".into(),
                display: true,
            },
        },
    );
    native(&math.source);
    let r = math.map.structures[0].range.clone();
    assert!(
        edit(
            &math.source,
            &EditRequest {
                source_hash: math.source_hash,
                intent: EditIntent::ReplaceMath {
                    range: r,
                    text: "x$ #panic() $y".into(),
                    display: false
                }
            }
        )
        .is_err()
    );
    let map = inspect_editor("文字");
    let emph = apply(
        "文字",
        EditIntent::SetInline {
            range: map.literal_regions[0].range.clone(),
            format: InlineFormat::Strike,
        },
    );
    native(&emph.source);
}

#[test]
fn complex_generated_and_arbitrary_show_keep_source_without_false_addresses() {
    let source = "#let x = [生成]\n#x #x\n\n旁边正文";
    let map = inspect_editor(source);
    assert!(!map.literal_regions.iter().any(|r| r.text == "生成"));
    assert!(map.literal_regions.iter().any(|r| r.text == "旁边正文"));
    let map = inspect_editor("#show text: it => upper(it.text)\n正文");
    assert!(map.literal_regions.is_empty());
    assert!(map.unavailable_reason.is_some());
    let table = "#table(columns: 2, table.cell(colspan: 2)[合并], [甲], [乙])";
    let map = inspect_editor(table);
    assert!(!map.structures[0].table.as_ref().unwrap().grid_writable);
}

#[test]
fn list_split_raw_and_source_preservation() {
    let source = "// 作者注释\n- 中文😀末尾\n\n后文";
    let map = inspect_editor(source);
    let item = map
        .structures
        .iter()
        .find(|s| s.kind == "bulletListItem")
        .unwrap();
    let out = apply(
        source,
        EditIntent::ListEdit {
            range: item.range.clone(),
            action: ListAction::Split { at: 4 },
        },
    );
    native(&out.source);
    assert!(out.source.starts_with("// 作者注释\n"));
    assert!(out.source.ends_with("\n\n后文"));
    let raw = apply(
        "",
        EditIntent::InsertBlock {
            at: 0,
            block: BlockInsert::Raw {
                text: "中文代码 ` `".into(),
                language: Some("python".into()),
                block: true,
            },
        },
    );
    native(&raw.source);
}

#[test]
fn root_metadata_certification_is_binding_only_and_label_unique() {
    let valid = "#metadata((id: \"32eb9a12-e752-4bfa-8cdf-65e00f23ac26\", amount: decimal(\"2.50\"))) <weftext>\n#metadata((where: \"x\")) <weftext-query>";
    assert!(certify_metadata_declaration(valid, "weftext").is_some());
    assert!(certify_metadata_declaration(valid, "weftext-query").is_some());
    assert!(
        certify_metadata_declaration(
            "#let metadata = x=>x\n#metadata((id: \"x\")) <weftext>",
            "weftext"
        )
        .is_none()
    );
    assert!(
        certify_metadata_declaration(
            "#metadata((id: \"x\")) <weftext>\n= 标题 <weftext>",
            "weftext"
        )
        .is_none()
    );
}

#[test]
fn adding_native_title_preserves_root_and_query_metadata_certification() {
    let source = "#metadata((id: \"32eb9a12-e752-4bfa-8cdf-65e00f23ac26\", types: (\"task\",), status: \"open\")) <weftext>\n#metadata((where: \"status == \\\"open\\\"\")) <weftext-query>\n\n正文";
    let out = apply(
        source,
        EditIntent::SetTitle {
            text: Some("白云山".into()),
        },
    );
    assert!(
        out.source
            .starts_with("#set document(title: [白云山])\n#title()"),
        "{}",
        out.source
    );
    native(&out.source);
    for label in ["weftext", "weftext-query"] {
        let before = certify_metadata_declaration(source, label).unwrap();
        let after = certify_metadata_declaration(&out.source, label).unwrap();
        assert_eq!(before.raw, after.raw);
        assert_eq!(&out.source[after.from..after.to], after.raw);
    }
    let inspected = inspect_metadata(&out.source);
    assert_eq!(inspected.identity_status, "valid");
    assert_eq!(
        inspected.id.as_deref(),
        Some("32eb9a12-e752-4bfa-8cdf-65e00f23ac26")
    );
    // Falling through to the existing native whitelist must not certify an
    // arbitrary function, binding mutation, import, include, or show prefix.
    for prefix in [
        "#unknown()\n",
        "#let title(body)=body\n",
        "#let metadata(value)=value\n",
        "#import \"other.typ\": *\n",
        "#include \"other.typ\"\n",
        "#show heading: it=>it\n",
        "#metadata((computed: 1+1)) <other>\n",
        "#metadata((x:1, \"x\":2)) <other>\n",
    ] {
        let guarded = format!("{prefix}{}", out.source);
        assert!(
            certify_metadata_declaration(&guarded, "weftext").is_none(),
            "{prefix}"
        );
    }
}

#[test]
fn resume_paragraph_before_final_newline_or_following_heading() {
    for tail in [
        "\n",
        "\r\n",
        "\n\n= 第二节\n\n乙",
        "\r\n\r\n= 第二节\r\n\r\n乙",
    ] {
        let before = "甲\n\n";
        let source = format!("{before}{tail}");
        let out = apply(
            &source,
            EditIntent::InsertBlock {
                at: before.len(),
                block: BlockInsert::Paragraph { text: "丙".into() },
            },
        );
        assert_eq!(out.source, format!("{before}丙{tail}"));
    }
}

#[test]
fn after_enter_continuation_preserves_adjacent_inline_content_and_the_existing_gap() {
    for tail in [
        "#strong[乙]",
        "#link(\"B.typ\")[乙]",
        "$a$",
        "*word*",
        "_word_",
    ] {
        let head = "甲\\#字\r\n\n";
        let source = format!("{head}{tail}");
        let request = |text: &str| EditIntent::InsertBlock {
            at: head.len(),
            block: BlockInsert::ParagraphContinuation { text: text.into() },
        };
        for (written, raw, displayed) in [
            ("丙", "丙", "丙"),
            ("A", "A", "A"),
            ("\n丙\n丁#字", "\n丙\n丁\\#字", "\n丙 丁#字"),
        ] {
            let delimiter = if tail.starts_with(['*', '_']) && written == "A" {
                "/**/"
            } else {
                ""
            };
            let out = apply(&source, request(written));
            assert_eq!(out.source, format!("{head}{raw}{delimiter}{tail}"));
            assert_eq!(out.patches.len(), 1);
            assert!(
                out.map
                    .literal_regions
                    .iter()
                    .any(|r| r.role == "body" && r.text == format!("甲#字\n\n{displayed}"))
            );
            if !tail.starts_with("#link") {
                native(&out.source);
            }
        }
        let explicit = apply(
            &source,
            EditIntent::InsertBlock {
                at: head.len(),
                block: BlockInsert::Paragraph { text: "丙".into() },
            },
        );
        assert_eq!(explicit.source, format!("{head}丙\r\n\r\n{tail}"));
    }
}

#[test]
fn paragraph_continuation_requires_a_complete_root_break_and_prior_body() {
    for (before, after) in [
        ("甲", "#strong[乙]"),
        ("甲\n", "#strong[乙]"),
        ("甲\n\n", "普通文字"),
        ("甲\n\n\r", "\n#strong[乙]"),
        ("甲\n\n  ", "#strong[乙]"),
        ("= 标题\n\n", "#strong[乙]"),
        ("甲\n\n", "= 标题"),
        ("甲\n\n", "<target>"),
        ("甲\n\n", ""),
        ("#strong[甲\n\n", "#emph[乙]]"),
    ] {
        let source = format!("{before}{after}");
        let request = EditRequest {
            source_hash: source_hash(&source),
            intent: EditIntent::InsertBlock {
                at: before.len(),
                block: BlockInsert::ParagraphContinuation { text: "丙".into() },
            },
        };
        assert!(edit(&source, &request).is_err(), "{source}");
    }
}

#[test]
fn native_continuation_preserves_original_trivia_before_blocks_and_inline_runs() {
    for tail in [
        "\n= 下一节\n\n乙",
        "\r\n= 下一节\r\n\r\n乙",
        "\n\n= 下一节",
        "\r\n\r\n  = 下一节",
        "\n  = 下一节",
        "\n- 事项",
        " #strong[乙]",
        "\t #strong[乙]",
        "\n#strong[乙]",
        "\n  #strong[乙]",
        " $a$",
        "https://example.org",
        "  https://example.org/p#frag",
        " \"text\"",
        "/**/*word*",
        "/*注释*/#strong[乙]",
        "// 注释\n#strong[乙]",
        " \\\n乙",
        "\n",
        "\r\n",
    ] {
        let source = format!("甲{tail}");
        let range = inspect_editor(&source)
            .literal_regions
            .into_iter()
            .find(|r| r.role == "body")
            .unwrap()
            .range;
        let replace = |text: &str| EditIntent::ReplaceLiteral {
            range: range.clone(),
            text: text.into(),
        };
        let split = apply(&source, replace("甲\n\n"));
        let at = "甲\n\n".len();
        let gap = split
            .map
            .literal_regions
            .iter()
            .find_map(|r| r.continuation.as_ref())
            .unwrap();
        assert_eq!(gap.from, at, "{tail:?}");
        assert_eq!(gap.raw, &split.source[gap.from..gap.to]);
        let out = apply(
            &split.source,
            EditIntent::InsertBlock {
                at,
                block: BlockInsert::ParagraphContinuation { text: "丙".into() },
            },
        );
        assert_eq!(out.source, format!("甲\n\n丙{tail}"));
        assert_eq!(out.source, apply(&source, replace("甲\n\n丙")).source);
        native(&out.source);
    }
}

#[test]
fn replacing_text_keeps_adjacent_emphasis_delimiters_out_of_words() {
    for (marker, role) in [("*", "strong"), ("_", "emph")] {
        let emphasis = format!("{marker}word{marker}");
        for (head, raw, tail, text, expected) in [
            ("", "前。", emphasis.as_str(), "前。\n\nA", "前。\n\nA/**/"),
            ("", "前。", emphasis.as_str(), "前。A", "前。A/**/"),
            ("", "前。", emphasis.as_str(), "前。é", "前。é/**/"),
            ("", "前A。", emphasis.as_str(), "前A", "前A/**/"),
            (emphasis.as_str(), "。后", "", "B后", r"\u{42}后"),
            (emphasis.as_str(), "。", emphasis.as_str(), "A", r"\u{41}"),
        ] {
            let source = format!("{head}{raw}{tail}");
            let range = inspect_editor(&source)
                .literal_regions
                .into_iter()
                .find(|r| r.role == "body")
                .unwrap()
                .range;
            let out = apply(
                &source,
                EditIntent::ReplaceLiteral {
                    range,
                    text: text.into(),
                },
            );
            assert_eq!(out.source, format!("{head}{expected}{tail}"));
            assert!(
                out.map
                    .literal_regions
                    .iter()
                    .any(|r| r.role == "body" && r.text == text)
            );
            assert_eq!(
                out.map
                    .literal_regions
                    .iter()
                    .filter(|r| r.role == role && r.text == "word")
                    .count(),
                source.matches(&emphasis).count()
            );
            native(&out.source);
        }
    }
}

#[test]
fn ordinary_paragraph_runs_have_official_break_proofs_and_preserve_edge_trivia() {
    let source = "= 标题\n\n第一段\n\n第二段\n\n#table(columns:1,[cell])";
    let map = inspect_editor(source);
    let region = map
        .literal_regions
        .iter()
        .find(|r| r.role == "body")
        .unwrap();
    assert_eq!(region.text, "第一段\n\n第二段");
    assert_eq!(region.paragraph_breaks.len(), 1);
    assert_eq!(region.range.raw, "第一段\n\n第二段");
    let out = apply(
        source,
        EditIntent::ReplaceLiteral {
            range: region.range.clone(),
            text: "合并段落".into(),
        },
    );
    native(&out.source);
    assert!(out.source.starts_with("= 标题\n\n"));
    assert!(out.source.ends_with("\n\n#table(columns:1,[cell])"));
}

#[test]
fn native_cross_inline_selection_splits_wrappers_without_changing_other_text() {
    let source = "前缀 *粗体文字* 和 _斜体文字_ 后缀";
    let from = source.find("体文字").unwrap();
    let to = source.find("体文字_ 后缀").unwrap() + "体文字".len();
    let range = SourceRange {
        from,
        to,
        utf16_from: source[..from].encode_utf16().count(),
        utf16_to: source[..to].encode_utf16().count(),
        raw: source[from..to].into(),
        writable: true,
    };
    let out = apply(
        source,
        EditIntent::SetInline {
            range,
            format: InlineFormat::Strike,
        },
    );
    native(&out.source);
    assert!(out.source.starts_with("前缀 "));
    assert!(out.source.ends_with(" 后缀"));
    assert!(out.source.contains("#strike["));
    assert!(out.source.contains("#strong[粗]"));
    let function = "前缀 #strike[删除文字] 和 _斜体_ 后缀";
    let from = function.find("文字").unwrap();
    let to = function.find("斜体").unwrap() + "斜体".len();
    let range = SourceRange {
        from,
        to,
        utf16_from: function[..from].encode_utf16().count(),
        utf16_to: function[..to].encode_utf16().count(),
        raw: function[from..to].into(),
        writable: true,
    };
    let out = apply(
        function,
        EditIntent::SetInline {
            range,
            format: InlineFormat::Strong,
        },
    );
    native(&out.source);
    assert!(!out.source.contains("##"));
}

#[test]
fn paragraph_boundaries_keep_the_original_text_out_of_headings_and_lists() {
    for (tail, escaped) in [
        ("= 价格", r"\= 价格"),
        ("== 价格", r"\== 价格"),
        ("- 项目", r"\- 项目"),
        ("+ 项目", r"\+ 项目"),
        ("13. 物品", r"13\. 物品"),
        ("/ 术语: 文字", r"\/ 术语: 文字"),
    ] {
        let source = format!("原文 {tail}");
        for (head, raw) in [
            ("原文 \n\n", "原文\\u{20}\n\n"),
            ("原文\n\n", "原文\n\n"),
            ("", ""),
        ] {
            let text = format!("{head}{tail}");
            let out = apply(
                &source,
                EditIntent::ReplaceLiteral {
                    range: inspect_editor(&source).literal_regions[0].range.clone(),
                    text: text.clone(),
                },
            );
            assert_eq!(out.source, format!("{raw}{escaped}"));
            assert_eq!(out.map.literal_regions.len(), 1);
            let region = &out.map.literal_regions[0];
            assert_eq!(region.role, "body");
            assert_eq!(region.text, text);
            assert!(out.map.structures.is_empty());
            native(&out.source);
        }
    }
}

#[test]
fn changed_seams_keep_comments_shorthands_and_inline_marks_literal() {
    for (source, text, expected) in [
        ("甲/文/乙", "甲//乙", r"甲\//乙"),
        ("甲-文-乙", "甲--乙", r"甲\--乙"),
        ("甲.文..乙", "甲...乙", r"甲\...乙"),
        ("a_b_c", "_b_c", r"\_b_c"),
        ("a*b*c", "*b*c", r"\*b*c"),
        ("a_b_c", "a_\n\nb_c", "a\\_\n\nb_c"),
        ("甲 @ 字", "甲 @字", r"甲 \@字"),
        ("X-123", "-123", r"\-123"),
        ("1x. 费用", "1. 费用", r"1\. 费用"),
        ("=x 价格", "= 价格", r"\= 价格"),
        ("甲 乙", "甲 ", r"甲\u{20}"),
        (
            "原\\#文--字\r\n\r\n甲 = 价格",
            "原#文–字\n\n甲 \n\n= 价格",
            "原\\#文--字\r\n\r\n甲\\u{20}\n\n\\= 价格",
        ),
    ] {
        let out = apply(
            source,
            EditIntent::ReplaceLiteral {
                range: inspect_editor(source).literal_regions[0].range.clone(),
                text: text.into(),
            },
        );
        assert_eq!(out.source, expected);
        assert_eq!(out.map.literal_regions.len(), 1);
        assert_eq!(out.map.literal_regions[0].text, text);
        assert!(out.map.structures.is_empty());
    }
}

#[test]
fn repeated_body_breaks_preserve_individual_lf_and_crlf_without_splitting_format_ranges() {
    for gap in ["\n\n", "\r\n\r\n", "\n\r\n", "\r\n\n"] {
        let source = format!("甲{gap}乙");
        let expanded = apply(
            &source,
            EditIntent::ReplaceLiteral {
                range: inspect_editor(&source).literal_regions[0].range.clone(),
                text: "甲\n\n\n\n乙".into(),
            },
        );
        assert_eq!(expanded.source, format!("甲{gap}\n\n乙"));
        let region = &expanded.map.literal_regions[0];
        assert_eq!(region.text, "甲\n\n\n\n乙");
        assert_eq!(region.paragraph_breaks.len(), 1);
        assert_eq!(region.paragraph_breaks[0].raw, format!("{gap}\n\n"));
        assert_eq!(expanded.map.body_blocks.len(), 2);
        native(&expanded.source);

        let continued = apply(
            &expanded.source,
            EditIntent::ReplaceLiteral {
                range: region.range.clone(),
                text: "甲\n\n丙\n\n乙".into(),
            },
        );
        assert_eq!(continued.source, format!("甲{gap}丙\n\n乙"));
        assert_eq!(continued.map.literal_regions[0].text, "甲\n\n丙\n\n乙");
        assert_eq!(continued.map.body_blocks.len(), 3);
        native(&continued.source);

        let mut partial = region.range.clone();
        partial.raw = format!("甲{gap}");
        partial.to = partial.raw.len();
        partial.utf16_to = partial.raw.encode_utf16().count();
        for intent in [
            EditIntent::SetInline {
                range: partial.clone(),
                format: InlineFormat::Strong,
            },
            EditIntent::SetLink {
                range: partial,
                target: "B.typ".into(),
                text: None,
            },
        ] {
            assert!(
                edit(
                    &expanded.source,
                    &EditRequest {
                        source_hash: expanded.source_hash.clone(),
                        intent
                    }
                )
                .is_err()
            );
        }
    }
}

#[test]
fn editing_next_to_a_shorthand_preserves_its_glyph_and_the_neighbours() {
    for (raw, text, expected) in [
        ("a--b-c", "a–-c", "a–-c"),
        ("a--b--c", "a––c", "a–--c"),
        ("a--b---c", "a–—c", "a–---c"),
        ("a--b-?c", "a–\u{ad}c", "a–-?c"),
        ("a---b-c", "a—-c", "a----c"),
        ("a-b--c", "a-–c", r"a\---c"),
        ("a~b-c", "a\u{a0}-c", "a~-c"),
        ("a...b...c", "a……c", "a......c"),
        ("a -1c", "a −c", "a −c"),
        ("a -123", "a−123", "a−123"),
        ("a-- -123", "a–−123", "a--−123"),
        (r"a\aB-1", "aa-1", r"a\a\-1"),
        ("1B...x", "1…x", "1…x"),
        ("B12...x", "12…x", "12…x"),
        ("1....x", "X1.…x", r"X1\....x"),
        (
            "前\\#文\r\n\r\na--b--c",
            "前#文\n\na––c",
            "前\\#文\r\n\r\na–--c",
        ),
    ] {
        let out = apply(
            raw,
            EditIntent::ReplaceLiteral {
                range: inspect_editor(raw).literal_regions[0].range.clone(),
                text: text.into(),
            },
        );
        assert_eq!(out.source, expected, "{raw}");
        assert_eq!(out.map.literal_regions.len(), 1);
        assert_eq!(out.map.literal_regions[0].text, text, "{raw}");
    }
}

#[test]
fn literal_edits_keep_punctuation_out_of_the_preceding_call() {
    for (head, tail, role) in [
        ("#strong[甲]", "", "body"),
        ("#strong([甲])", "", "body"),
        ("#table(columns: 2, [#strong[甲]", "], [保留])", "tableCell"),
    ] {
        for (raw, text, expected, rest) in [
            ("x;乙", ";乙", r"\;乙", ""),
            ("x(1)乙", "(1)乙", r"\(1)乙", ""),
            ("x.乙", ".乙", r"\.乙", ""),
            ("x[1]乙", "[1]乙", r"\[1\]乙", ""),
            ("x[[1]]乙", "[[1]]乙", r"\[[1]\]乙", ""),
            ("x[1]乙", "[2]乙", r"\[2\]乙", ""),
            ("乙", ";乙", r"\;乙", ""),
            ("乙", "(1)乙", r"\(1)乙", ""),
            ("乙", ".乙", r"\.乙", ""),
            ("乙", "[1]乙", r"\[1\]乙", ""),
            ("乙", "[乙", r"\[乙", ""),
            ("x[", "[", "/**/[", "*字*]乙"),
            ("x[y", "[z", "/**/[z", "*字*]乙"),
            ("x...乙", "…乙", "...乙", ""),
            (r"x\;乙", ";乙", r"\;乙", ""),
            (r"x;乙\#丙", ";乙#丙", r"\;乙\#丙", ""),
        ] {
            let source = format!("{head}{raw}{rest}{tail}");
            let region = inspect_editor(&source)
                .literal_regions
                .into_iter()
                .find(|r| r.range.from == head.len())
                .unwrap();
            assert_eq!(region.range.raw, raw, "{source}");
            let out = apply(
                &source,
                EditIntent::ReplaceLiteral {
                    range: region.range,
                    text: text.into(),
                },
            );
            assert_eq!(
                out.source,
                format!("{head}{expected}{rest}{tail}"),
                "{source}"
            );
            assert!(out.map.literal_regions.iter().any(|r| r.role == role
                && r.text == text
                && r.range.raw == expected.strip_prefix("/**/").unwrap_or(expected)
                && r.range.to == head.len() + expected.len()));
            native(&out.source);
        }
    }
}

#[test]
fn deleting_punctuation_after_url_preserves_the_block_and_next_query() {
    let query = r#"#metadata((kind: "weftext.query", key: "f8597b15-6b7f-4a6a-9b52-c2732730fe41", where: "true")) <weftext-query-one>"#;
    for marker in ["", "= ", "- ", "+ ", "1. "] {
        for tail in ["", "*word*", "_word_"] {
            let head = format!("{marker}https://example.org");
            let source = format!("{head}，{tail}\n\n{query}");
            assert!(embedded_query_sources(&source)[0].range.writable);
            let range = inspect_editor(&source)
                .literal_regions
                .into_iter()
                .find(|r| r.range.from == head.len())
                .unwrap()
                .range;
            let out = apply(
                &source,
                EditIntent::ReplaceLiteral {
                    range,
                    text: String::new(),
                },
            );
            let delimiter = if tail.is_empty() { "" } else { "``" };
            assert_eq!(out.source, format!("{head}{delimiter}{tail}\n\n{query}"));
            assert!(
                embedded_query_sources(&out.source)[0].range.writable,
                "{}",
                out.source
            );
            assert!(native_html(&out.source).contains(r#"href="https://example.org""#));
        }
    }
    for prefix in ["`code`", "- `code`", "``#let metadata = none"] {
        assert!(
            !embedded_query_sources(&format!("{prefix}\n\n{query}"))[0]
                .range
                .writable
        );
    }
}

#[test]
fn literal_after_an_automatic_link_keeps_its_target_and_the_following_format() {
    let head = "https://example.org";
    for (raw, text, expected, tail, tag) in [
        ("，foo", "foo", r"\u{66}oo", "#strong[乙]", "<strong"),
        ("，中文", "中文", "中文", "", ""),
        ("，a*b", "a*b", r"\u{61}\*b", "", ""),
        ("，a_b", "a_b", r"\u{61}\_b", "", ""),
        ("，--b", "–b", r"\u{2013}b", "", ""),
        ("，[1]乙", "[1]乙", r"\u{5b}1\]乙", "", ""),
        ("，[", "[", "``[", "*字*]乙", "<strong"),
        ("，", "", "``", "#strong[abc]", "<strong"),
        ("，", "", "``", "*word*", "<strong"),
        ("，", "", "``", "_word_", "<em"),
        ("，", "", "", " #strong[abc]", "<strong"),
        ("，", "", "", "", ""),
    ] {
        let source = format!("{head}{raw}{tail}");
        let original = inspect_editor(&source)
            .literal_regions
            .into_iter()
            .find(|r| r.range.from == head.len())
            .unwrap();
        assert_eq!(original.preceding, Some(LiteralPredecessor::AutoLink));
        let out = apply(
            &source,
            EditIntent::ReplaceLiteral {
                range: original.range,
                text: text.into(),
            },
        );
        assert_eq!(out.source, format!("{head}{expected}{tail}"));
        let html = native_html(&out.source);
        assert!(
            html.contains(r#"href="https://example.org""#) && html.contains(tag),
            "{html}"
        );
        if raw == "，foo" {
            let next = out
                .map
                .literal_regions
                .iter()
                .find(|r| r.text == "foo")
                .unwrap();
            let again = apply(
                &out.source,
                EditIntent::ReplaceLiteral {
                    range: next.range.clone(),
                    text: "foo后".into(),
                },
            );
            assert_eq!(again.source, format!("{head}{expected}后{tail}"));
            assert!(native_html(&again.source).contains(r#"href="https://example.org""#));
        }
    }
}

#[test]
fn literal_after_reference_cannot_redirect_to_another_real_heading() {
    let head = "#set heading(numbering: \"1.\")\n= 甲 <a>\n\n= 乙 <ab>\n\n@a";
    for (raw, text, expected, tail) in [
        ("，b", "b", "/**/b", ""),
        ("，中文", "中文", "/**/中文", ""),
        ("，.foo", ".foo", "/**/.foo", ""),
        ("，[1]", "[1]", "/**/[1]", ""),
        ("，", "", "/**/", "_word_"),
        ("，", "", "", "#strong[乙]"),
    ] {
        let source = format!("{head}{raw}{tail}");
        let original = inspect_editor(&source)
            .literal_regions
            .into_iter()
            .find(|r| r.range.from == head.len())
            .unwrap();
        assert_eq!(original.preceding, Some(LiteralPredecessor::Reference));
        let out = apply(
            &source,
            EditIntent::ReplaceLiteral {
                range: original.range,
                text: text.into(),
            },
        );
        assert_eq!(out.source, format!("{head}{expected}{tail}"));
        let html = native_html(&out.source);
        assert!(
            html.contains("href=\"#a\"") && !html.contains("href=\"#ab\""),
            "{html}"
        );
    }
    for before in [
        "@a[补注]",
        "@a ",
        "https://example.org ",
        "#link(\"https://example.org\")[网页]",
    ] {
        let source = format!("{before}，b");
        let original = inspect_editor(&source)
            .literal_regions
            .into_iter()
            .find(|r| r.range.from == before.len())
            .unwrap();
        assert_eq!(original.preceding, None, "{source}");
    }
}

#[test]
fn bare_code_and_literal_text_keep_distinct_tokens_across_repeated_edits() {
    for (head, tail) in [
        ("#let p = [甲]\n#let pfoo = [丙]\n#p", "#strong[乙]"),
        ("#let p_ = [甲]\n#p_", ""),
        ("#let p- = [甲]\n#p-", ""),
        ("#let p = (x: [甲])\n#p.x", ""),
        ("#let 文字 = [甲]\n#文字", ""),
        ("#let p = [甲]\n#table(columns: 1, [#p", "])"),
    ] {
        for (raw, text, expected) in [
            (",foo", "foo", "/**/foo"),
            (",中文", "中文", "/**/中文"),
            (",3", "3", "/**/3"),
            (",--b", "–b", "/**/--b"),
            (",---b", "—b", "/**/---b"),
            (",-?b", "\u{ad}b", "/**/-?b"),
            (",a*b", "a*b", "/**/a*b"),
            (",1. 物品", "1. 物品", "/**/1. 物品"),
            (",旧", "foo", "/**/foo"),
            (r",\a", "a", r"\a"),
            (",...b", "…b", "...b"),
        ] {
            let source = format!("{head}{raw}{tail}");
            let region = inspect_editor(&source)
                .literal_regions
                .into_iter()
                .find(|r| r.range.from == head.len())
                .unwrap();
            let out = apply(
                &source,
                EditIntent::ReplaceLiteral {
                    range: region.range,
                    text: text.into(),
                },
            );
            assert_eq!(out.source, format!("{head}{expected}{tail}"), "{source}");
            let next = out
                .map
                .literal_regions
                .iter()
                .find(|r| r.role == region.role && r.text == text)
                .unwrap();
            assert_eq!(
                next.range.raw,
                expected.strip_prefix("/**/").unwrap_or(expected)
            );
            if raw == ",foo" {
                let continued = apply(
                    &out.source,
                    EditIntent::ReplaceLiteral {
                        range: next.range.clone(),
                        text: "foo后".into(),
                    },
                );
                assert_eq!(continued.source, format!("{head}/**/foo后{tail}"));
                native(&continued.source);
            }
        }
    }
}

#[test]
fn quantities_and_adjacent_markup_keep_their_own_token_boundaries() {
    for (head, raw, text, expected, tail) in [
        ("#1", ",2", "2", "/**/2", ""),
        ("#1.", ",中文", "中文", "/**/中文", ""),
        ("#1.2", ",%", "%", "/**/%", ""),
        ("#1e-3", ",2", "2", "/**/2", ""),
        ("#1pt", ",foo", "foo", "/**/foo", ""),
        ("#1%", ",foo", "foo", "/**/foo", ""),
        ("#1", ",中文", "中文", "中文", ""),
        (
            "#let p = [甲]\n#p/**/",
            "1. 物品",
            "1. 物品甲",
            "1. 物品甲",
            "",
        ),
        ("#(1)", ",foo", "foo", "foo", ""),
        ("#strong[甲]", ",foo", "foo", "foo", ""),
        ("#let p = [甲]\n#p", ",", "", "/**/", "*word*"),
        ("#let p = [甲]\n#p", ",", "", "/**/", "_word_"),
    ] {
        let source = format!("{head}{raw}{tail}");
        let range = inspect_editor(&source)
            .literal_regions
            .into_iter()
            .find(|r| r.range.from == head.len())
            .unwrap()
            .range;
        let out = apply(
            &source,
            EditIntent::ReplaceLiteral {
                range,
                text: text.into(),
            },
        );
        assert_eq!(out.source, format!("{head}{expected}{tail}"), "{source}");
        if text.is_empty() {
            assert!(out.map.literal_regions.iter().any(|r| r.text == "word"));
        }
        native(&out.source);
    }
}

#[test]
fn a_literal_after_native_bold_stays_independently_editable() {
    let source = "甲x;乙";
    let mut range = inspect_editor(source).literal_regions[0].range.clone();
    range.raw = "甲".into();
    range.to = range.raw.len();
    range.utf16_to = 1;
    let bold = apply(
        source,
        EditIntent::SetInline {
            range,
            format: InlineFormat::Strong,
        },
    );
    assert_eq!(bold.source, "#strong[甲]x;乙");
    for (head, raw, expected) in [
        ("#strong[甲]", "x;乙", r"\;乙"),
        ("#let p_ = [甲]\n#p_", ",;乙", r"\;乙"),
        ("*甲*", "x;乙", ";乙"),
        ("#strong[甲]/**/", "x;乙", ";乙"),
    ] {
        let source = format!("{head}{raw}");
        let region = inspect_editor(&source)
            .literal_regions
            .into_iter()
            .find(|r| r.range.from == head.len())
            .unwrap();
        let out = apply(
            &source,
            EditIntent::ReplaceLiteral {
                range: region.range,
                text: ";乙".into(),
            },
        );
        assert_eq!(out.source, format!("{head}{expected}"));
        native(&out.source);
    }
}

#[test]
fn literal_minimal_patch_preserves_soft_wrap_and_crlf_paragraph_bytes() {
    let source = "第一段\r\n同段换行\r\n\r\n第二段";
    let map = inspect_editor(source);
    let region = &map.literal_regions[0];
    assert_eq!(region.text, "第一段 同段换行\n\n第二段");
    let out = apply(
        source,
        EditIntent::ReplaceLiteral {
            range: region.range.clone(),
            text: format!("{}追加", region.text),
        },
    );
    assert_eq!(out.patches.len(), 1);
    assert_eq!(out.patches[0].from, source.len());
    assert_eq!(out.source, format!("{source}追加"));
    native(&out.source);
}

#[test]
fn native_string_codec_roundtrips_controls_quotes_and_unicode() {
    for text in ["中文😀\\\"", "line\n\r\ttab", "\u{0008}\u{000c}\u{001f}"] {
        let encoded = encode_string(text).unwrap();
        let parsed = typst_syntax::Source::detached(format!("#{encoded}"));
        let decoded = parsed
            .root()
            .children()
            .find_map(|n| n.cast::<typst_syntax::ast::Str>())
            .unwrap()
            .get();
        assert_eq!(decoded, text);
    }
}

#[test]
fn native_string_title_edits_and_deletion_preserve_document_author() {
    let source = "#set document(title: \"标题\", author: \"作者\")\n#title()\n\n正文";
    let map = inspect_editor(source);
    assert_eq!(map.title.status, "writable");
    let a = apply(
        source,
        EditIntent::SetTitle {
            text: Some("新标题".into()),
        },
    );
    native(&a.source);
    assert!(a.source.contains("title: \"新标题\""));
    let b = apply(&a.source, EditIntent::SetTitle { text: None });
    native(&b.source);
    assert!(b.source.contains("author: \"作者\""));
    assert!(!b.source.contains("title:"));
    let orphan = "#title[A]\n= 非副标题 <weftext-subtitle>";
    assert_eq!(
        inspect_editor(orphan).subtitle.status,
        "unsupported-role-label"
    );
}

#[test]
fn common_header_span_cells_have_unique_local_writers_without_grid_flattening() {
    let source =
        "#table(columns: 2, table.header([甲], [乙]), table.cell(colspan:2)[合并], [一], [二])";
    let map = inspect_editor(source);
    let table = map
        .structures
        .iter()
        .find(|s| s.kind == "table")
        .unwrap()
        .table
        .as_ref()
        .unwrap();
    assert!(!table.grid_writable);
    assert_eq!(table.cells.len(), 5);
    let cell = table.cells.iter().find(|c| c.raw == "合并").unwrap();
    let out = apply(
        source,
        EditIntent::SetTableCell {
            range: cell.clone(),
            text: "修改合并内容".into(),
        },
    );
    native(&out.source);
    assert!(out.source.contains("table.cell(colspan:2)[修改合并内容]"));
    assert!(out.source.contains("table.header([甲], [乙])"));
    for source in [
        "#table(columns:(1fr,2fr),[甲],[乙])",
        "#table(columns:2, /*行注释*/ [甲],[乙])",
    ] {
        let map = inspect_editor(source);
        assert!(
            !map.structures
                .iter()
                .find(|s| s.kind == "table")
                .unwrap()
                .table
                .as_ref()
                .unwrap()
                .grid_writable
        );
    }
}

#[test]
fn literal_codec_preserves_spaces_tabs_and_continuous_trailing_space() {
    let source = encode_literal("a  b\t ").unwrap();
    let map = inspect_editor(&source);
    assert_eq!(map.literal_regions[0].text, "a  b\t ");
    let out = apply(
        &source,
        EditIntent::ReplaceLiteral {
            range: map.literal_regions[0].range.clone(),
            text: "a  b\t 后续 ".into(),
        },
    );
    native(&out.source);
    assert_eq!(out.map.literal_regions[0].text, "a  b\t 后续 ");
    let empty = apply(
        "",
        EditIntent::ReplaceLiteral {
            range: inspect_editor("").literal_regions[0].range.clone(),
            text: "  ".into(),
        },
    );
    assert_eq!(empty.map.literal_regions[0].text, "  ");
}

#[test]
fn run_in_keeps_root_metadata_certified_and_rejects_custom_counter_scope() {
    let metadata =
        "#metadata((id: \"32eb9a12-e752-4bfa-8cdf-65e00f23ac26\", types: ())) <weftext>\n";
    let source = format!("{metadata}== 方法 <methods:one>\n\n正文。");
    let map = inspect_editor(&source);
    let heading = map.structures.iter().find(|s| s.kind == "heading").unwrap();
    let out = apply(
        &source,
        EditIntent::SetRunIn {
            range: heading.range.clone(),
            enabled: true,
        },
    );
    native(&out.source);
    assert!(out.source.starts_with(metadata));
    assert_eq!(inspect_metadata(&out.source).identity_status, "valid");
    assert!(out.map.unavailable_reason.is_none());
    for prefix in [
        "#set heading(numbering: n => str(n))\n",
        "#counter(heading).update(0)\n",
    ] {
        let source = format!("{prefix}== 方法\n正文");
        let map = inspect_editor(&source);
        let heading = map.structures.iter().find(|s| s.kind == "heading").unwrap();
        assert!(
            edit(
                &source,
                &EditRequest {
                    source_hash: source_hash(&source),
                    intent: EditIntent::SetRunIn {
                        range: heading.range.clone(),
                        enabled: true
                    }
                }
            )
            .is_err()
        );
    }
}

#[test]
fn empty_and_retyped_list_slots_split_repeatedly_without_inverting_custom_boxes() {
    let a = apply(
        "- 甲",
        EditIntent::ListEdit {
            range: inspect_editor("- 甲").structures[0].range.clone(),
            action: ListAction::Split { at: 1 },
        },
    );
    let empty = a
        .map
        .structures
        .iter()
        .rfind(|s| s.kind == "bulletListItem")
        .unwrap();
    let b = apply(
        &a.source,
        EditIntent::ListEdit {
            range: empty.range.clone(),
            action: ListAction::Split { at: 0 },
        },
    );
    native(&b.source);
    assert_eq!(
        b.map
            .structures
            .iter()
            .filter(|s| s.kind == "bulletListItem")
            .count(),
        3
    );
    let slot = b
        .map
        .literal_regions
        .iter()
        .find(|r| r.text.is_empty())
        .unwrap();
    let c = apply(
        &b.source,
        EditIntent::ReplaceLiteral {
            range: slot.range.clone(),
            text: "中文😀".into(),
        },
    );
    let item = c
        .map
        .structures
        .iter()
        .find(|s| s.body.as_ref().is_some_and(|b| b.raw == "#box[中文😀]"))
        .unwrap();
    let d = apply(
        &c.source,
        EditIntent::ListEdit {
            range: item.range.clone(),
            action: ListAction::Split { at: 2 },
        },
    );
    native(&d.source);
    assert!(d.source.contains("- 中文\n- 😀"));
    for source in [
        "- #box(width:20pt)[正文]",
        "#let box(body)=body\n- #box[正文]",
    ] {
        let item = inspect_editor(source)
            .structures
            .into_iter()
            .find(|s| s.kind == "bulletListItem")
            .unwrap();
        assert!(
            edit(
                source,
                &EditRequest {
                    source_hash: source_hash(source),
                    intent: EditIntent::ListEdit {
                        range: item.range,
                        action: ListAction::Split { at: 1 }
                    }
                }
            )
            .is_err()
        );
    }
}

#[test]
fn native_raw_replacement_uses_adaptive_delimiters_and_preserves_neighbors() {
    let source = "前文 `旧代码` 后文\n\n```rust\nlet x=1;\n```";
    let map = inspect_editor(source);
    let raw = map
        .structures
        .iter()
        .find(|s| s.kind == "blockRaw")
        .unwrap();
    assert_eq!(raw.language.as_deref(), Some("rust"));
    let out = apply(
        source,
        EditIntent::ReplaceRaw {
            range: raw.range.clone(),
            text: "中文 `\n```\n结尾".into(),
            language: Some("typ".into()),
            block: true,
        },
    );
    native(&out.source);
    assert!(out.source.starts_with("前文 `旧代码` 后文\n\n"));
    assert!(out.source.contains("````typ"));
    let raw = out
        .map
        .structures
        .iter()
        .find(|s| s.kind == "blockRaw")
        .unwrap();
    assert_eq!(raw.language.as_deref(), Some("typ"));
    assert_eq!(raw.body.as_ref().unwrap().raw, "中文 `\n```\n结尾");
}

#[test]
fn source_heading_level_rule_disables_level_writer_without_losing_text_writer() {
    let source = "#set heading(offset:2)\n= 标题\n\n正文";
    let map = inspect_editor(source);
    let heading = map.structures.iter().find(|s| s.kind == "heading").unwrap();
    assert!(!heading.level_writable);
    assert_eq!(heading.level, Some(1));
    assert_eq!(
        heading
            .level_reason
            .as_ref()
            .map(|reason| &reason.explanation),
        Some(&UiMessage::error_engine_reason_heading_level_rule())
    );
    assert!(
        edit(
            source,
            &EditRequest {
                source_hash: source_hash(source),
                intent: EditIntent::SetHeadingLevel {
                    range: heading.range.clone(),
                    level: 2
                }
            }
        )
        .is_err()
    );
    assert!(map.literal_regions.iter().any(|r| r.text == "标题"));
    native(source);
}

#[test]
fn list_indent_requires_a_real_preceding_sibling() {
    let source = "- 甲\n- 乙";
    let map = inspect_editor(source);
    let first = map
        .structures
        .iter()
        .find(|s| s.kind == "bulletListItem")
        .unwrap();
    assert!(
        edit(
            source,
            &EditRequest {
                source_hash: source_hash(source),
                intent: EditIntent::ListEdit {
                    range: first.range.clone(),
                    action: ListAction::Indent
                }
            }
        )
        .is_err()
    );
    let second = map
        .structures
        .iter()
        .rfind(|s| s.kind == "bulletListItem")
        .unwrap();
    let out = apply(
        source,
        EditIntent::ListEdit {
            range: second.range.clone(),
            action: ListAction::Indent,
        },
    );
    native(&out.source);
    assert_eq!(out.source, "- 甲\n  - 乙");
    let second = out
        .map
        .structures
        .iter()
        .rfind(|s| s.kind == "bulletListItem")
        .unwrap();
    let restored = apply(
        &out.source,
        EditIntent::ListEdit {
            range: second.range.clone(),
            action: ListAction::Outdent,
        },
    );
    assert_eq!(restored.source, source);
}
