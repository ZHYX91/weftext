//! Original Core journal encoding and name rules on a leased private APFS fixture.
use super::*;
use std::ffi::OsStr;
use std::fs::{DirBuilder, OpenOptions};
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

fn assert_commit_absent(
    lease: &DarwinApfsReadLease,
    bucket: &DarwinApfsProfileDirectory,
    name: &OsStr,
) {
    assert_eq!(
        lease
            .read_private_record(bucket, name, 65536)
            .unwrap_err()
            .kind(),
        io::ErrorKind::NotFound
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
    for path in [&support_path, &profile, &profile.join("journal")] {
        create_private_directory(path).unwrap();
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

    let reopened = lease().unwrap();
    let bucket = reopened.open_private_directory(&chain).unwrap();
    let plan_name = plan_path.file_name().unwrap();
    let commit_name = commit_path.file_name().unwrap();
    let (prepared, actual_plan) = reopened
        .read_private_record(&bucket, plan_name, 65536)
        .unwrap();
    assert_eq!(prepared, original_plan);
    assert_eq!(actual_plan, plan_bytes);
    assert_commit_absent(&reopened, &bucket, commit_name);
    let plan = decode_journal_plan(&plan_path, &actual_plan).unwrap();
    let FileIdentity::DarwinApfs(parent) = &plan.file_save.as_ref().unwrap().parent_identity else {
        panic!("expected the original APFS parent");
    };
    let Some(FileIdentity::DarwinApfs(leaf)) = &plan.identity else {
        panic!("expected the original APFS source");
    };
    let planned_source = (*parent, *leaf);
    assert_eq!(planned_source, source_identity);
    assert_eq!(reopened.read_leaf(source_name, 4096).unwrap(), before);
    println!("APFS prepared Plan {id} reopened with original source and absent commit");

    reopened
        .qualify_existing_file_for_write(source_name)
        .unwrap()
        .with_original_contents(planned_source, |file| {
            assert_eq!(read_source(file)?, plan.before.as_deref().unwrap());
            write_source_contents(file, &plan.after, |file, len| {
                file.set_len(len)?;
                file.sync_all()?;
                Ok(())
            })
        })
        .unwrap();
    assert_commit_absent(&reopened, &bucket, commit_name);
    drop(reopened);

    let reopened = lease().unwrap();
    let bucket = reopened.open_private_directory(&chain).unwrap();
    assert_commit_absent(&reopened, &bucket, commit_name);
    assert_eq!(reopened.read_leaf(source_name, 4096).unwrap(), after);
    assert_eq!(
        reopened
            .qualify_existing_file_for_write(source_name)
            .unwrap()
            .recheck()
            .unwrap(),
        planned_source
    );
    assert_eq!(
        reopened
            .read_private_record(&bucket, plan_name, 65536)
            .unwrap(),
        (original_plan, plan_bytes.clone())
    );
    println!(
        "APFS synchronized source for {id} reopened with original identities and absent commit"
    );

    let commit_bytes = encode_original_commit(&plan, 1, None).unwrap();
    let writer = reopened.into_private_writer().unwrap();
    let original_commit = publish_record(&writer, &bucket, &commit_path, &commit_bytes).unwrap();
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
    let commit = decode_original_commit(&plan, &actual).unwrap();
    assert_eq!(commit.operation_id, id);
    assert_eq!(commit.commit_sequence, 1);
    assert_eq!(commit.receipt, plan.receipt);
    assert_eq!(reopened.read_leaf(source_name, 4096).unwrap(), after);
    assert_eq!(
        reopened
            .qualify_existing_file_for_write(source_name)
            .unwrap()
            .recheck()
            .unwrap(),
        planned_source
    );
    println!(
        "APFS Core journal original operation {id}: reopened original Plan, updated source and commit; collision preserved original bytes"
    );
}
