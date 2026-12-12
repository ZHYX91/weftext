//! Durable immutable staging owned by Core. A transport can copy these exact
//! records in any order; it cannot turn admission into author-tree installation.
use super::*;
use crate::{Core, backend::ParentGuard, journal::private_create};
use std::{
    io::Read,
    path::{Path, PathBuf},
};
use weftext_messages::UiMessage;

const MAX_RECORDS: usize = 20_000;

#[derive(Clone, Copy)]
struct RecordKind {
    folder: &'static str,
    suffix: &'static str,
    byte_limit: usize,
}

const BLOB: RecordKind = RecordKind {
    folder: "blobs",
    suffix: ".blob",
    byte_limit: MAX_BLOB_BYTES,
};
const MANIFEST: RecordKind = RecordKind {
    folder: "manifests",
    suffix: ".json",
    byte_limit: MAX_MANIFEST_BYTES,
};

impl RecordKind {
    fn path(self, store: &Path, id: &str) -> PathBuf {
        store.join(self.folder).join(format!("{id}{}", self.suffix))
    }

    fn id(self, name: &std::ffi::OsStr) -> Result<Option<&str>> {
        let name = name
            .to_str()
            .ok_or_else(|| invalid(UiMessage::error_core_sync_store_record_name_not_utf8()))?;
        if name.ends_with(".pending") {
            return Ok(None);
        }
        let id = name
            .strip_suffix(self.suffix)
            .ok_or_else(|| invalid(UiMessage::error_core_sync_store_record_unexpected()))?;
        digest(id)?;
        Ok(Some(id))
    }
}

