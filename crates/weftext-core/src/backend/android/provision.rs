//! Private first-run activation for the Android app's bounded original reader.
use super::*;
use serde::{Deserialize, Serialize, de::DeserializeOwned};
use sha2::{Digest, Sha256};
use std::{io::Write, path::PathBuf};
use uuid::Uuid;

const PROFILE_STAGE: &CStr = c".weftext-profile-preparing";
const ENROLLMENT: &CStr = c".weftext-profile-enrollment";
const ENROLLMENT_STAGE: &CStr = c".weftext-enrollment-preparing";
const LIBRARY_STAGE: &CStr = c".library-preparing";
const ORIGINAL: &CStr = c".original-source";

/// Qualification result for the fixed app-private profile and at most one original.
pub enum AndroidAppOriginal {
    NoProfile,
    AwaitingOriginal,
    Original {
        request_id: Uuid,
        source: Box<AndroidOriginalSource>,
    },
}

#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Enrollment {
    profile: [u8; TOKEN_BYTES],
    journal: [u8; TOKEN_BYTES],
    instance: [u8; TOKEN_BYTES],
    library: [u8; TOKEN_BYTES],
    source: [u8; TOKEN_BYTES],
    drafts: [u8; TOKEN_BYTES],
    draft_history: [u8; TOKEN_BYTES],
}

impl Enrollment {
    fn fresh() -> Self {
        let token = || Uuid::new_v4().into_bytes();
        Self {
            profile: token(),
            journal: token(),
            instance: token(),
            library: token(),
            source: token(),
            drafts: token(),
            draft_history: token(),
        }
    }
}

#[derive(Serialize, Deserialize, PartialEq, Eq)]
#[serde(deny_unknown_fields)]
struct OriginalReceipt {
    request_id: Uuid,
    length: usize,
    sha256: [u8; 32],
}

impl OriginalReceipt {
    fn new(request_id: Uuid, bytes: &[u8]) -> io::Result<Self> {
        if bytes.len() > crate::MAX_SOURCE_BYTES || std::str::from_utf8(bytes).is_err() {
            return Err(invalid_input("A bounded UTF-8 Typst source is required"));
        }
        Ok(Self {
            request_id,
            length: bytes.len(),
            sha256: Sha256::digest(bytes).into(),
        })
    }

    fn leaf(&self) -> PathBuf {
        PathBuf::from(format!("{}.typ", self.request_id))
    }
}

impl AndroidPrivateStorage {
    /// Set up or reopen the same private profile. A selected original has already
    /// been granted by Android and is ingested under the original request number.
    pub fn admit_app_original(
        self,
        initialize: bool,
        input: Option<(&str, &[u8])>,
    ) -> io::Result<AndroidAppOriginal> {
        let input = input
            .map(|(id, bytes)| {
                let request =
                    Uuid::parse_str(id).map_err(|_| invalid_input("Invalid original request"))?;
                if request.hyphenated().to_string() != id {
                    return Err(invalid_input(
                        "The original request must use its canonical identifier",
                    ));
                }
                let receipt = OriginalReceipt::new(request, bytes)?;
                Ok((receipt, bytes))
            })
            .transpose()?;
        let enrollment = match self.read_control(&self.root, ENROLLMENT)? {
            Some(record) => record,
            None => {
                if self
                    .existing(&self.root, PROFILE_LEAF, Kind::Directory)?
                    .is_some()
                    || self
                        .existing(&self.root, PROFILE_STAGE, Kind::Directory)?
                        .is_some()
                    || self
                        .existing(&self.root, ENROLLMENT_STAGE, Kind::File)?
                        .is_some()
                {
                    return Err(denied("Unsettled Android profile activation"));
                }
                if !initialize {
                    return if input.is_none() {
                        Ok(AndroidAppOriginal::NoProfile)
                    } else {
                        Err(denied(
                            "Set up the private Android profile before selecting an original",
                        ))
                    };
                }
                self.initialize_profile()?
            }
        };
        // Retry an observed parent sync before using the durable enrollment.
        self.root.sync_all()?;
        let profile = self
            .open_existing_profile(AndroidStorageToken::from_bytes(enrollment.profile)?)?
            .require_empty_journal(
                AndroidStorageToken::from_bytes(enrollment.journal)?,
                AndroidStorageToken::from_bytes(enrollment.instance)?,
            )?;
        profile.app_original(enrollment, input)
    }

