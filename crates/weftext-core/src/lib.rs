//! Local MVP persistence; this is deliberately not the full Core sync/schema protocol.
pub(crate) mod author_order;
mod backend;
pub use author_order::{
    NavigationOrderMember, NavigationOrderSnapshot, navigation_orders_changed,
    validate_workspace_settings,
};
#[cfg(all(
    any(target_os = "macos", target_os = "ios"),
    feature = "apple-settled-read"
))]
pub use weftext_enrollment::DarwinApfsReadLease;
#[cfg(all(
    any(target_os = "macos", all(target_os = "ios", target_abi = "sim")),
    feature = "apple-private-author-probe"
))]
pub use weftext_enrollment::{DarwinApfsPersistentIdentity, DarwinApfsReadDirectory};
mod capture_draft;
mod compile_dependencies;
mod query_product_index;
pub use capture_draft::{
    CaptureAuthorInput, CaptureAuthorRawInput, CaptureAuthorRecovery, CaptureAuthorTexts,
    CaptureBodyMode, CaptureCreationRequest, CaptureDetachedAuthorInput, CaptureDetachedRawInput,
    CaptureDraft, CaptureFieldInput, CaptureFieldValueState, CaptureFlushReceipt, CaptureFormBasis,
    CaptureInput, CaptureInputCut, CaptureMutation, CaptureMutationCommand, CaptureMutationKind,
    CaptureMutationLookup, CaptureMutationTarget, CaptureParent, CapturePendingIdentity,
    CaptureRawAuthor, CaptureRawBinding, CaptureRawInput, CaptureRawProvenance,
    CaptureRawRetirement, CaptureResolvedTarget, CaptureStorageStatus, CaptureTarget, CaptureText,
    FrozenCaptureRequest, MAX_CAPTURE_DOMAIN_BYTES, MAX_CAPTURE_RECORD_BYTES, MAX_CAPTURE_RECORDS,
};
pub use compile_dependencies::{
    CompileDependency, CompileDependencyKind, CompileDependencyStatus, CompileDependencyWitness,
};
pub use query_product_index::{IndexedQueryProduct, QueryProductCut, QueryProductKey};
mod device_state;
mod directory_identity;
pub use device_state::DeviceIdentity;
mod profile_identity;
pub use profile_identity::{QualifiedProfile, qualify_existing_profile, qualify_profile};
mod client_preferences;
pub use client_preferences::{ClientPreferences, ClientPreferencesSnapshot};
mod desktop_preferences;
pub use desktop_preferences::{DesktopPreferences, DesktopPreferencesSnapshot};
#[cfg(all(test, windows))]
mod compile_input_tests;
#[cfg(all(test, windows))]
mod device_state_tests;
mod draft_recovery;
mod exchange;
mod export_read;
mod file_save_scope;
use file_save_scope::{FileSaveData, QualifiedInputScope};
mod history;
mod hosted;
mod hosted_destination;
pub use hosted_destination::{HostedDestination, HostedUniqueChild, HostedUniqueMember};
mod recognition;
pub mod reminder_device_state;
mod reminder_schedule;
#[cfg(all(test, windows))]
mod tag_write_guard_tests;
pub use hosted::{
    ActorContentImportReceipt, ActorDefinitionProposal, ActorDefinitionStatus, ActorFeatureStatus,
    ActorFieldStatus, ActorHistoryRestoreStatus, ActorOwnerBackupStatus, ActorSaveStatus,
    ActorStructureNode, ActorStructureReceipt, ContentImportMember, FeatureTreeWitness,
    HostedDefinitionReservationRequest, HostedNavigationIntent, HostedSaveRequest,
    OwnerBackupArtifact,
};
#[cfg(all(test, windows))]
mod history_tests;
mod inventory;
mod journal;
mod library_creation;
mod local_operation;
mod managed_save_recovery;
mod original_delivery;
pub use library_creation::{
    InitialLibraryStyle, InitialRootNote, LibraryCreateOptions, root_query_presets,
};
mod operations;
mod query_scope;
mod resource;
mod resource_collection;
mod resource_diagnostics;
pub use resource::{
    MissingResourceWitness, QualifiedResource, QualifiedResourceInput, ResourceWitness,
};
pub use resource_collection::{
    QualifiedResourceCollection, ResourceCollectionEntry, ResourceCollectionWitness,
};
#[cfg(all(test, windows))]
mod library_resource_tests;
#[cfg(all(test, windows))]
mod query_scope_tests;
pub use query_scope::{
    QualifiedQueryNode, QualifiedQueryScope, QueryNodeWitness, QueryScopeWitness,
};
pub mod sync;
mod transaction_recovery;
pub use directory_identity::{
    NavigationPreparation, NavigationTarget, TagAssignment, TagRecord, TagRegistrySnapshot,
};
pub use draft_recovery::{
    DocumentDraftEvidence, DocumentDraftFlush, DocumentDraftReceipt, DraftAlternative, DraftRole,
    ResumeDraftRequest,
};
pub use exchange::{NativeExport, NativeExportWitness};
pub use history::{
    HistoryComparison, HistoryRead, HistoryRestoreRequest, HistoryRestoreResult,
    HistoryRestoreStatus, HistoryRetention, HistoryTimeline, HistoryVersion,
};
#[cfg(test)]
mod error_contract_tests;
#[cfg(all(test, windows))]
mod recovery_tests;

pub use backend::BackendContext;
#[cfg(target_os = "android")]
pub use backend::android as android_storage;
use backend::{FileIdentity, FileStamp, ParentGuard, stamp};
pub use inventory::validate_library_rules;
pub use inventory::{Inventory, InventoryEntry, InventoryResource};
pub use journal::RecoveryInfo;
pub use managed_save_recovery::{
    ManagedSaveCandidate, ManagedSaveCandidates, ManagedSaveDisposition,
};
pub use operations::search::{LibrarySearchNote, LibrarySearchPage};
pub use operations::{
    AdmittedCompileSnapshot, AdmittedSnapshot, ConfigDocument, ConfigRole, FileChange,
    LibraryStyleDocument, LibraryStyleWitness, ManagedResource, ManagedResourcePreview,
    ManagedResourcePreviewItem, ManagedResourceSnapshotBatch, ManagedResourceSource,
    OperationChange, OperationIntent, OperationPreview, OperationReceipt, OperationRequest,
    QualifiedNode, SavedOperationSource, SnapshotFile, SnapshotSet, SnapshotWitness, TrashEntry,
};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::collections::{BTreeMap, HashMap};
#[cfg(all(test, windows))]
use std::fs;
#[cfg(all(test, windows))]
use std::fs::File;
#[cfg(all(test, windows))]
use std::fs::OpenOptions;
use std::io::{Read, Seek, SeekFrom, Write};
use std::path::{Component, Path, PathBuf};
use uuid::Uuid;
pub use weftext_messages::{
    DiagnosticOrigin, ErrorCauses, ErrorDescription, RawDiagnostic, UiMessage,
};

