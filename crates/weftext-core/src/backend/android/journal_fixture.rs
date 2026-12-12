//! Exercises the original Core v5 save evidence on disposable private objects.
use super::create::set_token;
use super::write::{HeldWrite, WriteParent};
use super::*;
use crate::file_save_scope::{self, FileSaveData, QualifiedInputScope};
use crate::journal::{
    Plan, decode_journal_plan, encode_original_commit, journal_record_path,
    private_record_stage_path, validate_original_commit_bytes,
};
use crate::{Core, Receipt, display, fresh, hash, read_source, write_source_contents};
use std::io::Write;

const PROFILE: &CStr = c"weftext-core-journal-fixture";
const SOURCE: &CStr = c"original.typ";
const PROFILE_TOKEN: AndroidStorageToken = AndroidStorageToken([0x61; TOKEN_BYTES]);
const SOURCE_TOKEN: AndroidStorageToken = AndroidStorageToken([0x62; TOKEN_BYTES]);
const LOCK_TOKEN: AndroidStorageToken = AndroidStorageToken([0x63; TOKEN_BYTES]);
const BUCKET_TOKEN: AndroidStorageToken = AndroidStorageToken([0x64; TOKEN_BYTES]);
const PLAN_TOKEN: AndroidStorageToken = AndroidStorageToken([0x65; TOKEN_BYTES]);
const COMMIT_TOKEN: AndroidStorageToken = AndroidStorageToken([0x66; TOKEN_BYTES]);
const BEFORE: &str = "Original disposable Typst source with a longer first draft.\n";
const AFTER: &str = "Updated Typst.\n";

fn leaf(name: &CStr) -> &OsStr {
    OsStr::from_bytes(name.to_bytes())
}

fn profile_route() -> &'static Path {
    Path::new(leaf(PROFILE))
}

fn record_leaf(path: &Path) -> io::Result<CString> {
    let leaf = path
        .file_name()
        .ok_or_else(|| invalid_input("Missing fixture record leaf"))?;
    name_component(leaf.as_bytes())
}

fn seed_fixture(owner: &AndroidPrivateStorage, bucket_name: &CStr) -> io::Result<()> {
    let profile = owner.create_directory(&owner.root, PROFILE)?;
    set_token(&profile, PROFILE_TOKEN.0)?;
    let journal = owner.create_directory(&profile, JOURNAL_LEAF)?;
    let bucket = owner.create_directory(&journal, bucket_name)?;
    set_token(&bucket, BUCKET_TOKEN.0)?;
    let instance = owner.create_file(&profile, INSTANCE_LOCK_LEAF)?;
    set_token(&instance, LOCK_TOKEN.0)?;
    instance.sync_all()?;
    let mut original = owner.create_file(&profile, SOURCE)?;
    set_token(&original, SOURCE_TOKEN.0)?;
    original.write_all(BEFORE.as_bytes())?;
    original.sync_all()?;
    for directory in [&bucket, &journal, &profile, &owner.root] {
        directory.sync_all()?;
    }
    Ok(())
}

struct FixtureLease<'owner> {
    profile: AndroidOriginalDirectory<'owner>,
    bucket: AndroidOriginalDirectory<'owner>,
    bucket_route: &'owner Path,
    instance: AndroidOriginalFile<'owner>,
}

impl<'owner> FixtureLease<'owner> {
    fn open(owner: &'owner AndroidPrivateStorage, bucket_route: &'owner Path) -> io::Result<Self> {
        let profile = owner.open_original_directory(profile_route(), PROFILE_TOKEN)?;
        let instance = owner.open_original_file_from(
            &profile.directory,
            leaf(INSTANCE_LOCK_LEAF),
            LOCK_TOKEN,
        )?;
        lock_exclusive(&instance.file)?;
        let bucket = owner.open_original_directory(bucket_route, BUCKET_TOKEN)?;
        Ok(Self {
            profile,
            bucket,
            bucket_route,
            instance,
        })
    }

    fn identities(&self) -> io::Result<(AndroidExtIdentity, AndroidExtIdentity)> {
        Ok((self.instance.ext_identity()?, self.bucket.ext_identity()?))
    }

