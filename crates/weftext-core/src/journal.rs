use super::*;
use weftext_messages::UiMessage;

const MAX_RESOLUTION_BYTES: u64 = 4096;
const MAX_COMMIT_BYTES: usize = 64 * 1024;

/// One synchronous bulk read under the Core lease. Terminal operations are
/// qualified once instead of traversing their participant lists for every
/// file. Uncertain decisions stay on the normal pending-check path.
pub(crate) struct PendingRead<'a> {
    core: &'a Core,
    committed: Vec<&'a Plan>,
    unchecked: Vec<&'a Plan>,
}

/// A short-lived copy of just the original operation IDs across cooperative
/// inventory checkpoints. Ordinary reads keep the borrowed Plan cut.
pub(crate) struct InventoryPendingRead {
    committed: Vec<String>,
    unchecked: Vec<String>,
}

impl InventoryPendingRead {
    pub(crate) fn recheck(&self, core: &Core) -> Result<()> {
        for id in &self.committed {
            crate::query_read_checkpoint()?;
            Self::plan(core, id)?;
            if !core.committed(id)? {
                return Err(CoreError::new(
                    "identityPending",
                    UiMessage::error_core_backend_accepted_decision_missing(),
                ));
            }
        }
        Ok(())
    }

    pub(crate) fn check_path(&self, core: &Core, path: &Path) -> Result<()> {
        crate::query_read_checkpoint()?;
        core.backend.check_path(path)?;
        core.check_pending_path_in(path, self.unchecked(core)?.into_iter())
    }

    pub(crate) fn check_identity(&self, core: &Core, identity: &FileIdentity) -> Result<()> {
        core.check_pending_identity_in(identity, self.unchecked(core)?.into_iter())
    }

    fn unchecked<'a>(&self, core: &'a Core) -> Result<Vec<&'a Plan>> {
        self.unchecked
            .iter()
            .map(|id| Self::plan(core, id))
            .collect()
    }

    fn plan<'a>(core: &'a Core, id: &str) -> Result<&'a Plan> {
        core.operations
            .get(id)
            .filter(|plan| plan.operation_id == id)
            .ok_or_else(|| {
                CoreError::new(
                    "identityPending",
                    UiMessage::error_core_backend_accepted_decision_missing(),
                )
            })
    }
}

impl PendingRead<'_> {
    pub(crate) fn detach(self) -> InventoryPendingRead {
        let ids = |plans: Vec<&Plan>| {
            plans
                .into_iter()
                .map(|plan| plan.operation_id.clone())
                .collect()
        };
        InventoryPendingRead {
            committed: ids(self.committed),
            unchecked: ids(self.unchecked),
        }
    }

    pub(crate) fn check_path(&self, path: &Path) -> Result<()> {
        crate::query_read_checkpoint()?;
        self.core.backend.check_path(path)?;
        self.core
            .check_pending_path_in(path, self.unchecked.iter().copied())
    }

    pub(crate) fn check_identity(&self, identity: &FileIdentity) -> Result<()> {
        self.core
            .check_pending_identity_in(identity, self.unchecked.iter().copied())
    }

    pub(crate) fn recheck(&self) -> Result<()> {
        for plan in &self.committed {
            crate::query_read_checkpoint()?;
            if !self.core.committed(&plan.operation_id)? {
                return Err(CoreError::new(
                    "identityPending",
                    UiMessage::error_core_backend_accepted_decision_missing(),
                ));
            }
        }
        Ok(())
    }
}

/// A decision in the original journal, never an author participant or a second
/// operation ledger. A missing Plan can only have an attempt cancellation.
#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(crate) struct ResolutionRecord {
    pub operation_id: String,
    pub action: String,
    /// Original historical summary only. New decisions derive their UI
    /// description from typed action/facts and do not write display prose.
    #[serde(rename = "message", default, skip_serializing_if = "Option::is_none")]
    pub historical_message: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub attempt: Option<AttemptFence>,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(crate) struct AttemptFence {
    pub request_kind: String,
    pub wire_digest: String,
}

pub(crate) fn decode_resolution(id: &str, bytes: &[u8]) -> Result<ResolutionRecord> {
    valid_operation_id(id)?;
    if bytes.len() as u64 > MAX_RESOLUTION_BYTES {
        return Err(CoreError::new(
            "resolutionUnavailable",
            UiMessage::error_core_journal_resolution_metadata_exceeds_bounded_budget(),
        ));
    }
    let record: ResolutionRecord = serde_json::from_slice(bytes).map_err(|error| {
        CoreError::new(
            "resolutionUnavailable",
            UiMessage::error_core_journal_original_resolution_metadata_invalid_preserve_it_without_retrying_operation(),
        ).diagnostic(DiagnosticOrigin::Json, error.to_string())
    })?;
    if record.operation_id != id
        || !matches!(
            record.action.as_str(),
            "keepCurrent" | "createRejected" | "cancelPrepared"
        )
        || record
            .historical_message
            .as_ref()
            .is_some_and(|text| text.len() > 2048)
        || record.attempt.as_ref().is_some_and(|attempt| {
            record.action != "cancelPrepared"
                || !matches!(
                    attempt.request_kind.as_str(),
                    "save"
                        | "saveAs"
                        | "newNode"
                        | "capture"
                        | "period"
                        | "operation"
                        | "createLibrary"
                )
                || attempt.wire_digest.len() != 64
                || !attempt.wire_digest.bytes().all(|b| b.is_ascii_hexdigit())
        })
    {
        return Err(CoreError::new(
            "resolutionUnavailable",
            UiMessage::error_core_journal_resolution_identity_action_or_request_binding_invalid(),
        ));
    }
    Ok(record)
}