pub type Result<T> = std::result::Result<T, CoreError>;
pub const MAX_SOURCE_BYTES: usize = 2 * 1024 * 1024;
pub const STORAGE_PROFILE: &str = "weftext.qualified-fs.v2";

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CoreError {
    pub code: String,
    #[serde(flatten)]
    pub description: Box<ErrorDescription>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub current_source: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub details: Option<CoreErrorDetails>,
    #[serde(skip)]
    os_error: Option<i32>,
}
impl std::ops::Deref for CoreError {
    type Target = ErrorDescription;
    fn deref(&self) -> &Self::Target {
        &self.description
    }
}
impl std::ops::DerefMut for CoreError {
    fn deref_mut(&mut self) -> &mut Self::Target {
        &mut self.description
    }
}
/// Independent problems stay independent of the bounded causal chain.
/// All groups are produced from already bounded Core/data inputs, never decoded as requests.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase", deny_unknown_fields)]
pub enum CoreErrorDetails {
    Aggregate { groups: Vec<ErrorDetailGroup> },
}
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase", deny_unknown_fields)]
pub enum ErrorDetailGroup {
    SemanticEvidence {
        gaps: Vec<sync::UnfulfilledEvidence>,
    },
    Data {
        classification: weftext_data::DataErrorKind,
        diagnostics: Vec<ErrorDescription>,
    },
    Product {
        #[serde(skip_serializing_if = "Option::is_none")]
        code: Option<String>,
        diagnostics: Vec<ErrorDescription>,
    },
}
/// A computed product status or warning; recovery source remains in its original error channel.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct CoreDescription {
    pub explanation: UiMessage,
    pub diagnostics: Vec<RawDiagnostic>,
    pub causes: ErrorCauses,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub details: Option<CoreErrorDetails>,
}
impl CoreDescription {
    pub fn new(explanation: UiMessage) -> Self {
        Self::from(ErrorDescription::new(explanation))
    }
    pub fn into_parts(self) -> (ErrorDescription, Option<CoreErrorDetails>) {
        (
            ErrorDescription {
                explanation: self.explanation,
                diagnostics: self.diagnostics,
                causes: self.causes,
            },
            self.details,
        )
    }
    pub fn into_error(self, code: &str) -> CoreError {
        let (description, details) = self.into_parts();
        let mut error = CoreError::new(code, description);
        error.details = details;
        error
    }
    pub fn diagnostic(mut self, origin: DiagnosticOrigin, text: impl Into<String>) -> Self {
        self.diagnostics.push(RawDiagnostic {
            origin,
            text: text.into(),
        });
        self
    }
}
impl From<UiMessage> for CoreDescription {
    fn from(explanation: UiMessage) -> Self {
        Self::new(explanation)
    }
}
impl From<ErrorDescription> for CoreDescription {
    fn from(description: ErrorDescription) -> Self {
        Self {
            explanation: description.explanation,
            diagnostics: description.diagnostics,
            causes: description.causes,
            details: None,
        }
    }
}
impl From<CoreError> for CoreDescription {
    fn from(error: CoreError) -> Self {
        let description = *error.description;
        let mut groups = match error.details {
            Some(CoreErrorDetails::Aggregate { groups }) => groups,
            None => Vec::new(),
        };
        groups.push(ErrorDetailGroup::Product {
            code: Some(error.code),
            diagnostics: Vec::new(),
        });
        Self {
            explanation: description.explanation,
            diagnostics: description.diagnostics,
            causes: description.causes,
            details: Some(CoreErrorDetails::Aggregate { groups }),
        }
    }
}
impl CoreError {
    pub fn new(code: &str, description: impl Into<ErrorDescription>) -> Self {
        let description = description.into();
        Self {
            code: code.into(),
            description: Box::new(description),
            current_source: None,
            details: None,
            os_error: None,
        }
    }
    pub fn diagnostic(mut self, origin: DiagnosticOrigin, text: impl Into<String>) -> Self {
        self.diagnostics.push(RawDiagnostic {
            origin,
            text: text.into(),
        });
        self
    }
    fn into_description(self) -> ErrorDescription {
        *self.description
    }
    pub fn from_data(code: &str, error: weftext_data::DataError) -> Self {
        let (classification, description, details) = error.into_parts();
        let mut error = Self::new(code, description);
        error.details = Some(CoreErrorDetails::Aggregate {
            groups: vec![ErrorDetailGroup::Data {
                classification,
                diagnostics: details
                    .map(weftext_data::DataErrorDetails::into_diagnostics)
                    .unwrap_or_default(),
            }],
        });
        error
    }
    pub fn from_export(code: &str, error: weftext_export::ExportError) -> Self {
        let (description, diagnostics) = error.into_parts();
        Self::from_product(code, None, description, diagnostics)
    }
    pub fn from_engine(code: &str, error: weftext_engine::EngineError) -> Self {
        let (description, diagnostics) = error.into_parts();
        Self::from_product(code, None, description, diagnostics)
    }
    pub fn from_native(error: weftext_export::exchange::NativeError) -> Self {
        let code = error.code.clone();
        let (description, diagnostics) = error.into_parts();
        Self::from_product(&code, None, description, diagnostics)
    }
    pub fn from_knowledge(code: &str, error: weftext_knowledge::KnowledgeError) -> Self {
        let source_code = error.code.clone();
        let (description, diagnostics) = error.into_parts();
        Self::from_product(code, Some(source_code), description, diagnostics)
    }
    pub fn from_product(
        code: &str,
        source_code: Option<String>,
        description: ErrorDescription,
        diagnostics: Vec<ErrorDescription>,
    ) -> Self {
        let mut error = Self::new(code, description);
        if source_code.is_some() || !diagnostics.is_empty() {
            error.details = Some(CoreErrorDetails::Aggregate {
                groups: vec![ErrorDetailGroup::Product {
                    code: source_code,
                    diagnostics,
                }],
            });
        }
        error
    }
    pub fn from_descriptions(
        code: &str,
        explanation: UiMessage,
        descriptions: Vec<CoreDescription>,
    ) -> Self {
        let mut error = Self::new(code, explanation);
        let mut diagnostics = Vec::with_capacity(descriptions.len());
        for description in descriptions {
            let (description, details) = description.into_parts();
            diagnostics.push(description);
            if let Some(CoreErrorDetails::Aggregate { groups }) = details {
                for group in groups {
                    error.add_detail_group(group);
                }
            }
        }
        if !diagnostics.is_empty() {
            error.add_detail_group(ErrorDetailGroup::Product {
                code: None,
                diagnostics,
            });
        }
        error
    }
    pub fn add_detail_group(&mut self, group: ErrorDetailGroup) {
        match &mut self.details {
            Some(CoreErrorDetails::Aggregate { groups }) => groups.push(group),
            None => {
                self.details = Some(CoreErrorDetails::Aggregate {
                    groups: vec![group],
                })
            }
        }
    }
    pub fn caused_by(mut self, mut cause: CoreError) -> Self {
        let code = cause.code.clone();
        if self.current_source.is_none() {
            self.current_source = cause.current_source.take();
        }
        let mut description = ErrorDescription::new(self.explanation.clone());
        description.causes = std::mem::take(&mut self.causes);
        if let Some(CoreErrorDetails::Aggregate { groups }) = cause.details.take() {
            for group in groups {
                self.add_detail_group(group);
            }
        }
        match description.try_caused_by(code, cause.into_description()) {
            Ok(description) => self.causes = description.causes,
            Err(boundary) => {
                if !boundary.outer.causes.as_slice().is_empty() {
                    self.add_detail_group(ErrorDetailGroup::Product {
                        code: Some(self.code.clone()),
                        diagnostics: vec![boundary.outer],
                    });
                }
                self.causes =
                    ErrorCauses::one(boundary.code.clone(), boundary.original.explanation.clone());
                self.add_detail_group(ErrorDetailGroup::Product {
                    code: Some(boundary.code),
                    diagnostics: vec![boundary.original],
                });
            }
        }
        self
    }
    pub(crate) fn os_error(&self) -> Option<i32> {
        self.os_error
    }
    fn conflict(explanation: UiMessage, source: &[u8]) -> Self {
        let mut error = Self::new("conflict", explanation);
        error.current_source = String::from_utf8(source.to_vec()).ok();
        error
    }
}
impl std::fmt::Display for CoreError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(
            f,
            "{}: {}",
            self.code,
            self.explanation
                .render(weftext_messages::UiLocale::default())
        )?;
        for diagnostic in &self.diagnostics {
            write!(f, "\n{:?}: {}", diagnostic.origin, diagnostic.text)?;
        }
        Ok(())
    }
}
impl std::error::Error for CoreError {}
impl From<std::io::Error> for CoreError {
    fn from(value: std::io::Error) -> Self {
        if let Some(original) = value
            .get_ref()
            .and_then(|error| error.downcast_ref::<CoreError>())
        {
            return original.clone();
        }
        let code = match value.kind() {
            std::io::ErrorKind::AlreadyExists => "exists",
            std::io::ErrorKind::NotFound => "missing",
            std::io::ErrorKind::PermissionDenied => "permissionDenied",
            _ => "io",
        };
        if let Some(original) = value
            .get_ref()
            .and_then(|error| error.downcast_ref::<ErrorDescription>())
        {
            return Self::new(code, original.clone());
        }
        let os_error = value.raw_os_error();
        let mut error = Self::new(code, UiMessage::error_core_io_failure())
            .diagnostic(DiagnosticOrigin::Os, value.to_string());
        error.os_error = os_error;
        error
    }
}
impl From<serde_json::Error> for CoreError {
    fn from(value: serde_json::Error) -> Self {
        Self::new("invalidState", UiMessage::error_core_json_failure())
            .diagnostic(DiagnosticOrigin::Json, value.to_string())
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OpenedDocument {
    pub session_id: String,
    /// Core-issued identity of the saved projection installed by this open.
    pub view_input_id: String,
    pub path: String,
    pub root: String,
    pub source: String,
    pub base_id: String,
    pub kind: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub node_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub workspace_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub recovered_draft: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub recovered_draft_base_source: Option<String>,
    pub recovered_draft_conflict: bool,
    pub recovered_draft_variants: Vec<DraftAlternative>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub recovered_draft_witness: Option<String>,
}
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct SaveRequest {
    pub session_id: String,
    pub base_id: String,
    pub source: String,
    pub operation_id: String,
}
/// One interactive author cut. Transport ordering and actual edit identity are
/// separate: repeating a persist does not manufacture another author edit.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct DraftInputRequest {
    pub session_id: String,
    pub source: String,
    pub input_revision: u64,
    pub input_id: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub base_id: Option<String>,
    /// Explicitly imported input without a current basis witness. This never
    /// grants a known Base or permission to commit without comparison.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub retained_base_source: Option<String>,
}
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct SaveAsRequest {
    pub session_id: String,
    pub path: String,
    pub source: String,
    pub operation_id: String,
}
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Receipt {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub revision_id: Option<String>,
    pub operation_id: String,
    pub status: String,
    pub path: String,
    pub base_id: String,
}
/// The original journal stores only Receipt. Recovery delivery is transient.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SaveOutcome {
    #[serde(flatten)]
    pub receipt: Receipt,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub recovery_issue: Option<RecoveryIssue>,
}
pub type RecoveryIssue = CoreError;
impl SaveOutcome {
    fn committed(receipt: Receipt) -> Self {
        Self {
            receipt,
            recovery_issue: None,
        }
    }
}
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LibraryInfo {
    pub operation_id: String,
    pub root: String,
    pub workspace_id: String,
    pub status: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub root_note_path: Option<String>,
}

#[derive(Clone)]
struct Session {
    root: PathBuf,
    actor: Option<String>,
    path: PathBuf,
    base_id: String,
    view_input_id: String,
    bytes: Vec<u8>,
    stamp: FileStamp,
    file_scope: Result<QualifiedInputScope>,
    node_id: Option<String>,
    conflicting_draft: Option<Draft>,
    draft_placement_pending: bool,
    // Generated by Core for this input producer, never selected by an HTTP
    // caller. A reopened document starts a new producer; it cannot silently
    // coalesce a different surface's already acknowledged proposal.
    draft_producer_id: String,
    draft_witness: Option<String>,
    draft_input: Option<DraftAlternative>,
    // Monotonic ACK within one active producer, not a transferable capability.
    draft_input_revision: Option<u64>,
    // Bounded transient admission digests, not another durable author source.
    draft_cuts: BTreeMap<u64, DraftCut>,
}
#[derive(Clone)]
struct DraftCut {
    source_digest: String,
    input_id: String,
    basis_digest: String,
    evidence: DocumentDraftEvidence,
}
#[derive(Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct Draft {
    scope: QualifiedInputScope,
    identity: FileIdentity,
    path: String,
    base_source: String,
    source: String,
    base_known: bool,
    alternatives: Vec<DraftAlternative>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    producer_id: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    input_id: Option<String>,
    role: draft_recovery::DraftRole,
}
#[derive(Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct WorkspaceConfig {
    version: u32,
    workspace_id: String,
    storage_profile: String,
    schema_support: String,
    sync_support: String,
}
#[derive(Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Birth {
    node_id: String,
    workspace_id: String,
    identity: FileIdentity,
}

/// A queued local editor write and its private completion channel.
pub struct PendingOrderedDraft {
    pub request: DraftInputRequest,
    pub complete: Box<dyn FnOnce(Result<DocumentDraftEvidence>) + Send>,
}

type QueryDraftSource = std::sync::Arc<dyn Fn() -> Option<PendingOrderedDraft> + Send + Sync>;

