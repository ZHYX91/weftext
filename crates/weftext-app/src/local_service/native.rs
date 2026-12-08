//! In-process business dispatch for a native composition root.
mod author;
#[cfg(all(target_os = "android", feature = "android-private-author-probe"))]
mod author_fixture;
#[cfg(any(target_os = "linux", all(test, windows)))]
mod recovery;
use super::{InitialDocument, app_state, business_routes, close_jobs};
use crate::{
    AppState,
    client_protocol::{CallKind, LocalMethod, MAX_REPLY_BYTES, MAX_WIRE_BYTES, WIRE_VERSION},
    compiler_worker::Transport,
    work,
};
pub use author::NativeAuthorCloseProof;
pub(crate) use author::NativeAuthorRequest;
use axum::{
    Router,
    body::{Body, HttpBody, to_bytes},
    http::{Method, Request, header},
};
use base64::{Engine, display::Base64Display, engine::general_purpose::STANDARD};
#[cfg(target_os = "linux")]
pub use recovery::{
    ManagedNoteLaunch, ManagedSaveRecoveryObservation, ManagedSaveRecoveryReadback,
    ManagedSaveRecoveryTarget, NativeManagedSaveRecovery,
};
use serde::{Deserialize, Serialize, Serializer};
use std::{
    collections::{BTreeMap, BTreeSet},
    fmt, io,
    path::PathBuf,
    sync::{Arc, Mutex, Weak},
};
use tokio::{
    runtime::Handle,
    sync::{OwnedSemaphorePermit, Semaphore},
    task::JoinHandle,
};
use tower::Service;

const MAX_SURFACES: usize = 8;
const MAX_REQUESTS: usize = 8;
const REPLY_OVERHEAD: usize = 2048;
const MAX_RAW_REPLY: usize = (MAX_REPLY_BYTES - REPLY_OVERHEAD) / 4 * 3;
const NATIVE_CALLS: &[(CallKind, NativeScope)] = &[
    (CallKind::Capabilities, NativeScope::Any),
    (CallKind::LibraryInspect, NativeScope::Any),
    (CallKind::LibraryCreate, NativeScope::Any),
    (CallKind::NoteCreate, NativeScope::Any),
    (CallKind::Open, NativeScope::Any),
    (CallKind::SessionRelease, NativeScope::Any),
    (CallKind::Render, NativeScope::Controlled),
    (CallKind::Save, NativeScope::Any),
    (CallKind::OperationStatus, NativeScope::Any),
    (
        CallKind::DraftPersist,
        NativeScope::ControlledOrPrivateAuthor,
    ),
    (
        CallKind::DraftResume,
        NativeScope::ControlledOrPrivateAuthor,
    ),
    (
        CallKind::ClientPreferencesRead,
        NativeScope::ControlledAuthor,
    ),
    (
        CallKind::ClientPreferencesUpdate,
        NativeScope::ControlledAuthor,
    ),
    (CallKind::EditorSnapshot, NativeScope::Controlled),
    (CallKind::EmbeddedQueryDiscover, NativeScope::Controlled),
    (CallKind::QueryDefinitionPending, NativeScope::Controlled),
    (CallKind::OperationSettle, NativeScope::Controlled),
];

#[derive(Clone, Copy)]
enum NativeScope {
    Any,
    Controlled,
    ControlledAuthor,
    ControlledOrPrivateAuthor,
}

impl NativeScope {
    fn admits(self, controlled: bool, author: Option<author::Profile>) -> bool {
        match self {
            Self::Any => true,
            Self::Controlled => controlled,
            Self::ControlledAuthor => controlled && author.is_some(),
            Self::ControlledOrPrivateAuthor => {
                controlled || author == Some(author::Profile::PrivateSave)
            }
        }
    }
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum DispatchError {
    HostClosing,
    OwnerUnavailable,
    SurfaceUnavailable,
    EnvelopeInvalid,
    OperationUnavailable,
    RequestBusy,
    RequestAlreadyActive,
    ResultUnknown,
    AuthorFrozen,
}

impl DispatchError {
    pub fn code(self) -> &'static str {
        match self {
            Self::HostClosing => "hostClosing",
            Self::OwnerUnavailable => "ownerUnavailable",
            Self::SurfaceUnavailable => "surfaceUnavailable",
            Self::EnvelopeInvalid => "invalidEnvelope",
            Self::OperationUnavailable => "operationUnavailable",
            Self::RequestBusy => "requestBusy",
            Self::RequestAlreadyActive => "requestAlreadyActive",
            Self::ResultUnknown => "resultUnknown",
            Self::AuthorFrozen => "authorFrozen",
        }
    }
}

