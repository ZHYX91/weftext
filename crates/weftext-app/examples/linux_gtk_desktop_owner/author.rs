//! GTK owns the window request. The shared App owns its original Draft proof.
use super::desktop::{Bytes, Owner};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use std::{
    ffi::{c_int, c_void},
    io, ptr, slice,
    sync::Mutex,
};
use uuid::Uuid;
use weftext_app::local_service::native::NativeAuthorCloseProof;
use weftext_core::{DocumentDraftEvidence, DocumentDraftFlush};

const MAX_CONTROL_BYTES: usize = 16 * 1024;
const MAX_SAFE_REVISION: u64 = (1 << 53) - 1;
type Complete = unsafe extern "C" fn(*mut c_void, c_int, Bytes, Bytes, c_int);

#[derive(Deserialize, Serialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
struct Binding {
    surface_id: String,
    surface_epoch: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct AttemptRef {
    #[serde(flatten)]
    binding: Binding,
    close_attempt_id: Uuid,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct DocumentProof {
    kind: String,
    session_id: String,
    base_id: String,
    source_digest: String,
    input_id: String,
    evidence: DocumentDraftEvidence,
    record_digest: String,
}

#[derive(Deserialize)]
#[serde(
    tag = "type",
    rename_all = "kebab-case",
    rename_all_fields = "camelCase"
)]
enum Message {
    SurfaceReady {
        kind: String,
    },
    SurfaceEdited {
        #[serde(flatten)]
        binding: Binding,
        surface_edit_revision: u64,
    },
    SurfaceUnready(Binding),
    SurfaceFailed {
        kind: String,
    },
    LocaleChanged(Binding),
    PrepareDocumentClose {
        #[serde(flatten)]
        attempt: AttemptRef,
        session_id: String,
        base_id: String,
        source_digest: String,
        input_id: String,
    },
    ClosePrepared {
        #[serde(flatten)]
        attempt: AttemptRef,
        surface_edit_revision: u64,
        proofs: Vec<DocumentProof>,
    },
    CloseFrozen {
        #[serde(flatten)]
        attempt: AttemptRef,
        surface_edit_revision: u64,
    },
    CloseBlocked(AttemptRef),
}

struct Prepared {
    proof: NativeAuthorCloseProof,
    input_id: String,
}

impl Prepared {
    fn matches(&self, proofs: &[DocumentProof]) -> bool {
        let [proof] = proofs else { return false };
        let receipt = self.proof.receipt();
        proof.kind == "document"
            && proof.session_id == receipt.session_id
            && proof.base_id == receipt.base_id
            && proof.source_digest == receipt.source_digest
            && proof.input_id == self.input_id
            && proof.evidence == receipt.evidence
            && proof.record_digest == receipt.record_digest
    }
}

enum Phase {
    Preparing,
    Reading,
    ReadBack(Prepared),
    Committing(NativeAuthorCloseProof),
    Retiring,
}

struct Attempt {
    id: Uuid,
    revision: u64,
    phase: Phase,
}

#[derive(Default)]
struct State {
    ready: bool,
    revision: Option<u64>,
    attempt: Option<Attempt>,
}

impl State {
    fn current(&mut self, id: Uuid) -> Option<&mut Attempt> {
        self.attempt.as_mut().filter(|attempt| attempt.id == id)
    }

    fn cancellable(&self) -> bool {
        self.attempt
            .as_ref()
            .is_some_and(|attempt| !matches!(attempt.phase, Phase::Retiring))
    }
}

pub(super) struct AuthorControl {
    binding: Binding,
    state: Mutex<State>,
}

enum Action {
    Reply(Outcome),
    Prepare(Uuid, DocumentDraftFlush, String),
    Retire(Uuid, NativeAuthorCloseProof),
}

#[derive(Default)]
struct Outcome {
    reply: Option<Value>,
    event: Option<Value>,
    retired: bool,
}

