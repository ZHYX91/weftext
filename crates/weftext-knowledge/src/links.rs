use crate::*;
use serde::{Deserialize, Serialize};
use std::{
    borrow::Cow,
    collections::{BTreeSet, HashMap, HashSet},
    path::{Path, PathBuf},
    sync::OnceLock,
};
use typst_syntax::{
    LinkedNode, Source,
    ast::{self, AstNode},
};
use url::Url;

pub(crate) fn normalized_uri_scheme(raw: &str) -> std::borrow::Cow<'_, str> {
    let Some((scheme, _)) = raw.split_once(':') else {
        return std::borrow::Cow::Borrowed(raw);
    };
    if scheme
        .as_bytes()
        .first()
        .is_none_or(|b| !b.is_ascii_alphabetic())
        || !scheme
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b"+-.".contains(&b))
    {
        return std::borrow::Cow::Borrowed(raw);
    }
    if !scheme.bytes().any(|b| b.is_ascii_uppercase()) {
        return std::borrow::Cow::Borrowed(raw);
    }
    std::borrow::Cow::Owned(format!(
        "{}{}",
        scheme.to_ascii_lowercase(),
        &raw[scheme.len()..]
    ))
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum LinkForm {
    Id,
    Relative,
    Workspace,
    File,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NativeLink {
    pub from: usize,
    pub to: usize,
    pub utf16_from: usize,
    pub utf16_to: usize,
    pub target: String,
    pub kind: String,
    pub destination_slot: Option<ExactRange>,
    pub body_explicit: bool,
}

/// Enumerates real native syntax independently of rendered occurrences. Calls
/// with an unproven standard binding are retained elsewhere as source syntax,
/// and deliberately never enter the actual link index.
pub fn native_links(source: &str) -> Vec<NativeLink> {
    native_links_bounded(source, usize::MAX, usize::MAX).links
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NativeLinkScan {
    pub links: Vec<NativeLink>,
    pub complete: bool,
    pub estimated_bytes: usize,
}

/// Bounds discovery before collecting an unbounded AST occurrence list. A
/// stopped scan reports partial coverage, without inventing the omitted count.
pub fn native_links_bounded(
    source: &str,
    link_budget: usize,
    output_budget: usize,
) -> NativeLinkScan {
    let parsed = Source::detached(source);
    if !parsed.root().errors_and_warnings().0.is_empty() {
        return NativeLinkScan {
            links: vec![],
            complete: false,
            estimated_bytes: 0,
        };
    }
    let standard = weftext_engine::standard_binding_available(source, "link");
    fn walk(
        node: &LinkedNode<'_>,
        source: &str,
        standard: bool,
        scan: &mut NativeLinkScan,
        link_budget: usize,
        output_budget: usize,
    ) -> bool {
        let range = node.range();
        let target = if let Some(link) = node.get().cast::<ast::Link>() {
            Some((link.get().to_string(), "url", None, false))
        } else if let Some(reference) = node.get().cast::<ast::Ref>() {
            Some((format!("#{}", reference.target()), "nativeRef", None, false))
        } else if standard {
            node.get().cast::<ast::FuncCall>().and_then(|call| {
                if call.callee().to_untyped().cast::<ast::Ident>()?.get() != "link" {
                    return None;
                }
                let args: Vec<_> = call.args().items().collect();
                // Official LinkElem consumes positional destination/body only.
                // Named or spread arguments do not certify a real link call.
                if args.iter().any(|arg| !matches!(arg, ast::Arg::Pos(_))) {
                    return None;
                }
                let positional: Vec<_> = args
                    .iter()
                    .filter_map(|arg| {
                        if let ast::Arg::Pos(expr) = arg {
                            Some(*expr)
                        } else {
                            None
                        }
                    })
                    .collect();
                if positional.len() > 2 {
                    return None;
                }
                let expr = *positional.first()?;
                let (text, kind) = if let Some(value) = expr.to_untyped().cast::<ast::Str>() {
                    (value.get().to_string(), "native")
                } else {
                    let label = expr.to_untyped().cast::<ast::Label>()?;
                    (format!("#{}", label.get()), "nativeLabel")
                };
                let child = node.find(expr.to_untyped().span())?;
                let slot = ExactRange::new(source, child.range().start, child.range().end).ok()?;
                if kind == "nativeLabel" && positional.len() < 2 {
                    return None;
                }
                Some((text, kind, Some(slot), positional.len() == 2))
            })
        } else {
            None
        };
        if let Some((target, kind, destination_slot, body_explicit)) = target {
            let cost = target
                .len()
                .saturating_add(destination_slot.as_ref().map_or(0, |slot| slot.raw.len()))
                .saturating_add(512);
            if scan.links.len() >= link_budget
                || scan.estimated_bytes.saturating_add(cost) > output_budget
            {
                return false;
            }
            scan.estimated_bytes = scan.estimated_bytes.saturating_add(cost);
            scan.links.push(NativeLink {
                from: range.start,
                to: range.end,
                utf16_from: source[..range.start].encode_utf16().count(),
                utf16_to: source[..range.end].encode_utf16().count(),
                target,
                kind: kind.into(),
                destination_slot,
                body_explicit,
            });
        }
        for child in node.children() {
            if !walk(&child, source, standard, scan, link_budget, output_budget) {
                return false;
            }
        }
        true
    }
    let mut scan = NativeLinkScan {
        links: vec![],
        complete: true,
        estimated_bytes: 0,
    };
    scan.complete = walk(
        &LinkedNode::new(parsed.root()),
        source,
        standard,
        &mut scan,
        link_budget,
        output_budget,
    );
    scan
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct LinkResolution {
    pub status: String,
    pub target: Option<NodeRef>,
    pub resource: Option<String>,
    pub fragment: Option<String>,
    pub form: Option<LinkForm>,
}
impl LinkResolution {
    fn status(status: &str) -> Self {
        Self {
            status: status.into(),
            target: None,
            resource: None,
            fragment: None,
            form: None,
        }
    }
}

fn decode_component(value: &str) -> Result<String> {
    let mut bytes = vec![];
    let input = value.as_bytes();
    let mut pos = 0;
    while pos < input.len() {
        if input[pos] == b'%' {
            let hex = input.get(pos + 1..pos + 3).ok_or_else(|| {
                KnowledgeError::new(
                    "invalidUri",
                    weftext_messages::ErrorDescription::new(
                        weftext_messages::UiMessage::error_knowledge_links_percent_escape_malformed(
                        ),
                    ),
                )
            })?;
            let pair = std::str::from_utf8(hex).map_err(|_| {
                KnowledgeError::new(
                    "invalidUri",
                    weftext_messages::ErrorDescription::new(
                        weftext_messages::UiMessage::error_knowledge_links_escape_malformed(),
                    ),
                )
            })?;
            let b = u8::from_str_radix(pair, 16).map_err(|_| {
                KnowledgeError::new(
                    "invalidUri",
                    weftext_messages::ErrorDescription::new(
                        weftext_messages::UiMessage::error_knowledge_links_percent_escape_malformed(
                        ),
                    ),
                )
            })?;
            if b == b'/' || b == b'\\' {
                return Err(KnowledgeError::new(
                    "invalidUri",
                    weftext_messages::ErrorDescription::new(
                        weftext_messages::UiMessage::error_knowledge_links_encoded_separator_forbidden(),
                    ),
                ));
            }
            bytes.push(b);
            pos += 3;
        } else {
            bytes.push(input[pos]);
            pos += 1;
        }
    }
    let result = String::from_utf8(bytes).map_err(|_| {
        KnowledgeError::new(
            "invalidUri",
            weftext_messages::ErrorDescription::new(
                weftext_messages::UiMessage::error_knowledge_links_component_encoding_invalid(),
            ),
        )
    })?;
    if result.chars().any(char::is_control) || result.contains('\\') {
        return Err(KnowledgeError::new(
            "invalidUri",
            weftext_messages::ErrorDescription::new(
                weftext_messages::UiMessage::error_knowledge_links_controls_or_backslashes_forbidden(),
            ),
        ));
    }
    Ok(result)
}
fn encode_component(value: &str) -> String {
    let mut out = String::new();
    for b in value.bytes() {
        if b.is_ascii_alphanumeric() || b"-._~".contains(&b) {
            out.push(b as char);
        } else {
            out.push_str(&format!("%{b:02X}"));
        }
    }
    out
}
fn path_components(value: &str) -> Result<Vec<String>> {
    value.split('/').map(decode_component).collect()
}
fn canonical_library_path(value: &str) -> Result<Vec<String>> {
    let parts = path_components(value)?;
    if parts.iter().any(|p| p.is_empty() || p == "." || p == "..") {
        return Err(KnowledgeError::new(
            "invalidUri",
            weftext_messages::ErrorDescription::new(
                weftext_messages::UiMessage::error_knowledge_links_inventory_path_noncanonical(),
            ),
        ));
    }
    Ok(parts)
}
fn fragment_split(raw: &str) -> Result<(&str, Option<String>)> {
    if let Some((address, fragment)) = raw.split_once('#') {
        if fragment.contains('#') {
            return Err(KnowledgeError::new(
                "invalidUri",
                weftext_messages::ErrorDescription::new(
                    weftext_messages::UiMessage::error_knowledge_links_fragment_separator_unencoded(
                    ),
                ),
            ));
        }
        Ok((address, Some(decode_component(fragment)?)))
    } else {
        Ok((raw, None))
    }
}
fn node_resolution(
    nodes: &[&NodeSnapshot],
    fragment: Option<String>,
    form: LinkForm,
    coverage: Coverage,
) -> LinkResolution {
    let mut result = LinkResolution::status("resolved");
    result.form = Some(form);
    result.fragment = fragment;
    let [node] = nodes else {
        result.status = if nodes.is_empty() {
            if coverage == Coverage::Complete {
                "missing"
            } else {
                "unavailable"
            }
        } else {
            "ambiguous"
        }
        .into();
        return result;
    };
    result.target = Some(node.owner.clone());
    if let Some(fragment) = &result.fragment {
        let count = node
            .labels
            .iter()
            .filter(|label| *label == fragment)
            .count();
        result.status = if !node.labels_complete {
            "unavailable"
        } else if count == 0 {
            "fragmentMissing"
        } else if count > 1 {
            "ambiguous"
        } else {
            "resolved"
        }
        .into();
    }
    result
}
fn unresolved_case_alias(fragment: Option<String>, form: LinkForm) -> LinkResolution {
    let mut result = LinkResolution::status("unavailable");
    result.fragment = fragment;
    result.form = Some(form);
    result
}

fn resource_resolution(
    resources: &[&ResourceSnapshot],
    fragment: Option<String>,
    form: LinkForm,
    coverage: Coverage,
) -> LinkResolution {
    let mut result = LinkResolution::status(if resources.len() > 1 {
        "ambiguous"
    } else if resources.len() == 1 && fragment.is_none() {
        "resolved"
    } else if resources.len() == 1 || coverage == Coverage::Partial {
        "unavailable"
    } else {
        "missing"
    });
    result.form = Some(form);
    result.fragment = fragment;
    result.resource = resources
        .first()
        .filter(|_| resources.len() == 1)
        .map(|r| r.key.clone());
    result
}

fn located_resolution(
    nodes: &[&NodeSnapshot],
    resources: &[&ResourceSnapshot],
    fragment: Option<String>,
    form: LinkForm,
    coverage: Coverage,
) -> LinkResolution {
    if !nodes.is_empty() && !resources.is_empty() {
        let mut result = LinkResolution::status("ambiguous");
        result.form = Some(form);
        result.fragment = fragment;
        result
    } else if !nodes.is_empty() {
        node_resolution(nodes, fragment, form, coverage)
    } else {
        resource_resolution(resources, fragment, form, coverage)
    }
}

fn resource_workspace(resource: &ResourceSnapshot) -> Option<&str> {
    let rest = resource.key.strip_prefix("weftext-resource://")?;
    let (workspace, id) = rest.split_once('/')?;
    (uuid::Uuid::parse_str(workspace).is_ok() && uuid::Uuid::parse_str(id).is_ok())
        .then_some(workspace)
}

/// The admitted node's canonical file path and library-relative path jointly
/// establish a real root. Resource paths never acquire authority from a title
/// or a guessed filename. Inventory library paths are raw filesystem names.
fn resource_library_path_from(
    source: &NodeSnapshot,
    resource: &ResourceSnapshot,
) -> Option<String> {
    if resource_workspace(resource)? != source.owner.workspace_id {
        return None;
    }
    let root = library_root(source)?;
    let target = file_path(&resource.path)?;
    relative_resource_path(&target, &root)
}

fn file_path(path: &str) -> Option<PathBuf> {
    Url::parse(path).ok()?.to_file_path().ok()
}

fn library_root(source: &NodeSnapshot) -> Option<PathBuf> {
    let mut root = file_path(&source.path)?;
    let parts: Vec<_> = source.library_path.split('/').collect();
    if parts.iter().any(|p| {
        p.is_empty()
            || matches!(*p, "." | "..")
            || p.contains('\\')
            || p.chars().any(char::is_control)
    }) {
        return None;
    }
    for part in parts.iter().rev() {
        if root.file_name()?.to_str()? != *part || !root.pop() {
            return None;
        }
    }
    Some(root)
}

fn relative_resource_path(target: &Path, root: &Path) -> Option<String> {
    let relative = target.strip_prefix(root).ok()?;
    let mut target_parts = vec![];
    for component in relative.components() {
        let std::path::Component::Normal(part) = component else {
            return None;
        };
        target_parts.push(part.to_str()?.to_owned());
    }
    (!target_parts.is_empty()).then(|| target_parts.join("/"))
}

fn resource_library_path(
    resource: &ResourceSnapshot,
    inventory: &InventorySnapshot,
) -> Option<String> {
    let paths: std::collections::BTreeSet<_> = inventory
        .nodes
        .iter()
        .filter_map(|source| resource_library_path_from(source, resource))
        .collect();
    (paths.len() == 1)
        .then(|| paths.into_iter().next())
        .flatten()
}

/// Fragment qualification is supplied by the actual resource reader, against
/// the frozen resource revision. A string resembling a PDF page is no proof.
#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub enum ResourceFragmentStatus {
    Found,
    Missing,
    Ambiguous,
    Unavailable,
}
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ResourceFragmentQualification {
    pub resource: String,
    pub revision_id: String,
    pub fragment: String,
    pub status: ResourceFragmentStatus,
}

pub fn resolve_link_with_resource_fragments(
    raw: &str,
    source: &NodeSnapshot,
    inventory: &InventorySnapshot,
    fragments: &[ResourceFragmentQualification],
) -> LinkResolution {
    LinkResolver::single(inventory).resolve_with_resource_fragments(raw, source, fragments)
}

/// Resolves one address against the frozen, already authorized inventory.
pub fn resolve_link(
    raw: &str,
    source: &NodeSnapshot,
    inventory: &InventorySnapshot,
) -> LinkResolution {
    LinkResolver::single(inventory).resolve(raw, source)
}

struct Paths<K, T> {
    exact: HashMap<K, Vec<T>>,
    folded: HashSet<String>,
}

impl<K: Eq + std::hash::Hash, T> Default for Paths<K, T> {
    fn default() -> Self {
        Self {
            exact: HashMap::new(),
            folded: HashSet::new(),
        }
    }
}

impl<T> Paths<String, T> {
    fn insert(&mut self, path: String, value: T) {
        self.folded.insert(path.to_ascii_lowercase());
        self.exact.entry(path).or_default().push(value);
    }
}

impl<T> Paths<PathBuf, T> {
    fn insert(&mut self, path: PathBuf, value: T) {
        self.folded
            .insert(path.to_string_lossy().to_ascii_lowercase());
        self.exact.entry(path).or_default().push(value);
    }
}

type WorkspacePaths<'a, T> = HashMap<&'a str, Paths<String, T>>;
type ResourcePaths<'a> = WorkspacePaths<'a, &'a ResourceSnapshot>;
type ResourceRoots<'a> = HashMap<&'a str, HashMap<PathBuf, Paths<String, &'a ResourceSnapshot>>>;
type SourceRoots<'a> = HashMap<(&'a str, &'a str), Option<PathBuf>>;
type NodeIds<'a> = HashMap<(&'a str, &'a str), Vec<&'a NodeSnapshot>>;
type ResourceIds<'a> = HashMap<&'a str, Vec<&'a ResourceSnapshot>>;

struct LibraryResources<'a> {
    workspace: ResourcePaths<'a>,
    relative: ResourceRoots<'a>,
}

/// Reuses address lookups within a frozen authorized inventory. Each address
/// family builds its index on first use and retains the inventory's order and
/// multiplicity. A missing object in a partial inventory remains unavailable.
pub struct LinkResolver<'a> {
    inventory: &'a InventorySnapshot,
    indexed: bool,
    node_ids: OnceLock<NodeIds<'a>>,
    resource_ids: OnceLock<ResourceIds<'a>>,
    node_paths: OnceLock<WorkspacePaths<'a, &'a NodeSnapshot>>,
    library_resources: OnceLock<LibraryResources<'a>>,
    node_files: OnceLock<Paths<PathBuf, &'a NodeSnapshot>>,
    resource_files: OnceLock<Paths<PathBuf, &'a ResourceSnapshot>>,
    source_roots: OnceLock<SourceRoots<'a>>,
}

