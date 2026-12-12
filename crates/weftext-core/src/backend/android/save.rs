//! Original-file and journal authority for one private instrumentation Save.
use super::settled::{SettledRead, file_stamp, read_scope};
use super::write::{HeldWrite, WriteParent};
use super::*;
use crate::backend::{BoundFile, EntryKind, EntryMetadata, FileStamp, NativeMetadata};
use crate::file_save_scope::QualifiedInputScope;
use crate::journal::{decode_journal_plan, journal_bucket, journal_record_suffix};
use crate::{CoreError, Result};
use std::ffi::OsString;
use std::path::PathBuf;
use std::sync::Arc;
use uuid::Uuid;
use weftext_messages::UiMessage;

#[derive(Clone, Copy, PartialEq, Eq)]
pub(super) struct SourceWitness {
    parent: AndroidExtIdentity,
    file: AndroidExtIdentity,
}

#[derive(Clone, Copy)]
pub(super) struct SaveWitness {
    pub(super) source: SourceWitness,
    bucket: AndroidExtIdentity,
    plan: AndroidExtIdentity,
    observations: AndroidExtIdentity,
    commit: AndroidExtIdentity,
}

#[derive(Clone, Copy)]
pub(super) struct SaveFixture {
    pub(super) operation: Uuid,
    pub(super) witness: Option<SaveWitness>,
}

impl SaveFixture {
    fn bucket_name(self) -> String {
        journal_bucket(&self.operation.to_string())
    }

    fn suffix(self, name: &str) -> Option<&str> {
        journal_record_suffix(&self.operation.to_string(), name)
    }

    fn publishes(self, name: &str) -> bool {
        matches!(self.suffix(name), Some("plan" | "observations" | "commit"))
    }

    fn stage_matches(self, temporary: &str, destination: &str) -> bool {
        let Some(stem) = destination.strip_suffix(".json") else {
            return false;
        };
        temporary
            .strip_prefix(stem)
            .and_then(|name| name.strip_prefix('.'))
            .and_then(|name| name.strip_suffix(".pending"))
            .is_some_and(|id| crate::valid_operation_id(id).is_ok())
    }
}

pub(super) fn source_witness(source: &AndroidOriginalSource) -> io::Result<SourceWitness> {
    Ok(SourceWitness {
        parent: source.draft_library()?.ext_identity()?,
        file: source.open()?.ext_identity()?,
    })
}

fn journal_root(source: &AndroidOriginalSource) -> io::Result<AndroidOriginalDirectory<'_>> {
    source.verify_profile()?;
    let lease = source.profile();
    Ok(AndroidOriginalDirectory {
        directory: lease.journal.try_clone()?,
        owner: &lease.profile.owner,
        token: lease.journal_token,
    })
}

fn bucket(
    source: &AndroidOriginalSource,
    scope: SaveFixture,
) -> io::Result<AndroidOriginalDirectory<'_>> {
    let journal = journal_root(source)?;
    let directory = journal.owner.open_owned(
        &journal.directory,
        &name_component(scope.bucket_name().as_bytes())?,
        Kind::Directory,
    )?;
    let token = observed_token(&directory)?;
    let bucket = AndroidOriginalDirectory {
        directory,
        owner: journal.owner,
        token,
    };
    let current = bucket.ext_identity()?;
    if scope
        .witness
        .is_some_and(|expected| current != expected.bucket)
    {
        return Err(denied("The original Android journal bucket changed"));
    }
    let original = &source.profile().save_bucket;
    if original.get().is_none() {
        let _ = original.set((bucket.directory.try_clone()?, current));
    }
    let (held, expected) = original
        .get()
        .ok_or_else(|| denied("Android journal bucket could not be retained"))?;
    require_same_file(&bucket.directory, held)?;
    if current != *expected {
        return Err(denied("The retained Android journal bucket changed"));
    }
    Ok(bucket)
}

fn journal_path(owner: &SettledRead) -> PathBuf {
    owner
        .root()
        .join(OsStr::from_bytes(JOURNAL_LEAF.to_bytes()))
}

