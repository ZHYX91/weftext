use weftext_engine::*;

fn run(source: &str, intent: EditIntent) -> Result<EditOutput, EngineError> {
    edit(
        source,
        &EditRequest {
            source_hash: source_hash(source),
            intent,
        },
    )
}

#[test]
fn convert_one_root_block_preserves_unicode_formatting_and_all_other_bytes() {
    let source = "#metadata((note: true))\r\n\r\n第一 *段*😀\r\n\r\n= 标题\r\n\r\n尾段";
    let map = inspect_editor(source);
    assert_eq!(map.body_blocks.len(), 3);
    let block = &map.body_blocks[0];
    let out = run(
        source,
        EditIntent::ConvertBodyBlock {
            range: block.range.clone(),
            target: "heading".into(),
            level: Some(2),
        },
    )
    .unwrap();
    assert_eq!(
        out.source,
        source.replacen("第一 *段*😀", "== 第一 *段*😀", 1)
    );
    assert_eq!(out.patches.len(), 1);
    let heading = &inspect_editor(&out.source).body_blocks[0];
    let back = run(
        &out.source,
        EditIntent::ConvertBodyBlock {
            range: heading.range.clone(),
            target: "paragraph".into(),
            level: None,
        },
    )
    .unwrap();
    assert_eq!(back.source, source);
}

#[test]
fn move_only_adjacent_blank_separated_blocks_preserves_eol_and_prefix() {
    let source = "#metadata((note: true))\r\n\r\n前段😀\r\n\r\n= 标题\r\n\r\n尾段";
    let map = inspect_editor(source);
    let out = run(
        source,
        EditIntent::MoveBodyBlock {
            range: map.body_blocks[1].range.clone(),
            direction: "up".into(),
        },
    )
    .unwrap();
    assert_eq!(
        out.source,
        source.replace("前段😀\r\n\r\n= 标题", "= 标题\r\n\r\n前段😀")
    );
    let map = inspect_editor(&out.source);
    let back = run(
        &out.source,
        EditIntent::MoveBodyBlock {
            range: map.body_blocks[0].range.clone(),
            direction: "down".into(),
        },
    )
    .unwrap();
    assert_eq!(back.source, source);
}

#[test]
fn stale_nested_generated_labels_and_rule_barriers_never_gain_block_writers() {
    for source in ["#let f() = [生成]\n#f()", "#block[嵌套]", "= 标题 <label>"] {
        assert!(inspect_editor(source).body_blocks.is_empty(), "{source}");
    }
    let source = "前段\n\n// 保留注释\n\n后段";
    let map = inspect_editor(source);
    assert!(
        run(
            source,
            EditIntent::MoveBodyBlock {
                range: map.body_blocks[0].range.clone(),
                direction: "down".into()
            }
        )
        .is_err()
    );
    let source = "普通段落";
    let block = inspect_editor(source).body_blocks.remove(0);
    let request = EditRequest {
        source_hash: source_hash(source),
        intent: EditIntent::ConvertBodyBlock {
            range: block.range,
            target: "heading".into(),
            level: Some(1),
        },
    };
    assert!(edit("已改稿", &request).is_err());
}

#[test]
fn conversion_refuses_multiline_or_overridden_heading_semantics() {
    for source in [
        "第一行\n第二行",
        "#set heading(offset: 2)\n\n正文",
        "#let heading = text\n\n正文",
    ] {
        let map = inspect_editor(source);
        let block = map.body_blocks.last().unwrap();
        assert!(
            run(
                source,
                EditIntent::ConvertBodyBlock {
                    range: block.range.clone(),
                    target: "heading".into(),
                    level: Some(1)
                }
            )
            .is_err(),
            "{source}"
        );
    }
}