impl<'a> LinkResolver<'a> {
    pub fn new(inventory: &'a InventorySnapshot) -> Self {
        Self::with_indexing(inventory, true)
    }

    fn single(inventory: &'a InventorySnapshot) -> Self {
        Self::with_indexing(inventory, false)
    }

    fn with_indexing(inventory: &'a InventorySnapshot, indexed: bool) -> Self {
        Self {
            inventory,
            indexed,
            node_ids: OnceLock::new(),
            resource_ids: OnceLock::new(),
            node_paths: OnceLock::new(),
            library_resources: OnceLock::new(),
            node_files: OnceLock::new(),
            resource_files: OnceLock::new(),
            source_roots: OnceLock::new(),
        }
    }

    pub fn first_node(&self, owner: &NodeRef) -> Option<&'a NodeSnapshot> {
        self.first_node_by_id(&owner.workspace_id, &owner.node_id)
    }

    pub fn first_node_by_id(&self, workspace: &str, node: &str) -> Option<&'a NodeSnapshot> {
        self.nodes_by_id()
            .get(&(workspace, node))
            .and_then(|nodes| nodes.first().copied())
    }

    fn nodes_by_id(&self) -> &NodeIds<'a> {
        self.node_ids.get_or_init(|| {
            let mut ids = NodeIds::new();
            for node in &self.inventory.nodes {
                ids.entry((&node.owner.workspace_id, &node.owner.node_id))
                    .or_default()
                    .push(node);
            }
            ids
        })
    }

    fn node_candidates<'lookup>(
        &'lookup self,
        workspace: &'lookup str,
        node_id: &'lookup str,
    ) -> Cow<'lookup, [&'a NodeSnapshot]> {
        if self.indexed {
            return Cow::Borrowed(borrowed_candidates(
                self.nodes_by_id().get(&(workspace, node_id)),
            ));
        }
        Cow::Owned(
            self.inventory
                .nodes
                .iter()
                .filter(|node| {
                    node.owner.workspace_id == workspace && node.owner.node_id == node_id
                })
                .collect(),
        )
    }

    fn resource_candidates(&self, key: &str) -> Cow<'_, [&'a ResourceSnapshot]> {
        if self.indexed {
            return Cow::Borrowed(borrowed_candidates(self.resources_by_id().get(key)));
        }
        Cow::Owned(
            self.inventory
                .resources
                .iter()
                .filter(|resource| resource.key == key)
                .collect(),
        )
    }

    fn resources_by_id(&self) -> &ResourceIds<'a> {
        self.resource_ids.get_or_init(|| {
            let mut ids = ResourceIds::new();
            for resource in &self.inventory.resources {
                ids.entry(&resource.key).or_default().push(resource);
            }
            ids
        })
    }

    fn source_roots(&self) -> &SourceRoots<'a> {
        self.source_roots.get_or_init(|| {
            let mut roots = SourceRoots::new();
            for node in &self.inventory.nodes {
                roots
                    .entry((node.path.as_str(), node.library_path.as_str()))
                    .or_insert_with(|| library_root(node));
            }
            roots
        })
    }

    fn root_for<'lookup>(
        &'lookup self,
        source: &'lookup NodeSnapshot,
    ) -> Option<Cow<'lookup, Path>> {
        if self.inventory.resources.is_empty() {
            return None;
        }
        if self.indexed {
            let key = (source.path.as_str(), source.library_path.as_str());
            if let Some(root) = self.source_roots().get(&key) {
                return root.as_deref().map(Cow::Borrowed);
            }
        }
        library_root(source).map(Cow::Owned)
    }

    fn library_resources(&self) -> &LibraryResources<'a> {
        self.library_resources.get_or_init(|| {
            let mut workspace_paths = ResourcePaths::new();
            let mut relative_paths = ResourceRoots::new();
            if self.inventory.resources.is_empty() {
                return LibraryResources {
                    workspace: workspace_paths,
                    relative: relative_paths,
                };
            }
            let mut roots = HashMap::<&str, HashSet<PathBuf>>::new();
            for node in &self.inventory.nodes {
                let key = (node.path.as_str(), node.library_path.as_str());
                if let Some(root) = self.source_roots().get(&key).and_then(Option::as_ref) {
                    roots
                        .entry(&node.owner.workspace_id)
                        .or_default()
                        .insert(root.clone());
                }
            }
            for (&workspace, admitted_roots) in &roots {
                let paths = relative_paths.entry(workspace).or_default();
                for root in admitted_roots {
                    paths.insert(root.clone(), Paths::default());
                }
            }
            for resource in &self.inventory.resources {
                let (Some(workspace), Some(target)) =
                    (resource_workspace(resource), file_path(&resource.path))
                else {
                    continue;
                };
                let mut workspace_path = None;
                let mut ambiguous = false;
                // A resource's only possible qualified roots are its ancestors.
                // Workspace addresses require agreement among admitted roots.
                for root in target.ancestors().skip(1) {
                    if !roots
                        .get(workspace)
                        .is_some_and(|roots| roots.contains(root))
                    {
                        continue;
                    }
                    let Some(path) = relative_resource_path(&target, root) else {
                        continue;
                    };
                    ambiguous |= workspace_path.as_ref().is_some_and(|known| known != &path);
                    workspace_path = Some(path.clone());
                    relative_paths
                        .entry(workspace)
                        .or_default()
                        .entry(root.to_owned())
                        .or_default()
                        .insert(path, resource);
                }
                if let Some(path) = workspace_path.filter(|_| !ambiguous) {
                    workspace_paths
                        .entry(workspace)
                        .or_default()
                        .insert(path, resource);
                }
            }
            LibraryResources {
                workspace: workspace_paths,
                relative: relative_paths,
            }
        })
    }

    fn resolve_library_path(
        &self,
        workspace: &str,
        path: &str,
        resource_paths: Option<&Paths<String, &'a ResourceSnapshot>>,
        fragment: Option<String>,
        form: LinkForm,
    ) -> LinkResolution {
        if !self.indexed {
            let nodes: Vec<_> = self
                .inventory
                .nodes
                .iter()
                .filter(|node| node.owner.workspace_id == workspace && node.library_path == path)
                .collect();
            let resources =
                borrowed_candidates(resource_paths.and_then(|paths| paths.exact.get(path)));
            if nodes.is_empty()
                && resources.is_empty()
                && (self.inventory.nodes.iter().any(|node| {
                    node.owner.workspace_id == workspace
                        && node.library_path.eq_ignore_ascii_case(path)
                }) || resource_paths
                    .is_some_and(|paths| paths.folded.contains(&path.to_ascii_lowercase())))
            {
                return unresolved_case_alias(fragment, form);
            }
            return located_resolution(&nodes, resources, fragment, form, self.inventory.coverage);
        }
        let node_paths = self
            .node_paths
            .get_or_init(|| {
                let mut paths = WorkspacePaths::new();
                for node in &self.inventory.nodes {
                    paths
                        .entry(&node.owner.workspace_id)
                        .or_default()
                        .insert(node.library_path.clone(), node);
                }
                paths
            })
            .get(workspace);
        let nodes = node_paths.and_then(|paths| paths.exact.get(path));
        let resources = resource_paths.and_then(|paths| paths.exact.get(path));
        if nodes.is_none() && resources.is_none() {
            let folded = path.to_ascii_lowercase();
            if node_paths.is_some_and(|paths| paths.folded.contains(&folded))
                || resource_paths.is_some_and(|paths| paths.folded.contains(&folded))
            {
                return unresolved_case_alias(fragment, form);
            }
        }
        located_resolution(
            borrowed_candidates(nodes),
            borrowed_candidates(resources),
            fragment,
            form,
            self.inventory.coverage,
        )
    }

    fn resolve_file_path(&self, path: &Path, fragment: Option<String>) -> LinkResolution {
        if !self.indexed {
            let is_exact =
                |candidate: &str| file_path(candidate).is_some_and(|candidate| candidate == path);
            let nodes: Vec<_> = self
                .inventory
                .nodes
                .iter()
                .filter(|node| is_exact(&node.path))
                .collect();
            let resources: Vec<_> = self
                .inventory
                .resources
                .iter()
                .filter(|resource| is_exact(&resource.path))
                .collect();
            if nodes.is_empty() && resources.is_empty() {
                let requested = path.to_string_lossy();
                if self
                    .inventory
                    .nodes
                    .iter()
                    .map(|node| node.path.as_str())
                    .chain(
                        self.inventory
                            .resources
                            .iter()
                            .map(|resource| resource.path.as_str()),
                    )
                    .filter_map(file_path)
                    .any(|candidate| candidate.to_string_lossy().eq_ignore_ascii_case(&requested))
                {
                    return unresolved_case_alias(fragment, LinkForm::File);
                }
            }
            return located_resolution(
                &nodes,
                &resources,
                fragment,
                LinkForm::File,
                self.inventory.coverage,
            );
        }
        let node_paths = self.node_files.get_or_init(|| {
            let mut paths = Paths::<PathBuf, _>::default();
            for node in &self.inventory.nodes {
                if let Some(path) = file_path(&node.path) {
                    paths.insert(path, node);
                }
            }
            paths
        });
        let resource_paths = self.resource_files.get_or_init(|| {
            let mut paths = Paths::<PathBuf, _>::default();
            for resource in &self.inventory.resources {
                if let Some(path) = file_path(&resource.path) {
                    paths.insert(path, resource);
                }
            }
            paths
        });
        let nodes = node_paths.exact.get(path);
        let resources = resource_paths.exact.get(path);
        if nodes.is_none() && resources.is_none() {
            let folded = path.to_string_lossy().to_ascii_lowercase();
            if node_paths.folded.contains(&folded) || resource_paths.folded.contains(&folded) {
                return unresolved_case_alias(fragment, LinkForm::File);
            }
        }
        located_resolution(
            borrowed_candidates(nodes),
            borrowed_candidates(resources),
            fragment,
            LinkForm::File,
            self.inventory.coverage,
        )
    }

    pub fn resolve_with_resource_fragments(
        &self,
        raw: &str,
        source: &NodeSnapshot,
        fragments: &[ResourceFragmentQualification],
    ) -> LinkResolution {
        let mut resolution = self.resolve(raw, source);
        if resolution.status != "unavailable" {
            return resolution;
        }
        let (Some(resource), Some(fragment)) = (&resolution.resource, &resolution.fragment) else {
            return resolution;
        };
        let candidates = self.resource_candidates(resource);
        let Some(snapshot) = candidates.first() else {
            return resolution;
        };
        let matches: Vec<_> = fragments
            .iter()
            .filter(|q| {
                &q.resource == resource
                    && &q.fragment == fragment
                    && q.revision_id == snapshot.revision_id
            })
            .collect();
        resolution.status = match matches.as_slice() {
            [qualification] => match qualification.status {
                ResourceFragmentStatus::Found => "resolved",
                ResourceFragmentStatus::Missing => "fragmentMissing",
                ResourceFragmentStatus::Ambiguous => "ambiguous",
                ResourceFragmentStatus::Unavailable => "unavailable",
            },
            [] => "unavailable",
            _ => "ambiguous",
        }
        .into();
        resolution
    }

    pub fn resolve(&self, raw: &str, source: &NodeSnapshot) -> LinkResolution {
        let inventory = self.inventory;
        let normalized = normalized_uri_scheme(raw);
        let raw = normalized.as_ref();
        let run = || -> Result<LinkResolution> {
            let (address, fragment) = fragment_split(raw)?;
            if address.is_empty() && fragment.is_some() {
                let mut result = LinkResolution::status("inDocument");
                result.fragment = fragment;
                return Ok(result);
            }
            if let Some(rest) = address.strip_prefix("weftext-node://") {
                let parts = path_components(rest)?;
                let [workspace, node] = parts.as_slice() else {
                    return Err(KnowledgeError::new(
                    "invalidUri",
                    weftext_messages::ErrorDescription::new(
                        weftext_messages::UiMessage::error_knowledge_links_full_node_identity_required(),
                    ),
                ));
                };
                if uuid::Uuid::parse_str(workspace).is_err() || uuid::Uuid::parse_str(node).is_err()
                {
                    return Err(KnowledgeError::new(
                        "invalidUri",
                        weftext_messages::ErrorDescription::new(
                            weftext_messages::UiMessage::error_knowledge_links_uuid_required(),
                        ),
                    ));
                }
                return Ok(node_resolution(
                    &self.node_candidates(workspace, node),
                    fragment,
                    LinkForm::Id,
                    inventory.coverage,
                ));
            }
            if let Some(rest) = address.strip_prefix("weftext-resource://") {
                let parts = path_components(rest)?;
                let [workspace, resource] = parts.as_slice() else {
                    return Err(KnowledgeError::new(
                    "invalidUri",
                    weftext_messages::ErrorDescription::new(weftext_messages::UiMessage::error_knowledge_links_full_resource_identity_required()),
                ));
                };
                if uuid::Uuid::parse_str(workspace).is_err()
                    || uuid::Uuid::parse_str(resource).is_err()
                {
                    return Err(KnowledgeError::new(
                    "invalidUri",
                    weftext_messages::ErrorDescription::new(
                        weftext_messages::UiMessage::error_knowledge_links_resource_identity_invalid(),
                    ),
                ));
                }
                let key = format!("weftext-resource://{workspace}/{resource}");
                return Ok(resource_resolution(
                    &self.resource_candidates(&key),
                    fragment,
                    LinkForm::Id,
                    inventory.coverage,
                ));
            }
            if let Some(rest) = address.strip_prefix("weftext-workspace://") {
                let (workspace, path) = rest.split_once('/').ok_or_else(|| {
                    KnowledgeError::new(
                    "invalidUri",
                    weftext_messages::ErrorDescription::new(
                        weftext_messages::UiMessage::error_knowledge_links_workspace_path_required(
                        ),
                    ),
                )
                })?;
                let workspace = decode_component(workspace)?;
                if uuid::Uuid::parse_str(&workspace).is_err() {
                    return Err(KnowledgeError::new(
                    "invalidUri",
                    weftext_messages::ErrorDescription::new(
                        weftext_messages::UiMessage::error_knowledge_links_workspace_authority_unknown(),
                    ),
                ));
                }
                let path = canonical_library_path(path)?.join("/");
                return Ok(self.resolve_library_path(
                    &workspace,
                    &path,
                    self.library_resources().workspace.get(workspace.as_str()),
                    fragment,
                    LinkForm::Workspace,
                ));
            }
            if address.starts_with("file:") {
                let url = Url::parse(address).map_err(|_| {
                KnowledgeError::new(
                    "invalidUri",
                    weftext_messages::ErrorDescription::new(
                        weftext_messages::UiMessage::error_knowledge_links_platform_file_url_invalid(),
                    ),
                )
            })?;
                if url.scheme() != "file"
                    || url.host_str().is_some_and(|host| !host.is_empty())
                    || url.query().is_some()
                {
                    return Err(KnowledgeError::new(
                    "invalidUri",
                    weftext_messages::ErrorDescription::new(
                        weftext_messages::UiMessage::error_knowledge_links_local_file_url_required(
                        ),
                    ),
                ));
                }
                for component in address.split('/') {
                    if matches!(decode_component(component)?.as_str(), "." | "..") {
                        return Err(KnowledgeError::new(
                        "invalidUri",
                        weftext_messages::ErrorDescription::new(weftext_messages::UiMessage::error_knowledge_links_file_alias_canonicalization_required()),
                    ));
                    }
                }
                if url
                    .path_segments()
                    .is_some_and(|parts| parts.clone().any(|p| p == "." || p == ".."))
                    || address.contains("/../")
                    || address.contains("/./")
                {
                    return Err(KnowledgeError::new(
                    "invalidUri",
                    weftext_messages::ErrorDescription::new(weftext_messages::UiMessage::error_knowledge_links_file_alias_canonicalization_required()),
                ));
                }
                let requested_path = url.to_file_path().map_err(|_| {
                    KnowledgeError::new(
                    "invalidUri",
                    weftext_messages::ErrorDescription::new(
                        weftext_messages::UiMessage::error_knowledge_links_file_url_not_local_path(
                        ),
                    ),
                )
                })?;
                return Ok(self.resolve_file_path(&requested_path, fragment));
            }
            if address.contains(':') {
                return Ok(LinkResolution::status(
                    if address.starts_with("http://")
                        || address.starts_with("https://")
                        || address.starts_with("mailto:")
                    {
                        "external"
                    } else {
                        "invalid"
                    },
                ));
            }
            if address.starts_with('/') || address.contains('?') || address.is_empty() {
                return Err(KnowledgeError::new(
                    "invalidUri",
                    weftext_messages::ErrorDescription::new(
                        weftext_messages::UiMessage::error_knowledge_links_relative_path_required(),
                    ),
                ));
            }
            let mut source_parts: Vec<_> =
                source.library_path.split('/').map(str::to_owned).collect();
            source_parts.pop();
            for component in path_components(address)? {
                match component.as_str() {
                    "." => {}
                    ".." => {
                        if source_parts.pop().is_none() {
                            return Err(KnowledgeError::new(
                            "outsideRoot",
                            weftext_messages::ErrorDescription::new(weftext_messages::UiMessage::error_knowledge_links_relative_path_escapes_library()),
                        ));
                        }
                    }
                    "" => {
                        return Err(KnowledgeError::new(
                        "invalidUri",
                        weftext_messages::ErrorDescription::new(
                            weftext_messages::UiMessage::error_knowledge_links_path_component_empty(
                            ),
                        ),
                    ));
                    }
                    _ => source_parts.push(component),
                }
            }
            let path = source_parts.join("/");
            let workspace = source.owner.workspace_id.as_str();
            let root = self.root_for(source);
            let indexed_paths = if self.indexed {
                root.as_ref().and_then(|root| {
                    self.library_resources()
                        .relative
                        .get(workspace)?
                        .get(root.as_ref())
                })
            } else {
                None
            };
            let fallback = indexed_paths.is_none().then(|| {
                let mut paths = Paths::<String, _>::default();
                if let Some(root) = root {
                    for resource in &self.inventory.resources {
                        if resource_workspace(resource) != Some(workspace) {
                            continue;
                        }
                        if let Some(qualified) = file_path(&resource.path)
                            .and_then(|target| relative_resource_path(&target, &root))
                            .filter(|qualified| qualified.eq_ignore_ascii_case(&path))
                        {
                            paths.insert(qualified, resource);
                        }
                    }
                }
                paths
            });
            Ok(self.resolve_library_path(
                workspace,
                &path,
                indexed_paths.or(fallback.as_ref()),
                fragment,
                LinkForm::Relative,
            ))
        };
        run().unwrap_or_else(|_| LinkResolution::status("invalid"))
    }
}

