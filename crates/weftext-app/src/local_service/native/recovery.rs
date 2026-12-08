//! Trusted managed-note recovery. No surface capability or business router is exposed.
use super::{DispatchError, NativeLocalHost, business_routes, work};
use crate::AppState;
use crate::local_service::{InitialDocument, hydrate_initial_document};
use serde_json::Value;
use std::{
    io,
    path::{Path, PathBuf},
    sync::Arc,
};
use weftext_core::{Core, CoreError, ManagedSaveCandidates, ManagedSaveDisposition, RecoveryInfo};
use weftext_knowledge::NodeRef;
use weftext_messages::UiMessage;

/// Launch coordinates supplied by the trusted composition root.
pub struct ManagedSaveRecoveryTarget {
    pub root: PathBuf,
    pub path: PathBuf,
    pub owner: NodeRef,
}

impl ManagedSaveRecoveryTarget {
    fn candidates(
        &self,
        core: &Core,
        id: Option<&str>,
    ) -> weftext_core::Result<ManagedSaveCandidates> {
        core.managed_note_save_candidates(&self.root, &self.path, &self.owner, id)
    }

    fn hydrate(&self, state: &AppState, core: &mut Core) -> io::Result<Arc<Value>> {
        let initial = InitialDocument {
            path: self.path.clone(),
            root: Some(self.root.clone()),
        };
        hydrate_initial_document(state, core, initial, |opened| {
            if opened.kind != "managed"
                || opened.workspace_id.as_ref() != Some(&self.owner.workspace_id)
                || opened.node_id.as_ref() != Some(&self.owner.node_id)
                || Path::new(&opened.path) != self.path
                || Path::new(&opened.root) != self.root
            {
                return Err(io::Error::other(recovery_changed()));
            }
            Ok(())
        })
    }
}

/// Retains the original controlled App/Core whether the note can open or
/// must first review an interrupted Save.
pub enum ManagedNoteLaunch {
    Editor(NativeLocalHost),
    Recovery(NativeManagedSaveRecovery),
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
    /// Select the controlled personal library before issuing any surface.
    /// Its private Core and author library occupy distinct fixed directories.
    pub async fn open_controlled_personal_library(
        profile: PathBuf,
        enrollment: PathBuf,
        worker_policy: PathBuf,
    ) -> io::Result<ManagedNoteLaunch> {
        let root = profile.join("library");
        let host =
            Self::open_controlled(profile.join("core"), enrollment, worker_policy, None).await?;
        let original = root.clone();
        let target = run_core(&host, move |core| {
            let (path, owner) = core.open_or_create_local_library_root(&root, "首页")?;
            Ok(ManagedSaveRecoveryTarget { root, path, owner })
        })
        .await;
        match target {
            Ok(target) => ManagedNoteLaunch::from_host(host, target).await,
            Err(error) => {
                host.stop_admission_and_drain().await?;
                Err(io::Error::other(format!(
                    "Could not open the original default library at {}: {error}",
                    original.display()
                )))
            }
        }
    }

    /// Qualify one managed note before issuing any renderer capability.
    pub async fn open_controlled_managed_note(
        data: PathBuf,
        enrollment: PathBuf,
        worker_policy: PathBuf,
        target: ManagedSaveRecoveryTarget,
    ) -> io::Result<ManagedNoteLaunch> {
        let host = Self::open_controlled(data, enrollment, worker_policy, None).await?;
        ManagedNoteLaunch::from_host(host, target).await
    }
}