#[derive(Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(crate) struct Plan {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub file_save: Option<FileSaveData>,
    pub identity: Option<FileIdentity>,
    pub kind: String,
    pub operation_id: String,
    pub fingerprint: String,
    pub path: String,
    pub before: Option<Vec<u8>>,
    pub after: Vec<u8>,
    pub receipt: Option<Receipt>,
    pub files: Vec<(String, Vec<u8>)>,
    pub node_id: Option<String>,
    pub workspace_id: Option<String>,
    #[serde(default)]
    pub transaction: Option<operations::FrozenOperation>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub history_restore: Option<history::RestoreBinding>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub sync_setup: Option<sync::replica::SyncSetup>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub sync_publication: Option<sync::replica::SyncPublication>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub sync_application: Option<sync::apply::SyncApplication>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub content_revision: Option<String>,
}
impl Plan {
    const SAVE_FIELDS: &[(&'static str, bool)] = &[("fileSave", false), ("identity", false)];
    const SAVE_PREFIX_LIMIT: usize = 4096;

    // A JSON byte array uses at most four characters per source byte.
    // A synchronized Save can freeze the afterimage a second time in its
    // outbox. Keep the original two-image budget for ordinary saves.
    const ORDINARY_SAVE_LIMIT: usize = 8 * MAX_SOURCE_BYTES + 64 * 1024;
    const SYNC_SAVE_LIMIT: usize = Self::ORDINARY_SAVE_LIMIT + 4 * MAX_SOURCE_BYTES;

    // Bulk operations can embed several sets of 64 MiB byte arrays as JSON.
    // Bound even a forged multi-file header before reading the body.
    const PLAN_LIMIT: usize = 1024 * 1024 * 1024;

    fn check_large_record_prefix(file: &mut (impl Read + Seek), size: u64) -> Result<()> {
        if size > Self::PLAN_LIMIT as u64 {
            return Err(Self::oversized_save());
        }
        if size <= Self::SYNC_SAVE_LIMIT as u64 {
            return Ok(());
        }
        // Multi-file transactions do not have a single target identity.
        const PREFIX: &[u8] = br#"{"identity":null,"kind":"#;
        let mut header = [0; PREFIX.len()];
        let qualified = file.read_exact(&mut header).is_ok()
            && header == PREFIX
            && String::deserialize(&mut serde_json::Deserializer::from_reader(
                Read::by_ref(file).take(256),
            ))
            .is_ok_and(|kind| !matches!(kind.as_str(), "" | "save" | "saveAs"));
        file.rewind()?;
        if !qualified {
            return Err(Self::oversized_save());
        }
        Ok(())
    }

    fn file_save_byte_limit(&self) -> usize {
        if self.sync_publication.is_some() {
            Self::SYNC_SAVE_LIMIT
        } else {
            Self::ORDINARY_SAVE_LIMIT
        }
    }

    fn invalid_save_prefix() -> CoreError {
        CoreError::new(
            "privateEvidence",
            UiMessage::error_core_original_scope_save_plan_participants_or_receipt_invalid(),
        )
    }

    fn read_matching_save_scope(
        &self,
        file: &mut (impl Read + Seek),
    ) -> Result<QualifiedInputScope> {
        #[derive(Deserialize)]
        #[serde(rename_all = "camelCase", deny_unknown_fields)]
        struct Metadata {
            file_save: FileSaveData,
            identity: FileIdentity,
        }
        let fields =
            hosted::read_metadata_prefix(file, Self::SAVE_FIELDS, Self::SAVE_PREFIX_LIMIT)?
                .ok_or_else(Self::invalid_save_prefix)?;
        let metadata: Metadata = hosted::decode_metadata(fields)?;
        if Some(&metadata.file_save) != self.file_save.as_ref()
            || Some(&metadata.identity) != self.identity.as_ref()
        {
            return Err(Self::invalid_save_prefix());
        }
        Ok(metadata.file_save.scope)
    }

    /// For history and backup the original transaction is already known.
    /// A replacement on disk must not be able to select a larger budget.
    pub(crate) fn check_retained_record_prefix(
        &self,
        suffix: &str,
        file: &mut (impl Read + Seek),
        size: u64,
    ) -> Result<()> {
        match suffix {
            "commit" if size > MAX_COMMIT_BYTES as u64 => Err(Self::oversized_save()),
            "plan" => {
                Self::check_large_record_prefix(file, size)?;
                if self.file_save.is_some() && size > self.file_save_byte_limit() as u64 {
                    return Err(Self::oversized_save());
                }
                if self.kind == "save" {
                    self.read_matching_save_scope(file)?;
                }
                Ok(())
            }
            _ => Ok(()),
        }
    }

    fn oversized_save() -> CoreError {
        CoreError::new(
            "budget",
            UiMessage::error_core_hosted_library_qualified_private_record_exceeds_its_body_budget(),
        )
    }

    fn check_save_record(&self, bytes: &[u8]) -> Result<()> {
        let is_save = matches!(self.kind.as_str(), "save" | "saveAs");
        if is_save != self.file_save.is_some() {
            return Err(Self::invalid_save_prefix());
        }
        if !is_save {
            return Ok(());
        }
        if bytes.len() > self.file_save_byte_limit()
            || self
                .before
                .as_ref()
                .is_some_and(|source| source.len() > MAX_SOURCE_BYTES)
            || self.after.len() > MAX_SOURCE_BYTES
        {
            return Err(Self::oversized_save());
        }
        // A file save publishes exactly its own afterimage. Bulk sync plans
        // have a separate budget and can legitimately carry multiple blobs.
        if let Some(publication) = &self.sync_publication
            && (publication.blobs.len() != 1
                || publication.blobs.get(&hash(&self.after)) != Some(&self.after))
        {
            return Err(Self::invalid_save_prefix());
        }
        // Save As has no target identity until creation.
        if self.kind == "save" {
            self.read_matching_save_scope(&mut std::io::Cursor::new(bytes))?;
        }
        Ok(())
    }

    fn encode_for_stage(&self) -> Result<Vec<u8>> {
        // A receipt can include a long, JSON-escaped destination. Reserve
        // the widest possible sequence and timestamp before any author write.
        encode_original_commit(self, u64::MAX, Some(u64::MAX))?;
        let bytes = serde_json::to_vec(self)?;
        Self::check_large_record_prefix(&mut std::io::Cursor::new(&bytes), bytes.len() as u64)?;
        self.check_save_record(&bytes)?;
        Ok(bytes)
    }

    pub fn file(
        operation_id: String,
        fingerprint: String,
        path: &Path,
        before: Option<Vec<u8>>,
        after: Vec<u8>,
        identity: Option<FileIdentity>,
        kind: &str,
    ) -> Self {
        Self {
            operation_id,
            fingerprint,
            path: display(path),
            before,
            after,
            identity,
            kind: kind.into(),
            receipt: None,
            files: Vec::new(),
            node_id: None,
            workspace_id: None,
            file_save: None,
            transaction: None,
            history_restore: None,
            sync_setup: None,
            sync_publication: None,
            sync_application: None,
            content_revision: None,
        }
    }
}
#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RecoveryInfo {
    pub operation_id: String,
    pub path: String,
    pub status: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub before_source: Option<String>,
    pub after_source: String,
    pub description: CoreDescription,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub current_source: Option<String>,
    pub coherence: String,
    pub members: Vec<RecoveryMember>,
    pub allowed_actions: Vec<String>,
}
#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RecoveryBlob {
    pub present: bool,
    pub byte_length: usize,
    pub sha256: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub source: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub base64: Option<String>,
}
impl RecoveryBlob {
    pub(crate) fn from_bytes(bytes: Option<&[u8]>) -> Self {
        let Some(bytes) = bytes else {
            return Self {
                present: false,
                byte_length: 0,
                sha256: None,
                source: None,
                base64: None,
            };
        };
        let source = String::from_utf8(bytes.to_vec()).ok();
        Self {
            present: true,
            byte_length: bytes.len(),
            sha256: Some(hash(bytes)),
            base64: source.is_none().then(|| encode_base64(bytes)),
            source,
        }
    }
}
#[derive(Clone, Debug, Serialize, PartialEq, Eq)]
#[serde(tag = "platform", rename_all = "camelCase")]
pub enum RecoveryIdentity {
    Windows {
        volume: u32,
        index: String,
        created: String,
    },
    Linux {
        filesystem: [i32; 2],
        handle_type: i32,
        handle: Vec<u8>,
    },
    DarwinApfs {
        #[serde(rename = "volumeUuid")]
        volume_uuid: [u8; 16],
        #[serde(rename = "objectId")]
        object_id: String,
    },
    AndroidExt {
        device: String,
        inode: String,
        generation: u32,
    },
    #[serde(skip)]
    AndroidPrivate,
}
impl From<&FileIdentity> for RecoveryIdentity {
    fn from(identity: &FileIdentity) -> Self {
        match identity {
            FileIdentity::Windows {
                volume,
                index,
                created,
            } => Self::Windows {
                volume: *volume,
                index: index.to_string(),
                created: created.to_string(),
            },
            FileIdentity::Linux {
                filesystem,
                handle_type,
                handle,
            } => Self::Linux {
                filesystem: *filesystem,
                handle_type: *handle_type,
                handle: handle.clone(),
            },
            FileIdentity::DarwinApfs(identity) => Self::DarwinApfs {
                volume_uuid: identity.volume_uuid(),
                object_id: identity.object_id().to_string(),
            },
            FileIdentity::AndroidExt {
                device,
                inode,
                generation,
                ..
            } => Self::AndroidExt {
                device: device.to_string(),
                inode: inode.to_string(),
                generation: *generation,
            },
            FileIdentity::AndroidPrivate { .. } => Self::AndroidPrivate,
        }
    }
}
#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RecoveryMember {
    pub kind: String,
    pub role: String,
    pub path: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub target_path: Option<String>,
    pub before: RecoveryBlob,
    pub after: RecoveryBlob,
    pub current: RecoveryBlob,
    pub state: String,
    pub matches_before: bool,
    pub matches_after: bool,
    pub identity_binding: String,
    pub expected_identity: Option<RecoveryIdentity>,
    pub current_identity: Option<RecoveryIdentity>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub description: Option<CoreDescription>,
}
fn encode_base64(bytes: &[u8]) -> String {
    const ALPHABET: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut encoded = String::with_capacity(bytes.len().div_ceil(3) * 4);
    for chunk in bytes.chunks(3) {
        let bits = ((chunk[0] as u32) << 16)
            | ((chunk.get(1).copied().unwrap_or(0) as u32) << 8)
            | chunk.get(2).copied().unwrap_or(0) as u32;
        encoded.push(ALPHABET[((bits >> 18) & 63) as usize] as char);
        encoded.push(ALPHABET[((bits >> 12) & 63) as usize] as char);
        encoded.push(if chunk.len() > 1 {
            ALPHABET[((bits >> 6) & 63) as usize] as char
        } else {
            '='
        });
        encoded.push(if chunk.len() > 2 {
            ALPHABET[(bits & 63) as usize] as char
        } else {
            '='
        });
    }
    encoded
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct CommitRecord {
    operation_id: String,
    fingerprint: String,
    receipt: Option<Receipt>,
    file_save: Option<FileSaveData>,
    storage_profile: String,
    #[serde(rename = "savedAtUnixMs")]
    saved_at_unix_ms: Option<u64>,
    commit_sequence: u64,
}

pub(crate) fn encode_original_commit(
    plan: &Plan,
    sequence: u64,
    saved_at: Option<u64>,
) -> Result<Vec<u8>> {
    let bytes = serde_json::to_vec(&serde_json::json!({
        "operationId": plan.operation_id,
        "fingerprint": plan.fingerprint,
        "receipt": plan.receipt,
        "fileSave": plan.file_save,
        "storageProfile": STORAGE_PROFILE,
        "savedAtUnixMs": saved_at,
        "commitSequence": sequence,
    }))?;
    if bytes.len() > MAX_COMMIT_BYTES {
        return Err(Plan::oversized_save());
    }
    Ok(bytes)
}

pub(crate) fn decode_journal_plan(path: &Path, bytes: &[u8]) -> Result<Plan> {
    Plan::check_large_record_prefix(&mut std::io::Cursor::new(bytes), bytes.len() as u64)?;
    let plan: Plan = serde_json::from_slice(bytes)?;
    plan.check_save_record(bytes)?;
    valid_operation_id(&plan.operation_id)?;
    if path.file_name().and_then(|n| n.to_str())
        != Some(format!("{}.plan.json", plan.operation_id).as_str())
    {
        return Err(CoreError::new(
            "resolutionUnavailable",
            UiMessage::error_core_journal_journal_plan_filename_and_original_identity_differ(),
        ));
    }
    if plan.kind == "cancelLibraryCreation" {
        return Err(CoreError::new(
            "unsupportedPlan",
            UiMessage::error_core_journal_cancellation_plan_unsupported(),
        ));
    }
    Ok(plan)
}

// Partition original journal facts by their canonical operation ID. There is
// no secondary index or alternative durable commit authority.
const JOURNAL_BUCKET_LIMIT: usize = 5000;
const JOURNAL_ADMISSION_MARGIN: usize = 32;
/// Canonical original record grammar, shared with backup routing. Temporary
/// publications and unknown originals remain physical occupants, never proof
/// that an operation has already published a required record.
pub(crate) fn journal_record_suffix<'a>(id: &str, name: &'a str) -> Option<&'a str> {
    let suffix = name
        .strip_prefix(&format!("{id}."))?
        .strip_suffix(".json")?;
    let fixed = matches!(
        suffix,
        "plan"
            | "install"
            | "commit"
            | "resolution"
            | "birth"
            | "births"
            | "observations"
            | "resource-births"
            | "definition-reservation"
            | "definition-reservations"
            | "revision-reservation"
            | "tag-reservation"
            | "directory-reservation"
    );
    let object = suffix
        .strip_prefix("object-")
        .is_some_and(|hash| hash.len() == 64 && hash.bytes().all(|b| b.is_ascii_hexdigit()));
    let recovery = suffix
        .strip_prefix("recovery-observations-")
        .is_some_and(|id| valid_operation_id(id).is_ok());
    (fixed || object || recovery).then_some(suffix)
}
fn journal_record_budget(plan: &Plan) -> usize {
    // Fixed record families plus objects this operation can actually create.
    // Captured existing files/directories do not publish materialization facts.
    let created = |files: &[operations::FileChange]| {
        files.iter().filter(|file| file.before.is_none()).count()
    };
    JOURNAL_ADMISSION_MARGIN
        .saturating_add(plan.files.len())
        .saturating_add(plan.transaction.as_ref().map_or(0, |t| {
            use operations::Mutation;
            match &t.mutation {
                Mutation::Update { files } => created(files),
                Mutation::CreateTree {
                    directories,
                    files,
                    updates,
                    ..
                } => directories
                    .len()
                    .saturating_add(created(files))
                    .saturating_add(created(updates))
                    .saturating_add(1),
                Mutation::Relocate {
                    updates,
                    create_trash_parent,
                    ..
                } => created(updates).saturating_add(usize::from(*create_trash_parent)),
                Mutation::Compound {
                    created_files,
                    created_directories,
                    updates,
                    relocations,
                    ..
                } => created(created_files)
                    .saturating_add(created_directories.len())
                    .saturating_add(created(updates))
                    .saturating_add(relocations.len()),
            }
        }))
}

