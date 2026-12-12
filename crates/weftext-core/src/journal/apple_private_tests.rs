//! Original Core journal encoding and name rules on a leased private APFS fixture.
use super::*;
use std::ffi::OsStr;
use std::fs::{DirBuilder, File, OpenOptions};
use std::io;
use std::os::unix::fs::{DirBuilderExt, OpenOptionsExt};
use weftext_enrollment::{
    DarwinApfsPersistentIdentity, DarwinApfsPrivatePublicationError as PublicationError,
    DarwinApfsPrivateWriter, DarwinApfsProfileDirectory, DarwinApfsReadDirectory,
    DarwinApfsReadLease,
};

fn create_private_directory(path: &Path) -> io::Result<()> {
    DirBuilder::new().mode(0o700).create(path)
}

fn create_fixture_file(path: &Path, bytes: &[u8]) -> io::Result<()> {
    let mut file = OpenOptions::new()
        .write(true)
        .create_new(true)
        .mode(0o600)
        .open(path)?;
    file.write_all(bytes)?;
    file.sync_all()
}

fn publish_record(
    writer: &DarwinApfsPrivateWriter,
    directory: &DarwinApfsProfileDirectory,
    path: &Path,
    bytes: &[u8],
) -> std::result::Result<
    (DarwinApfsPersistentIdentity, DarwinApfsPersistentIdentity),
    PublicationError,
> {
    writer.write_private_create(
        directory,
        private_record_stage_path(path).file_name().unwrap(),
        path.file_name().unwrap(),
        bytes,
    )
}

fn open_fixture_core(
    lease: DarwinApfsReadLease,
    bucket: &str,
    source: &OsStr,
    identities: (DarwinApfsPersistentIdentity, DarwinApfsPersistentIdentity),
) -> Core {
    let backend = BackendContext::apple_journal_fixture(lease, bucket, source, identities).unwrap();
    let profile = backend.apple_profile_coordinates().to_path_buf();
    Core::open_profile(&profile, backend, ProfileAdmission::SettledRead).unwrap()
}

fn assert_pending(core: &Core, id: &str, image: &str, bytes: &[u8]) {
    let status = core.local_operation_status(id).unwrap();
    assert_eq!(status["operationId"], id);
    assert_eq!(status["status"], "recoveryPending");
    let observation = core.inspect_recovery(id).unwrap();
    assert_eq!(observation.operation_id, id);
    assert_eq!(observation.status, image);
    assert_eq!(
        observation.current_source.as_deref(),
        Some(std::str::from_utf8(bytes).unwrap())
    );
}