impl fmt::Display for DispatchError {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter.write_str(self.code())
    }
}

impl std::error::Error for DispatchError {}

/// Correlation information only. The renderer cannot use these fields to
/// reconstruct the opaque surface capability held by its actual adapter.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SurfaceBinding {
    owner_id: String,
    owner_generation: String,
    surface_id: String,
    surface_epoch: String,
}

/// Serializable handshake for an admitted surface at the time of the call.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SurfaceContract<'a> {
    schema_version: u32,
    binding: &'a SurfaceBinding,
    calls: Vec<SurfaceCall>,
}

#[derive(Debug, PartialEq, Eq, Serialize)]
struct SurfaceCall {
    kind: CallKind,
    method: LocalMethod,
    path: &'static str,
}

pub struct NativeSurface {
    binding: Arc<SurfaceBinding>,
    owner: Weak<Mutex<Admission>>,
}

impl NativeSurface {
    pub fn binding(&self) -> &SurfaceBinding {
        &self.binding
    }
}

impl Drop for NativeSurface {
    fn drop(&mut self) {
        if let Some(owner) = self.owner.upgrade()
            && let Ok(mut admission) = owner.lock()
        {
            admission.retire(&self.binding);
        }
    }
}

struct Admission {
    open: bool,
    issued: bool,
    surfaces: BTreeMap<String, Arc<SurfaceBinding>>,
    author: Option<author::AuthorSurface>,
    requests: BTreeSet<String>,
    request_bytes: usize,
}

impl Admission {
    fn recognizes(&self, binding: &Arc<SurfaceBinding>) -> bool {
        self.surfaces
            .get(&binding.surface_id)
            .is_some_and(|issued| Arc::ptr_eq(issued, binding))
    }

    fn admit_surface(&self, binding: &Arc<SurfaceBinding>) -> Result<(), DispatchError> {
        if !self.recognizes(binding) {
            return Err(DispatchError::SurfaceUnavailable);
        }
        if !self.open {
            return Err(DispatchError::HostClosing);
        }
        if self
            .author
            .as_ref()
            .is_some_and(author::AuthorSurface::is_frozen)
        {
            return Err(DispatchError::AuthorFrozen);
        }
        Ok(())
    }

    fn retire(&mut self, binding: &Arc<SurfaceBinding>) {
        if self.recognizes(binding) {
            self.surfaces.remove(&binding.surface_id);
        }
    }
}

/// Owns one qualified local App/Core with no listener. The platform must
/// bind each issued capability to its actual WebView and confirm platform
/// origin, frame and incarnation before presenting any renderer message.
pub struct NativeLocalHost {
    owner_id: String,
    owner_generation: String,
    runtime: Handle,
    state: AppState,
    router: Router,
    controlled_workers: Option<Transport>,
    settled_read: Option<NativeSettledReadRequest>,
    managed_save_ready: bool,
    private_author_operation: Option<Arc<str>>,
    admission: Arc<Mutex<Admission>>,
    native_work: work::Registry,
    jobs: work::Registry,
    reply_budget: Arc<Semaphore>,
}

impl Drop for NativeLocalHost {
    fn drop(&mut self) {
        if let Ok(mut admission) = self.admission.lock() {
            admission.open = false;
            admission.surfaces.clear();
        }
    }
}

fn new_id() -> String {
    uuid::Uuid::new_v4().to_string()
}