impl Outcome {
    fn event(event: Option<Value>) -> Self {
        Self {
            event,
            ..Self::default()
        }
    }
}

impl AuthorControl {
    pub(super) fn new(contract: &Value) -> serde_json::Result<Self> {
        Ok(Self {
            binding: serde_json::from_value(contract["binding"].clone())?,
            state: Mutex::new(State::default()),
        })
    }

    fn event(&self, kind: &str, id: Uuid) -> Value {
        json!({
            "type": kind,
            "surfaceId": self.binding.surface_id,
            "surfaceEpoch": self.binding.surface_epoch,
            "closeAttemptId": id,
        })
    }

    fn cancel(&self, state: &mut State) -> Option<Value> {
        if !state.cancellable() {
            return None;
        }
        state
            .attempt
            .take()
            .map(|attempt| self.event("close-cancelled", attempt.id))
    }

    fn start(&self) -> Option<Value> {
        let mut state = self.state.lock().ok()?;
        let revision = state
            .revision
            .filter(|_| state.ready && state.attempt.is_none())?;
        let id = Uuid::new_v4();
        state.attempt = Some(Attempt {
            id,
            revision,
            phase: Phase::Preparing,
        });
        Some(self.event("prepare-close", id))
    }

    fn accept(&self, message: Message) -> Option<Action> {
        let mut state = self.state.lock().ok()?;
        let matching = |attempt: &AttemptRef| attempt.binding == self.binding;
        let event = match message {
            Message::SurfaceReady { kind } if kind == "library" => {
                if state.ready {
                    return None;
                }
                state.ready = true;
                Some(json!({
                    "type": "surface-bound",
                    "surfaceId": self.binding.surface_id,
                    "surfaceEpoch": self.binding.surface_epoch,
                }))
            }
            Message::SurfaceEdited {
                binding,
                surface_edit_revision,
            } if binding == self.binding
                && state.ready
                && surface_edit_revision <= MAX_SAFE_REVISION =>
            {
                if state
                    .revision
                    .is_some_and(|revision| revision >= surface_edit_revision)
                {
                    return Some(Action::Reply(Outcome::default()));
                }
                state.revision = Some(surface_edit_revision);
                self.cancel(&mut state)
            }
            Message::SurfaceUnready(binding) if binding == self.binding => {
                state.ready = false;
                state.revision = None;
                self.cancel(&mut state)
            }
            Message::SurfaceFailed { kind } if kind == "library" => {
                state.ready = false;
                state.revision = None;
                self.cancel(&mut state)
            }
            Message::LocaleChanged(binding) if binding == self.binding => None,
            Message::PrepareDocumentClose {
                attempt,
                session_id,
                base_id,
                source_digest,
                input_id,
            } if matching(&attempt) => {
                let current = state.current(attempt.close_attempt_id)?;
                if !matches!(current.phase, Phase::Preparing) {
                    return None;
                }
                current.phase = Phase::Reading;
                return Some(Action::Prepare(
                    current.id,
                    DocumentDraftFlush {
                        session_id,
                        base_id,
                        source_digest,
                        input_id: Some(input_id.clone()),
                    },
                    input_id,
                ));
            }
            Message::ClosePrepared {
                attempt,
                surface_edit_revision,
                proofs,
            } if matching(&attempt) => {
                let current = state.current(attempt.close_attempt_id)?;
                match &current.phase {
                    Phase::ReadBack(prepared)
                        if current.revision == surface_edit_revision
                            && prepared.matches(&proofs) =>
                    {
                        current.phase = Phase::Committing(prepared.proof.clone());
                        Some(self.event("commit-close", current.id))
                    }
                    Phase::Retiring | Phase::Committing(_) => None,
                    _ => self.cancel(&mut state),
                }
            }
            Message::CloseFrozen {
                attempt,
                surface_edit_revision,
            } if matching(&attempt) => {
                let current = state.current(attempt.close_attempt_id)?;
                let Phase::Committing(proof) = &current.phase else {
                    return None;
                };
                if current.revision == surface_edit_revision {
                    let proof = proof.clone();
                    current.phase = Phase::Retiring;
                    return Some(Action::Retire(current.id, proof));
                }
                self.cancel(&mut state)
            }
            Message::CloseBlocked(attempt) if matching(&attempt) => {
                state.current(attempt.close_attempt_id)?;
                self.cancel(&mut state)
            }
            _ => return None,
        };
        Some(Action::Reply(Outcome::event(event)))
    }