pub(crate) fn journal_bucket(id: &str) -> String {
    id.get(..2)
        .filter(|part| part.bytes().all(|b| b.is_ascii_hexdigit()))
        .unwrap_or("00")
        .to_ascii_lowercase()
}
pub(crate) fn valid_journal_bucket(name: &str) -> bool {
    name.len() == 2
        && name
            .bytes()
            .all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b))
}
pub(crate) struct JournalEntries<'a> {
    backend: &'a BackendContext,
    root: backend::ScopedDirectoryEntries,
    current: Option<backend::ScopedDirectoryEntries>,
}
fn validate_journal_entry(entry: &backend::ScopedDirectoryEntry) -> Result<()> {
    // A file in the wrong bucket is not a valid original record, even when
    // its filename parses as a Plan ID. Both enumeration paths use this gate.
    let file = entry.file_name();
    let name = file.to_string_lossy();
    let id = name.split('.').next().unwrap_or("");
    if valid_operation_id(id).is_err()
        || entry
            .path()
            .parent()
            .and_then(Path::file_name)
            .and_then(|p| p.to_str())
            != Some(journal_bucket(id).as_str())
    {
        return Err(CoreError::new(
            "privateEvidence",
            UiMessage::error_core_journal_journal_filename_invalid(),
        ));
    }
    Ok(())
}
impl JournalEntries<'_> {
    fn advance_bucket(&mut self) -> Result<bool> {
        self.current = None;
        let Some(bucket) = self.root.next() else {
            return Ok(false);
        };
        let bucket = bucket?;
        if !bucket
            .file_name()
            .to_str()
            .is_some_and(valid_journal_bucket)
        {
            return Err(CoreError::new(
                "privateEvidence",
                UiMessage::error_core_journal_journal_filename_invalid(),
            ));
        }
        self.current = Some(self.backend.read_dir(bucket.path())?);
        Ok(true)
    }
    /// Startup's bucket-at-a-time path; do not intermix with leaf iteration.
    /// The consumed current iterator retains its physical bucket guard until
    /// the caller finishes validating this complete slice and advances again.
    fn next_bucket_entries(&mut self) -> Result<Option<Vec<backend::ScopedDirectoryEntry>>> {
        if !self.advance_bucket()? {
            return Ok(None);
        }
        let entries = self
            .current
            .as_mut()
            .unwrap()
            .by_ref()
            .map(|entry| {
                let entry = entry?;
                validate_journal_entry(&entry)?;
                Ok(entry)
            })
            .collect::<Result<Vec<_>>>()?;
        Ok(Some(entries))
    }
}
impl Iterator for JournalEntries<'_> {
    type Item = Result<backend::ScopedDirectoryEntry>;
    fn next(&mut self) -> Option<Self::Item> {
        loop {
            if let Some(current) = self.current.as_mut()
                && let Some(entry) = current.next()
            {
                return Some(entry.and_then(|entry| {
                    validate_journal_entry(&entry)?;
                    Ok(entry)
                }));
            }
            match self.advance_bucket() {
                Ok(true) => {}
                Ok(false) => return None,
                Err(error) => return Some(Err(error)),
            }
        }
    }
}
impl Core {
    pub(crate) fn journal_path(&self, id: &str, suffix: &str) -> PathBuf {
        journal_record_path(&self.data_dir, id, suffix)
    }
    /// Keep each source bucket's protected directory guard alive until its
    /// entire bounded slice has been enumerated.
    pub(crate) fn journal_entries(&self) -> Result<JournalEntries<'_>> {
        Ok(JournalEntries {
            backend: &self.backend,
            root: self.backend.read_dir(self.data_dir.join("journal"))?,
            current: None,
        })
    }
    pub(crate) fn admit_journal_operation(&self, plan: &Plan) -> Result<()> {
        self.committed_sequence
            .load(std::sync::atomic::Ordering::Relaxed)
            .checked_add(1)
            .ok_or_else(|| {
                CoreError::new(
                    "invalidState",
                    UiMessage::error_core_journal_commit_sequence_exhausted(),
                )
            })?;
        self.admit_journal_capacity(&plan.operation_id, Some(plan), None)
    }
    fn admit_journal_capacity(
        &self,
        id: &str,
        candidate: Option<&Plan>,
        publication: Option<&str>,
    ) -> Result<()> {
        let bucket = journal_bucket(id);
        let path = self.data_dir.join("journal").join(&bucket);
        self.backend.create_private_directory(&path)?;
        let mut counts = std::collections::BTreeMap::<String, usize>::new();
        let mut terminal_names = std::collections::BTreeSet::new();
        let mut used = 0usize;
        for entry in self.backend.read_dir(&path)? {
            let name = entry?.file_name();
            if let Some(id) = name.to_str().and_then(|n| {
                n.strip_suffix(".commit.json")
                    .or_else(|| n.strip_suffix(".resolution.json"))
            }) {
                terminal_names.insert(id.to_owned());
            }
            let text = name.to_string_lossy();
            let operation = text.split('.').next().unwrap_or("");
            // A new recovery attempt can need another observations record;
            // earlier attempts do not discharge that future obligation.
            if journal_record_suffix(operation, &text)
                .is_some_and(|suffix| !suffix.starts_with("recovery-observations-"))
            {
                *counts.entry(operation.to_owned()).or_default() += 1;
            }
            used += 1;
        }
        // Derive outstanding reservations from the original pending Plans on
        // every admission, including after restart. Terminal operations only
        // consume their actual retained entries.
        // A create-only publication first occupies one physical temporary
        // slot. Count the resulting canonical member and only then derive
        // what the original pending Plans still require. Residues themselves
        // never earn settlement credit, and other writers keep their reserve.
        let own_reserved_publication = (candidate.is_some()
            || publication.is_some_and(|name| journal_record_suffix(id, name).is_some()))
            && self.operations.contains_key(id)
            && !terminal_names.contains(id);
        if let Some(name) = publication {
            used = used.saturating_add(1);
            if used > JOURNAL_BUCKET_LIMIT {
                return Err(CoreError::new(
                    "budget",
                    UiMessage::error_core_backend_private_namespace_budget(),
                ));
            }
            if let Some(suffix) = journal_record_suffix(id, name) {
                if !suffix.starts_with("recovery-observations-") {
                    *counts.entry(id.to_owned()).or_default() += 1;
                }
                if matches!(suffix, "commit" | "resolution") {
                    terminal_names.insert(id.to_owned());
                }
            }
        }
        // A current observations/bindings publication is already after all
        // author effects. Reserve its actual remaining settlement path, not
        // the original installation margin. Older recovery attempts never
        // discharge future work, and other pending Plans retain their full
        // independent reservations.
        let settlement_remaining = if let (Some(plan), Some(suffix)) = (
            self.operations.get(id),
            publication.and_then(|name| journal_record_suffix(id, name)),
        ) {
            if let Some(transaction) = &plan.transaction
                && (matches!(suffix, "observations" | "births" | "resource-births")
                    || suffix.starts_with("recovery-observations-"))
            {
                let mut remaining = 1usize; // Original commit, still required.
                if (suffix == "observations" || suffix.starts_with("recovery-observations-"))
                    && !transaction.births().is_empty()
                    && !self.backend.entry_exists(self.journal_path(id, "births"))?
                {
                    remaining += 1;
                }
                if suffix != "resource-births"
                    && !transaction.preview.resource_map.is_empty()
                    && !self
                        .backend
                        .entry_exists(self.journal_path(id, "resource-births"))?
                {
                    remaining += 1;
                }
                Some(remaining)
            } else {
                None
            }
        } else {
            None
        };
        for pending in self.operations.values().filter(|p| {
            candidate.is_none_or(|plan| p.operation_id != plan.operation_id)
                && journal_bucket(&p.operation_id) == bucket
        }) {
            // Capacity is a namespace bound, not a commit/permission decision.
            // Existing terminal names already occupy their create-only slots;
            // the actual operation still has to decode its original facts.
            // Do not read unrelated author bodies merely to count free space.
            if !terminal_names.contains(&pending.operation_id) {
                let remaining = (pending.operation_id == id)
                    .then_some(settlement_remaining)
                    .flatten()
                    .unwrap_or_else(|| {
                        journal_record_budget(pending)
                            .saturating_sub(*counts.get(&pending.operation_id).unwrap_or(&0))
                    });
                used = used.saturating_add(remaining);
            }
        }
        used = used.saturating_add(if let Some(plan) = candidate {
            journal_record_budget(plan)
                .saturating_sub(*counts.get(&plan.operation_id).unwrap_or(&0))
        } else {
            0
        });
        // New author effects retain one temporary slot. An actual record
        // publication may consume this writer's own reserved slot, including
        // after a flushed attempt; no unrelated reservation is discharged.
        if used > JOURNAL_BUCKET_LIMIT
            || (!own_reserved_publication && used == JOURNAL_BUCKET_LIMIT)
        {
            return Err(CoreError::new(
                "budget",
                UiMessage::error_core_backend_private_namespace_budget(),
            ));
        }
        Ok(())
    }
    /// All Core record producers share pending Plan reservations, including
    /// pre-Plan fences and allocation records. Such writes cannot consume the
    /// final slots already required to settle an outstanding transaction.
    pub(crate) fn create_private_record(&self, path: &Path, bytes: &[u8]) -> Result<()> {
        if path.parent().and_then(Path::parent) == Some(self.data_dir.join("journal").as_path()) {
            let name = path.file_name().and_then(|n| n.to_str()).ok_or_else(|| {
                CoreError::new(
                    "privateEvidence",
                    UiMessage::error_core_journal_journal_filename_invalid(),
                )
            })?;
            let id = name.split('.').next().unwrap_or("");
            valid_operation_id(id)?;
            if path.parent() != self.journal_path(id, "plan").parent() {
                return Err(CoreError::new(
                    "privateEvidence",
                    UiMessage::error_core_journal_journal_filename_invalid(),
                ));
            }
            self.admit_journal_capacity(id, None, Some(name))?;
            return publish_private_record(&self.backend, path, bytes);
        }
        private_create(&self.backend, path, bytes)
    }
    pub(crate) fn load_journals(&mut self) -> Result<()> {
        let mut plans = Vec::new();
        for entry in self.journal_entries()? {
            let path = entry?.path();
            if path
                .file_name()
                .is_some_and(|n| n.to_string_lossy().ends_with(".plan.json"))
            {
                plans.push(self.read_journal_plan(&path)?);
            }
        }
        for plan in plans {
            self.operations.insert(plan.operation_id.clone(), plan);
        }
        // Decode every original committed fact once on startup; the
        // in-process watermark is reconstructed, never an extra fact ledger.
        let mut maximum = 0u64;
        for entry in self.journal_entries()? {
            let name = entry?.file_name();
            if let Some(id) = name
                .to_str()
                .and_then(|name| name.strip_suffix(".commit.json"))
            {
                let commit = self.committed_record(id)?.ok_or_else(|| {
                    CoreError::new(
                        "invalidState",
                        UiMessage::error_core_journal_original_commit_evidence_invalid(),
                    )
                })?;
                maximum = maximum.max(commit.commit_sequence);
            }
        }
        self.committed_sequence
            .store(maximum, std::sync::atomic::Ordering::Relaxed);
        self.validate_resolution_namespace()
    }
    pub(crate) fn read_retained_plan(&self, expected: &Plan) -> Result<Plan> {
        let path = self.journal_path(&expected.operation_id, "plan");
        let limit = if expected.file_save.is_some() {
            expected.file_save_byte_limit()
        } else {
            Plan::PLAN_LIMIT
        };
        let bytes = self
            .backend
            .read_bytes_checked(&path, limit, |file, size| {
                expected.check_retained_record_prefix("plan", file, size)
            })?;
        decode_journal_plan(&path, &bytes)
    }

    fn read_journal_plan(&self, path: &Path) -> Result<Plan> {
        // File saves start with fileSave. Other transactions can contain many
        // files and have their own limits. Only inspect the prefix on large
        // records, using the same guarded handle as the subsequent body read.
        let bytes = self.backend.read_bytes_checked(
            path,
            Plan::PLAN_LIMIT,
            Plan::check_large_record_prefix,
        )?;
        decode_journal_plan(path, &bytes)
    }
    pub(crate) fn read_original_file_save_plan(&self, expected: &Plan) -> Result<Plan> {
        let path = self.journal_path(&expected.operation_id, "plan");
        #[cfg(any(
            all(test, target_os = "macos", feature = "apple-settled-read"),
            all(
                any(target_os = "macos", all(target_os = "ios", target_abi = "sim")),
                feature = "apple-private-author-probe"
            )
        ))]
        if self.backend.author_fixture().is_some() {
            return self.decode_original_file_save_plan(
                &path,
                expected,
                &mut std::io::Cursor::new(self.backend.read_bytes(&path)?),
            );
        }
        self.decode_original_file_save_plan(&path, expected, &mut self.backend.open_read(&path)?)
    }

    fn decode_original_file_save_plan(
        &self,
        path: &Path,
        expected: &Plan,
        file: &mut (impl Read + std::io::Seek),
    ) -> Result<Plan> {
        let (_, bytes) = hosted::read_qualified_private_record(file, |file| {
            self.validate_original_input_scope(&expected.read_matching_save_scope(file)?)?;
            Ok(Some(((), expected.file_save_byte_limit())))
        })?
        .ok_or_else(Plan::invalid_save_prefix)?;
        decode_journal_plan(path, &bytes)
    }
    pub(crate) fn stage(&mut self, mut plan: Plan) -> Result<()> {
        if !self.operations.contains_key(&plan.operation_id) && self.resolved(&plan.operation_id)? {
            return Err(CoreError::new(
                "operationCancelled",
                UiMessage::error_core_journal_original_operation_was_cancelled_before_preparation(),
            ));
        }
        self.validate_operation_pending(&plan)?;
        self.freeze_sync_publication(&mut plan)?;
        self.admit_journal_operation(&plan)?;
        // A plan contains complete exact preimage/afterimage before any user write.
        self.create_private_record(
            &self.journal_path(&plan.operation_id, "plan"),
            &plan.encode_for_stage()?,
        )?;
        self.operations.insert(plan.operation_id.clone(), plan);
        Ok(())
    }
    fn committed_record(&self, id: &str) -> Result<Option<CommitRecord>> {
        valid_operation_id(id)?;
        let bytes = match self.backend.read_bytes_checked(
            self.journal_path(id, "commit"),
            MAX_COMMIT_BYTES,
            |_, _| Ok(()),
        ) {
            Ok(bytes) => bytes,
            Err(error) if error.code == "missing" => return Ok(None),
            Err(error) => return Err(error),
        };
        let original_plan = self.operations.get(id).ok_or_else(|| {
            CoreError::new(
                "invalidState",
                UiMessage::error_core_journal_original_commit_evidence_invalid(),
            )
        })?;
        let record = decode_original_commit(original_plan, &bytes)?;
        Ok(Some(record))
    }
    pub(crate) fn commit(&self, plan: &Plan) -> Result<()> {
        let sequence = self
            .committed_sequence
            .load(std::sync::atomic::Ordering::Relaxed)
            .checked_add(1)
            .ok_or_else(|| {
                CoreError::new(
                    "invalidState",
                    UiMessage::error_core_journal_commit_sequence_exhausted(),
                )
            })?;
        let saved_at = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .ok()
            .and_then(|duration| u64::try_from(duration.as_millis()).ok());
        let published = self.create_private_record(
            &self.journal_path(&plan.operation_id, "commit"),
            &encode_original_commit(plan, sequence, saved_at)?,
        );
        if published.is_ok() {
            self.committed_sequence
                .store(sequence, std::sync::atomic::Ordering::Relaxed);
        } else {
            // A possibly published commit makes the watermark unavailable
            // until complete original evidence is reloaded at restart.
            self.committed_sequence
                .store(u64::MAX, std::sync::atomic::Ordering::Relaxed);
        }
        published
    }
    pub(crate) fn history_commit_time(&self, plan: &Plan) -> Result<(Option<u64>, Option<u64>)> {
        let fact = self
            .committed_record(&plan.operation_id)?
            .filter(|fact| fact.fingerprint == plan.fingerprint)
            .ok_or_else(|| {
                CoreError::new(
                    "historyUnavailable",
                    UiMessage::error_core_history_original_commit_witness_invalid(),
                )
            })?;
        Ok((fact.saved_at_unix_ms, Some(fact.commit_sequence)))
    }

    pub(crate) fn commit_sequence(&self, id: &str) -> Result<u64> {
        self.commit_sequence_if_present(id)?.ok_or_else(|| {
            CoreError::new(
                "identityPending",
                weftext_messages::UiMessage::error_core_backend_accepted_decision_missing(),
            )
        })
    }
    pub(crate) fn commit_sequence_if_present(&self, id: &str) -> Result<Option<u64>> {
        Ok(self
            .committed_record(id)?
            .map(|record| record.commit_sequence))
    }
    pub(crate) fn committed(&self, id: &str) -> Result<bool> {
        Ok(self.commit_sequence_if_present(id)?.is_some())
    }
    pub(crate) fn committed_plans(&self) -> Result<Vec<&Plan>> {
        self.backend.check_path(&self.data_dir)?;
        let mut plans = Vec::new();
        for plan in self.operations.values() {
            crate::query_read_checkpoint()?;
            if self.committed(&plan.operation_id)? {
                plans.push(plan);
            }
        }
        Ok(plans)
    }
    pub(crate) fn resolution_record(&self, id: &str) -> Result<Option<ResolutionRecord>> {
        self.resolution_record_with_namespace(id, || self.validate_unregistered_fence_namespace(id))
    }
    fn resolution_record_with_namespace(
        &self,
        id: &str,
        validate_namespace: impl FnOnce() -> Result<()>,
    ) -> Result<Option<ResolutionRecord>> {
        valid_operation_id(id)?;
        let bytes = match self.backend.read_record_prefix(
            &self.journal_path(id, "resolution"),
            MAX_RESOLUTION_BYTES as usize + 1,
        ) {
            Ok(bytes) => bytes,
            Err(error) if error.code == "missing" => return Ok(None),
            Err(error) if error.code == "budget" => {
                return Err(CoreError::new(
                    "resolutionUnavailable",
                    UiMessage::error_core_journal_resolution_metadata_exceeds_bounded_budget(),
                )
                .caused_by(error));
            }
            Err(error) => return Err(error),
        };
        let record = decode_resolution(id, &bytes)?;
        if !self.operations.contains_key(id) {
            if record.action != "cancelPrepared" {
                return Err(CoreError::new(
                    "resolutionUnavailable",
                    UiMessage::error_core_journal_unregistered_attempt_cannot_carry_author_recovery_decision(),
                ));
            }
            validate_namespace()?;
        } else if record.attempt.is_some() {
            return Err(CoreError::new(
                "resolutionUnavailable",
                UiMessage::error_core_journal_unregistered_attempt_fence_cannot_also_own_author_plan(),
            ));
        }
        Ok(Some(record))
    }
    pub(crate) fn validate_unregistered_fence_namespace(&self, id: &str) -> Result<()> {
        self.unregistered_attempt_library(id, true, &[]).map(|_| ())
    }
    /// Only typed allocations produced before an author Plan may accompany a
    /// missing-attempt decision. Body reads can be omitted for foreign backup
    /// routing; selected payloads are validated from their actual guarded file.
    pub(crate) fn unregistered_attempt_library(
        &self,
        id: &str,
        full: bool,
        protected: &[operations::CapturedFile],
    ) -> Result<Option<hosted::ActorLibraryBinding>> {
        valid_operation_id(id)?;
        self.unregistered_attempt_library_entries(id, full, protected, self.journal_entries()?)
    }
    fn unregistered_attempt_library_entries(
        &self,
        id: &str,
        full: bool,
        protected: &[operations::CapturedFile],
        entries: impl IntoIterator<Item = Result<backend::ScopedDirectoryEntry>>,
    ) -> Result<Option<hosted::ActorLibraryBinding>> {
        valid_operation_id(id)?;
        let mut scope = None;
        for entry in entries {
            let entry = entry?;
            let name = entry.file_name();
            let name = name.to_str().ok_or_else(|| {
                CoreError::new(
                    "resolutionUnavailable",
                    UiMessage::error_core_journal_invalid_journal_leaf(),
                )
            })?;
            let prefix = format!("{id}.");
            if !name
                .get(..prefix.len())
                .is_some_and(|p| p.eq_ignore_ascii_case(&prefix))
            {
                continue;
            }
            let suffix = name
                .strip_prefix(&prefix)
                .and_then(|name| name.strip_suffix(".json"))
                .ok_or_else(|| {
                    CoreError::new(
                        "resolutionUnavailable",
                        UiMessage::error_core_journal_journal_alias_or_partial_evidence_retained(),
                    )
                })?;
            if suffix == "resolution" {
                continue;
            }
            if !matches!(
                suffix,
                "definition-reservation"
                    | "revision-reservation"
                    | "tag-reservation"
                    | "directory-reservation"
            ) {
                return Err(CoreError::new(
                    "resolutionUnavailable",
                    UiMessage::error_core_journal_unregistered_attempt_has_installation_or_unknown_retained_evidence(),
                ));
            }
            let path = entry.path();
            let binding = if let Some(original) =
                protected.iter().find(|file| Path::new(&file.path) == path)
            {
                let mut cursor = std::io::Cursor::new(&original.bytes);
                match hosted::read_actor_library_header(&mut cursor)? {
                    hosted::ActorLibraryHeader::Bound(binding) => binding,
                    _ => {
                        return Err(CoreError::new(
                            "resolutionUnavailable",
                            UiMessage::error_core_journal_unbound_reservation_preserved_for_inspection(),
                        ));
                    }
                }
            } else {
                let mut file = self.backend.open_read(&path)?;
                let binding = match hosted::read_actor_library_header(&mut file)? {
                    hosted::ActorLibraryHeader::Bound(binding) => binding,
                    _ => {
                        return Err(CoreError::new(
                            "resolutionUnavailable",
                            UiMessage::error_core_journal_unbound_reservation_preserved_for_inspection(),
                        ));
                    }
                };
                if full {
                    file.seek(SeekFrom::Start(0))?;
                    let mut bytes = Vec::new();
                    Read::by_ref(&mut file)
                        .take((8 * MAX_SOURCE_BYTES + 65537) as u64)
                        .read_to_end(&mut bytes)?;
                    if bytes.len() > 8 * MAX_SOURCE_BYTES + 65536 {
                        return Err(CoreError::new(
                            "resolutionUnavailable",
                            UiMessage::error_core_journal_reservation_exceeds_bounded_retained_budget(),
                        ));
                    }
                    if self.validate_preplan_reservation(id, suffix, &bytes)? != binding {
                        return Err(CoreError::new(
                            "resolutionUnavailable",
                            UiMessage::error_core_journal_reservation_library_header_differs(),
                        ));
                    }
                }
                binding
            };
            if scope.as_ref().is_some_and(|original| original != &binding) {
                return Err(CoreError::new(
                    "resolutionUnavailable",
                    UiMessage::error_core_journal_one_attempt_has_competing_original_library_scopes(
                    ),
                ));
            }
            scope = Some(binding);
        }
        Ok(scope)
    }
    fn validate_resolution_namespace(&self) -> Result<()> {
        let mut entries = self.journal_entries()?;
        while let Some(bucket) = entries.next_bucket_entries()? {
            // Same-call grouping is bounded by the existing bucket limit.
            // Retain every sibling, including unknown/alias names, and keep
            // the current physical bucket guard alive through actual reads.
            let mut groups =
                std::collections::BTreeMap::<String, Vec<backend::ScopedDirectoryEntry>>::new();
            let mut resolutions = Vec::new();
            for entry in bucket {
                let name = entry.file_name();
                let name = name.to_str().ok_or_else(|| {
                    CoreError::new(
                        "resolutionUnavailable",
                        UiMessage::error_core_journal_journal_filename_invalid(),
                    )
                })?;
                if let Some(id) = name.strip_suffix(".resolution.json") {
                    resolutions.push(id.to_owned());
                }
                let operation = name.split('.').next().unwrap_or("").to_ascii_lowercase();
                groups.entry(operation).or_default().push(entry);
            }
            for id in resolutions {
                let siblings = groups.remove(&id.to_ascii_lowercase()).ok_or_else(|| {
                    CoreError::new(
                        "privateEvidence",
                        UiMessage::error_core_journal_journal_filename_invalid(),
                    )
                })?;
                self.resolution_record_with_namespace(&id, || {
                    self.unregistered_attempt_library_entries(
                        &id,
                        true,
                        &[],
                        siblings.into_iter().map(Ok),
                    )
                    .map(|_| ())
                })?;
            }
        }
        Ok(())
    }
    pub(crate) fn resolved(&self, id: &str) -> Result<bool> {
        Ok(self.resolution_record(id)?.is_some())
    }
    pub(crate) fn resolve_record(&self, id: &str, action: &str) -> Result<()> {
        let path = self.journal_path(id, "resolution");
        if self.resolved(id)? {
            return Ok(());
        }
        if !self.operations.contains_key(id) {
            if action != "cancelPrepared" {
                return Err(CoreError::new(
                    "resolutionUnavailable",
                    UiMessage::error_core_journal_only_attempt_cancellation_can_terminate_unregistered_operation(),
                ));
            }
            self.validate_unregistered_fence_namespace(id)?;
        }
        self.create_private_record(
            &path,
            &serde_json::to_vec(&ResolutionRecord {
                operation_id: id.into(),
                action: action.into(),
                historical_message: None,
                attempt: None,
            })?,
        )
    }
    pub(crate) fn check_pending(&self, path: &Path) -> Result<()> {
        self.backend.check_path(path)?;
        self.check_pending_except(path, None)
    }
    pub(crate) fn check_pending_except(&self, path: &Path, except: Option<&str>) -> Result<()> {
        self.check_pending_path_in(
            path,
            self.operations
                .values()
                .filter(|p| Some(p.operation_id.as_str()) != except),
        )
    }
    fn check_pending_path_in<'a>(
        &self,
        path: &Path,
        plans: impl Iterator<Item = &'a Plan>,
    ) -> Result<()> {
        for p in plans {
            let pending_path = Path::new(&p.path);
            let same =
                backend::namespace_path_compare(pending_path, path)? == std::cmp::Ordering::Equal;
            let nested_library = p.kind == "createLibrary"
                && backend::namespace_relative_path(path, pending_path)?.is_some();
            let affects = same
                || nested_library
                || p.transaction
                    .as_ref()
                    .map(|t| t.affects(path))
                    .transpose()?
                    .unwrap_or(false);
            if !affects {
                continue;
            }
            let installing = p.transaction.is_none()
                || self
                    .backend
                    .entry_exists(self.journal_path(&p.operation_id, "install"))?;
            if installing && !self.committed(&p.operation_id)? && !self.resolved(&p.operation_id)? {
                return Err(CoreError::new(
                    "recoveryPending",
                    UiMessage::recovery_operation_pending(
                        weftext_messages::params::RecoveryOperationPending {
                            operation_id: p.operation_id.clone(),
                        },
                    ),
                ));
            }
        }
        Ok(())
    }
    pub(crate) fn check_pending_identity(&self, identity: &FileIdentity) -> Result<()> {
        self.check_pending_identity_except(identity, None)
    }
    pub(crate) fn check_pending_identity_except(
        &self,
        identity: &FileIdentity,
        except: Option<&str>,
    ) -> Result<()> {
        self.check_pending_identity_in(
            identity,
            self.operations
                .values()
                .filter(|p| Some(p.operation_id.as_str()) != except),
        )
    }
    fn check_pending_identity_in<'a>(
        &self,
        identity: &FileIdentity,
        plans: impl Iterator<Item = &'a Plan>,
    ) -> Result<()> {
        for plan in plans {
            if (plan.identity.as_ref() == Some(identity)
                || plan
                    .transaction
                    .as_ref()
                    .is_some_and(|t| t.has_identity(identity)))
                && (plan.transaction.is_none()
                    || self
                        .backend
                        .entry_exists(self.journal_path(&plan.operation_id, "install"))?)
                && !self.committed(&plan.operation_id)?
                && !self.resolved(&plan.operation_id)?
            {
                return Err(CoreError::new(
                    "recoveryPending",
                    UiMessage::error_core_journal_file_object_has_unresolved_operation_path_aliases_do_not_bypass_recovery(),
                ));
            }
        }
        Ok(())
    }
    pub(crate) fn pending_read(&self) -> PendingRead<'_> {
        let (committed, unchecked) = self
            .operations
            .values()
            .partition(|plan| matches!(self.committed(&plan.operation_id), Ok(true)));
        PendingRead {
            core: self,
            committed,
            unchecked,
        }
    }
    pub(crate) fn retry(&self, id: &str, fingerprint: &str) -> Result<Option<Receipt>> {
        if let Some(plan) = self.operations.get(id) {
            self.validate_file_save_plan(plan)?;
            if plan.fingerprint != fingerprint {
                return Err(CoreError::new(
                    "operationConflict",
                    UiMessage::error_core_journal_operation_id_already_belongs_to_different_input(),
                ));
            }
            if self.committed(id)? {
                return Ok(plan.receipt.clone());
            }
            return Err(CoreError::new(
                "recoveryPending",
                UiMessage::error_core_journal_original_operation_remains_retained_inspect_it_rather_than_executing_again(),
            ));
        }
        Ok(None)
    }
    pub fn recoveries(&self) -> Result<Vec<RecoveryInfo>> {
        self.backend.check_path(&self.data_dir)?;
        let mut entries = Vec::new();
        for p in self.operations.values() {
            if !self.committed(&p.operation_id)?
                && !self.resolved(&p.operation_id)?
                && (p.transaction.is_none()
                    || self
                        .backend
                        .entry_exists(self.journal_path(&p.operation_id, "install"))?)
            {
                entries.push(self.inspect_recovery(&p.operation_id)?);
            }
        }
        entries.sort_by(|a, b| a.operation_id.cmp(&b.operation_id));
        Ok(entries)
    }
    fn recovery_info(
        plan: &Plan,
        status: &str,
        description: impl Into<CoreDescription>,
        current: Option<String>,
    ) -> RecoveryInfo {
        RecoveryInfo {
            operation_id: plan.operation_id.clone(),
            path: plan.path.clone(),
            status: status.into(),
            before_source: plan
                .before
                .as_ref()
                .and_then(|x| String::from_utf8(x.clone()).ok()),
            after_source: String::from_utf8(plan.after.clone()).unwrap_or_default(),
            description: description.into(),
            current_source: current,
            coherence: match status {
                "before" => "knownBefore",
                "after" => "knownAfter",
                "thirdState" => "thirdState",
                _ => "unavailable",
            }
            .into(),
            members: Vec::new(),
            allowed_actions: if matches!(status, "committed" | "resolved") {
                Vec::new()
            } else {
                vec!["keepCurrent".into()]
            },
        }
    }
    pub fn inspect_recovery(&self, operation_id: &str) -> Result<RecoveryInfo> {
        self.backend.check_path(&self.data_dir)?;
        self.check_sync_operation_access(operation_id)?;
        valid_operation_id(operation_id)?;
        let Some(plan) = self.operations.get(operation_id) else {
            if self.resolved(operation_id)? {
                return Ok(RecoveryInfo {
                    operation_id: operation_id.into(),
                    path: String::new(),
                    status: "resolved".into(),
                    before_source: None,
                    after_source: String::new(),
                    description: UiMessage::recovery_attempt_fenced().into(),
                    current_source: None,
                    coherence: "unavailable".into(),
                    members: Vec::new(),
                    allowed_actions: Vec::new(),
                });
            }
            return Err(CoreError::new(
                "operationMissing",
                UiMessage::error_core_journal_no_retained_operation_has_i_d(),
            ));
        };
        if plan.kind == "createLibrary" && plan.transaction.is_some() {
            return self.inspect_library_creation_recovery(plan);
        }
        if plan.transaction.is_some() {
            return self.inspect_transaction_recovery(plan);
        }
        if self.committed(operation_id)? {
            return Ok(Self::recovery_info(
                plan,
                "committed",
                UiMessage::recovery_original_decision_exists(),
                None,
            ));
        }
        if self.resolved(operation_id)? {
            return Ok(Self::recovery_info(
                plan,
                "resolved",
                UiMessage::recovery_current_file_retained(),
                None,
            ));
        }
        if plan.kind == "createLibrary" {
            return Ok(Self::recovery_info(
                plan,
                "pending",
                UiMessage::recovery_library_creation_incomplete(),
                None,
            ));
        }
        let file_save = matches!(plan.kind.as_str(), "save" | "saveAs");
        if file_save {
            self.validate_file_save_plan(plan)?;
        }
        let guard = ParentGuard::acquire(&self.backend, Path::new(&plan.path)).and_then(|guard| {
            if file_save {
                file_save_scope::validate_parent(&guard, plan.file_save.as_ref().unwrap())?;
            }
            Ok(guard)
        });
        let guard = match guard {
            Ok(g) => g,
            Err(error) => {
                let status = if file_save && error.code == "scopeChanged" {
                    "thirdState"
                } else {
                    "unavailable"
                };
                let mut info = Self::recovery_info(plan, status, error, None);
                if file_save {
                    info.allowed_actions.clear();
                }
                return Ok(info);
            }
        };
        #[cfg(any(
            all(test, target_os = "macos", feature = "apple-settled-read"),
            all(
                any(target_os = "macos", all(target_os = "ios", target_abi = "sim")),
                feature = "apple-private-author-probe"
            )
        ))]
        if let Some((bytes, stamp)) = guard.read_fixture_source()? {
            return Ok(Self::observe_recovery_source(plan, bytes, stamp.identity));
        }
        let mut file = match guard.open_file(false, false) {
            Ok(f) => f,
            Err(e) if e.code == "missing" && plan.before.is_none() => {
                return Ok(Self::recovery_info(
                    plan,
                    "before",
                    UiMessage::recovery_create_target_absent(),
                    None,
                ));
            }
            Err(e) => return Ok(Self::recovery_info(plan, "unavailable", e, None)),
        };
        let bytes = read_source(&mut file)?;
        let identity = stamp(&file)?.identity;
        Ok(Self::observe_recovery_source(plan, bytes, identity))
    }

    fn observe_recovery_source(
        plan: &Plan,
        bytes: Vec<u8>,
        identity: FileIdentity,
    ) -> RecoveryInfo {
        let same_object = plan.identity.as_ref().is_none_or(|i| i == &identity);
        let status = if !same_object {
            "thirdState"
        } else if plan.before.as_ref() == Some(&bytes) {
            "before"
        } else if bytes == plan.after {
            "after"
        } else {
            "thirdState"
        };
        Self::recovery_info(
            plan,
            status,
            UiMessage::recovery_bytes_observation_only(),
            String::from_utf8(bytes).ok(),
        )
    }
    pub fn resolve_recovery(&mut self, operation_id: &str, action: &str) -> Result<RecoveryInfo> {
        self.check_sync_operation_access(operation_id)?;
        valid_operation_id(operation_id)?;
        let plan = self.operations.get(operation_id).cloned().ok_or_else(|| {
            CoreError::new(
                "operationMissing",
                UiMessage::error_core_journal_no_retained_operation_has_i_d(),
            )
        })?;
        if plan.kind == "createLibrary" && plan.transaction.is_some() {
            return self.resolve_library_creation_recovery(&plan, action);
        }
        if plan.transaction.is_some() {
            return self.resolve_transaction_recovery(&plan, action);
        }
        if action != "keepCurrent" {
            return Err(CoreError::new(
                "unsupportedRecovery",
                UiMessage::error_core_journal_m_v_p_only_supports_explicitly_keeping_current_files_merge_or_save_recovered_text_to_new_file(),
            ));
        }
        let inspected = self.inspect_recovery(operation_id)?;
        if inspected.status == "committed" {
            return Ok(inspected);
        }
        let _parent =
            if inspected.status != "resolved" && matches!(plan.kind.as_str(), "save" | "saveAs") {
                let guard = ParentGuard::acquire(&self.backend, Path::new(&plan.path))?;
                file_save_scope::validate_parent(&guard, plan.file_save.as_ref().unwrap())?;
                if !inspected
                    .allowed_actions
                    .iter()
                    .any(|allowed| allowed == action)
                {
                    return Err(file_save_scope::parent_changed());
                }
                Some(guard)
            } else {
                None
            };
        // Resolution records only; no path write, delete, rollback, retirement or re-execution.
        self.resolve_record(operation_id, action)?;
        let mut result = inspected;
        result.status = "resolved".into();
        result.description = UiMessage::recovery_current_files_retained().into();
        Ok(result)
    }

    /// Retain the exact before/after image reviewed on the original managed
    /// note. This writes only the original journal's resolution record.
    pub fn resolve_managed_save_keep_current(
        &mut self,
        root: &Path,
        path: &Path,
        owner: &weftext_knowledge::NodeRef,
        reviewed: &RecoveryInfo,
    ) -> Result<()> {
        let changed = || {
            CoreError::new(
                "recoveryChanged",
                UiMessage::error_core_transaction_recovery_after_verification_changed_before_original_decision(),
            )
        };
        let id = reviewed.operation_id.as_str();
        let candidates = self.managed_note_save_candidates(root, path, owner, Some(id))?;
        if !matches!(candidates.candidates.as_slice(), [candidate]
            if candidate.disposition == ManagedSaveDisposition::RecoveryPending)
        {
            return Err(changed());
        }
        let plan = self.operations.get(id).ok_or_else(changed)?;
        let before = plan.before.as_deref().ok_or_else(changed)?;
        let expected = match reviewed.status.as_str() {
            "before" => before,
            "after" => plan.after.as_slice(),
            _ => return Err(changed()),
        };
        if reviewed.path != plan.path
            || reviewed.before_source.as_deref().map(str::as_bytes) != Some(before)
            || reviewed.after_source.as_bytes() != plan.after
            || reviewed.current_source.as_deref().map(str::as_bytes) != Some(expected)
        {
            return Err(changed());
        }
        let guard = ParentGuard::acquire(&self.backend, Path::new(&plan.path))?;
        file_save_scope::validate_parent(&guard, plan.file_save.as_ref().ok_or_else(changed)?)?;
        let mut file = guard.open_file(false, false)?;
        let observed = stamp(&file)?;
        if plan.identity.as_ref() != Some(&observed.identity)
            || read_source(&mut file)? != expected
            || stamp(&file)? != observed
        {
            return Err(changed());
        }
        // Recheck the entry without requesting a second exclusive data handle.
        let named = guard.open_placement_file()?;
        if stamp(&named)? != observed || self.committed(id)? || self.resolved(id)? {
            return Err(changed());
        }
        // The original source guards remain held across publication under the
        // Core lease, excluding concurrent controlled writes by this owner.
        self.resolve_record(id, "keepCurrent")
    }

    pub fn operation_status(&self, operation_id: &str) -> Result<RecoveryInfo> {
        self.inspect_recovery(operation_id)
    }
    pub(crate) fn read_birth(&self, id: &str) -> Result<Option<Birth>> {
        match self.backend.read_bytes(self.journal_path(id, "birth")) {
            Ok(bytes) => Ok(Some(serde_json::from_slice(&bytes)?)),
            Err(e) if e.code == "missing" => Ok(None),
            Err(e) => Err(e),
        }
    }
    pub(crate) fn read_births(&self, id: &str) -> Result<Vec<Birth>> {
        let mut births = self.read_birth(id)?.into_iter().collect::<Vec<_>>();
        match self.backend.read_bytes(self.journal_path(id, "births")) {
            Ok(bytes) => births.extend(serde_json::from_slice::<Vec<Birth>>(&bytes)?),
            Err(e) if e.code == "missing" => {}
            Err(e) => return Err(e),
        }
        self.validate_original_births(id, births, || self.committed(id))
    }
    pub(crate) fn decode_committed_births_in_cut(
        &self,
        id: &str,
        single: Option<&[u8]>,
        multiple: Option<&[u8]>,
    ) -> Result<Vec<Birth>> {
        let mut births = single
            .map(serde_json::from_slice::<Birth>)
            .transpose()?
            .into_iter()
            .collect::<Vec<_>>();
        if let Some(bytes) = multiple {
            births.extend(serde_json::from_slice::<Vec<Birth>>(bytes)?);
        }
        self.validate_original_births(id, births, || Ok(true))
    }
    fn validate_original_births(
        &self,
        id: &str,
        births: Vec<Birth>,
        committed: impl FnOnce() -> Result<bool>,
    ) -> Result<Vec<Birth>> {
        if let Some(plan) = self.operations.get(id) {
            let mut expected = std::collections::BTreeSet::new();
            if plan.kind == "newNode" {
                if let Some(node) = &plan.node_id {
                    expected.insert(node.clone());
                } else {
                    return Err(CoreError::new(
                        "identityPending",
                        weftext_messages::UiMessage::error_core_backend_committed_node_identity_missing(),
                    ));
                }
            }
            if let Some(transaction) = &plan.transaction {
                expected.extend(
                    transaction
                        .births()
                        .iter()
                        .map(|birth| birth.node_id.clone()),
                );
            }
            if !expected.is_empty() && committed()? {
                let actual: std::collections::BTreeSet<_> =
                    births.iter().map(|birth| birth.node_id.clone()).collect();
                if actual != expected
                    || births.len() != expected.len()
                    || births
                        .iter()
                        .any(|birth| Some(&birth.workspace_id) != plan.workspace_id.as_ref())
                {
                    return Err(CoreError::new(
                        "identityPending",
                        weftext_messages::UiMessage::error_core_backend_committed_birth_incomplete(
                        ),
                    ));
                }
            }
        }
        Ok(births)
    }
}
pub(crate) fn validate_original_commit_bytes(plan: &Plan, bytes: &[u8]) -> Result<()> {
    decode_original_commit(plan, bytes).map(|_| ())
}
fn decode_original_commit(plan: &Plan, bytes: &[u8]) -> Result<CommitRecord> {
    let invalid = || {
        CoreError::new(
            "invalidState",
            UiMessage::error_core_journal_original_commit_evidence_invalid(),
        )
    };
    if bytes.len() > MAX_COMMIT_BYTES {
        return Err(invalid());
    }
    let fact: CommitRecord = serde_json::from_slice(bytes)
        .map_err(|error| invalid().caused_by(CoreError::from(error)))?;
    if fact.operation_id != plan.operation_id
        || fact.fingerprint != plan.fingerprint
        || fact.storage_profile != STORAGE_PROFILE
        || serde_json::to_value(&fact.receipt)? != serde_json::to_value(&plan.receipt)?
        || serde_json::to_value(&fact.file_save)? != serde_json::to_value(&plan.file_save)?
        || fact.commit_sequence == 0
    {
        return Err(invalid());
    }
    Ok(fact)
}
pub(crate) fn private_create(
    backend: &crate::BackendContext,
    path: &Path,
    bytes: &[u8],
) -> Result<()> {
    // Bound every journal-record producer, including reservation-only writes,
    // before introducing a file that would make its bucket unreadable.
    if let Some(parent) = path.parent()
        && parent.parent().and_then(Path::file_name) == Some(std::ffi::OsStr::new("journal"))
        && parent
            .file_name()
            .and_then(std::ffi::OsStr::to_str)
            .is_some_and(valid_journal_bucket)
    {
        backend.create_private_directory(parent)?;
        if backend.read_dir(parent)?.count() >= JOURNAL_BUCKET_LIMIT - 1 {
            return Err(CoreError::new(
                "budget",
                UiMessage::error_core_backend_private_namespace_budget(),
            ));
        }
    }
    publish_private_record(backend, path, bytes)
}
fn publish_private_record(
    backend: &crate::BackendContext,
    path: &Path,
    bytes: &[u8],
) -> Result<()> {
    let temporary = private_record_stage_path(path);
    #[cfg(any(
        all(test, target_os = "macos", feature = "apple-settled-read"),
        all(
            any(target_os = "macos", all(target_os = "ios", target_abi = "sim")),
            feature = "apple-private-author-probe"
        )
    ))]
    if let Some(fixture) = backend.author_fixture() {
        return fixture.publish_fixture_journal(path, &temporary, bytes);
    }
    #[cfg(all(target_os = "android", feature = "android-storage-fixture"))]
    if backend.android_save_fixture_active() {
        return backend.publish_android_save_record(path, &temporary, bytes);
    }
    let guard = ParentGuard::acquire(backend, &temporary)?;
    let mut file = guard.open_file(true, true)?;
    file.write_all(bytes)?;
    file.sync_all()?;
    drop(file);
    #[cfg(all(test, windows))]
    hosted::definition_test_failpoint("privateRecordFlushed")?;
    // Public record names appear only after the complete payload is flushed.
    backend::publish_private_create(backend, &temporary, path)?;
    if path
        .file_name()
        .is_some_and(|name| name.to_string_lossy().ends_with(".commit.json"))
    {
        #[cfg(all(test, windows))]
        hosted::definition_test_failpoint("commitPublished")?;
    }
    Ok(())
}