    fn initialize_profile(&self) -> io::Result<Enrollment> {
        let record = Enrollment::fresh();
        let directory = self.create_directory(&self.root, PROFILE_STAGE)?;
        set_token(&directory, record.profile)?;
        let instance = self.create_file(&directory, INSTANCE_LOCK_LEAF)?;
        set_token(&instance, record.instance)?;
        instance.sync_all()?;
        for (leaf, token) in [
            (JOURNAL_LEAF, Some(record.journal)),
            (c"drafts", Some(record.drafts)),
            (c"draft-history", Some(record.draft_history)),
            (c"device-state", None),
            (c"capture-drafts", None),
            (c"capture-staging", None),
        ] {
            let created = self.create_directory(&directory, leaf)?;
            if let Some(token) = token {
                set_token(&created, token)?;
            }
            if leaf == c"capture-staging" {
                self.create_directory(&created, c"local")?.sync_all()?;
            }
            created.sync_all()?;
        }
        directory.sync_all()?;
        self.write_control(&self.root, ENROLLMENT_STAGE, &record)?;
        publish(&self.root, ENROLLMENT_STAGE, ENROLLMENT)?;
        publish(&self.root, PROFILE_STAGE, PROFILE_LEAF)?;
        let current = self.open_owned(&self.root, PROFILE_LEAF, Kind::Directory)?;
        require_same_file(&current, &directory)?;
        Ok(record)
    }

    fn existing(&self, parent: &File, leaf: &CStr, kind: Kind) -> io::Result<Option<File>> {
        match self.open_owned(parent, leaf, kind) {
            Ok(file) => Ok(Some(file)),
            Err(error) if error.raw_os_error() == Some(libc::ENOENT) => Ok(None),
            Err(error) => Err(error),
        }
    }

    fn create_directory(&self, parent: &File, leaf: &CStr) -> io::Result<File> {
        // SAFETY: the qualified parent and fixed leaf outlive mkdirat.
        syscall(unsafe { libc::mkdirat(parent.as_raw_fd(), leaf.as_ptr(), 0o700) })?;
        self.open_owned(parent, leaf, Kind::Directory)
    }

    fn create_file(&self, parent: &File, leaf: &CStr) -> io::Result<File> {
        // SAFETY: the held parent and terminated leaf are valid for openat.
        let fd = syscall(unsafe {
            libc::openat(
                parent.as_raw_fd(),
                leaf.as_ptr(),
                libc::O_WRONLY | libc::O_CREAT | libc::O_EXCL | libc::O_NOFOLLOW | libc::O_CLOEXEC,
                0o600,
            )
        })?;
        // SAFETY: successful openat gives this caller one owned descriptor.
        let file = unsafe { File::from_raw_fd(fd) };
        qualify_metadata(&file, self.uid, Kind::File)?;
        require_mount(&file, self.mount)?;
        Ok(file)
    }

    fn read_control<T: DeserializeOwned>(
        &self,
        parent: &File,
        leaf: &CStr,
    ) -> io::Result<Option<T>> {
        let Some(file) = self.existing(parent, leaf, Kind::File)? else {
            return Ok(None);
        };
        let mut bytes = Vec::new();
        file.take(4097).read_to_end(&mut bytes)?;
        if bytes.len() > 4096 {
            return Err(invalid_input("Android original evidence exceeds its bound"));
        }
        serde_json::from_slice(&bytes)
            .map(Some)
            .map_err(io::Error::other)
    }

    fn write_control(&self, parent: &File, leaf: &CStr, record: &impl Serialize) -> io::Result<()> {
        let mut file = self.create_file(parent, leaf)?;
        serde_json::to_writer(&mut file, record).map_err(io::Error::other)?;
        file.sync_all()
    }
}

