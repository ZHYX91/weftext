//! Capabilities-only access to an original leased, empty-journal Apple profile.
use super::{BoundFile, EntryMetadata, FileIdentity, SizedDirectoryEntries};
use crate::{CoreError, PRIVATE_PROFILE_DIRECTORIES, Result};
use std::collections::BTreeMap;
use std::ffi::{OsStr, OsString};
use std::os::unix::ffi::OsStrExt;
use std::path::{Path, PathBuf};
use std::sync::Arc;
#[cfg(all(test, target_os = "macos"))]
use weftext_enrollment::{DarwinApfsDescriptorKind, DarwinApfsPersistentIdentity};
use weftext_enrollment::{DarwinApfsProfileDirectory, DarwinApfsReadLease};
use weftext_messages::UiMessage;

pub(crate) struct SettledRead {
    root: PathBuf,
    lease: DarwinApfsReadLease,
    directories: BTreeMap<PathBuf, DarwinApfsProfileDirectory>,
    #[cfg(all(test, target_os = "macos"))]
    fixture: Option<JournalFixture>,
}

#[cfg(all(test, target_os = "macos"))]
struct JournalFixture {
    bucket: PathBuf,
    source: OsString,
    identities: (DarwinApfsPersistentIdentity, DarwinApfsPersistentIdentity),
}

impl SettledRead {
    pub(crate) fn admit(lease: DarwinApfsReadLease) -> Result<Self> {
        let owner = Self::retain_profile(lease)?;
        owner.check_path(owner.root())?;
        Ok(owner)
    }

    fn retain_profile(lease: DarwinApfsReadLease) -> Result<Self> {
        let root = crate::absolute_path(&lease.profile_coordinates()?)?;
        let directories = PRIVATE_PROFILE_DIRECTORIES
            .into_iter()
            .map(|name| {
                let components = name.split('/').map(OsStr::new).collect::<Vec<_>>();
                Ok((root.join(name), lease.open_private_directory(&components)?))
            })
            .collect::<Result<_>>()?;
        Ok(Self {
            root,
            lease,
            directories,
            #[cfg(all(test, target_os = "macos"))]
            fixture: None,
        })
    }

    #[cfg(all(test, target_os = "macos"))]
    pub(crate) fn admit_fixture(
        lease: DarwinApfsReadLease,
        bucket: &str,
        source: &OsStr,
        identities: (DarwinApfsPersistentIdentity, DarwinApfsPersistentIdentity),
    ) -> Result<Self> {
        if !crate::journal::valid_journal_bucket(bucket)
            || Path::new(source).file_name() != Some(source)
        {
            return Err(read_scope());
        }
        crate::check_typ(Path::new(source))?;
        let mut owner = Self::retain_profile(lease)?;
        let coordinates = owner.root.join("journal").join(bucket);
        let directory = owner
            .lease
            .open_private_directory(&[OsStr::new("journal"), OsStr::new(bucket)])?;
        owner.directories.insert(coordinates.clone(), directory);
        owner.fixture = Some(JournalFixture {
            bucket: coordinates,
            source: source.to_owned(),
            identities,
        });
        owner.check_path(owner.root())?;
        Ok(owner)
    }

    #[cfg(all(test, target_os = "macos"))]
    pub(crate) fn read_fixture_record(
        &self,
        path: &Path,
        maximum_bytes: usize,
    ) -> Result<Option<Vec<u8>>> {
        let Some(fixture) = &self.fixture else {
            return Ok(None);
        };
        if path.parent() != Some(fixture.bucket.as_path()) {
            return Ok(None);
        }
        self.check_path(path)?;
        let name = path.file_name().ok_or_else(read_scope)?;
        let directory = self
            .directories
            .get(&fixture.bucket)
            .ok_or_else(read_scope)?;
        let (_, bytes) = self
            .lease
            .read_private_record(directory, name, maximum_bytes)
            .map_err(|error| {
                if error.kind() == std::io::ErrorKind::FileTooLarge {
                    CoreError::new(
                        "budget",
                        UiMessage::error_core_backend_private_namespace_budget(),
                    )
                } else {
                    error.into()
                }
            })?;
        Ok(Some(bytes))
    }

    pub(crate) fn root(&self) -> &Path {
        &self.root
    }

    pub(crate) fn check_path(&self, path: &Path) -> Result<()> {
        let bytes = path.as_os_str().as_bytes();
        let root = self.root.as_os_str().as_bytes();
        if bytes != root {
            let relative = bytes
                .strip_prefix(root)
                .and_then(|tail| tail.strip_prefix(b"/"))
                .ok_or_else(|| {
                    CoreError::new(
                        "outsideRoot",
                        UiMessage::error_source_outside_selected_root(),
                    )
                })?;
            if relative
                .split(|byte| *byte == b'/')
                .any(|part| matches!(part, b"" | b"." | b"..") || part.contains(&0))
            {
                return Err(read_scope());
            }
        }
        if self.lease.profile_coordinates()?.as_os_str() != self.root.as_os_str() {
            return Err(read_scope());
        }
        for (coordinate, directory) in &self.directories {
            self.lease.verify_private_directory(
                directory,
                self.is_journal(coordinate) && self.requires_empty_journal(),
            )
                .map_err(|error| {
                    if error.kind() == std::io::ErrorKind::DirectoryNotEmpty {
                        return CoreError::new(
                            "unsupportedFileSaveEvidence",
                            UiMessage::error_core_file_save_scope_retained_file_save_scope_unsupported(),
                        );
                    }
                    error.into()
                })?;
        }
        Ok(())
    }