pub struct Core {
    backend: BackendContext,
    actor_library: Option<hosted::ActorLibraryBinding>,
    actor_library_path: Option<PathBuf>,
    actor: Option<String>,
    _instance_lock: backend::BoundFile,
    _data_guard: ParentGuard,
    _private_guards: Vec<ParentGuard>,
    data_dir: PathBuf,
    sessions: HashMap<String, Session>,
    query_drafts: Option<QueryDraftSource>,
    operations: HashMap<String, journal::Plan>,
    committed_sequence: std::sync::atomic::AtomicU64,
    snapshots: HashMap<String, operations::SnapshotBinding>,
    style_bases: HashMap<String, operations::StyleBasis>,
    admitted_cuts: HashMap<String, operations::AdmittedBasis>,
    compile_dependency_cuts: HashMap<String, compile_dependencies::CompileDependencyCut>,
    query_text_index: weftext_data::QueryTextIndex,
    query_product_index: Option<query_product_index::QueryProductIndex>,
}
const PRIVATE_PROFILE_DIRECTORIES: [&str; 7] = [
    "journal",
    "drafts",
    "draft-history",
    device_state::DEVICE_STATE_ROOT,
    capture_draft::CAPTURE_DIRECTORY,
    capture_draft::CAPTURE_STAGING_DIRECTORY,
    "capture-staging/local",
];

enum ProfileAdmission<'a> {
    CreateOrOpen,
    Existing {
        physical_identity: &'a str,
        device_id: &'a str,
    },
    #[cfg(any(
        all(target_os = "android", feature = "android-settled-read"),
        all(
            any(target_os = "macos", target_os = "ios"),
            feature = "apple-settled-read"
        )
    ))]
    SettledRead,
}

impl Core {
    /// Poll the local editor only at explicit unlocked-leaf boundaries in a
    /// read-only Query capture. The caller retains the exclusive Core lease.
    pub fn with_query_draft_checkpoints<T>(
        &mut self,
        source: std::sync::Arc<dyn Fn() -> Option<PendingOrderedDraft> + Send + Sync>,
        read: impl FnOnce(&mut Self) -> T,
    ) -> T {
        let previous = self.query_drafts.replace(source);
        let result = read(self);
        self.query_drafts = previous;
        result
    }

    fn query_draft_checkpoint(&mut self) -> Result<()> {
        query_read_checkpoint()?;
        let source = self.query_drafts.take();
        if let Some(PendingOrderedDraft { request, complete }) =
            source.as_ref().and_then(|poll| poll())
        {
            // A draft may need original journal reads of its own. It does
            // not inherit the enclosing Query's stop flag or draft polling.
            complete(weftext_data::without_query_stop(|| {
                self.persist_draft_ordered(request)
            }));
        }
        self.query_drafts = source;
        Ok(())
    }

    pub fn query_text_index(&self, scope: &[&str]) -> weftext_data::QueryTextIndex {
        self.query_text_index.scoped(scope)
    }

