//! Create only the fresh synthetic library used by the opt-in Linux acceptance.

#[cfg(target_os = "linux")]
fn seed() -> Result<(), Box<dyn std::error::Error>> {
    use sha2::{Digest, Sha256};
    use std::path::PathBuf;
    use weftext_core::{BackendContext, Core, SaveRequest};
    use weftext_export::docx::{ENDNOTES_MODULE, ENDNOTES_MODULE_FILENAME};

    let module = ENDNOTES_MODULE.as_bytes();
    let args: Vec<_> = std::env::args_os().skip(1).map(PathBuf::from).collect();
    let [enrollment, profile, library] = args.as_slice() else {
        return Err("expected enrollment, private profile and absent library paths".into());
    };
    if args.iter().any(|path| !path.is_absolute()) || profile.exists() || library.exists() {
        return Err("the synthetic profile and library must be fresh absolute paths".into());
    }
    let backend = BackendContext::controlled_service_for_profile(enrollment, profile)?;
    let mut core = Core::with_backend(profile, backend)?;
    core.create_library(library)?;
    if core.create_note(library, library, "Probe")?.status != "committed" {
        return Err("the synthetic note did not commit".into());
    }
    let path = library.join("Probe/Probe.typ");
    let module_operation = uuid::Uuid::new_v4().to_string();
    let import = core.prepare_import_resource(
        library,
        &path,
        ENDNOTES_MODULE_FILENAME,
        module.to_vec(),
        &module_operation,
    )?;
    if core
        .execute_operation(&module_operation, &import.plan_id)?
        .status
        != "committed"
    {
        return Err("the synthetic module did not commit".into());
    }
    let original = core.open(&path, Some(library.clone()))?;
    let source = format!(
        "{}\n#import \"weftext-endnotes.typ\": endnote, endnote-ref, endnotes\n\nLinux service acceptance marker.\n",
        original.source
    );
    let saved = core.save(SaveRequest {
        session_id: original.session_id,
        base_id: original.base_id,
        source: source.clone(),
        operation_id: uuid::Uuid::new_v4().to_string(),
    })?;
    let reopened = core.open(&path, Some(library.clone()))?;
    if saved.receipt.status != "saved"
        || saved.recovery_issue.is_some()
        || reopened.source != source
    {
        return Err("the synthetic author source did not reopen as saved".into());
    }
    let node = core.qualified_node_at(library, &path)?;
    println!(
        "{}",
        serde_json::json!({
            "sourceSha256": format!("{:x}", Sha256::digest(reopened.source.as_bytes())),
            "moduleSha256": format!("{:x}", Sha256::digest(module)),
            "owner": node.owner,
        })
    );
    Ok(())
}

fn main() {
    #[cfg(target_os = "linux")]
    let result = seed();
    #[cfg(not(target_os = "linux"))]
    let result: Result<(), Box<dyn std::error::Error>> =
        Err("a qualified Linux service identity and deployment are required".into());
    if let Err(error) = result {
        eprintln!("{error}");
        std::process::exit(1);
    }
}
