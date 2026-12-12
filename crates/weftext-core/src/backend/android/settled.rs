//! Descriptor-relative access for the initial Android settled Core reader.
use super::*;
use crate::{
    CoreError, Result,
    backend::{BoundFile, EntryMetadata, FileIdentity, FileStamp, SizedDirectoryEntries},
};
use std::{os::unix::fs::MetadataExt, path::PathBuf, sync::Arc};
use weftext_messages::UiMessage;

pub(crate) enum OriginalProfile {
    Empty(AndroidEmptyJournalProfile),
    Source(AndroidOriginalSource),
}

impl OriginalProfile {
    fn profile(&self) -> &AndroidJournalLease {
        match self {
            Self::Empty(profile) => &profile.lease,
            Self::Source(source) => source.profile(),
        }
    }

    fn verify(&self) -> io::Result<()> {
        match self {
            Self::Empty(profile) => profile.verify(),
            Self::Source(source) => source.verify_profile(),
        }
    }
}

pub(crate) struct SettledRead {
    root: PathBuf,
    original: OriginalProfile,
}

impl SettledRead {
    pub(crate) fn admit(no_backup: PathBuf, original: OriginalProfile) -> Result<Self> {
        if !no_backup.is_absolute()
            || no_backup.to_str().is_none()
            || no_backup.as_os_str().as_bytes()[1..]
                .split(|byte| *byte == b'/')
                .any(|part| name_component(part).is_err())
        {
            return Err(CoreError::new(
                "invalidPath",
                UiMessage::error_absolute_path_required(),
            ));
        }
        match &original {
            OriginalProfile::Empty(profile) => profile.verify()?,
            OriginalProfile::Source(source) => drop(source.open_fd()?),
        }
        let root = no_backup.join(OsStr::from_bytes(PROFILE_LEAF.to_bytes()));
        Ok(Self { root, original })
    }

    pub(crate) fn root(&self) -> &Path {
        &self.root
    }

    #[cfg(feature = "android-storage-fixture")]
    pub(super) fn draft_source(&self) -> Option<&AndroidOriginalSource> {
        match &self.original {
            OriginalProfile::Source(source) if source.can_author_draft() => Some(source),
            _ => None,
        }
    }

    #[cfg(feature = "android-storage-fixture")]
    pub(crate) fn admits_drafts(&self) -> bool {
        self.draft_source().is_some()
    }

    #[cfg(feature = "android-storage-fixture")]
    pub(super) fn save_source(&self) -> Option<(&AndroidOriginalSource, super::save::SaveFixture)> {
        let source = self.draft_source()?;
        Some((source, source.save_scope()?))
    }

    #[cfg(feature = "android-storage-fixture")]
    pub(crate) fn has_save_fixture(&self) -> bool {
        self.save_source().is_some()
    }

    #[cfg(feature = "android-storage-fixture")]
    pub(crate) fn allows_save(&self, operation: &str) -> bool {
        self.save_source()
            .is_some_and(|(_, scope)| scope.operation.to_string() == operation)
    }

    #[cfg(feature = "android-storage-fixture")]
    pub(crate) fn require_draft_source(&self, path: &Path) -> Result<()> {
        let source = self.draft_source().ok_or_else(read_scope)?;
        if path
            != self
                .root
                .join(OsStr::from_bytes(source::LIBRARY.to_bytes()))
                .join(source.leaf())
        {
            return Err(read_scope());
        }
        source.draft_library()?.ext_identity()?;
        source.draft_directory()?.ext_identity()?;
        Ok(())
    }