impl NativeLocalHost {
    /// Uses the existing profile/file authority. An unsupported local backend
    /// returns its original Core error. This does not grant platform support.
    /// The composition root keeps this Tokio runtime alive through draining.
    pub async fn open(
        data: PathBuf,
        initial_document: Option<InitialDocument>,
    ) -> io::Result<Self> {
        Self::open_with(initial_document, move || {
            let (core, data) = crate::host_environment::open_core(data)?;
            Ok((core, data, None))
        })
        .await
    }

    /// Starts the original App service over one retained, empty settled
    /// Android profile. A managed initial document would need a different
    /// admission that can qualify and restore its actual Draft.
    #[cfg(all(target_os = "android", feature = "android-settled-read"))]
    pub async fn open_android_settled(
        no_backup_coordinates: PathBuf,
        original: weftext_core::android_storage::AndroidEmptyJournalProfile,
    ) -> io::Result<Self> {
        Self::open_settled(
            NativeSettledReadRequest {
                original_open: false,
            },
            move || weftext_core::Core::open_android_settled(no_backup_coordinates, original),
        )
        .await
    }

    /// Start the same App and Core with one previously selected original
    /// Android private source. Its surface may only open and read that source.
    #[cfg(all(target_os = "android", feature = "android-settled-read"))]
    pub async fn open_android_original_source(
        no_backup_coordinates: PathBuf,
        original: weftext_core::android_storage::AndroidOriginalSource,
    ) -> io::Result<Self> {
        Self::open_settled(
            NativeSettledReadRequest {
                original_open: true,
            },
            move || {
                weftext_core::Core::open_android_original_source(no_backup_coordinates, original)
            },
        )
        .await
    }

    /// Whether the already admitted Android App owns the original Open scope.
    #[cfg(target_os = "android")]
    pub fn offers_android_original_open(&self) -> bool {
        self.settled_read.is_some_and(|scope| scope.original_open)
    }