    pub fn check_session_base(&self, session_id: &str, base_id: &str) -> Result<()> {
        self.backend.check_path(&self.data_dir)?;
        self.check_actor_session(session_id)?;
        let session = self
            .sessions
            .get(session_id)
            .ok_or_else(|| CoreError::new("sessionMissing", UiMessage::error_reopen_source()))?;
        if session.base_id != base_id || session.conflicting_draft.is_some() {
            return Err(CoreError::new(
                "staleBase",
                UiMessage::error_opened_source_basis_unqualified(),
            ));
        }
        self.check_pending(&session.path)?;
        #[cfg(all(target_os = "android", feature = "android-storage-fixture"))]
        if self.backend.android_drafts_enabled() {
            let (_, bytes, stamp) = self
                .backend
                .read_android_original_source(&session.path, Some(&session.root))?;
            if stamp != session.stamp || bytes != session.bytes {
                return Err(CoreError::new(
                    "staleBase",
                    UiMessage::error_source_object_changed_after_open(),
                ));
            }
            return Ok(());
        }
        let guard = ParentGuard::acquire(&self.backend, &session.path)?;
        let observe_open_source = || {
            let mut file = guard.open_file(false, false)?;
            Ok::<_, CoreError>(
                stamp(&file)? == session.stamp && read_source(&mut file)? == session.bytes,
            )
        };
        #[cfg(any(
            all(test, target_os = "macos", feature = "apple-settled-read"),
            all(
                any(target_os = "macos", all(target_os = "ios", target_abi = "sim")),
                feature = "apple-private-author-probe"
            )
        ))]
        let matches = match guard.read_fixture_source()? {
            Some((bytes, stamp)) => stamp == session.stamp && bytes == session.bytes,
            None => observe_open_source()?,
        };
        #[cfg(not(any(
            all(test, target_os = "macos", feature = "apple-settled-read"),
            all(
                any(target_os = "macos", all(target_os = "ios", target_abi = "sim")),
                feature = "apple-private-author-probe"
            )
        )))]
        let matches = observe_open_source()?;
        if !matches {
            return Err(CoreError::new(
                "staleBase",
                UiMessage::error_source_object_changed_after_open(),
            ));
        }
        Ok(())
    }
    pub fn new(data_dir: impl AsRef<Path>) -> Result<Self> {
        Self::with_backend(data_dir, BackendContext::local()?)
    }
    pub fn with_backend(data_dir: impl AsRef<Path>, backend: BackendContext) -> Result<Self> {
        Self::open_profile(data_dir.as_ref(), backend, ProfileAdmission::CreateOrOpen)
    }
    /// Reopen only the exact existing physical profile and already qualified
    /// device. Missing roots, lock or private namespaces are never created.
    pub fn open_existing(
        data_dir: impl AsRef<Path>,
        physical_identity: &str,
        device_id: &str,
    ) -> Result<Self> {
        Self::open_profile(
            data_dir.as_ref(),
            BackendContext::local()?,
            ProfileAdmission::Existing {
                physical_identity,
                device_id,
            },
        )
    }

    /// Open the exact Android descriptor-bound profile with an original empty
    /// journal. This feature admits a bounded reader without layout repair.
    #[cfg(all(target_os = "android", feature = "android-settled-read"))]
    pub fn open_android_settled(
        no_backup_coordinates: PathBuf,
        original: android_storage::AndroidEmptyJournalProfile,
    ) -> Result<(Self, PathBuf)> {
        Self::open_android_read_profile(
            no_backup_coordinates,
            backend::android::settled::OriginalProfile::Empty(original),
        )
    }

    /// Admit exactly one previously selected app-private Typst source.
    #[cfg(all(target_os = "android", feature = "android-settled-read"))]
    pub fn open_android_original_source(
        no_backup_coordinates: PathBuf,
        original: android_storage::AndroidOriginalSource,
    ) -> Result<(Self, PathBuf)> {
        Self::open_android_read_profile(
            no_backup_coordinates,
            backend::android::settled::OriginalProfile::Source(original),
        )
    }

    #[cfg(all(target_os = "android", feature = "android-settled-read"))]
    fn open_android_read_profile(
        no_backup_coordinates: PathBuf,
        original: backend::android::settled::OriginalProfile,
    ) -> Result<(Self, PathBuf)> {
        let backend = BackendContext::android_settled(no_backup_coordinates, original)?;
        let path = backend.android_profile_coordinates().to_path_buf();
        let core = Self::open_profile(&path, backend, ProfileAdmission::SettledRead)?;
        Ok((core, path))
    }

    /// Open the original app-private APFS profile under its already-held lease.
    #[cfg(all(
        any(target_os = "macos", target_os = "ios"),
        feature = "apple-settled-read"
    ))]
    pub fn open_apple_settled(original: DarwinApfsReadLease) -> Result<(Self, PathBuf)> {
        let backend = BackendContext::apple_settled(original)?;
        let path = backend.apple_profile_coordinates().to_path_buf();
        let core = Self::open_profile(&path, backend, ProfileAdmission::SettledRead)?;
        Ok((core, path))
    }

    /// Open the one ordinary source and operation selected by the native APFS probe.
    #[cfg(all(
        any(target_os = "macos", all(target_os = "ios", target_abi = "sim")),
        feature = "apple-private-author-probe"
    ))]
    pub fn open_apple_author_probe(
        original: DarwinApfsReadLease,
        operation_id: &str,
        source: &std::ffi::OsStr,
        identities: (DarwinApfsPersistentIdentity, DarwinApfsPersistentIdentity),
    ) -> Result<(Self, PathBuf)> {
        let backend =
            BackendContext::apple_author_fixture(original, operation_id, source, identities)?;
        let path = backend.apple_profile_coordinates().to_path_buf();
        let core = Self::open_profile(&path, backend, ProfileAdmission::SettledRead)?;
        Ok((core, path))
    }

    /// Recheck the descriptor-bound cut before accepting a settled bootstrap.
    #[cfg(any(
        all(target_os = "android", feature = "android-settled-read"),
        all(
            any(target_os = "macos", target_os = "ios"),
            feature = "apple-settled-read"
        )
    ))]
    pub fn verify_settled_profile(&self) -> Result<()> {
        self.backend.check_path(&self.data_dir)
    }

    fn open_profile(
        data_dir: &Path,
        backend: BackendContext,
        admission: ProfileAdmission<'_>,
    ) -> Result<Self> {
        let (expected, create, settled) = match admission {
            ProfileAdmission::CreateOrOpen => (None, true, false),
            ProfileAdmission::Existing {
                physical_identity,
                device_id,
            } => (Some((physical_identity, device_id)), false, false),
            #[cfg(any(
                all(target_os = "android", feature = "android-settled-read"),
                all(
                    any(target_os = "macos", target_os = "ios"),
                    feature = "apple-settled-read"
                )
            ))]
            ProfileAdmission::SettledRead => (None, false, true),
        };
        let data_dir = absolute_path(data_dir)?;
        let original = if let Some((physical_identity, _)) = expected {
            let profile = profile_identity::qualify_existing_profile(&data_dir)?;
            if profile.physical_identity() != physical_identity {
                return Err(CoreError::new(
                    "scopeChanged",
                    UiMessage::error_core_existing_profile_physical_identity_changed(),
                ));
            }
            Some(profile)
        } else {
            None
        };
        backend.check_path(&data_dir)?;
        if create {
            backend.create_private_directory(&data_dir)?;
        }
        let data_guard = ParentGuard::acquire(&backend, &data_dir.join("instance.lock"))?;
        let instance_lock = instance_lock(&backend, &data_dir, create, !settled)?;
        if create {
            backend.create_private_directory(&data_dir.join("journal"))?;
            backend.create_private_directory(&data_dir.join("drafts"))?;
            backend.create_private_directory(&data_dir.join("draft-history"))?;
            backend.create_private_directory(&data_dir.join(device_state::DEVICE_STATE_ROOT))?;
            backend.create_private_directory(&data_dir.join(capture_draft::CAPTURE_DIRECTORY))?;
            backend.create_private_directory(
                &data_dir.join(capture_draft::CAPTURE_STAGING_DIRECTORY),
            )?;
            backend.create_private_directory(
                &data_dir
                    .join(capture_draft::CAPTURE_STAGING_DIRECTORY)
                    .join("local"),
            )?;
        }
        let private_guards = PRIVATE_PROFILE_DIRECTORIES
            .into_iter()
            .map(|name| {
                ParentGuard::acquire(&backend, &data_dir.join(name).join(".private-prospective"))
            })
            .collect::<Result<Vec<_>>>()?;
        let mut core = Self {
            backend,
            actor_library: None,
            actor_library_path: None,
            actor: None,
            _instance_lock: instance_lock,
            _data_guard: data_guard,
            _private_guards: private_guards,
            data_dir,
            sessions: HashMap::new(),
            query_drafts: None,
            operations: HashMap::new(),
            committed_sequence: std::sync::atomic::AtomicU64::new(0),
            snapshots: HashMap::new(),
            style_bases: HashMap::new(),
            admitted_cuts: HashMap::new(),
            compile_dependency_cuts: HashMap::new(),
            query_text_index: Default::default(),
            query_product_index: None,
        };
        if let Some((_, device_id)) = expected {
            let device = core.existing_device_identity()?;
            if !device.is_current || device.id != device_id {
                return Err(CoreError::new(
                    "scopeChanged",
                    UiMessage::error_core_existing_profile_device_identity_changed(),
                ));
            }
        }
        // Existing profiles are admitted by original physical and device
        // identity before this point. They too must complete the one-time
        // object-preserving relocation; refusing them would strand the
        // original journal simply because the GUI uses open_existing().
        core.initialize_journal_layout(!settled)?;
        core.load_journals()?;
        drop(original);
        Ok(core)
    }
    #[cfg(all(target_os = "android", feature = "android-settled-read"))]
    fn read_document_source(
        &self,
        path: &Path,
        root: Option<PathBuf>,
    ) -> Result<(PathBuf, Vec<u8>, FileStamp)> {
        self.backend
            .read_android_original_source(path, root.as_deref())
    }

    #[cfg(not(all(target_os = "android", feature = "android-settled-read")))]
    fn read_document_source(
        &self,
        path: &Path,
        root: Option<PathBuf>,
    ) -> Result<(PathBuf, Vec<u8>, FileStamp)> {
        self.check_pending(path)?;
        let root = absolute_path(&root.unwrap_or_else(|| path.parent().unwrap().to_path_buf()))?;
        if !path.starts_with(&root) {
            return Err(CoreError::new(
                "outsideRoot",
                UiMessage::error_source_outside_selected_root(),
            ));
        }
        self.backend.check_path(&root)?;
        self.actor_library_for_root(&root)?;
        let guard = ParentGuard::acquire(&self.backend, path)?;
        #[cfg(any(
            all(test, target_os = "macos", feature = "apple-settled-read"),
            all(
                any(target_os = "macos", all(target_os = "ios", target_abi = "sim")),
                feature = "apple-private-author-probe"
            )
        ))]
        if let Some((bytes, observed)) = guard.read_fixture_source()? {
            return Ok((root, bytes, observed));
        }
        let mut file = guard.open_file(false, false)?;
        let bytes = read_source(&mut file)?;
        Ok((root, bytes, stamp(&file)?))
    }

    pub fn open(
        &mut self,
        path: impl AsRef<Path>,
        root: Option<PathBuf>,
    ) -> Result<OpenedDocument> {
        let path = absolute_path(path.as_ref())?;
        check_typ(&path)?;
        let (mut root, bytes, observed) = self.read_document_source(&path, root)?;
        self.check_pending_identity(&observed.identity)?;
        let bound = self.admitted_binding(&observed.identity)?;
        if let Some(birth) = &bound
            && let Some(library) =
                self.operations
                    .values()
                    .try_fold(None, |found, p| -> Result<Option<_>> {
                        if found.is_some() {
                            Ok(found)
                        } else {
                            Ok(
                                if {
                                    p.kind == "createLibrary"
                                        && p.workspace_id.as_deref() == Some(&birth.workspace_id)
                                        && self.committed(&p.operation_id)?
                                } {
                                    Some(p)
                                } else {
                                    None
                                },
                            )
                        }
                    })?
        {
            let library_root = PathBuf::from(&library.path);
            if path.starts_with(&library_root) {
                root = library_root;
            }
        }
        self.backend.check_path(&root)?;
        self.actor_library_for_root(&root)?;
        let source = decode(&bytes)?;
        let info = weftext_engine::inspect(&source);
        // Android's exact source admission already proved that the original
        // library has no managed workspace marker, without following paths.
        let android_original = cfg!(all(target_os = "android", feature = "android-settled-read"));
        #[cfg(all(target_os = "android", feature = "android-storage-fixture"))]
        let read_only = !self.backend.android_drafts_enabled();
        #[cfg(not(all(target_os = "android", feature = "android-storage-fixture")))]
        let read_only = android_original;
        let workspace = if android_original {
            None
        } else {
            self.workspace(&root)?
        };
        let candidate = is_canonical(&path);
        let admitted = if let Some(binding) = &bound {
            Some(binding.node_id.clone())
        } else if let (Some(id), Some(workspace)) = (info.id.as_ref(), workspace.as_ref()) {
            self.admitted(id, &workspace.workspace_id, &observed.identity)?
                .then_some(id.clone())
        } else {
            None
        };
        let kind = if admitted.is_some()
            && path.strip_prefix(&root).ok().is_some_and(|p| {
                p.components().next().is_some_and(|c| {
                    c.as_os_str()
                        .to_string_lossy()
                        .eq_ignore_ascii_case(".weftext-trash")
                })
            }) {
            "managedTrash"
        } else if admitted.is_some() && (!candidate || info.id != admitted) {
            "managedInvalid"
        } else if candidate && admitted.is_some() {
            "managed"
        } else {
            "ordinary"
        };
        let session_id = fresh();
        let base_id = fresh();
        let file_scope = if read_only {
            Err(CoreError::new(
                "unsupportedPlatform",
                UiMessage::error_core_backend_descriptor_authority_required(),
            ))
        } else {
            self.capture_file_save_scope(&path)
        };
        let (draft, draft_witness, draft_placement_pending) = if read_only {
            // The private reader requires the retained Draft namespaces to
            // be empty. This branch never reads or normalizes stored Drafts.
            (None, None, false)
        } else if file_scope.is_ok() {
            let (draft, placement_pending) =
                self.read_relocated_draft_with_identity(&path, &observed.identity)?;
            let original_witness = draft.as_ref().map(Draft::witness).transpose()?;
            let draft = if let Some(original) = draft {
                let normalized = self.normalize_inactive_baselines(&original)?;
                if let Some(next) = &normalized
                    && Some(next.witness()?) != original_witness
                {
                    self.store_draft(next)?;
                }
                normalized
            } else {
                None
            };
            // All-consumed baselines can stay as their durable projection
            // until a real persist replaces it. Retain the first ACK witness.
            let witness = draft
                .as_ref()
                .map(Draft::witness)
                .transpose()?
                .or(original_witness);
            (draft, witness, placement_pending)
        } else {
            (None, None, true)
        };
        let draft = draft
            .filter(|d| d.source != source || !d.alternatives.is_empty())
            .filter(|d| {
                !(self.actor.is_some()
                    && d.base_known
                    && d.source == d.base_source
                    && d.alternatives.is_empty())
            });
        let recovered_draft_conflict = draft.as_ref().is_some_and(|d| {
            !d.base_known || d.base_source != source || !d.alternatives.is_empty()
        });
        let recovered_draft = draft.as_ref().map(|d| d.source.clone());
        let recovered_draft_base_source = draft.as_ref().map(|d| d.base_source.clone());
        let recovered_draft_variants = draft
            .as_ref()
            .map(|d| d.alternatives.clone())
            .unwrap_or_default();
        let recovered_draft_witness = draft.as_ref().map(Draft::witness).transpose()?;
        self.sessions.insert(
            session_id.clone(),
            Session {
                root: root.clone(),
                actor: self.actor.clone(),
                path: path.clone(),
                base_id: base_id.clone(),
                view_input_id: fresh(),
                bytes,
                stamp: observed,
                file_scope,
                node_id: admitted.clone(),
                conflicting_draft: if recovered_draft_conflict {
                    draft
                } else {
                    None
                },
                draft_placement_pending,
                draft_producer_id: fresh(),
                draft_witness,
                draft_input: None,
                draft_input_revision: None,
                draft_cuts: BTreeMap::new(),
            },
        );
        Ok(OpenedDocument {
            view_input_id: self.sessions[&session_id].view_input_id.clone(),
            session_id,
            path: display(&path),
            root: display(&root),
            source,
            base_id,
            kind: kind.into(),
            node_id: admitted,
            workspace_id: workspace.map(|w| w.workspace_id),
            recovered_draft,
            recovered_draft_base_source,
            recovered_draft_conflict,
            recovered_draft_variants,
            recovered_draft_witness,
        })
    }
    #[cfg(test)]
    fn persist_draft(&mut self, session_id: &str, source: &str) -> Result<()> {
        // An unversioned synchronous producer cannot overwrite a newer
        // acknowledged ordered author cut in the same live Session.
        if self
            .sessions
            .get(session_id)
            .is_some_and(|s| s.draft_input_revision.is_some())
        {
            return Err(CoreError::new("draftChanged",
                UiMessage::error_core_draft_recovery_review_the_complete_current_recovery_record_again()));
        }
        self.persist_draft_with_role(session_id, source, draft_recovery::DraftRole::Proposal)
    }
    /// A cut is acknowledged from its exact durable author input or qualified
    /// saved view. A retry retains that cut's class and cannot make it current.
    pub fn persist_draft_ordered(
        &mut self,
        request: DraftInputRequest,
    ) -> Result<DocumentDraftEvidence> {
        self.check_actor_session(&request.session_id)?;
        let invalid = || {
            CoreError::new("draftChanged", UiMessage::error_core_draft_recovery_review_the_complete_current_recovery_record_again())
        };
        check_size(request.source.as_bytes())?;
        if request.input_revision == 0
            || request.input_revision > 9_007_199_254_740_991
            || valid_operation_id(&request.input_id).is_err()
        {
            return Err(invalid());
        }
        let source_digest = hash(request.source.as_bytes());
        let basis_digest = hash(&serde_json::to_vec(&(
            &request.base_id,
            &request.retained_base_source,
        ))?);
        let session = self.sessions.get(&request.session_id).ok_or_else(invalid)?;
        if session
            .draft_input_revision
            .is_some_and(|previous| request.input_revision <= previous)
        {
            if !session
                .draft_cuts
                .get(&request.input_revision)
                .is_some_and(|cut| {
                    cut.source_digest == source_digest
                        && cut.input_id == request.input_id
                        && cut.basis_digest == basis_digest
                })
            {
                return Err(invalid());
            }
            let evidence = session.draft_cuts[&request.input_revision].evidence.clone();
            return self
                .validate_acknowledged_input(&request.session_id)
                .map(|_| evidence);
        }
        let basis = self.ordered_draft_basis(&request)?;
        let saved_view = request.input_id == self.sessions[&request.session_id].view_input_id
            && self.sessions[&request.session_id].draft_input.is_none()
            && request.base_id.as_ref() == Some(&self.sessions[&request.session_id].base_id)
            && request.retained_base_source.is_none()
            && request.source.as_bytes() == self.sessions[&request.session_id].bytes;
        if saved_view {
            // A cut of an exactly installed saved view is qualified by the
            // original Session/file observation, never by an invented Draft.
            self.check_session_base(&request.session_id, request.base_id.as_ref().unwrap())?;
            let current = &self.sessions[&request.session_id];
            self.validate_current_file_save_scope(&current.file_scope.clone()?, &current.path)?;
        } else {
            self.persist_draft_with_identity(
                &request.session_id,
                &request.source,
                draft_recovery::DraftRole::Proposal,
                Some(request.input_id.clone()),
                Some(basis),
            )?;
        }
        let session = self.sessions.get_mut(&request.session_id).unwrap();
        session.draft_input_revision = Some(request.input_revision);
        session.draft_cuts.insert(
            request.input_revision,
            DraftCut {
                source_digest,
                input_id: request.input_id,
                basis_digest,
                evidence: if saved_view {
                    DocumentDraftEvidence::SavedView
                } else {
                    DocumentDraftEvidence::AuthorDraft
                },
            },
        );
        while session.draft_cuts.len() > 8192 {
            session.draft_cuts.pop_first();
        }
        Ok(if saved_view {
            DocumentDraftEvidence::SavedView
        } else {
            DocumentDraftEvidence::AuthorDraft
        })
    }
    #[cfg(test)]
    fn persist_test_input(
        &mut self,
        session_id: &str,
        source: &str,
        input_revision: u64,
    ) -> Result<()> {
        let session = &self.sessions[session_id];
        let input_id = session
            .draft_cuts
            .get(&input_revision)
            .map(|cut| cut.input_id.clone())
            .unwrap_or_else(fresh);
        self.persist_draft_ordered(DraftInputRequest {
            session_id: session_id.into(),
            source: source.into(),
            input_revision,
            input_id,
            base_id: Some(session.base_id.clone()),
            retained_base_source: None,
        })
        .map(|_| ())
    }
    fn persist_draft_with_role(
        &mut self,
        session_id: &str,
        source: &str,
        role: draft_recovery::DraftRole,
    ) -> Result<()> {
        let input_id = self
            .sessions
            .get(session_id)
            .and_then(|s| s.draft_input.as_ref())
            .and_then(|input| input.input_id.clone());
        self.persist_draft_with_identity(session_id, source, role, input_id, None)
    }
    fn persist_draft_with_identity(
        &mut self,
        session_id: &str,
        source: &str,
        role: draft_recovery::DraftRole,
        input_id: Option<String>,
        basis: Option<(String, bool)>,
    ) -> Result<()> {
        self.check_actor_session(session_id)?;
        check_size(source.as_bytes())?;
        let session = self.sessions.get(session_id).cloned().ok_or_else(|| {
            CoreError::new("sessionMissing", UiMessage::error_reopen_file_session())
        })?;
        let ordered = basis.is_some();
        let (base_source, base_known) = match basis {
            Some(basis) => basis,
            None => (
                session
                    .conflicting_draft
                    .as_ref()
                    .map_or_else(|| decode(&session.bytes), |d| Ok(d.base_source.clone()))?,
                session
                    .conflicting_draft
                    .as_ref()
                    .is_none_or(|d| d.base_known),
            ),
        };
        let draft = Draft {
            scope: self
                .draft_scope_for_session_unread(session_id, session.conflicting_draft.as_ref())?,
            path: display(&session.path),
            base_source,
            source: source.into(),
            base_known,
            identity: session.stamp.identity.clone(),
            alternatives: Vec::new(),
            producer_id: Some(session.draft_producer_id.clone()),
            input_id,
            role,
        };
        let stored = self.store_session_draft(session_id, draft)?;
        if ordered && (!stored.base_known || stored.base_source.as_bytes() != session.bytes) {
            self.sessions.get_mut(session_id).unwrap().conflicting_draft = Some(stored);
        }
        Ok(())
    }
    pub fn resolve_draft(
        &mut self,
        session_id: &str,
        action: &str,
        source: Option<&str>,
    ) -> Result<()> {
        self.check_actor_session(session_id)?;
        if !matches!(action, "discardRecovered" | "mergeRecovered") {
            return Err(CoreError::new(
                "invalidDraftAction",
                UiMessage::error_invalid_draft_resolution_action(),
            ));
        }
        let session = self
            .sessions
            .get(session_id)
            .cloned()
            .ok_or_else(|| CoreError::new("sessionMissing", UiMessage::error_reopen_file()))?;
        if action == "mergeRecovered" && source.is_none() {
            return Err(CoreError::new(
                "mergeRequired",
                UiMessage::error_reviewed_merge_required(),
            ));
        }
        let latest_record = self.current_session_draft_record(session_id)?;
        let latest = latest_record.as_ref().map(|(draft, _)| draft);
        if latest.map(Draft::witness).transpose()? != session.draft_witness {
            return Err(CoreError::new(
                "draftChanged",
                weftext_messages::UiMessage::error_core_lib_another_proposal_arrived_after_this_recovery_view_reopen_and_compare_the(),
            ));
        }
        let source = if action == "discardRecovered" {
            decode(&session.bytes)?
        } else {
            source.unwrap().to_owned()
        };
        check_size(source.as_bytes())?;
        let reviewed = Draft {
            scope: self
                .draft_scope_for_session_unread(session_id, session.conflicting_draft.as_ref())?,
            path: display(&session.path),
            base_source: decode(&session.bytes)?,
            source,
            base_known: true,
            identity: session.stamp.identity.clone(),
            alternatives: Vec::new(),
            producer_id: Some(session.draft_producer_id.clone()),
            input_id: None,
            role: draft_recovery::DraftRole::Proposal,
        };
        // Validate the complete replacement before changing history or the
        // primary. Archive the latest complete record, not the open-time cache
        // or a source-only comparison that misses an ABA primary.
        let next_witness = reviewed.witness()?;
        if let Some((_, original_bytes)) = latest_record {
            self.create_private_record(
                &self
                    .draft_directory("draft-history")
                    .join(format!("{}.json", fresh())),
                &original_bytes,
            )?;
        }
        self.store_draft(&reviewed)?;
        let session = self.sessions.get_mut(session_id).unwrap();
        session.conflicting_draft = None;
        session.draft_witness = Some(next_witness);
        session.draft_input = Some(reviewed.proposal());
        session.draft_cuts.clear();
        Ok(())
    }
    pub fn save(&mut self, request: SaveRequest) -> Result<SaveOutcome> {
        self.save_with_restore(request, None)
    }
    /// A frozen S may commit after Y was ACKed, but must not replace Y.
    pub fn save_ordered(
        &mut self,
        request: SaveRequest,
        input_revision: u64,
    ) -> Result<SaveOutcome> {
        let author_cut = request.source.clone();
        self.save_with_restore_revision(request, None, Some((input_revision, author_cut)), None)
    }
    /// A definition generated by Core is derived from this exact ACKed input,
    /// rather than falsely claiming the generated bytes were typed by the UI.
    pub fn save_ordered_derived(
        &mut self,
        request: SaveRequest,
        author_cut: String,
        input_revision: u64,
    ) -> Result<SaveOutcome> {
        self.save_with_restore_revision(request, None, Some((input_revision, author_cut)), None)
    }
    fn save_with_restore(
        &mut self,
        request: SaveRequest,
        restore: Option<history::RestoreBinding>,
    ) -> Result<SaveOutcome> {
        self.save_with_restore_revision(request, restore, None, None)
    }
    fn save_with_restore_revision(
        &mut self,
        request: SaveRequest,
        restore: Option<history::RestoreBinding>,
        input_revision: Option<(u64, String)>,
        guarded_parent: Option<ParentGuard>,
    ) -> Result<SaveOutcome> {
        #[cfg(any(
            all(test, target_os = "macos", feature = "apple-settled-read"),
            all(
                any(target_os = "macos", all(target_os = "ios", target_abi = "sim")),
                feature = "apple-private-author-probe"
            )
        ))]
        if let Some(fixture) = self.backend.author_fixture() {
            fixture.verify_fixture_save(
                &request.operation_id,
                restore.is_none()
                    && input_revision
                        .as_ref()
                        .is_some_and(|(_, source)| source == &request.source),
            )?;
        }
        #[cfg(all(target_os = "android", feature = "android-storage-fixture"))]
        if self.backend.android_drafts_enabled()
            && (!self.backend.android_allows_save(&request.operation_id)
                || restore.is_some()
                || input_revision
                    .as_ref()
                    .is_none_or(|(_, text)| text != &request.source))
        {
            return Err(backend::android::settled::read_scope());
        }
        self.check_actor_session(&request.session_id)?;
        valid_operation_id(&request.operation_id)?;
        self.check_attempt_not_cancelled(&request.operation_id)?;
        check_size(request.source.as_bytes())?;
        let session = self
            .sessions
            .get(&request.session_id)
            .cloned()
            .ok_or_else(|| {
                CoreError::new("sessionMissing", UiMessage::error_reopen_file_session())
            })?;
        let (original_plan, scope, producer) =
            if let Some(plan) = self.operations.get(&request.operation_id) {
                self.validate_file_save_plan(plan)?;
                (
                    Some(plan),
                    plan.file_save.as_ref().unwrap().scope.clone(),
                    plan.file_save.as_ref().unwrap().draft_producer_id.clone(),
                )
            } else {
                (
                    None,
                    session.file_scope.clone()?,
                    session.draft_producer_id.clone(),
                )
            };
        let replaces_author_cut = restore.is_some()
            || input_revision
                .as_ref()
                .is_some_and(|(_, author)| author != &request.source);
        let author_digest = input_revision
            .as_ref()
            .map(|(_, author)| hash(author.as_bytes()));
        let author_input_id = input_revision.as_ref().and_then(|(revision, _)| {
            session
                .draft_cuts
                .get(revision)
                .map(|cut| cut.input_id.clone())
                .or_else(|| {
                    self.operations
                        .get(&request.operation_id)
                        .and_then(|plan| plan.file_save.as_ref())
                        .filter(|data| data.input_revision == *revision)
                        .and_then(|data| data.author_input_id.clone())
                })
        });
        let freeze = |parent_identity| {
            FileSaveData::new(
                request.session_id.clone(),
                Some(request.base_id.clone()),
                scope.clone(),
                producer.clone(),
                parent_identity,
            )
            .with_input_revision(input_revision.as_ref().map_or(0, |(revision, _)| *revision))
            .with_author_digest(author_digest.clone())
            .with_author_input_id(author_input_id.clone())
        };
        if let Some(plan) = original_plan {
            let data = freeze(plan.file_save.as_ref().unwrap().parent_identity.clone());
            let fingerprint = original_delivery::save_fingerprint(
                &request,
                Path::new(&plan.path),
                restore.as_ref(),
                &data,
            )?;
            if let Some(receipt) = self.retry(&request.operation_id, &fingerprint)? {
                return Ok(SaveOutcome::committed(receipt));
            }
        }
        let later_ack = match &input_revision {
            Some((frozen, author_cut)) => {
                let valid = *frozen != 0
                    && *frozen <= 9_007_199_254_740_991
                    && session
                        .draft_cuts
                        .get(frozen)
                        .is_some_and(|cut| cut.source_digest == hash(author_cut.as_bytes()));
                if !valid {
                    return Err(CoreError::new("draftChanged",
                        UiMessage::error_core_draft_recovery_review_the_complete_current_recovery_record_again()));
                }
                session
                    .draft_input_revision
                    .is_some_and(|current| current > *frozen)
                    && session.draft_input.as_ref().is_some_and(|input| {
                        input.input_id != author_input_id || input.source != *author_cut
                    })
            }
            // Synchronous internal producers have no asynchronous Draft cut.
            // They cannot borrow an interactive producer's ordered Session.
            None if session.draft_input_revision.is_some() => {
                return Err(CoreError::new("draftChanged",
                    UiMessage::error_core_draft_recovery_review_the_complete_current_recovery_record_again()));
            }
            None => false,
        };
        let acknowledged_draft = if input_revision.is_some() {
            self.validate_acknowledged_input(&request.session_id)?
        } else {
            None
        };
        // A generated afterimage is not an author cut that newer Y has seen.
        // Retain Y's actual Base and require comparison unless it was already
        // based on those exact bytes. Plain S -> Y continuation remains ordered.
        let retained_conflict = if later_ack
            && input_revision
                .as_ref()
                .is_some_and(|(_, author)| author != &request.source)
            && session
                .draft_input
                .as_ref()
                .is_some_and(|input| input.base_source != request.source)
        {
            let current = acknowledged_draft.unwrap();
            let input = session.draft_input.as_ref().unwrap();
            let alternatives = std::iter::once(current.proposal())
                .chain(current.alternatives.iter().cloned())
                .filter(|entry| !draft_recovery::same_proposal(input, entry))
                .collect();
            Some(Draft {
                scope: current.scope,
                identity: current.identity,
                path: input.path.clone(),
                base_source: input.base_source.clone(),
                source: input.source.clone(),
                base_known: input.base_known,
                producer_id: input.producer_id.clone(),
                input_id: input.input_id.clone(),
                role: input.role.clone(),
                alternatives,
            })
        } else {
            None
        };
        self.validate_current_file_save_scope(&scope, &session.path)?;
        if request.base_id != session.base_id {
            let draft = Draft {
                scope: self.draft_scope_for_session(
                    &request.session_id,
                    session.conflicting_draft.as_ref(),
                )?,
                path: display(&session.path),
                base_source: String::new(),
                source: request.source.clone(),
                base_known: false,
                identity: session.stamp.identity.clone(),
                alternatives: Vec::new(),
                producer_id: Some(session.draft_producer_id.clone()),
                input_id: None,
                role: draft_recovery::DraftRole::Proposal,
            };
            if input_revision.is_none() {
                let draft = self.store_session_draft(&request.session_id, draft)?;
                self.sessions
                    .get_mut(&request.session_id)
                    .unwrap()
                    .conflicting_draft = Some(draft);
            }
            return Err(CoreError::new(
                "staleBase",
                UiMessage::error_save_base_unknown(),
            ));
        }
        if !later_ack && (input_revision.is_none() || session.draft_input.is_some()) {
            self.persist_draft_with_role(
                &request.session_id,
                input_revision
                    .as_ref()
                    .map_or(request.source.as_str(), |(_, source)| source.as_str()),
                draft_recovery::DraftRole::Proposal,
            )?;
        }
        if session.conflicting_draft.is_some() {
            return Err(CoreError::new(
                "draftConflict",
                UiMessage::error_recovered_draft_base_conflict(),
            ));
        }
        self.check_pending(&session.path)?;
        if session.path.components().any(|c| {
            c.as_os_str()
                .to_string_lossy()
                .eq_ignore_ascii_case(".weftext-trash")
        }) {
            return Err(CoreError::new(
                "trashReadOnly",
                UiMessage::error_restore_before_source_edit(),
            ));
        }
        if let Some(expected) = &session.node_id {
            let metadata = weftext_engine::inspect(&request.source);
            if metadata.id.as_ref() != Some(expected) {
                return Err(CoreError::new(
                    "identityConflict",
                    UiMessage::error_admitted_node_identity_changed(),
                ));
            }
        }
        let guard = match guarded_parent {
            Some(guard) => guard,
            None => ParentGuard::acquire(&self.backend, &session.path)?,
        };
        let frozen_data = freeze(guard.directory_identity()?);
        let fingerprint = original_delivery::save_fingerprint(
            &request,
            &session.path,
            restore.as_ref(),
            &frozen_data,
        )?;
        let mut file = SaveTarget::open(&guard)?;
        let (before, current_stamp) = file.read_original()?;
        if current_stamp != session.stamp || before != session.bytes {
            return Err(CoreError::conflict(
                UiMessage::error_source_changed_outside_session(),
                &before,
            ));
        }
        let mut plan = journal::Plan::file(
            request.operation_id.clone(),
            fingerprint,
            &session.path,
            Some(before),
            request.source.as_bytes().to_vec(),
            Some(current_stamp.identity.clone()),
            "save",
        );
        plan.file_save = Some(frozen_data);
        plan.receipt = Some(Receipt {
            revision_id: None,
            operation_id: request.operation_id,
            status: "saved".into(),
            path: display(&session.path),
            base_id: if request.source.as_bytes() == session.bytes {
                session.base_id.clone()
            } else {
                fresh()
            },
        });
        let content_revision = if plan.before.as_ref() == Some(&plan.after) {
            self.accepted_revision(&operations::CapturedFile {
                path: display(&session.path),
                bytes: plan.after.clone(),
                stamp: current_stamp.clone(),
            })?
            .unwrap_or_else(fresh)
        } else {
            plan.receipt.as_ref().unwrap().base_id.clone()
        };
        plan.content_revision = Some(content_revision.clone());
        plan.receipt.as_mut().unwrap().revision_id = Some(content_revision);
        plan.history_restore = restore;
        self.validate_sync_source_stamp(&session.path, &current_stamp)?;
        self.stage(plan.clone())?;
        #[cfg(all(test, windows))]
        hosted::definition_test_failpoint("saveStaged")?;
        if plan.before.as_ref() != Some(&plan.after) {
            file.write(&plan.after)?;
        }
        #[cfg(all(test, windows))]
        hosted::definition_test_failpoint("sourceWritten")?;
        let new_stamp = file.stamp()?;
        self.record_observation(
            &plan.operation_id,
            &session.path,
            &new_stamp,
            &plan.after,
            plan.content_revision.as_ref().unwrap(),
        )?;
        self.commit(&plan)?;
        #[cfg(all(test, windows))]
        hosted::definition_test_failpoint("saveCommitted")?;
        let receipt = plan.receipt.clone().unwrap();
        self.sessions.insert(
            request.session_id.clone(),
            Session {
                base_id: receipt.base_id.clone(),
                bytes: plan.after,
                stamp: new_stamp,
                conflicting_draft: retained_conflict.or_else(|| {
                    self.sessions
                        .get(&request.session_id)
                        .and_then(|s| s.conflicting_draft.clone())
                }),
                ..self.sessions.get(&request.session_id).cloned().unwrap()
            },
        );
        if replaces_author_cut && let Some((frozen, _)) = &input_revision {
            // An explicit transformation/restore retires the consumed cuts.
            // Newer acknowledged input survives; already committed retries
            // still reconcile their immutable original operation before here.
            self.sessions
                .get_mut(&request.session_id)
                .unwrap()
                .draft_cuts
                .retain(|revision, cut| {
                    revision > frozen && Some(&cut.input_id) != author_input_id.as_ref()
                });
        }
        #[cfg(all(test, windows))]
        let checkpoint = hosted::definition_test_failpoint("saveDraftUpdate");
        #[cfg(not(all(test, windows)))]
        let checkpoint: Result<()> = Ok(());
        let draft_update = checkpoint.and_then(|()| {
            if later_ack {
                self.persist_draft_with_role(
                    &request.session_id,
                    &session.draft_input.as_ref().unwrap().source,
                    draft_recovery::DraftRole::Proposal,
                )
            } else {
                self.persist_draft_with_identity(
                    &request.session_id,
                    &request.source,
                    draft_recovery::DraftRole::CommittedBaseline {
                        operation_id: receipt.operation_id.clone(),
                    },
                    author_input_id.clone(),
                    None,
                )
            }
        });
        let recovery_issue = draft_update.err().map(|error| {
            let code = error.code.clone();
            CoreError::new(
                &code,
                UiMessage::error_core_committed_draft_update_unavailable(),
            )
            .caused_by(error)
        });
        Ok(SaveOutcome {
            receipt,
            recovery_issue,
        })
    }
    pub fn save_as(&mut self, request: SaveAsRequest) -> Result<SaveOutcome> {
        self.save_as_with_revision(request, None)
    }
    pub fn save_as_ordered(
        &mut self,
        request: SaveAsRequest,
        input_revision: u64,
    ) -> Result<SaveOutcome> {
        self.save_as_with_revision(request, Some(input_revision))
    }
    fn save_as_with_revision(
        &mut self,
        request: SaveAsRequest,
        input_revision: Option<u64>,
    ) -> Result<SaveOutcome> {
        #[cfg(any(
            all(test, target_os = "macos", feature = "apple-settled-read"),
            all(
                any(target_os = "macos", all(target_os = "ios", target_abi = "sim")),
                feature = "apple-private-author-probe"
            )
        ))]
        if self.backend.author_fixture().is_some() {
            return Err(CoreError::new(
                "unsupportedPlatform",
                UiMessage::error_core_backend_descriptor_authority_required(),
            ));
        }
        #[cfg(all(target_os = "android", feature = "android-storage-fixture"))]
        if self.backend.android_drafts_enabled() {
            return Err(backend::android::settled::read_scope());
        }
        self.check_actor_session(&request.session_id)?;
        valid_operation_id(&request.operation_id)?;
        self.check_attempt_not_cancelled(&request.operation_id)?;
        check_size(request.source.as_bytes())?;
        let session = self
            .sessions
            .get(&request.session_id)
            .cloned()
            .ok_or_else(|| {
                CoreError::new("sessionMissing", UiMessage::error_open_source_first())
            })?;
        let path = absolute_path(Path::new(&request.path))?;
        check_typ(&path)?;
        if let Some(plan) = self.operations.get(&request.operation_id) {
            self.validate_file_save_plan(plan)?;
            let data = FileSaveData::new(
                request.session_id.clone(),
                None,
                plan.file_save.as_ref().unwrap().scope.clone(),
                plan.file_save.as_ref().unwrap().draft_producer_id.clone(),
                plan.file_save.as_ref().unwrap().parent_identity.clone(),
            )
            .with_input_revision(input_revision.unwrap_or(0))
            .with_author_digest(input_revision.map(|_| hash(request.source.as_bytes())))
            .with_author_input_id(input_revision.and_then(|revision| {
                session
                    .draft_cuts
                    .get(&revision)
                    .map(|cut| cut.input_id.clone())
                    .or_else(|| {
                        self.operations
                            .get(&request.operation_id)
                            .and_then(|plan| plan.file_save.as_ref())
                            .and_then(|data| data.author_input_id.clone())
                    })
            }));
            let fingerprint =
                file_save_scope::fingerprint("saveAs", &path, &request.source, &data, None)?;
            if let Some(receipt) = self.retry(&request.operation_id, &fingerprint)? {
                return Ok(SaveOutcome::committed(receipt));
            }
        }
        let later_ack = match input_revision {
            Some(frozen) => {
                if frozen == 0
                    || frozen > 9_007_199_254_740_991
                    || !session
                        .draft_cuts
                        .get(&frozen)
                        .is_some_and(|cut| cut.source_digest == hash(request.source.as_bytes()))
                {
                    return Err(CoreError::new("draftChanged",
                        UiMessage::error_core_draft_recovery_review_the_complete_current_recovery_record_again()));
                }
                session
                    .draft_input_revision
                    .is_some_and(|current| current > frozen)
            }
            None if session.draft_input_revision.is_some() => {
                return Err(CoreError::new("draftChanged",
                    UiMessage::error_core_draft_recovery_review_the_complete_current_recovery_record_again()));
            }
            None => false,
        };
        if input_revision.is_some() {
            self.validate_acknowledged_input(&request.session_id)?;
        }
        if !later_ack && (input_revision.is_none() || session.draft_input.is_some()) {
            self.persist_draft_with_role(
                &request.session_id,
                &request.source,
                draft_recovery::DraftRole::Proposal,
            )?;
        }
        self.check_pending(&path)?;
        if path == session.path {
            return Err(CoreError::new(
                "exists",
                UiMessage::error_save_as_target_must_be_absent(),
            ));
        }
        let guard = ParentGuard::acquire(&self.backend, &path)?;
        let data = FileSaveData::new(
            request.session_id.clone(),
            None,
            self.capture_file_save_scope(&path)?,
            session.draft_producer_id.clone(),
            guard.directory_identity()?,
        )
        .with_input_revision(input_revision.unwrap_or(0))
        .with_author_digest(input_revision.map(|_| hash(request.source.as_bytes())))
        .with_author_input_id(input_revision.and_then(|revision| {
            session
                .draft_cuts
                .get(&revision)
                .map(|cut| cut.input_id.clone())
                .or_else(|| {
                    self.operations
                        .get(&request.operation_id)
                        .and_then(|plan| plan.file_save.as_ref())
                        .and_then(|data| data.author_input_id.clone())
                })
        }));
        let fingerprint =
            file_save_scope::fingerprint("saveAs", &path, &request.source, &data, None)?;
        let mut plan = journal::Plan::file(
            request.operation_id.clone(),
            fingerprint,
            &path,
            None,
            request.source.as_bytes().to_vec(),
            None,
            "saveAs",
        );
        plan.file_save = Some(data);
        plan.receipt = Some(Receipt {
            revision_id: None,
            operation_id: request.operation_id,
            status: "saved".into(),
            path: display(&path),
            base_id: fresh(),
        });
        self.stage(plan.clone())?;
        #[cfg(all(test, windows))]
        hosted::definition_test_failpoint("saveAsStaged")?;
        let mut file = match guard.open_file(true, true) {
            Ok(file) => file,
            Err(e) => {
                self.resolve_record(&plan.operation_id, "createRejected")?;
                return Err(e);
            }
        };
        self.record_materialized(&plan.operation_id, &path, &file)?;
        write_source(&mut file, &plan.after)?;
        self.commit(&plan)?;
        Ok(SaveOutcome::committed(plan.receipt.unwrap()))
    }
    pub fn create_library(&mut self, path: impl AsRef<Path>) -> Result<LibraryInfo> {
        self.create_library_with_id(path, &fresh())
    }
    pub fn create_library_with_id(
        &mut self,
        path: impl AsRef<Path>,
        operation_id: &str,
    ) -> Result<LibraryInfo> {
        self.create_library_with_options_and_id(path, LibraryCreateOptions::default(), operation_id)
    }
    pub fn create_note(
        &mut self,
        root: impl AsRef<Path>,
        parent: impl AsRef<Path>,
        name: &str,
    ) -> Result<OperationReceipt> {
        self.create_note_with_id(root, parent, name, &fresh())
    }
    /// Creation commits through the shared NewNode transaction. Opening is a
    /// separate delivery step and cannot erase the original receipt.
    pub fn create_note_with_id(
        &mut self,
        root: impl AsRef<Path>,
        parent: impl AsRef<Path>,
        name: &str,
        operation_id: &str,
    ) -> Result<OperationReceipt> {
        valid_operation_id(operation_id)?;
        let preview = self.prepare_operation(OperationRequest {
            operation_id: operation_id.into(),
            root: display(root.as_ref()),
            intent: OperationIntent::NewNode {
                parent: display(parent.as_ref()),
                name: name.into(),
                source: None,
            },
        })?;
        self.execute_operation(operation_id, &preview.plan_id)
    }
    #[cfg(test)]
    fn create_note_fixture(
        &mut self,
        root: impl AsRef<Path>,
        parent: impl AsRef<Path>,
        name: &str,
    ) -> Result<OpenedDocument> {
        let receipt = self.create_note(root.as_ref(), parent, name)?;
        self.open(
            Path::new(&receipt.path).join(format!("{name}.typ")),
            Some(root.as_ref().to_path_buf()),
        )
    }
    fn workspace(&self, root: &Path) -> Result<Option<WorkspaceConfig>> {
        let config_path = root.join(".weftext-workspace.json");
        let bytes = match self.backend.read_bytes(&config_path) {
            Ok(bytes) => bytes,
            Err(error) if error.code == "missing" => return Ok(None),
            Err(error) => return Err(error),
        };
        let unadmitted = |error: serde_json::Error| {
            let mut error = CoreError::from(error);
            error.code = "unadmittedLibrary".into();
            error
        };
        let config: WorkspaceConfig = serde_json::from_slice(&bytes).map_err(unadmitted)?;
        if config.version != 1
            || config.storage_profile != STORAGE_PROFILE
            || self.backend.read_bytes(root.join(".weftext-format"))? != b"weftext.typst.v1\n"
        {
            return Err(CoreError::new(
                "unsupportedStorageProfile",
                weftext_messages::UiMessage::error_core_backend_unsupported_storage_profile(),
            ));
        }
        let activation: serde_json::Value = serde_json::from_slice(
            &self
                .backend
                .read_bytes(root.join(".weftext-mvp-commit.json"))?,
        )
        .map_err(unadmitted)?;
        let operation_id = activation["operationId"].as_str().ok_or_else(|| {
            CoreError::new(
                "identityPending",
                weftext_messages::UiMessage::error_core_lib_the_original_library_activation_does_not_identify_its_retained_decision(),
            )
        })?;
        let Some(plan) = self.operations.get(operation_id) else {
            return Ok(None);
        };
        let owned = matches!(plan.kind.as_str(), "createLibrary" | "cloneSync")
            && crate::history::history_relative_path(root, Path::new(&plan.path))
                .is_some_and(|path| path.as_os_str().is_empty())
            && backend::same_directory(&self.backend, Path::new(&plan.path), root)?
            && self.library_creation_root_matches(plan, root)?
            && plan.workspace_id.as_ref() == Some(&config.workspace_id)
            && self.committed(operation_id)?;
        Ok(owned.then_some(config))
    }
    fn admitted(&self, node_id: &str, workspace_id: &str, identity: &FileIdentity) -> Result<bool> {
        for plan in self.committed_plans()? {
            if plan.workspace_id.as_deref() != Some(workspace_id) {
                continue;
            }
            for birth in self.read_births(&plan.operation_id)? {
                if birth.node_id == node_id
                    && birth.workspace_id == workspace_id
                    && &birth.identity == identity
                {
                    return Ok(true);
                }
            }
        }
        Ok(false)
    }
    fn admitted_binding(&self, identity: &FileIdentity) -> Result<Option<Birth>> {
        for plan in self.committed_plans()? {
            for birth in self.read_births(&plan.operation_id)? {
                if &birth.identity == identity {
                    return Ok(Some(birth));
                }
            }
        }
        Ok(None)
    }
    #[cfg(test)]
    fn legacy_draft_path(&self, path: &Path) -> PathBuf {
        self.draft_directory("drafts").join(format!(
            "{}.json",
            hash(display(path).replace('/', "\\").to_lowercase().as_bytes())
        ))
    }
    fn read_draft(&self, path: &Path) -> Result<Option<Draft>> {
        self.read_relocated_draft(path)
    }
}

