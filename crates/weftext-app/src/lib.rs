use axum::{
    Json, Router,
    body::Body,
    extract::{DefaultBodyLimit, FromRequest, Request, State},
    http::{HeaderValue, StatusCode, header},
    middleware::{self, Next},
    response::{IntoResponse, Response},
    routing::{get, post},
};
use include_dir::{Dir, include_dir};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use std::{
    collections::HashMap,
    path::PathBuf,
    sync::{Arc, Mutex},
    time::Duration,
};
use tokio::{
    io::{AsyncReadExt, AsyncWriteExt},
    sync::OwnedSemaphorePermit,
    task::JoinHandle,
};
use weftext_core::{Core, CoreError, SaveAsRequest, SaveRequest};
use weftext_messages::{DiagnosticOrigin, ErrorDescription, RawDiagnostic, UiMessage};
#[cfg(test)]
mod error_contract_tests;

pub mod frozen_worker;

#[cfg(test)]
trait CoreTestFixture {
    /// Seed one current author cut in a fresh fixture Session.
    fn persist_draft_fixture(
        &mut self,
        session_id: &str,
        base_id: &str,
        source: &str,
    ) -> weftext_core::Result<()>;
    fn create_note_fixture(
        &mut self,
        root: impl AsRef<std::path::Path>,
        parent: impl AsRef<std::path::Path>,
        name: &str,
    ) -> weftext_core::Result<weftext_core::OpenedDocument>;
}
#[cfg(test)]
impl CoreTestFixture for Core {
    fn persist_draft_fixture(
        &mut self,
        session_id: &str,
        base_id: &str,
        source: &str,
    ) -> weftext_core::Result<()> {
        self.persist_draft_ordered(weftext_core::DraftInputRequest {
            session_id: session_id.into(),
            base_id: Some(base_id.into()),
            source: source.into(),
            input_revision: 1,
            input_id: uuid::Uuid::new_v4().to_string(),
            retained_base_source: None,
        })
        .map(|_| ())
    }
    fn create_note_fixture(
        &mut self,
        root: impl AsRef<std::path::Path>,
        parent: impl AsRef<std::path::Path>,
        name: &str,
    ) -> weftext_core::Result<weftext_core::OpenedDocument> {
        let receipt = self.create_note(root.as_ref(), parent, name)?;
        self.open(
            std::path::Path::new(&receipt.path).join(format!("{name}.typ")),
            Some(root.as_ref().to_path_buf()),
        )
    }
}

#[cfg(windows)]
mod artifact_catalog;
mod bibliography_import_api;
mod broker;
mod builtin_module_api;
mod capture_api;
mod citation_api;
pub mod cli;
pub mod client_protocol;
mod compiler_worker;
mod data_api;
mod desktop_api;
mod draft_lane;
mod embedded_output;
mod embedded_query_api;
mod export_api;
mod export_conversions;
mod history_api;
#[cfg(windows)]
mod host_contract;
mod host_environment;
#[cfg(windows)]
mod host_paths;
#[cfg(windows)]
mod host_state;
mod hosted;
#[cfg(windows)]
mod hosted_owner;
mod http_lifetime;
mod knowledge_api;
pub mod launch;
mod legacy_office;
pub mod local_client;
pub mod local_service;
mod media_api;
#[cfg(windows)]
mod native;
pub mod native_assets;
mod navigation_api;
mod owned_process;
mod processing_api;
mod query_product_worker;
mod query_runs;
mod readonly_evidence;
mod recognition_api;
mod request_json;
pub(crate) use request_json::RequestJson;
mod client_preferences_api;
mod remote_sync;
mod sync_api;
mod sync_wire;
mod work;
mod worker_failure;
mod writing_api;

static ASSETS: Dir<'_> = include_dir!("$CARGO_MANIFEST_DIR/../../app/dist");

#[derive(Clone)]
struct AppState {
    core: Arc<Mutex<Core>>,
    draft_lane: draft_lane::DraftLane,
    token: Arc<str>,
    port: u16,
    locations: Arc<Mutex<HashMap<String, Location>>>,
    renders: Arc<Mutex<HashMap<String, RenderCache>>>,
    editor_versions: Arc<Mutex<HashMap<String, writing_api::EditorVersion>>>,
    exports: Arc<Mutex<export_api::ExportStore>>,
    render_gate: Arc<tokio::sync::Semaphore>,
    native_status: Arc<Mutex<desktop_api::HostStatus>>,
    sync_remote: Arc<Mutex<remote_sync::Store>>,
    // Route and middleware state clones share the immutable launch locator;
    // bootstrap still reopens its original identity and current Draft.
    initial: Option<Arc<Value>>,
}

#[derive(Clone)]
struct Location {
    path: PathBuf,
    root: PathBuf,
}
#[derive(Debug, Clone, Copy)]
pub(crate) enum LocationError {
    Unavailable,
    Expired,
}
impl LocationError {
    pub(crate) fn into_core(self, code: &str) -> CoreError {
        CoreError::new(
            code,
            match self {
                Self::Unavailable => UiMessage::error_file_session_unavailable(),
                Self::Expired => UiMessage::error_file_session_expired(),
            },
        )
    }
}
impl From<LocationError> for ApiError {
    fn from(error: LocationError) -> Self {
        match error {
            LocationError::Unavailable => {
                Self::internal(UiMessage::error_file_session_unavailable())
            }
            LocationError::Expired => Self::bad(UiMessage::error_file_session_expired()),
        }
    }
}
#[derive(Clone)]
struct RenderCache {
    source: String,
    serial: u64,
    output: Value,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct ApiError {
    #[serde(skip)]
    status: StatusCode,
    code: String,
    #[serde(skip)]
    private_worker_failure: Option<Arc<worker_failure::WorkerFailure>>,
    #[serde(flatten)]
    description: Box<ErrorDescription>,
    #[serde(skip_serializing_if = "Option::is_none")]
    details: Option<Box<ApiErrorDetails>>,
}
impl std::ops::Deref for ApiError {
    type Target = ErrorDescription;
    fn deref(&self) -> &Self::Target {
        &self.description
    }
}
impl std::ops::DerefMut for ApiError {
    fn deref_mut(&mut self) -> &mut Self::Target {
        &mut self.description
    }
}
#[derive(Debug, Clone, Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
enum ApiErrorDetails {
    Core {
        #[serde(flatten)]
        error: CoreError,
    },
    CurrentSource {
        #[serde(rename = "currentSource")]
        current_source: String,
    },
    SchemaSource {
        source: String,
        #[serde(rename = "roleRef")]
        role_ref: Option<String>,
        revision: Option<String>,
        cause: Box<ApiError>,
    },
    OriginalOperation {
        fact: Value,
        cause: Box<ApiError>,
    },
    EngineDiagnostics {
        diagnostics: Vec<weftext_engine::Diagnostic>,
    },
    CommittedReceipt {
        receipt: weftext_core::OperationReceipt,
        cause: Box<ApiError>,
    },
    SourcePreserved {
        serial: u64,
        #[serde(rename = "sourcePreserved")]
        source_preserved: bool,
        cause: Box<ApiError>,
    },
}
impl ApiError {
    fn new(status: StatusCode, code: &str, description: impl Into<ErrorDescription>) -> Self {
        let description = description.into();
        Self {
            status,
            code: code.into(),
            description: Box::new(description),
            details: None,
            private_worker_failure: None,
        }
    }
    fn bad(description: impl Into<ErrorDescription>) -> Self {
        Self::new(StatusCode::BAD_REQUEST, "invalid_request", description)
    }
    fn internal(description: impl Into<ErrorDescription>) -> Self {
        Self::new(StatusCode::INTERNAL_SERVER_ERROR, "internal", description)
    }
    fn diagnostic(mut self, origin: DiagnosticOrigin, text: impl Into<String>) -> Self {
        self.diagnostics.push(RawDiagnostic {
            origin,
            text: text.into(),
        });
        self
    }
    fn from_data(status: StatusCode, code: &str, error: weftext_data::DataError) -> Self {
        let mut error = Self::from(CoreError::from_data(code, error));
        error.status = status;
        error
    }
    fn from_engine(status: StatusCode, code: &str, error: weftext_engine::EngineError) -> Self {
        let mut error = Self::from(CoreError::from_engine(code, error));
        error.status = status;
        error
    }
    fn from_product(
        status: StatusCode,
        code: &str,
        source_code: Option<String>,
        description: ErrorDescription,
        diagnostics: Vec<ErrorDescription>,
    ) -> Self {
        let mut error = Self::from(CoreError::from_product(
            code,
            source_code,
            description,
            diagnostics,
        ));
        error.status = status;
        error
    }
    fn from_core_parts(
        status: StatusCode,
        code: &str,
        description: ErrorDescription,
        details: Option<weftext_core::CoreErrorDetails>,
    ) -> Self {
        let mut core = CoreError::new(code, description);
        core.details = details;
        let mut error = Self::from(core);
        error.status = status;
        error
    }
    fn committed_receipt(
        mut self,
        receipt: weftext_core::OperationReceipt,
        cause: ApiError,
    ) -> Self {
        let original = ErrorDescription {
            explanation: cause.explanation.clone(),
            diagnostics: cause.diagnostics.clone(),
            causes: cause.causes.clone(),
        };
        let description = ErrorDescription::new(self.explanation.clone());
        if let Ok(description) = description.try_caused_by(cause.code.clone(), original) {
            self.causes = description.causes;
        }
        // The complete typed failure remains here even when the causal-chain budget is full.
        self.details = Some(Box::new(ApiErrorDetails::CommittedReceipt {
            receipt,
            cause: Box::new(cause),
        }));
        self
    }
    fn inherit_worker_failure_from(mut self, original: &Self) -> Self {
        self.private_worker_failure = original.private_worker_failure.clone();
        self
    }
    fn worker_failure(failure: worker_failure::WorkerFailure) -> Self {
        let mut error = Self::worker_failure_summary(&failure);
        error.private_worker_failure = Some(Arc::new(failure));
        error
    }
    fn worker_failure_summary(failure: &worker_failure::WorkerFailure) -> Self {
        use worker_failure::Kind;
        let (status, code, message) = if !failure.cleanup_confirmed {
            let _ = crate::query_runs::CURRENT.try_with(|run| run.jobs.mark_failed());
            (
                StatusCode::INTERNAL_SERVER_ERROR,
                "compiler_exit_unknown",
                UiMessage::error_api_worker_process_exit_unknown(),
            )
        } else {
            match failure.kind {
                Kind::InputBudget => (
                    StatusCode::PAYLOAD_TOO_LARGE,
                    "compiler_input_budget",
                    UiMessage::error_api_worker_input_budget(),
                ),
                Kind::Deadline => (
                    StatusCode::REQUEST_TIMEOUT,
                    "compile_timeout",
                    UiMessage::error_api_worker_deadline(),
                ),
                Kind::Cancelled => (
                    StatusCode::CONFLICT,
                    "compiler_cancelled",
                    UiMessage::error_api_worker_cancelled(),
                ),
                Kind::NonzeroExit => (
                    StatusCode::UNPROCESSABLE_ENTITY,
                    "compiler_failed",
                    weftext_messages::UiMessage::error_api_worker_nonzero_exit(),
                ),
                Kind::StdoutBudget | Kind::StderrBudget => (
                    StatusCode::PAYLOAD_TOO_LARGE,
                    "compiler_output_budget",
                    weftext_messages::UiMessage::error_api_worker_stream_budget(),
                ),
                Kind::OutputRejected => (
                    StatusCode::BAD_GATEWAY,
                    "compiler_output_invalid",
                    weftext_messages::UiMessage::error_api_worker_output_rejected(),
                ),
                Kind::SupervisionLost => (
                    StatusCode::INTERNAL_SERVER_ERROR,
                    "compiler_supervisor_unknown",
                    weftext_messages::UiMessage::error_api_worker_supervision_lost(),
                ),
                Kind::Setup => (
                    StatusCode::SERVICE_UNAVAILABLE,
                    "compiler_unavailable",
                    weftext_messages::UiMessage::error_api_worker_setup_failed(),
                ),
                Kind::InputEncoding => (
                    StatusCode::BAD_REQUEST,
                    "compiler_input_invalid",
                    weftext_messages::UiMessage::error_api_worker_input_encoding(),
                ),
                Kind::InputIo | Kind::StdoutIo | Kind::StderrIo | Kind::Wait => (
                    StatusCode::BAD_GATEWAY,
                    "compiler_transport_failed",
                    weftext_messages::UiMessage::error_api_worker_transport_failed(),
                ),
            }
        };
        Self::new(status, code, message)
    }
}
impl std::fmt::Display for ApiError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "{}: {:?}", self.code, self.explanation)
    }
}
impl std::error::Error for ApiError {
    fn source(&self) -> Option<&(dyn std::error::Error + 'static)> {
        self.private_worker_failure
            .as_deref()
            .map(|failure| failure as &dyn std::error::Error)
    }
}
impl From<CoreError> for ApiError {
    fn from(error: CoreError) -> Self {
        Self {
            status: StatusCode::CONFLICT,
            code: error.code.clone(),
            description: error.description.clone(),
            details: Some(Box::new(ApiErrorDetails::Core { error })),
            private_worker_failure: None,
        }
    }
}
impl From<ErrorDescription> for ApiError {
    fn from(description: ErrorDescription) -> Self {
        Self::internal(description)
    }
}
impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        (self.status, Json(json!({"error":self}))).into_response()
    }
}
type ApiResult = Result<Json<Value>, ApiError>;