    fn record_readback(
        &self,
        id: Uuid,
        proof: NativeAuthorCloseProof,
        input_id: String,
    ) -> Option<Outcome> {
        let mut state = self.state.lock().ok()?;
        let attempt = state.current(id)?;
        if !matches!(attempt.phase, Phase::Reading) {
            return None;
        }
        let reply = serde_json::to_value(proof.receipt()).ok()?;
        attempt.phase = Phase::ReadBack(Prepared { proof, input_id });
        Some(Outcome {
            reply: Some(reply),
            ..Outcome::default()
        })
    }

    fn finish_retirement(&self, id: Uuid, result: io::Result<()>) -> Option<Outcome> {
        let mut state = self.state.lock().ok()?;
        if !matches!(state.current(id)?.phase, Phase::Retiring) {
            return None;
        }
        state.attempt = None;
        if result.is_ok() {
            state.ready = false;
            state.revision = None;
            Some(Outcome {
                retired: true,
                ..Outcome::default()
            })
        } else {
            Some(Outcome::event(Some(self.event("close-cancelled", id))))
        }
    }
}

fn deliver(complete: Complete, context: usize, result: Option<Outcome>) {
    let (ok, retired, reply, event) = match result {
        Some(outcome) => {
            let reply = outcome
                .reply
                .map_or_else(|| "null".to_owned(), |reply| reply.to_string());
            let event = outcome
                .event
                .map_or_else(String::new, |event| event.to_string());
            (1, c_int::from(outcome.retired), reply, event)
        }
        None => (0, 0, String::new(), String::new()),
    };
    let context = ptr::with_exposed_provenance_mut(context);
    unsafe {
        complete(
            context,
            ok,
            reply.as_bytes().into(),
            event.as_bytes().into(),
            retired,
        )
    };
}

#[unsafe(no_mangle)]
unsafe extern "C" fn wf_gtk_owner_start_close(
    owner: *const Owner,
    complete: Complete,
    context: *mut c_void,
) -> c_int {
    let Some(event) = (unsafe { &*owner })
        .author
        .as_ref()
        .and_then(|author| author.start())
    else {
        return 0;
    };
    deliver(
        complete,
        context.expose_provenance(),
        Some(Outcome::event(Some(event))),
    );
    1
}

#[unsafe(no_mangle)]
unsafe extern "C" fn wf_gtk_owner_cancel_close(
    owner: *const Owner,
    complete: Complete,
    context: *mut c_void,
) -> c_int {
    let Some(author) = (unsafe { &*owner }).author.as_ref() else {
        return 0;
    };
    let event = {
        let Ok(mut state) = author.state.lock() else {
            return 0;
        };
        author.cancel(&mut state)
    };
    if event.is_none() {
        return 0;
    }
    deliver(
        complete,
        context.expose_provenance(),
        Some(Outcome::event(event)),
    );
    1
}