fn fresh() -> String {
    Uuid::new_v4().to_string()
}
fn default_note_source(node_id: &str, name: &str) -> Result<String> {
    let title = weftext_engine::encode_literal(name)
        .map_err(|e| CoreError::from_engine("invalidName", e))?;
    Ok(format!(
        "#metadata((id: \"{node_id}\", types: ())) <weftext>\n\n#set document(title: [{title}])\n#title()\n\n"
    ))
}
fn instance_lock(
    backend: &BackendContext,
    data_dir: &Path,
    create: bool,
    write: bool,
) -> Result<backend::BoundFile> {
    let guard = ParentGuard::acquire(backend, &data_dir.join("instance.lock"))?;
    let opened = match guard.open_file(write, false) {
        Err(error) if error.code == "missing" && create => guard.open_file(true, true),
        other => other,
    };
    let file = opened.map_err(|mut error| {
        if matches!(error.code.as_str(), "busy" | "exists") {
            error.code = "instanceBusy".into();
        }
        error
    })?;
    #[cfg(any(
        target_os = "linux",
        all(target_os = "android", feature = "android-settled-read")
    ))]
    {
        use std::os::fd::AsRawFd;
        if unsafe { libc::flock(file.as_raw_fd(), libc::LOCK_EX | libc::LOCK_NB) } < 0 {
            let observed = std::io::Error::last_os_error();
            let busy = observed.raw_os_error() == Some(libc::EWOULDBLOCK);
            let mut error: CoreError = observed.into();
            if cfg!(target_os = "linux") || busy {
                error.code = "instanceBusy".into();
            }
            return Err(error);
        }
    }
    Ok(file)
}
fn hash(bytes: &[u8]) -> String {
    format!("{:x}", Sha256::digest(bytes))
}
fn display(path: &Path) -> String {
    path.to_string_lossy().into_owned()
}
fn decode(bytes: &[u8]) -> Result<String> {
    String::from_utf8(bytes.to_vec())
        .map_err(|_| CoreError::new("encoding", UiMessage::error_source_not_utf8()))
}
fn check_size(bytes: &[u8]) -> Result<()> {
    if bytes.len() > MAX_SOURCE_BYTES {
        Err(CoreError::new(
            "tooLarge",
            UiMessage::error_source_byte_limit(),
        ))
    } else {
        Ok(())
    }
}
fn read_source(file: &mut (impl Read + Seek)) -> Result<Vec<u8>> {
    let mut bytes = Vec::new();
    file.seek(SeekFrom::Start(0))?;
    file.take(MAX_SOURCE_BYTES as u64 + 1)
        .read_to_end(&mut bytes)?;
    check_size(&bytes)?;
    Ok(bytes)
}