    /// Start the same Capabilities-only App service over the original leased
    /// app-private Apple profile. No initial document or worker is admitted.
    #[cfg(all(
        any(target_os = "macos", target_os = "ios"),
        feature = "apple-settled-read"
    ))]
    pub async fn open_apple_settled(
        original: weftext_core::DarwinApfsReadLease,
    ) -> io::Result<Self> {
        Self::open_settled(
            NativeSettledReadRequest {
                original_open: false,
            },
            move || weftext_core::Core::open_apple_settled(original),
        )
        .await
    }

    /// Bind the probe's original private source to the normal native author surface.
    #[cfg(all(
        any(target_os = "macos", all(target_os = "ios", target_abi = "sim")),
        feature = "apple-private-author-probe"
    ))]
    pub async fn open_apple_private_author_probe(
        original: weftext_core::DarwinApfsReadLease,
        operation_id: String,
        source: std::ffi::OsString,
        identities: (
            weftext_core::DarwinApfsPersistentIdentity,
            weftext_core::DarwinApfsPersistentIdentity,
        ),
    ) -> io::Result<Self> {
        let profile = original.profile_coordinates()?;
        let initial = InitialDocument {
            path: profile.join(&source),
            root: Some(profile),
        };
        Self::open_private_author_probe(initial, operation_id.clone(), move || {
            weftext_core::Core::open_apple_author_probe(
                original,
                &operation_id,
                &source,
                identities,
            )
        })
        .await
    }

    /// Bind one already qualified fixture source to the normal native author surface.
    #[cfg(any(
        all(target_os = "android", feature = "android-private-author-probe"),
        all(
            any(target_os = "macos", all(target_os = "ios", target_abi = "sim")),
            feature = "apple-private-author-probe"
        )
    ))]
    async fn open_private_author_probe(
        initial: InitialDocument,
        operation_id: String,
        open: impl FnOnce() -> weftext_core::Result<(weftext_core::Core, PathBuf)> + Send + 'static,
    ) -> io::Result<Self> {
        let mut owner = Self::open_with(Some(initial), move || {
            let (core, data) = open().map_err(io::Error::other)?;
            if !core.recoveries().map_err(io::Error::other)?.is_empty() {
                let message = if cfg!(target_os = "android") {
                    "The private author probe requires a settled journal"
                } else {
                    "The private APFS author probe requires a settled journal"
                };
                return Err(io::Error::other(message));
            }
            Ok((core, data, None))
        })
        .await?;
        owner.private_author_operation = Some(Arc::from(operation_id));
        Ok(owner)
    }

    #[cfg(any(
        all(target_os = "android", feature = "android-settled-read"),
        all(
            any(target_os = "macos", target_os = "ios"),
            feature = "apple-settled-read"
        )
    ))]
    async fn open_settled(
        scope: NativeSettledReadRequest,
        open: impl FnOnce() -> weftext_core::Result<(weftext_core::Core, PathBuf)> + Send + 'static,
    ) -> io::Result<Self> {
        let mut owner = Self::open_with(None, move || {
            let (core, data) = open().map_err(io::Error::other)?;
            Ok((core, data, None))
        })
        .await?;
        owner.settled_read = Some(scope);
        Ok(owner)
    }

    /// An installed Linux host can attach only to its explicit administrator
    /// enrollment, qualified profile and broker policy under the real service UID.
    #[cfg(target_os = "linux")]
    pub async fn open_controlled(
        data: PathBuf,
        enrollment: PathBuf,
        worker_policy: PathBuf,
        initial_document: Option<InitialDocument>,
    ) -> io::Result<Self> {
        if [&data, &enrollment, &worker_policy]
            .into_iter()
            .any(|path| !path.is_absolute())
        {
            return Err(io::Error::new(
                io::ErrorKind::InvalidInput,
                "The Linux profile, enrollment and broker policy must be explicit absolute paths",
            ));
        }
        Self::open_with(initial_document, move || {
            let backend =
                weftext_core::BackendContext::controlled_service_for_profile(&enrollment, &data)
                    .map_err(io::Error::other)?;
            let workers = Transport::controlled(&backend, &worker_policy)?;
            let core =
                weftext_core::Core::with_backend(&data, backend).map_err(io::Error::other)?;
            Ok((core, data, Some(workers)))
        })
        .await
    }

    async fn open_with(
        initial_document: Option<InitialDocument>,
        open: impl FnOnce() -> io::Result<(weftext_core::Core, PathBuf, Option<Transport>)>
        + Send
        + 'static,
    ) -> io::Result<Self> {
        let runtime = Handle::try_current().map_err(io::Error::other)?;
        let jobs = work::Registry::default();
        let (state, controlled_workers) = work::spawn_owned(&runtime, jobs.clone(), async {
            work::spawn_blocking(move || {
                let (core, path, workers) = open()?;
                Ok::<_, io::Error>((app_state(core, path, initial_document, 0)?, workers))
            })
            .await
            .map_err(io::Error::other)?
        })
        .await
        .map_err(io::Error::other)??;
        let router = business_routes().with_state(state.clone());
        Ok(Self {
            owner_id: new_id(),
            owner_generation: new_id(),
            runtime,
            state,
            router,
            controlled_workers,
            settled_read: None,
            managed_save_ready: false,
            private_author_operation: None,
            admission: Arc::new(Mutex::new(Admission {
                open: true,
                issued: false,
                surfaces: BTreeMap::new(),
                author: None,
                requests: BTreeSet::new(),
                request_bytes: 0,
            })),
            native_work: work::Registry::default(),
            jobs,
            reply_budget: Arc::new(Semaphore::new(MAX_REPLY_BYTES)),
        })
    }

    pub fn issue_surface(&self) -> Result<NativeSurface, DispatchError> {
        if self.private_author_operation.is_some() {
            return Err(DispatchError::OperationUnavailable);
        }
        self.issue_surface_mode(false)
    }

    /// The trusted composition root chooses the original author surface
    /// before offering any other surface on this owner.
    pub fn issue_author_surface(&self) -> Result<NativeSurface, DispatchError> {
        if self.controlled_workers.is_none() && self.private_author_operation.is_none() {
            return Err(DispatchError::OperationUnavailable);
        }
        self.issue_surface_mode(true)
    }

    fn issue_surface_mode(&self, author: bool) -> Result<NativeSurface, DispatchError> {
        let mut admission = self
            .admission
            .lock()
            .map_err(|_| DispatchError::OwnerUnavailable)?;
        if !admission.open {
            return Err(DispatchError::HostClosing);
        }
        let author_initial = || {
            if self.private_author_operation.is_some() {
                author::private_initial(&self.state)
            } else {
                author::managed_initial(&self.state)
            }
        };
        if admission.author.is_some() || author && (admission.issued || !author_initial()) {
            return Err(DispatchError::OperationUnavailable);
        }
        if admission.surfaces.len() == MAX_SURFACES {
            return Err(DispatchError::RequestBusy);
        }
        let binding = Arc::new(SurfaceBinding {
            owner_id: self.owner_id.clone(),
            owner_generation: self.owner_generation.clone(),
            surface_id: new_id(),
            surface_epoch: new_id(),
        });
        admission
            .surfaces
            .insert(binding.surface_id.clone(), binding.clone());
        admission.issued = true;
        if author {
            admission.author = Some(author::AuthorSurface::default());
        }
        Ok(NativeSurface {
            binding,
            owner: Arc::downgrade(&self.admission),
        })
    }

    pub fn surface_contract<'a>(
        &self,
        surface: &'a NativeSurface,
    ) -> Result<SurfaceContract<'a>, DispatchError> {
        let admission = self
            .admission
            .lock()
            .map_err(|_| DispatchError::OwnerUnavailable)?;
        admission.admit_surface(&surface.binding)?;
        let author = admission.author.is_some();
        let controlled = self.controlled_for_surface(author);
        Ok(SurfaceContract {
            schema_version: WIRE_VERSION,
            binding: surface.binding(),
            calls: NATIVE_CALLS
                .iter()
                .filter_map(|&(kind, _)| self.offered_operation(kind, controlled, author).ok())
                .collect(),
        })
    }

    /// On a native runtime callback, first validate the opaque surface. Fixed
    /// call kind and exact binding are checked before decoding the business body.
    pub fn dispatch(
        &self,
        surface: &NativeSurface,
        original: &[u8],
    ) -> Result<NativeCall, DispatchError> {
        let author = {
            let admission = self
                .admission
                .lock()
                .map_err(|_| DispatchError::OwnerUnavailable)?;
            admission.admit_surface(&surface.binding)?;
            admission.author.is_some()
        };
        let envelope = decode_envelope(original, &surface.binding)?;
        let controlled = self.controlled_for_surface(author);
        let route = self.offered_operation(envelope.kind, controlled, author)?;
        let lease = self.reserve(surface, envelope.request_id, original.len())?;
        let method = match route.method {
            LocalMethod::Get => Method::GET,
            LocalMethod::Post => Method::POST,
        };
        let body = decode_body(&method, envelope.body_base64)?;
        let save_wire_digest =
            (author && envelope.kind == CallKind::Save).then(|| author::wire_digest(&body));
        let author_session = if author {
            author::business_session(envelope.kind, &body)?
        } else {
            None
        };
        let mut request = Request::builder()
            .method(method)
            .uri(route.path)
            .header(header::CONTENT_TYPE, "application/json")
            .extension(NativeBusinessRequest { controlled })
            .body(Body::from(body))
            .map_err(|_| DispatchError::OperationUnavailable)?;
        if let Some(workers) = &self.controlled_workers {
            request.extensions_mut().insert(workers.clone());
        }
        if let Some(scope) = self.settled_read {
            request.extensions_mut().insert(scope);
        }

        // Register under the same lock that closes admission. A request still
        // decoding when shutdown wins cannot reach the business handlers.
        let (active, opening) = {
            let mut admission = self
                .admission
                .lock()
                .map_err(|_| DispatchError::OwnerUnavailable)?;
            admission.admit_surface(&surface.binding)?;
            let opening = admission
                .author
                .as_mut()
                .map(|mode| mode.accept(envelope.kind, author_session.as_deref()))
                .transpose()?
                .unwrap_or(false);
            (Accepted::new(self.native_work.clone()), opening)
        };
        let author_request = author.then(|| {
            NativeAuthorRequest::new(
                &self.admission,
                &surface.binding,
                save_wire_digest,
                self.private_author_operation.clone(),
            )
        });
        if let Some(author_request) = &author_request {
            request.extensions_mut().insert(author_request.clone());
        }
        let router = self.router.clone();
        let reply_budget = self.reply_budget.clone();
        let binding = surface.binding.clone();
        let request_id = lease.request_id.clone();
        let work_lease = lease.clone();
        let task = work::spawn_owned(&self.runtime, self.jobs.clone(), async move {
            let result = execute(router, request, request_id, binding, reply_budget).await;
            if opening && let Some(author_request) = author_request {
                author_request.finished_opening();
            }
            drop(work_lease);
            active.finish();
            result
        });
        Ok(NativeCall {
            task,
            lease,
            surface: surface.binding.clone(),
            runtime: self.runtime.clone(),
        })
    }

    fn controlled_for_surface(&self, author: bool) -> bool {
        self.controlled_workers.is_some()
            || (cfg!(test) && author && self.private_author_operation.is_none())
    }

    fn offered_operation(
        &self,
        kind: CallKind,
        controlled: bool,
        author: bool,
    ) -> Result<SurfaceCall, DispatchError> {
        if self.settled_read.is_some_and(|scope| !scope.offers(kind)) {
            return Err(DispatchError::OperationUnavailable);
        }
        let profile = author.then_some(if self.private_author_operation.is_some() {
            author::Profile::PrivateSave
        } else if self.managed_save_ready {
            author::Profile::ManagedSave
        } else {
            author::Profile::Draft
        });
        surface_operation(kind, controlled, profile)
    }

    fn reserve(
        &self,
        surface: &NativeSurface,
        request_id: &str,
        bytes: usize,
    ) -> Result<Arc<RequestLease>, DispatchError> {
        let mut admission = self
            .admission
            .lock()
            .map_err(|_| DispatchError::OwnerUnavailable)?;
        admission.admit_surface(&surface.binding)?;
        if admission.requests.contains(request_id) {
            return Err(DispatchError::RequestAlreadyActive);
        }
        if admission.requests.len() == MAX_REQUESTS
            || bytes > MAX_WIRE_BYTES - admission.request_bytes
        {
            return Err(DispatchError::RequestBusy);
        }
        admission.requests.insert(request_id.into());
        admission.request_bytes += bytes;
        Ok(Arc::new(RequestLease {
            owner: self.admission.clone(),
            request_id: request_id.into(),
            bytes,
        }))
    }

    /// Retires this UI delivery capability; accepted Core work stays owned.
    pub fn retire_delivery(&self, surface: &NativeSurface) -> Result<(), DispatchError> {
        let mut admission = self
            .admission
            .lock()
            .map_err(|_| DispatchError::OwnerUnavailable)?;
        if !admission.recognizes(&surface.binding) {
            return Err(DispatchError::SurfaceUnavailable);
        }
        if admission.author.is_some() {
            return Err(DispatchError::OperationUnavailable);
        }
        admission.retire(&surface.binding);
        Ok(())
    }

    /// Stops admission and drains accepted work. This leaves the original Core
    /// owned and does not prove an input cut, an author close or Core release.
    pub async fn stop_admission_and_drain(&self) -> io::Result<()> {
        {
            let mut admission = self
                .admission
                .lock()
                .map_err(|_| io::Error::other(DispatchError::OwnerUnavailable))?;
            if admission.author.is_some() {
                return Err(io::Error::other(
                    "The author surface needs its original close proof",
                ));
            }
            admission.open = false;
        }
        let native = self.native_work.drain().await;
        close_jobs(&self.state, || self.jobs.mark_failed());
        native.and(self.jobs.drain().await)
    }
}