pub(crate) fn journal_record_path(profile: &Path, id: &str, suffix: &str) -> PathBuf {
    profile
        .join("journal")
        .join(journal_bucket(id))
        .join(format!("{id}.{suffix}.json"))
}

pub(crate) fn private_record_stage_path(path: &Path) -> PathBuf {
    path.with_extension(format!("{}.pending", fresh()))
}

#[cfg(all(test, target_os = "macos", feature = "apple-settled-read"))]
mod apple_private_tests;

#[cfg(test)]
mod description_tests {
    use super::*;

    #[test]
    fn apfs_recovery_identity_preserves_the_object_number_for_json_clients() {
        let identity: FileIdentity = serde_json::from_value(serde_json::json!({
            "platform": "darwinApfs",
            "volumeUuid": vec![3u8; 16],
            "objectId": u64::MAX,
        }))
        .unwrap();
        assert_eq!(
            serde_json::to_value(RecoveryIdentity::from(&identity)).unwrap(),
            serde_json::json!({
                "platform": "darwinApfs",
                "volumeUuid": vec![3u8; 16],
                "objectId": u64::MAX.to_string(),
            }),
        );
    }

    fn original_file_commit_plan() -> Plan {
        let mut plan = Plan::file(
            fresh(),
            hash(b"original frozen file intent"),
            Path::new("ordinary.typ"),
            None,
            "author 原文\0😀".as_bytes().to_vec(),
            None,
            "save",
        );
        plan.file_save = Some(FileSaveData::new(
            fresh(),
            Some(fresh()),
            QualifiedInputScope::DeviceUnassigned,
            fresh(),
            FileIdentity::Windows {
                volume: 12,
                index: 57,
                created: 91,
            },
        ));
        plan
    }

