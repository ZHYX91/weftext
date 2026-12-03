//! One local search page from the actual writer's admitted namespace.
use super::*;
use crate::inventory::{SearchDiscovery, SearchSourceObservation, parse_rules};
use crate::journal::PendingRead;
use std::sync::Arc;

const NOTE_LIMIT: usize = 48;
const PAGE_BYTES: usize = 16 * 1024 * 1024;

/// In-memory page data. No retained write or snapshot bases are created.
pub struct LibrarySearchPage {
    pub workspace_id: String,
    pub notes: Vec<LibrarySearchNote>,
    pub schema: Option<Vec<u8>>,
    pub complete: bool,
    pub next: Option<String>,
}

pub struct LibrarySearchNote {
    pub node_id: String,
    pub title: String,
    pub source: Vec<u8>,
    pub revision: Option<String>,
    pub annotations: Option<Arc<[u8]>>,
}

impl Core {
    /// Discover raw membership, then freeze only one NodeId-ordered page of
    /// body and review inputs. Raw coverage is an observation of individual
    /// leaves, not a claim of instantaneous filesystem-wide isolation.
    pub fn library_search_page(
        &self,
        root: impl AsRef<Path>,
        after: Option<&str>,
    ) -> Result<LibrarySearchPage> {
        crate::query_read_checkpoint()?;
        if self.actor.is_some() {
            return Err(CoreError::new(
                "unadmittedLibrary",
                UiMessage::error_api_knowledge_admitted_library_required(),
            ));
        }
        let root = absolute_path(root.as_ref())?;
        let root_guard =
            ParentGuard::acquire(&self.backend, &root.join(".weftext-search-prospective"))?;
        let workspace_id = self.require_workspace(&root)?.workspace_id;
        let discovery = self.search_discovery(&root)?;
        let facts = QualifiedReadObservation::read_snapshots(self)?;
        let pending = self.pending_read();
        let (candidates, mut complete) =
            search_candidates(&root, &workspace_id, &discovery, &facts, &pending)?;

        let mut rules = SearchLeaf::open(&self.backend, &pending, root.join(".weftext-rules"))?;
        let current_rules = match rules.read(MAX_SOURCE_BYTES)? {
            Some(file) => parse_rules(&file.bytes),
            None if self.query_rules_ever_committed(&root)? => {
                return Err(CoreError::new(
                    "rulesUnavailable",
                    UiMessage::error_core_operations_previously_committed_rules_missing_no_default_or_implicit_reinstallation_available(),
                ));
            }
            None => Default::default(),
        };
        if current_rules != discovery.rules {
            return Err(search_changed(&rules.path));
        }
        let mut schema = SearchLeaf::open(
            &self.backend,
            &pending,
            root.join(ConfigRole::Schema.filename()),
        )?;
        let schema_bytes = schema.read(MAX_OPERATION_BYTES)?.map(|file| file.bytes);

        let mut bodies = Vec::new();
        let mut source_leaves = Vec::new();
        let mut ledgers = BTreeMap::<PathBuf, SearchLedger>::new();
        let mut body_budget = PAGE_BYTES;
        let mut ledger_budget = PAGE_BYTES;
        let mut last = None;
        let mut candidates = candidates
            .into_iter()
            .filter(|(node, _, _)| after.is_none_or(|after| *node > after))
            .peekable();
        for _ in 0..NOTE_LIMIT {
            crate::query_read_checkpoint()?;
            let Some(&(node, entry, observed)) = candidates.peek() else {
                break;
            };
            if observed.stamp.size > body_budget as u64 {
                break;
            }
            candidates.next();
            last = Some(node.to_owned());
            let source = read_search_source(&self.backend, &pending, node, entry, observed);
            let (leaf, file, title) = match source {
                Ok(Some(source)) => source,
                Ok(None) => {
                    complete = false;
                    continue;
                }
                Err(error) if error.code == "queryCancelled" => return Err(error),
                Err(_) => {
                    complete = false;
                    continue;
                }
            };
            body_budget -= file.bytes.len();
            let ledger_path = leaf.path.with_file_name("weftext.annotations.json");
            let annotations = match ledgers.entry(ledger_path.clone()) {
                std::collections::btree_map::Entry::Occupied(entry) => entry.get().bytes.clone(),
                std::collections::btree_map::Entry::Vacant(entry) => {
                    let ledger = (|| -> Result<SearchLedger> {
                        let mut leaf = SearchLeaf::open(&self.backend, &pending, ledger_path)?;
                        if leaf.parent()? != observed.parent
                            || leaf
                                .stamp
                                .as_ref()
                                .is_some_and(|stamp| facts.binding(&stamp.identity).is_some())
                        {
                            return Err(search_changed(&leaf.path));
                        }
                        let bytes: Option<Arc<[u8]>> =
                            leaf.read(ledger_budget)?.map(|file| file.bytes.into());
                        ledger_budget -= bytes.as_ref().map_or(0, |bytes| bytes.len());
                        Ok(SearchLedger {
                            leaf: Some(leaf),
                            bytes,
                        })
                    })();
                    match ledger {
                        Ok(ledger) => entry.insert(ledger).bytes.clone(),
                        Err(error) if error.code == "queryCancelled" => return Err(error),
                        Err(_) => {
                            complete = false;
                            entry.insert(SearchLedger::default());
                            None
                        }
                    }
                }
            };
            source_leaves.push(leaf);
            bodies.push((node.to_owned(), title, file, annotations));
        }
        let revisions = facts.revisions(
            &bodies
                .iter()
                .map(|(_, _, file, _)| file)
                .collect::<Vec<_>>(),
        )?;
        facts.check_snapshot_records()?;
        pending.recheck()?;
        for leaf in source_leaves.iter().chain([&rules, &schema]) {
            leaf.recheck()?;
        }
        for leaf in ledgers.values().filter_map(|ledger| ledger.leaf.as_ref()) {
            leaf.recheck()?;
        }
        if root_guard.directory_identity()?
            != ParentGuard::acquire(&self.backend, &root.join(".weftext-search-prospective"))?
                .directory_identity()?
            || self.require_workspace(&root)?.workspace_id != workspace_id
        {
            return Err(search_changed(&root));
        }
        let next = if candidates.peek().is_some() {
            last
        } else {
            None
        };
        let notes = bodies
            .into_iter()
            .zip(revisions)
            .map(
                |((node_id, title, file, annotations), revision)| LibrarySearchNote {
                    node_id,
                    title,
                    source: file.bytes,
                    revision,
                    annotations,
                },
            )
            .collect();
        Ok(LibrarySearchPage {
            workspace_id,
            notes,
            schema: schema_bytes,
            complete,
            next,
        })
    }
}