async fn core_call<T, F>(state: &AppState, f: F) -> Result<T, ApiError>
where
    T: Send + 'static,
    F: FnOnce(&mut Core) -> Result<T, CoreError> + Send + 'static,
{
    let core = state.core.clone();
    crate::work::spawn_blocking(move || {
        let mut core = core
            .lock()
            .map_err(|_| ApiError::internal(UiMessage::error_file_service_unavailable()))?;
        f(&mut core).map_err(ApiError::from)
    })
    .await
    .map_err(|_| ApiError::internal(UiMessage::error_file_service_incomplete()))?
}
fn value<T: Serialize>(v: T) -> Result<Value, ApiError> {
    serde_json::to_value(v)
        .map_err(|_| ApiError::internal(UiMessage::error_response_encoding_failed()))
}
fn document_location(document: &Value) -> Result<(String, Location), ErrorDescription> {
    let id = document["sessionId"]
        .as_str()
        .ok_or_else(|| ErrorDescription::new(UiMessage::error_file_session_missing()))?;
    let path = document["path"]
        .as_str()
        .ok_or_else(|| ErrorDescription::new(UiMessage::error_file_path_missing()))?;
    let root = document["root"]
        .as_str()
        .ok_or_else(|| ErrorDescription::new(UiMessage::error_dependency_root_missing()))?;
    Ok((
        id.to_owned(),
        Location {
            path: path.into(),
            root: root.into(),
        },
    ))
}

fn register_session_location(
    state: &AppState,
    core: &Core,
    id: String,
    location: Location,
) -> Result<(), CoreError> {
    // Core stays locked through publication and through close/forget. Other
    // projection operations take only locations -> editor_versions -> renders.
    core.check_session_projection(&id, &location.path, &location.root)?;
    state
        .locations
        .lock()
        .map_err(|_| {
            CoreError::new(
                "sessionProjectionUnavailable",
                UiMessage::error_file_session_unavailable(),
            )
        })?
        .insert(id, location);
    Ok(())
}

fn remember_with_core(state: &AppState, core: &Core, document: &Value) -> Result<(), CoreError> {
    let (id, location) = document_location(document)
        .map_err(|error| CoreError::new("sessionProjectionUnavailable", error))?;
    register_session_location(state, core, id, location)
}

async fn remember(state: &AppState, document: &Value) -> Result<(), ApiError> {
    let (id, location) = document_location(document)?;
    let app = state.clone();
    core_call(state, move |core| {
        register_session_location(&app, core, id, location)
    })
    .await
}
fn location(state: &AppState, id: &str) -> Result<Location, LocationError> {
    with_session_location(state, id, Location::clone)
}

fn with_session_location<T>(
    state: &AppState,
    id: &str,
    use_location: impl FnOnce(&Location) -> T,
) -> Result<T, LocationError> {
    let locations = state
        .locations
        .lock()
        .map_err(|_| LocationError::Unavailable)?;
    let location = locations.get(id).ok_or(LocationError::Expired)?;
    Ok(use_location(location))
}
/// Disposable projections have exactly the same Session coordinate. This does
/// not delete its persisted author Draft or original-operation recovery facts.
fn forget_session_projection(state: &AppState, session_id: &str) -> Result<(), ApiError> {
    let mut locations = state.locations.lock().map_err(|_| {
        ApiError::internal(UiMessage::error_api_lib_session_locations_are_unavailable())
    })?;
    locations.remove(session_id);
    state
        .editor_versions
        .lock()
        .map_err(|_| {
            ApiError::internal(
                UiMessage::error_api_lib_session_editor_projections_are_unavailable(),
            )
        })?
        .remove(session_id);
    state
        .renders
        .lock()
        .map_err(|_| {
            ApiError::internal(
                UiMessage::error_api_lib_session_render_projections_are_unavailable(),
            )
        })?
        .remove(session_id);
    Ok(())
}

