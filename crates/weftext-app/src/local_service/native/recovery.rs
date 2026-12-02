//! Trusted managed-note recovery. No surface capability or business router is exposed.
use super::{DispatchError, NativeLocalHost, work};
use std::{io, path::PathBuf, sync::Arc};
use weftext_core::{Core, CoreError, ManagedSaveDisposition, RecoveryInfo};
use weftext_knowledge::NodeRef;
use weftext_messages::UiMessage;

/// Launch coordinates supplied by the trusted composition root.
pub struct ManagedSaveRecoveryTarget {
    pub root: PathBuf,
    pub path: PathBuf,
    pub owner: NodeRef,
}

struct Binding {
    target: Arc<ManagedSaveRecoveryTarget>,
    operation_id: String,
}

pub struct NativeManagedSaveRecovery {
    host: NativeLocalHost,
    binding: Arc<Binding>,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ManagedSaveRecoveryObservation {
    Before,
    After,
    ThirdState,
    Unavailable,
    Committed,
    Resolved,
}

/// A transient original review, bound to one recovery owner and one operation.
pub struct ManagedSaveRecoveryReadback {
    binding: Arc<Binding>,
    original: RecoveryInfo,
    observation: ManagedSaveRecoveryObservation,
}

impl ManagedSaveRecoveryReadback {
    pub fn observation(&self) -> ManagedSaveRecoveryObservation {
        self.observation
    }

    pub fn before_source(&self) -> &str {
        self.original.before_source.as_deref().unwrap_or_default()
    }

    pub fn after_source(&self) -> &str {
        &self.original.after_source
    }

    pub fn current_source(&self) -> Option<&str> {
        self.original.current_source.as_deref()
    }

    fn from_original(
        binding: Arc<Binding>,
        mut original: RecoveryInfo,
        disposition: ManagedSaveDisposition,
    ) -> weftext_core::Result<Self> {
        use ManagedSaveRecoveryObservation::*;
        if original.operation_id != binding.operation_id || original.before_source.is_none() {
            return Err(recovery_changed());
        }
        let observation = match (disposition, original.status.as_str()) {
            (ManagedSaveDisposition::RecoveryPending, "before")
                if original.current_source == original.before_source =>
            {
                Before
            }
            (ManagedSaveDisposition::RecoveryPending, "after")
                if original.current_source.as_deref() == Some(original.after_source.as_str()) =>
            {
                After
            }
            (ManagedSaveDisposition::RecoveryPending, "thirdState") => ThirdState,
            (ManagedSaveDisposition::RecoveryPending, "unavailable") => Unavailable,
            (ManagedSaveDisposition::Committed, "committed") => Committed,
            (ManagedSaveDisposition::Resolved, "resolved") => Resolved,
            _ => return Err(recovery_changed()),
        };
        if !matches!(observation, Before | After) {
            // Only original Plan images and a known original side may cross
            // this boundary. A third state may contain a replaced file's bytes.
            original.current_source = None;
        }
        Ok(Self {
            binding,
            original,
            observation,
        })
    }
}

#[cfg(target_os = "linux")]
impl NativeLocalHost {
    /// Before opening an editor, try the exact managed note's pending Save
    /// under the existing controlled profile and original process owner.
    pub async fn open_controlled_save_recovery(
        data: PathBuf,
        enrollment: PathBuf,
        worker_policy: PathBuf,
        target: ManagedSaveRecoveryTarget,
    ) -> io::Result<Option<NativeManagedSaveRecovery>> {
        let host = Self::open_controlled(data, enrollment, worker_policy, None).await?;
        NativeManagedSaveRecovery::from_host(host, target).await
    }
}

impl NativeManagedSaveRecovery {
    async fn from_host(
        host: NativeLocalHost,
        target: ManagedSaveRecoveryTarget,
    ) -> io::Result<Option<Self>> {
        let target = Arc::new(target);
        let original = target.clone();
        let found = run_core(&host, move |core| {
            let candidates = core.managed_note_save_candidates(
                &original.root,
                &original.path,
                &original.owner,
                None,
            )?;
            Ok(candidates
                .candidates
                .into_iter()
                .find(|candidate| candidate.disposition == ManagedSaveDisposition::RecoveryPending)
                .map(|candidate| candidate.operation_id))
        })
        .await;
        match found {
            Ok(Some(operation_id)) => Ok(Some(Self {
                host,
                binding: Arc::new(Binding {
                    target,
                    operation_id,
                }),
            })),
            Ok(None) => {
                host.stop_admission_and_drain().await?;
                Ok(None)
            }
            Err(error) => {
                host.stop_admission_and_drain().await?;
                Err(error)
            }
        }
    }