/// Added only after authenticating a trusted, issued native surface.
#[derive(Clone, Copy)]
pub(crate) struct NativeBusinessRequest {
    pub(crate) controlled: bool,
}

/// The original App owner admitted a settled read surface.
#[derive(Clone, Copy)]
pub(crate) struct NativeSettledReadRequest {
    original_open: bool,
}

impl NativeSettledReadRequest {
    fn offers(self, kind: CallKind) -> bool {
        kind == CallKind::Capabilities || self.original_open && kind == CallKind::Open
    }
}

impl NativeBusinessRequest {
    pub(crate) fn permits_settlement(self, request_kind: &str) -> bool {
        self.controlled
            && NATIVE_CALLS.iter().any(|&(kind, _)| {
                kind.fence_kind() == Some(request_kind)
                    && surface_operation(kind, self.controlled, None).is_ok()
            })
    }

    pub(crate) fn creation_operation_id(
        native: bool,
        provided: Option<String>,
    ) -> Result<String, crate::ApiError> {
        match (native, provided) {
            (_, Some(original)) => Ok(original),
            (false, None) => Ok(new_id()),
            (true, None) => Err(crate::ApiError::bad(
                weftext_messages::UiMessage::error_creation_operation_id_required(),
            )),
        }
    }
}

struct RequestLease {
    owner: Arc<Mutex<Admission>>,
    request_id: String,
    bytes: usize,
}

