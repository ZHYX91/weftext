//! Capability-based access to leased Apple profiles. Production admission
//! requires an empty journal.
use super::{BoundFile, EntryMetadata, FileIdentity, SizedDirectoryEntries};
use crate::{CoreError, PRIVATE_PROFILE_DIRECTORIES, Result};
use std::collections::BTreeMap;
use std::ffi::{OsStr, OsString};
use std::os::unix::ffi::OsStrExt;
use std::path::{Path, PathBuf};
use std::sync::Arc;
#[cfg(any(
    all(test, target_os = "macos"),
    all(
        any(target_os = "macos", all(target_os = "ios", target_abi = "sim")),
        feature = "apple-private-author-probe"
    )
))]
use weftext_enrollment::{
    DarwinApfsDescriptorKind, DarwinApfsPersistentIdentity, DarwinApfsPrivatePublicationError,
    DarwinApfsPrivateWriter, DarwinApfsWriteQualification,
};
use weftext_enrollment::{DarwinApfsProfileDirectory, DarwinApfsReadLease};
use weftext_messages::UiMessage;

pub(crate) struct SettledRead {
    root: PathBuf,
    lease: ProfileLease,
    directories: BTreeMap<PathBuf, DarwinApfsProfileDirectory>,
    #[cfg(any(
        all(test, target_os = "macos"),
        all(
            any(target_os = "macos", all(target_os = "ios", target_abi = "sim")),
            feature = "apple-private-author-probe"
        )
    ))]
    fixture: Option<JournalFixture>,
}

enum ProfileLease {
    Read(DarwinApfsReadLease),
    #[cfg(any(
        all(test, target_os = "macos"),
        all(
            any(target_os = "macos", all(target_os = "ios", target_abi = "sim")),
            feature = "apple-private-author-probe"
        )
    ))]
    Author {
        writer: DarwinApfsPrivateWriter,
        operation_id: String,
    },
}

impl ProfileLease {
    fn reader(&self) -> &DarwinApfsReadLease {
        match self {
            Self::Read(lease) => lease,
            #[cfg(any(
                all(test, target_os = "macos"),
                all(
                    any(target_os = "macos", all(target_os = "ios", target_abi = "sim")),
                    feature = "apple-private-author-probe"
                )
            ))]
            Self::Author { writer, .. } => writer.read_lease(),
        }
    }
}

#[cfg(any(
    all(test, target_os = "macos"),
    all(
        any(target_os = "macos", all(target_os = "ios", target_abi = "sim")),
        feature = "apple-private-author-probe"
    )
))]
struct JournalFixture {
    bucket: PathBuf,
    source: OsString,
    identities: (DarwinApfsPersistentIdentity, DarwinApfsPersistentIdentity),
}

impl SettledRead {
    pub(crate) fn admit(lease: DarwinApfsReadLease) -> Result<Self> {
        let owner = Self::retain_profile(ProfileLease::Read(lease))?;
        owner.check_path(owner.root())?;
        Ok(owner)
    }