    fn is_journal(&self, coordinates: &Path) -> bool {
        coordinates.parent() == Some(self.root())
            && coordinates.file_name() == Some(OsStr::new("journal"))
    }

    fn requires_empty_journal(&self) -> bool {
        #[cfg(all(test, target_os = "macos"))]
        if self.fixture.is_some() {
            return false;
        }
        true
    }
}

pub(crate) struct ParentGuard {
    owner: Arc<SettledRead>,
    coordinates: PathBuf,
    leaf: OsString,
}

impl ParentGuard {
    pub fn acquire(backend: &crate::BackendContext, path: &Path) -> Result<Self> {
        let owner = &backend.apple;
        let coordinates = path.parent().ok_or_else(read_scope)?;
        let leaf = path.file_name().ok_or_else(read_scope)?;
        if coordinates != owner.root() && !owner.directories.contains_key(coordinates) {
            return Err(read_scope());
        }
        owner.check_path(path)?;
        Ok(Self {
            owner: Arc::clone(owner),
            coordinates: coordinates.to_path_buf(),
            leaf: leaf.to_owned(),
        })
    }

    pub fn directory_entries(
        &self,
        _limit: usize,
    ) -> Result<(Vec<(OsString, EntryMetadata)>, bool)> {
        #[cfg(all(test, target_os = "macos"))]
        if let Some(fixture) = &self.owner.fixture
            && (self.owner.is_journal(&self.coordinates) || self.coordinates == fixture.bucket)
        {
            use super::{EntryKind, NativeMetadata};
            self.owner.check_path(&self.coordinates)?;
            let directory = self
                .owner
                .directories
                .get(&self.coordinates)
                .ok_or_else(read_scope)?;
            let entries = self
                .owner
                .lease
                .private_directory_entries(directory, _limit)?;
            return Ok((
                entries
                    .into_iter()
                    .map(|(name, kind)| {
                        let kind = match kind {
                            DarwinApfsDescriptorKind::Directory => EntryKind::Directory,
                            DarwinApfsDescriptorKind::RegularFile => EntryKind::File,
                        };
                        (
                            name,
                            EntryMetadata {
                                kind,
                                qualified: true,
                                native: NativeMetadata::DarwinApfs,
                            },
                        )
                    })
                    .collect(),
                true,
            ));
        }
        if !self.owner.is_journal(&self.coordinates) {
            return Err(read_scope());
        }
        self.owner.check_path(&self.coordinates)?;
        Ok((Vec::new(), true))
    }

    pub fn sized_directory_entries(&self, max: usize) -> Result<SizedDirectoryEntries> {
        let (_, complete) = self.directory_entries(max)?;
        Ok((Vec::new(), complete))
    }

    pub fn open_file(&self, write: bool, create: bool) -> Result<BoundFile> {
        if write || create || self.coordinates != self.owner.root() || self.leaf != "instance.lock"
        {
            return Err(read_scope());
        }
        self.owner.check_path(&self.coordinates)?;
        BoundFile::bind(self.owner.lease.clone_instance_lock()?, None, &self.leaf)
    }

    pub(crate) fn directory_coordinates(&self) -> Result<PathBuf> {
        self.owner.check_path(&self.coordinates)?;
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
        #[cfg(all(test, target_os = "macos"))]
        if self.fixture_source().is_some() {
            self.owner.check_path(&self.coordinates)?;
            return Ok(FileIdentity::DarwinApfs(
                self.owner.lease.private_profile_identity()?,
            ));
        }
        Err(read_scope())
    }

    #[cfg(all(test, target_os = "macos"))]
    fn fixture_source(&self) -> Option<&JournalFixture> {
        self.owner
            .fixture
            .as_ref()
            .filter(|fixture| self.coordinates == self.owner.root() && self.leaf == fixture.source)
    }

    #[cfg(all(test, target_os = "macos"))]
    pub(crate) fn read_fixture_source(&self) -> Result<Option<(Vec<u8>, FileIdentity)>> {
        let Some(fixture) = self.fixture_source() else {
            return Ok(None);
        };
        self.owner.check_path(&self.coordinates)?;
        let bytes = self.owner.lease.read_private_source(
            &fixture.source,
            fixture.identities,
            crate::MAX_SOURCE_BYTES,
        )?;
        Ok(Some((
            bytes,
            FileIdentity::DarwinApfs(fixture.identities.1),
        )))
    }
}

pub(crate) fn read_scope() -> CoreError {
    CoreError::new(
        "unsupportedPlatform",
        UiMessage::error_core_backend_descriptor_authority_required(),
    )
}