pub(crate) fn create_bucket(owner: &SettledRead, path: &Path) -> Result<()> {
    let (source, scope) = owner.save_source().ok_or_else(read_scope)?;
    if path != journal_path(owner).join(scope.bucket_name()) {
        return Err(read_scope());
    }
    match bucket(source, scope) {
        Ok(_) => return Ok(()),
        Err(error) if error.raw_os_error() == Some(libc::ENOENT) && scope.witness.is_none() => {}
        Err(error) => return Err(error.into()),
    }
    let journal = journal_root(source)?;
    let name = name_component(scope.bucket_name().as_bytes())?;
    let created = journal.owner.create_directory(&journal.directory, &name)?;
    create::set_token(&created, Uuid::new_v4().into_bytes())?;
    created.sync_all()?;
    journal.directory.sync_all()?;
    require_same_file(&created, &bucket(source, scope)?.directory)?;
    Ok(())
}

pub(super) fn directory_entries(
    owner: &SettledRead,
    path: &Path,
    held: &File,
    limit: usize,
) -> Result<(Vec<(OsString, EntryMetadata)>, bool)> {
    let (source, scope) = owner.save_source().ok_or_else(read_scope)?;
    let root = journal_path(owner);
    let at_root = path == root;
    let selected = if at_root {
        journal_root(source)?
    } else if path == root.join(scope.bucket_name()) {
        bucket(source, scope)?
    } else {
        return Err(read_scope());
    };
    require_same_file(&selected.directory, held)?;
    let mut entries = Vec::new();
    let complete = walk_directory(held, |name| {
        if entries.len() >= limit {
            return Ok(false);
        }
        let text = name
            .to_str()
            .map_err(|_| invalid_input("Invalid Android journal leaf"))?;
        let (kind, metadata) = if at_root && text == scope.bucket_name() {
            let original = bucket(source, scope)?;
            require_same_file(
                &selected.owner.open_owned(held, name, Kind::Directory)?,
                &original.directory,
            )?;
            (EntryKind::Directory, original.directory.metadata()?)
        } else if !at_root {
            let pending = text
                .strip_suffix(".pending")
                .and_then(|stem| stem.rsplit_once('.'))
                .is_some_and(|(base, _)| {
                    let destination = format!("{base}.json");
                    scope.publishes(&destination) && scope.stage_matches(text, &destination)
                });
            if !scope.publishes(text) && !pending {
                return Err(denied("Unexpected Android journal record"));
            }
            let file = selected.owner.open_owned(held, name, Kind::File)?;
            identity::observe(selected.owner, &file, Kind::File, observed_token(&file)?)?;
            (EntryKind::File, file.metadata()?)
        } else {
            return Err(denied("Unexpected Android journal bucket"));
        };
        entries.push((
            OsString::from(OsStr::from_bytes(name.to_bytes())),
            EntryMetadata {
                kind,
                qualified: true,
                native: NativeMetadata::Linux {
                    mode: metadata.mode(),
                    uid: metadata.uid(),
                    gid: metadata.gid(),
                    links: metadata.nlink(),
                },
            },
        ));
        Ok(true)
    })?;
    Ok((entries, complete))
}

fn journal_record<'owner>(
    owner: &'owner SettledRead,
    path: &Path,
) -> Result<(AndroidOriginalDirectory<'owner>, CString, SaveFixture)> {
    let (source, scope) = owner.save_source().ok_or_else(read_scope)?;
    if path.parent() != Some(journal_path(owner).join(scope.bucket_name()).as_path()) {
        return Err(read_scope());
    }
    let leaf = path
        .file_name()
        .and_then(OsStr::to_str)
        .ok_or_else(read_scope)?;
    if !matches!(
        scope.suffix(leaf),
        Some("plan" | "observations" | "commit" | "resolution" | "birth" | "births")
    ) {
        return Err(read_scope());
    }
    Ok((
        bucket(source, scope)?,
        name_component(leaf.as_bytes())?,
        scope,
    ))
}