#[test]
fn image_path_is_encoded_as_one_native_string_and_shadowed_binding_refuses() {
    let source = "正文";
    let out = run(
        source,
        EditIntent::InsertBlock {
            at: source.len(),
            block: BlockInsert::Image {
                path: "assets/中文\"#图片.png".into(),
                alt: "图片".into(),
            },
        },
    )
    .unwrap();
    assert!(
        out.source
            .contains("#image(\"assets/中文\\\"#图片.png\", alt: \"图片\")")
    );
    let source = "#let image = text\n\n正文";
    assert!(
        run(
            source,
            EditIntent::InsertBlock {
                at: source.len(),
                block: BlockInsert::Image {
                    path: "a.png".into(),
                    alt: "".into()
                }
            }
        )
        .is_err()
    );
}

#[test]
fn contextual_table_insertion_keeps_unicode_cursor_and_positions_first_cell() {
    let source = "= 第一节\r\n\r\n保留😀\r\n\r\n= 第二节\r\n\r\n前文后文";
    let at = source.find("后文").unwrap();
    let result = run(
        source,
        EditIntent::InsertBlock {
            at,
            block: BlockInsert::Table {
                columns: 2,
                cells: vec!["甲".into(), "乙".into()],
            },
        },
    )
    .unwrap();
    assert_eq!(result.patches.len(), 1);
    assert_eq!(result.patches[0].from, at);
    assert!(
        result
            .source
            .starts_with(&format!("{}\r\n\r\n#table", &source[..at]))
    );
    assert!(result.source.ends_with("\r\n\r\n后文"));
    let table = result
        .map
        .structures
        .iter()
        .find_map(|s| s.table.as_ref())
        .unwrap();
    assert_eq!(result.selection.from, table.cells[0].utf16_from);
    assert_eq!(result.selection.to, result.selection.from);
}

#[test]
fn contextual_insertion_checks_native_root_and_protects_crlf_and_labels() {
    for (source, needle) in [
        ("#block[段落]", "落"),
        ("= 标题 <label>", "题"),
        ("前\r\n\r\n后", "\n"),
        ("// 中文注释", "注"),
        ("*加粗段落*", "段"),
    ] {
        let at = source.find(needle).unwrap();
        assert!(
            run(
                source,
                EditIntent::InsertBlock {
                    at,
                    block: BlockInsert::Paragraph {
                        text: "新增".into()
                    },
                }
            )
            .is_err(),
            "{source}"
        );
    }
    let source = "前段\n\n\n后段";
    let output = run(
        source,
        EditIntent::InsertBlock {
            at: source.find('\n').unwrap() + 2,
            block: BlockInsert::Paragraph {
                text: "记录".into(),
            },
        },
    )
    .unwrap();
    assert_eq!(output.source, "前段\n\n记录\n\n后段");
}

#[test]
fn moving_a_section_preserves_its_labels_text_math_table_and_nested_headings() {
    let first = "= 方法 <methods>\n\n中文 😀\n\n== 数据\n\n#table(columns: 1, [表格])\n\n$x + y$";
    let second = "= 结果\n\n见 @methods";
    let source = format!("{first}\n\n{second}\n");
    let heading = inspect_editor(&source)
        .structures
        .into_iter()
        .find(|s| s.kind == "heading")
        .unwrap();
    let moved = run(
        &source,
        EditIntent::MoveSection {
            range: heading.range,
            direction: "down".into(),
            neighbor: None,
        },
    )
    .unwrap();
    assert_eq!(moved.source, format!("{second}\n\n{first}\n"));
    assert_eq!(moved.patches.len(), 1);
    assert_eq!(moved.selection.from, second.encode_utf16().count() + 2);
}

#[test]
fn moving_a_section_refuses_scope_changes_and_cannot_cross_a_parent() {
    let source = "= 一\n\n== 二\n\n#let x = 2\n\n= 三";
    for (title, direction) in [("= 一", "down"), ("== 二", "down")] {
        let h = inspect_editor(source)
            .structures
            .into_iter()
            .find(|s| s.range.raw == title)
            .unwrap();
        assert!(
            run(
                source,
                EditIntent::MoveSection {
                    range: h.range,
                    direction: direction.into(),
                    neighbor: None,
                }
            )
            .is_err()
        );
    }
}