    fn retain_profile(lease: ProfileLease) -> Result<Self> {
        let root = crate::absolute_path(&lease.reader().profile_coordinates()?)?;
        let directories = PRIVATE_PROFILE_DIRECTORIES
            .into_iter()
            .map(|name| {
                let components = name.split('/').map(OsStr::new).collect::<Vec<_>>();
                Ok((
                    root.join(name),
                    lease.reader().open_private_directory(&components)?,
                ))
            })
            .collect::<Result<_>>()?;
        Ok(Self {
            root,
            lease,
            directories,
            #[cfg(any(
                all(test, target_os = "macos"),
                all(
                    any(target_os = "macos", all(target_os = "ios", target_abi = "sim")),
                    feature = "apple-private-author-probe"
                )
            ))]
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
        Self::retain_fixture(ProfileLease::Read(lease), bucket, source, identities)
    }

    #[cfg(any(
        all(test, target_os = "macos"),
        all(
            any(target_os = "macos", all(target_os = "ios", target_abi = "sim")),
            feature = "apple-private-author-probe"
        )
    ))]
    pub(crate) fn admit_author_fixture(
        lease: DarwinApfsReadLease,
        operation_id: &str,
        source: &OsStr,
        identities: (DarwinApfsPersistentIdentity, DarwinApfsPersistentIdentity),
    ) -> Result<Self> {
        crate::valid_operation_id(operation_id)?;
        Self::retain_fixture(
            ProfileLease::Author {
                writer: lease.into_private_writer()?,
                operation_id: operation_id.into(),
            },
            &crate::journal::journal_bucket(operation_id),
            source,
            identities,
        )
    }

    #[cfg(any(
        all(test, target_os = "macos"),
        all(
            any(target_os = "macos", all(target_os = "ios", target_abi = "sim")),
            feature = "apple-private-author-probe"
        )
    ))]
    fn retain_fixture(
        lease: ProfileLease,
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
            .reader()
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

    #[cfg(any(
        all(test, target_os = "macos"),
        all(
            any(target_os = "macos", all(target_os = "ios", target_abi = "sim")),
            feature = "apple-private-author-probe"
        )
    ))]
    pub(crate) fn is_author_fixture(&self) -> bool {
        matches!(self.lease, ProfileLease::Author { .. })
    }

    #[cfg(any(
        all(test, target_os = "macos"),
        all(
            any(target_os = "macos", all(target_os = "ios", target_abi = "sim")),
            feature = "apple-private-author-probe"
        )
    ))]
    pub(crate) fn verify_fixture_save(&self, id: &str, ordered_original: bool) -> Result<()> {
        if ordered_original
            && matches!(&self.lease, ProfileLease::Author { operation_id, .. } if operation_id == id)
        {
            Ok(())
        } else {
            Err(read_scope())
        }
    }

    #[cfg(any(
        all(test, target_os = "macos"),
        all(
            any(target_os = "macos", all(target_os = "ios", target_abi = "sim")),
            feature = "apple-private-author-probe"
        )
    ))]
    pub(crate) fn verify_fixture_device_source(&self, path: &Path) -> Result<()> {
        let fixture = self.fixture.as_ref().ok_or_else(read_scope)?;
        if !self.is_author_fixture() || path != self.root.join(&fixture.source) {
            return Err(read_scope());
        }
        self.check_path(path)?;
        for name in [
            ".weftext-workspace.json",
            ".weftext-format",
            ".weftext-mvp-commit.json",
        ] {
            self.require_absent_private_marker(OsStr::new(name))?;
        }
        Ok(())
    }

    #[cfg(any(
        all(test, target_os = "macos"),
        all(
            any(target_os = "macos", all(target_os = "ios", target_abi = "sim")),
            feature = "apple-private-author-probe"
        )
    ))]
    fn require_absent_private_marker(&self, name: &OsStr) -> Result<()> {
        match self.lease.reader().read_leaf(name, 0) {
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(()),
            _ => Err(read_scope()),
        }
    }

    #[cfg(any(
        all(test, target_os = "macos"),
        all(
            any(target_os = "macos", all(target_os = "ios", target_abi = "sim")),
            feature = "apple-private-author-probe"
        )
    ))]
    pub(crate) fn read_fixture_draft(&self, path: &Path, maximum: usize) -> Result<Vec<u8>> {
        let (directory, name) = self.fixture_draft_location(path)?;
        let (_, bytes) = self
            .lease
            .reader()
            .read_private_record(directory, name, maximum)?;
        Ok(bytes)
    }

    #[cfg(any(
        all(test, target_os = "macos"),
        all(
            any(target_os = "macos", all(target_os = "ios", target_abi = "sim")),
            feature = "apple-private-author-probe"
        )
    ))]
    fn fixture_draft_location<'a>(
        &self,
        path: &'a Path,
    ) -> Result<(&DarwinApfsProfileDirectory, &'a OsStr)> {
        let drafts = self.root.join("drafts");
        let name = path.file_name().ok_or_else(read_scope)?;
        if !self.is_author_fixture()
            || path.parent() != Some(drafts.as_path())
            || !name
                .as_encoded_bytes()
                .strip_prefix(b"object-")
                .and_then(|name| name.strip_suffix(b".json"))
                .is_some_and(|digest| {
                    digest.len() == 64 && digest.iter().all(u8::is_ascii_hexdigit)
                })
        {
            return Err(read_scope());
        }
        self.check_path(path)?;
        Ok((self.directories.get(&drafts).ok_or_else(read_scope)?, name))
    }

    #[cfg(any(
        all(test, target_os = "macos"),
        all(
            any(target_os = "macos", all(target_os = "ios", target_abi = "sim")),
            feature = "apple-private-author-probe"
        )
    ))]
    pub(crate) fn store_fixture_draft(
        &self,
        path: &Path,
        previous: Option<&[u8]>,
        bytes: &[u8],
    ) -> Result<()> {
        let (directory, name) = self.fixture_draft_location(path)?;
        let ProfileLease::Author { writer, .. } = &self.lease else {
            return Err(read_scope());
        };
        let temporary = path.with_extension(format!("{}.tmp", crate::fresh()));
        let temporary = temporary.file_name().ok_or_else(read_scope)?;
        match previous {
            Some(previous) => {
                let (identity, current) = writer.read_lease().read_private_record(
                    directory, name, previous.len(),
                )?;
                if current != previous {
                    return Err(CoreError::new("draftChanged",
                        UiMessage::error_core_draft_recovery_review_the_complete_current_recovery_record_again()));
                }
                writer.replace_private_record(directory, temporary, name, (identity, previous), bytes)
            }
            None => writer.write_private_create(directory, temporary, name, bytes),
        }.map_err(fixture_publication_error)?;
        Ok(())
    }

    #[cfg(any(
        all(test, target_os = "macos"),
        all(
            any(target_os = "macos", all(target_os = "ios", target_abi = "sim")),
            feature = "apple-private-author-probe"
        )
    ))]
    pub(crate) fn has_fixture_bucket(&self, path: &Path) -> bool {
        self.is_author_fixture()
            && self
                .fixture
                .as_ref()
                .is_some_and(|fixture| fixture.bucket == path)
    }

    #[cfg(any(
        all(test, target_os = "macos"),
        all(
            any(target_os = "macos", all(target_os = "ios", target_abi = "sim")),
            feature = "apple-private-author-probe"
        )
    ))]
    pub(crate) fn publish_fixture_journal(
        &self,
        path: &Path,
        temporary: &Path,
        bytes: &[u8],
    ) -> Result<()> {
        use crate::file_save_scope::QualifiedInputScope;
        let ProfileLease::Author {
            writer,
            operation_id,
        } = &self.lease
        else {
            return Err(read_scope());
        };
        let fixture = self.fixture.as_ref().ok_or_else(read_scope)?;
        if path.parent() != Some(fixture.bucket.as_path())
            || temporary.parent() != Some(fixture.bucket.as_path())
        {
            return Err(read_scope());
        }
        self.check_path(path)?;
        let name = path
            .file_name()
            .and_then(OsStr::to_str)
            .ok_or_else(read_scope)?;
        match crate::journal::journal_record_suffix(operation_id, name) {
            Some("plan") => {
                let plan: crate::journal::Plan = serde_json::from_slice(bytes)?;
                if plan.kind != "save"
                    || plan.operation_id != *operation_id
                    || plan.transaction.is_some()
                    || plan.history_restore.is_some()
                    || plan.sync_setup.is_some()
                    || plan.sync_application.is_some()
                    || plan.sync_publication.is_some()
                    || Path::new(&plan.path) != self.root.join(&fixture.source)
                    || plan.identity != Some(FileIdentity::DarwinApfs(fixture.identities.1))
                    || plan.file_save.as_ref().is_none_or(|data| {
                        data.scope != QualifiedInputScope::DeviceUnassigned
                            || data.parent_identity
                                != FileIdentity::DarwinApfs(fixture.identities.0)
                            || data.input_revision == 0
                    })
                {
                    return Err(read_scope());
                }
            }
            Some("observations" | "commit") => {}
            _ => return Err(read_scope()),
        }
        let directory = self
            .directories
            .get(&fixture.bucket)
            .ok_or_else(read_scope)?;
        writer
            .write_private_create(
                directory,
                temporary.file_name().ok_or_else(read_scope)?,
                OsStr::new(name),
                bytes,
            )
            .map_err(fixture_publication_error)?;
        Ok(())
    }

    #[cfg(any(
        all(test, target_os = "macos"),
        all(
            any(target_os = "macos", all(target_os = "ios", target_abi = "sim")),
            feature = "apple-private-author-probe"
        )
    ))]
    pub(crate) fn read_fixture_record(
        &self,
        path: &Path,
        maximum_bytes: usize,
    ) -> Result<Option<Vec<u8>>> {
        let Some(fixture) = &self.fixture else {
            return Ok(None);
        };
        if self.is_author_fixture()
            && path.parent() == Some(self.root())
            && path.file_name() == Some(OsStr::new(".weftext-workspace.json"))
        {
            self.check_path(path)?;
            self.require_absent_private_marker(OsStr::new(".weftext-workspace.json"))?;
            return Err(std::io::Error::from(std::io::ErrorKind::NotFound).into());
        }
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
            .reader()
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
        if self.lease.reader().profile_coordinates()?.as_os_str() != self.root.as_os_str() {
            return Err(read_scope());
        }
        for (coordinate, directory) in &self.directories {
            self.lease.reader().verify_private_directory(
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
        #[cfg(any(
            all(test, target_os = "macos"),
            all(
                any(target_os = "macos", all(target_os = "ios", target_abi = "sim")),
                feature = "apple-private-author-probe"
            )
        ))]
        if self.fixture.is_some() {
            return false;
        }
        true
    }
}