pub(crate) fn publish_record(
    owner: &SettledRead,
    path: &Path,
    stage: &Path,
    bytes: &[u8],
) -> Result<()> {
    let (directory, leaf, scope) = journal_record(owner, path)?;
    let destination = leaf.to_str().map_err(|_| read_scope())?;
    let name = stage
        .file_name()
        .and_then(OsStr::to_str)
        .ok_or_else(read_scope)?;
    if !scope.publishes(destination)
        || stage.parent() != path.parent()
        || !scope.stage_matches(name, destination)
    {
        return Err(read_scope());
    }
    if scope.suffix(destination) == Some("plan") {
        let plan = decode_journal_plan(path, bytes)?;
        let (source, _) = owner.save_source().ok_or_else(read_scope)?;
        let witness = source_witness(source)?;
        crate::Core::validate_file_save_plan_with_scope(&plan, |input, path| {
            if *input != QualifiedInputScope::DeviceUnassigned {
                return Err(read_scope());
            }
            owner.require_draft_source(path)
        })?;
        if plan.kind != "save"
            || plan.identity != Some(witness.file.for_original_journal())
            || plan
                .file_save
                .as_ref()
                .is_none_or(|save| save.parent_identity != witness.parent.for_original_journal())
        {
            return Err(read_scope());
        }
    }
    let stage = name_component(name.as_bytes())?;
    let route = Path::new("weftext-profile/journal").join(scope.bucket_name());
    let parent = WriteParent::bind(&directory, &route)?;
    let token = AndroidStorageToken::from_bytes(Uuid::new_v4().into_bytes())?;
    let original = parent.create_stage(&stage, token, bytes)?;
    let mut held = HeldWrite::open_existing(parent, &stage, &original)?;
    held.publish(&leaf).map_err(|error| match error {
        AndroidPublicationError::BeforeRename(error)
        | AndroidPublicationError::Occupied(error)
        | AndroidPublicationError::FileSync(error) => CoreError::from(error),
        AndroidPublicationError::Unconfirmed(error) => CoreError::new(
            "publicationUnconfirmed",
            UiMessage::error_core_backend_private_record_changed(),
        )
        .caused_by(CoreError::from(error)),
    })
}

struct SelectedFile {
    file: File,
    parent: File,
    parent_identity: AndroidExtIdentity,
    identity: AndroidExtIdentity,
}

fn select(owner: &SettledRead, path: &Path, write: bool) -> Result<SelectedFile> {
    let (source, scope) = owner.save_source().ok_or_else(read_scope)?;
    let source_path = owner
        .root()
        .join(OsStr::from_bytes(source::LIBRARY.to_bytes()))
        .join(source.leaf());
    if path == source_path {
        let directory = source.draft_library()?;
        let original = source.open()?;
        let parent = directory.ext_identity()?;
        let identity = original.ext_identity()?;
        let observed = SourceWitness {
            parent,
            file: identity,
        };
        if scope
            .witness
            .is_some_and(|witness| witness.source != observed)
        {
            return Err(denied("The original Android save source changed").into());
        }
        let file = if write {
            let parent = WriteParent::bind(&directory, Path::new("weftext-profile/library"))?;
            let leaf = name_component(source.leaf().as_bytes())?;
            HeldWrite::open_existing(parent, &leaf, &original)?.retain_write_fd()?
        } else {
            original.file
        };
        return Ok(SelectedFile {
            file,
            parent: directory.directory,
            parent_identity: parent,
            identity,
        });
    }
    if write {
        return Err(read_scope());
    }
    let (directory, name, scope) = journal_record(owner, path)?;
    let file = directory
        .owner
        .open_owned(&directory.directory, &name, Kind::File)?;
    // The Save opens only the original facts it writes. Other known probes
    // require genuine ENOENT rather than synthetic absence.
    if !scope.publishes(name.to_str().map_err(|_| read_scope())?) {
        return Err(read_scope());
    }
    let identity = identity::observe(directory.owner, &file, Kind::File, observed_token(&file)?)?;
    if let Some(witness) = scope.witness {
        let expected = match scope.suffix(name.to_str().map_err(|_| read_scope())?) {
            Some("plan") => witness.plan,
            Some("observations") => witness.observations,
            Some("commit") => witness.commit,
            _ => return Err(read_scope()),
        };
        if identity != expected {
            return Err(denied("The original Android Save journal record changed").into());
        }
    }
    let parent_identity = directory.ext_identity()?;
    Ok(SelectedFile {
        file,
        parent: directory.directory,
        parent_identity,
        identity,
    })
}

pub(crate) struct SaveBinding {
    owner: Arc<SettledRead>,
    path: PathBuf,
    parent: File,
    parent_identity: AndroidExtIdentity,
    identity: AndroidExtIdentity,
}

impl SaveBinding {
    pub(crate) fn stamp(&self, file: &File) -> Result<FileStamp> {
        let selected = select(&self.owner, &self.path, false)?;
        require_same_file(&selected.file, file)?;
        require_same_file(&selected.parent, &self.parent)?;
        if self.identity != selected.identity || self.parent_identity != selected.parent_identity {
            return Err(denied("The original Android author file or parent changed").into());
        }
        file_stamp(file, self.identity.for_original_journal())
    }
}

