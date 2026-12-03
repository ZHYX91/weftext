use super::*;

#[test]
fn ordinary_preview_captures_dependencies_and_current_input_without_writing_author_bytes() {
    let temp = tempfile::tempdir().unwrap();
    let root = temp.path().join("document");
    fs::create_dir(&root).unwrap();
    let source = root.join("note.typ");
    fs::write(&source, "Saved original").unwrap();
    fs::write(root.join("dependency.typ"), "Dependency original").unwrap();
    fs::write(root.join("payload.txt"), "Payload original").unwrap();
    let mut core = Core::new(temp.path().join("private")).unwrap();
    let opened = core.open(&source, Some(root.clone())).unwrap();
    let draft = r#"Current unsaved input

#let dependency = "dependency" + ".typ"
#include dependency

#read("payload" + ".txt")"#;
    let input = core
        .preview_compile_snapshot(&opened.session_id, draft)
        .unwrap();
    assert_eq!(input.source, draft);
    assert_eq!(input.files["note.typ"], draft.as_bytes());
    assert_eq!(input.files["dependency.typ"], b"Dependency original");
    assert_eq!(fs::read(&source).unwrap(), b"Saved original");
    fs::write(root.join("dependency.typ"), "Late dependency").unwrap();
    fs::write(root.join("payload.txt"), "Late payload").unwrap();
    assert_eq!(input.files["dependency.typ"], b"Dependency original");
    assert_eq!(input.files["payload.txt"], b"Payload original");
    assert!(input.style.is_none());
    let engine = weftext_engine::Engine::new_with_system_fonts(false).unwrap();
    let output = engine.render_frozen(&input).unwrap();
    assert!(output.ok, "{:?}", output.diagnostics);
    for text in [
        "Current unsaved input",
        "Dependency original",
        "Payload original",
    ] {
        assert!(output.html.contains(text), "{text}");
    }
    assert!(!output.html.contains("Late dependency"));
    assert!(!output.html.contains("Late payload"));

    let missing = core
        .preview_compile_snapshot(&opened.session_id, "#read(\"late\" + \".txt\")")
        .unwrap();
    fs::write(root.join("late.txt"), "Created after capture").unwrap();
    let output = engine.render_frozen(&missing).unwrap();
    assert!(!output.ok);
    assert!(
        output.dependencies.iter().any(|dependency| {
            dependency.path == "late.txt" && dependency.status == "unavailable"
        })
    );
    assert!(core.admitted_cuts.is_empty());
    assert!(core.compile_dependency_cuts.is_empty());
}

#[test]
fn managed_preview_releases_read_cuts_and_keeps_explicit_input() {
    let temp = tempfile::tempdir().unwrap();
    let root = temp.path().join("library");
    let mut core = Core::new(temp.path().join("private")).unwrap();
    core.create_library(&root).unwrap();
    let opened = core.create_note_fixture(&root, &root, "Preview").unwrap();
    let default_style = core.read_library_style(&root).unwrap();
    let style = r#"#let library-style(body) = {
  let filename = "style-input" + ".txt"
  [#read(filename)] + body
}"#;
    let plan = core
        .prepare_library_style(&root, &default_style.base_id, style, true, &fresh())
        .unwrap();
    core.execute_operation(&plan.operation_id, &plan.plan_id)
        .unwrap();
    let style_input = root.join("Styles/style-input.txt");
    fs::write(&style_input, "Frozen style text").unwrap();
    fs::create_dir(root.join("Malformed")).unwrap();
    fs::write(root.join("Malformed/Malformed.typ"), [0xff]).unwrap();
    let cuts = core.admitted_cuts.len();
    let dependencies = core.compile_dependency_cuts.len();
    let bases = core.snapshots.len();
    let source = format!("{}\nCurrent input", opened.source);
    let input = core
        .preview_compile_snapshot(&opened.session_id, &source)
        .unwrap();
    assert_eq!(input.source, source);
    let relative = Path::new(&opened.path)
        .strip_prefix(&root)
        .unwrap()
        .to_string_lossy()
        .replace('\\', "/");
    assert_eq!(input.files[&relative], source.as_bytes());
    assert_eq!(input.files["Malformed/Malformed.typ"], [0xff]);
    assert_eq!(input.style.as_ref().unwrap().source, style);
    assert_eq!(core.admitted_cuts.len(), cuts);
    assert_eq!(core.compile_dependency_cuts.len(), dependencies);
    assert_eq!(core.snapshots.len(), bases);
    assert_eq!(fs::read_to_string(&opened.path).unwrap(), opened.source);
    fs::write(style_input, "Late style text").unwrap();
    let output = weftext_engine::Engine::new_with_system_fonts(false)
        .unwrap()
        .render_frozen(&input)
        .unwrap();
    assert!(output.ok, "{:?}", output.diagnostics);
    assert!(output.html.contains("Frozen style text"));
    assert!(!output.html.contains("Late style text"));
}

#[test]
fn preview_rejects_replaced_source_object_and_preserves_both_originals() {
    let temp = tempfile::tempdir().unwrap();
    let root = temp.path().join("document");
    fs::create_dir(&root).unwrap();
    let path = root.join("note.typ");
    fs::write(&path, "Original").unwrap();
    let mut core = Core::new(temp.path().join("private")).unwrap();
    let opened = core.open(&path, Some(root.clone())).unwrap();
    fs::rename(&path, root.join("retained.typ")).unwrap();
    fs::write(&path, "Original").unwrap();
    let error = core
        .preview_compile_snapshot(&opened.session_id, "Unsaved input")
        .unwrap_err();
    assert_eq!(error.code, "scopeChanged");
    assert_eq!(fs::read(&path).unwrap(), b"Original");
    assert_eq!(fs::read(root.join("retained.typ")).unwrap(), b"Original");
}

#[test]
fn managed_preview_rejects_an_unresolved_create_only_schema() {
    let temp = tempfile::tempdir().unwrap();
    let root = temp.path().join("library");
    let mut core = Core::new(temp.path().join("private")).unwrap();
    core.create_library(&root).unwrap();
    let opened = core.create_note_fixture(&root, &root, "Preview").unwrap();
    let schema = core.read_config(&root, ConfigRole::Schema).unwrap();
    assert!(schema.bytes.is_none());
    let plan = core
        .prepare_config_save(
            &root,
            ConfigRole::Schema,
            None,
            br#"{"version":1}"#.to_vec(),
            &fresh(),
        )
        .unwrap();
    core.install_record(&core.operations[&plan.operation_id])
        .unwrap();
    let error = core
        .preview_compile_snapshot(&opened.session_id, "Current draft")
        .unwrap_err();
    assert_eq!(error.code, "recoveryPending");
    assert!(core.admitted_cuts.is_empty());
    assert!(core.compile_dependency_cuts.is_empty());
    assert!(!root.join(".weftext-schema.json").exists());
}