/// Explicit pairing binds both the workspace and its exact creation history.
/// This is selected by the local owner, never inferred from received metadata.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct SyncIdentity {
    pub workspace_id: String,
    pub genesis: String,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct SyncBundle {
    #[serde(deserialize_with = "super::unique_entries")]
    pub manifests: BTreeMap<String, Manifest>,
    #[serde(deserialize_with = "super::unique_entries")]
    pub blobs: BTreeMap<String, Vec<u8>>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SyncStatus {
    pub identity: SyncIdentity,
    pub heads: BTreeSet<String>,
    pub commits: Vec<CommitStatus>,
    pub objects: Vec<ObjectStatus>,
}
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CommitStatus {
    pub id: String,
    pub admission: Admission,
    pub unsettled_dependencies: Vec<ObjectKey>,
}
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ObjectStatus {
    pub object: ObjectKey,
    pub view: ObjectView,
}

/// Exact retained portable content. This is received history, not an installed
/// file, a current author identity, or authority to execute the returned bytes.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ReceivedSyncFile {
    pub object: ObjectKey,
    pub object_revision: String,
    pub file_revision: String,
    pub relative_path: String,
    pub bytes: Vec<u8>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ReceivedSyncVersion {
    pub commit: String,
    pub parents: BTreeSet<String>,
    pub before: BTreeSet<String>,
    pub revision: String,
    pub state: ObjectState,
    pub admission: Admission,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ReceivedSyncVersions {
    pub versions: Vec<ReceivedSyncVersion>,
    pub next_commit: Option<String>,
    /// Completeness of this object's received records; pagination is separate.
    pub coverage: String,
}

impl Core {
    /// Full owner transport includes staged records too. Admission and local
    /// installation remain separate; a relay is not another current-file owner.
    pub fn export_sync_history(&self, identity: &SyncIdentity) -> Result<SyncBundle> {
        let graph = self.read_sync_history(identity)?;
        Ok(SyncBundle {
            manifests: graph.manifests,
            blobs: graph.blobs,
        })
    }

    /// Inspect one immutable portable record without filesystem paths from a
    /// client. A completed record can be reused after a transfer restart.
    pub fn sync_record(
        &self,
        identity: &SyncIdentity,
        manifest: bool,
        id: &str,
    ) -> Result<Option<Vec<u8>>> {
        self.check_sync_owner(identity)?;
        digest(id)?;
        let (path, _guards, _) = self.sync_store(identity, false)?;
        let kind = if manifest { MANIFEST } else { BLOB };
        match read_record(&self.backend, &kind.path(&path, id), kind.byte_limit) {
            Ok(bytes) => {
                if hash(&bytes) != id {
                    return Err(invalid(
                        UiMessage::error_core_sync_store_stored_record_digest_mismatch(),
                    ));
                }
                if manifest {
                    let value = decode_manifest(
                        &bytes,
                        UiMessage::error_core_sync_store_stored_manifest_not_canonical(),
                    )?;
                    check_manifest_workspace(identity, &value)?;
                }
                Ok(Some(bytes))
            }
            Err(error) if error.code == "missing" => Ok(None),
            Err(error) => Err(error),
        }
    }

    /// Retain one exact wire record. Acknowledgement covers this record's
    /// durable staging; complete history readers qualify the causal graph.
    pub fn receive_sync_record(
        &mut self,
        identity: &SyncIdentity,
        manifest: bool,
        id: &str,
        bytes: &[u8],
    ) -> Result<()> {
        self.check_sync_owner(identity)?;
        digest(id)?;
        let kind = if manifest { MANIFEST } else { BLOB };
        if bytes.len() > kind.byte_limit {
            return Err(invalid(if manifest {
                UiMessage::error_core_sync_store_manifest_record_budget()
            } else {
                UiMessage::error_core_sync_store_blob_record_budget()
            }));
        }
        if hash(bytes) != id {
            return Err(invalid(
                UiMessage::error_core_sync_store_record_digest_mismatch(),
            ));
        }
        let incoming = if manifest {
            let value = decode_manifest(
                bytes,
                UiMessage::error_core_sync_store_manifest_not_canonical(),
            )?;
            check_manifest_workspace(identity, &value)?;
            Some(value)
        } else {
            None
        };
        let (path, _guards, bound) = self.sync_store(identity, true)?;
        let target = kind.path(&path, id);
        let binding = path.join("identity.json");
        match read_record(&self.backend, &target, kind.byte_limit) {
            Ok(existing) if existing == bytes => {
                return verify_exact_record(
                    &self.backend,
                    &binding,
                    &serde_json::to_vec(identity)?,
                );
            }
            Ok(_) => return Err(immutable_conflict()),
            Err(error) if error.code == "missing" => {}
            Err(error) => return Err(error),
        }

        // Model the post-write count and byte budget without rereading old
        // payloads. A directory size is accounting evidence only.
        let mut stored_manifests = Vec::new();
        let blobs = record_inventory(&self.backend, &path, BLOB, None)?;
        let manifests = record_inventory(
            &self.backend,
            &path,
            MANIFEST,
            manifest.then_some(&mut stored_manifests),
        )?;
        let existing_bytes = blobs.bytes + manifests.bytes;
        if blobs.records + usize::from(!manifest) > MAX_BLOBS
            || (!manifest && blobs.entries == MAX_RECORDS)
        {
            return Err(invalid(
                UiMessage::error_core_sync_replica_content_budget_exceeded(),
            ));
        }
        if manifests.records + usize::from(manifest) > MAX_COMMITS
            || (manifest && manifests.entries == MAX_RECORDS)
        {
            return Err(invalid(
                UiMessage::error_core_sync_replica_history_budget_exceeded(),
            ));
        }
        if existing_bytes + bytes.len() as u64 > MAX_STORE_BYTES as u64 {
            return Err(invalid(if manifest {
                UiMessage::error_core_sync_replica_metadata_content_budget_exceeded()
            } else {
                UiMessage::error_core_sync_replica_content_budget_exceeded()
            }));
        }
        if let Some(incoming) = incoming {
            let mut operations = BTreeSet::from([(incoming.replica_id, incoming.operation_id)]);
            for stored_id in stored_manifests {
                let stored = read_record(
                    &self.backend,
                    &MANIFEST.path(&path, &stored_id),
                    MANIFEST.byte_limit,
                )?;
                if hash(&stored) != stored_id {
                    return Err(invalid(
                        UiMessage::error_core_sync_store_stored_record_digest_mismatch(),
                    ));
                }
                let stored = decode_manifest(
                    &stored,
                    UiMessage::error_core_sync_store_stored_manifest_not_canonical(),
                )?;
                check_manifest_workspace(identity, &stored)?;
                if !operations.insert((stored.replica_id, stored.operation_id)) {
                    return Err(invalid(
                        UiMessage::error_core_sync_replica_operation_already_has_another_exact_manifest(),
                    ));
                }
            }
        }
        retain_identity(&self.backend, &binding, identity, bound)?;
        immutable(&self.backend, &target, bytes)
    }

    /// A read does not drain the outbox or install a received version.
    pub fn sync_status(&self, identity: &SyncIdentity) -> Result<SyncStatus> {
        status(&self.read_sync_history(identity)?, identity)
    }

    /// Receive into private staging only. Every byte is validated before any
    /// payload is written; a crash can leave a complete subset, never a partial
    /// visible record. Retry the same records to finish that subset.
    pub fn receive_sync(&self, identity: &SyncIdentity, bundle: SyncBundle) -> Result<SyncStatus> {
        self.check_sync_owner(identity)?;
        if bundle.manifests.len() > MAX_COMMITS || bundle.blobs.len() > MAX_RECORDS {
            return Err(invalid(
                UiMessage::error_core_sync_store_transfer_record_budget(),
            ));
        }
        let (path, _guards, bound) = self.sync_store(identity, true)?;
        let mut graph = load_graph(&self.backend, &path, identity)?;
        for (id, blob) in &bundle.blobs {
            graph.offer_blob(id, blob.clone())?;
        }
        for (id, manifest) in &bundle.manifests {
            graph.offer_manifest(id, manifest.clone())?;
        }
        let status = status(&graph, identity)?;
        // The identity is durable before payloads. No default policy or copied
        // author-tree UUID can silently re-pair an existing local store.
        retain_identity(&self.backend, &path.join("identity.json"), identity, bound)?;
        for (id, blob) in bundle.blobs {
            immutable(
                &self.backend,
                &path.join("blobs").join(format!("{id}.blob")),
                &blob,
            )?;
        }
        for (id, manifest) in bundle.manifests {
            immutable(
                &self.backend,
                &path.join("manifests").join(format!("{id}.json")),
                &serde_json::to_vec(&manifest)?,
            )?;
        }
        Ok(status)
    }

    pub fn read_sync_history(&self, identity: &SyncIdentity) -> Result<ReplicaGraph> {
        self.check_sync_owner(identity)?;
        let (path, _guards, _) = self.sync_store(identity, false)?;
        load_graph(&self.backend, &path, identity)
    }

    /// Read a specified admitted object revision, including retained ancestors
    /// outside the current heads/common bases. Never substitutes newer content.
    pub fn read_received_sync_file(
        &self,
        identity: &SyncIdentity,
        object: &ObjectKey,
        object_revision: &str,
        relative_path: &str,
    ) -> Result<ReceivedSyncFile> {
        key(object)?;
        uuid(object_revision)?;
        relative(relative_path)?;
        let graph = self.read_sync_history(identity)?;
        let mut selected = None;
        for (id, manifest) in &graph.manifests {
            for change in &manifest.changes {
                if &change.object != object || change.revision != object_revision {
                    continue;
                }
                if graph.status(id)? != Admission::Accepted {
                    return Err(CoreError::new(
                        "syncIncomplete",
                        UiMessage::error_core_sync_specified_received_object_revision_not_admitted(
                        ),
                    ));
                }
                if selected.replace(&change.after).is_some() {
                    return Err(invalid(
                        UiMessage::error_core_sync_store_received_revision_ambiguous(),
                    ));
                }
            }
        }
        let state = selected.ok_or_else(|| {
            CoreError::new(
                "syncHistoryMissing",
                UiMessage::error_core_sync_specified_object_revision_unavailable(),
            )
        })?;
        let digest = state.files.get(relative_path).ok_or_else(|| {
            CoreError::new(
                "syncHistoryMissing",
                UiMessage::error_core_sync_specified_revision_has_no_such_file(),
            )
        })?;
        let bytes = graph.blob(digest).ok_or_else(|| {
            CoreError::new(
                "syncIncomplete",
                UiMessage::error_core_sync_specified_exact_history_blob_unavailable(),
            )
        })?;
        Ok(ReceivedSyncFile {
            object: object.clone(),
            object_revision: object_revision.into(),
            file_revision: state.file_revisions[relative_path].clone(),
            relative_path: relative_path.into(),
            bytes: bytes.to_vec(),
        })
    }

    /// Commit IDs provide a lexical cursor, not chronological or causal order.
    /// Concurrent receive can change the cut; refresh instead of treating pages
    /// as a durable snapshot. No blobs are copied to enumerate these records.
    pub fn received_sync_versions(
        &self,
        identity: &SyncIdentity,
        object: &ObjectKey,
        after_commit: Option<&str>,
        limit: usize,
    ) -> Result<ReceivedSyncVersions> {
        key(object)?;
        if !(1..=100).contains(&limit) {
            return Err(CoreError::new(
                "budget",
                UiMessage::error_core_sync_history_page_size_must_between1_and100(),
            ));
        }
        if let Some(cursor) = after_commit {
            digest(cursor)?;
        }
        let graph = self.read_sync_history(identity)?;
        let records: Vec<_> = graph
            .manifests
            .iter()
            .filter_map(|(id, manifest)| {
                manifest
                    .changes
                    .iter()
                    .find(|c| &c.object == object)
                    .map(|c| (id, manifest, c))
            })
            .collect();
        if after_commit
            .is_some_and(|cursor| !records.iter().any(|(id, _, _)| id.as_str() == cursor))
        {
            return Err(CoreError::new(
                "syncHistoryMissing",
                UiMessage::error_core_sync_cursor_does_not_belong_to_specified_object_s_received_records(),
            ));
        }
        let complete = records
            .iter()
            .all(|(id, _, _)| graph.admitted.contains(*id));
        let mut page = ReceivedSyncVersions {
            versions: Vec::new(),
            next_commit: None,
            coverage: if complete { "complete" } else { "partial" }.into(),
        };
        let mut records = records
            .into_iter()
            .filter(|(id, _, _)| after_commit.is_none_or(|cursor| id.as_str() > cursor))
            .peekable();
        while let Some((id, manifest, change)) = records.next() {
            let version = ReceivedSyncVersion {
                commit: id.clone(),
                parents: manifest.parents.clone(),
                before: change.before.clone(),
                revision: change.revision.clone(),
                state: change.after.clone(),
                admission: graph.status(id)?,
            };
            page.versions.push(version);
            page.next_commit = if records.peek().is_some() {
                Some(id.clone())
            } else {
                None
            };
            if serde_json::to_vec(&page)?.len() > MAX_MANIFEST_BYTES {
                page.versions.pop();
                if page.versions.is_empty() {
                    return Err(CoreError::new(
                        "budget",
                        UiMessage::error_core_sync_received_history_record_exceeds_page_budget(),
                    ));
                }
                page.next_commit = page.versions.last().map(|v| v.commit.clone());
                break;
            }
            if page.versions.len() == limit {
                break;
            }
        }
        Ok(page)
    }

    pub fn export_sync_objects(
        &self,
        identity: &SyncIdentity,
        objects: &BTreeSet<ObjectKey>,
    ) -> Result<SyncBundle> {
        self.read_sync_history(identity)?.export_objects(objects)
    }

    fn check_sync_owner(&self, identity: &SyncIdentity) -> Result<()> {
        // A field-only or hosted actor must not acquire the full portable
        // history. A future hosted owner transport needs a separate capability.
        if self.actor.is_some() {
            return Err(CoreError::new(
                "syncOwnerRequired",
                UiMessage::error_core_sync_managed_sync_local_owner_operation(),
            ));
        }
        uuid(&identity.workspace_id)?;
        digest(&identity.genesis)
    }

    fn sync_store(
        &self,
        identity: &SyncIdentity,
        create: bool,
    ) -> Result<(PathBuf, Vec<ParentGuard>, bool)> {
        let base = self.data_dir.join("sync");
        let path = base.join(&identity.workspace_id);
        let mut guards = Vec::new();
        for directory in [&base, &path, &path.join("blobs"), &path.join("manifests")] {
            if create && !self.backend.entry_exists(directory)? {
                // Qualify each immediate ancestor before creating the next;
                // create_dir_all could follow an untrusted intermediate link.
                let parent = ParentGuard::acquire(&self.backend, directory)?;
                let handle = parent.create_directory()?;
                drop(handle);
            }
            guards.push(ParentGuard::acquire(
                &self.backend,
                &directory.join(".sync-store"),
            )?);
        }
        let binding = path.join("identity.json");
        let bound = match read_record(&self.backend, &binding, 1024) {
            Ok(bytes) => {
                let stored: SyncIdentity = serde_json::from_slice(&bytes)?;
                if &stored != identity {
                    return Err(invalid(
                        UiMessage::error_core_sync_store_replica_family_mismatch(),
                    ));
                }
                true
            }
            Err(e) if e.code == "missing" && create => {
                // A failed first attempt can leave empty directories. A
                // payload or its pending record requires an original binding.
                for kind in [BLOB, MANIFEST] {
                    let directory = path.join(kind.folder);
                    let guard =
                        ParentGuard::acquire(&self.backend, &directory.join(".enumeration"))?;
                    let (_, empty) = guard.directory_entries(0)?;
                    if !empty {
                        return Err(invalid(
                            UiMessage::error_core_sync_store_replica_family_mismatch(),
                        ));
                    }
                }
                false
            }
            Err(e) => return Err(e),
        };
        Ok((path, guards, bound))
    }
}

fn retain_identity(
    backend: &crate::BackendContext,
    binding: &Path,
    identity: &SyncIdentity,
    bound: bool,
) -> Result<()> {
    let bytes = serde_json::to_vec(identity)?;
    if bound {
        verify_exact_record(backend, binding, &bytes)
    } else {
        immutable(backend, binding, &bytes)
    }
}

fn decode_manifest(bytes: &[u8], noncanonical: UiMessage) -> Result<Manifest> {
    let value: Manifest = serde_json::from_slice(bytes)?;
    if value.canonical_bytes()?.as_slice() != bytes {
        return Err(invalid(noncanonical));
    }
    Ok(value)
}

fn check_manifest_workspace(identity: &SyncIdentity, value: &Manifest) -> Result<()> {
    if value.workspace_id != identity.workspace_id {
        return Err(invalid(
            UiMessage::error_core_sync_wrong_workspace_or_manifest_digest(),
        ));
    }
    Ok(())
}

struct RecordInventory {
    records: usize,
    entries: usize,
    bytes: u64,
}

fn record_inventory(
    backend: &crate::BackendContext,
    path: &Path,
    kind: RecordKind,
    mut ids: Option<&mut Vec<String>>,
) -> Result<RecordInventory> {
    let guard = ParentGuard::acquire(backend, &path.join(kind.folder).join(".enumeration"))?;
    let (entries, complete) = guard.sized_directory_entries(MAX_RECORDS)?;
    if !complete {
        return Err(invalid(
            UiMessage::error_core_sync_store_record_inventory_incomplete(),
        ));
    }
    let mut inventory = RecordInventory {
        records: 0,
        entries: entries.len(),
        bytes: 0,
    };
    for (name, attributes, size) in entries {
        let Some(id) = kind.id(&name)? else {
            continue;
        };
        if !attributes.is_file() {
            return Err(invalid(UiMessage::error_core_sync_store_record_unexpected()));
        }
        if size > kind.byte_limit as u64 {
            return Err(invalid(
                UiMessage::error_core_sync_store_record_byte_budget(),
            ));
        }
        if let Some(ids) = &mut ids {
            ids.push(id.into());
        }
        inventory.records += 1;
        inventory.bytes += size;
    }
    Ok(inventory)
}

pub(super) fn load_graph(
    backend: &crate::BackendContext,
    path: &Path,
    identity: &SyncIdentity,
) -> Result<ReplicaGraph> {
    let mut graph = ReplicaGraph::new(&identity.workspace_id, &identity.genesis)?;
    for (kind, manifest) in [(BLOB, false), (MANIFEST, true)] {
        let directory = path.join(kind.folder);
        let guard = ParentGuard::acquire(backend, &directory.join(".enumeration"))?;
        let (entries, complete) = guard.directory_entries(MAX_RECORDS)?;
        if !complete {
            return Err(invalid(
                UiMessage::error_core_sync_store_record_inventory_incomplete(),
            ));
        }
        for (name, _) in entries {
            let Some(id) = kind.id(&name)? else {
                continue;
            };
            let bytes = read_record(backend, &directory.join(&name), kind.byte_limit)?;
            if manifest {
                let value = decode_manifest(
                    &bytes,
                    UiMessage::error_core_sync_store_stored_manifest_not_canonical(),
                )?;
                graph.offer_canonical_manifest(id, value, &bytes)?;
            } else {
                graph.offer_blob(id, bytes)?;
            }
        }
    }
    Ok(graph)
}

fn status(graph: &ReplicaGraph, identity: &SyncIdentity) -> Result<SyncStatus> {
    let objects = graph.objects()?;
    Ok(SyncStatus {
        identity: identity.clone(),
        heads: graph.heads(),
        commits: graph
            .manifests
            .keys()
            .map(|id| {
                Ok(CommitStatus {
                    id: id.clone(),
                    admission: graph.status(id)?,
                    unsettled_dependencies: if graph.admitted.contains(id) {
                        graph.unsettled_dependencies_at(id, &objects)?
                    } else {
                        Vec::new()
                    },
                })
            })
            .collect::<Result<_>>()?,
        objects: objects
            .into_iter()
            .map(|(object, view)| ObjectStatus { object, view })
            .collect(),
    })
}

pub(super) fn read_record(
    backend: &crate::BackendContext,
    path: &Path,
    limit: usize,
) -> Result<Vec<u8>> {
    let guard = ParentGuard::acquire(backend, path)?;
    let file = guard.open_file(false, false)?;
    let mut bytes = Vec::new();
    file.take(limit as u64 + 1).read_to_end(&mut bytes)?;
    if bytes.len() > limit {
        return Err(invalid(
            UiMessage::error_core_sync_store_record_byte_budget(),
        ));
    }
    Ok(bytes)
}

pub(super) fn immutable(backend: &crate::BackendContext, path: &Path, bytes: &[u8]) -> Result<()> {
    match verify_exact_record(backend, path, bytes) {
        Err(e) if e.code == "missing" => private_create(backend, path, bytes),
        result => result,
    }
}

fn verify_exact_record(backend: &crate::BackendContext, path: &Path, bytes: &[u8]) -> Result<()> {
    if read_record(backend, path, bytes.len())? == bytes {
        Ok(())
    } else {
        Err(immutable_conflict())
    }
}

fn immutable_conflict() -> CoreError {
    invalid(UiMessage::error_core_store_existing_immutable_record_differs())
}

#[cfg(all(test, windows))]
mod tests {
    use super::*;
    use crate::fresh;
    use std::fs;

    fn fixture() -> (SyncIdentity, SyncBundle) {
        let workspace = fresh();
        let bytes = b"#metadata((id: \"example\"))\nBody".to_vec();
        let blob = hash(&bytes);
        let manifest = Manifest {
            version: 1,
            workspace_id: workspace.clone(),
            replica_id: fresh(),
            operation_id: fresh(),
            parents: BTreeSet::new(),
            dependencies: Vec::new(),
            changes: vec![Change {
                object: ObjectKey::Node(fresh()),
                before: BTreeSet::new(),
                revision: fresh(),
                after: ObjectState {
                    file_revisions: BTreeMap::from([("Note.typ".into(), fresh())]),
                    parent: None,
                    name: "Note".into(),
                    retired: false,
                    files: BTreeMap::from([("Note.typ".into(), blob.clone())]),
                },
            }],
        };
        let genesis = manifest.id().unwrap();
        (
            SyncIdentity {
                workspace_id: workspace,
                genesis: genesis.clone(),
            },
            SyncBundle {
                manifests: BTreeMap::from([(genesis, manifest)]),
                blobs: BTreeMap::from([(blob, bytes)]),
            },
        )
    }

    #[test]
    fn missing_content_stays_staged_across_restart_then_exact_retry_finishes() {
        let temp = tempfile::tempdir().unwrap();
        let (identity, bundle) = fixture();
        let data = temp.path().join("private");
        let author = temp.path().join("author.typ");
        fs::write(&author, "never touched").unwrap();
        {
            let core = Core::new(&data).unwrap();
            let result = core
                .receive_sync(
                    &identity,
                    SyncBundle {
                        manifests: bundle.manifests.clone(),
                        blobs: BTreeMap::new(),
                    },
                )
                .unwrap();
            assert!(result.heads.is_empty());
            assert!(matches!(
                result.commits[0].admission,
                Admission::Staged { .. }
            ));
        }
        {
            let core = Core::new(&data).unwrap();
            assert!(
                core.read_sync_history(&identity)
                    .unwrap()
                    .heads()
                    .is_empty()
            );
            let result = core.receive_sync(&identity, bundle.clone()).unwrap();
            assert_eq!(result.heads, BTreeSet::from([identity.genesis.clone()]));
            assert_eq!(
                core.receive_sync(&identity, bundle).unwrap().heads,
                result.heads
            );
        }
        let core = Core::new(&data).unwrap();
        assert_eq!(
            core.read_sync_history(&identity).unwrap().heads(),
            BTreeSet::from([identity.genesis])
        );
        assert_eq!(fs::read_to_string(author).unwrap(), "never touched");
    }

    #[test]
    fn local_identity_cannot_be_repaired_by_arriving_bundle_or_hosted_actor() {
        let temp = tempfile::tempdir().unwrap();
        let mut core = Core::new(temp.path()).unwrap();
        let (identity, bundle) = fixture();
        core.receive_sync(&identity, bundle.clone()).unwrap();
        let mut wrong = identity.clone();
        wrong.genesis = hash(b"another genesis");
        assert!(core.receive_sync(&wrong, SyncBundle::default()).is_err());
        assert_eq!(
            core.with_actor("reader", |c| c.receive_sync(&identity, bundle))
                .unwrap_err()
                .code,
            "syncOwnerRequired"
        );
        assert_eq!(
            core.with_actor("reader", |c| c.read_sync_history(&identity).map(|_| ()))
                .unwrap_err()
                .code,
            "syncOwnerRequired"
        );
    }

    #[test]
    fn missing_original_binding_refuses_record_and_bulk_receive_over_retained_history() {
        let temp = tempfile::tempdir().unwrap();
        let mut core = Core::new(temp.path()).unwrap();
        let (identity, bundle) = fixture();
        core.receive_sync(&identity, bundle.clone()).unwrap();
        let store = temp.path().join("sync").join(&identity.workspace_id);
        let binding = store.join("identity.json");
        let retained_binding = temp.path().join("original-identity.json");
        fs::rename(&binding, &retained_binding).unwrap();
        let wrong = SyncIdentity {
            workspace_id: identity.workspace_id.clone(),
            genesis: hash(b"unpaired genesis"),
        };
        let bytes = b"new staged payload";
        let id = hash(bytes);
        for requested in [&wrong, &identity] {
            let bulk = core
                .receive_sync(requested, SyncBundle::default())
                .unwrap_err();
            let record = core
                .receive_sync_record(requested, false, &id, bytes)
                .unwrap_err();
            let expected = UiMessage::error_core_sync_store_replica_family_mismatch();
            assert_eq!(bulk.explanation, expected);
            assert_eq!(record.explanation, expected);
        }
        assert!(!binding.exists());
        assert!(!BLOB.path(&store, &id).exists());
        for (old_id, old_bytes) in &bundle.blobs {
            assert_eq!(&fs::read(BLOB.path(&store, old_id)).unwrap(), old_bytes);
        }
        fs::rename(retained_binding, binding).unwrap();
        assert_eq!(
            core.sync_status(&identity).unwrap().heads,
            BTreeSet::from([identity.genesis])
        );
    }

    #[test]
    fn empty_store_shell_can_bind_and_admit_the_original_empty_genesis() {
        let temp = tempfile::tempdir().unwrap();
        let root = temp.path().join("library");
        let mut producer = Core::new(temp.path().join("producer")).unwrap();
        producer.create_library(&root).unwrap();
        let identity = producer.enable_sync(&root, &fresh()).unwrap().identity;
        let history = producer.export_sync_history(&identity).unwrap();
        let genesis = &history.manifests[&identity.genesis];
        assert!(genesis.parents.is_empty() && genesis.changes.is_empty());

        let data = temp.path().join("receiver");
        let mut receiver = Core::new(&data).unwrap();
        let store = data.join("sync").join(&identity.workspace_id);
        fs::create_dir_all(store.join(BLOB.folder)).unwrap();
        fs::create_dir_all(store.join(MANIFEST.folder)).unwrap();
        let shell = receiver
            .receive_sync(&identity, SyncBundle::default())
            .unwrap();
        assert!(shell.heads.is_empty());
        assert_eq!(
            fs::read(store.join("identity.json")).unwrap(),
            serde_json::to_vec(&identity).unwrap()
        );
        receiver
            .receive_sync_record(
                &identity,
                true,
                &identity.genesis,
                &genesis.canonical_bytes().unwrap(),
            )
            .unwrap();
        assert_eq!(
            receiver.sync_status(&identity).unwrap().heads,
            BTreeSet::from([identity.genesis])
        );
    }

    #[test]
    fn corrupt_private_content_is_not_silently_replaced_or_admitted() {
        let temp = tempfile::tempdir().unwrap();
        let core = Core::new(temp.path()).unwrap();
        let (identity, bundle) = fixture();
        core.receive_sync(&identity, bundle.clone()).unwrap();
        let blob = bundle.blobs.keys().next().unwrap();
        let path = temp
            .path()
            .join("sync")
            .join(&identity.workspace_id)
            .join("blobs")
            .join(format!("{blob}.blob"));
        fs::write(&path, b"damaged externally").unwrap();
        assert!(core.read_sync_history(&identity).is_err());
        assert!(core.receive_sync(&identity, bundle).is_err());
        assert_eq!(fs::read(path).unwrap(), b"damaged externally");
    }

    #[test]
    fn invalid_bundle_has_no_payload_side_effects() {
        let temp = tempfile::tempdir().unwrap();
        let core = Core::new(temp.path()).unwrap();
        let (identity, mut bundle) = fixture();
        let blob = bundle.blobs.values_mut().next().unwrap();
        blob.push(0);
        assert!(core.receive_sync(&identity, bundle).is_err());
        let path = temp.path().join("sync").join(identity.workspace_id);
        assert_eq!(fs::read_dir(path.join("blobs")).unwrap().count(), 0);
        assert_eq!(fs::read_dir(path.join("manifests")).unwrap().count(), 0);
    }

    #[test]
    fn wire_records_remain_out_of_order_and_reusable_after_restart() {
        let temp = tempfile::tempdir().unwrap();
        let (identity, bundle) = fixture();
        let (id, blob) = bundle.blobs.iter().next().unwrap();
        let manifest = bundle.manifests[&identity.genesis]
            .canonical_bytes()
            .unwrap();
        {
            let mut core = Core::new(temp.path()).unwrap();
            core.receive_sync_record(&identity, true, &identity.genesis, &manifest)
                .unwrap();
            let staged = core.sync_status(&identity).unwrap();
            assert!(staged.heads.is_empty());
            assert!(matches!(
                staged.commits[0].admission,
                Admission::Staged { .. }
            ));
        }
        let mut core = Core::new(temp.path()).unwrap();
        assert_eq!(
            core.sync_record(&identity, true, &identity.genesis)
                .unwrap(),
            Some(manifest.clone())
        );
        core.receive_sync_record(&identity, true, &identity.genesis, &manifest)
            .unwrap();
        core.receive_sync_record(&identity, false, id, blob)
            .unwrap();
        core.receive_sync_record(&identity, false, id, blob)
            .unwrap();
        assert_eq!(
            core.sync_record(&identity, false, id).unwrap().as_ref(),
            Some(blob)
        );
        assert_eq!(
            core.sync_status(&identity).unwrap().heads,
            BTreeSet::from([identity.genesis])
        );
    }

    #[test]
    fn wire_receive_rejects_noncanonical_foreign_and_equivocating_manifests() {
        let temp = tempfile::tempdir().unwrap();
        let (identity, bundle) = fixture();
        let mut core = Core::new(temp.path()).unwrap();
        let manifest = &bundle.manifests[&identity.genesis];
        let noncanonical = serde_json::to_vec_pretty(manifest).unwrap();
        let noncanonical_id = hash(&noncanonical);
        let error = core
            .receive_sync_record(&identity, true, &noncanonical_id, &noncanonical)
            .unwrap_err();
        assert_eq!(
            error.explanation,
            UiMessage::error_core_sync_store_manifest_not_canonical()
        );
        let mut foreign = manifest.clone();
        foreign.workspace_id = fresh();
        let foreign_bytes = foreign.canonical_bytes().unwrap();
        let foreign_id = hash(&foreign_bytes);
        let error = core
            .receive_sync_record(&identity, true, &foreign_id, &foreign_bytes)
            .unwrap_err();
        assert_eq!(
            error.explanation,
            UiMessage::error_core_sync_wrong_workspace_or_manifest_digest()
        );
        let bytes = manifest.canonical_bytes().unwrap();
        core.receive_sync_record(&identity, true, &identity.genesis, &bytes)
            .unwrap();
        let mut competing = manifest.clone();
        competing.changes[0].revision = fresh();
        let competing_bytes = competing.canonical_bytes().unwrap();
        let competing_id = hash(&competing_bytes);
        let error = core
            .receive_sync_record(&identity, true, &competing_id, &competing_bytes)
            .unwrap_err();
        assert_eq!(
            error.explanation,
            UiMessage::error_core_sync_replica_operation_already_has_another_exact_manifest()
        );
        for id in [&noncanonical_id, &foreign_id, &competing_id] {
            assert!(core.sync_record(&identity, true, id).unwrap().is_none());
        }
        assert_eq!(
            core.sync_record(&identity, true, &identity.genesis)
                .unwrap(),
            Some(bytes)
        );
    }

    #[test]
    fn wire_ack_is_scoped_to_one_record_and_damaged_history_is_refused() {
        let temp = tempfile::tempdir().unwrap();
        let (identity, bundle) = fixture();
        let mut core = Core::new(temp.path()).unwrap();
        let (old_id, old_bytes) = bundle.blobs.iter().next().unwrap();
        core.receive_sync(&identity, bundle.clone()).unwrap();
        let store = temp.path().join("sync").join(&identity.workspace_id);
        let old_path = BLOB.path(&store, old_id);
        let damaged = vec![b'!'; old_bytes.len()];
        fs::write(&old_path, &damaged).unwrap();
        let other_bytes = b"another staged record";
        let other_id = hash(other_bytes);
        core.receive_sync_record(&identity, false, &other_id, other_bytes)
            .unwrap();
        assert_eq!(
            core.sync_record(&identity, false, &other_id)
                .unwrap()
                .as_deref(),
            Some(other_bytes.as_slice())
        );
        assert!(core.sync_record(&identity, false, old_id).is_err());
        assert!(
            core.receive_sync_record(&identity, false, old_id, old_bytes)
                .is_err()
        );
        assert!(core.sync_status(&identity).is_err());
        assert!(core.export_sync_history(&identity).is_err());
        assert!(core.receive_sync(&identity, SyncBundle::default()).is_err());
        assert_eq!(fs::read(old_path).unwrap(), damaged);
    }

    #[test]
    fn wire_retry_publishes_exact_record_after_interrupted_staging() {
        let temp = tempfile::tempdir().unwrap();
        let (identity, bundle) = fixture();
        let mut core = Core::new(temp.path()).unwrap();
        core.receive_sync(&identity, SyncBundle::default()).unwrap();
        let (id, blob) = bundle.blobs.iter().next().unwrap();
        crate::hosted::set_test_failpoint("privateRecordFlushed");
        assert_eq!(
            core.receive_sync_record(&identity, false, id, blob)
                .unwrap_err()
                .code,
            "injectedFailure",
        );
        assert!(core.sync_record(&identity, false, id).unwrap().is_none());
        drop(core);
        let mut core = Core::new(temp.path()).unwrap();
        core.receive_sync_record(&identity, false, id, blob)
            .unwrap();
        assert_eq!(
            core.sync_record(&identity, false, id).unwrap().as_ref(),
            Some(blob)
        );
        let store = temp.path().join("sync").join(&identity.workspace_id);
        let inventory = record_inventory(&core.backend, &store, BLOB, None).unwrap();
        assert_eq!(inventory.bytes, blob.len() as u64);
        assert_eq!(inventory.records, 1);
        assert_eq!(inventory.entries, 2);
    }
}