impl ManagedNoteLaunch {
    async fn from_host(
        host: NativeLocalHost,
        target: ManagedSaveRecoveryTarget,
    ) -> io::Result<Self> {
        enum Startup {
            Editor(Arc<Value>),
            Recovery(String),
        }
        let target = Arc::new(target);
        let original = target.clone();
        let state = host.state.clone();
        let found = run_core(&host, move |core| {
            let pending = original
                .candidates(core, None)?
                .candidates
                .into_iter()
                .find(|candidate| candidate.disposition == ManagedSaveDisposition::RecoveryPending);
            Ok(match pending {
                Some(candidate) => Ok(Startup::Recovery(candidate.operation_id)),
                None => original.hydrate(&state, core).map(Startup::Editor),
            })
        })
        .await
        .and_then(std::convert::identity);
        match found {
            Ok(Startup::Editor(document)) => Ok(Self::Editor(editor(host, document))),
            Ok(Startup::Recovery(operation_id)) => Ok(Self::Recovery(NativeManagedSaveRecovery {
                host,
                binding: Arc::new(Binding {
                    target,
                    operation_id,
                }),
            })),
            Err(error) => {
                host.stop_admission_and_drain().await?;
                Err(error)
            }
        }
    }
}

fn editor(mut host: NativeLocalHost, document: Arc<Value>) -> NativeLocalHost {
    host.state.initial = Some(document);
    host.router = business_routes().with_state(host.state.clone());
    host.managed_save_ready = true;
    host
}

impl NativeManagedSaveRecovery {
    /// Publish an editor only after the original operation is terminal and the
    /// same note still qualifies to open. A refusal returns this recovery owner.
    pub async fn into_editor(self) -> Result<NativeLocalHost, (Box<Self>, io::Error)> {
        let binding = self.binding.clone();
        let state = self.host.state.clone();
        let hydrated = run_core(&self.host, move |core| {
            let target = &binding.target;
            let exact = target.candidates(core, Some(&binding.operation_id))?;
            let [candidate] = exact.candidates.as_slice() else {
                return Err(recovery_changed());
            };
            if !matches!(
                candidate.disposition,
                ManagedSaveDisposition::Committed | ManagedSaveDisposition::Resolved
            ) || target
                .candidates(core, None)?
                .candidates
                .iter()
                .any(|candidate| candidate.disposition == ManagedSaveDisposition::RecoveryPending)
            {
                return Err(recovery_changed());
            }
            Ok(target.hydrate(&state, core))
        })
        .await
        .and_then(std::convert::identity);
        match hydrated {
            Ok(document) => Ok(editor(self.host, document)),
            Err(error) => Err((Box::new(self), error)),
        }
    }

    pub fn operation_id(&self) -> &str {
        &self.binding.operation_id
    }

