//! Bounded author mode for a trusted native adapter. Core owns every Draft.
use super::*;
use sha2::{Digest, Sha256};
use weftext_core::{
    Core, CoreError, DocumentDraftEvidence, DocumentDraftFlush, DocumentDraftReceipt,
    DraftInputRequest, SaveRequest,
};
use weftext_messages::UiMessage;

pub(super) fn managed_initial(state: &AppState) -> bool {
    state.initial.as_ref().is_some_and(|document| {
        ["workspaceId", "nodeId", "root"].iter().all(|&field| {
            document[field]
                .as_str()
                .is_some_and(|value| !value.is_empty())
        })
    })
}

pub(super) fn private_initial(state: &AppState) -> bool {
    state.initial.as_ref().is_some_and(|document| {
        document["kind"] == "ordinary"
            && document["workspaceId"].is_null()
            && document["nodeId"].is_null()
            && document["sessionId"].as_str().is_some()
    })
}

#[derive(Clone, Copy, PartialEq, Eq)]
pub(super) enum Profile {
    Draft,
    ManagedSave,
    PrivateSave,
}

impl Profile {
    pub(super) fn offers(self, kind: CallKind) -> bool {
        use CallKind::*;
        if self == Self::PrivateSave {
            return matches!(kind, Capabilities | DraftPersist | Save | OperationStatus)
                || (kind == DraftResume && cfg!(any(target_os = "macos", target_os = "ios")));
        }
        matches!(
            kind,
            Capabilities
                | DraftPersist
                | DraftResume
                | ClientPreferencesRead
                | ClientPreferencesUpdate
                | Render
                | EditorSnapshot
                | EmbeddedQueryDiscover
        ) || matches!(self, Self::ManagedSave)
            && matches!(
                kind,
                Save | OperationStatus | OperationSettle | QueryDefinitionPending
            )
    }
}

pub(super) fn wire_digest(bytes: &[u8]) -> String {
    format!("{:x}", Sha256::digest(bytes))
}

pub(super) fn business_session(
    kind: CallKind,
    bytes: &[u8],
) -> Result<Option<String>, DispatchError> {
    #[derive(Deserialize)]
    #[serde(rename_all = "camelCase")]
    struct Session {
        session_id: String,
    }
    if matches!(
        kind,
        CallKind::Capabilities
            | CallKind::OperationSettle
            | CallKind::ClientPreferencesRead
            | CallKind::ClientPreferencesUpdate
    ) {
        return Ok(None);
    }
    // The actual router still validates the whole original request. This is
    // only the adapter authority check for the session used by that request.
    serde_json::from_slice::<Session>(bytes)
        .map(|session| Some(session.session_id))
        .map_err(|_| DispatchError::EnvelopeInvalid)
}

#[derive(Default)]
pub(super) struct AuthorSurface {
    opening: bool,
    session: Option<String>,
    acknowledged: Option<AcknowledgedDraft>,
    save: Option<OriginalSave>,
    attempt: Option<String>,
}

impl AuthorSurface {
    pub(super) fn is_frozen(&self) -> bool {
        self.attempt.is_some()
    }

    pub(super) fn accept(
        &mut self,
        kind: CallKind,
        session: Option<&str>,
    ) -> Result<bool, DispatchError> {
        if kind == CallKind::Capabilities && !self.opening && self.session.is_none() {
            self.opening = true;
            return Ok(true);
        }
        if kind == CallKind::OperationSettle && self.session.is_some() {
            // The exact original save and digest are checked by the handler.
            return Ok(false);
        }
        if matches!(
            kind,
            CallKind::ClientPreferencesRead | CallKind::ClientPreferencesUpdate
        ) && self.session.is_some()
        {
            // This is the original writer surface's private profile setting.
            return Ok(false);
        }
        if session.is_none() || self.session.as_deref() != session {
            return Err(DispatchError::OperationUnavailable);
        }
        Ok(false)
    }

    fn acknowledged(&self, request: &DocumentDraftFlush) -> io::Result<&AcknowledgedDraft> {
        self.acknowledged
            .as_ref()
            .filter(|ack| {
                self.session.as_deref() == Some(request.session_id.as_str())
                    && request.input_id.as_ref() == Some(&ack.input_id)
                    && request.base_id == ack.base_id
                    && request.source_digest == ack.source_digest
            })
            .ok_or_else(|| {
                io::Error::other("The author surface did not acknowledge this exact Draft input")
            })
    }
}