pub(super) fn open(owner: Arc<SettledRead>, path: PathBuf, write: bool) -> Result<BoundFile> {
    let selected = select(&owner, &path, write)?;
    let name = path.file_name().ok_or_else(read_scope)?.to_owned();
    BoundFile::bind_android_save(
        selected.file,
        &name,
        SaveBinding {
            owner,
            path,
            parent: selected.parent,
            parent_identity: selected.parent_identity,
            identity: selected.identity,
        },
    )
}

fn open_fixture(
    no_backup: &File,
    coordinates: &Path,
    import_id: &str,
    initial: Option<&str>,
    scope: SaveFixture,
) -> Result<(crate::Core, PathBuf)> {
    let owner = AndroidPrivateStorage::qualify(no_backup.try_clone()?.into())?;
    let admitted = owner.admit_original(
        initial.is_some(),
        initial.map(|bytes| (import_id, bytes.as_bytes())),
        source::OriginalSourceUse::SaveFixture(scope),
    )?;
    let AndroidAppOriginal::Original { request_id, source } = admitted else {
        return Err(read_scope());
    };
    if request_id.to_string() != import_id {
        return Err(read_scope());
    }
    crate::Core::open_android_original_source(coordinates.to_owned(), *source)
}

fn capture_witness(core: &crate::Core, operation: Uuid) -> Result<SaveWitness> {
    let (source, scope) = core.backend.android.save_source().ok_or_else(read_scope)?;
    if scope.operation != operation {
        return Err(read_scope());
    }
    let id = operation.to_string();
    let witness = |suffix| {
        let record = core.journal_path(&id, suffix);
        select(&core.backend.android, &record, false).map(|selected| selected.identity)
    };
    Ok(SaveWitness {
        source: source_witness(source)?,
        bucket: bucket(source, scope)?.ext_identity()?,
        plan: witness("plan")?,
        observations: witness("observations")?,
        commit: witness("commit")?,
    })
}

/// Keeps the framework descriptor and one synthetic original operation for instrumentation.
pub struct AndroidPrivateAuthorProbe {
    no_backup: File,
    coordinates: PathBuf,
    import_id: Uuid,
    operation: Uuid,
}

/// Physical readback of the original source and Core journal under the author lease.
#[derive(Clone, Copy)]
pub struct AndroidPrivateAuthorWitness {
    operation: Uuid,
    original: SaveWitness,
}

impl AndroidPrivateAuthorProbe {
    pub fn new(no_backup: OwnedFd, operation_id: &str) -> Result<Self> {
        crate::valid_operation_id(operation_id)?;
        let operation = Uuid::parse_str(operation_id).map_err(|_| read_scope())?;
        let no_backup = File::from(no_backup);
        let path = std::fs::read_link(format!("/proc/self/fd/{}", no_backup.as_raw_fd()))?;
        let coordinates = crate::absolute_path(&path)?;
        Ok(Self {
            no_backup,
            coordinates,
            import_id: Uuid::new_v4(),
            operation,
        })
    }

    pub fn source_path(&self) -> PathBuf {
        self.coordinates
            .join(OsStr::from_bytes(PROFILE_LEAF.to_bytes()))
            .join(OsStr::from_bytes(source::LIBRARY.to_bytes()))
            .join(format!("{}.typ", self.import_id))
    }

    pub fn open_initial(&self, original: &str) -> Result<(crate::Core, PathBuf)> {
        open_fixture(
            &self.no_backup,
            &self.coordinates,
            &self.import_id.to_string(),
            Some(original),
            SaveFixture {
                operation: self.operation,
                witness: None,
            },
        )
    }

    pub fn capture(&self, core: &crate::Core) -> Result<AndroidPrivateAuthorWitness> {
        if core.commit_sequence(&self.operation.to_string())? != 1 {
            return Err(read_scope());
        }
        Ok(AndroidPrivateAuthorWitness {
            operation: self.operation,
            original: capture_witness(core, self.operation)?,
        })
    }

    pub fn original_lease_held(&self) -> io::Result<bool> {
        match AndroidPrivateStorage::qualify(self.no_backup.try_clone()?.into()) {
            Ok(_) => Ok(false),
            Err(error) if error.kind() == io::ErrorKind::WouldBlock => Ok(true),
            Err(error) => Err(error),
        }
    }