    pub(crate) fn read_original_source(
        &self,
        path: &Path,
        root: Option<&Path>,
    ) -> Result<(PathBuf, Vec<u8>, FileStamp)> {
        let OriginalProfile::Source(source) = &self.original else {
            return Err(read_scope());
        };
        let library = self
            .root
            .join(OsStr::from_bytes(source::LIBRARY.to_bytes()));
        if path.as_os_str() != library.join(source.leaf()).as_os_str()
            || root.map(Path::as_os_str) != Some(library.as_os_str())
        {
            return Err(CoreError::new(
                "outsideRoot",
                UiMessage::error_source_outside_selected_root(),
            ));
        }

        let mut file = source.open_fd()?;
        let before = source_stamp(&file, source)?;
        let bytes = crate::read_source(&mut file)?;
        let reopened = source.open_fd()?;
        if source_stamp(&file, source)? != before
            || source_stamp(&reopened, source)? != before
            || before.size != bytes.len() as u64
        {
            return Err(CoreError::new(
                "sourceIdentityChanged",
                UiMessage::error_core_original_delivery_original_open_file_unavailable(),
            ));
        }
        Ok((library, bytes, before))
    }

    pub(crate) fn check_path(&self, path: &Path) -> Result<()> {
        let relative = path.strip_prefix(&self.root).map_err(|_| {
            CoreError::new(
                "outsideRoot",
                UiMessage::error_source_outside_selected_root(),
            )
        })?;
        if !relative.as_os_str().is_empty() {
            relative
                .as_os_str()
                .as_bytes()
                .split(|byte| *byte == b'/')
                .try_for_each(|part| name_component(part).map(|_| ()))?;
        }
        self.original.verify()?;
        Ok(())
    }

    fn parent(&self, path: &Path) -> Result<File> {
        self.check_path(path)?;
        let relative = path
            .strip_prefix(&self.root)
            .expect("checked profile coordinate");
        let original = &self.original.profile().profile;
        let mut fd = original.directory.try_clone()?;
        if !relative.as_os_str().is_empty() {
            for part in relative.as_os_str().as_bytes().split(|byte| *byte == b'/') {
                fd = original
                    .owner
                    .open_owned(&fd, &name_component(part)?, Kind::Directory)?;
            }
        }
        Ok(fd)
    }
}

fn source_stamp(file: &File, source: &AndroidOriginalSource) -> Result<FileStamp> {
    let (profile_token, source_token) = source.enrollment_tokens();
    let identity = FileIdentity::AndroidPrivate {
        profile_token,
        source_token,
    };
    #[cfg(feature = "android-storage-fixture")]
    let identity = if source.can_author_draft() {
        source.draft_source_identity(file)?
    } else {
        identity
    };
    file_stamp(file, identity)
}

pub(super) fn file_stamp(file: &File, identity: FileIdentity) -> Result<FileStamp> {
    let metadata = file.metadata()?;
    let modified = u64::try_from(metadata.mtime())
        .ok()
        .and_then(|seconds| seconds.checked_mul(1_000_000_000))
        .and_then(|base| {
            let nanos = u64::try_from(metadata.mtime_nsec()).ok()?;
            (nanos < 1_000_000_000).then_some(())?;
            base.checked_add(nanos)
        })
        .ok_or_else(read_scope)?;
    Ok(FileStamp {
        identity,
        modified,
        size: metadata.len(),
    })
}

pub(crate) struct ParentGuard {
    owner: Arc<SettledRead>,
    directory: File,
    coordinates: PathBuf,
    leaf: CString,
}

impl ParentGuard {
    pub fn acquire(backend: &crate::BackendContext, path: &Path) -> Result<Self> {
        backend.android.check_path(path)?;
        let coordinates = path.parent().ok_or_else(|| {
            CoreError::new(
                "invalidPath",
                UiMessage::error_core_backend_entry_parent_required(),
            )
        })?;
        let leaf = path.file_name().ok_or_else(|| {
            CoreError::new(
                "invalidPath",
                UiMessage::error_core_backend_entry_leaf_required(),
            )
        })?;
        Ok(Self {
            directory: backend.android.parent(coordinates)?,
            owner: backend.android.clone(),
            coordinates: coordinates.to_path_buf(),
            leaf: name_component(leaf.as_bytes())?,
        })
    }