#[test]
#[ignore = "requires the existing macOS APFS probe's fresh synthetic fixture directory"]
fn original_journal_plan_source_write_and_commit_survive_apfs_lease_reopen() {
    let output = PathBuf::from(
        std::env::var_os("WEFTEXT_APFS_PRIVATE_PROFILE_RUN").expect("explicit APFS probe run"),
    );
    assert!(output.is_absolute());
    let id = fresh();
    let support_path = output.join("fixtures").join(format!("core-journal-{id}"));
    let profile_name = OsStr::new("private");
    let profile = support_path.join(profile_name);
    for path in [&support_path, &profile] {
        create_private_directory(path).unwrap();
    }
    for name in PRIVATE_PROFILE_DIRECTORIES {
        create_private_directory(&profile.join(name)).unwrap();
    }
    let source_name = OsStr::new("Ordinary.typ");
    let source = profile.join(source_name);
    let before = b"Original synthetic Typst source with a longer first draft.\n";
    let after = b"Updated Typst.\n";
    create_fixture_file(&source, before).unwrap();
    create_fixture_file(&profile.join("instance.lock"), b"").unwrap();
    let plan_path = journal_record_path(&profile, &id, "plan");
    let commit_path = journal_record_path(&profile, &id, "commit");
    create_private_directory(plan_path.parent().unwrap()).unwrap();
    let support =
        DarwinApfsReadDirectory::from_authorized_descriptor(File::open(support_path).unwrap())
            .unwrap();
    let lease = || support.lease_existing_profile(profile_name, JOURNAL_BUCKET_LIMIT);
    let bucket_name = journal_bucket(&id);
    let chain = [OsStr::new("journal"), OsStr::new(&bucket_name)];
    let original = lease().unwrap();
    let source_identity = original
        .qualify_existing_file_for_write(source_name)
        .unwrap()
        .recheck()
        .unwrap();
    let base_id = fresh();
    let file_save = FileSaveData::new(
        fresh(),
        Some(base_id),
        QualifiedInputScope::DeviceUnassigned,
        fresh(),
        FileIdentity::DarwinApfs(source_identity.0),
    );
    let fingerprint = file_save_scope::fingerprint(
        "save",
        &source,
        std::str::from_utf8(after).unwrap(),
        &file_save,
        None,
    )
    .unwrap();
    let mut plan = Plan::file(
        id.clone(),
        fingerprint,
        &source,
        Some(before.to_vec()),
        after.to_vec(),
        Some(FileIdentity::DarwinApfs(source_identity.1)),
        "save",
    );
    plan.file_save = Some(file_save);
    let revision_id = fresh();
    plan.content_revision = Some(revision_id.clone());
    plan.receipt = Some(Receipt {
        revision_id: Some(revision_id.clone()),
        operation_id: id.clone(),
        status: "saved".into(),
        path: display(&source),
        base_id: revision_id,
    });
    let plan_bytes = serde_json::to_vec(&plan).unwrap();
    let writer = original.into_private_writer().unwrap();
    let bucket = writer.open_private_directory(&chain).unwrap();
    let original_plan = publish_record(&writer, &bucket, &plan_path, &plan_bytes).unwrap();
    assert_eq!(lease().err().unwrap().kind(), io::ErrorKind::WouldBlock);
    drop(writer);

    let plan_name = plan_path.file_name().unwrap();
    let commit_name = commit_path.file_name().unwrap();
    assert_eq!(
        Core::open_apple_settled(lease().unwrap())
            .err()
            .unwrap()
            .code,
        "unsupportedFileSaveEvidence"
    );
    let mut core = open_fixture_core(lease().unwrap(), &bucket_name, source_name, source_identity);
    assert_pending(&core, &id, "before", before);
    let unknown = format!("{bucket_name}{}", &fresh()[2..]);
    assert_eq!(
        core.local_operation_status(&unknown).unwrap()["status"],
        "unknown"
    );
    assert_eq!(
        core.resolve_recovery(&id, "keepCurrent").unwrap_err().code,
        "unsupportedPlatform"
    );
    assert_pending(&core, &id, "before", before);
    assert_eq!(lease().err().unwrap().kind(), io::ErrorKind::WouldBlock);
    let plan = core.operations[&id].clone();
    assert_eq!(serde_json::to_vec(&plan).unwrap(), plan_bytes);
    drop(core);

    let FileIdentity::DarwinApfs(parent) = &plan.file_save.as_ref().unwrap().parent_identity else {
        panic!("expected the original APFS parent");
    };
    let Some(FileIdentity::DarwinApfs(leaf)) = &plan.identity else {
        panic!("expected the original APFS source");
    };
    let planned_source = (*parent, *leaf);
    assert_eq!(planned_source, source_identity);

    let reopened = lease().unwrap();
    reopened
        .qualify_existing_file_for_write(source_name)
        .unwrap()
        .with_original_contents(planned_source, |file| {
            assert_eq!(read_source(file)?, plan.before.as_deref().unwrap());
            println!("APFS Core prepared Plan {id}: recovery before and original source verified");
            write_source_contents(file, &plan.after, |file, len| {
                file.set_len(len)?;
                file.sync_all()?;
                Ok(())
            })
        })
        .unwrap();
    drop(reopened);

    let core = open_fixture_core(lease().unwrap(), &bucket_name, source_name, planned_source);
    assert_pending(&core, &id, "after", after);
    assert_eq!(core.commit_sequence_if_present(&id).unwrap(), None);
    assert_eq!(
        serde_json::to_vec(&core.operations[&id]).unwrap(),
        plan_bytes
    );
    drop(core);
    println!("APFS Core synchronized source for {id}: recovery after and no original commit");

    let reopened = lease().unwrap();
    let bucket = reopened.open_private_directory(&chain).unwrap();
    assert_eq!(
        reopened
            .read_private_record(&bucket, plan_name, 65536)
            .unwrap(),
        (original_plan, plan_bytes.clone())
    );
    let commit_bytes = encode_original_commit(&plan, 1, None).unwrap();
    let writer = reopened.into_private_writer().unwrap();
    let original_commit = publish_record(&writer, &bucket, &commit_path, &commit_bytes).unwrap();
    let fence = ResolutionRecord {
        operation_id: unknown.clone(),
        action: "cancelPrepared".into(),
        historical_message: None,
        attempt: Some(AttemptFence {
            request_kind: "save".into(),
            wire_digest: hash(b"synthetic original author attempt"),
        }),
    };
    publish_record(
        &writer,
        &bucket,
        &journal_record_path(&profile, &unknown, "resolution"),
        &serde_json::to_vec(&fence).unwrap(),
    )
    .unwrap();
    let different_commit = encode_original_commit(&plan, 2, None).unwrap();
    assert!(matches!(
        publish_record(&writer, &bucket, &commit_path, &different_commit),
        Err(PublicationError::NotPublished(error)) if error.kind() == io::ErrorKind::AlreadyExists
    ));
    drop(writer);

    let reopened = lease().unwrap();
    let bucket = reopened.open_private_directory(&chain).unwrap();
    assert_eq!(
        reopened
            .read_private_record(&bucket, plan_name, 65536)
            .unwrap(),
        (original_plan, plan_bytes)
    );
    let (published, actual) = reopened
        .read_private_record(&bucket, commit_name, 65536)
        .unwrap();
    assert_eq!(original_commit, published);
    assert_eq!(original_plan.0, original_commit.0);
    assert_eq!(actual, commit_bytes);
    assert_eq!(
        reopened
            .read_private_source(source_name, planned_source, 4096)
            .unwrap(),
        after
    );
    drop(reopened);

    let core = open_fixture_core(lease().unwrap(), &bucket_name, source_name, planned_source);
    let fact = core.local_operation_status(&id).unwrap();
    assert_eq!(fact["status"], "committed");
    assert_eq!(fact["operationId"], id);
    assert_eq!(fact["baseId"], plan.receipt.as_ref().unwrap().base_id);
    assert_eq!(core.commit_sequence(&id).unwrap(), 1);
    assert_eq!(core.inspect_recovery(&id).unwrap().status, "committed");
    assert_eq!(
        core.local_operation_status(&unknown).unwrap()["status"],
        "resolved"
    );
    assert_eq!(core.inspect_recovery(&unknown).unwrap().status, "resolved");
    println!(
        "APFS Core journal original operation {id}: reopened original Plan, updated source and commit; collision preserved original bytes"
    );
}

