//! Read-only discovery of original ordinary Save operations for one managed note.
use super::*;
use file_save_scope::QualifiedInputScope;
use std::cmp::{Ordering, Reverse};
use weftext_knowledge::NodeRef;

const MAX_CANDIDATES: usize = 32;

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum ManagedSaveDisposition {
    RecoveryPending,
    Committed,
    Resolved,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ManagedSaveCandidate {
    pub operation_id: String,
    pub disposition: ManagedSaveDisposition,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ManagedSaveCandidates {
    pub candidates: Vec<ManagedSaveCandidate>,
    pub has_more: bool,
}

impl Core {
    /// Discover at most 32 original plain Save facts, pending first and then
    /// committed in reverse decision order. An exact-ID query can read any
    /// candidate outside that window. This never opens a Session, exposes
    /// source or makes an absent attempt terminal.
    pub fn managed_note_save_candidates(
        &self,
        root: &Path,
        path: &Path,
        owner: &NodeRef,
        operation_id: Option<&str>,
    ) -> Result<ManagedSaveCandidates> {
        self.backend.check_path(&self.data_dir)?;
        self.sync_local_owner()?;
        valid_operation_id(&owner.workspace_id)?;
        valid_operation_id(&owner.node_id)?;
        if let Some(id) = operation_id {
            valid_operation_id(id)?;
        }
        let root = absolute_path(root)?;
        let path = absolute_path(path)?;
        check_typ(&path)?;
        if !path.starts_with(&root)
            || !is_canonical(&path)
            || path.components().any(|component| {
                component
                    .as_os_str()
                    .to_string_lossy()
                    .eq_ignore_ascii_case(".weftext-trash")
            })
        {
            return Err(CoreError::new(
                "unsupportedRole",
                UiMessage::error_core_operations_select_exact_live_canonical_node_source(),
            ));
        }
        if self.require_workspace(&root)?.workspace_id != owner.workspace_id {
            return Err(wrong_owner());
        }
        self.check_discovery_boundary(&root, path.parent().ok_or_else(wrong_owner)?)?;
        let scope = self.capture_file_save_scope(&path)?;
        if !matches!(&scope, QualifiedInputScope::Library { binding } if binding.workspace_id == owner.workspace_id)
        {
            return Err(wrong_owner());
        }
        let guard = ParentGuard::acquire(&self.backend, &path)?;
        let parent = guard.directory_identity()?;
        // A pending plan for this location can forbid opening the leaf even
        // when the leaf would no longer qualify as a recovery candidate.
        for plan in self.operations.values().filter(|plan| {
            plan.kind == "save"
                && plan
                    .file_save
                    .as_ref()
                    .is_some_and(|data| data.scope == scope && data.parent_identity != parent)
        }) {
            if backend::namespace_path_compare(Path::new(&plan.path), &path)? == Ordering::Equal
                && !self.committed(&plan.operation_id)?
                && !self.resolved(&plan.operation_id)?
            {
                return Err(file_save_scope::parent_changed());
            }
        }
        let file = guard.open_file(false, false)?;
        let observed = stamp(&file)?;
        let facts = operations::QualifiedReadObservation::read(self)?;
        let birth = facts.binding(&observed.identity).ok_or_else(wrong_owner)?;
        if birth.workspace_id != owner.workspace_id || birth.node_id != owner.node_id {
            return Err(wrong_owner());
        }
        self.check_history_placement_paths(&path, &facts.placements(birth)?)?;

        use ManagedSaveDisposition::*;
        let mut pending = None;
        let mut selected = BTreeMap::new();
        let mut has_more = false;
        for plan in self.operations.values().filter(|plan| {
            plan.kind == "save"
                && plan.history_restore.is_none()
                && plan.identity.as_ref() == Some(&observed.identity)
        }) {
            if backend::namespace_path_compare(Path::new(&plan.path), &path)? != Ordering::Equal
                || !plan
                    .file_save
                    .as_ref()
                    .is_some_and(|data| data.scope == scope)
            {
                continue;
            }
            let (disposition, sequence) = if let Some(sequence) =
                self.commit_sequence_if_present(&plan.operation_id)?
            {
                (Committed, sequence)
            } else if self.resolved(&plan.operation_id)? {
                (Resolved, 0)
            } else {
                if pending.replace(plan).is_some() {
                    return Err(CoreError::new(
                        "recoveryPending",
                        UiMessage::error_core_journal_file_object_has_unresolved_operation_path_aliases_do_not_bypass_recovery(),
                    ));
                }
                (RecoveryPending, 0)
            };
            if operation_id.is_none_or(|id| id == plan.operation_id) {
                selected.insert(
                    (disposition, Reverse(sequence), plan.operation_id.as_str()),
                    plan,
                );
                if selected.len() > MAX_CANDIDATES {
                    selected.pop_last();
                    has_more = true;
                }
            }
        }

        // When an interrupted Save owns this same file object, its original
        // images establish the Node role even if the current bytes are partial.
        // Other unresolved operations still fence this path and physical object.
        if let Some(plan) = pending {
            self.verify_managed_save_candidate(plan, owner)?;
        }
        let except = pending.map(|plan| plan.operation_id.as_str());
        self.check_pending_except(&path, except)?;
        self.check_pending_identity_except(&observed.identity, except)?;

        let mut candidates = Vec::with_capacity(selected.len());
        for ((disposition, _, id), plan) in selected {
            if Some(id) != except {
                self.verify_managed_save_candidate(plan, owner)?;
            }
            candidates.push(ManagedSaveCandidate {
                operation_id: id.into(),
                disposition,
            });
        }
        // Recheck the entry with metadata access while the original data handle is held.
        let named = guard.open_placement_file()?;
        if stamp(&file)? != observed || stamp(&named)?.identity != observed.identity {
            return Err(wrong_owner());
        }
        Ok(ManagedSaveCandidates {
            candidates,
            has_more,
        })
    }

    fn verify_managed_save_candidate(&self, plan: &journal::Plan, owner: &NodeRef) -> Result<()> {
        self.validate_file_save_plan(plan)?;
        let original = self.read_original_file_save_plan(plan)?;
        if serde_json::to_vec(&original)? != serde_json::to_vec(plan)?
            || plan
                .file_save
                .as_ref()
                .and_then(|data| data.author_input_digest.as_ref())
                .is_some_and(|digest| *digest != hash(&plan.after))
            || !declares_owner(plan.before.as_deref().ok_or_else(wrong_owner)?, owner)?
            || !declares_owner(&plan.after, owner)?
        {
            return Err(wrong_owner());
        }
        Ok(())
    }
}

fn declares_owner(bytes: &[u8], owner: &NodeRef) -> Result<bool> {
    Ok(weftext_engine::inspect_metadata(&decode(bytes)?)
        .id
        .as_ref()
        == Some(&owner.node_id))
}

fn wrong_owner() -> CoreError {
    CoreError::new(
        "identityPending",
        UiMessage::error_core_operations_current_declaration_workspace_and_object_admission_differ(
        ),
    )
}

#[cfg(all(test, windows))]
mod tests {
    use super::*;

    fn note_ref(note: &OpenedDocument) -> NodeRef {
        NodeRef {
            workspace_id: note.workspace_id.clone().unwrap(),
            node_id: note.node_id.clone().unwrap(),
        }
    }

    fn save(
        core: &mut Core,
        note: &OpenedDocument,
        operation_id: &str,
        suffix: &str,
        revision: u64,
    ) -> Result<SaveOutcome> {
        let source = format!("{}\n{suffix}\n", note.source);
        core.persist_test_input(&note.session_id, &source, revision)?;
        core.save_ordered(
            SaveRequest {
                session_id: note.session_id.clone(),
                base_id: note.base_id.clone(),
                source,
                operation_id: operation_id.into(),
            },
            revision,
        )
    }

    #[test]
    fn synchronized_save_recovers_three_large_images_after_restart() {
        let temp = tempfile::tempdir().unwrap();
        let data = temp.path().join("private");
        let root = temp.path().join("library");
        let mut core = Core::new(&data).unwrap();
        core.create_library(&root).unwrap();
        let note = core.create_note_fixture(&root, &root, "Note").unwrap();
        core.enable_sync(&root, &fresh()).unwrap();

        // Every UTF-8 byte in the body requires three decimal digits in JSON.
        // Leave room for the last edit and the managed note declaration.
        let large = "文".repeat((MAX_SOURCE_BYTES - note.source.len() - 32) / 3);
        save(&mut core, &note, &fresh(), &large, 1).unwrap();
        let current = core.reopen_local_session(&note.session_id).unwrap();
        let id = fresh();
        let outcome = save(&mut core, &current, &id, "末", 2).unwrap();
        assert!(outcome.recovery_issue.is_none());
        let plan = &core.operations[&id];
        let outbox = plan.sync_publication.as_ref().unwrap();
        assert_eq!(outbox.blobs.get(&hash(&plan.after)), Some(&plan.after));
        let original = core.journal_path(&id, "plan");
        assert!(fs::metadata(&original).unwrap().len() > (8 * MAX_SOURCE_BYTES + 65536) as u64);
        drop(core);

        let mut reopened = Core::new(&data).unwrap();
        let path = Path::new(&note.path);
        let owner = note_ref(&note);
        let page = reopened
            .managed_note_save_candidates(&root, path, &owner, Some(&id))
            .unwrap();
        assert_eq!(
            page.candidates,
            [ManagedSaveCandidate {
                operation_id: id.clone(),
                disposition: ManagedSaveDisposition::Committed,
            }]
        );
        let restored = reopened.open(path, Some(root.clone())).unwrap();
        assert_eq!(restored.source, format!("{}\n末\n", current.source));

        // A qualified sync record still has a finite body budget.
        let mut padded = fs::read(&original).unwrap();
        padded.resize(12 * MAX_SOURCE_BYTES + 65537, b' ');
        fs::write(&original, &padded).unwrap();
        assert_eq!(
            reopened
                .managed_note_save_candidates(&root, path, &owner, Some(&id))
                .unwrap_err()
                .code,
            "budget"
        );
        drop(reopened);
        assert_eq!(Core::new(&data).err().unwrap().code, "budget");
        assert_eq!(fs::read(original).unwrap(), padded);
    }

    #[test]
    fn managed_save_recovery_uses_only_original_note_facts_across_reopen() {
        use ManagedSaveDisposition::*;
        let temp = tempfile::tempdir().unwrap();
        let data = temp.path().join("private");
        let root = temp.path().join("library");
        let mut core = Core::new(&data).unwrap();
        core.create_library(&root).unwrap();
        let note = core.create_note_fixture(&root, &root, "Note").unwrap();
        let other = core.create_note_fixture(&root, &root, "Other").unwrap();
        let committed = fresh();
        let pending = fresh();
        let unrelated = fresh();
        let unknown = fresh();
        save(&mut core, &other, &unrelated, "Other note commit", 1).unwrap();
        save(&mut core, &note, &committed, "Confirmed original", 1).unwrap();
        let current = core.reopen_local_session(&note.session_id).unwrap();
        hosted::set_test_failpoint("sourceWritten");
        assert_eq!(
            save(&mut core, &current, &pending, "Interrupted original", 2)
                .unwrap_err()
                .code,
            "injectedFailure"
        );
        let path = Path::new(&note.path);
        let file_bytes = fs::read(path).unwrap();
        assert!(
            decode(&file_bytes)
                .unwrap()
                .contains("Interrupted original")
        );
        let original_plan_path = core.journal_path(&pending, "plan");
        let original_plan_bytes = fs::read(&original_plan_path).unwrap();
        let absent_plan_path = core.journal_path(&unknown, "plan");
        let absent_resolution_path = core.journal_path(&unknown, "resolution");
        drop(core);

        let mut reopened = Core::new(data).unwrap();
        let owner = note_ref(&note);
        assert!(reopened.sessions.is_empty());
        assert_eq!(
            reopened.open(path, Some(root.clone())).unwrap_err().code,
            "recoveryPending"
        );
        let candidate = |id: &str, disposition| ManagedSaveCandidate {
            operation_id: id.into(),
            disposition,
        };
        let page = reopened
            .managed_note_save_candidates(&root, path, &owner, None)
            .unwrap();
        assert_eq!(
            page.candidates,
            [
                candidate(&pending, RecoveryPending),
                candidate(&committed, Committed)
            ]
        );
        assert!(!page.has_more);
        assert_eq!(
            reopened
                .managed_note_save_candidates(&root, path, &owner, Some(&committed))
                .unwrap()
                .candidates,
            [candidate(&committed, Committed)]
        );
        assert!(
            reopened
                .managed_note_save_candidates(&root, path, &note_ref(&other), None)
                .is_err()
        );
        for id in [&unknown, &unrelated] {
            let exact = reopened
                .managed_note_save_candidates(&root, path, &owner, Some(id))
                .unwrap();
            assert!(exact.candidates.is_empty());
            assert!(!exact.has_more);
        }
        assert_eq!(
            reopened.local_operation_status(&unknown).unwrap()["status"],
            "unknown"
        );
        assert!(!absent_plan_path.exists());
        assert!(!absent_resolution_path.exists());
        assert!(reopened.sessions.is_empty());
        assert_eq!(fs::read(&original_plan_path).unwrap(), original_plan_bytes);
        assert_eq!(fs::read(path).unwrap(), file_bytes);

        reopened.resolve_recovery(&pending, "keepCurrent").unwrap();
        let resolved = reopened
            .managed_note_save_candidates(&root, path, &owner, Some(&pending))
            .unwrap();
        assert_eq!(resolved.candidates, [candidate(&pending, Resolved)]);
        assert_eq!(fs::read(path).unwrap(), file_bytes);
    }

    #[test]
    fn original_pending_save_routes_partial_bytes_but_refuses_same_path_replacement() {
        let temp = tempfile::tempdir().unwrap();
        let data = temp.path().join("private");
        let root = temp.path().join("library");
        let mut core = Core::new(&data).unwrap();
        core.create_library(&root).unwrap();
        let note = core.create_note_fixture(&root, &root, "Note").unwrap();
        let pending = fresh();
        hosted::set_test_failpoint("saveStaged");
        assert_eq!(
            save(&mut core, &note, &pending, "Original staged input", 1)
                .unwrap_err()
                .code,
            "injectedFailure"
        );
        drop(core);
        let path = Path::new(&note.path);
        let owner = note_ref(&note);
        fs::write(path, b"Partial original without its metadata header").unwrap();
        let mut core = Core::new(&data).unwrap();
        let page = core
            .managed_note_save_candidates(&root, path, &owner, Some(&pending))
            .unwrap();
        assert_eq!(
            page.candidates,
            [ManagedSaveCandidate {
                operation_id: pending.clone(),
                disposition: ManagedSaveDisposition::RecoveryPending
            }]
        );
        assert_eq!(
            fs::read(path).unwrap(),
            b"Partial original without its metadata header"
        );
        core.resolve_recovery(&pending, "keepCurrent").unwrap();
        let page = core
            .managed_note_save_candidates(&root, path, &owner, Some(&pending))
            .unwrap();
        assert_eq!(
            page.candidates[0].disposition,
            ManagedSaveDisposition::Resolved
        );
        assert_eq!(
            fs::read(path).unwrap(),
            b"Partial original without its metadata header"
        );
        drop(core);

        let retained = temp.path().join("original.typ");
        fs::rename(path, &retained).unwrap();
        fs::write(path, note.source.as_bytes()).unwrap();
        let core = Core::new(data).unwrap();
        assert!(
            core.managed_note_save_candidates(&root, path, &owner, Some(&pending))
                .is_err()
        );
        assert_eq!(fs::read(path).unwrap(), note.source.as_bytes());
        assert_eq!(
            fs::read(retained).unwrap(),
            b"Partial original without its metadata header"
        );
    }

    #[test]
    fn original_leaf_in_replaced_parent_cannot_be_reviewed_or_settled() {
        let temp = tempfile::tempdir().unwrap();
        let data = temp.path().join("private");
        let root = temp.path().join("library");
        let mut core = Core::new(&data).unwrap();
        core.create_library(&root).unwrap();
        let note = core.create_note_fixture(&root, &root, "Note").unwrap();
        let committed = fresh();
        let outcome = save(&mut core, &note, &committed, "Committed input", 1).unwrap();
        let current = core.reopen_local_session(&note.session_id).unwrap();
        let pending = fresh();
        hosted::set_test_failpoint("saveStaged");
        assert_eq!(
            save(&mut core, &current, &pending, "Pending input", 2)
                .unwrap_err()
                .code,
            "injectedFailure"
        );
        let reviewed = core.inspect_recovery(&pending).unwrap();
        assert_eq!(reviewed.status, "before");
        let plan = &core.operations[&pending];
        let original_parent = plan.file_save.as_ref().unwrap().parent_identity.clone();
        let original_leaf = plan.identity.clone().unwrap();
        let plan_path = core.journal_path(&pending, "plan");
        let original_plan = fs::read(&plan_path).unwrap();
        let resolution = core.journal_path(&pending, "resolution");
        let path = Path::new(&note.path);
        let original_bytes = fs::read(path).unwrap();
        drop(core);

        let parent = path.parent().unwrap();
        let displaced = root.join("OriginalParent");
        fs::rename(parent, &displaced).unwrap();
        fs::create_dir(parent).unwrap();
        fs::rename(displaced.join(path.file_name().unwrap()), path).unwrap();
        let mut core = Core::new(&data).unwrap();
        {
            let guard = ParentGuard::acquire(&core.backend, path).unwrap();
            assert_ne!(guard.directory_identity().unwrap(), original_parent);
            let file = guard.open_file(false, false).unwrap();
            assert_eq!(stamp(&file).unwrap().identity, original_leaf);
        }
        let status = core.inspect_recovery(&pending).unwrap();
        assert_eq!(status.status, "thirdState");
        assert!(status.current_source.is_none() && status.allowed_actions.is_empty());
        assert_eq!(
            core.resolve_recovery(&pending, "keepCurrent")
                .unwrap_err()
                .code,
            "scopeChanged"
        );
        let owner = note_ref(&note);
        assert_eq!(
            core.managed_note_save_candidates(&root, path, &owner, Some(&pending))
                .unwrap_err()
                .code,
            "scopeChanged"
        );
        assert_eq!(
            core.resolve_managed_save_keep_current(&root, path, &owner, &reviewed)
                .unwrap_err()
                .code,
            "scopeChanged"
        );
        assert_eq!(fs::read(path).unwrap(), original_bytes);
        assert_eq!(fs::read(plan_path).unwrap(), original_plan);
        assert!(!resolution.exists());
        assert_eq!(
            core.local_operation_status(&committed).unwrap()["status"],
            "committed"
        );
        drop(core);

        fs::rename(parent, root.join("ChangedParent")).unwrap();
        let core = Core::new(data).unwrap();
        let fact = core.local_operation_status(&committed).unwrap();
        assert_eq!(fact["status"], "committed");
        assert_eq!(fact["baseId"], outcome.receipt.base_id);
        assert_eq!(
            core.inspect_recovery(&committed).unwrap().status,
            "committed"
        );
    }
}
