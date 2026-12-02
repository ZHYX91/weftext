use super::*;
use serde_json::Value;
use std::path::Path;

const SOURCE: &str = "#let chosen = \"shared.typ\"\n#include chosen\n";
const FROZEN: &[u8] = "FrozenSharedWitness 中文😀\n".as_bytes();

fn render_request(root: &Path, frozen: Value) -> Value {
    json!({
        "source": SOURCE,
        "path": root.join("note.typ"),
        "root": root,
        "frozen_files": frozen,
    })
}

fn product(role: Role, input: &Value) -> Value {
    let input = serde_json::to_vec(input).unwrap();
    let mut output = Vec::new();
    run(role, &input, &mut output).unwrap();
    serde_json::from_slice(&output).unwrap()
}

fn has_dependency(product: &Value, path: &str, status: &str) -> bool {
    product["dependencies"]
        .as_array()
        .unwrap()
        .iter()
        .any(|file| file["path"] == path && file["status"] == status)
}

#[test]
fn all_products_fail_closed_when_their_exact_distribution_font_is_unavailable() {
    let folder = tempfile::tempdir().unwrap();
    let root = folder.path();
    let document = render_request(root, json!({}));
    let query = json!({
        "root": root,
        "style": null,
        "frozenFiles": {},
        "querySources": [{"source": SOURCE, "path": root.join("note.typ")}]
    });
    let notes = json!({
        "input": document,
        "request": {"sourceHash": weftext_engine::source_hash(SOURCE),
                    "intent": {"kind": "setTitle", "text": "Notes fixture"}}
    });
    for (role, original) in [
        (Role::Render, document),
        (Role::Render, query),
        (Role::Notes, notes),
    ] {
        let mut provider_calls = 0;
        let mut output = Vec::new();
        let original = serde_json::to_vec(&original).unwrap();
        let result = run_with_distribution_fonts(role, &original, &mut output, |font| {
            assert_eq!(font.file(), "LibertinusSerif-Regular.otf");
            provider_calls += 1;
            None::<Vec<u8>>
        });
        assert_eq!(provider_calls, 1);
        if role == Role::Render {
            result.unwrap();
            let error = crate::decode_compiler_worker_output(&output, false).unwrap_err();
            assert_eq!(error.code, "worker_product_error");
        } else {
            assert!(result.unwrap_err().downcast_ref::<EngineError>().is_some());
            assert!(output.is_empty());
        }
    }
}

#[test]
fn frozen_dynamic_render_and_query_use_only_admitted_bytes() {
    let folder = tempfile::tempdir().unwrap();
    let root = folder.path();
    std::fs::write(root.join("shared.typ"), "AmbientFileMustStayUnavailable").unwrap();
    let encoded = json!({"shared.typ": STANDARD.encode(FROZEN)});
    let rendered = product(Role::Render, &render_request(root, encoded.clone()));
    assert_eq!(rendered["ok"], true, "{rendered}");
    let html = rendered["html"].as_str().unwrap();
    assert!(html.contains("FrozenSharedWitness"));
    assert!(!html.contains("AmbientFileMustStayUnavailable"));
    assert!(has_dependency(&rendered, "shared.typ", "loaded"));

    let missing = product(Role::Render, &render_request(root, json!({})));
    assert_eq!(missing["ok"], false, "{missing}");
    assert!(has_dependency(&missing, "shared.typ", "unavailable"));
    assert!(
        std::fs::read_to_string(root.join("shared.typ"))
            .unwrap()
            .contains("AmbientFileMustStayUnavailable")
    );

    let batch = product(
        Role::Render,
        &json!({
            "root": root,
            "style": null,
            "frozenFiles": encoded,
            "querySources": [
                {"source": SOURCE, "path": root.join("note.typ")},
                {"source": "= Other\nDistinctSecondProduct\n", "path": root.join("other.typ")},
            ],
        }),
    );
    let rows = batch["queryProducts"].as_array().unwrap();
    assert_eq!(rows.len(), 2);
    let first = &rows[0]["Ok"];
    assert!(
        first["products"]["body"]
            .as_str()
            .unwrap()
            .contains("FrozenSharedWitness")
    );
    assert!(has_dependency(first, "shared.typ", "loaded"));
    assert!(
        rows[1]["Ok"]["products"]["body"]
            .as_str()
            .unwrap()
            .contains("DistinctSecondProduct")
    );
}