impl AndroidEmptyJournalProfile {
    fn app_original(
        self,
        enrollment: Enrollment,
        input: Option<(OriginalReceipt, &[u8])>,
    ) -> io::Result<AndroidAppOriginal> {
        self.verify()?;
        // SAFETY: the retained original lock remains live for activation and Core.
        syscall(unsafe { libc::flock(self.instance.as_raw_fd(), libc::LOCK_EX | libc::LOCK_NB) })?;
        let owner = &self.profile.owner;
        let parent = &self.profile.directory;
        let original_library = source::LIBRARY;
        for (name, token) in [
            (c"drafts", enrollment.drafts),
            (c"draft-history", enrollment.draft_history),
        ] {
            let directory = owner.open_owned(parent, name, Kind::Directory)?;
            require_original_token(&directory, AndroidStorageToken::from_bytes(token)?)?;
            require_empty_directory(&directory)?;
        }
        if owner
            .existing(parent, LIBRARY_STAGE, Kind::Directory)?
            .is_some()
        {
            return Err(denied("Unsettled Android original publication"));
        }
        let library = match owner.existing(parent, original_library, Kind::Directory)? {
            Some(directory) => directory,
            None => {
                let Some((receipt, bytes)) = input.as_ref() else {
                    return Ok(AndroidAppOriginal::AwaitingOriginal);
                };
                let directory = owner.create_directory(parent, LIBRARY_STAGE)?;
                set_token(&directory, enrollment.library)?;
                let leaf = name_component(receipt.leaf().as_os_str().as_bytes())?;
                let mut file = owner.create_file(&directory, &leaf)?;
                file.write_all(bytes)?;
                set_token(&file, enrollment.source)?;
                file.sync_all()?;
                owner.write_control(&directory, ORIGINAL, receipt)?;
                directory.sync_all()?;
                publish(parent, LIBRARY_STAGE, original_library)?;
                let installed = owner.open_owned(parent, original_library, Kind::Directory)?;
                require_same_file(&installed, &directory)?;
                installed
            }
        };
        let library_token = AndroidStorageToken::from_bytes(enrollment.library)?;
        require_original_token(&library, library_token)?;
        let receipt: OriginalReceipt = owner
            .read_control(&library, ORIGINAL)?
            .ok_or_else(|| denied("Android original publication evidence is missing"))?;
        if let Some((original, _)) = input
            && original != receipt
        {
            return Err(io::Error::new(
                io::ErrorKind::AlreadyExists,
                "The Android profile holds a different original request",
            ));
        }
        parent.sync_all()?;
        let source = self.bind_original_source(AndroidOriginalSourceSelection {
            leaf: receipt.leaf().into_os_string(),
            library_token,
            source_token: AndroidStorageToken::from_bytes(enrollment.source)?,
            drafts_token: AndroidStorageToken::from_bytes(enrollment.drafts)?,
            draft_history_token: AndroidStorageToken::from_bytes(enrollment.draft_history)?,
        })?;
        let mut observed = Vec::new();
        source
            .open()?
            .take(crate::MAX_SOURCE_BYTES as u64 + 1)
            .read_to_end(&mut observed)?;
        if OriginalReceipt::new(receipt.request_id, &observed)? != receipt {
            return Err(denied(
                "Android original bytes differ from the published receipt",
            ));
        }
        Ok(AndroidAppOriginal::Original {
            request_id: receipt.request_id,
            source: Box::new(source),
        })
    }
}

fn publish(parent: &File, staged: &CStr, target: &CStr) -> io::Result<()> {
    let fd = parent.as_raw_fd();
    // SAFETY: the held parent and both fixed leaf names remain valid throughout renameat2.
    syscall(unsafe {
        libc::renameat2(
            fd,
            staged.as_ptr(),
            fd,
            target.as_ptr(),
            libc::RENAME_NOREPLACE as libc::c_uint,
        )
    })?;
    parent.sync_all()
}

fn set_token(file: &File, token: [u8; TOKEN_BYTES]) -> io::Result<()> {
    // SAFETY: the file and token outlive the bounded create-only descriptor operation.
    syscall(unsafe {
        libc::fsetxattr(
            file.as_raw_fd(),
            OBJECT_TOKEN_ATTRIBUTE.as_ptr(),
            token.as_ptr().cast(),
            token.len(),
            libc::XATTR_CREATE,
        )
    })?;
    Ok(())
}

fn syscall(result: libc::c_int) -> io::Result<libc::c_int> {
    if result < 0 {
        Err(io::Error::last_os_error())
    } else {
        Ok(result)
    }
}