#[cfg(any(
    all(test, target_os = "macos"),
    all(
        any(target_os = "macos", all(target_os = "ios", target_abi = "sim")),
        feature = "apple-private-author-probe"
    )
))]
fn fixture_publication_error(error: DarwinApfsPrivatePublicationError) -> CoreError {
    match error {
        DarwinApfsPrivatePublicationError::NotPublished(cause) => cause.into(),
        DarwinApfsPrivatePublicationError::OutcomeUnknown { cause, .. } => CoreError::new(
            "recoveryPending",
            UiMessage::error_core_backend_private_record_changed(),
        )
        .caused_by(cause.into()),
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
        #[cfg(any(
            all(test, target_os = "macos"),
            all(
                any(target_os = "macos", all(target_os = "ios", target_abi = "sim")),
                feature = "apple-private-author-probe"
            )
        ))]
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
                .reader()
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
        BoundFile::bind(
            self.owner.lease.reader().clone_instance_lock()?,
            None,
            &self.leaf,
        )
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
        #[cfg(any(
            all(test, target_os = "macos"),
            all(
                any(target_os = "macos", all(target_os = "ios", target_abi = "sim")),
                feature = "apple-private-author-probe"
            )
        ))]
        if self.fixture_source().is_some() {
            self.owner.check_path(&self.coordinates)?;
            return Ok(FileIdentity::DarwinApfs(
                self.owner.lease.reader().private_profile_identity()?,
            ));
        }
        Err(read_scope())
    }

    #[cfg(any(
        all(test, target_os = "macos"),
        all(
            any(target_os = "macos", all(target_os = "ios", target_abi = "sim")),
            feature = "apple-private-author-probe"
        )
    ))]
    fn fixture_source(&self) -> Option<&JournalFixture> {
        self.owner
            .fixture
            .as_ref()
            .filter(|fixture| self.coordinates == self.owner.root() && self.leaf == fixture.source)
    }

    #[cfg(any(
        all(test, target_os = "macos"),
        all(
            any(target_os = "macos", all(target_os = "ios", target_abi = "sim")),
            feature = "apple-private-author-probe"
        )
    ))]
    pub(crate) fn read_fixture_source(&self) -> Result<Option<(Vec<u8>, super::FileStamp)>> {
        let Some(fixture) = self.fixture_source() else {
            return Ok(None);
        };
        self.owner.check_path(&self.coordinates)?;
        let (bytes, modified) = self.owner.lease.reader().observe_private_source(
            &fixture.source,
            fixture.identities,
            crate::MAX_SOURCE_BYTES,
        )?;
        let stamp = super::FileStamp {
            identity: FileIdentity::DarwinApfs(fixture.identities.1),
            size: bytes.len() as u64,
            modified,
        };
        Ok(Some((bytes, stamp)))
    }

    #[cfg(any(
        all(test, target_os = "macos"),
        all(
            any(target_os = "macos", all(target_os = "ios", target_abi = "sim")),
            feature = "apple-private-author-probe"
        )
    ))]
    pub(crate) fn open_fixture_source_writer(
        &self,
    ) -> Result<
        Option<(
            DarwinApfsWriteQualification<'_>,
            (DarwinApfsPersistentIdentity, DarwinApfsPersistentIdentity),
        )>,
    > {
        if !self.owner.is_author_fixture() {
            return Ok(None);
        }
        let fixture = self.fixture_source().ok_or_else(read_scope)?;
        self.owner
            .verify_fixture_device_source(&self.coordinates.join(&self.leaf))?;
        let file = self
            .owner
            .lease
            .reader()
            .qualify_existing_file_for_write(&fixture.source)?;
        if file.recheck()? != fixture.identities {
            return Err(CoreError::new(
                "sourceIdentityChanged",
                UiMessage::error_source_changed_outside_session(),
            ));
        }
        Ok(Some((file, fixture.identities)))
    }
}

pub(crate) fn read_scope() -> CoreError {
    CoreError::new(
        "unsupportedPlatform",
        UiMessage::error_core_backend_descriptor_authority_required(),
    )
}