type Candidate<'a> = (&'a str, &'a InventoryEntry, &'a SearchSourceObservation);

fn search_candidates<'a>(
    root: &Path,
    workspace: &str,
    discovery: &'a SearchDiscovery,
    facts: &QualifiedReadObservation<'_>,
    pending: &PendingRead<'_>,
) -> Result<(Vec<Candidate<'a>>, bool)> {
    let mut expected = BTreeMap::new();
    let mut ambiguous = BTreeSet::new();
    for birth in facts.births.values().flatten() {
        crate::query_read_checkpoint()?;
        if birth.workspace_id != workspace {
            continue;
        }
        if let Some(previous) = expected.insert(birth.node_id.as_str(), birth)
            && previous.identity != birth.identity
        {
            ambiguous.insert(birth.node_id.as_str());
        }
    }
    let places = facts.core.node_placement_paths_in_cut(
        &facts.plans,
        &expected
            .values()
            .map(|birth| (*birth).clone())
            .collect::<Vec<_>>(),
        None,
        Some(&facts.births),
    )?;
    let entries: BTreeMap<_, _> = discovery
        .inventory
        .entries
        .iter()
        .filter(|entry| entry.identity_status == "searchCandidate")
        .filter_map(|entry| Some((entry.node_id.as_deref()?, entry)))
        .collect();
    let mut complete = discovery.inventory.complete;
    let mut ordered = Vec::new();
    let mut live = 0;
    let trash = root.join(".weftext-trash");
    let mut original_trash_roots = None;
    for ((node, birth), locations) in expected.into_iter().zip(places) {
        crate::query_read_checkpoint()?;
        let location = (locations.len() == 1)
            .then(|| Path::new(locations.first().unwrap()))
            .filter(|_| !ambiguous.contains(node));
        if let Some(location) = location
            && let Some(relative) = crate::history::history_relative_path(location, &trash)
            && let Some(Component::Normal(tree)) = relative.components().next()
        {
            if original_trash_roots.is_none() {
                original_trash_roots = Some(facts.core.original_trash_roots(root)?);
            }
            let tree = trash.join(tree);
            let tree_path = display(&tree);
            if let Some(original) = original_trash_roots.as_ref().and_then(|roots| {
                roots
                    .iter()
                    .find(|original| locator_equal(&display(&original.path), &tree_path))
            }) && retained_search_member(
                &facts.core.backend,
                pending,
                location,
                &birth.identity,
                original,
            )? {
                continue;
            }
        }
        live += 1;
        if live > MAX_OPERATION_FILES {
            return Err(CoreError::new(
                "budget",
                UiMessage::error_core_operations_admitted_set_exceeds5000_nodes(),
            ));
        }
        let Some(location) = location else {
            complete = false;
            continue;
        };
        let candidate = entries.get(node).and_then(|entry| {
            let observed = discovery.sources.get(Path::new(&entry.path))?;
            (birth.identity == observed.stamp.identity).then_some((*entry, observed))
        });
        if let Some((entry, observed)) = candidate
            && (Path::new(&entry.path) == location
                || facts
                    .core
                    .check_history_placement_paths(Path::new(&entry.path), &locations)
                    .is_ok())
        {
            ordered.push((entry.node_id.as_deref().unwrap(), entry, observed));
        } else {
            complete = false;
        }
    }
    Ok((ordered, complete))
}