#[test]
fn frozen_worker_renders_custom_csl_file_and_builtin_style() {
    const STYLE_PATH: &str = "styles/frozen-worker.csl";
    const BIB_PATH: &str = "works.bib";
    const CUSTOM_CSL: &str = r#"<style xmlns="http://purl.org/net/xbiblio/csl" version="1.0" class="in-text">
  <info>
    <title>Frozen Worker Citation Style</title>
    <id>https://example.org/styles/weftext-frozen-worker</id>
    <link href="https://example.org/styles/weftext-frozen-worker" rel="self"/>
    <updated>2026-01-01T00:00:00Z</updated>
  </info>
  <citation>
    <layout prefix="[" suffix="]">
      <text variable="citation-number" prefix="FrozenCitation "/>
    </layout>
  </citation>
  <bibliography>
    <layout><text variable="title"/></layout>
  </bibliography>
</style>"#;
    const BIB: &str = "@article{cslfixture,title={Native Work Publication},author={Chen, Ming},year={2026},journal={Native Journal}}";

    let folder = tempfile::tempdir().unwrap();
    let frozen = json!({
        (STYLE_PATH): STANDARD.encode(CUSTOM_CSL),
        (BIB_PATH): STANDARD.encode(BIB),
    });

    for (style, citation, reads_custom_file) in [
        (STYLE_PATH, "[FrozenCitation 1]", true),
        ("ieee", "[1]", false),
    ] {
        let mut request = render_request(folder.path(), frozen.clone());
        request["source"] = json!(format!(
            "Inline citation @cslfixture.\n\n#bibliography(\"{BIB_PATH}\", style: \"{style}\")"
        ));
        let rendered = product(Role::Render, &request);
        assert_eq!(rendered["ok"], true, "{style}: {rendered}");
        assert_eq!(rendered["products"]["target"], "html");
        assert_eq!(rendered["products"]["bodyStatus"], "complete");
        let body = rendered["products"]["body"].as_str().unwrap();
        let inline = body.lines().next().unwrap();
        assert!(inline.contains(citation), "{style}: {inline}");
        assert_eq!(inline.contains("FrozenCitation"), reads_custom_file);
        assert!(
            rendered["html"]
                .as_str()
                .unwrap()
                .contains("Native Work Publication")
        );

        let dependencies = rendered["dependencies"].as_array().unwrap();
        assert!(dependencies.contains(&json!({
            "path": BIB_PATH, "kind": "file", "status": "loaded",
        })));
        assert_eq!(
            dependencies.iter().find(|file| file["path"] == STYLE_PATH),
            reads_custom_file
                .then(|| json!({
                    "path": STYLE_PATH, "kind": "file", "status": "loaded",
                }))
                .as_ref(),
            "{style}: {dependencies:?}"
        );
    }
}

#[test]
fn notes_reply_contains_exact_edit_and_original_module_evidence() {
    let folder = tempfile::tempdir().unwrap();
    let root = folder.path();
    let source =
        "#metadata((id:\"8f3fe32e-e7ce-47f7-a731-dda1eb15480f\",types:())) <weftext>\n正文";
    let units = source.encode_utf16().count();
    let module = include_bytes!("../../../weftext-export/assets/weftext-endnotes.typ");
    let mut request = json!({
        "input": {
            "source": source,
            "path": root.join("note.typ"),
            "root": root,
            "frozen_files": {
                "note.typ": STANDARD.encode(source),
                "weftext-endnotes.typ": STANDARD.encode(module),
            },
            "style": {
                "path": "default-style.typ",
                "source": weftext_engine::DEFAULT_LIBRARY_STYLE,
                "enabled": true,
                "entryFunction": "library-style",
            },
        },
        "request": {
            "sourceHash": weftext_engine::source_hash(source),
            "intent": {
                "kind": "nativeNote",
                "action": {
                    "kind": "insertEndnote",
                    "at": {"from": source.len(), "to": source.len(),
                        "utf16From": units, "utf16To": units, "raw": "", "writable": true},
                    "body": {"mode": "source", "value": "中文 *强调*\n\n第二段"},
                },
            },
        },
    });
    let output = product(Role::Notes, &request);
    let edit = &output["edit"];
    let edited = edit["source"].as_str().unwrap();
    assert!(edited.contains("#box[#endnote(id:"));
    assert_eq!(edit["sourceHash"], weftext_engine::source_hash(edited));
    assert!(has_dependency(&output, "weftext-endnotes.typ", "loaded"));
    assert!(!root.join("note.typ").exists());

    request["input"]["frozen_files"]["weftext-endnotes.typ"] = json!(STANDARD.encode(b"wrong"));
    std::fs::write(root.join("weftext-endnotes.typ"), module).unwrap();
    let mut output = Vec::new();
    let error = run(
        Role::Notes,
        &serde_json::to_vec(&request).unwrap(),
        &mut output,
    )
    .unwrap_err();
    assert!(
        error
            .downcast_ref::<weftext_engine::EngineError>()
            .is_some()
    );
    assert!(output.is_empty());
}

#[test]
fn portable_boundary_preserves_typed_render_failures_and_rejects_bad_results() {
    let mut output = Vec::new();
    run(Role::Render, b"{", &mut output).unwrap();
    let failure = crate::decode_compiler_worker_output(&output, false).unwrap_err();
    assert_eq!(failure.code, "worker_product_error");
    for malformed in [
        &b"true"[..],
        &b"{\"weftextRenderWorkerFailure\":{\"version\":2,\"code\":\"product_error\"}}"[..],
    ] {
        assert!(crate::decode_compiler_worker_output(malformed, false).is_err());
    }
    let mut output = Vec::new();
    assert!(run(Role::Notes, b"{", &mut output).is_err());
    assert!(output.is_empty());
}

#[test]
fn bounded_writer_rejects_an_oversize_write_without_extending_the_reply() {
    let mut bytes = Vec::new();
    let mut writer = Output::new(&mut bytes, 3);
    assert!(writer.is_unused());
    writer.write_all(b"a").unwrap();
    assert_eq!(
        writer.write_all(b"bcd").unwrap_err().kind(),
        io::ErrorKind::FileTooLarge
    );
    assert!(!writer.is_unused());
    assert_eq!(bytes, b"a");
}
