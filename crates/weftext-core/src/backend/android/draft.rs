//! The single current Draft of an admitted app-private source.
use super::settled::{SettledRead, read_scope};
use super::source::DRAFTS;
use super::write::{HeldWrite, WriteParent};
use super::*;
use crate::backend::BoundFile;
use crate::file_save_scope::QualifiedInputScope;
use crate::{CoreError, Result};
use std::path::PathBuf;
use std::sync::Arc;
use uuid::Uuid;
use weftext_messages::UiMessage;

fn record<'owner>(
    owner: &'owner SettledRead,
    path: &Path,
) -> Result<(AndroidOriginalDirectory<'owner>, CString)> {
    let source = owner.draft_source().ok_or_else(read_scope)?;
    let opened = source.open_fd()?;
    let identity = source.draft_source_identity(&opened)?;
    let name = crate::draft_recovery::object_draft_name(
        &identity,
        &QualifiedInputScope::DeviceUnassigned,
    )?;
    if path
        != owner
            .root()
            .join(OsStr::from_bytes(DRAFTS.to_bytes()))
            .join(&name)
    {
        return Err(read_scope());
    }
    Ok((source.draft_directory()?, name_component(name.as_bytes())?))
}

fn observe_current(
    directory: &AndroidOriginalDirectory<'_>,
    name: &CStr,
) -> io::Result<(File, AndroidStorageToken, AndroidExtIdentity)> {
    let file = directory
        .owner
        .open_owned(&directory.directory, name, Kind::File)?;
    let token = observed_token(&file)?;
    let identity = identity::observe(directory.owner, &file, Kind::File, token)?;
    Ok((file, token, identity))
}

pub(crate) struct DraftRead {
    owner: Arc<SettledRead>,
    path: PathBuf,
    token: AndroidStorageToken,
    identity: AndroidExtIdentity,
}

impl DraftRead {
    pub(crate) fn verify(&self, file: &File) -> Result<()> {
        let (directory, name) = record(&self.owner, &self.path)?;
        let (current, _, identity) = observe_current(&directory, &name)?;
        require_same_file(&current, file)?;
        if identity != self.identity
            || super::identity::observe(directory.owner, file, Kind::File, self.token)?
                != self.identity
        {
            return Err(denied("The Android Draft record changed").into());
        }
        Ok(())
    }
}

pub(super) fn open(owner: Arc<SettledRead>, path: PathBuf) -> Result<BoundFile> {
    let (directory, name) = record(&owner, &path)?;
    let (file, token, identity) = observe_current(&directory, &name)?;
    BoundFile::bind_android_draft(
        file,
        OsStr::from_bytes(name.to_bytes()),
        DraftRead {
            owner,
            path,
            token,
            identity,
        },
    )
}

