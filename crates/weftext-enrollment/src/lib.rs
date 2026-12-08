//! Small shared administrator enrollment authority. It does not depend on Core,
//! the rendering engine, a worker launcher, or an application error catalog.
use serde::{Deserialize, Serialize};

/// Native, platform-tagged physical identity. Linux uses the filesystem's
/// qualified opaque handle, never device/inode/ctime coordinates.
#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq, PartialOrd, Ord, Hash)]
#[serde(tag = "platform", rename_all = "camelCase", deny_unknown_fields)]
pub enum PhysicalIdentity {
    Windows {
        volume: u32,
        index: u64,
        created: u64,
    },
    Linux {
        filesystem: [i32; 2],
        handle_type: i32,
        handle: Vec<u8>,
    },
    DarwinApfs(DarwinApfsPersistentIdentity),
    /// Ext-family witness requalified under the original Android private scope.
    /// The recorded device and inode are meaningful only with the other fields.
    AndroidExt {
        uid: u32,
        device: u64,
        inode: u64,
        generation: u32,
        directory: bool,
        token: [u8; 16],
    },
    /// Transient identity inside an app-private Android read lease only.
    #[serde(skip)]
    AndroidPrivate {
        profile_token: [u8; 16],
        source_token: [u8; 16],
    },
}

/// APFS volume UUID and a persistent, non-recycled object ID. A decoded
/// identity must be compared with a qualified descriptor before use.
#[derive(Clone, Copy, Debug, Deserialize, Eq, Hash, Ord, PartialEq, PartialOrd, Serialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct DarwinApfsPersistentIdentity {
    volume_uuid: [u8; 16],
    object_id: u64,
}
impl DarwinApfsPersistentIdentity {
    pub fn volume_uuid(&self) -> [u8; 16] {
        self.volume_uuid
    }

    pub fn object_id(&self) -> u64 {
        self.object_id
    }
}
impl PhysicalIdentity {
    #[cfg(windows)]
    pub fn windows_volume(&self) -> u32 {
        match self {
            Self::Windows { volume, .. } => *volume,
            _ => unreachable!("Windows handle identity"),
        }
    }
}

/// Closed machine reasons. Consumers choose their typed, localized summary;
/// no authored prose is presented as an operating-system diagnostic.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum EnrollmentRejection {
    AbsoluteAdministratorPathRequired,
    PathTraversal,
    InvalidName,
    UntrustedAdministratorPath,
    FreshRootBirthRequired,
    DistinctIdentitiesRequired,
    ServiceAccountRequired,
    WorkerAccountRequired,
    ExclusiveServiceGroupRequired,
    EnrollmentIdentityRequired,
    MachineMismatch,
    KeyPermissions,
    ExtendedKeyAcl,
    KeyInsideRoot,
    RootPath,
    RootIdentity,
    RootPermissions,
    AuthorityChanged,
    EnrollmentChanged,
    ServiceCredentials,
    PrivilegeGainAllowed,
    UnsupportedFilesystem,
    OpaqueHandleSize,
}

#[derive(Debug)]
pub enum EnrollmentError {
    Io(std::io::Error),
    Format(serde_json::Error),
    Rejected(EnrollmentRejection),
}
impl From<std::io::Error> for EnrollmentError {
    fn from(value: std::io::Error) -> Self {
        Self::Io(value)
    }
}
impl From<serde_json::Error> for EnrollmentError {
    fn from(value: serde_json::Error) -> Self {
        Self::Format(value)
    }
}
pub type Result<T> = std::result::Result<T, EnrollmentError>;

#[cfg(any(
    target_os = "macos",
    all(target_os = "ios", feature = "apple-apfs-read")
))]
mod darwin;
#[cfg(any(
    target_os = "macos",
    all(target_os = "ios", feature = "apple-apfs-read")
))]
pub use darwin::{
    DarwinApfsDescriptorKind, DarwinApfsPrivatePublicationError, DarwinApfsPrivateWriter,
    DarwinApfsProfileDirectory, DarwinApfsReadDirectory, DarwinApfsReadIdentity,
    DarwinApfsReadLeaf, DarwinApfsReadLease, DarwinApfsSource, DarwinApfsWriteQualification,
    qualify_apfs_read_descriptor,
};

#[cfg(target_os = "linux")]
mod linux;
#[cfg(target_os = "linux")]
pub use linux::{
    ValidatedEnrollment, filesystem_id, inspect_enrollment, opaque_identity,
    open_administrator_directory, open_administrator_file,
};

#[cfg(test)]
mod tests;
