//! Closed Linux product-worker launch boundary. This crate owns no Core data.
use serde::{Deserialize, Serialize};
use std::fmt;

pub const MAX_FRAME: usize = 4096;
pub const MAX_TIMEOUT_MS: u64 = 20_000;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ErrorKind {
    Unsupported,
    Unavailable,
    Rejected,
    Io,
    Unknown,
}
#[derive(Debug)]
pub struct Error {
    pub kind: ErrorKind,
    pub message: String,
}
impl Error {
    pub fn new(kind: ErrorKind, message: impl Into<String>) -> Self {
        Self {
            kind,
            message: message.into(),
        }
    }
    pub fn unknown(message: impl Into<String>) -> Self {
        Self::new(ErrorKind::Unknown, message)
    }
}
impl fmt::Display for Error {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(&self.message)
    }
}
impl std::error::Error for Error {}
impl From<std::io::Error> for Error {
    fn from(value: std::io::Error) -> Self {
        Self::new(ErrorKind::Io, value.to_string())
    }
}
impl From<serde_json::Error> for Error {
    fn from(value: serde_json::Error) -> Self {
        Self::new(ErrorKind::Rejected, value.to_string())
    }
}
pub type Result<T> = std::result::Result<T, Error>;

#[derive(Clone, Copy, Debug, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum WorkerKind {
    Render,
    Notes,
    DocxInspect,
    Recognition,
}
impl WorkerKind {
    pub fn fixed_argument(self) -> Result<&'static str> {
        match self {
            Self::Render => Ok("--render-worker"),
            Self::Notes => Ok("--notes-edit-worker"),
            Self::DocxInspect => Ok("--docx-inspect-worker"),
            Self::Recognition => Err(Error::new(
                ErrorKind::Unavailable,
                "no approved Linux recognition runtime",
            )),
        }
    }
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct Launch {
    pub version: u32,
    pub kind: WorkerKind,
    pub timeout_ms: u64,
}
impl Launch {
    pub fn validate(&self) -> Result<()> {
        if self.version != 1 || self.timeout_ms == 0 || self.timeout_ms > MAX_TIMEOUT_MS {
            return Err(Error::new(
                ErrorKind::Rejected,
                "invalid launch version or timeout",
            ));
        }
        self.kind.fixed_argument()?;
        Ok(())
    }
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct Cancel {
    pub version: u32,
    pub cancel: bool,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct Started {
    pub version: u32,
    pub job_id: String,
    pub pid: i32,
    pub image_sha256: String,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum Completion {
    Exited,
    Cancelled,
    Timeout,
    Disconnected,
    SetupFailed,
}

/// Sent only after cgroup.events says populated=0 and all owned children reaped.
#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
#[serde(deny_unknown_fields, rename_all = "camelCase")]
pub struct Receipt {
    pub version: u32,
    pub job_id: String,
    pub completion: Completion,
    pub exit_code: Option<i32>,
    pub signal: Option<i32>,
    pub reaped: u32,
    pub cgroup_empty: bool,
    pub pidfd_exited: bool,
}

impl Receipt {
    /// Identity, full tree cleanup and a single real POSIX exit are all required.
    pub fn validate(&self, started: &Started) -> Result<()> {
        if self.version != 1
            || self.job_id != started.job_id
            || !self.cgroup_empty
            || !self.pidfd_exited
            || self.reaped == 0
            || self.exit_code.is_some() == self.signal.is_some()
            || self
                .exit_code
                .is_some_and(|code| !(0..=255).contains(&code))
            || self
                .signal
                .is_some_and(|signal| !(1..=64).contains(&signal))
        {
            return Err(Error::unknown("incomplete worker-tree receipt"));
        }
        Ok(())
    }
}

pub fn decode<T: for<'de> Deserialize<'de>>(bytes: &[u8]) -> Result<T> {
    if bytes.is_empty() || bytes.len() > MAX_FRAME {
        return Err(Error::new(ErrorKind::Rejected, "empty or oversized frame"));
    }
    Ok(serde_json::from_slice(bytes)?)
}

#[cfg(any(target_os = "linux", test))]
struct EnrollmentBinding {
    path: std::path::PathBuf,
    id: String,
    sha256: String,
}
#[cfg(any(target_os = "linux", test))]
impl EnrollmentBinding {
    fn matches(&self, path: &std::path::Path, id: &str, sha256: &str) -> bool {
        self.path == path && self.id == id && self.sha256 == sha256
    }
}

#[cfg(target_os = "linux")]
mod linux;
#[cfg(target_os = "linux")]
pub use linux::{BrokerClient, OwnedWorker, run_daemon};

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn same_enrollment_path_cannot_adopt_a_different_authority() {
        let binding = EnrollmentBinding {
            path: "/authority/enrollment.json".into(),
            id: "original-id".into(),
            sha256: "original-bytes".into(),
        };
        assert!(binding.matches(&binding.path, "original-id", "original-bytes"));
        assert!(!binding.matches(&binding.path, "replacement-id", "original-bytes"));
        assert!(!binding.matches(&binding.path, "original-id", "replacement-bytes"));
        assert!(!binding.matches(
            std::path::Path::new("/other/enrollment.json"),
            "original-id",
            "original-bytes"
        ));
    }
    #[test]
    fn only_original_complete_tree_receipts_qualify() {
        let started = Started {
            version: 1,
            job_id: "a".repeat(32),
            pid: 123,
            image_sha256: "b".repeat(64),
        };
        let receipt = Receipt {
            version: 1,
            job_id: started.job_id.clone(),
            completion: Completion::Exited,
            exit_code: Some(0),
            signal: None,
            reaped: 1,
            cgroup_empty: true,
            pidfd_exited: true,
        };
        assert!(receipt.validate(&started).is_ok());
        let killed = Receipt {
            completion: Completion::Timeout,
            exit_code: None,
            signal: Some(9),
            ..receipt.clone()
        };
        assert!(killed.validate(&started).is_ok());
        for bad in [
            Receipt {
                version: 2,
                ..receipt.clone()
            },
            Receipt {
                job_id: "c".repeat(32),
                ..receipt.clone()
            },
            Receipt {
                cgroup_empty: false,
                ..receipt.clone()
            },
            Receipt {
                pidfd_exited: false,
                ..receipt.clone()
            },
            Receipt {
                reaped: 0,
                ..receipt.clone()
            },
            Receipt {
                signal: Some(9),
                ..receipt.clone()
            },
            Receipt {
                exit_code: None,
                ..receipt.clone()
            },
            Receipt {
                exit_code: Some(-1),
                ..receipt.clone()
            },
            Receipt {
                exit_code: Some(256),
                ..receipt.clone()
            },
            Receipt {
                signal: Some(0),
                ..killed.clone()
            },
            Receipt {
                signal: Some(65),
                ..killed
            },
        ] {
            assert_eq!(bad.validate(&started).unwrap_err().kind, ErrorKind::Unknown);
        }
    }
    #[test]
    fn strict_closed_frames() {
        for raw in [
            br#"{"version":1,"version":1,"kind":"render","timeoutMs":1}"#.as_slice(),
            br#"{"version":1,"kind":"render","timeoutMs":1,"exe":"/bin/sh"}"#,
            br#"{"version":1,"kind":"shell","timeoutMs":1}"#,
            br#"{"version":1,"kind":"render","timeoutMs":1}{}"#,
            br#"{"version":1,"kind":"render","timeoutMs":-1}"#,
            b"",
        ] {
            assert!(decode::<Launch>(raw).is_err());
        }
        assert!(decode::<Launch>(&vec![b' '; MAX_FRAME + 1]).is_err());
        for timeout_ms in [0, MAX_TIMEOUT_MS + 1] {
            assert!(
                Launch {
                    version: 1,
                    kind: WorkerKind::Render,
                    timeout_ms
                }
                .validate()
                .is_err()
            );
        }
        assert!(
            Launch {
                version: 1,
                kind: WorkerKind::Render,
                timeout_ms: 1
            }
            .validate()
            .is_ok()
        );
        assert_eq!(
            WorkerKind::DocxInspect.fixed_argument().unwrap(),
            "--docx-inspect-worker"
        );
        assert!(WorkerKind::Recognition.fixed_argument().is_err());
        assert!(decode::<Cancel>(br#"{"version":1,"cancel":true,"cancel":true}"#).is_err());
    }
}