enum SaveTarget<'guard> {
    Open {
        file: backend::BoundFile,
        _parent: &'guard ParentGuard,
    },
    #[cfg(any(
        all(test, target_os = "macos", feature = "apple-settled-read"),
        all(
            any(target_os = "macos", all(target_os = "ios", target_abi = "sim")),
            feature = "apple-private-author-probe"
        )
    ))]
    DarwinFixture {
        file: weftext_enrollment::DarwinApfsWriteQualification<'guard>,
        identities: (
            weftext_enrollment::DarwinApfsPersistentIdentity,
            weftext_enrollment::DarwinApfsPersistentIdentity,
        ),
    },
}

impl<'guard> SaveTarget<'guard> {
    fn open(parent: &'guard ParentGuard) -> Result<Self> {
        #[cfg(any(
            all(test, target_os = "macos", feature = "apple-settled-read"),
            all(
                any(target_os = "macos", all(target_os = "ios", target_abi = "sim")),
                feature = "apple-private-author-probe"
            )
        ))]
        if let Some((file, identities)) = parent.open_fixture_source_writer()? {
            return Ok(Self::DarwinFixture { file, identities });
        }
        Ok(Self::Open {
            file: parent.open_file(true, false)?,
            _parent: parent,
        })
    }

    fn read_original(&mut self) -> Result<(Vec<u8>, FileStamp)> {
        match self {
            Self::Open { file, .. } => Ok((read_source(file)?, stamp(file)?)),
            #[cfg(any(
                all(test, target_os = "macos", feature = "apple-settled-read"),
                all(
                    any(target_os = "macos", all(target_os = "ios", target_abi = "sim")),
                    feature = "apple-private-author-probe"
                )
            ))]
            Self::DarwinFixture { file, identities } => {
                let leaf = identities.1;
                file.with_original_contents(*identities, |file| {
                    let before = file.size_and_modified()?;
                    let bytes = read_source(file)?;
                    let (size, modified) = file.size_and_modified()?;
                    if before != (size, modified) || size != bytes.len() as u64 {
                        return Err(CoreError::conflict(
                            UiMessage::error_source_changed_outside_session(),
                            &bytes,
                        ));
                    }
                    Ok((
                        bytes,
                        FileStamp {
                            identity: FileIdentity::DarwinApfs(leaf),
                            modified,
                            size,
                        },
                    ))
                })
            }
        }
    }

    fn write(&mut self, bytes: &[u8]) -> Result<()> {
        match self {
            Self::Open { file, .. } => write_source(file, bytes),
            #[cfg(any(
                all(test, target_os = "macos", feature = "apple-settled-read"),
                all(
                    any(target_os = "macos", all(target_os = "ios", target_abi = "sim")),
                    feature = "apple-private-author-probe"
                )
            ))]
            Self::DarwinFixture { file, identities } => {
                file.with_original_contents(*identities, |file| {
                    write_source_contents(file, bytes, |file, len| {
                        file.set_len(len)?;
                        file.sync_all()?;
                        Ok(())
                    })
                })
            }
        }
    }

    fn stamp(&mut self) -> Result<FileStamp> {
        match self {
            Self::Open { file, .. } => stamp(file),
            #[cfg(any(
                all(test, target_os = "macos", feature = "apple-settled-read"),
                all(
                    any(target_os = "macos", all(target_os = "ios", target_abi = "sim")),
                    feature = "apple-private-author-probe"
                )
            ))]
            Self::DarwinFixture { file, identities } => {
                let leaf = identities.1;
                file.with_original_contents(*identities, |file| {
                    let (size, modified) = file.size_and_modified()?;
                    Ok(FileStamp {
                        identity: FileIdentity::DarwinApfs(leaf),
                        modified,
                        size,
                    })
                })
            }
        }
    }
}