    pub fn operation_id(&self) -> &str {
        &self.binding.operation_id
    }

    pub async fn inspect(&self) -> io::Result<ManagedSaveRecoveryReadback> {
        let binding = self.binding.clone();
        run_core(&self.host, move |core| {
            let target = &binding.target;
            let current = core.managed_note_save_candidates(
                &target.root,
                &target.path,
                &target.owner,
                Some(&binding.operation_id),
            )?;
            let [candidate] = current.candidates.as_slice() else {
                return Err(recovery_changed());
            };
            let original = core.inspect_recovery(&binding.operation_id)?;
            ManagedSaveRecoveryReadback::from_original(binding, original, candidate.disposition)
        })
        .await
    }

    /// Only an explicit decision on this owner's reviewed original observation
    /// can record keeping the current files. No Save is dispatched here.
    pub async fn keep_current(&self, proof: &ManagedSaveRecoveryReadback) -> io::Result<()> {
        if !Arc::ptr_eq(&self.binding, &proof.binding)
            || !matches!(
                proof.observation,
                ManagedSaveRecoveryObservation::Before | ManagedSaveRecoveryObservation::After
            )
        {
            return Err(io::Error::other(recovery_changed()));
        }
        let binding = self.binding.clone();
        let original = proof.original.clone();
        run_core(&self.host, move |core| {
            let target = &binding.target;
            core.resolve_managed_save_keep_current(
                &target.root,
                &target.path,
                &target.owner,
                &original,
            )
        })
        .await
    }

    pub async fn drain(&self) -> io::Result<()> {
        self.host.stop_admission_and_drain().await
    }
}

async fn run_core<T: Send + 'static>(
    host: &NativeLocalHost,
    operation: impl FnOnce(&mut Core) -> weftext_core::Result<T> + Send + 'static,
) -> io::Result<T> {
    let job = {
        let admission = host
            .admission
            .lock()
            .map_err(|_| io::Error::other(DispatchError::OwnerUnavailable))?;
        if !admission.open {
            return Err(io::Error::other(DispatchError::HostClosing));
        }
        let state = host.state.clone();
        work::spawn_owned(&host.runtime, host.jobs.clone(), async move {
            crate::core_call(&state, operation).await
        })
    };
    job.await
        .map_err(io::Error::other)?
        .map_err(io::Error::other)
}

fn recovery_changed() -> CoreError {
    CoreError::new(
        "recoveryChanged",
        UiMessage::error_core_transaction_recovery_after_verification_changed_before_original_decision(),
    )
}

#[cfg(all(test, windows))]
mod tests {
    use super::*;
    use crate::CoreTestFixture;
    use std::fs;
    use weftext_core::SaveRequest;