#[test]
fn a_section_drop_requires_the_exact_adjacent_native_heading() {
    let source = "= 一\n\n甲\n\n= 二\n\n乙\n\n= 三\n\n丙";
    let headings: Vec<_> = inspect_editor(source)
        .structures
        .into_iter()
        .filter(|item| item.kind == "heading")
        .map(|item| item.range)
        .collect();
    let drop_on = |neighbor: SourceRange| {
        run(
            source,
            EditIntent::MoveSection {
                range: headings[0].clone(),
                direction: "down".into(),
                neighbor: Some(neighbor),
            },
        )
    };
    assert_eq!(
        drop_on(headings[1].clone()).unwrap().source,
        "= 二\n\n乙\n\n= 一\n\n甲\n\n= 三\n\n丙"
    );
    assert!(drop_on(headings[2].clone()).is_err());
    let mut stale = headings[1].clone();
    stale.raw = "= 旧".into();
    assert!(drop_on(stale).is_err());
}

#[test]
fn linking_selected_words_wraps_only_their_certified_native_source() {
    let source = "之前 😀 选段 之后";
    let from = source.find("选段").unwrap();
    let to = from + "选段".len();
    let mut range = inspect_editor(source).literal_regions.remove(0).range;
    range.from = from;
    range.to = to;
    range.utf16_from = source[..from].encode_utf16().count();
    range.utf16_to = source[..to].encode_utf16().count();
    range.raw = "选段".into();
    let out = run(
        source,
        EditIntent::SetLink {
            range: range.clone(),
            target: "https://example.org".into(),
            text: None,
        },
    )
    .unwrap();
    assert_eq!(
        out.source,
        "之前 😀 #link(\"https://example.org\")[选段] 之后"
    );
    assert!(
        run(
            source,
            EditIntent::SetLink {
                range,
                target: "javascript:alert(1)".into(),
                text: None,
            }
        )
        .is_err()
    );
}

fn link_range(source: &str, from: usize, to: usize) -> SourceRange {
    SourceRange {
        from,
        to,
        utf16_from: source[..from].encode_utf16().count(),
        utf16_to: source[..to].encode_utf16().count(),
        raw: source[from..to].into(),
        writable: true,
    }
}

#[test]
fn link_label_wire_supports_exact_replacement_caret_and_original_markup() {
    let source = "前😀甲\\#乙后";
    let start = "前😀".len();
    let end = start + "甲\\#乙".len();
    let selection = link_range(source, start, end);
    let mut wire = serde_json::json!({
        "kind": "setLink", "target": "../B/B.typ", "range": selection
    });
    let make = |wire: &serde_json::Value| {
        run(source, serde_json::from_value(wire.clone()).unwrap()).unwrap()
    };
    assert_eq!(make(&wire).source, "前😀#link(\"../B/B.typ\")[甲\\#乙]后");
    wire["text"] = serde_json::json!("新]#panic(\"x\")");
    let replaced = make(&wire);
    assert_eq!(
        replaced.source,
        r#"前😀#link("../B/B.typ")[新\]\#panic(\"x\")]后"#
    );
    assert_eq!(replaced.patches.len(), 1);
    assert_eq!(replaced.patches[0].expected, selection.raw);
    wire["range"] = serde_json::json!(link_range(source, start, start));
    wire["text"] = serde_json::json!("速记");
    let inserted = make(&wire);
    assert_eq!(inserted.source, "前😀#link(\"../B/B.typ\")[速记]甲\\#乙后");
    assert_eq!(inserted.patches[0].expected, "");
    let empty = run(
        "",
        EditIntent::SetLink {
            range: link_range("", 0, 0),
            target: "B.typ".into(),
            text: Some("速记".into()),
        },
    )
    .unwrap();
    assert_eq!(empty.source, "#link(\"B.typ\")[速记]");
}