    fn source(
        &self,
        expected: Option<(&crate::FileIdentity, &crate::FileIdentity)>,
    ) -> io::Result<HeldWrite<'_>> {
        if let Some((parent, _)) = expected
            && &self.profile.ext_identity()?.for_original_journal() != parent
        {
            return Err(denied("The v5 source parent changed"));
        }
        let source = self
            .profile
            .open_original_file(leaf(SOURCE), SOURCE_TOKEN)?;
        if let Some((_, identity)) = expected
            && &source.ext_identity()?.for_original_journal() != identity
        {
            return Err(denied("The v5 original source changed"));
        }
        HeldWrite::open_existing(
            WriteParent::bind(&self.profile, profile_route())?,
            SOURCE,
            &source,
        )
    }

    fn publish_record(
        &self,
        path: &Path,
        token: AndroidStorageToken,
        bytes: &[u8],
    ) -> std::result::Result<AndroidExtIdentity, AndroidPublicationError> {
        let prepare = || -> io::Result<_> {
            let parent = WriteParent::bind(&self.bucket, self.bucket_route)?;
            let stage = record_leaf(&private_record_stage_path(path))?;
            let original = parent.create_stage(&stage, token, bytes)?;
            let binding = original.ext_identity()?;
            let held = HeldWrite::open_existing(parent, &stage, &original)?;
            Ok((held, binding, record_leaf(path)?))
        };
        let (mut held, binding, destination) =
            prepare().map_err(AndroidPublicationError::BeforeRename)?;
        held.publish(&destination)?;
        Ok(binding)
    }

    fn read_record(
        &self,
        path: &Path,
        token: AndroidStorageToken,
        expected: AndroidExtIdentity,
    ) -> io::Result<Vec<u8>> {
        let mut file = self
            .bucket
            .open_original_file(leaf(&record_leaf(path)?), token)?;
        if file.ext_identity()? != expected {
            return Err(denied("The original Android journal record changed"));
        }
        let mut bytes = Vec::new();
        Read::by_ref(&mut file)
            .take(65537)
            .read_to_end(&mut bytes)?;
        if file.ext_identity()? != expected || bytes.len() > 65536 {
            return Err(denied("The original Android journal record changed"));
        }
        Ok(bytes)
    }

    fn require_uncommitted(&self, path: &Path) -> io::Result<()> {
        let name = record_leaf(path)?;
        match self
            .bucket
            .owner
            .open_owned(&self.bucket.directory, &name, Kind::File)
        {
            Err(error) if error.raw_os_error() == Some(libc::ENOENT) => Ok(()),
            Err(error) => Err(error),
            Ok(_) => Err(denied("The Android fixture unexpectedly found a commit")),
        }
    }
}

fn prepare_plan(id: &str, path: &Path, write: &HeldWrite<'_>) -> crate::Result<Plan> {
    let (parent, source) = write.identities();
    let data = FileSaveData::new(
        fresh(),
        Some(fresh()),
        QualifiedInputScope::DeviceUnassigned,
        fresh(),
        parent,
    )
    .with_input_revision(1)
    .with_author_digest(Some(hash(AFTER.as_bytes())))
    .with_author_input_id(Some(fresh()));
    let fingerprint = file_save_scope::fingerprint("save", path, AFTER, &data, None)?;
    let mut plan = Plan::file(
        id.into(),
        fingerprint,
        path,
        Some(BEFORE.as_bytes().to_vec()),
        AFTER.as_bytes().to_vec(),
        Some(source),
        "save",
    );
    let revision = fresh();
    plan.content_revision = Some(revision.clone());
    plan.file_save = Some(data);
    plan.receipt = Some(Receipt {
        operation_id: id.into(),
        path: display(path),
        status: "saved".into(),
        revision_id: Some(revision.clone()),
        base_id: revision,
    });
    validate_plan(&plan, path)?;
    Ok(plan)
}

fn validate_plan(plan: &Plan, expected_path: &Path) -> crate::Result<()> {
    Core::validate_file_save_plan_with_scope(plan, |scope, path| {
        if path != expected_path || *scope != QualifiedInputScope::DeviceUnassigned {
            return Err(denied("The Android fixture original scope changed").into());
        }
        Ok(())
    })
}

fn with_original_source(
    lease: &FixtureLease<'_>,
    plan: &Plan,
    action: impl FnOnce(&mut File) -> crate::Result<()>,
) -> crate::Result<()> {
    let data = plan
        .file_save
        .as_ref()
        .ok_or_else(|| denied("Missing v5 save evidence"))?;
    let identity = plan
        .identity
        .as_ref()
        .ok_or_else(|| denied("Missing original source identity"))?;
    let mut source = lease.source(Some((&data.parent_identity, identity)))?;
    source.with_original_contents(&data.parent_identity, identity, action)
}

fn require_contents(file: &mut File, expected: &[u8]) -> crate::Result<()> {
    if read_source(file)? != expected {
        return Err(denied("The Android fixture source bytes changed").into());
    }
    Ok(())
}

fn apply_plan(lease: &FixtureLease<'_>, plan: &Plan) -> crate::Result<()> {
    with_original_source(lease, plan, |file| {
        let before = plan
            .before
            .as_deref()
            .ok_or_else(|| denied("Missing original source bytes"))?;
        require_contents(file, before)?;
        write_source_contents(file, &plan.after, |file, len| {
            file.set_len(len)?;
            file.sync_all()?;
            Ok(())
        })
    })
}

fn verify_after(lease: &FixtureLease<'_>, plan: &Plan) -> crate::Result<()> {
    with_original_source(lease, plan, |file| require_contents(file, &plan.after))
}