    fn original_directory(&self) -> Result<()> {
        require_same_file(&self.owner.parent(&self.coordinates)?, &self.directory)?;
        Ok(())
    }

    pub fn directory_entries(
        &self,
        limit: usize,
    ) -> Result<(Vec<(std::ffi::OsString, EntryMetadata)>, bool)> {
        #[cfg(feature = "android-storage-fixture")]
        if self.owner.save_source().is_some() {
            self.original_directory()?;
            return super::save::directory_entries(
                &self.owner,
                &self.coordinates,
                &self.directory,
                limit,
            );
        }
        let _ = limit;
        if self.coordinates != self.owner.root.join("journal") {
            return Err(read_scope());
        }
        self.original_directory()?;
        require_same_file(&self.directory, &self.owner.original.profile().journal)?;
        require_empty_directory(&self.directory)?;
        Ok((Vec::new(), true))
    }

    pub fn sized_directory_entries(&self, max: usize) -> Result<SizedDirectoryEntries> {
        let (_, complete) = self.directory_entries(max)?;
        Ok((Vec::new(), complete))
    }

    pub fn open_file(&self, write: bool, create: bool) -> Result<BoundFile> {
        #[cfg(feature = "android-storage-fixture")]
        if self.owner.save_source().is_some()
            && !(self.coordinates == self.owner.root && self.leaf.as_c_str() == INSTANCE_LOCK_LEAF)
        {
            if create {
                return Err(read_scope());
            }
            self.original_directory()?;
            let path = self
                .coordinates
                .join(OsStr::from_bytes(self.leaf.to_bytes()));
            return super::save::open(self.owner.clone(), path, write);
        }
        if write
            || create
            || self.coordinates != self.owner.root
            || self.leaf.as_c_str() != INSTANCE_LOCK_LEAF
        {
            return Err(read_scope());
        }
        self.original_directory()?;
        let file = self.owner.original.profile().instance.try_clone()?;
        BoundFile::bind(file, None, OsStr::from_bytes(self.leaf.to_bytes()))
    }

    pub(crate) fn directory_coordinates(&self) -> Result<PathBuf> {
        self.original_directory()?;
        Ok(self.coordinates.clone())
    }

    pub(crate) fn open_read_guard_file(&self) -> Result<BoundFile> {
        #[cfg(feature = "android-storage-fixture")]
        if self.owner.admits_drafts()
            && self.coordinates
                == self
                    .owner
                    .root
                    .join(OsStr::from_bytes(source::DRAFTS.to_bytes()))
        {
            self.original_directory()?;
            let path = self
                .coordinates
                .join(OsStr::from_bytes(self.leaf.to_bytes()));
            return super::draft::open(self.owner.clone(), path);
        }
        self.open_file(false, false)
    }

    pub(crate) fn open_retiring_file(&self, _: bool) -> Result<BoundFile> {
        Err(read_scope())
    }
    pub(crate) fn open_placement_file(&self) -> Result<BoundFile> {
        Err(read_scope())
    }
    pub fn create_directory(&self) -> Result<BoundFile> {
        Err(read_scope())
    }
    pub fn child_file(_: &BoundFile, _: &str) -> Result<BoundFile> {
        Err(read_scope())
    }
    pub fn child_directory(_: &BoundFile, _: &str) -> Result<BoundFile> {
        Err(read_scope())
    }
    pub fn directory_identity(&self) -> Result<FileIdentity> {
        #[cfg(feature = "android-storage-fixture")]
        if let Some((source, _)) = self.owner.save_source() {
            let path = self
                .coordinates
                .join(OsStr::from_bytes(self.leaf.to_bytes()));
            self.owner.require_draft_source(&path)?;
            self.original_directory()?;
            return Ok(source
                .draft_library()?
                .ext_identity()?
                .for_original_journal());
        }
        Err(read_scope())
    }
}

pub(crate) fn read_scope() -> CoreError {
    CoreError::new(
        "unsupportedPlatform",
        UiMessage::error_core_backend_descriptor_authority_required(),
    )
}