fn retained_search_member(
    backend: &BackendContext,
    pending: &PendingRead<'_>,
    path: &Path,
    identity: &FileIdentity,
    original: &trash::OriginalTrashRoot,
) -> Result<bool> {
    match (|| {
        pending.check_path(path)?;
        let tree = ParentGuard::acquire(backend, &original.path.join(".weftext-search-retention"))?;
        if tree.directory_identity()? != original.identity {
            return Ok(false);
        }
        let guard = ParentGuard::acquire(backend, path)?;
        let file = guard.open_placement_file()?;
        let actual = stamp(&file)?.identity;
        pending.check_identity(&actual)?;
        Ok::<_, CoreError>(&actual == identity)
    })() {
        Ok(retained) => Ok(retained),
        Err(error) if error.code == "queryCancelled" => Err(error),
        Err(_) => Ok(false),
    }
}

fn read_search_source(
    backend: &BackendContext,
    pending: &PendingRead<'_>,
    node: &str,
    entry: &InventoryEntry,
    observed: &SearchSourceObservation,
) -> Result<Option<(SearchLeaf, CapturedFile, String)>> {
    let mut leaf = SearchLeaf::open(backend, pending, PathBuf::from(&entry.path))?;
    if leaf.stamp.as_ref() != Some(&observed.stamp) || leaf.parent()? != observed.parent {
        return Ok(None);
    }
    let Some(file) = leaf.read(MAX_SOURCE_BYTES)? else {
        return Ok(None);
    };
    let source = std::str::from_utf8(&file.bytes)
        .map_err(|_| CoreError::new("encoding", UiMessage::error_source_not_utf8()))?;
    let (declared_id, author_title) = weftext_engine::inspect_identity_and_title(source);
    Ok((declared_id.as_deref() == Some(node)).then(|| {
        (
            leaf,
            file,
            author_title.unwrap_or_else(|| entry.name.clone()),
        )
    }))
}