async fn boundary(State(state): State<AppState>, request: Request, next: Next) -> Response {
    let host = request
        .headers()
        .get(header::HOST)
        .and_then(|h| h.to_str().ok())
        .unwrap_or("");
    if host != format!("127.0.0.1:{}", state.port) && host != format!("localhost:{}", state.port) {
        return ApiError::new(
            StatusCode::FORBIDDEN,
            "host",
            UiMessage::error_host_address_disallowed(),
        )
        .into_response();
    }
    if request.uri().path().starts_with("/api/") {
        let token = request
            .headers()
            .get("x-weftext-token")
            .and_then(|h| h.to_str().ok())
            .unwrap_or("");
        let origin = request
            .headers()
            .get(header::ORIGIN)
            .and_then(|h| h.to_str().ok());
        if token != state.token.as_ref() || origin.is_some_and(|o| o != format!("http://{host}")) {
            return ApiError::new(
                StatusCode::FORBIDDEN,
                "session_token",
                UiMessage::error_local_session_invalid(),
            )
            .into_response();
        }
    }
    let mut response = next.run(request).await;
    let headers = response.headers_mut();
    headers.insert(header::CACHE_CONTROL, HeaderValue::from_static("no-store"));
    headers.insert(
        "x-content-type-options",
        HeaderValue::from_static("nosniff"),
    );
    headers.insert("referrer-policy", HeaderValue::from_static("no-referrer"));
    headers.insert(
        "cross-origin-opener-policy",
        HeaderValue::from_static("same-origin"),
    );
    headers.insert("content-security-policy", HeaderValue::from_static("default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; font-src 'self' data:; connect-src 'self'; worker-src 'self' blob:; frame-src blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"));
    response
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct PathRequest {
    path: String,
}
#[derive(Deserialize)]
#[serde(untagged)]
enum OpenRequest {
    Session(ReopenSessionRequest),
    Path(OpenPathRequest),
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct ReopenSessionRequest {
    session_id: String,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct OpenPathRequest {
    path: String,
    root: Option<PathBuf>,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct CreateLibraryRequest {
    path: String,
    operation_id: Option<String>,
    #[serde(default)]
    options: weftext_core::LibraryCreateOptions,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct CreateNote {
    extracted_markup: Option<String>,
    root: String,
    parent: String,
    name: String,
    operation_id: Option<String>,
}
type DraftRequest = weftext_core::DraftInputRequest;
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct RenderRequest {
    session_id: String,
    source: String,
    serial: u64,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct ProposalPreviewRequest {
    session_id: String,
    source: String,
    serial: u64,
    proposal_source: String,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct EditRequest {
    session_id: String,
    source: String,
    serial: u64,
    node_key: String,
    text: String,
    kind: Option<String>,
    level: Option<u8>,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct RecoveryRequest {
    operation_id: String,
    action: String,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct OperationRequest {
    operation_id: String,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct DraftResolution {
    session_id: String,
    action: String,
    source: Option<String>,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct LinkRequest {
    session_id: String,
    target: String,
}

async fn bootstrap(
    State(state): State<AppState>,
    native: Option<axum::Extension<local_service::native::NativeBusinessRequest>>,
    author: Option<axum::Extension<local_service::native::NativeAuthorRequest>>,
    #[cfg(any(
        all(target_os = "android", feature = "android-settled-read"),
        all(
            any(target_os = "macos", target_os = "ios"),
            feature = "apple-settled-read"
        )
    ))]
    settled: Option<axum::Extension<local_service::native::NativeSettledReadRequest>>,
) -> ApiResult {
    #[cfg(any(
        all(target_os = "android", feature = "android-settled-read"),
        all(
            any(target_os = "macos", target_os = "ios"),
            feature = "apple-settled-read"
        )
    ))]
    if settled.is_some() {
        core_call(&state, |core| core.verify_settled_profile()).await?;
        return Ok(bootstrap_reply(None, None, Vec::new(), false, false));
    }
    // The launch document is a locator, never a reusable source/Draft snapshot.
    // A browser reload must observe Core's current original identity and Draft.
    let launch = state.initial.clone();
    let private_author = author
        .as_ref()
        .is_some_and(|request| request.is_private_probe());
    let (recovery, reopened) = core_call(&state, move |core| {
        let recovery = core.recoveries()?;
        let reopened = launch.as_ref().map(|original| {
            let root = original["root"].as_str().ok_or_else(|| {
                CoreError::new(
                    "initialUnavailable",
                    UiMessage::error_api_launch_root_unavailable(),
                )
            })?;
            if let (Some(workspace), Some(node)) = (
                original["workspaceId"].as_str(),
                original["nodeId"].as_str(),
            ) {
                data_api::open_live_entity(
                    core,
                    root,
                    &format!("weftext-node://{workspace}/{node}"),
                )
            } else {
                let session_id = original["sessionId"].as_str().ok_or_else(|| {
                    CoreError::new(
                        "initialUnavailable",
                        UiMessage::error_api_launch_session_unavailable(),
                    )
                })?;
                core.reopen_local_session(session_id)
            }
        });
        Ok((recovery, reopened))
    })
    .await?;
    let (initial, initial_error) = match reopened {
        Some(Ok(document)) => {
            let document = value(document)?;
            remember(&state, &document).await?;
            if let Some(axum::Extension(author)) = author {
                author
                    .opened(&document)
                    .map_err(|_| ApiError::internal(UiMessage::error_file_service_incomplete()))?;
            }
            (Some(document), None)
        }
        Some(Err(error)) => (
            None,
            Some(value(ApiError::from(
                CoreError::new(
                    "initialUnavailable",
                    UiMessage::error_api_launch_document_unavailable(),
                )
                .caused_by(error),
            ))?),
        ),
        None => (None, None),
    };
    let has_initial = initial.is_some();
    let mut reply = bootstrap_reply(
        initial,
        initial_error,
        recovery,
        !private_author && !native.is_some_and(|axum::Extension(request)| request.controlled),
        !private_author,
    );
    if private_author {
        reply.0["capabilities"]["sourceEditing"] = json!(has_initial);
    }
    Ok(reply)
}

fn bootstrap_reply(
    initial: Option<Value>,
    initial_error: Option<Value>,
    recovery: Vec<weftext_core::RecoveryInfo>,
    ordinary_files: bool,
    full_capabilities: bool,
) -> Json<Value> {
    Json(
        json!({"version":env!("CARGO_PKG_VERSION"),"platform":std::env::consts::OS,
        "initialDocument":initial,"initialDocumentError":initial_error,"recoveries":recovery,
        "capabilities":{"ordinaryFiles":ordinary_files,
        "folderNodes":full_capabilities,"sourceEditing":full_capabilities,
        "boundedRichEditing":full_capabilities,"nativeTypst":full_capabilities,"serverSync":false,"officeExport":full_capabilities,
        "localNoteTimeline":full_capabilities,"embeddedQueryViews":full_capabilities}}),
    )
}
async fn open(
    State(state): State<AppState>,
    #[cfg(all(target_os = "android", feature = "android-settled-read"))] settled: Option<
        axum::Extension<local_service::native::NativeSettledReadRequest>,
    >,
    RequestJson(req): RequestJson<OpenRequest>,
) -> ApiResult {
    let doc = value(
        core_call(&state, move |c| match req {
            #[cfg(all(target_os = "android", feature = "android-settled-read"))]
            OpenRequest::Session(_) if settled.is_some() => Err(CoreError::new(
                "outsideRoot",
                UiMessage::error_source_outside_selected_root(),
            )),
            OpenRequest::Session(req) => c.reopen_local_session(&req.session_id),
            OpenRequest::Path(req) => c.open(req.path, req.root),
        })
        .await?,
    )?;
    remember(&state, &doc).await?;
    Ok(Json(doc))
}
async fn inventory(
    State(state): State<AppState>,
    RequestJson(req): RequestJson<PathRequest>,
) -> ApiResult {
    Ok(Json(value(
        core_call(&state, move |c| c.inventory(req.path)).await?,
    )?))
}
async fn library_creation_defaults() -> ApiResult {
    let source = weftext_engine::DEFAULT_LIBRARY_STYLE;
    let inspection = weftext_engine::inspect_library_style(source);
    Ok(Json(
        json!({"source":source,"sourceHash":inspection.source_hash,"controls":inspection.controls,"rootPresets":weftext_core::root_query_presets()}),
    ))
}
async fn create_library(
    State(state): State<AppState>,
    native: Option<axum::Extension<local_service::native::NativeBusinessRequest>>,
    RequestJson(req): RequestJson<CreateLibraryRequest>,
) -> ApiResult {
    let operation_id = local_service::native::NativeBusinessRequest::creation_operation_id(
        native.is_some(),
        req.operation_id,
    )?;
    let receipt = core_call(&state, move |c| {
        c.create_library_with_options_and_id(req.path, req.options, &operation_id)
    })
    .await?;
    library_creation_output(&state, receipt).await.map(Json)
}
pub(crate) async fn library_creation_output(
    state: &AppState,
    receipt: weftext_core::LibraryInfo,
) -> Result<Value, ApiError> {
    let id = receipt.operation_id.clone();
    let mut output = value(&receipt)?;
    let delivery = core_call(state, move |core| core.reopen_local_library_creation(&id)).await;
    let delivered = async {
        let (library, document) = delivery?;
        output["library"] = value(library)?;
        if let Some(document) = document {
            let document = value(document)?;
            remember(state, &document).await?;
            output["rootDocument"] = document;
        }
        Ok::<(), ApiError>(())
    }
    .await;
    if let Err(error) = delivered {
        output["deliveryError"] = json!(error);
    }
    Ok(output)
}
async fn cancel_library_creation(
    State(state): State<AppState>,
    RequestJson(req): RequestJson<CreateLibraryRequest>,
) -> ApiResult {
    let operation_id = req
        .operation_id
        .ok_or_else(|| ApiError::bad(UiMessage::error_creation_operation_id_required()))?;
    Ok(Json(value(
        core_call(&state, move |c| {
            c.cancel_library_creation_with_options_and_id(req.path, req.options, &operation_id)
        })
        .await?,
    )?))
}
async fn create_note(
    State(state): State<AppState>,
    native: Option<axum::Extension<local_service::native::NativeBusinessRequest>>,
    RequestJson(req): RequestJson<CreateNote>,
) -> ApiResult {
    let id = local_service::native::NativeBusinessRequest::creation_operation_id(
        native.is_some(),
        req.operation_id,
    )?;
    let (preview, receipt) = core_call(&state, move |c| {
        let receipt = if let Some(markup) = req.extracted_markup {
            let title = weftext_engine::encode_literal(&req.name)
                .map_err(|e| CoreError::from_engine("invalidName", e))?;
            let preview = c.prepare_operation(weftext_core::OperationRequest {
                operation_id: id.clone(),
                root: req.root,
                intent: weftext_core::OperationIntent::NewNode {
                    parent: req.parent,
                    name: req.name,
                    source: Some(format!(
                        "#set document(title: [{title}])\n#title()\n\n{markup}\n"
                    )),
                },
            })?;
            c.execute_operation(&id, &preview.plan_id)?
        } else {
            c.create_note_with_id(req.root, req.parent, &req.name, &id)?
        };
        Ok((c.operation_details(&id)?, receipt))
    })
    .await?;
    knowledge_api::operation_output(&state, preview, receipt, None)
        .await
        .map(Json)
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct FrozenSaveRequest {
    session_id: String,
    base_id: String,
    source: String,
    operation_id: String,
    input_revision: Option<u64>,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct FrozenSaveAsRequest {
    session_id: String,
    path: String,
    source: String,
    operation_id: String,
    input_revision: Option<u64>,
}
async fn save(
    State(state): State<AppState>,
    author: Option<axum::Extension<local_service::native::NativeAuthorRequest>>,
    RequestJson(req): RequestJson<FrozenSaveRequest>,
) -> ApiResult {
    let id = req.operation_id.clone();
    let session = req.session_id.clone();
    let input_revision = req.input_revision;
    let managed_author = author
        .as_ref()
        .is_some_and(|request| !request.is_private_probe());
    if author.is_some() && input_revision.is_none() {
        return Err(knowledge_api::native_save_scope_error());
    }
    let request = SaveRequest {
        session_id: req.session_id,
        base_id: req.base_id,
        source: req.source,
        operation_id: req.operation_id,
    };
    let output = value(
        core_call(&state, move |c| {
            if let Some(axum::Extension(author)) = author {
                author.begin_save(c, &request)?;
            }
            match input_revision {
                Some(revision) => c.save_ordered(request, revision),
                None => c.save(request),
            }
        })
        .await?,
    )?;
    Ok(Json(
        knowledge_api::file_save_delivery(&state, id, output, Some(session), managed_author).await,
    ))
}
async fn save_as(
    State(state): State<AppState>,
    RequestJson(req): RequestJson<FrozenSaveAsRequest>,
) -> ApiResult {
    let id = req.operation_id.clone();
    let input_revision = req.input_revision;
    let request = SaveAsRequest {
        session_id: req.session_id,
        path: req.path,
        source: req.source,
        operation_id: req.operation_id,
    };
    let output = value(
        core_call(&state, move |c| match input_revision {
            Some(revision) => c.save_as_ordered(request, revision),
            None => c.save_as(request),
        })
        .await?,
    )?;
    Ok(Json(
        knowledge_api::file_save_delivery(&state, id, output, None, false).await,
    ))
}
async fn draft(
    State(state): State<AppState>,
    author: Option<axum::Extension<local_service::native::NativeAuthorRequest>>,
    RequestJson(req): RequestJson<DraftRequest>,
) -> ApiResult {
    let revision = req.input_revision;
    let acknowledge = author
        .map(|axum::Extension(author)| author.draft_acknowledger(&req))
        .transpose()
        .map_err(|_| ApiError::bad(UiMessage::error_reopen_source()))?;
    let evidence = draft_lane::persist(&state, req).await?;
    if let Some(acknowledge) = acknowledge {
        acknowledge(evidence.clone())
            .map_err(|_| ApiError::internal(UiMessage::error_file_service_incomplete()))?;
    }
    Ok(Json(
        json!({"ok":true,"inputRevision":revision,"evidence":evidence}),
    ))
}
async fn resume_draft(
    State(state): State<AppState>,
    native: Option<axum::Extension<local_service::native::NativeBusinessRequest>>,
    request: Request,
) -> Response {
    let parsed: Result<weftext_core::ResumeDraftRequest, Response> = if native.is_some() {
        RequestJson::from_request(request, &state)
            .await
            .map(|RequestJson(value)| value)
            .map_err(IntoResponse::into_response)
    } else {
        Json::from_request(request, &state)
            .await
            .map(|Json(value)| value)
            .map_err(IntoResponse::into_response)
    };
    let request = match parsed {
        Ok(request) => request,
        Err(rejection) => return rejection,
    };
    match core_call(&state, move |core| core.resume_recovered_draft(request)).await {
        Ok(()) => Json(json!({"ok":true})).into_response(),
        Err(error) => error.into_response(),
    }
}
async fn recovery(State(state): State<AppState>) -> ApiResult {
    Ok(Json(value(core_call(&state, |c| c.recoveries()).await?)?))
}
async fn inspect_recovery(
    State(state): State<AppState>,
    RequestJson(req): RequestJson<OperationRequest>,
) -> ApiResult {
    Ok(Json(value(
        core_call(&state, move |c| c.inspect_recovery(&req.operation_id)).await?,
    )?))
}
async fn resolve_recovery(
    State(state): State<AppState>,
    RequestJson(req): RequestJson<RecoveryRequest>,
) -> ApiResult {
    Ok(Json(value(
        core_call(&state, move |c| {
            c.resolve_recovery(&req.operation_id, &req.action)
        })
        .await?,
    )?))
}

async fn resolve_draft(
    State(state): State<AppState>,
    RequestJson(req): RequestJson<DraftResolution>,
) -> ApiResult {
    core_call(&state, move |c| {
        c.resolve_draft(&req.session_id, &req.action, req.source.as_deref())
    })
    .await?;
    Ok(Json(json!({"ok":true})))
}

#[derive(Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct WorkerRequest {
    source: String,
    path: PathBuf,
    root: PathBuf,
    #[serde(default)]
    paged: bool,
    #[serde(default)]
    style: Option<weftext_engine::StyleModule>,
    frozen_files: std::collections::BTreeMap<String, String>,
}
#[derive(Deserialize)]
#[serde(untagged)]
enum RenderWorkerInput {
    Query(query_product_worker::BatchRequest),
    Document(WorkerRequest),
}
#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct NotesWorkerRequest {
    input: WorkerRequest,
    request: weftext_engine::EditRequest,
}
async fn render(
    State(state): State<AppState>,
    workers: Option<axum::Extension<compiler_worker::Transport>>,
    RequestJson(req): RequestJson<RenderRequest>,
) -> ApiResult {
    compile_output(
        state,
        req,
        false,
        None,
        workers.map(|axum::Extension(workers)| workers),
    )
    .await
}
async fn paged(
    State(state): State<AppState>,
    RequestJson(req): RequestJson<RenderRequest>,
) -> ApiResult {
    compile_output(state, req, true, None, None).await
}
async fn proposal_preview(
    State(state): State<AppState>,
    RequestJson(req): RequestJson<ProposalPreviewRequest>,
) -> ApiResult {
    compile_output(
        state,
        RenderRequest {
            session_id: req.session_id,
            source: req.source,
            serial: req.serial,
        },
        false,
        Some(req.proposal_source),
        None,
    )
    .await
}
async fn compile_output(
    state: AppState,
    req: RenderRequest,
    paged: bool,
    proposal_source: Option<String>,
    workers: Option<compiler_worker::Transport>,
) -> ApiResult {
    let preview_only = proposal_source.is_some();
    let compiled_source = proposal_source.unwrap_or_else(|| req.source.clone());
    if req.source.len() > 2 * 1024 * 1024 || compiled_source.len() > 2 * 1024 * 1024 {
        return Err(ApiError::bad(UiMessage::error_preview_source_byte_limit()));
    }
    let loc = location(&state, &req.session_id)?;
    writing_api::observe_snapshot(&state, &req.session_id, &req.source, req.serial, None)?;
    // Flow and Paged may intentionally arrive together. Queue the small
    // request before creating a frozen World, with a bounded wait for capacity.
    let permit = tokio::time::timeout(
        Duration::from_secs(20),
        state.render_gate.clone().acquire_owned(),
    )
    .await
    .map_err(|_| {
        ApiError::new(
            StatusCode::TOO_MANY_REQUESTS,
            "busy",
            UiMessage::error_preview_busy(),
        )
    })?
    .map_err(|_| {
        ApiError::new(
            StatusCode::SERVICE_UNAVAILABLE,
            "compiler_unavailable",
            UiMessage::error_compile_service_unavailable(),
        )
    })?;
    writing_api::check_snapshot(&state, &req.session_id, &req.source, req.serial, None)?;
    let environment = writing_api::style_environment(&state, &req.session_id).await?;
    let has_citations = weftext_engine::inspect_citation_declaration(&compiled_source)
        .map_err(|e| ApiError::from_engine(StatusCode::BAD_REQUEST, "invalid_request", e))?
        .is_some();
    let session = req.session_id.clone();
    let source = compiled_source.clone();
    let root = loc.root.clone();
    let path = loc.path.clone();
    // Core capture can outlive a disconnected request. Its result drops the
    // frozen input before releasing admission if the waiter disappears.
    let ((files, style, citations), permit) = core_call(&state, move |core| {
        if has_citations {
            let mut captured = core.admitted_compile_snapshot(&root, "live")?;
            let citations = citation_api::freeze_citations(&mut captured, &source, &path);
            core.release_admitted_cut(&captured.snapshot.cut_id);
            let citations = citations?;
            Ok(((captured.files, captured.style, citations), permit))
        } else {
            let preview = core.preview_compile_snapshot(&session, &source)?;
            Ok(((preview.files, preview.style, None), permit))
        }
    })
    .await?;
    let input = WorkerRequest {
        source: compiled_source.clone(),
        path: loc.path,
        root: loc.root,
        paged,
        style,
        frozen_files: {
            use base64::Engine as _;
            files
                .into_iter()
                .map(|(path, bytes)| {
                    (
                        path,
                        base64::engine::general_purpose::STANDARD.encode(bytes),
                    )
                })
                .collect()
        },
    };
    let workers = workers.unwrap_or_default();
    let mut output = render_worker_with(permit, input, &workers).await?;
    writing_api::check_snapshot(&state, &req.session_id, &req.source, req.serial, None)?;
    writing_api::check_style_environment(&state, &req.session_id, &environment).await?;
    output["serial"] = json!(req.serial);
    output["source"] = json!(compiled_source);
    output["environmentKey"] = json!(environment.key);
    output["environment"] = json!(environment.key);
    output["sessionId"] = json!(req.session_id);
    if has_citations {
        output["citations"] = value(citations)?;
    }
    // A proposed source never becomes the current editor version or its cached
    // projection. Confirmation separately rechecks and patches the original Draft.
    if paged || preview_only {
        writing_api::check_snapshot(&state, &req.session_id, &req.source, req.serial, None)?;
    } else {
        record_session_render(
            &state,
            &req.session_id,
            RenderCache {
                source: req.source,
                serial: req.serial,
                output: output.clone(),
            },
        )?;
    }
    Ok(Json(output))
}

fn record_session_render(
    state: &AppState,
    session_id: &str,
    projection: RenderCache,
) -> Result<(), ApiError> {
    // Keep the location and exact source version live through publication.
    // Session release uses the same lock order and cannot leave a late cache.
    with_session_location(state, session_id, |_| {
        let versions = state
            .editor_versions
            .lock()
            .map_err(|_| ApiError::internal(UiMessage::error_compile_session_unavailable()))?;
        writing_api::exact_version(&versions, session_id, &projection.source, projection.serial)?;
        state
            .renders
            .lock()
            .map_err(|_| ApiError::internal(UiMessage::error_compile_session_unavailable()))?
            .insert(session_id.to_owned(), projection);
        Ok(())
    })?
}

async fn render_frozen_worker(
    state: &AppState,
    request: weftext_engine::FrozenRenderRequest,
) -> Result<Value, ApiError> {
    render_frozen_target_worker(state, request, false).await
}
async fn render_frozen_target_worker(
    state: &AppState,
    request: weftext_engine::FrozenRenderRequest,
    paged: bool,
) -> Result<Value, ApiError> {
    use base64::Engine as _;
    let total: usize = request.files.values().map(Vec::len).sum();
    if total > 64 * 1024 * 1024 || request.source.len() > 2 * 1024 * 1024 {
        return Err(ApiError::bad(UiMessage::error_frozen_compile_input_limit()));
    }
    let permit = state
        .render_gate
        .clone()
        .acquire_owned()
        .await
        .map_err(|_| ApiError::internal(UiMessage::error_compile_service_unavailable()))?;
    render_worker(
        permit,
        WorkerRequest {
            source: request.source,
            path: request.path,
            root: request.root,
            paged,
            style: request.style,
            frozen_files: request
                .files
                .into_iter()
                .map(|(path, bytes)| {
                    (
                        path,
                        base64::engine::general_purpose::STANDARD.encode(bytes),
                    )
                })
                .collect(),
        },
    )
    .await
}

async fn render_worker(
    permit: OwnedSemaphorePermit,
    input: WorkerRequest,
) -> Result<Value, ApiError> {
    render_worker_with(permit, input, &compiler_worker::Transport::default()).await
}

async fn render_worker_with(
    permit: OwnedSemaphorePermit,
    input: WorkerRequest,
    transport: &compiler_worker::Transport,
) -> Result<Value, ApiError> {
    bounded_compiler_worker(
        permit,
        value(input)?,
        compiler_worker::Role::Render,
        transport.clone(),
    )
    .await
}

#[derive(Deserialize)]
struct NotesWorkerOutput {
    edit: Value,
    dependencies: Vec<weftext_engine::Dependency>,
}

async fn notes_edit_worker(
    permit: OwnedSemaphorePermit,
    input: weftext_engine::FrozenRenderRequest,
    request: weftext_engine::EditRequest,
) -> Result<NotesWorkerOutput, ApiError> {
    use base64::Engine as _;
    if input.source.len() > weftext_core::MAX_SOURCE_BYTES
        || input.files.values().map(Vec::len).sum::<usize>() > 64 * 1024 * 1024
    {
        return Err(ApiError::bad(UiMessage::error_notes_frozen_input_limit()));
    }
    notes_edit_from_worker(
        permit,
        WorkerRequest {
            source: input.source,
            path: input.path,
            root: input.root,
            paged: false,
            style: input.style,
            frozen_files: input
                .files
                .into_iter()
                .map(|(path, bytes)| {
                    (
                        path,
                        base64::engine::general_purpose::STANDARD.encode(bytes),
                    )
                })
                .collect(),
        },
        request,
    )
    .await
}

async fn notes_edit_from_worker(
    permit: OwnedSemaphorePermit,
    input: WorkerRequest,
    request: weftext_engine::EditRequest,
) -> Result<NotesWorkerOutput, ApiError> {
    notes_edit_from_worker_with(
        permit,
        input,
        request,
        &compiler_worker::Transport::default(),
    )
    .await
}

async fn notes_edit_from_worker_with(
    permit: OwnedSemaphorePermit,
    input: WorkerRequest,
    request: weftext_engine::EditRequest,
    transport: &compiler_worker::Transport,
) -> Result<NotesWorkerOutput, ApiError> {
    let output = bounded_compiler_worker(
        permit,
        value(NotesWorkerRequest { input, request })?,
        compiler_worker::Role::Notes,
        transport.clone(),
    )
    .await?;
    serde_json::from_value(output)
        .map_err(|_| ApiError::internal(UiMessage::error_notes_dependency_receipt_invalid()))
}

fn spawn_admitted_compiler_worker<F>(
    permit: OwnedSemaphorePermit,
    worker: impl FnOnce(OwnedSemaphorePermit) -> F,
) -> JoinHandle<Result<Value, ApiError>>
where
    F: std::future::Future<Output = Result<Value, ApiError>> + Send + 'static,
{
    // The process owner keeps admission until it has handled the worker's
    // terminal outcome, even if its HTTP caller or deadline stops waiting.
    crate::work::spawn(worker(permit))
}

async fn bounded_compiler_worker(
    permit: OwnedSemaphorePermit,
    input: Value,
    role: compiler_worker::Role,
    transport: compiler_worker::Transport,
) -> Result<Value, ApiError> {
    spawn_admitted_compiler_worker(permit, move |permit| {
        owned_compiler_worker(permit, input, role, transport)
    })
    .await
    .map_err(|_| {
        let mut failure = worker_failure::WorkerFailure::new(worker_failure::Kind::SupervisionLost);
        failure.cleanup_confirmed = false;
        ApiError::worker_failure(failure)
    })?
}

async fn owned_compiler_worker(
    permit: OwnedSemaphorePermit,
    input: Value,
    role: compiler_worker::Role,
    transport: compiler_worker::Transport,
) -> Result<Value, ApiError> {
    use worker_failure::{Kind, WorkerFailure};
    #[cfg(not(windows))]
    let _permit = permit;
    crate::query_runs::check()?;
    let bytes = serde_json::to_vec(&input)
        .map_err(|_| ApiError::worker_failure(WorkerFailure::new(Kind::InputEncoding)))?;
    if bytes.len() > 96 * 1024 * 1024 {
        return Err(ApiError::worker_failure(WorkerFailure::new(
            Kind::InputBudget,
        )));
    }
    drop(input);
    let mut child = transport
        .spawn(role)
        .await
        .map_err(ApiError::worker_failure)?;
    #[cfg(windows)]
    child.hold_admission(permit);
    let mut facts = WorkerFailure::new(Kind::Setup);
    facts.cleanup_confirmed = false;
    // Stream buffers live outside cancellation/try_join futures. A budget,
    // timeout or another stream's failure preserves the exact bytes observed,
    // their EOF/truncation flags and the original non-lossy exit facts.
    let completed: Result<Value, (Kind, Option<std::io::Error>, Option<ApiError>)> = async {
        let mut stdin = child.stdin.take().ok_or((Kind::Setup, None, None))?;
        let stdout = child.stdout.take().ok_or((Kind::Setup, None, None))?;
        let stderr = child.stderr.take().ok_or((Kind::Setup, None, None))?;
        let exchange = tokio::time::timeout(Duration::from_secs(20), async {
            let input = async {
                stdin
                    .write_all(&bytes)
                    .await
                    .map_err(|error| (Kind::InputIo, Some(error)))?;
                drop(stdin);
                facts.stdin_complete = true;
                Ok::<_, (Kind, Option<std::io::Error>)>(())
            };
            let result = capture_worker_stream(
                stdout,
                &mut facts.stdout,
                24 * 1024 * 1024,
                Kind::StdoutIo,
                Kind::StdoutBudget,
            );
            let diagnostics = capture_worker_stream(
                stderr,
                &mut facts.stderr,
                256 * 1024,
                Kind::StderrIo,
                Kind::StderrBudget,
            );
            let status = async {
                let status = child
                    .wait()
                    .await
                    .map_err(|error| (Kind::Wait, Some(error)))?;
                facts.exit = Some(status.exit());
                #[cfg(target_os = "linux")]
                {
                    facts.completion = Some(status.completion());
                }
                facts.cleanup_confirmed = true;
                Ok::<_, (Kind, Option<std::io::Error>)>(status)
            };
            let (_, (), (), status) = tokio::try_join!(input, result, diagnostics, status)?;
            Ok::<_, (Kind, Option<std::io::Error>)>(status)
        });
        let output = tokio::select! {
            biased;
            () = crate::query_runs::cancellation() => return Err((Kind::Cancelled, None, None)),
            result = exchange => result,
        }
        .map_err(|_| (Kind::Deadline, None, None))?
        .map_err(|(kind, error)| (kind, error, None))?;
        if !output.success() {
            #[cfg(target_os = "linux")]
            {
                return Err((output.failure_kind(), None, None));
            }
            #[cfg(not(target_os = "linux"))]
            {
                return Err((Kind::NonzeroExit, None, None));
            }
        }
        decode_compiler_worker_output(&facts.stdout.bytes, role == compiler_worker::Role::Notes)
            .map_err(|error| (Kind::OutputRejected, None, Some(error)))
    }
    .await;
    let (kind, error, protocol_error) = match completed {
        Ok(output) => return Ok(output),
        Err(error) => error,
    };
    facts.kind = kind;
    facts.io_error = error;
    if !facts.cleanup_confirmed {
        match child.kill().await {
            Ok(()) => match child.wait().await {
                Ok(status) => {
                    facts.exit = Some(status.exit());
                    #[cfg(target_os = "linux")]
                    {
                        facts.completion = Some(status.completion());
                    }
                    facts.cleanup_confirmed = true;
                }
                Err(error) => facts.cleanup_error = Some(error),
            },
            Err(error) => {
                facts.cleanup_error = Some(error);
                // A failed termination call is not a completion receipt. Only
                // the same held process/job's independent actual exit can be.
                if let Ok(Some(status)) = child.try_wait() {
                    facts.exit = Some(status.exit());
                    #[cfg(target_os = "linux")]
                    {
                        facts.completion = Some(status.completion());
                    }
                    facts.cleanup_confirmed = true;
                }
            }
        }
    }
    #[cfg(target_os = "linux")]
    if facts.cleanup_confirmed
        && matches!(
            facts.kind,
            Kind::Setup | Kind::InputIo | Kind::StdoutIo | Kind::StderrIo | Kind::Wait
        )
    {
        use weftext_worker_broker::Completion;
        facts.kind = match facts.completion {
            Some(Completion::Timeout) => Kind::Deadline,
            Some(Completion::Disconnected | Completion::SetupFailed) => Kind::SupervisionLost,
            Some(Completion::Exited) if facts.exit.is_some_and(|exit| matches!(exit, crate::owned_process::ProcessExit::Linux {code,signal} if code != Some(0) || signal.is_some())) => Kind::NonzeroExit,
            // Cleanup-induced cancellation cannot erase the original pump failure.
            _ => facts.kind,
        };
    }
    let facts = Arc::new(facts);
    let mut error = match protocol_error {
        Some(error) if facts.cleanup_confirmed => error,
        _ => ApiError::worker_failure_summary(&facts),
    };
    error.private_worker_failure = Some(facts);
    Err(error)
}

async fn capture_worker_stream(
    stream: impl tokio::io::AsyncRead + Unpin,
    capture: &mut worker_failure::StreamCapture,
    limit: usize,
    io_kind: worker_failure::Kind,
    budget_kind: worker_failure::Kind,
) -> Result<(), (worker_failure::Kind, Option<std::io::Error>)> {
    stream
        .take(limit as u64 + 1)
        .read_to_end(&mut capture.bytes)
        .await
        .map_err(|error| (io_kind, Some(error)))?;
    if capture.bytes.len() > limit {
        capture.truncated = true;
        return Err((budget_kind, None));
    }
    capture.complete = true;
    Ok(())
}

#[cfg(test)]
mod worker_capture_tests {
    use super::*;
    use worker_failure::{Kind, StreamCapture, WorkerFailure};

    #[cfg(windows)]
    #[tokio::test]
    async fn local_preview_queues_before_core_capture_and_reports_closed_admission() {
        let temp = tempfile::tempdir().unwrap();
        let root = temp.path().join("documents");
        std::fs::create_dir(&root).unwrap();
        let path = root.join("note.typ");
        std::fs::write(&path, "Saved source").unwrap();
        let mut core = Core::new(temp.path().join("private")).unwrap();
        let opened = core.open(&path, Some(root.clone())).unwrap();
        let state = AppState {
            draft_lane: Default::default(),
            core: Arc::new(Mutex::new(core)),
            token: Arc::from("test-token"),
            port: 0,
            locations: Default::default(),
            renders: Default::default(),
            editor_versions: Default::default(),
            exports: Default::default(),
            native_status: Default::default(),
            render_gate: Arc::new(tokio::sync::Semaphore::new(1)),
            sync_remote: Default::default(),
            initial: None,
        };
        remember(&state, &value(&opened).unwrap()).await.unwrap();
        let _core = state.core.lock().unwrap();
        let _active = state.render_gate.clone().try_acquire_owned().unwrap();
        let mut request = std::pin::pin!(compile_output(
            state.clone(),
            RenderRequest {
                session_id: opened.session_id,
                source: "Draft source".into(),
                serial: 1,
            },
            false,
            None,
            None,
        ));
        let mut context = std::task::Context::from_waker(std::task::Waker::noop());
        assert!(std::future::Future::poll(request.as_mut(), &mut context).is_pending());
        state.render_gate.close();
        let std::task::Poll::Ready(Err(error)) =
            std::future::Future::poll(request.as_mut(), &mut context)
        else {
            panic!("closed admission must resolve even while Core is occupied");
        };
        assert_eq!(error.status, StatusCode::SERVICE_UNAVAILABLE);
        assert_eq!(error.code, "compiler_unavailable");
        assert_eq!(
            error.explanation,
            UiMessage::error_compile_service_unavailable()
        );
    }

    #[cfg(target_os = "linux")]
    #[tokio::test]
    #[ignore = "requires an explicit real controlled-service enrollment, broker policy and fixture image; run serially"]
    async fn real_broker_pump_retains_terminal_cause_after_pipe_failure_and_cleanup() {
        use weftext_worker_broker::Completion;
        let enrollment = std::env::var_os("WEFTEXT_WORKER_PUMP_TEST_ENROLLMENT")
            .expect("explicit test enrollment");
        let policy = std::env::var_os("WEFTEXT_WORKER_PUMP_TEST_POLICY")
            .expect("explicit test broker policy");
        let case = std::env::var("WEFTEXT_WORKER_PUMP_TEST_CASE").expect("explicit expected case");
        let (kind, completion, public, notes, timeout) = match case.as_str() {
            "setupFailed" => (
                Kind::SupervisionLost,
                Completion::SetupFailed,
                "compiler_supervisor_unknown",
                false,
                Duration::from_secs(20),
            ),
            "timeout" => (
                Kind::Deadline,
                Completion::Timeout,
                "compile_timeout",
                false,
                Duration::from_millis(200),
            ),
            "disconnected" => (
                Kind::SupervisionLost,
                Completion::Disconnected,
                "compiler_supervisor_unknown",
                false,
                Duration::from_secs(20),
            ),
            "budget" => (
                Kind::StdoutBudget,
                Completion::Cancelled,
                "compiler_output_budget",
                true,
                Duration::from_secs(20),
            ),
            "nonzero" => (
                Kind::NonzeroExit,
                Completion::Exited,
                "compiler_failed",
                false,
                Duration::from_secs(20),
            ),
            _ => panic!("unknown fixture expectation"),
        };
        let backend =
            weftext_core::BackendContext::controlled_service(std::path::Path::new(&enrollment))
                .unwrap();
        let transport = compiler_worker::Transport::controlled_test(
            &backend,
            std::path::Path::new(&policy),
            timeout,
        )
        .unwrap();
        let permit = Arc::new(tokio::sync::Semaphore::new(1))
            .acquire_owned()
            .await
            .unwrap();
        let error = bounded_compiler_worker(
            permit,
            serde_json::json!({"padding":"x".repeat(32*1024*1024)}),
            if notes {
                compiler_worker::Role::Notes
            } else {
                compiler_worker::Role::Render
            },
            transport,
        )
        .await
        .unwrap_err();
        let facts = error
            .private_worker_failure
            .as_ref()
            .expect("original private worker facts");
        assert!(facts.cleanup_confirmed);
        assert_eq!(facts.kind, kind);
        assert_eq!(facts.completion, Some(completion));
        if case != "budget" {
            assert!(
                facts.io_error.is_some(),
                "the real input pump must fail before receipt reconciliation"
            );
            assert!(!facts.stdin_complete);
        } else {
            assert!(facts.stdout.truncated);
        }
        assert_eq!(error.code, public);
        assert!(facts.exit.is_some());
    }
    #[tokio::test]
    async fn abandoned_compiler_waiter_leaves_admission_with_the_worker() {
        let gate = Arc::new(tokio::sync::Semaphore::new(1));
        let permit = gate.clone().try_acquire_owned().unwrap();
        let (entered, running) = tokio::sync::oneshot::channel();
        let (finish, released) = tokio::sync::oneshot::channel();
        let waiter = tokio::spawn(async move {
            spawn_admitted_compiler_worker(permit, |permit| async move {
                let _permit = permit;
                entered.send(()).unwrap();
                released.await.unwrap();
                Ok(Value::Null)
            })
            .await
        });

        let deadline = Duration::from_secs(5);
        tokio::time::timeout(deadline, running)
            .await
            .unwrap()
            .unwrap();
        waiter.abort();
        assert!(matches!(waiter.await, Err(error) if error.is_cancelled()));
        assert!(matches!(
            gate.clone().try_acquire_owned(),
            Err(tokio::sync::TryAcquireError::NoPermits)
        ));

        finish.send(()).unwrap();
        let next = tokio::time::timeout(deadline, gate.clone().acquire_owned())
            .await
            .unwrap()
            .unwrap();
        let output = spawn_admitted_compiler_worker(next, |permit| async move {
            let _permit = permit;
            Ok(json!({"completed": true}))
        })
        .await
        .unwrap()
        .unwrap();
        assert_eq!(output["completed"], true);
        assert_eq!(gate.available_permits(), 1);
    }

    #[tokio::test]
    async fn original_stream_bytes_survive_invalid_utf8_and_real_eof() {
        let raw = vec![0xff, b'a', 0, b'\n'];
        let mut captured = StreamCapture::default();
        capture_worker_stream(
            std::io::Cursor::new(raw.clone()),
            &mut captured,
            16,
            Kind::StdoutIo,
            Kind::StdoutBudget,
        )
        .await
        .unwrap();
        assert_eq!(captured.bytes, raw);
        assert!(captured.complete);
        assert!(!captured.truncated);
        assert!(std::str::from_utf8(&captured.bytes).is_err());
    }
    #[tokio::test]
    async fn cancelling_a_pending_read_preserves_its_observed_prefix_without_eof_claim() {
        let (mut writer, reader) = tokio::io::duplex(32);
        writer.write_all(b"partial-original").await.unwrap();
        let mut captured = StreamCapture::default();
        let result = tokio::time::timeout(
            Duration::from_millis(20),
            capture_worker_stream(
                reader,
                &mut captured,
                32,
                Kind::StderrIo,
                Kind::StderrBudget,
            ),
        )
        .await;
        assert!(result.is_err());
        assert_eq!(captured.bytes, b"partial-original");
        assert!(!captured.complete);
        assert!(!captured.truncated);
        drop(writer);
    }
    #[tokio::test]
    async fn budget_capture_keeps_the_exact_overflow_witness_and_closed_failure_kind() {
        let mut captured = StreamCapture::default();
        let (kind, error) = capture_worker_stream(
            std::io::Cursor::new(b"12345678"),
            &mut captured,
            4,
            Kind::StdoutIo,
            Kind::StdoutBudget,
        )
        .await
        .unwrap_err();
        assert_eq!(kind, Kind::StdoutBudget);
        assert!(error.is_none());
        assert_eq!(captured.bytes, b"12345");
        assert!(captured.truncated);
        assert!(!captured.complete);
    }
    #[tokio::test]
    async fn private_product_streams_are_retained_once_and_never_public_or_debug_diagnostics() {
        fn traits<T: std::error::Error + Send + Sync>() {}
        traits::<WorkerFailure>();
        let raw = b"server-private-original\0\xff".to_vec();
        let mut failure = WorkerFailure::new(Kind::NonzeroExit);
        failure.stderr = StreamCapture {
            bytes: raw.clone(),
            complete: true,
            truncated: false,
        };
        failure.io_error = Some(std::io::Error::other("private server path C:\\secret"));
        let error = ApiError::worker_failure(failure);
        let retained = error.private_worker_failure.as_ref().unwrap().clone();
        assert_eq!(retained.stderr.bytes, raw);
        let private = std::error::Error::source(&error)
            .unwrap()
            .downcast_ref::<WorkerFailure>()
            .unwrap();
        assert!(std::ptr::eq(private, retained.as_ref()));
        let debug = format!("{error:?}");
        assert!(!debug.contains("server-private-original"));
        assert!(!debug.contains("C:\\secret"));
        let response = error.into_response();
        let bytes = axum::body::to_bytes(response.into_body(), 64 * 1024)
            .await
            .unwrap();
        let public = std::str::from_utf8(&bytes).unwrap();
        assert!(!public.contains("server-private-original"));
        assert!(!public.contains("C:\\secret"));
        assert!(public.contains("compiler_failed"));
        assert_eq!(retained.stderr.bytes, raw);
    }
}

const RENDER_WORKER_FAILURE_KEY: &str = "weftextRenderWorkerFailure";

#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct RenderWorkerFailureEnvelope {
    #[serde(rename = "weftextRenderWorkerFailure")]
    failure: RenderWorkerFailure,
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct RenderWorkerFailure {
    version: u8,
    code: RenderWorkerFailureCode,
    #[serde(skip_serializing_if = "Option::is_none")]
    description: Option<ErrorDescription>,
    product_diagnostics: Vec<ErrorDescription>,
}

#[derive(Serialize, Deserialize)]
enum RenderWorkerFailureCode {
    #[serde(rename = "display_tree_budget")]
    DisplayTreeBudget,
    #[serde(rename = "product_error")]
    ProductError,
}

fn write_render_worker_failure(
    error: Box<dyn std::error::Error>,
    writer: &mut impl std::io::Write,
) -> Result<(), Box<dyn std::error::Error>> {
    // Typed product failures cross the private pipe without rendering or parsing
    // their display text. Unrecognized errors remain original stderr failures.
    let (code, description, product_diagnostics) =
        match error.downcast_ref::<weftext_engine::EngineError>() {
            Some(weftext_engine::EngineError::DisplayTreeBudget {
                product_diagnostics,
            }) => (
                RenderWorkerFailureCode::DisplayTreeBudget,
                None,
                product_diagnostics.clone(),
            ),
            Some(error) => {
                let (description, diagnostics) = error.clone().into_parts();
                (
                    RenderWorkerFailureCode::ProductError,
                    Some(description),
                    diagnostics,
                )
            }
            None => match error.downcast_ref::<ErrorDescription>() {
                Some(description) => (
                    RenderWorkerFailureCode::ProductError,
                    Some(description.clone()),
                    Vec::new(),
                ),
                None => {
                    if let Some(source) = error.downcast_ref::<std::io::Error>() {
                        (
                            RenderWorkerFailureCode::ProductError,
                            Some(
                                ErrorDescription::new(UiMessage::error_api_worker_pipe_failure())
                                    .diagnostic(DiagnosticOrigin::Os, source.to_string()),
                            ),
                            Vec::new(),
                        )
                    } else if let Some(source) = error.downcast_ref::<serde_json::Error>() {
                        (
                            RenderWorkerFailureCode::ProductError,
                            Some(
                                ErrorDescription::new(
                                    UiMessage::error_api_worker_output_encoding_failed(),
                                )
                                .diagnostic(DiagnosticOrigin::Json, source.to_string()),
                            ),
                            Vec::new(),
                        )
                    } else {
                        return Err(error);
                    }
                }
            },
        };
    serde_json::to_writer(
        &mut *writer,
        &RenderWorkerFailureEnvelope {
            failure: RenderWorkerFailure {
                version: 2,
                code,
                description,
                product_diagnostics,
            },
        },
    )?;
    writer.flush()?;
    Ok(())
}

fn decode_compiler_worker_output(bytes: &[u8], _notes_edit: bool) -> Result<Value, ApiError> {
    let output: Value = serde_json::from_slice(bytes).map_err(|error| {
        ApiError::internal(UiMessage::error_compiler_output_invalid())
            .diagnostic(DiagnosticOrigin::Json, error.to_string())
    })?;
    let object = output
        .as_object()
        .ok_or_else(|| ApiError::internal(UiMessage::error_compiler_output_invalid()))?;
    if !object.contains_key(RENDER_WORKER_FAILURE_KEY) {
        return Ok(output);
    }
    // Struct decoding rejects duplicate/unknown fields; the object checks also
    // exclude JSON sequence representations of a named struct. A nested author
    // field in a normal RenderOutput never enters this private protocol.
    let exact_objects = object.len() == 1
        && output[RENDER_WORKER_FAILURE_KEY]
            .as_object()
            .is_some_and(|object| object.len() == 3 || object.len() == 4);
    if exact_objects {
        match serde_json::from_slice::<RenderWorkerFailureEnvelope>(bytes) {
            Ok(RenderWorkerFailureEnvelope {
                failure:
                    RenderWorkerFailure {
                        version: 2,
                        code: RenderWorkerFailureCode::DisplayTreeBudget,
                        description: None,
                        product_diagnostics,
                    },
            }) if output[RENDER_WORKER_FAILURE_KEY].as_object().unwrap().len() == 3 => {
                return Err(ApiError::from_product(
                    StatusCode::UNPROCESSABLE_ENTITY,
                    "display_tree_budget",
                    None,
                    ErrorDescription::new(UiMessage::error_preview_display_tree_budget()),
                    product_diagnostics,
                ));
            }
            Ok(RenderWorkerFailureEnvelope {
                failure:
                    RenderWorkerFailure {
                        version: 2,
                        code: RenderWorkerFailureCode::ProductError,
                        description: Some(description),
                        product_diagnostics: diagnostics,
                    },
            }) => {
                return Err(ApiError::from_product(
                    StatusCode::UNPROCESSABLE_ENTITY,
                    "worker_product_error",
                    None,
                    description,
                    diagnostics,
                ));
            }
            _ => {}
        }
    }
    Err(ApiError::internal(
        UiMessage::error_compiler_output_invalid(),
    ))
}

#[cfg(test)]
mod render_worker_codec_tests {
    use super::*;
    const LOOKALIKE: &str = "显示树超过安全预算；请使用源码入口";

    const FAILURE: &[u8] =
        br#"{"weftextRenderWorkerFailure":{"version":2,"code":"display_tree_budget","productDiagnostics":[]}}"#;

    #[test]
    fn exact_typed_engine_budget_emits_only_the_private_code() {
        let mut output = Vec::new();
        write_render_worker_failure(
            Box::new(weftext_engine::EngineError::DisplayTreeBudget {
                product_diagnostics: Vec::new(),
            }),
            &mut output,
        )
        .unwrap();
        assert_eq!(output, FAILURE);
        let error = decode_compiler_worker_output(&output, false).unwrap_err();
        assert_eq!(error.status, StatusCode::UNPROCESSABLE_ENTITY);
        assert_eq!(error.code, "display_tree_budget");
        assert_eq!(
            error.explanation,
            UiMessage::error_preview_display_tree_budget()
        );
        assert!(error.diagnostics.is_empty());
        assert!(error.causes.as_slice().is_empty());
        let Some(details) = error.details else {
            panic!("Core error boundary missing")
        };
        let ApiErrorDetails::Core { error } = *details else {
            panic!("incorrect details boundary")
        };
        assert!(error.details.is_none());
    }

    #[test]
    fn untyped_errors_cannot_impersonate_the_private_protocol() {
        #[derive(Debug)]
        struct Unattributed(&'static str);
        impl std::fmt::Display for Unattributed {
            fn fmt(&self, formatter: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
                formatter.write_str(self.0)
            }
        }
        impl std::error::Error for Unattributed {}
        let errors: Vec<Box<dyn std::error::Error>> = vec![
            Box::new(Unattributed(LOOKALIKE)),
            Box::new(Unattributed("unrelated private-source-or-path")),
        ];
        for original in errors {
            let original_message = original.to_string();
            let mut output = Vec::new();
            let returned = write_render_worker_failure(original, &mut output).unwrap_err();
            assert_eq!(returned.to_string(), original_message);
            assert!(output.is_empty());
        }
    }

    #[test]
    fn typed_product_errors_round_trip_causes_and_original_diagnostics_in_both_workers() {
        let original = ErrorDescription::new(UiMessage::error_api_worker_output_budget())
            .try_caused_by(
                "original_machine_code",
                ErrorDescription::new(UiMessage::error_compiler_output_invalid()).diagnostic(
                    DiagnosticOrigin::Typst,
                    "原始 diagnostic <source>\n{literal}",
                ),
            )
            .unwrap();
        let mut output = Vec::new();
        write_render_worker_failure(Box::new(original.clone()), &mut output).unwrap();
        assert_ne!(output, FAILURE);
        for notes in [false, true] {
            let error = decode_compiler_worker_output(&output, notes).unwrap_err();
            assert_eq!(error.code, "worker_product_error");
            assert_eq!(error.explanation, original.explanation);
            assert_eq!(error.diagnostics, original.diagnostics);
            assert_eq!(error.causes, original.causes);
        }
        let mut output = Vec::new();
        write_render_worker_failure(
            Box::new(weftext_engine::EngineError::new(
                UiMessage::error_preview_display_tree_budget(),
            )),
            &mut output,
        )
        .unwrap();
        assert_ne!(output, FAILURE);
        assert_eq!(
            decode_compiler_worker_output(&output, false)
                .unwrap_err()
                .code,
            "worker_product_error"
        );
    }

    #[test]
    fn genuine_io_keeps_its_origin_and_cannot_impersonate_display_tree_budget() {
        let mut output = Vec::new();
        write_render_worker_failure(Box::new(std::io::Error::other(LOOKALIKE)), &mut output)
            .unwrap();
        assert_ne!(output, FAILURE);
        let error = decode_compiler_worker_output(&output, false).unwrap_err();
        assert_eq!(error.code, "worker_product_error");
        assert_eq!(
            error.explanation,
            UiMessage::error_api_worker_pipe_failure()
        );
        assert_eq!(
            error.diagnostics,
            vec![RawDiagnostic {
                origin: DiagnosticOrigin::Os,
                text: LOOKALIKE.into()
            }]
        );
    }

    #[test]
    fn budget_and_product_frames_preserve_all_parallel_facts_for_both_workers() {
        let parallel = (0..40)
            .map(|index| {
                ErrorDescription::new(UiMessage::common_operation(
                    weftext_messages::params::CommonOperation {
                        operation_id: format!("original-{index}"),
                    },
                ))
                .diagnostic(
                    DiagnosticOrigin::Typst,
                    format!("original diagnostic {index}\n{{literal}}"),
                )
            })
            .collect::<Vec<_>>();
        for (engine, code) in [
            (
                weftext_engine::EngineError::DisplayTreeBudget {
                    product_diagnostics: parallel.clone(),
                },
                "display_tree_budget",
            ),
            (
                weftext_engine::EngineError::new(UiMessage::error_compiler_output_invalid())
                    .with_product_diagnostics(parallel.clone()),
                "worker_product_error",
            ),
        ] {
            let mut output = Vec::new();
            write_render_worker_failure(Box::new(engine), &mut output).unwrap();
            assert_eq!(
                serde_json::from_slice::<Value>(&output).unwrap()[RENDER_WORKER_FAILURE_KEY]["version"],
                2
            );
            for notes in [false, true] {
                let error = decode_compiler_worker_output(&output, notes).unwrap_err();
                assert_eq!(error.code, code);
                assert_eq!(error.status, StatusCode::UNPROCESSABLE_ENTITY);
                let Some(details) = error.details else {
                    panic!("Core facts missing")
                };
                let ApiErrorDetails::Core { error } = *details else {
                    panic!("wrong facts boundary")
                };
                let Some(weftext_core::CoreErrorDetails::Aggregate { groups }) = error.details
                else {
                    panic!("parallel group missing")
                };
                let [
                    weftext_core::ErrorDetailGroup::Product {
                        code: None,
                        diagnostics,
                    },
                ] = groups.as_slice()
                else {
                    panic!("wrong parallel shape")
                };
                assert_eq!(diagnostics, &parallel);
            }
        }
    }

    #[test]
    fn invalid_or_unknown_failure_envelopes_use_only_fixed_invalid_output() {
        for bytes in [
            br#"{"weftextRenderWorkerFailure":{"version":1,"code":"display_tree_budget","productDiagnostics":[]}}"#.as_slice(),
            br#"{"weftextRenderWorkerFailure":{"version":3,"code":"display_tree_budget","productDiagnostics":[]}}"#,
            br#"{"weftextRenderWorkerFailure":{"version":2,"code":"display_tree_budget"}}"#,
            br#"{"weftextRenderWorkerFailure":{"version":2,"code":"private-unknown-code","productDiagnostics":[]}}"#,
            br#"{"weftextRenderWorkerFailure":{"version":"2","code":"display_tree_budget","productDiagnostics":[]}}"#,
            br#"{"weftextRenderWorkerFailure":{"version":2,"code":"display_tree_budget","productDiagnostics":[],"message":"private-source-or-path"}}"#,
            br#"{"weftextRenderWorkerFailure":{"version":2,"code":"display_tree_budget","productDiagnostics":[],"description":null}}"#,
            br#"{"weftextRenderWorkerFailure":{"version":2,"code":"display_tree_budget","productDiagnostics":null}}"#,
            br#"{"weftextRenderWorkerFailure":{"version":2,"code":"product_error","productDiagnostics":[]}}"#,
            br#"{"weftextRenderWorkerFailure":{"version":2,"code":"product_error","description":null,"productDiagnostics":[]}}"#,
            br#"{"weftextRenderWorkerFailure":{"version":2,"code":"display_tree_budget","productDiagnostics":[]},"extra":"private-source-or-path"}"#,
            br#"{"weftextRenderWorkerFailure":{"version":2,"version":2,"code":"display_tree_budget","productDiagnostics":[]}}"#,
            br#"{"weftextRenderWorkerFailure":{"version":2,"code":"display_tree_budget","code":"display_tree_budget","productDiagnostics":[]}}"#,
            br#"{"weftextRenderWorkerFailure":{"version":2,"code":"display_tree_budget","productDiagnostics":[],"productDiagnostics":[]}}"#,
            br#"{"weftextRenderWorkerFailure":{"version":2,"code":"display_tree_budget","productDiagnostics":[]},"weftextRenderWorkerFailure":{"version":2,"code":"display_tree_budget","productDiagnostics":[]}}"#,
            br#"{"weftextRenderWorkerFailure":[2,"display_tree_budget",[]]}"#,
            br#"[{"weftextRenderWorkerFailure":{"version":2,"code":"display_tree_budget","productDiagnostics":[]}}]"#,
            br#"{"weftextRenderWorkerFailure":null}"#,
            br#"{"weftextRenderWorkerFailure":{"version":2,"code":"display_tree_budget","productDiagnostics":[]}} trailing"#,
            br#"{"weftextRenderWorkerFailure":"#,
        ] {
            let error = decode_compiler_worker_output(bytes, false).unwrap_err();
            assert_eq!(error.code, "internal");
            assert_eq!(error.explanation, UiMessage::error_compiler_output_invalid());
            assert!(error.diagnostics.iter().all(|diagnostic| diagnostic.origin == DiagnosticOrigin::Json));
            assert!(error.details.is_none());
        }
    }

    #[test]
    fn ordinary_outputs_and_nested_author_fields_are_unchanged() {
        for ordinary in [
            json!({"ok":true,"tree":null,"sourceInfo":{},"products":null}),
            json!({"ok":false,"diagnostics":[{"message":LOOKALIKE}],"tree":{"attrs":{"weftextRenderWorkerFailure":{"version":1,"code":"display_tree_budget"}}}}),
        ] {
            assert_eq!(
                decode_compiler_worker_output(&serde_json::to_vec(&ordinary).unwrap(), false)
                    .unwrap(),
                ordinary
            );
        }
    }

    #[test]
    fn notes_output_uses_the_same_closed_error_protocol() {
        assert_eq!(
            decode_compiler_worker_output(FAILURE, true)
                .unwrap_err()
                .code,
            "display_tree_budget"
        );
        let ordinary = json!({"edit":{"source":"retained","weftextRenderWorkerFailure":{"version":1,"code":"display_tree_budget"}},"dependencies":[]});
        assert_eq!(
            decode_compiler_worker_output(&serde_json::to_vec(&ordinary).unwrap(), true).unwrap(),
            ordinary
        );
    }
}

fn find_node<'a>(node: &'a Value, key: &str) -> Option<&'a Value> {
    if node["key"].as_str() == Some(key) {
        return Some(node);
    }
    node["children"]
        .as_array()?
        .iter()
        .find_map(|n| find_node(n, key))
}
async fn edit_literal(
    State(state): State<AppState>,
    RequestJson(req): RequestJson<EditRequest>,
) -> ApiResult {
    location(&state, &req.session_id)?;
    let cache = state
        .renders
        .lock()
        .map_err(|_| ApiError::internal(UiMessage::error_compile_session_unavailable()))?;
    let proof = cache
        .get(&req.session_id)
        .filter(|p| p.serial == req.serial && p.source == req.source)
        .ok_or_else(|| ApiError::bad(UiMessage::error_edit_preview_stale()))?;
    let (from, to) = if req.node_key == "@body" {
        let insertion = &proof.output["sourceInfo"]["bodyInsertion"];
        if insertion["writable"] != true {
            return Err(ApiError::bad(UiMessage::error_body_insertion_unavailable()));
        }
        let pos = insertion["from"]
            .as_u64()
            .filter(|p| Some(*p) == insertion["to"].as_u64())
            .ok_or_else(|| ApiError::bad(UiMessage::error_body_insertion_unavailable()))?
            as usize;
        (pos, pos)
    } else {
        let node = find_node(&proof.output["tree"], &req.node_key)
            .filter(|n| n["writable"] == true)
            .ok_or_else(|| ApiError::bad(UiMessage::error_source_edit_required()))?;
        let origin = &node["origin"];
        if origin["isMain"] != true {
            return Err(ApiError::bad(UiMessage::error_generated_content_read_only()));
        }
        let from = origin["from"]
            .as_u64()
            .ok_or_else(|| ApiError::bad(UiMessage::error_edit_origin_missing()))?
            as usize;
        let to = origin["to"]
            .as_u64()
            .ok_or_else(|| ApiError::bad(UiMessage::error_edit_origin_missing()))?
            as usize;
        if req.source.get(from..to) != origin["raw"].as_str() {
            return Err(ApiError::bad(UiMessage::error_edit_origin_bytes_changed()));
        }
        (from, to)
    };
    let literal = weftext_engine::encode_literal(&req.text)
        .map_err(|e| ApiError::from_engine(StatusCode::BAD_REQUEST, "invalid_request", e))?;
    if req.node_key != "@body" && req.text.contains(['\r', '\n']) {
        return Err(ApiError::bad(UiMessage::error_inline_edit_only()));
    }
    let encoded = if req.node_key == "@body" {
        let body = match req.kind.as_deref().unwrap_or("paragraph") {
            "paragraph" => literal,
            "heading" => {
                let level = req.level.unwrap_or(1);
                if !(1..=9).contains(&level) {
                    return Err(ApiError::bad(UiMessage::error_heading_level_range()));
                }
                format!("{} {}", "=".repeat(level as usize), literal)
            }
            "bullet" => format!("- {literal}"),
            "strong" => format!("*{literal}*"),
            "emph" => format!("_{literal}_"),
            _ => {
                return Err(ApiError::bad(
                    UiMessage::error_body_insertion_kind_unsupported(),
                ));
            }
        };
        format!("{}{body}\n", if from > 0 { "\n\n" } else { "" })
    } else {
        literal
    };
    if !req.source.is_char_boundary(from) || !req.source.is_char_boundary(to) || from > to {
        return Err(ApiError::bad(
            UiMessage::error_edit_character_boundary_invalid(),
        ));
    }
    let start = req.source[..from].encode_utf16().count();
    let end = req.source[..to].encode_utf16().count();
    let source = format!("{}{}{}", &req.source[..from], encoded, &req.source[to..]);
    Ok(Json(
        json!({"source":source,"edit":{"from":start,"to":end,"text":encoded}}),
    ))
}

async fn link_resolve(
    State(state): State<AppState>,
    RequestJson(req): RequestJson<LinkRequest>,
) -> ApiResult {
    let loc = location(&state, &req.session_id)?;
    let target = req.target.trim();
    let parsed = url::Url::parse(target).ok();
    if let Some(url) = &parsed {
        match url.scheme() {
            "https" | "http" | "mailto" => return Ok(Json(json!({"externalUrl":url.as_str()}))),
            "weftext-node" | "weftext-workspace" | "weftext-resource" => {
                return knowledge_api::resolve_address(&state, &req.session_id, url.as_str()).await;
            }
            "file" => {}
            _ => return Err(ApiError::bad(UiMessage::error_link_kind_unsupported())),
        }
    }
    // Managed targets are opened again by stable identity. Only an explicitly
    // ordinary file may use the ordinary path route; partial/missing identity
    // evidence must not silently downgrade an application address.
    match knowledge_api::resolve_address(&state, &req.session_id, target).await {
        Ok(resolved) => return Ok(resolved),
        Err(error) if error.code == "ordinaryFile" => {}
        Err(error) => return Err(error),
    }
    if let Some(url) = parsed {
        let path = url
            .to_file_path()
            .map_err(|_| ApiError::bad(UiMessage::error_file_link_invalid()))?;
        return link_path(path, loc.root, url.fragment().map(str::to_owned));
    }
    let (path, fragment) = target
        .split_once('#')
        .map(|(a, b)| (a, Some(b.to_owned())))
        .unwrap_or((target, None));
    if path.is_empty() {
        return Ok(Json(
            json!({"path":loc.path,"root":loc.root,"fragment":fragment}),
        ));
    }
    // Standard file-URL resolution decodes percent escapes exactly once.
    let base = url::Url::from_file_path(&loc.path)
        .map_err(|_| ApiError::bad(UiMessage::error_link_source_path_invalid()))?;
    let resolved = base
        .join(path)
        .map_err(|_| ApiError::bad(UiMessage::error_file_path_invalid()))?;
    let path = resolved
        .to_file_path()
        .map_err(|_| ApiError::bad(UiMessage::error_file_path_invalid()))?;
    link_path(path, loc.root, fragment)
}

fn link_path(path: PathBuf, root: PathBuf, fragment: Option<String>) -> ApiResult {
    let path = path
        .canonicalize()
        .map_err(|_| ApiError::bad(UiMessage::error_link_target_missing()))?;
    let root = root
        .canonicalize()
        .map_err(|_| ApiError::bad(UiMessage::error_link_dependency_root_unavailable()))?;
    if !path.starts_with(&root) {
        return Err(ApiError::bad(UiMessage::error_link_outside_project_root()));
    }
    if path
        .extension()
        .is_none_or(|s| !s.eq_ignore_ascii_case("typ"))
    {
        return Err(ApiError::bad(
            UiMessage::error_ordinary_source_file_required(),
        ));
    }
    let path = ordinary_drive_path(path)?;
    let root = ordinary_drive_path(root)?;
    Ok(Json(json!({"path":path,"root":root,"fragment":fragment})))
}

// Windows canonicalize adds a verbatim-drive prefix. Containment above uses
// canonical paths; returning an ordinary drive path keeps Core's narrow local
// file policy intact. UNC/device namespaces remain unsupported.
fn ordinary_drive_path(path: PathBuf) -> Result<PathBuf, ApiError> {
    #[cfg(windows)]
    {
        use std::path::{Component, Prefix};
        let mut components = path.components();
        if let Some(Component::Prefix(prefix)) = components.next() {
            match prefix.kind() {
                Prefix::VerbatimDisk(drive) => {
                    let mut normalized = PathBuf::from(format!("{}:\\", char::from(drive)));
                    for component in components {
                        match component {
                            Component::RootDir => {}
                            Component::Normal(name) => normalized.push(name),
                            _ => {
                                return Err(
                                    ApiError::bad(UiMessage::error_file_path_unsupported()),
                                );
                            }
                        }
                    }
                    return Ok(normalized);
                }
                Prefix::Disk(_) => {}
                _ => return Err(ApiError::bad(UiMessage::error_local_drive_path_required())),
            }
        }
    }
    Ok(path)
}

async fn assets(request: Request) -> Response {
    let path = request.uri().path().trim_start_matches('/');
    if let Some(font) = path.strip_prefix("fonts/") {
        return writing_api::font_asset(font)
            .unwrap_or_else(|| StatusCode::NOT_FOUND.into_response());
    }
    let path = if path.is_empty() { "index.html" } else { path };
    let Some(file) = ASSETS.get_file(path) else {
        return StatusCode::NOT_FOUND.into_response();
    };
    let mime = mime_guess::from_path(path).first_or_octet_stream();
    (
        [(header::CONTENT_TYPE, mime.as_ref())],
        Body::from(file.contents().to_vec()),
    )
        .into_response()
}

fn notes_worker_main() -> Result<(), Box<dyn std::error::Error>> {
    use std::io::Read;
    let mut bytes = Vec::new();
    std::io::stdin()
        .take(frozen_worker::MAX_INPUT_BYTES as u64 + 1)
        .read_to_end(&mut bytes)?;
    frozen_worker::execute(frozen_worker::Role::Notes, &bytes, &mut std::io::stdout())
}

/// Add read-navigation structure from this exact native compilation. This is
/// deliberately an App response product, rather than another compile, parser or
/// library-wide knowledge scan. Paged output has its own tree-free contract.
fn flow_render_response(
    output: &weftext_engine::RenderOutput,
    source: &str,
) -> Result<Value, serde_json::Error> {
    let structure = weftext_knowledge::heading_structure(output.tree.as_ref(), source, 5_000);
    let mut response = serde_json::to_value(output)?;
    response["headingStructure"] = serde_json::to_value(structure)?;
    Ok(response)
}

fn worker_main() -> Result<(), Box<dyn std::error::Error>> {
    use std::io::{Read, Write};
    let mut input = String::new();
    std::io::stdin()
        .take(frozen_worker::MAX_INPUT_BYTES as u64 + 1)
        .read_to_string(&mut input)?;
    frozen_worker::execute(
        frozen_worker::Role::Render,
        input.as_bytes(),
        &mut std::io::stdout().lock(),
    )?;
    std::io::stdout().flush()?;
    Ok(())
}

#[cfg(test)]
mod render_heading_structure_tests {
    use super::*;

    fn frozen(source: &str) -> weftext_engine::FrozenRenderRequest {
        let root = std::env::current_dir().unwrap();
        weftext_engine::FrozenRenderRequest {
            source: source.into(),
            path: root.join("outline-response.typ"),
            root,
            files: Default::default(),
            style: None,
        }
    }

    #[test]
    fn render_heading_structure_serializes_the_same_frozen_native_product() {
        let source = "= Draft 😀\n#heading(level: 10)[Deep]\n#figure(rect(width: 10pt, height: 10pt), kind: image, caption: [Picture])\n#figure(table(columns: 1, [Cell]), caption: [Data])\n#figure(raw(\"print(1)\", block: true), caption: [Listing])\n#set math.equation(numbering: \"(1)\")\n$ x = 1 $";
        let engine = weftext_engine::Engine::new_with_system_fonts(false).unwrap();
        let output = engine.render_frozen(&frozen(source)).unwrap();
        assert!(output.ok, "{:?}", output.diagnostics);
        let expected = weftext_knowledge::heading_structure(output.tree.as_ref(), source, 5_000);
        let response = flow_render_response(&output, source).unwrap();
        assert_eq!(
            response["headingStructure"],
            serde_json::to_value(&expected).unwrap()
        );
        assert_eq!(
            response["tree"],
            serde_json::to_value(&output.tree).unwrap()
        );
        assert_eq!(
            response["sourceInfo"],
            serde_json::to_value(&output.source_info).unwrap()
        );
        assert_eq!(response["headingStructure"]["coverage"], "complete");
        assert_eq!(
            expected
                .items
                .iter()
                .map(|item| item.kind)
                .collect::<Vec<_>>(),
            vec!["heading", "heading", "figure", "table", "code", "equation"]
        );
        assert_eq!(expected.items[1].level, 10);
        assert!(
            expected
                .items
                .iter()
                .all(|item| item.range.as_ref().is_none_or(|range| range.verify(source)))
        );
        assert!(expected.items[0].range.is_some());
        assert!(
            expected.items[1].generated,
            "generated headings do not acquire a source address"
        );
        assert!(expected.items[1].range.is_none());
    }

    #[test]
    fn render_heading_structure_tracks_new_source_and_clears_failed_compilation() {
        let engine = weftext_engine::Engine::new_with_system_fonts(false).unwrap();
        for (source, text) in [("= Original", "Original"), ("= Changed 😀", "Changed 😀")] {
            let output = engine.render_frozen(&frozen(source)).unwrap();
            assert!(output.ok, "{:?}", output.diagnostics);
            let response = flow_render_response(&output, source).unwrap();
            assert_eq!(
                response["headingStructure"]["items"]
                    .as_array()
                    .unwrap()
                    .len(),
                1
            );
            assert_eq!(response["headingStructure"]["items"][0]["text"], text);
            assert_eq!(
                response["headingStructure"]["items"][0]["range"]["raw"],
                source
            );
        }
        let source = "#unknown-outline-function()";
        let output = engine.render_frozen(&frozen(source)).unwrap();
        assert!(!output.ok);
        assert!(output.tree.is_none());
        let response = flow_render_response(&output, source).unwrap();
        assert_eq!(
            response["headingStructure"],
            json!({"coverage":"partial","truncated":false,"items":[]})
        );
    }
}