fn borrowed_candidates<T>(candidates: Option<&Vec<T>>) -> &[T] {
    candidates.map_or(&[], Vec::as_slice)
}

pub fn target_address(
    source: &NodeSnapshot,
    target: &NodeSnapshot,
    fragment: Option<&str>,
    form: LinkForm,
) -> Result<String> {
    let mut address = match form {
        LinkForm::Id => format!(
            "weftext-node://{}/{}",
            target.owner.workspace_id, target.owner.node_id
        ),
        LinkForm::Workspace => format!(
            "weftext-workspace://{}/{}",
            target.owner.workspace_id,
            target
                .library_path
                .split('/')
                .map(encode_component)
                .collect::<Vec<_>>()
                .join("/")
        ),
        LinkForm::File => {
            let parsed = Url::parse(&target.path).map_err(|_| {
                KnowledgeError::new(
                    "invalidPath",
                    weftext_messages::ErrorDescription::new(
                        weftext_messages::UiMessage::error_knowledge_links_canonical_file_url_required(),
                    ),
                )
            })?;
            if parsed.scheme() != "file"
                || parsed.host_str().is_some()
                || parsed.fragment().is_some()
                || parsed.query().is_some()
            {
                return Err(KnowledgeError::new(
                    "invalidPath",
                    weftext_messages::ErrorDescription::new(
                        weftext_messages::UiMessage::error_knowledge_links_local_file_url_noncanonical(),
                    ),
                ));
            }
            target.path.clone()
        }
        LinkForm::Relative => {
            if source.owner.workspace_id != target.owner.workspace_id {
                return Err(KnowledgeError::new(
                    "unconnectedLibrary",
                    weftext_messages::ErrorDescription::new(weftext_messages::UiMessage::error_knowledge_links_relative_path_cross_library_forbidden()),
                ));
            }
            let mut from: Vec<_> = source.library_path.split('/').collect();
            from.pop();
            let to: Vec<_> = target.library_path.split('/').collect();
            let common = from.iter().zip(&to).take_while(|(a, b)| a == b).count();
            let mut result: Vec<String> = (common..from.len()).map(|_| "..".into()).collect();
            result.extend(to[common..].iter().map(|p| encode_component(p)));
            result.join("/")
        }
    };
    if let Some(fragment) = fragment {
        address.push('#');
        address.push_str(&encode_component(fragment));
    }
    Ok(address)
}