pub(crate) fn replace(
    owner: &SettledRead,
    path: &Path,
    temporary: &Path,
    bytes: &[u8],
) -> Result<()> {
    let (directory, name) = record(owner, path)?;
    let valid_stage = || {
        if temporary.parent() != path.parent() {
            return None;
        }
        let stem = path.file_stem()?.to_str()?;
        let leaf = temporary.file_name()?.to_str()?;
        let id = leaf
            .strip_prefix(stem)?
            .strip_prefix('.')?
            .strip_suffix(".tmp")?;
        crate::valid_operation_id(id).ok()?;
        Some(leaf)
    };
    let stage = name_component(valid_stage().ok_or_else(read_scope)?.as_bytes())?;
    let existing = match observe_current(&directory, &name) {
        Ok((file, _, identity)) => Some((file, identity)),
        Err(error) if error.raw_os_error() == Some(libc::ENOENT) => None,
        Err(error) => return Err(error.into()),
    };
    let parent = WriteParent::bind(&directory, Path::new("weftext-profile/drafts"))?;
    let original = parent.create_stage(
        &stage,
        AndroidStorageToken::from_bytes(Uuid::new_v4().into_bytes())?,
        bytes,
    )?;
    let mut held = HeldWrite::open_existing(parent, &stage, &original)?;
    held.publish_with_existing_draft(
        &name,
        existing.as_ref().map(|(file, identity)| (file, *identity)),
    )
    .map_err(|error| match error {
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

fn exercise(no_backup: &File) -> std::result::Result<(), i32> {
    const ORIGINAL: &str = "Original private Typst source.\n";
    const FIRST: &str = "First author Draft.\n";
    const LATEST: &str = "Second author Draft.\n";

    fn checked<T, E>(result: std::result::Result<T, E>, stage: i32) -> std::result::Result<T, i32> {
        result.map_err(|_| stage * 4096)
    }
    fn require(condition: bool, stage: i32) -> std::result::Result<(), i32> {
        if condition { Ok(()) } else { Err(stage * 4096) }
    }
    let coordinates = checked(
        std::fs::read_link(format!("/proc/self/fd/{}", no_backup.as_raw_fd())),
        70,
    )?;
    let import_id = crate::fresh();
    let reopen = |initialize: bool| -> Result<(crate::Core, PathBuf, PathBuf)> {
        let owner = AndroidPrivateStorage::qualify(no_backup.try_clone()?.into())?;
        let selected = owner.admit_original(
            initialize,
            initialize.then_some((import_id.as_str(), ORIGINAL.as_bytes())),
            source::OriginalSourceUse::DraftAuthor,
        )?;
        let AndroidAppOriginal::Original { request_id, source } = selected else {
            return Err(denied("The Android Draft fixture original was unavailable").into());
        };
        if request_id.to_string() != import_id {
            return Err(denied("The Android Draft fixture opened a different original").into());
        }
        let (core, profile) =
            crate::Core::open_android_original_source(coordinates.clone(), *source)?;
        let library = profile.join(OsStr::from_bytes(source::LIBRARY.to_bytes()));
        let path = library.join(format!("{request_id}.typ"));
        Ok((core, path, library))
    };
    {
        let (mut core, path, library) = checked(reopen(true), 71)?;
        require(
            core.open(library.join("unselected.typ"), Some(library.clone()))
                .is_err_and(|error| error.code == "outsideRoot"),
            72,
        )?;
        let opened = checked(core.open(path, Some(library)), 72)?;
        require(
            opened.source == ORIGINAL && opened.recovered_draft.is_none(),
            72,
        )?;
        let mut request = crate::DraftInputRequest {
            session_id: opened.session_id.clone(),
            source: opened.source.clone(),
            input_revision: 1,
            input_id: opened.view_input_id,
            base_id: Some(opened.base_id.clone()),
            retained_base_source: None,
        };
        require(
            matches!(
                checked(core.persist_draft_ordered(request.clone()), 73)?,
                crate::DocumentDraftEvidence::SavedView
            ),
            73,
        )?;
        for (revision, source) in [(2, FIRST), (3, LATEST)] {
            request.source = source.into();
            request.input_revision = revision;
            request.input_id = crate::fresh();
            require(
                matches!(
                    checked(core.persist_draft_ordered(request.clone()), 74)?,
                    crate::DocumentDraftEvidence::AuthorDraft
                ),
                74,
            )?;
        }
        require(
            matches!(
                checked(core.persist_draft_ordered(request), 75)?,
                crate::DocumentDraftEvidence::AuthorDraft
            ),
            75,
        )?;
        let save = crate::SaveRequest {
            session_id: opened.session_id,
            base_id: opened.base_id,
            operation_id: crate::fresh(),
            source: LATEST.into(),
        };
        require(
            core.save_ordered(save, 3)
                .is_err_and(|error| error.code == "unsupportedPlatform"),
            76,
        )?;
    }
    let (mut core, path, library) = checked(reopen(false), 77)?;
    let opened = checked(core.open(path, Some(library)), 78)?;
    require(
        opened.source == ORIGINAL
            && opened.recovered_draft.as_deref() == Some(LATEST)
            && opened.recovered_draft_base_source.as_deref() == Some(ORIGINAL)
            && !opened.recovered_draft_conflict,
        78,
    )?;
    drop(core);
    super::save::exercise_ordered_save(no_backup, &coordinates, &import_id, ORIGINAL, LATEST)
}

/// Run the normal Core Draft entry and reopen under the disposable Android owner.
pub fn exercise_original_draft(no_backup: OwnedFd) -> i32 {
    exercise(&File::from(no_backup)).err().unwrap_or(0)
}
