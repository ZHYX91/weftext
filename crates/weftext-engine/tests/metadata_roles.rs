use tempfile::TempDir;
use weftext_engine::{
    Engine, certify_metadata_declaration, embedded_query_sources, insert_native_cross_link,
    insert_native_link, source_hash,
};

const METADATA: &str = "#metadata((id: \"32eb9a12-e752-4bfa-8cdf-65e00f23ac26\", types: (\"paper\",), publication:(title:\"研究标题\"))) <weftext>";
const QUERY: &str = r#"#metadata((kind: "weftext.query", key: "176d1460-d5b0-4b82-833b-990ee4b2656d")) <weftext-query-writing>"#;

#[test]
fn native_links_preserve_the_following_query_metadata_binding_in_typst() {
    let base = "= Heading <section>\n正文\n";
    let hash = source_hash(base);
    let note = insert_native_link(
        base,
        &hash,
        base.len(),
        "weftext-node://58c47256-bfce-4d29-a037-b83a3a644fb0/8aa10c08-3e7d-4d10-9488-92bc7f393050",
        "速记 ] #panic(\"literal\")",
    )
    .unwrap();
    let cross = insert_native_cross_link(base, &hash, base.len(), "section", "章节").unwrap();
    let dir = TempDir::new().unwrap();
    let engine = Engine::new_with_system_fonts(false).unwrap();
    for (linked, text) in [
        (note.source, "速记"),
        (cross.source, "章节"),
        (r#"#link("https://example.org")[资料]"#.into(), "资料"),
        (
            r#"#link("../note.typ")[速记 \] \#panic(\"literal\")]"#.into(),
            "速记",
        ),
    ] {
        let source = format!(
            "{METADATA}\n{linked}\n\n{QUERY}\n#context title(query(<weftext-query-writing>).first().value.kind)"
        );
        let locations = embedded_query_sources(&source);
        assert_eq!(locations.len(), 1);
        assert!(locations[0].range.writable, "{source}");
        assert_eq!(locations[0].range.raw, QUERY);
        let out = engine
            .render(&source, &dir.path().join("note.typ"), dir.path())
            .unwrap();
        assert!(out.ok, "{:?}", out.diagnostics);
        let products = out.products.unwrap();
        assert_eq!(products.native_title_bodies, ["weftext.query"]);
        assert!(products.body.unwrap().contains(text));
    }
}

#[test]
fn query_link_exception_rejects_programs_and_non_writer_shapes() {
    for prefix in [
        "#let link = str\n#link(\"doc\")[#\"text\"]",
        "#let metadata = str\n#link(\"doc\")[#\"text\"]",
        "#show link: it => it\n#link(\"doc\")[#\"text\"]",
        "#import \"helpers.typ\": *\n#link(\"doc\")[#\"text\"]",
        "#std.link(\"doc\")[#\"text\"]",
        "#link(dest)[#\"text\"]",
        "#link(\"d\" + \"oc\")[#\"text\"]",
        "#link(..(\"doc\",))[#\"text\"]",
        "#link(\"doc\", body: [#\"text\"])",
        "#link(\"doc\")[#\"text\"][#\"more\"]",
        "#link(\"doc\")[#let x = 1; #x]",
        "#link(\"doc\")[#\"text\"#title()]",
        "#link(\"doc\")[#str(1)]",
        "#link(\"doc\")[text #title()]",
        "#link(\"doc\")[*text #metadata(1)*]",
        "#strong[#link(\"doc\")[#\"text\"]]",
    ] {
        let source = format!("{METADATA}\n{prefix}\n\n{QUERY}");
        let parsed = typst_syntax::Source::detached(&source);
        assert!(parsed.root().errors_and_warnings().0.is_empty(), "{source}");
        assert!(
            certify_metadata_declaration(&source, "weftext-query-writing").is_none(),
            "{source}"
        );
    }
}

#[test]
fn native_link_does_not_expand_other_metadata_roles() {
    for label in ["weftext", "weftext-citations", "weftext-query", "other"] {
        let declaration = METADATA.replace("<weftext>", &format!("<{label}>"));
        assert!(certify_metadata_declaration(&declaration, label).is_some());
        let source = format!("#link(\"doc\")[#\"text\"]\n{declaration}");
        assert!(
            certify_metadata_declaration(&source, label).is_none(),
            "{source}"
        );
    }
}

#[test]
fn metadata_role_query_values_are_not_duplicate_declarations() {
    let source =
        format!("{METADATA}\n#context title(query(<weftext>).first().value.publication.title)");
    assert!(certify_metadata_declaration(&source, "weftext").is_some());
    let dir = TempDir::new().unwrap();
    let engine = Engine::new_with_system_fonts(false).unwrap();
    let out = engine
        .render(&source, &dir.path().join("note.typ"), dir.path())
        .unwrap();
    assert!(out.ok, "{:?}", out.diagnostics);
    assert_eq!(
        out.labels
            .iter()
            .find(|label| label.label == "weftext")
            .unwrap()
            .count,
        1
    );
    assert_eq!(out.products.unwrap().native_title_bodies, ["研究标题"]);
    for expression in [
        "#let role = <weftext>",
        "#show <weftext>: it=>it",
        "#context query(<weftext>)",
    ] {
        assert!(
            certify_metadata_declaration(&format!("{METADATA}\n{expression}"), "weftext").is_some()
        );
    }
}

#[test]
fn real_role_attachments_remain_ambiguous_and_generated_metadata_is_not_promoted() {
    for source in [
        format!("{METADATA}\n{METADATA}"),
        format!("{METADATA}\n= 标题 <weftext>"),
        format!("{METADATA}\n#if true [{METADATA}]"),
        format!("#if true [{METADATA}]"),
        format!("#let generated = [{METADATA}]\n#generated"),
    ] {
        assert!(
            certify_metadata_declaration(&source, "weftext").is_none(),
            "{source}"
        );
    }
}