pub fn resource_address(
    source: &NodeSnapshot,
    resource: &ResourceSnapshot,
    fragment: Option<&str>,
    form: LinkForm,
    inventory: &InventorySnapshot,
) -> Result<String> {
    let mut address = match form {
        LinkForm::Id => {
            resource_workspace(resource).ok_or_else(|| {
                KnowledgeError::new(
                    "resourceIdentity",
                    weftext_messages::ErrorDescription::new(weftext_messages::UiMessage::error_knowledge_links_admitted_resource_identity_missing()),
                )
            })?;
            resource.key.clone()
        }
        LinkForm::File => {
            let parsed = Url::parse(&resource.path).map_err(|_| {
                KnowledgeError::new(
                    "invalidPath",
                    weftext_messages::ErrorDescription::new(weftext_messages::UiMessage::error_knowledge_links_canonical_resource_url_required()),
                )
            })?;
            if parsed.scheme() != "file"
                || parsed.host_str().is_some()
                || parsed.fragment().is_some()
                || parsed.query().is_some()
                || parsed.to_file_path().is_err()
            {
                return Err(KnowledgeError::new(
                    "invalidPath",
                    weftext_messages::ErrorDescription::new(
                        weftext_messages::UiMessage::error_knowledge_links_resource_local_url_missing(),
                    ),
                ));
            }
            resource.path.clone()
        }
        LinkForm::Workspace => {
            let workspace = resource_workspace(resource).ok_or_else(|| {
                KnowledgeError::new(
                    "resourceIdentity",
                    weftext_messages::ErrorDescription::new(weftext_messages::UiMessage::error_knowledge_links_resource_workspace_identity_missing()),
                )
            })?;
            let path = resource_library_path(resource, inventory).ok_or_else(|| {
                KnowledgeError::new(
                    "unavailable",
                    weftext_messages::ErrorDescription::new(weftext_messages::UiMessage::error_knowledge_links_resource_path_not_qualified_by_root()),
                )
            })?;
            format!(
                "weftext-workspace://{workspace}/{}",
                path.split('/')
                    .map(encode_component)
                    .collect::<Vec<_>>()
                    .join("/")
            )
        }
        LinkForm::Relative => {
            let path=resource_library_path_from(source,resource).ok_or_else(||KnowledgeError::new("unavailable",weftext_messages::ErrorDescription::new(weftext_messages::UiMessage::error_knowledge_links_same_library_paths_unqualified())))?;
            let mut from: Vec<_> = source.library_path.split('/').collect();
            from.pop();
            let to: Vec<_> = path.split('/').collect();
            let common = from.iter().zip(&to).take_while(|(a, b)| a == b).count();
            let mut parts: Vec<String> = (common..from.len()).map(|_| "..".into()).collect();
            parts.extend(to[common..].iter().map(|p| encode_component(p)));
            parts.join("/")
        }
    };
    if let Some(fragment) = fragment {
        address.push('#');
        address.push_str(&encode_component(fragment));
    }
    Ok(address)
}