    fn original_commit_json(plan: &Plan) -> serde_json::Value {
        serde_json::json!({
            "operationId": plan.operation_id,
            "fingerprint": plan.fingerprint,
            "receipt": plan.receipt,
            "fileSave": plan.file_save,
            "storageProfile": STORAGE_PROFILE,
            "savedAtUnixMs": 1234,
            "commitSequence": 1,
        })
    }

    #[test]
    fn retained_history_and_backup_check_the_original_handle_before_reading_a_body() {
        let mut plan = original_file_commit_plan();
        plan.identity = Some(FileIdentity::Windows {
            volume: 12,
            index: 60,
            created: 93,
        });
        let header = format!(
            r#"{{"fileSave":{},"identity":{},"kind":BROKEN"#,
            serde_json::to_string(&plan.file_save).unwrap(),
            serde_json::to_string(&plan.identity).unwrap()
        );
        let size = header.len() as u64;
        let mut input = std::io::Cursor::new(header);
        plan.check_retained_record_prefix("plan", &mut input, size)
            .unwrap();
        assert_eq!(input.position(), 0);
        let mut replaced = std::io::Cursor::new(br#"{"identity":null,"kind":"createTree"}"#);
        assert_eq!(
            plan.check_retained_record_prefix("plan", &mut replaced, 128 * 1024 * 1024)
                .unwrap_err()
                .code,
            "budget"
        );
        assert_eq!(replaced.position(), 0);
        plan.file_save.as_mut().unwrap().session_id = fresh();
        assert_eq!(
            plan.check_retained_record_prefix("plan", &mut input, size)
                .unwrap_err()
                .code,
            "privateEvidence"
        );
        assert_eq!(input.position(), 0);
        for (suffix, limit) in [
            ("plan", Plan::ORDINARY_SAVE_LIMIT),
            ("commit", MAX_COMMIT_BYTES),
        ] {
            let mut empty = std::io::Cursor::new(&b""[..]);
            assert_eq!(
                plan.check_retained_record_prefix(suffix, &mut empty, limit as u64 + 1)
                    .unwrap_err()
                    .code,
                "budget"
            );
        }
    }

    #[test]
    fn oversized_input_requires_a_canonical_non_save_header() {
        let mut plan = original_file_commit_plan();
        let size = Plan::SYNC_SAVE_LIMIT as u64 + 1;
        for bytes in [
            serde_json::to_vec(&plan).unwrap(),
            br#"{"after":[123,123]}"#.to_vec(),
            br#"{"identity":null,"fileSave":{},"kind":"saveAs"}"#.to_vec(),
            br#"{"identity":null,"kind":"save","fileSave":{}}"#.to_vec(),
            br#"{"identity":null,"kind":"saveAs","fileSave":{}}"#.to_vec(),
        ] {
            let mut input = std::io::Cursor::new(bytes);
            assert_eq!(
                Plan::check_large_record_prefix(&mut input, size)
                    .unwrap_err()
                    .code,
                "budget"
            );
            assert_eq!(input.position(), 0);
        }
        plan.file_save = None;
        plan.kind = "createTree".into();
        let mut input = std::io::Cursor::new(plan.encode_for_stage().unwrap());
        Plan::check_large_record_prefix(&mut input, size).unwrap();
        assert_eq!(
            Plan::check_large_record_prefix(&mut input, Plan::PLAN_LIMIT as u64 + 1)
                .unwrap_err()
                .code,
            "budget"
        );
        assert_eq!(input.position(), 0);
    }

    #[test]
    fn save_as_must_leave_room_for_the_largest_commit_before_staging() {
        let mut plan = original_file_commit_plan();
        plan.kind = "saveAs".into();
        plan.receipt = Some(Receipt {
            revision_id: None,
            operation_id: plan.operation_id.clone(),
            status: "saved".into(),
            path: "new.typ".into(),
            base_id: fresh(),
        });
        let widest = |p: &Plan| encode_original_commit(p, u64::MAX, Some(u64::MAX));
        let extra = MAX_COMMIT_BYTES - widest(&plan).unwrap().len();
        plan.receipt
            .as_mut()
            .unwrap()
            .path
            .push_str(&"x".repeat(extra));
        let bytes = widest(&plan).unwrap();
        assert_eq!(bytes.len(), MAX_COMMIT_BYTES);
        validate_original_commit_bytes(&plan, &bytes).unwrap();
        plan.encode_for_stage().unwrap();
        plan.receipt.as_mut().unwrap().path.push('x');
        assert_eq!(widest(&plan).unwrap_err().code, "budget");
        assert_eq!(plan.encode_for_stage().unwrap_err().code, "budget");
        plan.receipt.as_mut().unwrap().path = "\\".repeat(33_000);
        assert_eq!(
            encode_original_commit(&plan, 1, None).unwrap_err().code,
            "budget"
        );
    }

    #[test]
    fn stage_checks_original_save_metadata_before_accepting_the_body() {
        let mut plan = original_file_commit_plan();
        plan.identity = Some(plan.file_save.as_ref().unwrap().parent_identity.clone());
        plan.encode_for_stage().unwrap();
        plan.file_save.as_mut().unwrap().session_id = "a".repeat(2048);
        assert_eq!(plan.encode_for_stage().unwrap_err().code, "budget");
        plan.kind = "saveAs".into();
        plan.identity = None;
        plan.file_save.as_mut().unwrap().session_id = fresh();
        plan.encode_for_stage().unwrap();
    }

    #[test]
    fn save_requires_its_original_participant_on_write_and_restart() {
        for kind in ["save", "saveAs", "createTree"] {
            let mut plan = original_file_commit_plan();
            plan.kind = kind.into();
            if kind != "createTree" {
                plan.file_save = None;
            }
            assert_eq!(plan.encode_for_stage().unwrap_err().code, "privateEvidence");
            let path = format!("{}.plan.json", plan.operation_id);
            let bytes = serde_json::to_vec(&plan).unwrap();
            assert_eq!(
                decode_journal_plan(Path::new(&path), &bytes)
                    .err()
                    .unwrap()
                    .code,
                "privateEvidence"
            );
        }
    }

    #[test]
    fn compact_json_cannot_hide_oversized_individual_save_images() {
        let mut plan = original_file_commit_plan();
        plan.identity = Some(plan.file_save.as_ref().unwrap().parent_identity.clone());
        let path = format!("{}.plan.json", plan.operation_id);
        for before in [true, false] {
            plan.before = Some(vec![b'A'; if before { MAX_SOURCE_BYTES + 1 } else { 1 }]);
            plan.after = vec![b'B'; if before { 1 } else { MAX_SOURCE_BYTES + 1 }];
            let bytes = serde_json::to_vec(&plan).unwrap();
            assert!(bytes.len() < Plan::ORDINARY_SAVE_LIMIT);
            assert_eq!(plan.encode_for_stage().unwrap_err().code, "budget");
            assert_eq!(
                decode_journal_plan(Path::new(&path), &bytes)
                    .err()
                    .unwrap()
                    .code,
                "budget"
            );
        }
    }

    #[test]
    fn file_save_encoder_rejects_the_first_byte_beyond_the_read_limit() {
        let mut plan = original_file_commit_plan();
        plan.identity = Some(plan.file_save.as_ref().unwrap().parent_identity.clone());
        let limit = plan.file_save_byte_limit();
        let remaining = limit - plan.encode_for_stage().unwrap().len();
        plan.path.push_str(&"x".repeat(remaining));
        let mut bytes = plan.encode_for_stage().unwrap();
        assert_eq!(bytes.len(), limit);
        bytes.push(b' ');
        let path = format!("{}.plan.json", plan.operation_id);
        assert_eq!(
            decode_journal_plan(Path::new(&path), &bytes)
                .err()
                .unwrap()
                .code,
            "budget"
        );
        plan.path.push('x');
        assert_eq!(plan.encode_for_stage().unwrap_err().code, "budget");
    }

    #[test]
    fn malformed_original_commit_keeps_its_raw_json_cause_and_frozen_author_input() {
        let plan = original_file_commit_plan();
        let retained_plan = serde_json::to_vec(&plan).unwrap();
        let bytes = b"{ malformed original commit";
        let expected_raw = serde_json::from_slice::<serde_json::Value>(bytes)
            .unwrap_err()
            .to_string();
        let error = validate_original_commit_bytes(&plan, bytes).unwrap_err();
        assert_eq!(error.code, "invalidState");
        assert_eq!(
            error.explanation,
            UiMessage::error_core_journal_original_commit_evidence_invalid()
        );
        assert!(error.diagnostics.is_empty());
        let causes = error.causes.as_slice();
        assert_eq!(causes.len(), 1);
        assert_eq!(causes[0].code, "invalidState");
        assert_eq!(causes[0].explanation, UiMessage::error_core_json_failure());
        assert_eq!(
            causes[0].diagnostics,
            vec![RawDiagnostic {
                origin: DiagnosticOrigin::Json,
                text: expected_raw,
            }]
        );
        let wire = serde_json::to_value(&error).unwrap();
        assert!(wire.get("message").is_none());
        let _ = error.explanation.render(weftext_messages::UiLocale::ZhCn);
        let _ = error.explanation.render(weftext_messages::UiLocale::EnUs);
        assert_eq!(serde_json::to_value(&error).unwrap(), wire);
        assert_eq!(serde_json::to_vec(&plan).unwrap(), retained_plan);
    }

    #[test]
    fn original_commit_scope_mismatch_and_budget_are_product_facts_without_fabricated_raw_text() {
        let plan = original_file_commit_plan();
        let retained_plan = serde_json::to_vec(&plan).unwrap();
        let original = original_commit_json(&plan);
        validate_original_commit_bytes(&plan, &serde_json::to_vec(&original).unwrap()).unwrap();

        let mut changed = original.clone();
        changed["fileSave"]["sessionId"] = fresh().into();
        let mismatch =
            validate_original_commit_bytes(&plan, &serde_json::to_vec(&changed).unwrap())
                .unwrap_err();
        assert_eq!(mismatch.code, "invalidState");
        assert_eq!(
            mismatch.explanation,
            UiMessage::error_core_journal_original_commit_evidence_invalid()
        );
        assert!(mismatch.diagnostics.is_empty());
        assert!(mismatch.causes.as_slice().is_empty());

        let oversized = vec![b' '; 65537];
        let budget = validate_original_commit_bytes(&plan, &oversized).unwrap_err();
        assert_eq!(budget.code, "invalidState");
        assert_eq!(budget.explanation, mismatch.explanation);
        assert!(budget.diagnostics.is_empty());
        assert!(budget.causes.as_slice().is_empty());
        assert_eq!(serde_json::to_vec(&plan).unwrap(), retained_plan);
    }

    #[test]
    fn invalid_resolution_keeps_original_json_diagnostic_separate_from_product_text() {
        let bytes = b"{ malformed original resolution";
        let error = decode_resolution(&fresh(), bytes).unwrap_err();
        assert_eq!(error.code, "resolutionUnavailable");
        assert_eq!(
            error.explanation.key(),
            "error.core.journal.originalResolutionMetadataInvalidPreserveItWithoutRetryingOperation"
        );
        assert!(
            error
                .diagnostics
                .iter()
                .any(|diagnostic| diagnostic.origin == DiagnosticOrigin::Json
                    && !diagnostic.text.is_empty())
        );
        let wire = serde_json::to_value(&error).unwrap();
        assert!(wire.get("message").is_none());
        assert!(wire["explanation"].is_object());
    }
}

#[cfg(all(test, windows))]
mod journal_bucket_tests {
    use super::*;