#[test]
fn inline_link_boundaries_preserve_adjacent_markup_and_query_binding() {
    let dir = tempfile::TempDir::new().unwrap();
    let engine = Engine::new_with_system_fonts(false).unwrap();
    for tail in ["[1]", "(1)", ";字", ".field"] {
        let source = format!("资料{tail}");
        for (from, text) in [(0, None), (0, Some("参考")), ("资料".len(), Some("参考"))] {
            let linked = run(
                &source,
                EditIntent::SetLink {
                    range: link_range(&source, from, "资料".len()),
                    target: "B.typ".into(),
                    text: text.map(String::from),
                },
            )
            .unwrap();
            let label = text.unwrap_or("资料");
            assert_eq!(
                linked.source,
                format!("{}#link(\"B.typ\")[{label}]/**/{tail}", &source[..from])
            );
            let query = format!("{}\n\n#metadata((x: 1)) <weftext-query-a>", linked.source);
            assert!(certify_metadata_declaration(&query, "weftext-query-a").is_some());
            let out = engine
                .render(&linked.source, &dir.path().join("note.typ"), dir.path())
                .unwrap();
            assert!(out.ok, "{} {:?}", linked.source, out.diagnostics);
        }
        let stable = insert_native_link(
            &source,
            &source_hash(&source),
            "资料".len(),
            "https://example.org",
            "参考",
        )
        .unwrap();
        assert!(stable.source.ends_with(&format!("]/**/{tail}")));
    }
}

#[test]
fn visual_link_keeps_whole_certified_paragraph_breaks() {
    for gap in ["\n\n", "\r\n\r\n"] {
        let source = format!("前甲{gap}乙后");
        let from = "前".len();
        let to = source.find('后').unwrap();
        let link = |start, end| {
            run(
                &source,
                EditIntent::SetLink {
                    range: link_range(&source, start, end),
                    target: "B".into(),
                    text: None,
                },
            )
        };
        let edit = link(from, to).unwrap();
        assert_eq!(edit.source, format!("前#link(\"B\")[甲{gap}乙]后"));
        assert_eq!(edit.patches.len(), 1);
        let inside = "前甲".len() + gap.len() / 2;
        assert!(link(from, inside).is_err());
        assert!(link(inside, to).is_err());
    }
}