impl Drop for RequestLease {
    fn drop(&mut self) {
        if let Ok(mut admission) = self.owner.lock() {
            admission.requests.remove(&self.request_id);
            admission.request_bytes -= self.bytes;
        }
    }
}

struct Accepted {
    registry: work::Registry,
    execution: Option<work::Permit>,
}

impl Accepted {
    fn new(registry: work::Registry) -> Self {
        let execution = Some(registry.enter());
        Self {
            registry,
            execution,
        }
    }

    fn finish(mut self) {
        self.execution.take();
    }
}

impl Drop for Accepted {
    fn drop(&mut self) {
        if self.execution.is_some() {
            self.registry.mark_failed();
        }
    }
}

pub struct NativeCall {
    task: JoinHandle<Result<ReplyBytes, DispatchError>>,
    lease: Arc<RequestLease>,
    surface: Arc<SurfaceBinding>,
    runtime: Handle,
}

impl NativeCall {
    /// Observe accepted work on its original owner runtime. Adapters with foreign
    /// callbacks can give the observer its own drop handling if delivery is lost.
    pub fn observe_reply(
        self,
        deliver: impl FnOnce(Result<NativeReply, DispatchError>) + Send + 'static,
    ) {
        drop(self.runtime.clone().spawn(async move {
            deliver(self.reply().await);
        }));
    }