    #[test]
    fn restart_preserves_a_save_with_an_oversized_preimage_without_admitting_it() {
        let tmp = tempfile::tempdir().unwrap();
        let profile = tmp.path().join("state");
        let note = tmp.path().join("note.typ");
        fs::write(&note, "before").unwrap();
        let mut core = Core::new(&profile).unwrap();
        let doc = core.open(&note, None).unwrap();
        let id = fresh();
        core.save(SaveRequest {
            operation_id: id.clone(),
            session_id: doc.session_id,
            base_id: doc.base_id,
            source: "after".into(),
        })
        .unwrap();
        let path = core.journal_path(&id, "plan");
        let mut plan = core.operations[&id].clone();
        drop(core);
        plan.before = Some(vec![b'A'; MAX_SOURCE_BYTES + 1]);
        let bytes = serde_json::to_vec(&plan).unwrap();
        fs::write(&path, &bytes).unwrap();
        assert_eq!(Core::new(&profile).err().unwrap().code, "budget");
        assert_eq!(fs::read(path).unwrap(), bytes);
        assert_eq!(fs::read_to_string(note).unwrap(), "after");
    }

    #[test]
    fn managed_keep_current_rechecks_original_review_at_the_journal_decision() {
        let tmp = tempfile::tempdir().unwrap();
        let data = tmp.path().join("private");
        let root = tmp.path().join("library");
        let mut core = Core::new(&data).unwrap();
        core.create_library(&root).unwrap();
        let note = core.create_note_fixture(&root, &root, "Note").unwrap();
        let path = PathBuf::from(&note.path);
        let owner = weftext_knowledge::NodeRef {
            workspace_id: note.workspace_id.clone().unwrap(),
            node_id: note.node_id.clone().unwrap(),
        };
        let after = format!("{}\nOriginal interrupted Save\n", note.source);
        let id = fresh();
        hosted::set_test_failpoint("sourceWritten");
        assert_eq!(
            core.save(SaveRequest {
                operation_id: id.clone(),
                session_id: note.session_id,
                base_id: note.base_id,
                source: after.clone(),
            })
            .unwrap_err()
            .code,
            "injectedFailure"
        );
        drop(core);
        let mut core = Core::new(data).unwrap();
        let observed = core.inspect_recovery(&id).unwrap();
        assert_eq!(observed.status, "after");
        fs::write(&path, &note.source).unwrap();
        assert_eq!(
            core.resolve_managed_save_keep_current(&root, &path, &owner, &observed)
                .unwrap_err()
                .code,
            "recoveryChanged"
        );
        fs::write(&path, "third state").unwrap();
        let third = core.inspect_recovery(&id).unwrap();
        assert_eq!(third.status, "thirdState");
        assert!(
            core.resolve_managed_save_keep_current(&root, &path, &owner, &third)
                .is_err()
        );
        assert!(!core.journal_path(&id, "resolution").exists());

        fs::write(&path, &note.source).unwrap();
        let current = core.inspect_recovery(&id).unwrap();
        assert_eq!(current.status, "before");
        core.resolve_managed_save_keep_current(&root, &path, &owner, &current)
            .unwrap();
        assert_eq!(
            core.local_operation_status(&id).unwrap()["status"],
            "resolved"
        );
        assert_eq!(fs::read(&path).unwrap(), note.source.as_bytes());
    }