    #[tokio::test]
    async fn launch_keeps_one_original_owner_and_accepts_only_a_current_bound_review() {
        use ManagedSaveRecoveryObservation::*;
        let directory = tempfile::tempdir().unwrap();
        let profile = directory.path().join("profile");
        let root = directory.path().join("library");
        let mut core = Core::new(&profile).unwrap();
        core.create_library(&root).unwrap();
        let note = core.create_note_fixture(&root, &root, "Original").unwrap();
        let other = core.create_note_fixture(&root, &root, "Other").unwrap();
        let target = |document: &weftext_core::OpenedDocument| ManagedSaveRecoveryTarget {
            root: root.clone(),
            path: PathBuf::from(&document.path),
            owner: NodeRef {
                workspace_id: document.workspace_id.clone().unwrap(),
                node_id: document.node_id.clone().unwrap(),
            },
        };
        let path = PathBuf::from(&note.path);
        let before = note.source.clone();
        let after = format!("{before}\nOriginal retained recovery input 甲\r\n");
        let id = uuid::Uuid::new_v4().to_string();
        core.save(SaveRequest {
            session_id: note.session_id.clone(),
            base_id: note.base_id.clone(),
            source: after.clone(),
            operation_id: id.clone(),
        })
        .unwrap();
        drop(core);
        let host = NativeLocalHost::open(profile.clone(), None).await.unwrap();
        assert!(
            NativeManagedSaveRecovery::from_host(host, target(&note))
                .await
                .unwrap()
                .is_none()
        );

        // Keep the actual Core-produced Plan and author file. Move the test
        // fixture's terminal fact aside to present the same pre-commit cut.
        // Core's guarded resolution test independently uses its after-write failpoint.
        let bucket = profile.join("journal").join(&id[..2]);
        let resolution = bucket.join(format!("{id}.resolution.json"));
        fs::rename(
            bucket.join(format!("{id}.commit.json")),
            directory.path().join("retained-test-commit.json"),
        )
        .unwrap();
        let host = NativeLocalHost::open(profile.clone(), None).await.unwrap();
        assert!(
            NativeManagedSaveRecovery::from_host(host, target(&other))
                .await
                .unwrap()
                .is_none()
        );
        let host = NativeLocalHost::open(profile.clone(), None).await.unwrap();
        let owner = NativeManagedSaveRecovery::from_host(host, target(&note))
            .await
            .unwrap()
            .unwrap();
        assert_eq!(owner.operation_id(), id);
        assert!(owner.host.state.initial.is_none());
        assert!(Core::new(&profile).is_err());
        let observed = owner.inspect().await.unwrap();
        assert_eq!(observed.observation(), After);
        assert_eq!(observed.before_source(), before);
        assert_eq!(observed.after_source(), after);
        assert_eq!(observed.current_source(), Some(after.as_str()));

        let mut foreign = owner.inspect().await.unwrap();
        foreign.binding = Arc::new(Binding {
            target: Arc::new(target(&note)),
            operation_id: id.clone(),
        });
        assert!(owner.keep_current(&foreign).await.is_err());
        fs::write(&path, &before).unwrap();
        assert!(owner.keep_current(&observed).await.is_err());
        assert_eq!(owner.inspect().await.unwrap().observation(), Before);
        fs::write(&path, b"untrusted third state").unwrap();
        let third = owner.inspect().await.unwrap();
        assert_eq!(third.observation(), ThirdState);
        assert_eq!(third.current_source(), None);
        assert!(owner.keep_current(&third).await.is_err());
        assert!(!resolution.exists());

        fs::write(&path, &after).unwrap();
        let reviewed = owner.inspect().await.unwrap();
        owner.keep_current(&reviewed).await.unwrap();
        assert!(owner.keep_current(&reviewed).await.is_err());
        assert_eq!(owner.inspect().await.unwrap().observation(), Resolved);
        assert!(resolution.is_file());
        assert_eq!(fs::read(&path).unwrap(), after.as_bytes());
        owner.drain().await.unwrap();
        assert!(owner.inspect().await.is_err());
        assert!(Core::new(&profile).is_err());
        drop(owner);
        let reopened = Core::new(&profile).unwrap();
        assert_eq!(
            reopened.local_operation_status(&id).unwrap()["status"],
            "resolved"
        );
    }
}