    pub async fn inspect(&self) -> io::Result<ManagedSaveRecoveryReadback> {
        let binding = self.binding.clone();
        run_core(&self.host, move |core| {
            let current = binding
                .target
                .candidates(core, Some(&binding.operation_id))?;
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

    #[cfg(target_os = "linux")]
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
        core.persist_draft_fixture(&note.session_id, &note.base_id, &after)
            .unwrap();
        let mut drafts = fs::read_dir(profile.join("drafts")).unwrap();
        let draft = drafts.next().unwrap().unwrap().path();
        assert!(drafts.next().is_none());
        let original_proposal = fs::read(&draft).unwrap();
        core.save_ordered(
            SaveRequest {
                session_id: note.session_id.clone(),
                base_id: note.base_id.clone(),
                source: after.clone(),
                operation_id: id.clone(),
            },
            1,
        )
        .unwrap();
        drop(core);
        let host = NativeLocalHost::open(profile.clone(), None).await.unwrap();
        let ManagedNoteLaunch::Editor(editor) = ManagedNoteLaunch::from_host(host, target(&note))
            .await
            .unwrap()
        else {
            panic!("a committed operation must start the editor");
        };
        assert_eq!(editor.state.initial.as_ref().unwrap()["source"], after);
        assert!(Core::new(&profile).is_err());
        editor.stop_admission_and_drain().await.unwrap();
        drop(editor);

        let mut mismatched = target(&note);
        mismatched.owner = target(&other).owner;
        let host = NativeLocalHost::open(profile.clone(), None).await.unwrap();
        assert!(
            ManagedNoteLaunch::from_host(host, mismatched)
                .await
                .is_err()
        );

        // Present the after-write, pre-commit cut using the actual Plan,
        // source and pre-Save proposal. Retain the later commit and baseline
        // together outside the profile: a baseline without its commit is invalid.
        // Core's guarded resolution test independently uses its after-write failpoint.
        let bucket = profile.join("journal").join(&id[..2]);
        let resolution = bucket.join(format!("{id}.resolution.json"));
        fs::rename(
            bucket.join(format!("{id}.commit.json")),
            directory.path().join("retained-test-commit.json"),
        )
        .unwrap();
        fs::rename(&draft, directory.path().join("retained-test-draft.json")).unwrap();
        fs::write(&draft, original_proposal).unwrap();
        let host = NativeLocalHost::open(profile.clone(), None).await.unwrap();
        let ManagedNoteLaunch::Editor(other_editor) =
            ManagedNoteLaunch::from_host(host, target(&other))
                .await
                .unwrap()
        else {
            panic!("another note's interrupted Save must not open recovery here");
        };
        other_editor.stop_admission_and_drain().await.unwrap();
        drop(other_editor);
        let host = NativeLocalHost::open(profile.clone(), None).await.unwrap();
        let original_core = Arc::as_ptr(&host.state.core);
        let original_id = host.owner_id.clone();
        let original_generation = host.owner_generation.clone();
        let ManagedNoteLaunch::Recovery(owner) = ManagedNoteLaunch::from_host(host, target(&note))
            .await
            .unwrap()
        else {
            panic!("the interrupted Save must start recovery");
        };
        assert_eq!(owner.operation_id(), id);
        assert!(owner.host.state.initial.is_none());
        assert!(owner.host.state.locations.lock().unwrap().is_empty());
        assert!(owner.host.admission.lock().unwrap().surfaces.is_empty());
        assert!(Core::new(&profile).is_err());
        let owner = match owner.into_editor().await {
            Err((owner, _)) => *owner,
            Ok(_) => panic!("an active Save must keep recovery ownership"),
        };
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
        fs::write(
            &path,
            b"current source no longer declares the original node",
        )
        .unwrap();
        let owner = match owner.into_editor().await {
            Err((owner, _)) => *owner,
            Ok(_) => panic!("an invalid current note must keep recovery ownership"),
        };
        assert!(owner.host.state.initial.is_none());
        assert!(owner.host.state.locations.lock().unwrap().is_empty());
        fs::write(&path, &after).unwrap();
        let editor = match owner.into_editor().await {
            Ok(editor) => editor,
            Err((_, error)) => panic!("resolved recovery must open its original note: {error}"),
        };
        assert_eq!(Arc::as_ptr(&editor.state.core), original_core);
        assert_eq!(editor.owner_id, original_id);
        assert_eq!(editor.owner_generation, original_generation);
        let initial = editor.state.initial.as_ref().unwrap();
        assert_eq!(initial["source"], after);
        assert_eq!(initial["nodeId"], target(&note).owner.node_id);
        let response = tower::Service::call(
            &mut editor.router.clone(),
            axum::http::Request::builder()
                .uri("/api/bootstrap")
                .body(axum::body::Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
        assert_eq!(response.status(), axum::http::StatusCode::OK);
        let bytes = axum::body::to_bytes(response.into_body(), 1024 * 1024)
            .await
            .unwrap();
        let boot: Value = serde_json::from_slice(&bytes).unwrap();
        assert_eq!(boot["initialDocument"]["source"], after);
        assert_eq!(boot["initialDocument"]["nodeId"], initial["nodeId"]);
        editor.stop_admission_and_drain().await.unwrap();
        assert!(Core::new(&profile).is_err());
        drop(editor);
        let reopened = Core::new(&profile).unwrap();
        assert_eq!(
            reopened.local_operation_status(&id).unwrap()["status"],
            "resolved"
        );
    }
}