    #[test]
    fn flushed_resolution_residue_never_spends_pending_settlement_reservation() {
        let temp = tempfile::tempdir().unwrap();
        let note = temp.path().join("note.typ");
        fs::write(&note, "B").unwrap();
        let mut core = Core::new(temp.path().join("private")).unwrap();
        let doc = core.open(&note, None).unwrap();
        let id = fresh();
        hosted::set_test_failpoint("saveStaged");
        assert_eq!(
            core.save(SaveRequest {
                operation_id: id.clone(),
                session_id: doc.session_id,
                base_id: doc.base_id,
                source: "S".into()
            })
            .unwrap_err()
            .code,
            "injectedFailure"
        );
        for _ in 0..31 {
            hosted::set_test_failpoint("privateRecordFlushed");
            assert_eq!(
                core.resolve_recovery(&id, "keepCurrent").unwrap_err().code,
                "injectedFailure"
            );
        }
        let bucket = core.journal_path(&id, "plan").parent().unwrap().to_owned();
        let residues = fs::read_dir(&bucket)
            .unwrap()
            .map(|entry| entry.unwrap().path())
            .filter(|path| {
                path.extension()
                    .is_some_and(|extension| extension == "pending")
            })
            .collect::<Vec<_>>();
        assert_eq!(residues.len(), 31);
        // Retained original cancellation facts place this real bucket at its
        // boundary without replacing the admission logic with a fake count.
        for _ in 0..4935 {
            let other = format!("{}{}", &id[..2], &fresh()[2..]);
            let fence = ResolutionRecord {
                operation_id: other.clone(),
                action: "cancelPrepared".into(),
                historical_message: None,
                attempt: Some(AttemptFence {
                    request_kind: "save".into(),
                    wire_digest: hash(b"retained original intent"),
                }),
            };
            fs::write(
                core.journal_path(&other, "resolution"),
                serde_json::to_vec(&fence).unwrap(),
            )
            .unwrap();
        }
        let other = format!("{}{}", &id[..2], &fresh()[2..]);
        core.settle_local_attempt(&other, "save", &hash(b"new original intent"))
            .unwrap();
        let denied = format!("{}{}", &id[..2], &fresh()[2..]);
        assert_eq!(
            core.settle_local_attempt(&denied, "save", &hash(b"denied intent"))
                .unwrap_err()
                .code,
            "budget"
        );
        assert!(!core.journal_path(&denied, "resolution").exists());
        hosted::set_test_failpoint("privateRecordFlushed");
        assert_eq!(
            core.resolve_recovery(&id, "keepCurrent").unwrap_err().code,
            "injectedFailure"
        );
        let retained = fs::read_dir(&bucket)
            .unwrap()
            .map(|entry| entry.unwrap().path())
            .filter(|path| {
                path.extension()
                    .is_some_and(|extension| extension == "pending")
            })
            .map(|path| {
                let bytes = fs::read(&path).unwrap();
                (path, bytes)
            })
            .collect::<Vec<_>>();
        assert_eq!(retained.len(), 32);
        drop(core);
        let mut core = Core::new(temp.path().join("private")).unwrap();
        core.admit_journal_operation(&core.operations[&id]).unwrap();
        assert_eq!(
            core.resolve_recovery(&id, "keepCurrent").unwrap().status,
            "resolved"
        );
        assert!(residues.iter().all(|path| path.is_file()));
        for (path, bytes) in retained {
            assert_eq!(fs::read(path).unwrap(), bytes);
        }
        assert_eq!(fs::read_to_string(note).unwrap(), "B");
    }