/// One exact native argument/call patch; body AST and outside bytes
/// are untouched. Computed/shared destinations have no shortcut writer.
pub fn convert_link(
    source: &NodeSnapshot,
    inventory: &InventorySnapshot,
    occurrence_from: usize,
    form: LinkForm,
) -> Result<SourcePatch> {
    convert_link_with_resource_fragments(source, inventory, occurrence_from, form, &[])
}

pub fn convert_link_with_resource_fragments(
    source: &NodeSnapshot,
    inventory: &InventorySnapshot,
    occurrence_from: usize,
    form: LinkForm,
    fragments: &[ResourceFragmentQualification],
) -> Result<SourcePatch> {
    let links: Vec<_> = native_links(&source.source)
        .into_iter()
        .filter(|link| link.from == occurrence_from)
        .collect();
    let [link] = links.as_slice() else {
        return Err(KnowledgeError::new(
            "unmapped",
            weftext_messages::ErrorDescription::new(
                weftext_messages::UiMessage::error_knowledge_links_exact_authored_link_required(),
            ),
        ));
    };
    let resolution =
        resolve_link_with_resource_fragments(&link.target, source, inventory, fragments);
    if resolution.status != "resolved" {
        return Err(KnowledgeError::new(
            &resolution.status,
            weftext_messages::ErrorDescription::new(
                weftext_messages::UiMessage::error_knowledge_links_target_or_fragment_ambiguous(),
            ),
        ));
    }
    let mut address = if let Some(target) = &resolution.target {
        let target = inventory
            .nodes
            .iter()
            .find(|n| &n.owner == target)
            .ok_or_else(|| {
                KnowledgeError::new("unavailable", weftext_messages::ErrorDescription::new(weftext_messages::UiMessage::error_knowledge_links_resolved_node_left_inventory()))
            })?;
        target_address(source, target, None, form)?
    } else if let Some(resource) = &resolution.resource {
        let resource = inventory
            .resources
            .iter()
            .find(|r| &r.key == resource)
            .ok_or_else(|| {
                KnowledgeError::new(
                    "unavailable",
                    weftext_messages::ErrorDescription::new(weftext_messages::UiMessage::error_knowledge_links_resolved_resource_left_inventory()),
                )
            })?;
        resource_address(source, resource, None, form, inventory)?
    } else {
        return Err(KnowledgeError::new(
            "unavailable",
            weftext_messages::ErrorDescription::new(
                weftext_messages::UiMessage::error_knowledge_links_target_identity_not_admitted(),
            ),
        ));
    };
    // Address form changes do not canonicalize or alter the authored fragment
    // spelling. Its decoded meaning was already qualified above.
    if let Some((_, fragment)) = link.target.split_once('#') {
        address.push('#');
        address.push_str(fragment);
    }
    let verified = resolve_link_with_resource_fragments(&address, source, inventory, fragments);
    if verified
        != (LinkResolution {
            form: Some(form),
            ..resolution.clone()
        })
    {
        return Err(KnowledgeError::new(
            "roundtrip",
            weftext_messages::ErrorDescription::new(
                weftext_messages::UiMessage::error_knowledge_links_converted_target_mismatch(),
            ),
        ));
    }
    let (slot, encoded) = destination_patch(&source.source, link, &address)?;
    let patch = SourcePatch::new(&source.source, slot, encoded)?;
    let after = native_links(&patch.after);
    let rewritten = after.iter().find(|l| l.from == link.from).ok_or_else(|| {
        KnowledgeError::new(
            "roundtrip",
            weftext_messages::ErrorDescription::new(
                weftext_messages::UiMessage::error_knowledge_links_link_missing_after_readback(),
            ),
        )
    })?;
    if rewritten.target != address {
        return Err(KnowledgeError::new(
            "roundtrip",
            weftext_messages::ErrorDescription::new(
                weftext_messages::UiMessage::error_knowledge_links_destination_changed_after_readback(),
            ),
        ));
    }
    Ok(patch)
}