struct OriginalSave {
    operation_id: String,
    wire_digest: String,
}

fn save_unavailable() -> CoreError {
    CoreError::new(
        "nativeLocalOperationUnavailable",
        UiMessage::error_native_local_operation_unavailable(),
    )
}

struct AcknowledgedDraft {
    base_id: String,
    source_digest: String,
    input_id: String,
    revision: u64,
    evidence: DocumentDraftEvidence,
}

/// In-process provenance. This extension is inserted only by dispatch on the
/// original opaque author surface and never deserialized from renderer data.
#[derive(Clone)]
pub(crate) struct NativeAuthorRequest {
    owner: Arc<Mutex<Admission>>,
    binding: Arc<SurfaceBinding>,
    save_wire_digest: Option<String>,
    private_author_operation: Option<Arc<str>>,
}

impl NativeAuthorRequest {
    pub(super) fn new(
        owner: &Arc<Mutex<Admission>>,
        binding: &Arc<SurfaceBinding>,
        save_wire_digest: Option<String>,
        private_author_operation: Option<Arc<str>>,
    ) -> Self {
        Self {
            owner: owner.clone(),
            binding: binding.clone(),
            save_wire_digest,
            private_author_operation,
        }
    }

    pub(crate) fn is_private_probe(&self) -> bool {
        self.private_author_operation.is_some()
    }

    fn with_author<T>(
        &self,
        update: impl FnOnce(&mut AuthorSurface) -> T,
    ) -> Result<T, DispatchError> {
        let mut admission = self
            .owner
            .lock()
            .map_err(|_| DispatchError::OwnerUnavailable)?;
        if !admission.recognizes(&self.binding) {
            return Err(DispatchError::SurfaceUnavailable);
        }
        admission
            .author
            .as_mut()
            .map(update)
            .ok_or(DispatchError::SurfaceUnavailable)
    }

    pub(crate) fn opened(&self, document: &serde_json::Value) -> Result<(), DispatchError> {
        let session = document["sessionId"]
            .as_str()
            .ok_or(DispatchError::ResultUnknown)?;
        self.with_author(|author| {
            if !author.opening || author.session.is_some() {
                return Err(DispatchError::ResultUnknown);
            }
            author.session = Some(session.into());
            Ok(())
        })?
    }

    pub(super) fn finished_opening(&self) {
        let _ = self.with_author(|author| author.opening = false);
    }

    /// Called under the original Core lock immediately before its ordered Save.
    /// A pre-existing operation can never enter the surface's readback scope.
    pub(crate) fn begin_save(
        &self,
        core: &Core,
        request: &SaveRequest,
    ) -> weftext_core::Result<()> {
        let digest = self
            .save_wire_digest
            .as_ref()
            .ok_or_else(save_unavailable)?;
        if self
            .private_author_operation
            .as_deref()
            .is_some_and(|id| id != request.operation_id)
            || core.local_operation_status(&request.operation_id)?["status"] != "unknown"
        {
            return Err(save_unavailable());
        }
        let previous = self
            .with_author(|author| author.save.as_ref().map(|save| save.operation_id.clone()))
            .map_err(|_| save_unavailable())?;
        if let Some(previous) = previous
            && (previous == request.operation_id
                || !core.live_ordered_save_terminal(&previous, &request.session_id)?)
        {
            return Err(save_unavailable());
        }
        self.with_author(|author| {
            if author.session.as_deref() != Some(request.session_id.as_str()) {
                return Err(save_unavailable());
            }
            author.save = Some(OriginalSave {
                operation_id: request.operation_id.clone(),
                wire_digest: digest.clone(),
            });
            Ok(())
        })
        .map_err(|_| save_unavailable())?
    }

    pub(crate) fn permits_save_status(&self, operation: &str, session: &str) -> bool {
        self.with_author(|author| {
            Some(session) == author.session.as_deref()
                && author
                    .save
                    .as_ref()
                    .is_some_and(|save| save.operation_id == operation)
        })
        .unwrap_or(false)
    }