fn write_source(file: &mut backend::BoundFile, bytes: &[u8]) -> Result<()> {
    write_source_contents(file, bytes, |file, len| {
        file.set_len(len)?;
        file.sync_all()
    })
}
fn write_source_contents<F: Read + Seek + Write>(
    file: &mut F,
    bytes: &[u8],
    finish: impl FnOnce(&mut F, u64) -> Result<()>,
) -> Result<()> {
    file.seek(SeekFrom::Start(0))?;
    file.write_all(bytes)?;
    finish(file, bytes.len() as u64)?;
    if read_source(file)? != bytes {
        return Err(CoreError::new(
            "verificationFailed",
            UiMessage::error_source_readback_mismatch(),
        ));
    }
    Ok(())
}
fn check_typ(path: &Path) -> Result<()> {
    if path
        .extension()
        .is_none_or(|x| !x.eq_ignore_ascii_case("typ"))
    {
        return Err(CoreError::new(
            "unsupportedFile",
            UiMessage::error_native_source_file_required(),
        ));
    }
    Ok(())
}
fn valid_name(name: &str) -> Result<()> {
    let stem = name.split('.').next().unwrap_or("").to_ascii_uppercase();
    if name.is_empty()
        || name.len() > 120
        || name.ends_with([' ', '.'])
        || name
            .chars()
            .any(|c| c.is_control() || "<>:\"/\\|?*#[]".contains(c))
        || name.starts_with('.')
        || matches!(stem.as_str(), "CON" | "PRN" | "AUX" | "NUL")
        || (stem.len() == 4
            && (stem.starts_with("COM") || stem.starts_with("LPT"))
            && stem.as_bytes()[3].is_ascii_digit())
    {
        return Err(CoreError::new(
            "invalidName",
            UiMessage::error_invalid_note_name(),
        ));
    }
    Ok(())
}
fn valid_operation_id(id: &str) -> Result<()> {
    if !Uuid::parse_str(id).is_ok_and(|uuid| uuid.to_string() == id) {
        return Err(CoreError::new(
            "invalidOperationId",
            UiMessage::error_invalid_operation_identifier(),
        ));
    }
    Ok(())
}
pub(crate) fn absolute_path(path: &Path) -> Result<PathBuf> {
    if !path.is_absolute() {
        return Err(CoreError::new(
            "invalidPath",
            UiMessage::error_absolute_path_required(),
        ));
    }
    if path
        .components()
        .any(|p| matches!(p, Component::ParentDir | Component::CurDir))
    {
        return Err(CoreError::new(
            "invalidPath",
            UiMessage::error_dot_path_components_unsupported(),
        ));
    }
    if path.to_string_lossy().contains('\0') {
        return Err(CoreError::new(
            "invalidPath",
            UiMessage::error_path_contains_nul(),
        ));
    }
    #[cfg(windows)]
    {
        let text = path.to_string_lossy();
        if text.starts_with("\\\\") || text[2..].contains(':') {
            return Err(CoreError::new(
                "invalidPath",
                UiMessage::error_path_namespace_unsupported(),
            ));
        }
        for component in path.components().filter_map(|c| {
            if let Component::Normal(n) = c {
                Some(n)
            } else {
                None
            }
        }) {
            let name = component.to_string_lossy();
            if name.ends_with([' ', '.']) {
                return Err(CoreError::new(
                    "invalidPath",
                    UiMessage::error_path_alias_unsupported(),
                ));
            }
        }
    }
    Ok(path.to_path_buf())
}
fn is_canonical(path: &Path) -> bool {
    path.file_stem()
        .zip(path.parent().and_then(Path::file_name))
        .is_some_and(|(a, b)| a == b)
}
fn private_replace(backend: &crate::BackendContext, path: &Path, bytes: &[u8]) -> Result<()> {
    let temp = path.with_extension(format!("{}.tmp", fresh()));
    #[cfg(all(target_os = "android", feature = "android-storage-fixture"))]
    if backend.android_drafts_enabled() {
        return backend.replace_android_draft(path, &temp, bytes);
    }
    let guard = ParentGuard::acquire(backend, &temp)?;
    let mut file = guard.open_file(true, true)?;
    file.write_all(bytes)?;
    file.sync_all()?;
    drop(file);
    backend::publish_private_replace(backend, &temp, path)
}

#[cfg(all(test, windows))]
mod tests;

#[cfg(test)]
mod test_support;

fn query_read_checkpoint() -> Result<()> {
    weftext_data::query_checkpoint().map_err(|e| CoreError::from_data("queryCancelled", e))
}