pub(crate) fn destination_patch(
    source: &str,
    link: &NativeLink,
    address: &str,
) -> Result<(ExactRange, String)> {
    let slot = link.destination_slot.clone().ok_or_else(|| {
        KnowledgeError::new(
            "sourceEntry",
            weftext_messages::ErrorDescription::new(
                weftext_messages::UiMessage::error_knowledge_links_explicit_source_edit_required(),
            ),
        )
    })?;
    let encoded = weftext_engine::encode_string(address)
        .map_err(|e| KnowledgeError::from_engine("encoding", e))?;
    if link.body_explicit {
        return Ok((slot, encoded));
    }
    let range = ExactRange::new(source, link.from, link.to)?;
    let display = weftext_engine::encode_literal(&link.target)
        .map_err(|e| KnowledgeError::from_engine("encoding", e))?;
    let replacement = format!(
        "{}{}{}[{display}]",
        &source[range.from..slot.from],
        encoded,
        &source[slot.to..range.to]
    );
    Ok((range, replacement))
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LinkEdge {
    pub source: NodeRef,
    pub occurrence: NativeLink,
    pub resolution: LinkResolution,
}
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LinkIndex {
    pub generation: String,
    pub coverage: Coverage,
    pub outgoing: Vec<LinkEdge>,
    pub incoming_id: Vec<LinkEdge>,
    pub incoming_path: Vec<LinkEdge>,
    #[serde(skip)]
    pub qualified_backlink_sources: BTreeSet<NodeRef>,
}

/// Completeness of an authored-source-only link projection. The exact native
/// scan must also be complete; callers retain separate compiled occurrences.
pub fn source_link_projection_complete(source: &str, links: &[NativeLink]) -> bool {
    let parsed = Source::detached(source);
    if !parsed.root().errors_and_warnings().0.is_empty() {
        return false;
    }
    let editor = weftext_engine::inspect_editor(source);
    let literal_title = editor.unavailable_reason.is_none()
        && editor.title.status == "writable"
        && editor.title.encoding.as_deref() == Some("markup")
        && editor.title.range.as_ref().is_some_and(|range| {
            range.writable
                && ExactRange::new(source, range.from, range.to).is_ok_and(|exact| {
                    exact.raw == range.raw
                        && exact.utf16_from == range.utf16_from
                        && exact.utf16_to == range.utf16_to
                })
                && {
                    let literal = Source::detached(&range.raw);
                    literal.root().errors_and_warnings().0.is_empty()
                        && literal.root().children().all(|node| {
                            matches!(
                                node.kind(),
                                typst_syntax::SyntaxKind::Text
                                    | typst_syntax::SyntaxKind::Escape
                                    | typst_syntax::SyntaxKind::Shorthand
                                    | typst_syntax::SyntaxKind::Space
                            )
                        })
                }
        });
    fn safe(node: &LinkedNode<'_>, links: &[NativeLink], literal_title: bool) -> bool {
        if matches!(
            node.kind(),
            typst_syntax::SyntaxKind::ModuleInclude
                | typst_syntax::SyntaxKind::ModuleImport
                | typst_syntax::SyntaxKind::ShowRule
        ) {
            return false;
        }
        if let Some(call) = node.get().cast::<ast::FuncCall>() {
            let Some(name) = call.callee().to_untyped().cast::<ast::Ident>() else {
                return false;
            };
            if name.get() == "link" {
                if !links.iter().any(|link| link.from == node.range().start) {
                    return false;
                }
            }
            // The default native document title is certified by the editor's
            // exact role and consists only of ordinary literal syntax. Only a
            // parameterless standard title call can use that proof.
            else if name.get() == "title" {
                if !literal_title || call.args().items().next().is_some() {
                    return false;
                }
            }
            // Arbitrary native/user function output can contain compiled links.
            // Metadata itself has no displayed output. Its descendants still
            // undergo this check. A source-only index cannot certify absence of
            // an unobserved compiled product from any other call.
            else if name.get() != "metadata" {
                return false;
            }
        }
        // A title-specific set rule can replace its body/defaults independently
        // of document metadata; it is outside this narrow default-title proof.
        if node.get().cast::<ast::SetRule>().is_some_and(|set| {
            set.target()
                .to_untyped()
                .cast::<ast::Ident>()
                .is_some_and(|name| name.get() == "title")
        }) {
            return false;
        }
        node.children()
            .all(|child| safe(&child, links, literal_title))
    }
    safe(&LinkedNode::new(parsed.root()), links, literal_title)
}

pub fn link_index(inventory: &InventorySnapshot, selected: &NodeRef) -> LinkIndex {
    LinkResolver::new(inventory).index(selected)
}

/// Budgets count scanned occurrences and their potential output, including
/// occurrences that later do not point at the selected note. The selected
/// source is visited first; stopped authorized work is explicitly partial.
pub fn link_index_bounded(
    inventory: &InventorySnapshot,
    selected: &NodeRef,
    edge_budget: usize,
    output_budget: usize,
) -> LinkIndex {
    LinkResolver::new(inventory).index_bounded(selected, edge_budget, output_budget)
}

impl LinkResolver<'_> {
    pub fn index(&self, selected: &NodeRef) -> LinkIndex {
        self.index_bounded(selected, 20_000, 8 * 1024 * 1024)
    }

    pub fn index_bounded(
        &self,
        selected: &NodeRef,
        edge_budget: usize,
        output_budget: usize,
    ) -> LinkIndex {
        let inventory = self.inventory;
        let mut result = LinkIndex {
            generation: inventory.generation.clone(),
            coverage: inventory.coverage,
            outgoing: vec![],
            incoming_id: vec![],
            incoming_path: vec![],
            qualified_backlink_sources: BTreeSet::new(),
        };
        let mut scanned = 0usize;
        let mut estimated_bytes = 0usize;
        let sources = inventory
            .nodes
            .iter()
            .filter(|n| &n.owner == selected)
            .chain(inventory.nodes.iter().filter(|n| &n.owner != selected));
        for source in sources {
            // An edge can appear in both outgoing and incoming projections. Reserve
            // for those two copies and the resolution/owner DTO before collecting.
            let scan = native_links_bounded(
                &source.source,
                edge_budget.saturating_sub(scanned),
                output_budget.saturating_sub(estimated_bytes) / 2,
            );
            scanned = scanned.saturating_add(scan.links.len());
            estimated_bytes =
                estimated_bytes.saturating_add(scan.estimated_bytes.saturating_mul(2));
            let source_complete =
                scan.complete && source_link_projection_complete(&source.source, &scan.links);
            if !source_complete {
                result.coverage = Coverage::Partial;
            }
            let mut has_backlink = false;
            for occurrence in scan.links {
                let resolution = self.resolve(&occurrence.target, source);
                if matches!(resolution.status.as_str(), "unavailable" | "ambiguous") {
                    result.coverage = Coverage::Partial;
                }
                let edge = LinkEdge {
                    source: source.owner.clone(),
                    occurrence,
                    resolution,
                };
                if &source.owner == selected {
                    result.outgoing.push(edge.clone());
                }
                if edge.resolution.target.as_ref() == Some(selected) && edge.source != *selected {
                    has_backlink = true;
                    if edge.resolution.form == Some(LinkForm::Id) {
                        result.incoming_id.push(edge);
                    } else {
                        result.incoming_path.push(edge);
                    }
                }
            }
            if source_complete && has_backlink {
                result
                    .qualified_backlink_sources
                    .insert(source.owner.clone());
            }
            if !scan.complete {
                break;
            }
        }
        result
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RenderedLink {
    pub compile_identity: String,
    pub target: String,
    pub projection_generation: String,
    pub occurrence_ordinal: usize,
    pub fragments: Vec<String>,
    pub destination: String,
    /// The final tree proves navigation, but an independent origin producer is
    /// required before any generated occurrence can acquire a source writer.
    pub origin: String,
}
pub fn rendered_links(
    tree: &weftext_engine::RenderNode,
    compile_identity: &str,
    target: &str,
    generation: &str,
) -> Vec<RenderedLink> {
    fn walk(
        node: &weftext_engine::RenderNode,
        identity: &str,
        target: &str,
        generation: &str,
        output: &mut Vec<RenderedLink>,
    ) {
        if node.tag.as_deref() == Some("a")
            && let Some(destination) = node.attrs.get("href")
        {
            output.push(RenderedLink {
                compile_identity: identity.into(),
                target: target.into(),
                projection_generation: generation.into(),
                occurrence_ordinal: output.len(),
                fragments: vec![node.key.clone()],
                destination: destination.clone(),
                origin: "unavailable".into(),
            });
        }
        for child in &node.children {
            walk(child, identity, target, generation, output);
        }
    }
    let mut output = vec![];
    walk(tree, compile_identity, target, generation, &mut output);
    output
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PropertyReferenceInput {
    pub source: NodeRef,
    pub field_id: String,
    pub item_path: Vec<String>,
    pub target: String,
}
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PropertyReference {
    pub source: NodeRef,
    pub field_id: String,
    pub item_path: Vec<String>,
    pub resolution: LinkResolution,
}
/// Schema-designated references have their own projection. They never acquire
/// fake body-link occurrences, and literal target_or_text branches stay text.
pub fn property_references(
    inventory: &InventorySnapshot,
    inputs: &[PropertyReferenceInput],
) -> Vec<PropertyReference> {
    let resolver = LinkResolver::new(inventory);
    inputs
        .iter()
        .filter_map(|input| {
            let source = resolver.first_node(&input.source)?;
            Some(PropertyReference {
                source: input.source.clone(),
                field_id: input.field_id.clone(),
                item_path: input.item_path.clone(),
                resolution: resolver.resolve(&input.target, source),
            })
        })
        .collect()
}

#[cfg(test)]
mod resolver_tests {
    use super::*;
    use std::{hint::black_box, time::Instant};

    #[test]
    fn request_local_resolution_candidate_work() {
        const NOTES: usize = 2_000;
        const EDGES: usize = 4_000;
        let workspace = "58c47256-bfce-4d29-a037-b83a3a644fb0";
        let inventory = InventorySnapshot {
            generation: "synthetic".into(),
            coverage: Coverage::Complete,
            resources: vec![],
            nodes: (0..NOTES)
                .map(|index| NodeSnapshot {
                    owner: NodeRef {
                        workspace_id: workspace.into(),
                        node_id: format!("00000000-0000-4000-8000-{index:012x}"),
                    },
                    path: format!("file:///D:/notes/{index}.typ"),
                    library_path: format!("{index}.typ"),
                    revision_id: "synthetic".into(),
                    source: String::new(),
                    title: None,
                    aliases: vec![],
                    labels: vec![],
                    labels_complete: true,
                })
                .collect(),
        };
        let addresses = (0..EDGES)
            .map(|edge| {
                let id = &inventory.nodes[(edge * 37) % NOTES].owner.node_id;
                format!("weftext-node://{workspace}/{id}")
            })
            .collect::<Vec<_>>();

        let run = |resolver: &LinkResolver<'_>| {
            addresses
                .iter()
                .map(|address| resolver.resolve(black_box(address), &inventory.nodes[0]))
                .collect::<Vec<_>>()
        };
        let started = Instant::now();
        let linear_results = run(&LinkResolver::single(black_box(&inventory)));
        let linear = started.elapsed();

        let started = Instant::now();
        let resolver = LinkResolver::new(black_box(&inventory));
        let indexed_results = run(&resolver);
        let indexed = started.elapsed();

        let inspected = NOTES * EDGES;
        let index = resolver.node_ids.get().unwrap();
        assert_eq!(index.len(), NOTES);
        assert_eq!(index.values().map(Vec::len).sum::<usize>(), NOTES);
        assert_eq!(
            serde_json::to_value(linear_results).unwrap(),
            serde_json::to_value(indexed_results).unwrap()
        );
        eprintln!(
            "{NOTES} notes, {EDGES} ID resolutions: linear inspected {inspected} candidates in {linear:?}; indexed admitted {NOTES} candidates once and performed {EDGES} lookups in {indexed:?} (including URI parsing on both paths)"
        );
    }
}