    #[test]
    fn uncertain_success_after_commit_publication_fences_new_effects_until_restart() {
        let temp = tempfile::tempdir().unwrap();
        let profile = temp.path().join("private");
        let note = temp.path().join("note.typ");
        let other = temp.path().join("other.typ");
        fs::write(&note, "B").unwrap();
        fs::write(&other, "other B").unwrap();
        let mut core = Core::new(&profile).unwrap();
        let doc = core.open(&note, None).unwrap();
        let next = core.open(&other, None).unwrap();
        let id = fresh();
        hosted::set_test_failpoint("commitPublished");
        assert!(
            core.save(SaveRequest {
                operation_id: id.clone(),
                session_id: doc.session_id,
                base_id: doc.base_id,
                source: "S".into()
            })
            .is_err()
        );
        assert!(core.journal_path(&id, "commit").is_file());
        let denied = fresh();
        assert!(
            core.save(SaveRequest {
                operation_id: denied.clone(),
                session_id: next.session_id,
                base_id: next.base_id,
                source: "other S".into()
            })
            .is_err()
        );
        assert!(!core.journal_path(&denied, "plan").exists());
        assert_eq!(fs::read_to_string(&other).unwrap(), "other B");
        drop(core);
        let mut core = Core::new(&profile).unwrap();
        let sequence = core.commit_sequence(&id).unwrap();
        assert_eq!(
            core.local_operation_status(&id).unwrap()["status"],
            "committed"
        );
        let doc = core.open(&other, None).unwrap();
        let next_id = fresh();
        core.save(SaveRequest {
            operation_id: next_id.clone(),
            session_id: doc.session_id,
            base_id: doc.base_id,
            source: "other S".into(),
        })
        .unwrap();
        assert_eq!(core.commit_sequence(&next_id).unwrap(), sequence + 1);
    }

    #[test]
    fn actual_committed_saves_survive_more_than_five_thousand_retained_members() {
        let temp = tempfile::tempdir().unwrap();
        let profile = temp.path().join("private");
        let mut core = Core::new(&profile).unwrap();
        let mut documents = (0..40)
            .map(|index| {
                let note = temp.path().join(format!("note-{index}.typ"));
                fs::write(&note, "B").unwrap();
                core.open(&note, None).unwrap()
            })
            .collect::<Vec<_>>();
        let mut ids = Vec::new();
        // A real working set: 40 live documents, 45 successive saves each.
        // This crosses the old retained-entry boundary without synthetic facts.
        for round in 0..45 {
            for (index, doc) in documents.iter_mut().enumerate() {
                let id = fresh();
                let saved = core
                    .save(SaveRequest {
                        operation_id: id.clone(),
                        session_id: doc.session_id.clone(),
                        base_id: doc.base_id.clone(),
                        source: format!("actual save {round}-{index}"),
                    })
                    .unwrap();
                doc.base_id = saved.receipt.base_id;
                ids.push(id);
            }
        }
        assert!(
            core.journal_entries()
                .unwrap()
                .collect::<Result<Vec<_>>>()
                .unwrap()
                .len()
                > 5000
        );
        drop(core);
        let mut recovered = Core::new(&profile).unwrap();
        for id in [ids.first().unwrap(), ids.last().unwrap()] {
            assert_eq!(
                recovered.local_operation_status(id).unwrap()["status"],
                "committed"
            );
        }
        let opened = recovered
            .open(temp.path().join("note-39.typ"), None)
            .unwrap();
        assert_eq!(opened.source, "actual save 44-39");
    }

    #[test]
    fn unknown_sequence_and_large_transaction_fail_before_author_effects() {
        let temp = tempfile::tempdir().unwrap();
        let note = temp.path().join("note.typ");
        fs::write(&note, "B").unwrap();
        let mut core = Core::new(temp.path().join("private")).unwrap();
        let doc = core.open(&note, None).unwrap();
        core.committed_sequence
            .store(u64::MAX, std::sync::atomic::Ordering::Relaxed);
        let id = fresh();
        assert!(
            core.save(SaveRequest {
                operation_id: id.clone(),
                session_id: doc.session_id,
                base_id: doc.base_id,
                source: "S".into()
            })
            .is_err()
        );
        assert_eq!(fs::read_to_string(&note).unwrap(), "B");
        assert!(!core.journal_path(&id, "plan").exists());
        core.committed_sequence
            .store(0, std::sync::atomic::Ordering::Relaxed);
        let mut plan = Plan::file(
            fresh(),
            "fingerprint".into(),
            &note,
            None,
            vec![],
            None,
            "capacityProbe",
        );
        // These possible materializations alone exceed one shard's budget.
        plan.files = (0..5000).map(|n| (format!("file-{n}"), vec![])).collect();
        let id = plan.operation_id.clone();
        assert_eq!(core.stage(plan).unwrap_err().code, "budget");
        assert!(!core.journal_path(&id, "plan").exists());
        assert_eq!(fs::read_to_string(note).unwrap(), "B");
    }

    #[test]
    fn flat_records_block_startup_without_relocating_originals() {
        let temp = tempfile::tempdir().unwrap();
        let profile = temp.path().join("private");
        let note = temp.path().join("note.typ");
        fs::write(&note, "B").unwrap();
        let mut core = Core::new(&profile).unwrap();
        let doc = core.open(&note, None).unwrap();
        let op = fresh();
        core.save(SaveRequest {
            operation_id: op.clone(),
            session_id: doc.session_id,
            base_id: doc.base_id,
            source: "S".into(),
        })
        .unwrap();
        let plan = core.journal_path(&op, "plan");
        let commit = core.journal_path(&op, "commit");
        let before_plan = fs::read(&plan).unwrap();
        let before_commit = fs::read(&commit).unwrap();
        drop(core);
        let legacy_plan = profile.join("journal").join(plan.file_name().unwrap());
        let legacy_commit = profile.join("journal").join(commit.file_name().unwrap());
        fs::rename(&plan, &legacy_plan).unwrap();
        fs::rename(&commit, &legacy_commit).unwrap();
        let error = Core::new(&profile).err().expect("flat records must fail");
        assert_eq!(error.code, "privateEvidence");
        assert!(!plan.exists() && !commit.exists());
        assert_eq!(fs::read(&legacy_plan).unwrap(), before_plan);
        assert_eq!(fs::read(&legacy_commit).unwrap(), before_commit);
    }
}

#[cfg(all(test, windows))]
mod wrong_bucket_tests {
    use super::*;
    #[test]
    fn wrong_bucket_plan_is_rejected_while_original_bytes_remain_untouched() {
        let temp = tempfile::tempdir().unwrap();
        let private = temp.path().join("private");
        let core = Core::new(&private).unwrap();
        let id = fresh();
        let plan = Plan::file(
            id.clone(),
            hash(b"wrong-bucket"),
            &temp.path().join("outside.typ"),
            None,
            b"S".to_vec(),
            None,
            "retainedUnknown",
        );
        let original = serde_json::to_vec(&plan).unwrap();
        let bucket = if journal_bucket(&id) == "00" {
            "01"
        } else {
            "00"
        };
        let wrong_dir = private.join("journal").join(bucket);
        std::fs::create_dir_all(&wrong_dir).unwrap();
        let wrong = wrong_dir.join(format!("{id}.plan.json"));
        std::fs::write(&wrong, &original).unwrap();
        assert!(
            core.journal_entries()
                .unwrap()
                .collect::<Result<Vec<_>>>()
                .is_err()
        );
        drop(core);
        assert!(Core::new(&private).is_err());
        assert_eq!(std::fs::read(&wrong).unwrap(), original);
    }
}