    pub(crate) fn save_settlement_session(
        &self,
        operation: &str,
        kind: &str,
        digest: &str,
    ) -> Option<String> {
        if kind != "save" {
            return None;
        }
        self.with_author(|author| {
            author
                .save
                .as_ref()
                .filter(|save| save.operation_id == operation && save.wire_digest == digest)?;
            author.session.clone()
        })
        .ok()
        .flatten()
    }

    pub(crate) fn draft_acknowledger(
        &self,
        request: &DraftInputRequest,
    ) -> Result<
        impl FnOnce(DocumentDraftEvidence) -> Result<(), DispatchError> + use<>,
        DispatchError,
    > {
        let base_id = request
            .base_id
            .clone()
            .ok_or(DispatchError::OperationUnavailable)?;
        let source_digest = format!("{:x}", Sha256::digest(request.source.as_bytes()));
        let input_id = request.input_id.clone();
        let session = request.session_id.clone();
        let revision = request.input_revision;
        let native = self.clone();
        Ok(move |evidence| {
            native.with_author(|author| {
                if author.session.as_ref() != Some(&session) {
                    return Err(DispatchError::SurfaceUnavailable);
                }
                if author
                    .acknowledged
                    .as_ref()
                    .is_none_or(|previous| revision > previous.revision)
                {
                    author.acknowledged = Some(AcknowledgedDraft {
                        base_id,
                        source_digest,
                        input_id,
                        revision,
                        evidence,
                    });
                }
                Ok(())
            })?
        })
    }
}

/// An original Core readback bound to this surface and its acknowledged cut.
/// The trusted adapter retains it while freezing the real producer.
#[derive(Clone)]
pub struct NativeAuthorCloseProof {
    binding: Arc<SurfaceBinding>,
    input_id: String,
    revision: u64,
    receipt: DocumentDraftReceipt,
}

impl NativeAuthorCloseProof {
    pub fn receipt(&self) -> &DocumentDraftReceipt {
        &self.receipt
    }

    fn request(&self) -> DocumentDraftFlush {
        DocumentDraftFlush {
            session_id: self.receipt.session_id.clone(),
            base_id: self.receipt.base_id.clone(),
            source_digest: self.receipt.source_digest.clone(),
            input_id: Some(self.input_id.clone()),
        }
    }
}

struct Freeze {
    owner: Arc<Mutex<Admission>>,
    attempt: String,
}

impl Drop for Freeze {
    fn drop(&mut self) {
        if let Ok(mut admission) = self.owner.lock()
            && let Some(author) = &mut admission.author
            && author.attempt.as_ref() == Some(&self.attempt)
        {
            author.attempt = None;
        }
    }
}

impl NativeLocalHost {
    /// Observe the current ACKed draft using the original Core. The adapter
    /// must still freeze the real input and submit the proof for retirement.
    pub async fn prepare_author_close(
        &self,
        surface: &NativeSurface,
        request: DocumentDraftFlush,
    ) -> io::Result<NativeAuthorCloseProof> {
        let (permit, revision, evidence, input_id) = {
            let admission = self
                .admission
                .lock()
                .map_err(|_| io::Error::other(DispatchError::OwnerUnavailable))?;
            admission
                .admit_surface(&surface.binding)
                .map_err(io::Error::other)?;
            let author = admission
                .author
                .as_ref()
                .ok_or_else(|| io::Error::other(DispatchError::OperationUnavailable))?;
            let ack = author.acknowledged(&request)?;
            (
                self.jobs.enter(),
                ack.revision,
                ack.evidence.clone(),
                ack.input_id.clone(),
            )
        };
        let core = self.state.core.clone();
        let receipt = self
            .runtime
            .spawn_blocking(move || {
                let _permit = permit;
                core.lock()
                    .map_err(|_| io::Error::other(DispatchError::OwnerUnavailable))?
                    .flush_document_draft(request)
                    .map_err(io::Error::other)
            })
            .await
            .map_err(io::Error::other)??;
        if receipt.evidence != evidence {
            return Err(io::Error::other(
                "The author proof does not match its original ACK",
            ));
        }
        Ok(NativeAuthorCloseProof {
            binding: surface.binding.clone(),
            input_id,
            revision,
            receipt,
        })
    }