struct SearchLeaf {
    path: PathBuf,
    guard: ParentGuard,
    handle: Option<backend::BoundFile>,
    stamp: Option<FileStamp>,
}

#[derive(Default)]
struct SearchLedger {
    leaf: Option<SearchLeaf>,
    bytes: Option<Arc<[u8]>>,
}

impl SearchLeaf {
    fn open(backend: &BackendContext, pending: &PendingRead<'_>, path: PathBuf) -> Result<Self> {
        pending.check_path(&path)?;
        let guard = ParentGuard::acquire(backend, &path)?;
        let (handle, actual) = match guard.open_file(false, false) {
            Ok(file) => {
                let actual = stamp(&file)?;
                pending.check_identity(&actual.identity)?;
                (Some(file), Some(actual))
            }
            Err(error) if error.code == "missing" => (None, None),
            Err(error) => return Err(error),
        };
        Ok(Self {
            path,
            guard,
            handle,
            stamp: actual,
        })
    }

    fn parent(&self) -> Result<FileIdentity> {
        self.guard.directory_identity()
    }

    fn read(&mut self, budget: usize) -> Result<Option<CapturedFile>> {
        crate::query_read_checkpoint()?;
        let (Some(handle), Some(actual)) = (&mut self.handle, &self.stamp) else {
            return Ok(None);
        };
        let exceeds_budget = || {
            CoreError::new(
                "budget",
                UiMessage::error_core_operations_file_exceeds64_mi_b(),
            )
        };
        if actual.size > budget as u64 {
            return Err(exceeds_budget());
        }
        let mut bytes = Vec::new();
        Read::by_ref(handle)
            .take(budget as u64 + 1)
            .read_to_end(&mut bytes)?;
        if bytes.len() > budget {
            return Err(exceeds_budget());
        }
        if stamp(handle)? != *actual || bytes.len() as u64 != actual.size {
            return Err(search_changed(&self.path));
        }
        Ok(Some(CapturedFile {
            path: display(&self.path),
            stamp: actual.clone(),
            bytes,
        }))
    }

    fn recheck(&self) -> Result<()> {
        crate::query_read_checkpoint()?;
        match (&self.handle, &self.stamp) {
            (Some(file), Some(original)) if stamp(file)? == *original => Ok(()),
            (None, None) => match self.guard.open_placement_file() {
                Err(error) if error.code == "missing" => Ok(()),
                Err(error) => Err(error),
                Ok(_) => Err(search_changed(&self.path)),
            },
            _ => Err(search_changed(&self.path)),
        }
    }
}

fn search_changed(path: &Path) -> CoreError {
    CoreError::new(
        "scopeChanged",
        UiMessage::error_core_operations_source_admission_changed_during_capture(
            weftext_messages::params::ErrorCoreOperationsSourceAdmissionChangedDuringCapture {
                path: display(path),
            },
        ),
    )
}

#[cfg(all(test, windows))]
mod tests {
    use super::*;

    fn library() -> (tempfile::TempDir, Core, PathBuf) {
        let temp = tempfile::tempdir().unwrap();
        let root = temp.path().join("library");
        let mut core = Core::new(temp.path().join("state")).unwrap();
        core.create_library(&root).unwrap();
        (temp, core, root)
    }