#[unsafe(no_mangle)]
unsafe extern "C" fn wf_gtk_owner_author_message(
    owner: *const Owner,
    wire: *const u8,
    length: usize,
    complete: Complete,
    context: *mut c_void,
) -> c_int {
    if wire.is_null() || length == 0 || length > MAX_CONTROL_BYTES {
        return 0;
    }
    let owner = unsafe { &*owner };
    let Some(author) = &owner.author else {
        return 0;
    };
    let Ok(message) =
        serde_json::from_slice::<Message>(unsafe { slice::from_raw_parts(wire, length) })
    else {
        return 0;
    };
    let Some(action) = author.accept(message) else {
        return 0;
    };
    let context = context.expose_provenance();
    match action {
        Action::Reply(outcome) => deliver(complete, context, Some(outcome)),
        Action::Prepare(id, request, input_id) => {
            let (author, host, surface) =
                (author.clone(), owner.host.clone(), owner.surface.clone());
            owner.runtime.spawn(async move {
                let result = host
                    .prepare_author_close(&surface, request)
                    .await
                    .ok()
                    .and_then(|proof| author.record_readback(id, proof, input_id));
                deliver(complete, context, result);
            });
        }
        Action::Retire(id, proof) => {
            let (author, host, surface) =
                (author.clone(), owner.host.clone(), owner.surface.clone());
            owner.runtime.spawn(async move {
                let result = host.retire_author_surface(&surface, proof).await;
                deliver(complete, context, author.finish_retirement(id, result));
            });
        }
    }
    1
}

#[cfg(test)]
mod tests {
    use super::*;

    fn author() -> AuthorControl {
        AuthorControl::new(&json!({"binding": {"surfaceId": "original", "surfaceEpoch": "open"}}))
            .unwrap()
    }

    fn message(author: &AuthorControl, packet: Value) -> Option<Action> {
        author.accept(serde_json::from_value(packet).unwrap())
    }

    #[test]
    fn close_starts_after_original_ready_and_moving_revision_cancels() {
        let author = author();
        assert!(author.start().is_none());
        let Action::Reply(outcome) =
            message(&author, json!({"type": "surface-ready", "kind": "library"})).unwrap()
        else {
            panic!()
        };
        assert_eq!(outcome.event.unwrap()["surfaceEpoch"], "open");
        let edited = |epoch: &str, revision: u64| json!({"type": "surface-edited", "surfaceId": "original", "surfaceEpoch": epoch, "surfaceEditRevision": revision});
        assert!(message(&author, edited("old", 0)).is_none());
        assert!(author.start().is_none());
        assert!(message(&author, edited("open", 2)).is_some());
        let started = author.start().unwrap();
        assert_eq!(started["type"], "prepare-close");
        assert!(author.start().is_none());
        let Action::Reply(repeated) = message(&author, edited("open", 2)).unwrap() else {
            panic!()
        };
        assert!(repeated.event.is_none());
        let Action::Reply(cancelled) = message(&author, edited("open", 3)).unwrap() else {
            panic!()
        };
        let cancelled = cancelled.event.unwrap();
        assert_eq!(cancelled["type"], "close-cancelled");
        assert_eq!(cancelled["closeAttemptId"], started["closeAttemptId"]);
        assert_ne!(
            author.start().unwrap()["closeAttemptId"],
            started["closeAttemptId"]
        );
    }

    #[test]
    fn only_the_matching_attempt_enters_original_core_readback() {
        let author = author();
        assert!(message(&author, json!({"type": "surface-ready", "kind": "library"})).is_some());
        assert!(message(&author, json!({"type": "surface-edited", "surfaceId": "original", "surfaceEpoch": "open", "surfaceEditRevision": 0})).is_some());
        let started = author.start().unwrap();
        let packet = |id: &Value| json!({"type": "prepare-document-close", "surfaceId": "original", "surfaceEpoch": "open", "closeAttemptId": id, "sessionId": "session", "baseId": "base", "sourceDigest": "digest", "inputId": "input"});
        assert!(message(&author, packet(&json!(Uuid::new_v4()))).is_none());
        let id = &started["closeAttemptId"];
        let Action::Prepare(_, request, input) = message(&author, packet(id)).unwrap() else {
            panic!()
        };
        assert_eq!(request.session_id, "session");
        assert_eq!(request.input_id.as_deref(), Some("input"));
        assert_eq!(input, "input");
        assert!(message(&author, packet(id)).is_none());
    }
}
