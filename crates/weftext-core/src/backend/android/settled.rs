//! Descriptor-relative access for the initial Android settled Core reader.
use super::*;
use crate::{
    CoreError, Result,
    backend::{BoundFile, EntryMetadata, FileIdentity, SizedDirectoryEntries},
};
use std::{path::PathBuf, sync::Arc};
use weftext_messages::UiMessage;

pub(crate) struct SettledRead {
    root: PathBuf,
    original: AndroidEmptyJournalProfile,
}

impl SettledRead {
    pub(crate) fn admit(no_backup: PathBuf, original: AndroidEmptyJournalProfile) -> Result<Self> {
        if !no_backup.is_absolute()
            || no_backup.as_os_str().as_bytes()[1..]
                .split(|byte| *byte == b'/')
                .any(|part| name_component(part).is_err())
        {
            return Err(CoreError::new(
                "invalidPath",
                UiMessage::error_absolute_path_required(),
            ));
        }
        original.verify()?;
        let root = no_backup.join(OsStr::from_bytes(PROFILE_LEAF.to_bytes()));
        Ok(Self { root, original })
    }

    pub(crate) fn root(&self) -> &Path {
        &self.root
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
        let original = &self.original.profile;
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
        _: usize,
    ) -> Result<(Vec<(std::ffi::OsString, EntryMetadata)>, bool)> {
        if self.coordinates != self.owner.root.join("journal") {
            return Err(read_scope());
        }
        self.original_directory()?;
        require_same_file(&self.directory, &self.owner.original.journal)?;
        require_empty_directory(&self.directory)?;
        Ok((Vec::new(), true))
    }

    pub fn sized_directory_entries(&self, max: usize) -> Result<SizedDirectoryEntries> {
        let (_, complete) = self.directory_entries(max)?;
        Ok((Vec::new(), complete))
    }

    pub fn open_file(&self, write: bool, create: bool) -> Result<BoundFile> {
        if write
            || create
            || self.coordinates != self.owner.root
            || self.leaf.as_c_str() != INSTANCE_LOCK_LEAF
        {
            return Err(read_scope());
        }
        self.original_directory()?;
        let file = self.owner.original.instance.try_clone()?;
        BoundFile::bind(file, None, OsStr::from_bytes(self.leaf.to_bytes()))
    }

    pub(crate) fn directory_coordinates(&self) -> Result<PathBuf> {
        self.original_directory()?;
        Ok(self.coordinates.clone())
    }

    pub(crate) fn open_read_guard_file(&self) -> Result<BoundFile> {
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
        Err(read_scope())
    }
}

pub(crate) fn read_scope() -> CoreError {
    CoreError::new(
        "unsupportedPlatform",
        UiMessage::error_core_backend_descriptor_authority_required(),
    )
}