    #[test]
    fn library_search_pages_admitted_bodies_beyond_the_full_snapshot_budget() {
        let (_temp, mut core, root) = library();
        let mut expected = BTreeMap::new();
        let mut bytes = 0;
        let padding = format!("/**/\n/*{}*/", "x".repeat(MAX_SOURCE_BYTES - 256));
        for index in 0..33 {
            let name = format!("Note{index:02}");
            let opened = core.create_note_fixture(&root, &root, &name).unwrap();
            let source = format!("{}\n{padding}", opened.source);
            assert!(source.len() <= MAX_SOURCE_BYTES);
            bytes += source.len();
            // An exact in-place external edit preserves the admitted object;
            // the initial committed revision must not be reused for these bytes.
            fs::write(&opened.path, source).unwrap();
            expected.insert(opened.node_id.unwrap(), name);
        }
        assert!(bytes > MAX_OPERATION_BYTES);
        assert!(!core.inventory(&root).unwrap().complete);
        let mut cursor = None;
        let mut actual = BTreeMap::new();
        loop {
            let page = core.library_search_page(&root, cursor.as_deref()).unwrap();
            assert!(page.complete);
            assert!(!page.notes.is_empty());
            assert!(
                page.notes
                    .iter()
                    .map(|note| note.source.len())
                    .sum::<usize>()
                    <= PAGE_BYTES
            );
            assert!(
                page.notes
                    .windows(2)
                    .all(|notes| notes[0].node_id < notes[1].node_id)
            );
            if let Some(next) = &page.next {
                assert_eq!(page.notes.last().map(|note| &note.node_id), Some(next));
                assert!(cursor.as_ref().is_none_or(|previous| next > previous));
            }
            for note in page.notes {
                assert!(note.revision.is_none());
                assert!(actual.insert(note.node_id, note.title).is_none());
            }
            cursor = page.next;
            if cursor.is_none() {
                break;
            }
        }
        assert_eq!(actual, expected);
        assert!(core.snapshots.is_empty());
        assert!(core.admitted_cuts.is_empty());
    }

    #[test]
    fn library_search_uses_the_current_author_title_with_filename_fallback() {
        let (_temp, mut core, root) = library();
        let opened = core.create_note_fixture(&root, &root, "File name").unwrap();
        let source = Path::new(&opened.path);
        let node_id = opened.node_id.as_deref().unwrap();
        let declaration = format!("#metadata((id: \"{node_id}\", types: ())) <weftext>\n");

        for (body, expected_title) in [
            (
                "#set document(title: [当前文档标题])\n#title()\n正文\n",
                "当前文档标题",
            ),
            ("#title[Direct title]\nBody\n", "Direct title"),
            ("Body without an author title\n", "File name.typ"),
            ("#title[First]\n#title[Second]\nBody\n", "File name.typ"),
        ] {
            fs::write(source, format!("{declaration}{body}")).unwrap();
            let page = core.library_search_page(&root, None).unwrap();
            assert!(page.complete);
            assert_eq!(page.notes.len(), 1);
            assert_eq!(page.notes[0].node_id, node_id);
            assert_eq!(page.notes[0].title, expected_title);
        }
    }