    /// Call after the actual toolkit has frozen its input. Accepted requests
    /// finish, new requests fail, and a stale or invalid proof thaws the gate.
    /// The adapter waits for this result before destroying the view. Dropping
    /// the future revokes an attempt that has not reached atomic retirement.
    pub async fn retire_author_surface(
        &self,
        surface: &NativeSurface,
        proof: NativeAuthorCloseProof,
    ) -> io::Result<()> {
        if !Arc::ptr_eq(&proof.binding, &surface.binding) {
            return Err(io::Error::other(DispatchError::SurfaceUnavailable));
        }
        let freeze = {
            let mut admission = self
                .admission
                .lock()
                .map_err(|_| io::Error::other(DispatchError::OwnerUnavailable))?;
            admission
                .admit_surface(&surface.binding)
                .map_err(io::Error::other)?;
            let author = admission
                .author
                .as_mut()
                .ok_or_else(|| io::Error::other(DispatchError::OperationUnavailable))?;
            let attempt = new_id();
            author.attempt = Some(attempt.clone());
            Freeze {
                owner: self.admission.clone(),
                attempt,
            }
        };
        // A bounded author surface is the only surface this owner has ever
        // issued, so these registries contain precisely its admitted tail.
        self.native_work.drain().await?;
        self.jobs.drain().await?;
        let context = (freeze.owner.clone(), freeze.attempt.clone());
        let state = self.state.clone();
        self.runtime
            .spawn_blocking(move || retire(state, context, proof))
            .await
            .map_err(io::Error::other)??;
        Ok(())
    }
}

fn retire(
    state: AppState,
    (owner, attempt): (Arc<Mutex<Admission>>, String),
    proof: NativeAuthorCloseProof,
) -> io::Result<()> {
    let unavailable = || io::Error::other(DispatchError::OwnerUnavailable);
    let mut core = state.core.lock().map_err(|_| unavailable())?;
    let session = &proof.receipt.session_id;
    let request = proof.request();
    let evidence = proof.receipt.evidence.clone();
    let binding = &proof.binding;
    let verify = |admission: &Admission| -> io::Result<()> {
        let author = admission
            .author
            .as_ref()
            .filter(|author| {
                author.attempt.as_ref() == Some(&attempt) && admission.recognizes(binding)
            })
            .ok_or_else(|| io::Error::other(DispatchError::SurfaceUnavailable))?;
        let ack = author.acknowledged(&request)?;
        if ack.evidence != evidence || ack.revision != proof.revision {
            return Err(io::Error::other(
                "The author proof does not match its original ACK",
            ));
        }
        Ok(())
    };
    let original_save = {
        let admission = owner.lock().map_err(|_| unavailable())?;
        verify(&admission)?;
        admission
            .author
            .as_ref()
            .and_then(|author| author.save.as_ref())
            .map(|save| save.operation_id.clone())
    };
    if let Some(id) = original_save
        && !core
            .live_ordered_save_terminal(&id, session)
            .map_err(io::Error::other)?
    {
        return Err(io::Error::other(save_unavailable()));
    }
    crate::desktop_api::verify_document_close(
        &mut core,
        request,
        evidence,
        &proof.receipt.record_digest,
    )
    .map_err(io::Error::other)?;
    // Preflight every projection guard before releasing the verified Session.
    let mut locations = state.locations.lock().map_err(|_| unavailable())?;
    let mut editor_versions = state.editor_versions.lock().map_err(|_| unavailable())?;
    let mut renders = state.renders.lock().map_err(|_| unavailable())?;
    let mut admission = owner.lock().map_err(|_| unavailable())?;
    // Cancellation can replace the attempt while Core revalidates the Draft.
    if !admission.recognizes(binding)
        || !admission
            .author
            .as_ref()
            .is_some_and(|author| author.attempt.as_ref() == Some(&attempt))
    {
        return Err(io::Error::other(DispatchError::SurfaceUnavailable));
    }
    core.close_session(session).map_err(io::Error::other)?;
    locations.remove(session);
    editor_versions.remove(session);
    renders.remove(session);
    admission.retire(binding);
    admission.author = None;
    admission.open = false;
    Ok(())
}