    /// Dropping the observer detaches delivery and leaves the original task
    /// running. A successful return is still fenced by the adapter's platform
    /// surface before it sends any reply back to the renderer.
    pub async fn reply(self) -> Result<NativeReply, DispatchError> {
        let result = self.task.await;
        if !self
            .lease
            .owner
            .lock()
            .map_err(|_| DispatchError::ResultUnknown)?
            .recognizes(&self.surface)
        {
            return Err(DispatchError::SurfaceUnavailable);
        }
        Ok(NativeReply {
            output: result.map_err(|_| DispatchError::ResultUnknown)??,
            _request: self.lease,
        })
    }
}

/// The exact encoded response remains counted until the adapter releases it.
pub struct NativeReply {
    output: ReplyBytes,
    _request: Arc<RequestLease>,
}

struct ReplyBytes {
    bytes: Vec<u8>,
    _credit: OwnedSemaphorePermit,
}

impl NativeReply {
    pub fn as_bytes(&self) -> &[u8] {
        &self.output.bytes
    }
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct Envelope<'a> {
    schema_version: u32,
    request_id: &'a str,
    owner_id: &'a str,
    owner_generation: &'a str,
    surface_id: &'a str,
    surface_epoch: &'a str,
    kind: CallKind,
    body_base64: &'a str,
}