#[test]
fn link_boundaries_cannot_reinterpret_literal_marks_inside_or_outside_the_label() {
    for source in ["a_b_c", "a*b*c", "X-123"] {
        let link = |from, to, label: Option<&str>| {
            run(
                source,
                EditIntent::SetLink {
                    range: link_range(source, from, to),
                    target: "B.typ".into(),
                    text: label.map(String::from),
                },
            )
        };
        let (start, end) = if source == "X-123" { (0, 1) } else { (2, 3) };
        assert!(link(1, if start == 0 { 5 } else { 4 }, None).is_err());
        assert!(link(start, end, None).is_err());
        assert!(link(start, end, Some("Q")).is_err());
        assert!(link(end, end, Some("Q")).is_err());
        let whole = link(0, source.len(), None).unwrap();
        assert_eq!(whole.source, format!(r#"#link("B.typ")[{source}]"#));
        assert!(
            insert_native_link(
                source,
                &source_hash(source),
                end,
                "https://example.org",
                "Q"
            )
            .is_err()
        );
    }
}

#[test]
fn edit_the_text_after_a_link_or_style_in_its_original_markup_context() {
    for tail in [
        "- 项目",
        "= 价格",
        "1. 物品",
        "+ 物品",
        "/ 名词: 解释",
        "-123",
        "...",
        "中--文",
    ] {
        let source = format!("原文 {tail}");
        let range = link_range(&source, 0, "原文".len());
        for intent in [
            EditIntent::SetLink {
                range: range.clone(),
                target: "B.typ".into(),
                text: None,
            },
            EditIntent::SetInline {
                range,
                format: InlineFormat::Strong,
            },
        ] {
            let formatted = run(&source, intent).unwrap();
            let rest = formatted
                .map
                .literal_regions
                .iter()
                .find(|r| r.range.raw == tail)
                .unwrap();
            let text = format!("{}新", rest.text);
            let out = run(
                &formatted.source,
                EditIntent::ReplaceLiteral {
                    range: rest.range.clone(),
                    text: text.clone(),
                },
            )
            .unwrap();
            assert!(out.source.starts_with(&formatted.source[..rest.range.from]));
            assert!(
                out.map
                    .literal_regions
                    .iter()
                    .any(|r| r.role == "body" && r.text == text)
            );
        }
    }
}

#[test]
fn inline_formatting_preserves_literal_suffixes_and_paragraph_markers() {
    for (format, name) in [
        (InlineFormat::Strong, "strong"),
        (InlineFormat::Emph, "emph"),
        (InlineFormat::Strike, "strike"),
    ] {
        for (source, text, prefix, label, tail) in [
            ("资料;乙", "资料", "", "资料", "/**/;乙"),
            ("资料(1)", "资料", "", "资料", "/**/(1)"),
            ("资料[1]", "资料", "", "资料", "/**/[1]"),
            ("资料.abc", "资料", "", "资料", "/**/.abc"),
            ("原文 - 项目", "- 项目", "原文 ", r"\- 项目", ""),
            ("原文 = 价格", "= 价格", "原文 ", r"\= 价格", ""),
            ("原文 1. 数据", "1. 数据", "原文 ", r"1\. 数据", ""),
        ] {
            let result = run(
                source,
                EditIntent::SetInline {
                    range: link_range(source, prefix.len(), prefix.len() + text.len()),
                    format,
                },
            )
            .unwrap();
            assert_eq!(result.source, format!("{prefix}#{name}[{label}]{tail}"));
        }
        let source = "a_b_c";
        assert!(
            run(
                source,
                EditIntent::SetInline {
                    range: link_range(source, 2, 3),
                    format,
                }
            )
            .is_err()
        );
    }
}

#[test]
fn wrapping_plain_labels_does_not_create_headings_or_lists() {
    for (label, escaped) in [
        ("= 价格", r"\= 价格"),
        ("- 项目", r"\- 项目"),
        ("1. 物品", r"1\. 物品"),
        ("+ 物品", r"\+ 物品"),
        ("/ 术语: 文字", r"\/ 术语: 文字"),
    ] {
        let source = format!("原文 {label}");
        let edit = run(
            &source,
            EditIntent::SetLink {
                range: link_range(&source, "原文 ".len(), source.len()),
                target: "B".into(),
                text: None,
            },
        )
        .unwrap();
        assert_eq!(edit.source, format!(r#"原文 #link("B")[{escaped}]"#));
        assert!(
            edit.map
                .literal_regions
                .iter()
                .any(|r| r.role == "link" && r.text == label)
        );
    }
}

#[test]
fn citation_panel_links_never_nest_inside_mapped_labels() {
    for label in ["甲乙", "*甲乙*"] {
        let source = format!("= 标题 <section>\n#link(\"A\")[{label}]");
        let hash = source_hash(&source);
        let at = source.find('乙').unwrap();
        assert!(insert_native_link(&source, &hash, at, "B", "新").is_err());
        assert!(insert_native_cross_link(&source, &hash, at, "section", "新").is_err());
    }
}

#[test]
fn visual_links_never_nest_even_through_formatting() {
    for source in [r#"#link("A")[甲]"#, r#"#link("A")[*甲*]"#] {
        let start = source.find('甲').unwrap();
        let end = start + '甲'.len_utf8();
        for (from, to, text) in [
            (start, end, None),
            (start, end, Some("新")),
            (start, start, Some("新")),
            (end, end, Some("新")),
        ] {
            assert!(
                run(
                    source,
                    EditIntent::SetLink {
                        range: link_range(source, from, to),
                        target: "B".into(),
                        text: text.map(String::from),
                    },
                )
                .is_err(),
                "{source} {from}..{to}"
            );
        }
    }
}

#[test]
fn links_require_a_supported_target_standard_binding_and_exact_literal_slot() {
    for (source, target) in [
        ("#let link(dest, body) = [替代内容]\n原文", "B.typ"),
        ("原文", "javascript:alert(1)"),
        ("原文", ""),
    ] {
        let start = source.find("原文").unwrap();
        for (end, text) in [
            (source.len(), None),
            (source.len(), Some("新")),
            (start, Some("新")),
        ] {
            assert!(
                run(
                    source,
                    EditIntent::SetLink {
                        range: link_range(source, start, end),
                        target: target.into(),
                        text: text.map(String::from)
                    }
                )
                .is_err(),
                "{source} {target}"
            );
        }
        assert!(
            run(
                source,
                EditIntent::InsertBlock {
                    at: source.len(),
                    block: BlockInsert::Link {
                        target: target.into(),
                        text: "新".into()
                    }
                }
            )
            .is_err()
        );
    }
    let source = "a\\#b\r\n\r\nc *d* e #let x = 1\nf";
    let reject = |range| {
        assert!(
            run(
                source,
                EditIntent::SetLink {
                    range,
                    target: "B.typ".into(),
                    text: Some("新".into())
                }
            )
            .is_err()
        )
    };
    for (start, end) in [(2, 2), (0, 2), (5, 5), (0, source.len()), (0, 15), (20, 20)] {
        reject(link_range(source, start, end));
    }
    let mut stale = link_range(source, 0, 1);
    stale.raw = "b".into();
    reject(stale);
}

#[test]
fn extracting_preserves_the_whole_nested_section_and_rejects_dependency_bound_markup() {
    let target = "weftext-node://workspace/node";
    let make = |source: &str| {
        let heading = inspect_editor(source)
            .structures
            .into_iter()
            .find(|s| s.kind == "heading")
            .unwrap();
        run(
            source,
            EditIntent::ExtractReference {
                range: heading.range,
                section: true,
                target: target.into(),
                title: "新笔记".into(),
            },
        )
    };
    let section = "= 方法\r\n\r\n普通 *强调* 段落 😀\r\n\r\n== 数据\r\n\r\n- 一项";
    let source = format!("{section}\r\n\r\n= 下一节\r\n");
    let output = make(&source).unwrap();
    assert_eq!(output.patches.len(), 1);
    assert_eq!(output.patches[0].expected, section);
    assert_eq!(
        output.source,
        format!("#link(\"{target}\")[新笔记]\r\n\r\n= 下一节\r\n")
    );
    for body in [
        "#include \"../data.typ\"",
        "@external",
        "文字 <label>",
        "#let a = 3",
        "#image(\"relative.png\")",
    ] {
        assert!(
            make(&format!("= 标题\n\n{body}\n\n= 下一节")).is_err(),
            "{body}"
        );
    }
}

#[test]
fn extracting_a_phrase_keeps_surrounding_unicode_and_literal_title() {
    let source = "😀 before 选中 内容 after";
    let mut range = inspect_editor(source).body_blocks.remove(0).range;
    let (start, end) = (source.find("选中").unwrap(), source.find(" after").unwrap());
    range.from = start;
    range.to = end;
    range.utf16_from = source[..start].encode_utf16().count();
    range.utf16_to = source[..end].encode_utf16().count();
    range.raw = source[start..end].into();
    let output = run(
        source,
        EditIntent::ExtractReference {
            range,
            section: false,
            target: "weftext-node://w/n".into(),
            title: "题#目".into(),
        },
    )
    .unwrap();
    assert_eq!(output.patches[0].expected, "选中 内容");
    assert_eq!(
        output.source,
        "😀 before #link(\"weftext-node://w/n\")[题\\#目] after"
    );
}