#[test]
#[ignore = "requires the existing macOS APFS probe's fresh synthetic fixture directory"]
fn scoped_apfs_ordered_save_reopens_original_draft_and_receipt() {
    let output = PathBuf::from(
        std::env::var_os("WEFTEXT_APFS_PRIVATE_PROFILE_RUN").expect("explicit APFS probe run"),
    );
    assert!(output.is_absolute());
    let id = fresh();
    let support_path = output.join("fixtures").join(format!("core-author-{id}"));
    let profile_name = OsStr::new("private");
    let profile = support_path.join(profile_name);
    create_private_directory(&support_path).unwrap();
    create_private_directory(&profile).unwrap();
    for name in PRIVATE_PROFILE_DIRECTORIES {
        create_private_directory(&profile.join(name)).unwrap();
    }
    let source_name = OsStr::new("Ordinary.typ");
    let path = profile.join(source_name);
    let before = "Synthetic Typst saved base before the original ordered change.\n";
    let interim = "First acknowledged draft.\n";
    let after = "Final Typst.\n";
    create_fixture_file(&path, before.as_bytes()).unwrap();
    create_fixture_file(&profile.join("instance.lock"), b"").unwrap();
    create_private_directory(journal_record_path(&profile, &id, "plan").parent().unwrap()).unwrap();
    let support =
        DarwinApfsReadDirectory::from_authorized_descriptor(File::open(support_path).unwrap())
            .unwrap();
    let lease = || {
        support
            .lease_existing_profile(profile_name, JOURNAL_BUCKET_LIMIT)
            .unwrap()
    };
    let original = lease();
    let identities = original
        .qualify_existing_file_for_write(source_name)
        .unwrap()
        .recheck()
        .unwrap();
    let open = |lease| {
        let backend =
            BackendContext::apple_author_fixture(lease, &id, source_name, identities).unwrap();
        Core::open_profile(&profile, backend, ProfileAdmission::SettledRead).unwrap()
    };
    let mut core = open(original);
    let doc = core.open(&path, None).unwrap();
    assert_eq!(doc.source, before);
    assert_eq!(doc.kind, "ordinary");
    assert_eq!(
        core.sessions[&doc.session_id].stamp.identity,
        FileIdentity::DarwinApfs(identities.1)
    );

    let final_input_id = fresh();
    for (revision, source, input_id) in [(1, interim, fresh()), (2, after, final_input_id.clone())]
    {
        assert!(matches!(
            core.persist_draft_ordered(DraftInputRequest {
                session_id: doc.session_id.clone(),
                source: source.into(),
                input_revision: revision,
                input_id: input_id.clone(),
                base_id: Some(doc.base_id.clone()),
                retained_base_source: None,
            })
            .unwrap(),
            DocumentDraftEvidence::AuthorDraft
        ));
        let draft = core
            .current_session_draft(&doc.session_id)
            .unwrap()
            .unwrap();
        assert_eq!(draft.source, source);
        assert_eq!(draft.base_source, before);
        assert_eq!(draft.input_id.as_deref(), Some(input_id.as_str()));
    }
    assert_eq!(
        support
            .lease_existing_profile(profile_name, JOURNAL_BUCKET_LIMIT)
            .err()
            .unwrap()
            .kind(),
        io::ErrorKind::WouldBlock
    );
    assert_eq!(
        core.local_operation_status(&id).unwrap()["status"],
        "unknown"
    );
    let request = SaveRequest {
        session_id: doc.session_id.clone(),
        base_id: doc.base_id,
        source: after.into(),
        operation_id: id.clone(),
    };
    assert_eq!(
        core.save(request.clone()).unwrap_err().code,
        "unsupportedPlatform"
    );
    let mut different_operation = request.clone();
    different_operation.operation_id = fresh();
    assert_eq!(
        core.save_ordered(different_operation, 2).unwrap_err().code,
        "unsupportedPlatform"
    );
    assert!(core.operations.is_empty());
    let saved = core.save_ordered(request.clone(), 2).unwrap();
    assert!(saved.recovery_issue.is_none(), "{:?}", saved.recovery_issue);
    assert_eq!(
        core.save_ordered(request, 2).unwrap().receipt,
        saved.receipt
    );
    let staged = &core.operations[&id];
    assert_eq!(staged.before.as_deref(), Some(before.as_bytes()));
    let participant = staged.file_save.as_ref().unwrap();
    assert_eq!(
        participant.author_input_id.as_deref(),
        Some(final_input_id.as_str())
    );
    assert_eq!(participant.input_revision, 2);
    assert_eq!(
        participant.parent_identity,
        FileIdentity::DarwinApfs(identities.0)
    );
    assert_eq!(core.commit_sequence(&id).unwrap(), 1);
    let draft = core
        .current_session_draft(&doc.session_id)
        .unwrap()
        .unwrap();
    assert!(
        matches!(draft.role, crate::draft_recovery::DraftRole::CommittedBaseline { operation_id } if operation_id == id)
    );
    drop(core);

    let mut reopened = open(lease());
    let fact = reopened.local_operation_status(&id).unwrap();
    assert_eq!(fact["status"], "committed");
    assert_eq!(fact["baseId"], saved.receipt.base_id);
    assert_eq!(reopened.commit_sequence(&id).unwrap(), 1);
    let (saved_source, doc) = reopened.reopen_local_save(&id).unwrap();
    assert_eq!(saved_source, after);
    assert_eq!(doc.source, after);
    assert!(doc.recovered_draft.is_none());
    let stamp = reopened.sessions[&doc.session_id].stamp.clone();
    assert_eq!(stamp.identity, FileIdentity::DarwinApfs(identities.1));
    assert_eq!(
        reopened
            .accepted_revision(&operations::CapturedFile {
                path: doc.path,
                bytes: after.as_bytes().into(),
                stamp,
            })
            .unwrap(),
        saved.receipt.revision_id
    );
    println!(
        "APFS Core journal original operation {id}: ordered Draft, source, observation and commit verified on the original private APFS object"
    );
}