fn decode_envelope<'a>(
    bytes: &'a [u8],
    binding: &SurfaceBinding,
) -> Result<Envelope<'a>, DispatchError> {
    if bytes.len() > MAX_WIRE_BYTES
        || bytes.iter().find(|byte| !byte.is_ascii_whitespace()) != Some(&b'{')
    {
        return Err(DispatchError::EnvelopeInvalid);
    }
    let envelope: Envelope<'_> =
        serde_json::from_slice(bytes).map_err(|_| DispatchError::EnvelopeInvalid)?;
    if envelope.schema_version != WIRE_VERSION
        || !crate::broker::canonical_uuid(envelope.request_id)
    {
        return Err(DispatchError::EnvelopeInvalid);
    }
    if envelope.owner_id != binding.owner_id
        || envelope.owner_generation != binding.owner_generation
        || envelope.surface_id != binding.surface_id
        || envelope.surface_epoch != binding.surface_epoch
    {
        return Err(DispatchError::SurfaceUnavailable);
    }
    Ok(envelope)
}

fn decode_body(method: &Method, encoded: &str) -> Result<Vec<u8>, DispatchError> {
    if *method == Method::GET && !encoded.is_empty() {
        return Err(DispatchError::EnvelopeInvalid);
    }
    STANDARD
        .decode(encoded)
        .map_err(|_| DispatchError::EnvelopeInvalid)
}

fn surface_operation(
    kind: CallKind,
    controlled: bool,
    author: Option<author::Profile>,
) -> Result<SurfaceCall, DispatchError> {
    if author.is_some_and(|profile| !profile.offers(kind))
        || !NATIVE_CALLS
            .iter()
            .any(|&(candidate, scope)| candidate == kind && scope.admits(controlled, author))
    {
        return Err(DispatchError::OperationUnavailable);
    }
    let (method, path) = kind
        .native_local_route()
        .ok_or(DispatchError::OperationUnavailable)?;
    Ok(SurfaceCall { kind, method, path })
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Reply<'a> {
    schema_version: u32,
    request_id: &'a str,
    #[serde(flatten)]
    binding: &'a SurfaceBinding,
    status: u16,
    content_type: Option<&'a str>,
    #[serde(rename = "bodyBase64", serialize_with = "serialize_reply_body")]
    body: &'a [u8],
}

fn serialize_reply_body<S: Serializer>(body: &[u8], serializer: S) -> Result<S::Ok, S::Error> {
    serializer.collect_str(&Base64Display::new(body, &STANDARD))
}

async fn execute(
    mut router: Router,
    request: Request<Body>,
    request_id: String,
    binding: Arc<SurfaceBinding>,
    budget: Arc<Semaphore>,
) -> Result<ReplyBytes, DispatchError> {
    let (parts, body) = router
        .call(request)
        .await
        .unwrap_or_else(|impossible: std::convert::Infallible| match impossible {})
        .into_parts();
    drop(router);
    let media = parts
        .headers
        .get(header::CONTENT_TYPE)
        .map(|value| value.to_str())
        .transpose()
        .map_err(|_| DispatchError::ResultUnknown)?;
    if media.is_some_and(|value| value.len() > 256) {
        return Err(DispatchError::ResultUnknown);
    }
    let raw_limit = match body.size_hint().upper() {
        Some(limit) if limit <= MAX_RAW_REPLY as u64 => limit as usize,
        Some(_) => return Err(DispatchError::ResultUnknown),
        None => MAX_RAW_REPLY,
    };
    let credit = (REPLY_OVERHEAD + raw_limit.div_ceil(3) * 4) as u32;
    let credit = budget
        .try_acquire_many_owned(credit)
        .map_err(|_| DispatchError::ResultUnknown)?;
    let body = to_bytes(body, raw_limit)
        .await
        .map_err(|_| DispatchError::ResultUnknown)?;
    let reply = Reply {
        schema_version: WIRE_VERSION,
        request_id: &request_id,
        binding: &binding,
        status: parts.status.as_u16(),
        content_type: media,
        body: &body,
    };
    // Encode into the final JSON without a separate whole-body base64 String.
    let mut bytes = Vec::with_capacity(REPLY_OVERHEAD + body.len().div_ceil(3) * 4);
    serde_json::to_writer(&mut bytes, &reply).map_err(|_| DispatchError::ResultUnknown)?;
    if bytes.len() > credit.num_permits() {
        return Err(DispatchError::ResultUnknown);
    }
    Ok(ReplyBytes {
        bytes,
        _credit: credit,
    })
}

#[cfg(test)]
mod tests;