    #[test]
    fn library_search_retains_only_qualified_live_source_and_review_evidence() {
        let (_temp, mut core, root) = library();
        let first = core.create_note_fixture(&root, &root, "First").unwrap();
        let second = core.create_note_fixture(&root, &root, "Second").unwrap();
        let (first, second) = if first.node_id < second.node_id {
            (first, second)
        } else {
            (second, first)
        };
        let source = Path::new(&first.path);
        let node = first.node_id.as_deref().unwrap();
        let other = second.node_id.as_deref().unwrap();
        let ledger = source.with_file_name("weftext.annotations.json");
        let original = br#"{"version":1,"annotations":[]}"#;
        fs::write(&ledger, original).unwrap();
        let page = core.library_search_page(&root, None).unwrap();
        assert!(page.complete);
        let note = page.notes.iter().find(|note| note.node_id == node).unwrap();
        assert_eq!(note.source, first.source.as_bytes());
        assert!(note.revision.is_some());
        assert_eq!(note.annotations.as_deref(), Some(original.as_slice()));

        // An admitted object keeps its original membership ID. A conflicting
        // declaration makes its own body unavailable, without duplicating B.
        fs::write(source, first.source.replace(node, other)).unwrap();
        let page = core.library_search_page(&root, None).unwrap();
        assert!(!page.complete);
        assert_eq!(page.notes.len(), 1);
        assert_eq!(page.notes[0].node_id, other);
        let page = core.library_search_page(&root, Some(node)).unwrap();
        assert!(page.complete);
        assert_eq!(page.notes.len(), 1);
        assert_eq!(page.notes[0].node_id, other);
        fs::write(source, &first.source).unwrap();

        // The same declaration on an unbound canonical raw file adds a
        // duplicate rather than inheriting its copied ID.
        let duplicate = root.join("Duplicate/Duplicate.typ");
        fs::create_dir(duplicate.parent().unwrap()).unwrap();
        fs::write(&duplicate, &second.source).unwrap();
        let page = core.library_search_page(&root, None).unwrap();
        assert!(!page.complete);
        assert_eq!(page.notes.len(), 1);
        assert_eq!(page.notes[0].node_id, node);

        // A same-path, equal-byte replacement does not inherit the committed
        // physical admission, even after the duplicate is out of view.
        fs::rename(&duplicate, root.join("Detached.typ")).unwrap();
        fs::rename(source, root.join("Original.typ")).unwrap();
        fs::write(source, &first.source).unwrap();
        let page = core.library_search_page(&root, None).unwrap();
        assert!(!page.complete);
        assert!(page.notes.iter().all(|note| note.node_id != node));

        let stop = Arc::new(std::sync::atomic::AtomicBool::new(true));
        let stopped = weftext_data::with_query_stop(stop, || core.library_search_page(&root, None));
        assert_eq!(stopped.err().unwrap().code, "queryCancelled");
        assert!(core.snapshots.is_empty());
        assert!(core.admitted_cuts.is_empty());
    }

    #[test]
    fn library_search_reports_partial_when_unbound_declaration_discovery_exhausts_its_budget() {
        let (_temp, mut core, root) = library();
        let opened = core.create_note_fixture(&root, &root, "Admitted").unwrap();
        let node_id = opened.node_id.unwrap();
        let raw = format!("/*{}*/", "x".repeat(MAX_SOURCE_BYTES - 4));
        for index in 0..9 {
            let name = format!("Raw{index}");
            let directory = root.join(&name);
            fs::create_dir(&directory).unwrap();
            fs::write(directory.join(format!("{name}.typ")), &raw).unwrap();
        }
        let page = core.library_search_page(&root, None).unwrap();
        assert!(!page.complete);
        assert!(page.next.is_none());
        assert_eq!(page.notes.len(), 1);
        assert_eq!(page.notes[0].node_id, node_id);
        assert_eq!(page.notes[0].source, opened.source.as_bytes());
    }

    #[test]
    fn library_search_excludes_only_physically_proven_trash_members() {
        let (_temp, mut core, root) = library();
        let opened = core.create_note_fixture(&root, &root, "Retired").unwrap();
        let operation_id = fresh();
        let plan = core
            .prepare_operation(OperationRequest {
                operation_id: operation_id.clone(),
                root: display(&root),
                intent: OperationIntent::TrashNode {
                    source: display(&root.join("Retired")),
                },
            })
            .unwrap();
        core.execute_operation(&operation_id, &plan.plan_id)
            .unwrap();
        let tree = root.join(".weftext-trash").join(operation_id);
        let page = core.library_search_page(&root, None).unwrap();
        assert!(page.complete);
        assert!(page.notes.is_empty());

        let parked = root.join(".weftext-trash").join("Detached");
        fs::rename(&tree, &parked).unwrap();
        fs::create_dir(&tree).unwrap();
        let leaf = Path::new(&opened.path).file_name().unwrap();
        fs::rename(parked.join(leaf), tree.join(leaf)).unwrap();
        let page = core.library_search_page(&root, None).unwrap();
        assert!(!page.complete);
        assert!(page.notes.is_empty());
    }
}