    pub fn reopen(&self, witness: AndroidPrivateAuthorWitness) -> Result<crate::Core> {
        if witness.operation != self.operation {
            return Err(read_scope());
        }
        let (core, _) = open_fixture(
            &self.no_backup,
            &self.coordinates,
            &self.import_id.to_string(),
            None,
            SaveFixture {
                operation: self.operation,
                witness: Some(witness.original),
            },
        )?;
        Ok(core)
    }
}

pub(super) fn exercise_ordered_save(
    no_backup: &File,
    coordinates: &Path,
    import_id: &str,
    before: &str,
    recovered_draft: &str,
) -> std::result::Result<(), i32> {
    const AFTER: &str = "Saved Typst.\n";
    fn checked<T, E>(result: std::result::Result<T, E>, stage: i32) -> std::result::Result<T, i32> {
        result.map_err(|_| stage * 4096)
    }
    fn require(value: bool, stage: i32) -> std::result::Result<(), i32> {
        if value { Ok(()) } else { Err(stage * 4096) }
    }

    let operation = Uuid::new_v4();
    let operation_id = operation.to_string();
    let reopen = |witness: Option<SaveWitness>| -> Result<(crate::Core, PathBuf, PathBuf)> {
        let (core, profile) = open_fixture(
            no_backup,
            coordinates,
            import_id,
            None,
            SaveFixture { operation, witness },
        )?;
        let library = profile.join(OsStr::from_bytes(source::LIBRARY.to_bytes()));
        let source = library.join(format!("{import_id}.typ"));
        Ok((core, library, source))
    };
    let (witness, saved) = {
        let (mut core, library, path) = checked(reopen(None), 80)?;
        let opened = checked(core.open(&path, Some(library)), 81)?;
        require(
            opened.source == before && opened.recovered_draft.as_deref() == Some(recovered_draft),
            81,
        )?;
        checked(
            core.resume_recovered_draft(crate::ResumeDraftRequest {
                session_id: opened.session_id.clone(),
                record_witness: opened.recovered_draft_witness.ok_or(81 * 4096)?,
                recovered_source: recovered_draft.into(),
            }),
            81,
        )?;

        checked(
            core.persist_draft_ordered(crate::DraftInputRequest {
                session_id: opened.session_id.clone(),
                source: AFTER.into(),
                input_revision: 1,
                input_id: crate::fresh(),
                base_id: Some(opened.base_id.clone()),
                retained_base_source: None,
            }),
            82,
        )?;
        let original_source = checked(
            core.backend
                .android
                .save_source()
                .ok_or_else(read_scope)
                .and_then(|(source, _)| source_witness(source).map_err(CoreError::from)),
            82,
        )?;
        let request = crate::SaveRequest {
            session_id: opened.session_id,
            base_id: opened.base_id,
            source: AFTER.into(),
            operation_id: operation_id.clone(),
        };
        let mut foreign = request.clone();
        foreign.operation_id = crate::fresh();
        require(
            core.save_ordered(foreign, 1)
                .is_err_and(|error| error.code == "unsupportedPlatform"),
            82,
        )?;

        let saved = checked(core.save_ordered(request.clone(), 1), 83)?;
        require(
            saved.recovery_issue.is_none() && saved.receipt.operation_id == operation_id,
            83,
        )?;
        require(
            checked(core.save_ordered(request, 1), 84)?.receipt == saved.receipt
                && checked(core.commit_sequence(&operation_id), 84)? == 1,
            84,
        )?;
        let witness = checked(capture_witness(&core, operation), 85)?;
        require(witness.source == original_source, 85)?;
        (witness, saved.receipt)
    };

    let (mut core, library, path) = checked(reopen(Some(witness)), 86)?;
    let observed = checked(core.local_operation_status(&operation_id), 87)?;
    let mut expected = checked(serde_json::to_value(saved), 87)?;
    expected["status"] = serde_json::json!("committed");
    require(
        observed == expected && checked(core.commit_sequence(&operation_id), 87)? == 1,
        87,
    )?;
    checked(
        core.backend
            .read_bytes(core.journal_path(&operation_id, "observations")),
        87,
    )?;
    let opened = checked(core.open(path, Some(library)), 88)?;
    require(
        opened.source == AFTER && opened.recovered_draft.is_none(),
        88,
    )
}