fn checked<T, E>(result: std::result::Result<T, E>, stage: i32) -> std::result::Result<T, i32> {
    result.map_err(|_| stage * 4096)
}

fn require(condition: bool, stage: i32) -> std::result::Result<(), i32> {
    if condition { Ok(()) } else { Err(stage * 4096) }
}

fn exercise(no_backup: &File) -> std::result::Result<(), i32> {
    // The held framework FD supplies real coordinates for the Core Plan.
    // Every filesystem operation below still runs relative to qualified FDs.
    let root = checked(
        std::fs::read_link(format!("/proc/self/fd/{}", no_backup.as_raw_fd())),
        60,
    )?;
    require(
        root.is_absolute()
            && root
                .to_str()
                .is_some_and(|text| !text.ends_with(" (deleted)")),
        60,
    )?;
    let profile = root.join(profile_route());
    let path = profile.join(leaf(SOURCE));
    let id = fresh();
    let plan_path = journal_record_path(&profile, &id, "plan");
    let commit_path = journal_record_path(&profile, &id, "commit");
    let bucket = plan_path.parent().ok_or(60 * 4096)?;
    let bucket_route = checked(bucket.strip_prefix(&root), 60)?;
    let reopen = || {
        no_backup
            .try_clone()
            .and_then(|fd| AndroidPrivateStorage::qualify(fd.into()))
    };
    let (scope, original_plan, prepared) = {
        let owner = checked(reopen(), 61)?;
        checked(seed_fixture(&owner, &checked(record_leaf(bucket), 61)?), 61)?;
        let lease = checked(FixtureLease::open(&owner, bucket_route), 61)?;
        let source = checked(lease.source(None), 62)?;
        let plan = checked(prepare_plan(&id, &path, &source), 62)?;
        let bytes = checked(serde_json::to_vec(&plan), 62)?;
        let record = checked(lease.publish_record(&plan_path, PLAN_TOKEN, &bytes), 62)?;
        checked(lease.require_uncommitted(&commit_path), 62)?;
        (checked(lease.identities(), 62)?, record, bytes)
    };
    let reopen_plan = |lease: &FixtureLease<'_>, stage| -> std::result::Result<Plan, i32> {
        require(checked(lease.identities(), stage)? == scope, stage)?;
        let bytes = checked(
            lease.read_record(&plan_path, PLAN_TOKEN, original_plan),
            stage,
        )?;
        require(bytes == prepared, stage)?;
        let plan = checked(decode_journal_plan(&plan_path, &bytes), stage)?;
        checked(validate_plan(&plan, &path), stage)?;
        Ok(plan)
    };
    {
        let owner = checked(reopen(), 63)?;
        let lease = checked(FixtureLease::open(&owner, bucket_route), 63)?;
        let plan = reopen_plan(&lease, 63)?;
        checked(lease.require_uncommitted(&commit_path), 63)?;
        let mut stale = plan.clone();
        stale.identity = stale
            .file_save
            .as_ref()
            .map(|data| data.parent_identity.clone());
        require(apply_plan(&lease, &stale).is_err(), 64)?;
        checked(apply_plan(&lease, &plan), 64)?;
        checked(lease.require_uncommitted(&commit_path), 64)?;
    }
    let (original_commit, committed) = {
        let owner = checked(reopen(), 65)?;
        let lease = checked(FixtureLease::open(&owner, bucket_route), 65)?;
        let plan = reopen_plan(&lease, 65)?;
        checked(lease.require_uncommitted(&commit_path), 65)?;
        checked(verify_after(&lease, &plan), 65)?;
        let bytes = checked(encode_original_commit(&plan, 1, None), 66)?;
        let record = checked(lease.publish_record(&commit_path, COMMIT_TOKEN, &bytes), 66)?;
        let duplicate = checked(encode_original_commit(&plan, 2, None), 67)?;
        require(
            matches!(lease.publish_record(&commit_path, COMMIT_TOKEN, &duplicate),
                Err(AndroidPublicationError::Occupied(error)) if error.raw_os_error() == Some(libc::EEXIST)),
            67,
        )?;
        (record, bytes)
    };
    let owner = checked(reopen(), 68)?;
    let lease = checked(FixtureLease::open(&owner, bucket_route), 68)?;
    let plan = reopen_plan(&lease, 68)?;
    let actual = checked(
        lease.read_record(&commit_path, COMMIT_TOKEN, original_commit),
        68,
    )?;
    require(plan.operation_id == id && actual == committed, 68)?;
    checked(validate_original_commit_bytes(&plan, &actual), 68)?;
    checked(verify_after(&lease, &plan), 68)
}

/// Runs inside the disposable Android storage instrumentation package.
pub fn exercise_original_journal(no_backup: OwnedFd) -> i32 {
    exercise(&File::from(no_backup)).err().unwrap_or(0)
}
