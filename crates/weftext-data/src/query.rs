#[cfg(test)]
mod evaluator_benchmark;
mod predicate;
mod prepared;
mod relative_date;
mod text_index;
use crate::*;
use cel::{
    Context, ExecutionError, Program, Value as CelValue,
    common::{
        ast::{EntryExpr, Expr, IdedExpr, LiteralValue},
        traits::{Comparer, Container, Indexer, Iterable, Sizer},
        types::{
            CelBool, CelDouble, CelInt, CelList, CelMapKey, CelNull, CelString, Type as CelType,
        },
        value::{BuiltinRef, CowVal, StaticVal, Val},
    },
};
use indexmap::IndexMap;
pub use predicate::{QueryBoolean, QueryPredicate, QueryPredicateGroup};
use prepared::PreparedExpression;
pub(crate) use prepared::visit_children;
pub use relative_date::{QueryDateKind, QueryDatePeriod, QueryPeriodUnit, QueryRelativeDate};
use serde::{Deserialize, Serialize};
use std::{
    any::Any,
    cmp::Ordering,
    collections::{BTreeMap, BTreeSet},
    sync::{
        Arc, Mutex,
        atomic::{AtomicBool, Ordering as AtomicOrdering},
    },
};
pub use text_index::QueryTextIndex;

const MAX_HOST_FAILURES: usize = 128;
const MAX_HOST_FAILURE_BYTES: usize = 8 * 1024 * 1024;

/// One evaluation owns this channel. An opaque Arc identity transports host
/// failure through pinned CEL; product explanations never cross its string API.
#[derive(Debug, Clone, Default)]
struct HostFailures(Arc<Mutex<HostFailureState>>);
#[derive(Debug, Default)]
struct HostFailureState {
    errors: Vec<DataError>,
    bytes: usize,
    exhausted: bool,
    // cel 0.15 propagates and clones UndeclaredReference's Arc without
    // rebuilding it. This one request-local identity is transport, never a
    // missing author symbol and never a diagnostic string to inspect/render.
    sentinel: Arc<String>,
}
impl HostFailures {
    fn error(&self, error: DataError) -> ExecutionError {
        let bytes = serde_json::to_vec(&(error.description(), error.details()))
            .expect("typed host errors serialize")
            .len();
        let mut state = self.0.lock().expect("evaluation-local host error lock");
        if state.errors.len() >= MAX_HOST_FAILURES
            || bytes > MAX_HOST_FAILURE_BYTES.saturating_sub(state.bytes)
        {
            // Reaching this explicit admission boundary is itself a host
            // budget failure. Earlier original diagnostics remain available.
            state.exhausted = true;
        } else {
            state.bytes += bytes;
            state.errors.push(error);
        }
        ExecutionError::UndeclaredReference(state.sentinel.clone())
    }
    fn take(&self) -> HostFailureState {
        std::mem::take(&mut *self.0.lock().expect("evaluation-local host error lock"))
    }
}

impl HostFailureState {
    fn owns_transport(&self, error: &ExecutionError) -> bool {
        matches!(error, ExecutionError::UndeclaredReference(identity) if Arc::ptr_eq(identity, &self.sentinel))
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct QueryScope {
    pub directory: Option<String>,
    #[serde(default = "yes")]
    pub descendants: bool,
    #[serde(default = "live")]
    pub lifecycle: String,
}
impl Default for QueryScope {
    fn default() -> Self {
        Self {
            directory: None,
            descendants: true,
            lifecycle: live(),
        }
    }
}
fn yes() -> bool {
    true
}
fn live() -> String {
    "live".into()
}
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct QueryColumn {
    pub name: String,
    pub expr: String,
}
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct QueryOrder {
    pub expr: String,
    #[serde(default)]
    pub descending: bool,
    #[serde(default = "last")]
    pub nulls: String,
}
fn last() -> String {
    "last".into()
}
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct QueryUnnest {
    pub array: String,
    pub binding: String,
}
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct QueryAggregate {
    pub name: String,
    pub op: String,
    pub expr: Option<String>,
}
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct QueryGroup {
    pub keys: Vec<QueryColumn>,
    pub aggregates: Vec<QueryAggregate>,
}
impl QueryGroup {
    pub(crate) fn validate_output_names(&self) -> Result<()> {
        let mut seen = BTreeSet::new();
        for name in self
            .keys
            .iter()
            .map(|k| &k.name)
            .chain(self.aggregates.iter().map(|a| &a.name))
        {
            if name.is_empty() || !seen.insert(name) {
                return Err(DataError::new(
                    UiMessage::error_data_query_advanced_duplicate_group_column(),
                ));
            }
        }
        Ok(())
    }
}
#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct QueryPlan {
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub parameters: Vec<QueryParameter>,
    #[serde(default)]
    pub scope: QueryScope,
    #[serde(default)]
    pub types: Vec<String>,
    pub r#where: Option<QueryPredicate>,
    #[serde(default)]
    pub select: Vec<QueryColumn>,
    #[serde(default)]
    pub order: Vec<QueryOrder>,
    pub take: Option<usize>,
    pub group: Option<QueryGroup>,
    pub unnest: Option<QueryUnnest>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub advanced: Option<QueryAdvanced>,
}
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FrozenNote {
    /// Physical timestamps captured by Core. Input JSON cannot supply them.
    #[serde(skip)]
    pub file_created: Option<std::time::SystemTime>,
    #[serde(skip)]
    pub file_modified: Option<std::time::SystemTime>,
    pub entity_key: String,
    pub path: String,
    pub source: String,
    pub revision: String,
    pub lifecycle: String,
    pub title: Option<String>,
    pub body: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub products: Option<NoteProducts>,
    /// Trusted in-process field producer only; wire JSON cannot install this.
    /// Values are keyed by canonical FieldId, never author keys or source ranges.
    #[serde(skip)]
    pub authorized_fields: Option<BTreeMap<String, Cell>>,
}
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct NoteProducts {
    pub compile_identity: String,
    pub target: String,
    pub title: Cell,
    pub body: Cell,
    pub headings: Cell,
}

/// Trusted producer metadata. Wire JSON cannot install this capability; the
/// hosted adapter authorizes identity/types products and relation read effects.
#[derive(Debug, Clone, Default)]
pub struct AuthorizedQueryMetadata {
    pub identity: Option<String>,
    pub types: Option<Vec<String>>,
    pub resolved_types: Vec<String>,
}

pub(crate) fn query_projection(
    note: &FrozenNote,
    schema: &Schema,
    metadata: &BTreeMap<String, AuthorizedQueryMetadata>,
) -> NoteProjection {
    let Some(fields) = &note.authorized_fields else {
        return project(&note.source, schema);
    };
    let qualified = metadata.get(&note.entity_key);
    NoteProjection {
        qualification: "qualified".into(),
        id: None,
        types: qualified.and_then(|m| m.types.clone()).unwrap_or_default(),
        resolved_types: qualified
            .map(|m| m.resolved_types.clone())
            .unwrap_or_default(),
        fields: schema
            .fields
            .iter()
            .map(|f| FieldProjection {
                field_id: f.id.clone(),
                key: f.key.clone(),
                cell: fields.get(&f.id).cloned().unwrap_or(Cell::Unavailable {
                    kind: crate::DataErrorKind::Unavailable,
                    diagnostics: Vec::new(),
                    reason:
                        weftext_messages::UiMessage::error_data_query_authorized_field_unavailable()
                            .into(),
                }),
                source_range: None,
                raw: None,
                writable: false,
                required: false,
                unbound: vec![],
            })
            .collect(),
        unknown_fields: vec![],
        diagnostics: vec![],
        budget_exhausted: fields.values().any(Cell::is_native_budget),
    }
}

pub(crate) fn query_note_bytes(
    note: &FrozenNote,
    metadata: &BTreeMap<String, AuthorizedQueryMetadata>,
) -> Result<usize> {
    let mut bytes = if let Some(fields) = &note.authorized_fields {
        serde_json::to_vec(fields)?.len()
    } else {
        note.source.len()
    };
    if let Some(products) = &note.products {
        bytes = bytes.saturating_add(serde_json::to_vec(products)?.len());
    }
    if let Some(metadata) = metadata.get(&note.entity_key) {
        bytes = bytes.saturating_add(metadata.identity.as_ref().map_or(0, String::len));
        for name in metadata
            .types
            .iter()
            .flatten()
            .chain(&metadata.resolved_types)
        {
            bytes = bytes.saturating_add(name.len());
        }
    }
    Ok(bytes)
}
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FrozenQueryInput {
    pub cut_id: String,
    pub schema_revision: String,
    pub coverage: String,
    pub freshness: String,
    pub notes: Vec<FrozenNote>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub advanced: Option<FrozenAdvancedInput>,
}

/// Immutable input established by Core, never a registry fetched by CEL.
#[derive(Debug, Clone)]
pub struct FrozenTagStructure {
    pub workspace_id: String,
    pub document: Arc<TagDocument>,
    pub forest: Arc<TagForest>,
}
impl FrozenTagStructure {
    pub fn retained_bytes(&self) -> usize {
        self.document
            .tags
            .iter()
            .fold(self.workspace_id.len(), |bytes, tag| {
                bytes
                    .saturating_add(256)
                    .saturating_add(tag.tag_id.len().saturating_mul(2))
                    .saturating_add(tag.display_name.len())
                    .saturating_add(tag.parent_tag_id.as_ref().map_or(0, String::len))
            })
    }
    pub fn new(workspace_id: String, document: TagDocument) -> Result<Self> {
        uuid::Uuid::parse_str(&workspace_id).map_err(|_| {
            DataError::new(
                weftext_messages::UiMessage::error_data_query_invalid_tag_structure_workspace(),
            )
        })?;
        let forest = document.forest()?;
        Ok(Self {
            workspace_id,
            document: Arc::new(document),
            forest: Arc::new(forest),
        })
    }
    fn parts(reference: &str) -> Result<(&str, &str)> {
        let (workspace, id) = reference
            .strip_prefix("weftext-tag://")
            .and_then(|s| s.split_once('/'))
            .ok_or_else(|| {
                DataError::new(
                    weftext_messages::UiMessage::error_data_query_typed_tag_ref_required(),
                )
            })?;
        if uuid::Uuid::parse_str(workspace).is_err() || uuid::Uuid::parse_str(id).is_err() {
            return Err(DataError::new(
                weftext_messages::UiMessage::error_data_query_invalid_tag_ref_identity(),
            ));
        }
        Ok((workspace, id))
    }
    pub(crate) fn validate_root<'a>(&self, reference: &'a str) -> Result<&'a str> {
        let (workspace, id) = Self::parts(reference)?;
        if workspace != self.workspace_id || !self.forest.contains(id) {
            return Err(DataError::unavailable(
                weftext_messages::UiMessage::error_data_query_tag_root_unavailable_in_frozen_qualified_tree(),
            ));
        }
        Ok(id)
    }
    fn in_subtree(&self, candidate: &str, root: &str) -> Result<bool> {
        let root = self.validate_root(root)?;
        let (workspace, candidate) = Self::parts(candidate)?;
        if workspace != self.workspace_id {
            return Ok(false);
        }
        self.forest.in_subtree(candidate, root)
    }
}
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct QueryRow {
    pub key: String,
    pub entity_key: Option<String>,
    pub path: Option<String>,
    pub revision: Option<String>,
    pub cells: BTreeMap<String, Cell>,
    pub read_only: bool,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub lifecycle: Option<String>,
}
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct QueryResult {
    pub cut_id: String,
    pub schema_revision: String,
    pub rows: Vec<QueryRow>,
    pub coverage: String,
    pub freshness: String,
    pub diagnostics: Vec<ErrorDescription>,
    pub total_known: usize,
    pub limited: bool,
    pub aggregate_exact: bool,
    pub runtime: String,
    pub terminal_schema: BTreeMap<String, QueryValueType>,
}
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct QueryBudget {
    pub max_steps: u64,
    pub max_rows: usize,
    pub max_source_bytes: usize,
}
impl Default for QueryBudget {
    fn default() -> Self {
        Self {
            max_steps: 1_000_000,
            max_rows: 100_000,
            max_source_bytes: 32 * 1024 * 1024,
        }
    }
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(tag = "kind", content = "value", rename_all = "camelCase")]
pub enum QueryValueType {
    Scalar(String),
    List(Box<QType>),
    Record(BTreeMap<String, QType>),
    Map(Box<QType>),
    Union(Vec<QType>),
    Any,
}
pub(crate) type QType = QueryValueType;
pub(crate) fn scalar(s: &str) -> QType {
    QType::Scalar(s.into())
}
pub(crate) fn shape_type(schema: &Schema, s: &Shape) -> QType {
    match schema.resolve(s) {
        Shape::Scalar { semantic } => scalar(match semantic.as_str() {
            "nonempty_text" | "phone" | "email" | "identifier" | "doi" | "url" | "language_tag"
            | "citation_key" | "config_revision" => "text",
            s => s,
        }),
        Shape::Enum { .. } => scalar("text"),
        Shape::List { items, .. } => QType::List(Box::new(shape_type(schema, items))),
        Shape::Record { members, .. } => QType::Record(
            members
                .iter()
                .map(|(k, m)| (k.clone(), shape_type(schema, &m.shape)))
                .collect(),
        ),
        Shape::Union { variants, .. } => {
            QType::Union(variants.iter().map(|v| shape_type(schema, v)).collect())
        }
        _ => unreachable!(),
    }
}
pub(crate) fn compatible(a: &QType, b: &QType) -> bool {
    a == b
        || matches!(a, QType::Any)
        || matches!(b, QType::Any)
        || match (a, b) {
            (QType::Union(v), b) => v.iter().any(|a| compatible(a, b)),
            (a, QType::Union(v)) => v.iter().any(|b| compatible(a, b)),
            (QType::List(a), QType::List(b)) => compatible(a, b),
            _ => false,
        }
}
pub(crate) fn symbols(schema: &Schema) -> Result<BTreeMap<String, QType>> {
    let mut map = BTreeMap::from([
        ("self".into(), scalar("node_ref")),
        ("title".into(), scalar("text")),
        ("body".into(), scalar("text")),
        ("fileCreated".into(), scalar("instant")),
        ("fileModified".into(), scalar("instant")),
        ("types".into(), QType::List(Box::new(scalar("text")))),
        (
            "headings".into(),
            QType::List(Box::new(QType::Record(BTreeMap::from([
                ("level".into(), scalar("int")),
                ("text".into(), scalar("text")),
                ("generated".into(), scalar("bool")),
                ("displayAssociation".into(), scalar("text")),
            ])))),
        ),
    ]);
    for f in &schema.fields {
        if map
            .insert(f.key.clone(), shape_type(schema, &f.shape))
            .is_some()
        {
            return Err(DataError::new(
                weftext_messages::UiMessage::error_data_query_schema_field_conflicts_with_reserved_query_product(),
            ));
        }
    }
    Ok(map)
}
pub(crate) fn literal_text(e: &IdedExpr) -> Option<String> {
    match &e.expr {
        Expr::Literal(LiteralValue::String(s)) => Some(s.inner().to_string()),
        _ => None,
    }
}
fn endpoint_type(ty: &QType, schema: &Schema) -> bool {
    match ty {
        QType::Union(types) => {
            !types.is_empty() && types.iter().all(|ty| endpoint_type(ty, schema))
        }
        QType::Scalar(name) => matches!(name.as_str(), "date" | "instant"),
        QType::Record(_) => schema
            .definitions
            .get("CalendarDate")
            .is_some_and(|date| &shape_type(schema, date) == ty),
        _ => false,
    }
}

fn field_name(e: &IdedExpr, schema: &Schema) -> Option<String> {
    match &e.expr {
        Expr::Ident(n) if matches!(n.as_str(), "fileModified" | "fileCreated") => Some(n.clone()),
        Expr::Ident(n) => schema
            .fields
            .iter()
            .find(|f| &f.key == n)
            .map(|f| f.key.clone()),
        Expr::Call(c) if c.func_name == "field" && c.target.is_none() && c.args.len() == 1 => {
            let id = literal_text(&c.args[0])?;
            schema
                .fields
                .iter()
                .find(|f| f.id == id)
                .map(|f| f.key.clone())
        }
        _ => None,
    }
}
fn typecheck(
    e: &IdedExpr,
    schema: &Schema,
    vars: &BTreeMap<String, QType>,
    depth: usize,
) -> Result<QType> {
    if depth > 64 {
        return Err(DataError::budget(
            weftext_messages::UiMessage::error_data_query_cel_nesting_budget_exceeded(),
        ));
    }
    let child = |e: &IdedExpr| typecheck(e, schema, vars, depth + 1);
    Ok(match &e.expr {
        Expr::Literal(l) => match l {
            LiteralValue::Boolean(_) => scalar("bool"),
            LiteralValue::Double(v) => {
                if !v.into_inner().is_finite() {
                    return Err(DataError::new(
                        weftext_messages::UiMessage::error_data_query_nonfinite_float_literal(),
                    ));
                }
                scalar("float")
            }
            LiteralValue::Int(_) => scalar("int"),
            LiteralValue::String(_) => scalar("text"),
            LiteralValue::Null => scalar("none"),
            _ => {
                return Err(DataError::new(
                    weftext_messages::UiMessage::error_data_query_uint_and_bytes_excluded(),
                ));
            }
        },
        Expr::Ident(n) => vars.get(n).cloned().ok_or_else(|| {
            DataError::new(
                weftext_messages::UiMessage::error_data_query_unknown_cel_symbol(
                    weftext_messages::params::ErrorDataQueryUnknownCelSymbol {
                        symbol: (n).to_string(),
                    },
                ),
            )
        })?,
        Expr::Select(s) => {
            let t = child(&s.operand)?;
            let member = |t: &QType| match t {
                QType::Record(m) => m.get(&s.field).cloned(),
                QType::Map(v) => Some(*v.clone()),
                _ => None,
            };
            let result = member(&t)
                .or_else(|| {
                    if let QType::Union(v) = &t {
                        let found: Vec<_> = v.iter().filter_map(member).collect();
                        if found.is_empty() {
                            None
                        } else {
                            Some(QType::Union(found))
                        }
                    } else {
                        None
                    }
                })
                .ok_or_else(|| {
                    DataError::new(
                        weftext_messages::UiMessage::error_data_query_unknown_typed_record_member(
                            weftext_messages::params::ErrorDataQueryUnknownTypedRecordMember {
                                member_name: (s.field).to_string(),
                            },
                        ),
                    )
                })?;
            if s.test { scalar("bool") } else { result }
        }
        Expr::List(l) => {
            let types = l.elements.iter().map(child).collect::<Result<Vec<_>>>()?;
            let item = types.first().cloned().unwrap_or(QType::Any);
            if types.iter().any(|t| !compatible(t, &item)) {
                return Err(DataError::new(
                    weftext_messages::UiMessage::error_data_query_list_item_types_disagree(),
                ));
            }
            QType::List(Box::new(item))
        }
        Expr::Map(m) => {
            let mut members = BTreeMap::new();
            for entry in &m.entries {
                let EntryExpr::MapEntry(v) = &entry.expr else {
                    return Err(DataError::new(
                        weftext_messages::UiMessage::error_data_query_struct_values_excluded(),
                    ));
                };
                let k = literal_text(&v.key).ok_or_else(|| {
                    DataError::new(
                        weftext_messages::UiMessage::error_data_query_query_record_requires_string_keys(),
                    )
                })?;
                if members.insert(k, child(&v.value)?).is_some() {
                    return Err(DataError::new(
                        weftext_messages::UiMessage::error_data_query_duplicate_cel_record_member(),
                    ));
                }
            }
            if members.is_empty() {
                QType::Map(Box::new(QType::Any))
            } else {
                QType::Record(members)
            }
        }
        Expr::Comprehension(c) => {
            let iter = child(&c.iter_range)?;
            let item = match iter {
                QType::List(t) => *t,
                QType::Record(_) | QType::Map(_) => scalar("text"),
                _ => return Err(DataError::new(weftext_messages::UiMessage::error_data_query_comprehension_requires_typed_collection())),
            };
            let mut inner = vars.clone();
            inner.insert(c.iter_var.clone(), item.clone());
            if let Some(n) = &c.iter_var2 {
                inner.insert(n.clone(), item);
            }
            let initial = child(&c.accu_init)?;
            inner.insert(c.accu_var.clone(), initial.clone());
            typecheck(&c.loop_cond, schema, &inner, depth + 1)?;
            let step = typecheck(&c.loop_step, schema, &inner, depth + 1)?;
            inner.insert(c.accu_var.clone(), step);
            typecheck(&c.result, schema, &inner, depth + 1)?
        }
        Expr::Call(c) => {
            if c.func_name == "field" {
                let name = field_name(e, schema)
                    .ok_or_else(|| DataError::new(weftext_messages::UiMessage::error_data_query_field_requires_existing_literal_field_id()))?;
                return vars.get(&name).cloned().ok_or_else(|| {
                    DataError::unavailable(weftext_messages::UiMessage::error_data_query_field_unavailable_in_expression_scope())
                });
            }
            if matches!(
                c.func_name.as_str(),
                "isAbsent" | "isNull" | "isInvalid" | "isUnavailable"
            ) {
                if c.target.is_some()
                    || c.args.len() != 1
                    || field_name(&c.args[0], schema).is_none()
                {
                    return Err(DataError::new(
                        weftext_messages::UiMessage::error_data_query_cell_predicate_requires_direct_field(),
                    ));
                }
                return Ok(scalar("bool"));
            }
            if let Some(constructor) = TypedConstructor::named(&c.func_name) {
                if c.target.is_some() || c.args.len() != 1 || literal_text(&c.args[0]).is_none() {
                    return Err(DataError::new(
                        weftext_messages::UiMessage::error_data_query_typed_constructor_requires_literal_string(),
                    ));
                }
                constructor.value(literal_text(&c.args[0]).unwrap())?;
                return Ok(scalar(constructor.semantic));
            }
            let mut args = vec![];
            if let Some(t) = &c.target {
                args.push(child(t)?);
            }
            args.extend(c.args.iter().map(child).collect::<Result<Vec<_>>>()?);
            match c.func_name.as_str() {
                "tagInSubtree" => {
                    fn tag_ref(t: &QType) -> bool {
                        match t {
                            QType::Scalar(s) => s == "tag_ref",
                            QType::Union(v) => !v.is_empty() && v.iter().all(tag_ref),
                            _ => false,
                        }
                    }
                    if c.target.is_some() || args.len() != 2 || args.iter().any(|t| !tag_ref(t)) {
                        return Err(DataError::new(
                            weftext_messages::UiMessage::error_data_query_tag_in_subtree_requires_two_tag_refs(),
                        ));
                    }
                    let root = &c.args[1].expr;
                    if matches!(root, Expr::Ident(name) if name.starts_with("@weftext_local_") || schema.field(name).is_some())
                    {
                        return Err(DataError::new(
                            weftext_messages::UiMessage::error_data_query_tag_root_depends_on_row_or_lexical_local(),
                        ));
                    }
                    if !matches!(root, Expr::Ident(_))
                        && !matches!(root, Expr::Call(c) if c.func_name == "tagRef")
                    {
                        return Err(DataError::new(
                            weftext_messages::UiMessage::error_data_query_tag_root_requires_literal_or_frozen_parameter(),
                        ));
                    }
                    scalar("bool")
                }
                "_&&_" | "_||_" => {
                    if args.len() != 2 || args.iter().any(|v| !compatible(v, &scalar("bool"))) {
                        return Err(DataError::new(
                            weftext_messages::UiMessage::error_data_query_logical_operands_require_bool(),
                        ));
                    }
                    scalar("bool")
                }
                "!_" | "@not_strictly_false" => {
                    if args.len() != 1 || !compatible(&args[0], &scalar("bool")) {
                        return Err(DataError::new(
                            weftext_messages::UiMessage::error_data_query_boolean_operand_required(
                            ),
                        ));
                    }
                    scalar("bool")
                }
                "_?_:_" => {
                    if args.len() != 3
                        || !compatible(&args[0], &scalar("bool"))
                        || !compatible(&args[1], &args[2])
                    {
                        return Err(DataError::new(weftext_messages::UiMessage::error_data_query_conditional_branches_or_types_disagree()));
                    }
                    if matches!(args[1], QType::Any) {
                        args[2].clone()
                    } else {
                        args[1].clone()
                    }
                }
                "_==_" | "_!=_" | "_<_" | "_<=_" | "_>_" | "_>=_" => {
                    if args.len() != 2 || !compatible(&args[0], &args[1]) {
                        return Err(DataError::new(
                            weftext_messages::UiMessage::error_data_query_implicit_scalar_numeric_date_conversion_forbidden(),
                        ));
                    }
                    scalar("bool")
                }
                "_+_" | "_-_" | "_*_" | "_/_" | "_%_" => {
                    if args.len() != 2 || !compatible(&args[0], &args[1]) {
                        return Err(DataError::new(
                            weftext_messages::UiMessage::error_data_query_arithmetic_types_disagree(
                            ),
                        ));
                    }
                    if let (QType::List(a), QType::List(b)) = (&args[0], &args[1]) {
                        QType::List(if matches!(a.as_ref(), QType::Any) {
                            b.clone()
                        } else {
                            a.clone()
                        })
                    } else {
                        args[0].clone()
                    }
                }
                "-_" => {
                    if args.len() != 1
                        || !matches!(args[0],QType::Scalar(ref s)if s=="int"||s=="float")
                    {
                        return Err(DataError::new(
                            weftext_messages::UiMessage::error_data_query_unary_operand_requires_number(),
                        ));
                    }
                    args[0].clone()
                }
                "_[_]" => {
                    if args.len() != 2 {
                        return Err(DataError::new(
                            weftext_messages::UiMessage::error_data_query_index_arity_mismatch(),
                        ));
                    }
                    match &args[0] {
                        QType::List(a) if compatible(&args[1], &scalar("int")) => *a.clone(),
                        QType::Map(v) => *v.clone(),
                        QType::Record(m) => {
                            let key = c.args.last().and_then(literal_text).ok_or_else(|| {
                                DataError::new(weftext_messages::UiMessage::error_data_query_typed_record_index_requires_literal_key())
                            })?;
                            m.get(&key).cloned().ok_or_else(|| {
                                DataError::new(
                                    weftext_messages::UiMessage::error_data_query_unknown_record_key(),
                                )
                            })?
                        }
                        _ => {
                            return Err(DataError::new(
                                weftext_messages::UiMessage::error_data_query_index_type_mismatch(),
                            ));
                        }
                    }
                }
                "_in_" => {
                    if args.len() != 2 {
                        return Err(DataError::new(
                            weftext_messages::UiMessage::error_data_query_in_arity_mismatch(),
                        ));
                    }
                    let valid = match &args[1] {
                        QType::List(item) => compatible(&args[0], item),
                        QType::Record(_) | QType::Map(_) => compatible(&args[0], &scalar("text")),
                        _ => false,
                    };
                    if !valid {
                        return Err(DataError::new(
                            weftext_messages::UiMessage::error_data_query_in_operand_type_mismatch(
                            ),
                        ));
                    }
                    scalar("bool")
                }
                "size" => {
                    if args.len() != 1
                        || !(matches!(args[0], QType::List(_) | QType::Record(_) | QType::Map(_))
                            || args[0] == scalar("text"))
                    {
                        return Err(DataError::new(weftext_messages::UiMessage::error_data_query_size_requires_string_list_or_record()));
                    }
                    scalar("int")
                }
                "contains" | "startsWith" | "endsWith" => {
                    if args.len() != 2 || args.iter().any(|v| !compatible(v, &scalar("text"))) {
                        return Err(DataError::new(weftext_messages::UiMessage::error_data_query_string_predicate_requires_text()));
                    }
                    scalar("bool")
                }
                "calendarDayBound" => {
                    let valid = args.len() == 3
                        && c.target.is_none()
                        && endpoint_type(&args[0], schema)
                        && literal_text(&c.args[1])
                            .is_some_and(|zone| zone.parse::<chrono_tz::Tz>().is_ok())
                        && matches!(literal_text(&c.args[2]).as_deref(), Some("first" | "last"));
                    if !valid {
                        return Err(DataError::new(
                            UiMessage::error_data_query_calendar_bound_arguments(),
                        ));
                    }
                    scalar("date")
                }
                "textMatch" => {
                    if c.target.is_some()
                        || args.len() != 3
                        || !args.iter().all(|value| compatible(value, &scalar("text")))
                        || !literal_text(&c.args[2])
                            .as_deref()
                            .is_some_and(text_index::valid_mode)
                    {
                        return Err(DataError::new(
                            UiMessage::error_data_query_text_index_arguments(),
                        ));
                    }
                    scalar("bool")
                }
                "expandRecurrence" => {
                    if c.target.is_some() || args.len() != 3 {
                        return Err(DataError::new(
                            weftext_messages::UiMessage::error_data_query_recurrence_expansion_inputs_required(),
                        ));
                    }
                    if !schema
                        .providers
                        .iter()
                        .any(|p| p.implementation.id == "weftext.temporal.rules.v2")
                    {
                        return Err(DataError::new(
                            weftext_messages::UiMessage::error_data_query_temporal_provider_absent_from_baseline(),
                        ));
                    }
                    recurrence_result_type()
                }
                "containsDate" | "rangeOverlap" | "compareTemporal" => {
                    if c.target.is_some() || args.len() != 2 {
                        return Err(DataError::new(
                            weftext_messages::UiMessage::error_data_query_temporal_provider_requires_two_inputs(),
                        ));
                    }
                    if !schema
                        .providers
                        .iter()
                        .any(|p| p.implementation.id == "weftext.temporal.rules.v2")
                    {
                        return Err(DataError::new(
                            weftext_messages::UiMessage::error_data_query_temporal_provider_absent_from_baseline(),
                        ));
                    }
                    if c.func_name == "compareTemporal" {
                        scalar("int")
                    } else {
                        scalar("bool")
                    }
                }
                "nextCivilDay" | "rangeDuration" | "duringDuration" | "periodBounds" => {
                    if c.target.is_some() || args.len() != 1 {
                        return Err(DataError::new(
                            weftext_messages::UiMessage::error_data_query_temporal_provider_requires_one_input(),
                        ));
                    }
                    if !schema
                        .providers
                        .iter()
                        .any(|p| p.implementation.id == "weftext.temporal.rules.v2")
                    {
                        return Err(DataError::new(
                            weftext_messages::UiMessage::error_data_query_temporal_provider_absent_from_baseline(),
                        ));
                    }
                    if c.func_name == "nextCivilDay" {
                        scalar("date")
                    } else if c.func_name == "periodBounds" {
                        QType::Record(BTreeMap::from([
                            ("start".into(), scalar("date")),
                            ("end_exclusive".into(), scalar("date")),
                        ]))
                    } else {
                        duration_result_type()
                    }
                }
                _ => {
                    return Err(DataError::new(weftext_messages::UiMessage::error_data_query_function_not_registered_in_cel_profile(weftext_messages::params::ErrorDataQueryFunctionNotRegisteredInCelProfile {function_name: (c.func_name).to_string()})));
                }
            }
        }
        _ => {
            return Err(DataError::new(
                weftext_messages::UiMessage::error_data_query_dynamic_and_struct_syntax_excluded(),
            ));
        }
    })
}
pub(crate) struct Compiled {
    ast: IdedExpr,
    prepared: PreparedExpression,
    pub(crate) ty: QType,
    vars: BTreeMap<String, QType>,
}
type GroupBucket = (Vec<Cell>, Vec<Vec<Option<Cell>>>);
pub(crate) fn compile(
    expr: &str,
    schema: &Schema,
    vars: &BTreeMap<String, QType>,
) -> Result<Compiled> {
    if expr.len() > 16384 {
        return Err(DataError::budget(
            weftext_messages::UiMessage::error_data_query_cel_source_budget_exceeded(),
        ));
    }
    let p = parse_cel(expr)?;
    let mut ast = p.expression().clone();
    alpha_rename(&mut ast, &BTreeMap::new(), &mut 0);
    let ty = typecheck(&ast, schema, vars, 0)?;
    Ok(Compiled {
        prepared: PreparedExpression::new(&ast, schema)?,
        ast,
        ty,
        vars: vars.clone(),
    })
}

fn parse_cel(expr: &str) -> Result<Program> {
    Program::compile(expr).map_err(|error| {
        DataError::new(UiMessage::error_data_query_cel_syntax_invalid())
            .diagnostic(DiagnosticOrigin::Dependency, error.to_string())
    })
}
pub(crate) fn alpha_rename(
    ast: &mut IdedExpr,
    names: &BTreeMap<String, String>,
    counter: &mut usize,
) {
    match &mut ast.expr {
        Expr::Ident(name) => {
            if let Some(mapped) = names.get(name) {
                *name = mapped.clone();
            }
        }
        Expr::Comprehension(c) => {
            alpha_rename(&mut c.iter_range, names, counter);
            alpha_rename(&mut c.accu_init, names, counter);
            let mut local = names.clone();
            let mut rename = |name: &mut String| {
                let mapped = format!("@weftext_local_{}", *counter);
                *counter += 1;
                local.insert(name.clone(), mapped.clone());
                *name = mapped;
            };
            rename(&mut c.iter_var);
            if let Some(name) = &mut c.iter_var2 {
                rename(name);
            }
            rename(&mut c.accu_var);
            for e in [&mut c.loop_cond, &mut c.loop_step, &mut c.result] {
                alpha_rename(e, &local, counter);
            }
        }
        _ => {
            let _ = visit_children_mut(ast, |e| {
                alpha_rename(e, names, counter);
                Ok(())
            });
        }
    }
}

#[derive(Debug)]
struct ExactAtom {
    value: NativeValue,
    semantic: String,
    ty: CelType,
    failures: HostFailures,
}
impl ExactAtom {
    fn new(value: NativeValue, semantic: &str, failures: &HostFailures) -> Self {
        Self {
            value,
            semantic: semantic.into(),
            ty: CelType::new_opaque_type(format!("weftext.{semantic}")),
            failures: failures.clone(),
        }
    }
}
impl Clone for ExactAtom {
    fn clone(&self) -> Self {
        Self::new(self.value.clone(), &self.semantic, &self.failures)
    }
}
impl StaticVal for ExactAtom {}
impl Val for ExactAtom {
    fn get_type(&self) -> &CelType {
        &self.ty
    }
    fn cel_type() -> &'static CelType {
        panic!("ExactAtom type varies with schema semantic")
    }
    fn clone_as_boxed<'v>(&self) -> Box<dyn Val + 'v> {
        Box::new(self.clone())
    }
    fn as_any(&self) -> Option<&dyn Any> {
        Some(self)
    }
    fn as_comparer(&self) -> Option<&dyn Comparer> {
        Some(self)
    }
    fn equals(&self, other: &dyn Val) -> bool {
        other.downcast_ref::<Self>().is_some_and(|v| {
            self.semantic == v.semantic && self.compare(other) == Ok(Ordering::Equal)
        })
    }
}
impl Comparer for ExactAtom {
    fn compare(&self, rhs: &dyn Val) -> std::result::Result<Ordering, ExecutionError> {
        let other = rhs
            .downcast_ref::<Self>()
            .filter(|o| o.semantic == self.semantic)
            .ok_or_else(|| {
                self.failures.error(DataError::new(
                    UiMessage::error_data_query_exact_comparison_type_mismatch(
                        weftext_messages::params::ErrorDataQueryExactComparisonTypeMismatch {
                            actual: rhs.get_type().name().into(),
                            expected: self.ty.name().into(),
                        },
                    ),
                ))
            })?;
        let result = match self.semantic.as_str() {
            "exact_decimal" | "exact_seconds" => self
                .value
                .text()
                .zip(other.value.text())
                .and_then(|(a, b)| ExactDecimal::parse(a).ok().zip(ExactDecimal::parse(b).ok()))
                .map(|(a, b)| a.compare(&b)),
            "instant" => self
                .value
                .text()
                .zip(other.value.text())
                .and_then(|(a, b)| ExactInstant::parse(a).ok().zip(ExactInstant::parse(b).ok()))
                .map(|(a, b)| a.compare(&b)),
            "node_ref" | "resource_ref" | "tag_ref" => self
                .value
                .text()
                .zip(other.value.text())
                .map(|(a, b)| a.cmp(b)),
            _ => compare_native(&self.value, &other.value).ok(),
        };
        result.ok_or_else(|| {
            self.failures.error(DataError::unavailable(
                UiMessage::error_data_query_exact_comparison_unavailable(),
            ))
        })
    }
}
/// Authored iteration order with keyed access for lookup and map equality.
#[derive(Debug, Clone)]
struct OrderedRecord {
    members: Arc<IndexMap<RecordKey, Box<dyn Val>>>,
}

#[derive(Debug, Clone, PartialEq, Eq, Hash)]
struct RecordKey(CelString<'static>);

impl std::borrow::Borrow<str> for RecordKey {
    fn borrow(&self) -> &str {
        self.0.inner()
    }
}
struct OrderedRecordConstructor {
    schema: Arc<Schema>,
    failures: HostFailures,
}
impl cel::extractors::IntoFunction<OrderedRecordConstructor> for OrderedRecordConstructor {
    fn into_function(
        self,
    ) -> Box<
        dyn for<'c, 'v> Fn(
                &mut cel::FunctionContext<'c, 'v>,
            ) -> std::result::Result<CowVal<'c, 'v>, ExecutionError>
            + Send
            + Sync,
    > {
        fn owned(
            value: &dyn Val,
            schema: &Schema,
            failures: &HostFailures,
        ) -> Result<Box<dyn Val>> {
            if let Some(atom) = value.downcast_ref::<ExactAtom>() {
                return Ok(Box::new(atom.clone()));
            }
            if let Some(record) = value.downcast_ref::<OrderedRecord>() {
                return Ok(Box::new(record.clone()));
            }
            if let BuiltinRef::List(list) = value.as_builtin() {
                return Ok(Box::new(CelList::from(
                    list.inner()
                        .iter()
                        .map(|v| owned(v.as_ref(), schema, failures))
                        .collect::<Result<Vec<_>>>()?,
                )));
            }
            Ok(to_cel(&from_cel(value)?, schema, None, failures))
        }
        Box::new(move |context| {
            if !context.args.len().is_multiple_of(2) {
                return Err(self.failures.error(DataError::new(
                    UiMessage::error_data_query_record_constructor_invalid(),
                )));
            }
            let mut members = IndexMap::with_capacity(context.args.len() / 2);
            for pair in context.args.as_chunks::<2>().0 {
                let BuiltinRef::String(key) = pair[0].as_builtin() else {
                    return Err(self.failures.error(DataError::new(
                        UiMessage::error_data_query_record_key_text_required(),
                    )));
                };
                members.insert(
                    RecordKey(CelString::from(key.inner().to_string())),
                    owned(pair[1].as_ref(), &self.schema, &self.failures)
                        .map_err(|error| self.failures.error(error))?,
                );
            }
            Ok(CowVal::Owned(Box::new(OrderedRecord {
                members: Arc::new(members),
            })))
        })
    }
}
impl StaticVal for OrderedRecord {}
impl Val for OrderedRecord {
    fn get_type(&self) -> &CelType {
        &cel::common::types::MAP_TYPE
    }
    fn cel_type() -> &'static CelType {
        &cel::common::types::MAP_TYPE
    }
    fn clone_as_boxed<'v>(&self) -> Box<dyn Val + 'v> {
        Box::new(self.clone())
    }
    fn as_any(&self) -> Option<&dyn Any> {
        Some(self)
    }
    fn as_indexer<'b, 'v>(&'b self) -> Option<&'b (dyn Indexer + 'v)>
    where
        Self: 'v,
    {
        Some(self)
    }
    fn as_iterable<'b, 'v>(&'b self) -> Option<&'b (dyn Iterable + 'v)>
    where
        Self: 'v,
    {
        Some(self)
    }
    fn as_sizer(&self) -> Option<&dyn Sizer> {
        Some(self)
    }
    fn as_container(&self) -> Option<&dyn Container> {
        Some(self)
    }
    fn equals(&self, other: &dyn Val) -> bool {
        other.downcast_ref::<Self>().is_some_and(|o| {
            self.members.len() == o.members.len()
                && self
                    .members
                    .iter()
                    .all(|(k, v)| o.members.get(k).is_some_and(|ov| v.equals(ov.as_ref())))
        })
    }
}
impl Indexer for OrderedRecord {
    fn get<'b, 'v>(&'b self, key: &dyn Val) -> std::result::Result<CowVal<'b, 'v>, ExecutionError>
    where
        Self: 'v,
    {
        let BuiltinRef::String(s) = key.as_builtin() else {
            return Err(ExecutionError::UnexpectedType {
                got: key.get_type().name().into(),
                want: "string".into(),
            });
        };
        self.members
            .get(s.inner())
            .map(|v| CowVal::Borrowed(v.as_ref()))
            .ok_or_else(|| ExecutionError::NoSuchKey(Arc::new(s.inner().to_string())))
    }
    fn steal<'v>(
        self: Box<Self>,
        key: &dyn Val,
    ) -> std::result::Result<Box<dyn Val + 'v>, ExecutionError>
    where
        Self: 'v,
    {
        self.get(key).map(|v| v.clone_as_boxed())
    }
}
impl Sizer for OrderedRecord {
    fn size(&self) -> CelInt {
        CelInt::from(self.members.len() as i64)
    }
}
impl Container for OrderedRecord {
    fn contains(&self, key: &dyn Val) -> std::result::Result<bool, ExecutionError> {
        match key.as_builtin() {
            BuiltinRef::String(s) => Ok(self.members.contains_key(s.inner())),
            _ => Err(ExecutionError::UnexpectedType {
                got: key.get_type().name().into(),
                want: "string".into(),
            }),
        }
    }
}
struct RecordKeys<'a>(indexmap::map::Keys<'a, RecordKey, Box<dyn Val>>);
impl<'b, 'v> cel::common::traits::Iterator<'b, 'v> for RecordKeys<'b> {
    fn next(&mut self) -> Option<&'b (dyn Val + 'v)> {
        self.0.next().map(|key| &key.0 as &dyn Val)
    }
}
impl Iterable for OrderedRecord {
    fn iter<'b, 'v>(&'b self) -> Box<dyn cel::common::traits::Iterator<'b, 'v> + 'b>
    where
        Self: 'v,
    {
        Box::new(RecordKeys(self.members.keys()))
    }
}
fn to_cel(
    v: &NativeValue,
    schema: &Schema,
    shape: Option<&Shape>,
    failures: &HostFailures,
) -> Box<dyn Val> {
    let selected = shape.map(|s| schema.resolve(s));
    let selected = if let Some(Shape::Union {
        variants,
        discriminator,
    }) = selected
    {
        schema
            .union_variant(variants, discriminator.as_ref(), v)
            .ok()
            .map(|s| schema.resolve(s))
    } else {
        selected
    };
    if let Some(Shape::Scalar { semantic }) = selected
        && matches!(
            semantic.as_str(),
            "exact_decimal" | "exact_seconds" | "instant" | "node_ref" | "resource_ref" | "tag_ref"
        )
    {
        return Box::new(ExactAtom::new(v.clone(), semantic, failures));
    }
    match v {
        NativeValue::None => Box::new(CelNull),
        NativeValue::Text(s) => Box::new(CelString::from(s.clone())),
        NativeValue::Bool(v) => Box::new(CelBool::from(*v)),
        NativeValue::Int(s) => Box::new(CelInt::from(s.parse::<i64>().unwrap())),
        NativeValue::Float(s) => Box::new(CelDouble::from(s.parse::<f64>().unwrap())),
        NativeValue::Decimal(_) => Box::new(ExactAtom::new(v.clone(), "decimal", failures)),
        NativeValue::Date(_) => Box::new(ExactAtom::new(v.clone(), "date", failures)),
        NativeValue::Time(_) => Box::new(ExactAtom::new(v.clone(), "time", failures)),
        NativeValue::LocalDatetime(_) => {
            Box::new(ExactAtom::new(v.clone(), "local_datetime", failures))
        }
        NativeValue::Duration(_) => Box::new(ExactAtom::new(v.clone(), "duration", failures)),
        NativeValue::Array(a) => {
            let items = if let Some(Shape::List { items, .. }) = selected {
                Some(items.as_ref())
            } else {
                None
            };
            Box::new(CelList::from(
                a.iter()
                    .map(|v| to_cel(v, schema, items, failures))
                    .collect::<Vec<_>>(),
            ))
        }
        NativeValue::Record(a) => {
            let members = if let Some(Shape::Record { members, .. }) = selected {
                Some(members)
            } else {
                None
            };
            Box::new(OrderedRecord {
                members: Arc::new(
                    a.iter()
                        .map(|m| {
                            (
                                RecordKey(CelString::from(m.key.clone())),
                                to_cel(
                                    &m.value,
                                    schema,
                                    members.and_then(|a| a.get(&m.key)).map(|m| &m.shape),
                                    failures,
                                ),
                            )
                        })
                        .collect(),
                ),
            })
        }
    }
}
fn from_cel(v: &dyn Val) -> Result<NativeValue> {
    if let Some(a) = v.downcast_ref::<ExactAtom>() {
        return Ok(a.value.clone());
    }
    if let Some(record) = v.downcast_ref::<OrderedRecord>() {
        return Ok(NativeValue::Record(
            record
                .members
                .iter()
                .map(|(key, value)| {
                    Ok(NativeMember {
                        key: key.0.inner().to_string(),
                        value: from_cel(value.as_ref())?,
                    })
                })
                .collect::<Result<Vec<_>>>()?,
        ));
    }
    if let Some(v) = v.downcast_ref::<CelBool>() {
        return Ok(NativeValue::Bool(v.into_inner()));
    }
    if let Some(v) = v.downcast_ref::<CelInt>() {
        return Ok(NativeValue::Int(v.into_inner().to_string()));
    }
    if let Some(v) = v.downcast_ref::<CelDouble>() {
        if !v.into_inner().is_finite() {
            return Err(DataError::new(
                weftext_messages::UiMessage::error_data_query_nonfinite_float_result(),
            ));
        }
        return Ok(NativeValue::Float(v.into_inner().to_string()));
    }
    if v.downcast_ref::<CelNull>().is_some() {
        return Ok(NativeValue::None);
    }
    match v.as_builtin() {
        BuiltinRef::String(v) => Ok(NativeValue::Text(v.inner().to_string())),
        BuiltinRef::List(a) => Ok(NativeValue::Array(
            a.inner()
                .iter()
                .map(|v| from_cel(v.as_ref()))
                .collect::<Result<Vec<_>>>()?,
        )),
        BuiltinRef::Map(a) => {
            let mut out = vec![];
            for (k, v) in a.inner() {
                let CelMapKey::String(k) = k else {
                    return Err(DataError::new(
                        weftext_messages::UiMessage::error_data_query_result_record_key_requires_text(),
                    ));
                };
                out.push(NativeMember {
                    key: k.inner().to_string(),
                    value: from_cel(v.as_ref())?,
                });
            }
            out.sort_by(|a, b| a.key.cmp(&b.key));
            Ok(NativeValue::Record(out))
        }
        _ => Err(DataError::new(
            weftext_messages::UiMessage::error_data_query_unsupported_cel_result_type(),
        )),
    }
}
struct TypedConstructor {
    semantic: &'static str,
    native: fn(String) -> NativeValue,
}
impl TypedConstructor {
    fn named(name: &str) -> Option<Self> {
        let (semantic, native): (_, fn(String) -> NativeValue) = match name {
            "decimal" => ("decimal", NativeValue::Decimal),
            "exactDecimal" => ("exact_decimal", NativeValue::Text),
            "date" => ("date", NativeValue::Date),
            "time" => ("time", NativeValue::Time),
            "localDatetime" => ("local_datetime", NativeValue::LocalDatetime),
            "instant" => ("instant", NativeValue::Text),
            "nodeRef" => ("node_ref", NativeValue::Text),
            "resourceRef" => ("resource_ref", NativeValue::Text),
            "tagRef" => ("tag_ref", NativeValue::Text),
            "duration" => ("duration", NativeValue::Duration),
            "exactSeconds" => ("exact_seconds", NativeValue::Text),
            _ => return None,
        };
        Some(Self { semantic, native })
    }
    fn value(&self, text: String) -> Result<NativeValue> {
        let value = (self.native)(text);
        if !scalar_valid(self.semantic, &value) {
            return Err(DataError::new(
                UiMessage::error_data_query_invalid_typed_query_constant(),
            ));
        }
        Ok(value)
    }
}
pub(crate) fn visit_children_mut(
    ast: &mut IdedExpr,
    mut f: impl FnMut(&mut IdedExpr) -> Result<()>,
) -> Result<()> {
    match &mut ast.expr {
        Expr::Call(c) => {
            if let Some(t) = &mut c.target {
                f(t)?;
            }
            for a in &mut c.args {
                f(a)?;
            }
        }
        Expr::Select(s) => f(&mut s.operand)?,
        Expr::List(l) => {
            for e in &mut l.elements {
                f(e)?;
            }
        }
        Expr::Map(m) => {
            for e in &mut m.entries {
                if let EntryExpr::MapEntry(e) = &mut e.expr {
                    f(&mut e.key)?;
                    f(&mut e.value)?;
                }
            }
        }
        Expr::Comprehension(c) => {
            for e in [
                &mut c.iter_range,
                &mut c.accu_init,
                &mut c.loop_cond,
                &mut c.loop_step,
                &mut c.result,
            ] {
                f(e)?;
            }
        }
        _ => {}
    }
    Ok(())
}
fn max_collection(v: &NativeValue) -> usize {
    match v {
        NativeValue::Array(a) => a.len().max(a.iter().map(max_collection).max().unwrap_or(0)),
        NativeValue::Record(a) => a.len().max(
            a.iter()
                .map(|m| max_collection(&m.value))
                .max()
                .unwrap_or(0),
        ),
        _ => 0,
    }
}
pub(crate) fn evaluate(
    compiled: &Compiled,
    cells: &BTreeMap<String, Cell>,
    schema: &Schema,
    budget: &mut u64,
    env: &QueryRuntime,
) -> Result<Cell> {
    let prepared = &compiled.prepared;
    if prepared.reads_native_budget(cells) {
        env.native_budget_partial
            .store(true, AtomicOrdering::Relaxed);
    }
    let cost = prepared.cost(cells);
    if cost > *budget {
        return Err(DataError::budget(
            weftext_messages::UiMessage::error_data_query_host_budget_exhausted(),
        ));
    }
    *budget -= cost;
    if let Some(name) = prepared.direct_input()
        && let Some(cell) = cells.get(name)
    {
        return Ok(cell.clone());
    }
    let mut context = Context::with_env(env.env.clone());
    let failures = HostFailures::default();
    if let Expr::Call(call) = &compiled.ast.expr
        && call.func_name == "calendarDayBound"
        && let Some(field) = field_name(&call.args[0], schema)
        && let Some(cell) = cells.get(&field)
        && !matches!(cell, Cell::Value { .. })
    {
        return Ok(cell.clone());
    }
    if prepared.uses_function("textMatch") {
        context
            .add_function::<text_index::TextMatchFunction, _>(
                "textMatch",
                text_index::TextMatchFunction {
                    indexes: env.text_indexes.clone(),
                    failures: failures.clone(),
                },
            )
            .map_err(|error| {
                DataError::unavailable(UiMessage::error_data_query_function_registration_failed(
                    weftext_messages::params::ErrorDataQueryFunctionRegistrationFailed {
                        function: "textMatch".into(),
                    },
                ))
                .diagnostic(DiagnosticOrigin::Dependency, error.to_string())
            })?;
    }
    if prepared.uses_function("tagInSubtree") {
        context
            .add_function::<TagSubtreeFunction, _>(
                "tagInSubtree",
                TagSubtreeFunction {
                    structure: env.tag_structure.clone(),
                    partial: env.tag_partial.clone(),
                    failures: failures.clone(),
                },
            )
            .map_err(|error| {
                DataError::unavailable(UiMessage::error_data_query_function_registration_failed(
                    weftext_messages::params::ErrorDataQueryFunctionRegistrationFailed {
                        function: "tagInSubtree".into(),
                    },
                ))
                .diagnostic(DiagnosticOrigin::Dependency, error.to_string())
            })?;
    }
    if prepared.uses_function("@weftext_ordered_record") {
        context
            .add_function::<OrderedRecordConstructor, _>(
                "@weftext_ordered_record",
                OrderedRecordConstructor {
                    schema: env.schema.clone(),
                    failures: failures.clone(),
                },
            )
            .map_err(|error| {
                DataError::unavailable(UiMessage::error_data_query_function_registration_failed(
                    weftext_messages::params::ErrorDataQueryFunctionRegistrationFailed {
                        function: "@weftext_ordered_record".into(),
                    },
                ))
                .diagnostic(DiagnosticOrigin::Dependency, error.to_string())
            })?;
    }
    for (name, arity) in crate::query_providers::PROVIDER_CALLS {
        if !prepared.uses_function(name) {
            continue;
        }
        context
            .add_function::<ProviderFunction, _>(
                name,
                ProviderFunction {
                    name,
                    arity: *arity,
                    schema: env.schema.clone(),
                    partial: env.provider_partial.clone(),
                    trace: env.provider_trace.clone(),
                    failed: env.provider_failed.clone(),
                    failures: failures.clone(),
                },
            )
            .map_err(|error| {
                DataError::unavailable(UiMessage::error_data_query_function_registration_failed(
                    weftext_messages::params::ErrorDataQueryFunctionRegistrationFailed {
                        function: (*name).into(),
                    },
                ))
                .diagnostic(DiagnosticOrigin::Dependency, error.to_string())
            })?;
    }
    let self_shape = Shape::Scalar {
        semantic: "node_ref".into(),
    };
    let file_time_shape = Shape::Scalar {
        semantic: "instant".into(),
    };
    for name in prepared.inputs() {
        let Some(cell) = cells.get(name) else {
            continue;
        };
        match cell {
            Cell::Value { value } => context.add_variable_as_val(
                name,
                to_cel(
                    value,
                    schema,
                    env.parameter_shapes
                        .get(name)
                        .or_else(|| schema.field(name).map(|f| &f.shape))
                        .or_else(|| (name == "self").then_some(&self_shape))
                        .or_else(|| {
                            matches!(name.as_str(), "fileCreated" | "fileModified")
                                .then_some(&file_time_shape)
                        }),
                    &failures,
                ),
            ),
            Cell::Null => context.add_variable_as_val(name, Box::new(CelNull)),
            _ => {}
        }
    }
    prepared.bind(&mut context, cells, &failures);
    let result = CelValue::resolve_val(&prepared.ast, &context);
    let failures = failures.take();
    let final_raw = result
        .as_ref()
        .err()
        .filter(|error| !failures.owns_transport(error))
        .map(ToString::to_string);
    let HostFailureState {
        errors, exhausted, ..
    } = failures;
    if exhausted {
        let mut reason =
            ErrorDescription::new(UiMessage::error_data_query_host_diagnostic_budget());
        if let Some(original) = final_raw {
            reason = reason.diagnostic(DiagnosticOrigin::Dependency, original);
        }
        return Ok(Cell::unavailable_group(
            DataErrorKind::Budget,
            reason,
            errors
                .into_iter()
                .flat_map(DataError::into_diagnostics)
                .collect(),
        ));
    }
    match result {
        Ok(v) => match from_cel(v.as_ref()) {
            Ok(v) => Ok(if matches!(v, NativeValue::None) {
                Cell::Null
            } else {
                Cell::value(v)
            }),
            Err(error) => Ok(Cell::unavailable_error(error)),
        },
        Err(_) if !errors.is_empty() => {
            let mut reason =
                ErrorDescription::new(UiMessage::error_data_query_host_execution_unavailable());
            if let Some(original) = final_raw {
                reason = reason.diagnostic(DiagnosticOrigin::Dependency, original);
            }
            Ok(Cell::unavailable_group(
                DataErrorKind::Unavailable,
                reason,
                errors
                    .into_iter()
                    .flat_map(DataError::into_diagnostics)
                    .collect(),
            ))
        }
        Err(error) => Ok(Cell::unavailable_error(
            DataError::unavailable(UiMessage::error_data_query_execution_unavailable())
                .diagnostic(DiagnosticOrigin::Dependency, error.to_string()),
        )),
    }
}
/// Evaluates a frozen terminal; callers must publish its freshness through Core.
/// Passing per-file observations as a cut does not create snapshot guarantees.
fn duration_result_type() -> QType {
    QType::Union(vec![
        QType::Record(BTreeMap::from([
            ("value".into(), scalar("int")),
            ("unit".into(), scalar("text")),
            ("calendar".into(), scalar("text")),
            ("version".into(), scalar("text")),
        ])),
        QType::Record(BTreeMap::from([
            ("value".into(), scalar("exact_seconds")),
            ("unit".into(), scalar("text")),
        ])),
    ])
}
fn recurrence_result_type() -> QType {
    QType::Record(BTreeMap::from([
        ("status".into(), scalar("text")),
        (
            "diagnostics".into(),
            QType::List(Box::new(product_description_type())),
        ),
        ("steps".into(), scalar("int")),
        ("providers".into(), QType::List(Box::new(scalar("text")))),
        (
            "occurrences".into(),
            QType::List(Box::new(QType::Record(BTreeMap::from([
                (
                    "original_onset".into(),
                    QType::Union(vec![scalar("date"), scalar("instant")]),
                ),
                ("range".into(), QType::Map(Box::new(QType::Any))),
                ("replacement".into(), scalar("bool")),
                ("title".into(), scalar("text")),
                ("status".into(), scalar("text")),
                ("note".into(), scalar("text")),
            ])))),
        ),
    ]))
}
fn product_description_type() -> QType {
    let message = || {
        QType::Record(BTreeMap::from([
            ("key".into(), scalar("text")),
            ("params".into(), QType::Map(Box::new(QType::Any))),
        ]))
    };
    let diagnostics = || {
        QType::List(Box::new(QType::Record(BTreeMap::from([
            ("origin".into(), scalar("text")),
            ("text".into(), scalar("text")),
        ]))))
    };
    QType::Record(BTreeMap::from([
        ("explanation".into(), message()),
        ("diagnostics".into(), diagnostics()),
        (
            "causes".into(),
            QType::List(Box::new(QType::Record(BTreeMap::from([
                ("code".into(), scalar("text")),
                ("explanation".into(), message()),
                ("diagnostics".into(), diagnostics()),
            ])))),
        ),
    ]))
}

#[cfg(test)]
mod typed_host_error_tests {
    use super::*;

    fn cells() -> BTreeMap<String, Cell> {
        BTreeMap::from([
            ("a".into(), Cell::value(NativeValue::Text(
                "weftext-tag://58c47256-bfce-4d29-a037-b83a3a644fb0/00000000-0000-4000-8000-000000000001".into(),
            ))),
            ("b".into(), Cell::value(NativeValue::Text(
                "weftext-tag://58c47256-bfce-4d29-a037-b83a3a644fb0/00000000-0000-4000-8000-000000000002".into(),
            ))),
        ])
    }
    fn variables() -> BTreeMap<String, QType> {
        BTreeMap::from([
            ("a".into(), scalar("tag_ref")),
            ("b".into(), scalar("tag_ref")),
        ])
    }

    #[test]
    fn real_cel_host_failure_retains_typed_evidence_and_does_not_leak_into_the_next_evaluation() {
        let schema = Schema::bundled().unwrap();
        let env = query_env_traced(&schema, None).unwrap();
        let input = cells();
        let before = serde_json::to_vec(&input).unwrap();
        let expression = compile("tagInSubtree(a,b)", &schema, &variables()).unwrap();
        let result = evaluate(&expression, &input, &schema, &mut 100_000, &env).unwrap();
        let Cell::Unavailable {
            kind, diagnostics, ..
        } = result
        else {
            panic!("missing frozen tag structure must remain unavailable")
        };
        assert_eq!(kind, DataErrorKind::Unavailable);
        assert_eq!(diagnostics.len(), 1);
        assert!(diagnostics[0].diagnostics.is_empty());
        assert!(
            diagnostics[0]
                .explanation
                .key()
                .starts_with("error.data.query.")
        );
        assert_eq!(serde_json::to_vec(&input).unwrap(), before);
        let next = compile("true", &schema, &BTreeMap::new()).unwrap();
        assert_eq!(
            evaluate(&next, &BTreeMap::new(), &schema, &mut 100_000, &env).unwrap(),
            Cell::value(NativeValue::Bool(true))
        );
    }

    #[test]
    fn concurrent_evaluations_keep_host_failures_and_successes_isolated() {
        let handles = (0..8)
            .map(|index| {
                std::thread::spawn(move || {
                    let schema = Schema::bundled().unwrap();
                    let env = query_env_traced(&schema, None).unwrap();
                    let source = if index % 2 == 0 {
                        "tagInSubtree(a,b)"
                    } else {
                        "true"
                    };
                    let expression = compile(source, &schema, &variables()).unwrap();
                    let result =
                        evaluate(&expression, &cells(), &schema, &mut 100_000, &env).unwrap();
                    if index % 2 == 0 {
                        let Cell::Unavailable { diagnostics, .. } = result else {
                            panic!("missing local host input")
                        };
                        assert_eq!(diagnostics.len(), 1);
                        assert_eq!(
                            diagnostics[0].explanation,
                            UiMessage::error_data_query_frozen_tag_structure_unavailable()
                        );
                    } else {
                        assert_eq!(result, Cell::value(NativeValue::Bool(true)));
                    }
                })
            })
            .collect::<Vec<_>>();
        for handle in handles {
            handle.join().unwrap();
        }
    }

    #[test]
    fn host_diagnostic_budget_cannot_be_absorbed_by_cel_true_and_retains_earlier_failures() {
        let schema = Schema::bundled().unwrap();
        let env = query_env_traced(&schema, None).unwrap();
        let source = format!(
            "[{}].all(x,x)",
            std::iter::repeat_n("(tagInSubtree(a,b) || true)", MAX_HOST_FAILURES + 1)
                .collect::<Vec<_>>()
                .join(",")
        );
        let expression = compile(&source, &schema, &variables()).unwrap();
        let result = evaluate(&expression, &cells(), &schema, &mut 1_000_000, &env).unwrap();
        let Cell::Unavailable {
            kind,
            reason,
            diagnostics,
        } = result
        else {
            panic!("host diagnostic budget must be explicit")
        };
        assert_eq!(kind, DataErrorKind::Budget);
        assert_eq!(
            reason.explanation.key(),
            "error.data.query.hostDiagnosticBudget"
        );
        assert_eq!(diagnostics.len(), MAX_HOST_FAILURES);
    }

    #[test]
    fn absorbed_host_failure_does_not_hide_a_later_original_cel_failure() {
        let schema = Schema::bundled().unwrap();
        let env = query_env_traced(&schema, None).unwrap();
        let expression = compile(
            "(tagInSubtree(a,b) || true) && (1 / 0 == 0)",
            &schema,
            &variables(),
        )
        .unwrap();
        let result = evaluate(&expression, &cells(), &schema, &mut 100_000, &env).unwrap();
        let Cell::Unavailable {
            reason,
            diagnostics,
            ..
        } = result
        else {
            panic!("the independent division failure remains unavailable")
        };
        assert_eq!(diagnostics.len(), 1);
        assert_eq!(
            diagnostics[0].explanation,
            UiMessage::error_data_query_frozen_tag_structure_unavailable()
        );
        assert_eq!(reason.diagnostics.len(), 1);
        let actual = compile("1 / 0 == 0", &schema, &BTreeMap::new()).unwrap();
        let Cell::Unavailable {
            reason: raw_only, ..
        } = evaluate(&actual, &BTreeMap::new(), &schema, &mut 100_000, &env).unwrap()
        else {
            panic!("same native division fails")
        };
        assert_eq!(reason.diagnostics, raw_only.diagnostics);
    }

    #[test]
    fn transport_is_clone_preserved_identity_and_does_not_absorb_author_undeclared_errors_or_has() {
        let failures = HostFailures::default();
        let transport = failures.error(DataError::unavailable(
            UiMessage::error_data_query_frozen_tag_structure_unavailable(),
        ));
        let clone = transport.clone();
        let state = failures.take();
        assert!(state.owns_transport(&transport));
        assert!(state.owns_transport(&clone));
        assert!(
            !state.owns_transport(&ExecutionError::UndeclaredReference(
                Arc::new(String::new())
            ))
        );
        let separate = HostFailures::default().take();
        assert!(!separate.owns_transport(&transport));

        let schema = Schema::bundled().unwrap();
        let env = query_env_traced(&schema, None).unwrap();
        let author = compile(
            "authorName",
            &schema,
            &BTreeMap::from([("authorName".into(), scalar("bool"))]),
        )
        .unwrap();
        let Cell::Unavailable {
            reason,
            diagnostics,
            ..
        } = evaluate(&author, &BTreeMap::new(), &schema, &mut 100_000, &env).unwrap()
        else {
            panic!("the declared but unbound author symbol remains a native runtime failure")
        };
        assert!(diagnostics.is_empty());
        assert_eq!(reason.diagnostics.len(), 1);
        assert_eq!(reason.diagnostics[0].origin, DiagnosticOrigin::Dependency);

        let presence = compile(
            "has({\"value\":tagInSubtree(a,b)}.value)",
            &schema,
            &variables(),
        )
        .unwrap();
        let result = evaluate(&presence, &cells(), &schema, &mut 100_000, &env).unwrap();
        assert!(
            matches!(result, Cell::Unavailable { .. }),
            "has must not absorb a host execution failure as an absent key"
        );
    }

    #[test]
    fn unknown_cel_runtime_diagnostic_stays_original_and_separate_from_the_product_summary() {
        let schema = Schema::bundled().unwrap();
        let env = query_env_traced(&schema, None).unwrap();
        let expression = compile("1 / 0", &schema, &BTreeMap::new()).unwrap();
        let result = evaluate(&expression, &BTreeMap::new(), &schema, &mut 100_000, &env).unwrap();
        let Cell::Unavailable {
            reason,
            diagnostics,
            ..
        } = result
        else {
            panic!("division failure must remain unavailable")
        };
        assert_eq!(
            reason.explanation.key(),
            "error.data.query.executionUnavailable"
        );
        assert_eq!(reason.diagnostics.len(), 1);
        assert_eq!(reason.diagnostics[0].origin, DiagnosticOrigin::Dependency);
        assert!(!reason.diagnostics[0].text.is_empty());
        assert!(diagnostics.is_empty());
    }
}
pub(crate) struct QueryRuntime {
    pub(crate) tag_structure: Option<FrozenTagStructure>,
    pub(crate) tag_partial: Arc<AtomicBool>,
    env: Arc<cel::Env>,
    schema: Arc<Schema>,
    text_indexes: Arc<Mutex<text_index::TextIndexes>>,
    pub(crate) parameter_shapes: BTreeMap<String, Shape>,
    pub(crate) provider_partial: Arc<AtomicBool>,
    pub(crate) native_budget_partial: Arc<AtomicBool>,
    provider_trace: Option<crate::query_providers::ProviderTrace>,
    provider_failed: Arc<AtomicBool>,
}
impl QueryRuntime {
    pub(crate) fn use_text_index(&mut self, cache: Option<&QueryTextIndex>) {
        if let Some(cache) = cache {
            self.text_indexes
                .lock()
                .expect("query-local text index")
                .cache = cache.clone();
        }
    }
}
pub(crate) fn query_env_traced(
    schema: &Schema,
    trace: Option<&crate::query_providers::ProviderTrace>,
) -> Result<QueryRuntime> {
    Ok(QueryRuntime {
        tag_structure: None,
        tag_partial: Arc::new(AtomicBool::new(false)),
        env: Arc::new(cel::Env::stdlib()),
        schema: Arc::new(schema.clone()),
        text_indexes: Arc::new(Mutex::new(text_index::TextIndexes::default())),
        parameter_shapes: BTreeMap::new(),
        provider_partial: Arc::new(AtomicBool::new(false)),
        native_budget_partial: Arc::new(AtomicBool::new(false)),
        provider_trace: trace.cloned(),
        provider_failed: Arc::new(AtomicBool::new(false)),
    })
}

fn expression_inputs_bound(
    ast: &IdedExpr,
    known: &BTreeSet<String>,
    locals: &BTreeSet<String>,
) -> bool {
    match &ast.expr {
        Expr::Ident(name) => locals.contains(name) || known.contains(name),
        Expr::Call(call) if call.func_name == "field" => false,
        Expr::Comprehension(comprehension) => {
            if !expression_inputs_bound(&comprehension.iter_range, known, locals)
                || !expression_inputs_bound(&comprehension.accu_init, known, locals)
            {
                return false;
            }
            let mut bound = locals.clone();
            bound.insert(comprehension.iter_var.clone());
            bound.insert(comprehension.accu_var.clone());
            if let Some(name) = &comprehension.iter_var2 {
                bound.insert(name.clone());
            }
            [
                &comprehension.loop_cond,
                &comprehension.loop_step,
                &comprehension.result,
            ]
            .into_iter()
            .all(|child| expression_inputs_bound(child, known, &bound))
        }
        _ => {
            let mut bound = true;
            let _ = visit_children(ast, |child| {
                bound &= expression_inputs_bound(child, known, locals);
                Ok(())
            });
            bound
        }
    }
}

pub(crate) fn expression_requires_rows(
    compiled: &Compiled,
    shapes: &BTreeMap<String, Shape>,
) -> bool {
    !expression_inputs_bound(
        &compiled.ast,
        &shapes.keys().cloned().collect(),
        &BTreeSet::new(),
    )
}
pub(crate) fn expression_uses_unknown_parameters(
    compiled: &Compiled,
    parameters: &BTreeMap<String, Cell>,
) -> bool {
    fn visit(ast: &IdedExpr, unknown: &BTreeSet<String>, locals: &BTreeSet<String>) -> bool {
        match &ast.expr {
            Expr::Ident(name) => unknown.contains(name) && !locals.contains(name),
            Expr::Comprehension(comprehension) => {
                if visit(&comprehension.iter_range, unknown, locals)
                    || visit(&comprehension.accu_init, unknown, locals)
                {
                    return true;
                }
                let mut bound = locals.clone();
                bound.insert(comprehension.iter_var.clone());
                bound.insert(comprehension.accu_var.clone());
                if let Some(name) = &comprehension.iter_var2 {
                    bound.insert(name.clone());
                }
                [
                    &comprehension.loop_cond,
                    &comprehension.loop_step,
                    &comprehension.result,
                ]
                .into_iter()
                .any(|child| visit(child, unknown, &bound))
            }
            _ => {
                let mut found = false;
                let _ = visit_children(ast, |child| {
                    found |= visit(child, unknown, locals);
                    Ok(())
                });
                found
            }
        }
    }
    let unknown = parameters
        .iter()
        .filter(|(_, value)| matches!(value, Cell::Absent))
        .map(|(name, _)| name.clone())
        .collect();
    visit(&compiled.ast, &unknown, &BTreeSet::new())
}

/// Definition preflight never substitutes example values for unknown inputs.
pub(crate) fn preflight_definition_expression(
    compiled: &Compiled,
    parameters: &BTreeMap<String, Cell>,
    schema: &Schema,
    remaining: &mut u64,
    env: &QueryRuntime,
) -> Result<Option<Cell>> {
    preflight_expression(compiled, parameters, schema, remaining, env, false)
}

/// Only the existing CEL evaluator computes selected, row-free provider calls.
pub(crate) fn preflight_provider_expression(
    compiled: &Compiled,
    parameters: &BTreeMap<String, Cell>,
    schema: &Schema,
    remaining: &mut u64,
    env: &QueryRuntime,
) -> Result<()> {
    preflight_expression(compiled, parameters, schema, remaining, env, true)
        .map(|_| ())
        .map_err(|error| {
            if error.kind() == DataErrorKind::ClosedExpressionUnavailable {
                DataError::unavailable(UiMessage::error_data_query_provider_unavailable())
                    .with_diagnostics(error.into_diagnostics())
            } else {
                error
            }
        })
}

fn preflight_expression(
    compiled: &Compiled,
    parameters: &BTreeMap<String, Cell>,
    schema: &Schema,
    remaining: &mut u64,
    env: &QueryRuntime,
    providers_only: bool,
) -> Result<Option<Cell>> {
    fn contains_provider(ast: &IdedExpr) -> bool {
        if matches!(&ast.expr, Expr::Call(call) if crate::query_providers::PROVIDER_CALLS.iter().any(|(name, _)| *name == call.func_name))
        {
            return true;
        }
        let mut found = false;
        let _ = visit_children(ast, |child| {
            found |= contains_provider(child);
            Ok(())
        });
        found
    }
    fn actual(
        ast: &IdedExpr,
        parameters: &BTreeMap<String, Cell>,
        schema: &Schema,
        vars: &BTreeMap<String, QType>,
        remaining: &mut u64,
        env: &QueryRuntime,
    ) -> Result<Cell> {
        let compiled = Compiled {
            prepared: PreparedExpression::new(ast, schema)?,
            ast: ast.clone(),
            ty: typecheck(ast, schema, vars, 0)?,
            vars: vars.clone(),
        };
        let value = evaluate(&compiled, parameters, schema, remaining, env)?;
        if !matches!(value, Cell::Value { .. } | Cell::Null)
            || env.provider_failed.load(AtomicOrdering::Relaxed)
        {
            let diagnostics = match value {
                Cell::Unavailable {
                    reason,
                    diagnostics,
                    ..
                } => {
                    let mut all = vec![reason];
                    all.extend(diagnostics);
                    all
                }
                Cell::Invalid { diagnostics, .. } => diagnostics,
                _ => Vec::new(),
            };
            return Err(DataError::closed_expression(
                UiMessage::error_data_query_closed_expression_unavailable(),
            )
            .with_diagnostics(diagnostics));
        }
        Ok(value)
    }
    #[allow(clippy::too_many_arguments)]
    fn visit(
        ast: &IdedExpr,
        parameters: &BTreeMap<String, Cell>,
        schema: &Schema,
        vars: &BTreeMap<String, QType>,
        remaining: &mut u64,
        env: &QueryRuntime,
        providers_only: bool,
    ) -> Result<Option<Cell>> {
        if providers_only && !contains_provider(ast) {
            return Ok(None);
        }
        let known = parameters
            .iter()
            .filter(|(_, value)| matches!(value, Cell::Value { .. } | Cell::Null))
            .map(|(name, _)| name.clone())
            .collect();
        if expression_inputs_bound(ast, &known, &BTreeSet::new()) {
            return actual(ast, parameters, schema, vars, remaining, env).map(Some);
        }
        if let Expr::Call(call) = &ast.expr
            && matches!(call.func_name.as_str(), "_&&_" | "_||_" | "_?_:_")
        {
            let condition = &call.args[0];
            // The actual CEL guard decides reachability. An unknown guard
            // defers its alternatives, rather than executing both possible
            // branches and turning an unreachable error into rejection.
            let condition = visit(condition, parameters, schema, vars, remaining, env, false)?;
            let Some(Cell::Value {
                value: NativeValue::Bool(condition),
            }) = condition
            else {
                return Ok(None);
            };
            let selected = match call.func_name.as_str() {
                "_&&_" if !condition => None,
                "_||_" if condition => None,
                "_?_:_" => Some(if condition { 1 } else { 2 }),
                _ => Some(1),
            };
            if let Some(index) = selected
                && visit(
                    &call.args[index],
                    parameters,
                    schema,
                    vars,
                    remaining,
                    env,
                    false,
                )?
                .is_none()
            {
                return Ok(None);
            }
            // Return the original evaluator's result, including CEL's
            // boolean absorption, rather than implementing another evaluator.
            return actual(ast, parameters, schema, vars, remaining, env).map(Some);
        }
        if let Expr::Comprehension(comprehension) = &ast.expr {
            visit(
                &comprehension.iter_range,
                parameters,
                schema,
                vars,
                remaining,
                env,
                providers_only,
            )?;
            visit(
                &comprehension.accu_init,
                parameters,
                schema,
                vars,
                remaining,
                env,
                providers_only,
            )?;
            // Unknown inputs do not establish any particular loop iteration.
            // Fully bound comprehensions were evaluated by the original CEL above.
            return Ok(None);
        }
        visit_children(ast, |child| {
            visit(
                child,
                parameters,
                schema,
                vars,
                remaining,
                env,
                providers_only,
            )
            .map(|_| ())
        })?;
        Ok(None)
    }
    visit(
        &compiled.ast,
        parameters,
        schema,
        &compiled.vars,
        remaining,
        env,
        providers_only,
    )
}
struct TagSubtreeFunction {
    structure: Option<FrozenTagStructure>,
    partial: Arc<AtomicBool>,
    failures: HostFailures,
}
impl cel::extractors::IntoFunction<TagSubtreeFunction> for TagSubtreeFunction {
    fn into_function(
        self,
    ) -> Box<
        dyn for<'c, 'v> Fn(
                &mut cel::FunctionContext<'c, 'v>,
            ) -> std::result::Result<CowVal<'c, 'v>, ExecutionError>
            + Send
            + Sync,
    > {
        Box::new(move |context| {
            let result = (|| {
                if context.args.len() != 2 {
                    return Err(DataError::new(
                        weftext_messages::UiMessage::error_data_query_tag_in_subtree_arity_mismatch(
                        ),
                    ));
                }
                let candidate = from_cel(context.args[0].as_ref())?;
                let root = from_cel(context.args[1].as_ref())?;
                let (NativeValue::Text(candidate), NativeValue::Text(root)) = (candidate, root)
                else {
                    return Err(DataError::new(weftext_messages::UiMessage::error_data_query_tag_in_subtree_requires_typed_tag_refs()));
                };
                self.structure
                    .as_ref()
                    .ok_or_else(|| DataError::unavailable(weftext_messages::UiMessage::error_data_query_frozen_tag_structure_unavailable()))?
                    .in_subtree(&candidate, &root)
            })();
            match result {
                Ok(value) => Ok(CowVal::Owned(Box::new(CelBool::from(value)))),
                Err(error) => {
                    self.partial.store(true, AtomicOrdering::Relaxed);
                    Err(self.failures.error(error))
                }
            }
        })
    }
}
struct ProviderFunction {
    name: &'static str,
    arity: usize,
    schema: Arc<Schema>,
    partial: Arc<AtomicBool>,
    trace: Option<crate::query_providers::ProviderTrace>,
    failed: Arc<AtomicBool>,
    failures: HostFailures,
}
impl cel::extractors::IntoFunction<ProviderFunction> for ProviderFunction {
    fn into_function(
        self,
    ) -> Box<
        dyn for<'c, 'v> Fn(
                &mut cel::FunctionContext<'c, 'v>,
            ) -> std::result::Result<CowVal<'c, 'v>, ExecutionError>
            + Send
            + Sync,
    > {
        Box::new(move |context| {
            if context.args.len() != self.arity {
                return Err(self.failures.error(DataError::new(
                    UiMessage::error_data_query_provider_arity_mismatch(),
                )));
            }
            let values = context
                .args
                .iter()
                .map(|v| from_cel(v.as_ref()))
                .collect::<Result<Vec<_>>>()
                .map_err(|error| self.failures.error(error))?;
            if let Some(trace) = &self.trace {
                let mut dependencies = crate::query_providers::SemanticDependencies::default();
                dependencies
                    .call(&self.schema, self.name, &values)
                    .map_err(|error| {
                        self.failures.error(
                            DataError::unavailable(
                                UiMessage::error_data_query_provider_unavailable(),
                            )
                            .with_diagnostics(error.into_diagnostics()),
                        )
                    })?;
                trace.record(&dependencies).map_err(|error| {
                    self.failures.error(
                        DataError::budget(UiMessage::error_data_query_provider_dependency_budget())
                            .with_diagnostics(error.into_diagnostics()),
                    )
                })?;
            }
            let cell = match self.name {
                "expandRecurrence" => {
                    let budget = ExpansionBudget::from_native(&values[2])
                        .map_err(|error| self.failures.error(error))?;
                    let result = expand_event(&values[0], &values[1], &self.schema, budget);
                    if result.status == ExpansionStatus::Partial {
                        self.partial.store(true, AtomicOrdering::Relaxed);
                    }
                    match result.status {
                        ExpansionStatus::Complete | ExpansionStatus::Partial => {
                            Cell::value(result.native())
                        }
                        _ => Cell::unavailable_group(
                            DataErrorKind::Unavailable,
                            UiMessage::error_data_query_recurrence_unavailable(),
                            result.diagnostics,
                        ),
                    }
                }
                "calendarDayBound" => crate::temporal::calendar_day_bound(
                    &values[0],
                    &values[1],
                    &values[2],
                    &self.schema,
                ),
                "containsDate" => contains_date(&values[0], &values[1], &self.schema),
                "rangeOverlap" => range_overlap(&values[0], &values[1], &self.schema),
                "compareTemporal" => compare_temporal(&values[0], &values[1], &self.schema),
                "nextCivilDay" => next_civil_day(&values[0]),
                "rangeDuration" => range_duration(&values[0], &self.schema),
                "duringDuration" => during_duration(&values[0], &self.schema),
                _ => period_bounds(&values[0], &self.schema)
                    .map(Cell::value)
                    .unwrap_or_else(Cell::unavailable_error),
            };
            if self.trace.is_some()
                && matches!(cell, Cell::Unavailable { .. } | Cell::Invalid { .. })
            {
                self.partial.store(true, AtomicOrdering::Relaxed);
                self.failed.store(true, AtomicOrdering::Relaxed);
            }
            match cell {
                Cell::Value { value } => {
                    let shape = match self.name {
                        "rangeDuration" | "duringDuration" => {
                            crate::query_advanced::type_shape(&duration_result_type())
                        }
                        "expandRecurrence" => {
                            crate::query_advanced::type_shape(&recurrence_result_type())
                        }
                        _ => None,
                    };
                    Ok(CowVal::Owned(to_cel(
                        &value,
                        &self.schema,
                        shape.as_ref(),
                        &self.failures,
                    )))
                }
                Cell::Unavailable {
                    kind,
                    reason,
                    diagnostics,
                } => Err(self
                    .failures
                    .error(DataError::with_kind(kind, reason).with_diagnostics(diagnostics))),
                Cell::Invalid { diagnostics, .. } => Err(self.failures.error(
                    DataError::new(UiMessage::error_data_query_provider_result_invalid())
                        .with_diagnostics(diagnostics),
                )),
                _ => Err(self.failures.error(DataError::unavailable(
                    UiMessage::error_data_query_provider_result_not_value(),
                ))),
            }
        })
    }
}
pub fn execute_query(
    input: &FrozenQueryInput,
    plan: &QueryPlan,
    schema: &Schema,
) -> Result<QueryResult> {
    execute_query_with_budget(input, plan, schema, &QueryBudget::default())
}
pub fn execute_query_with_budget(
    input: &FrozenQueryInput,
    plan: &QueryPlan,
    schema: &Schema,
    limits: &QueryBudget,
) -> Result<QueryResult> {
    execute_authorized_query(input, plan, schema, limits, &BTreeMap::new())
}
pub fn execute_authorized_query(
    input: &FrozenQueryInput,
    plan: &QueryPlan,
    schema: &Schema,
    limits: &QueryBudget,
    metadata: &BTreeMap<String, AuthorizedQueryMetadata>,
) -> Result<QueryResult> {
    crate::query_advanced::execute_advanced_query(input, plan, schema, limits, metadata)
}
/// Executes the same CEL/Runner with a bounded, server-private provider read set.
pub fn execute_authorized_query_with_provider_dependencies(
    input: &FrozenQueryInput,
    plan: &QueryPlan,
    schema: &Schema,
    limits: &QueryBudget,
    metadata: &BTreeMap<String, AuthorizedQueryMetadata>,
) -> Result<(QueryResult, QueryProviderDependencies)> {
    let trace = crate::query_providers::ProviderTrace::new();
    let result = crate::query_advanced::execute_advanced_query_traced(
        input,
        plan,
        schema,
        limits,
        metadata,
        Some(&trace),
    )?;
    Ok((result, trace.finish()?))
}
#[allow(clippy::too_many_arguments)]
pub(crate) fn execute_query_leaf(
    input: &FrozenQueryInput,
    plan: &QueryPlan,
    schema: &Schema,
    limits: &QueryBudget,
    parameters: &BTreeMap<String, Cell>,
    parameter_shapes: &BTreeMap<String, Shape>,
    remaining: &mut u64,
    metadata: &BTreeMap<String, AuthorizedQueryMetadata>,
) -> Result<QueryResult> {
    execute_query_leaf_traced(
        input,
        plan,
        schema,
        limits,
        parameters,
        parameter_shapes,
        remaining,
        metadata,
        None,
        None,
    )
}
#[allow(clippy::too_many_arguments)]
pub(crate) fn execute_query_leaf_traced(
    input: &FrozenQueryInput,
    plan: &QueryPlan,
    schema: &Schema,
    limits: &QueryBudget,
    parameters: &BTreeMap<String, Cell>,
    parameter_shapes: &BTreeMap<String, Shape>,
    remaining: &mut u64,
    metadata: &BTreeMap<String, AuthorizedQueryMetadata>,
    trace: Option<&crate::query_providers::ProviderTrace>,
    reference: Option<chrono::DateTime<chrono::Utc>>,
) -> Result<QueryResult> {
    if !matches!(input.coverage.as_str(), "complete" | "partial")
        || !matches!(input.freshness.as_str(), "current" | "stale")
    {
        return Err(DataError::new(
            weftext_messages::UiMessage::error_data_query_invalid_input_coverage_or_freshness(),
        ));
    }
    if !matches!(plan.scope.lifecycle.as_str(), "" | "live" | "trash") {
        return Err(DataError::new(
            weftext_messages::UiMessage::error_data_query_unsupported_lifecycle_scope(),
        ));
    }
    let lifecycle = if plan.scope.lifecycle.is_empty() {
        "live"
    } else {
        &plan.scope.lifecycle
    };
    let mut vars = symbols(schema)?;
    for (name, shape) in parameter_shapes {
        if vars
            .insert(name.clone(), shape_type(schema, shape))
            .is_some()
        {
            return Err(DataError::new(
                weftext_messages::UiMessage::error_data_query_parameter_collides_with_reserved_product_or_field(),
            ));
        }
    }
    let unnest = plan
        .unnest
        .as_ref()
        .map(|u| {
            if vars.contains_key(&u.binding) || u.binding.is_empty() {
                return Err(DataError::new(
                    weftext_messages::UiMessage::error_data_query_unnest_binding_collides_with_symbol(),
                ));
            }
            let c = compile(&u.array, schema, &vars)?;
            let QType::List(item) = &c.ty else {
                return Err(DataError::new(
                    weftext_messages::UiMessage::error_data_query_unnest_requires_array(),
                ));
            };
            vars.insert(u.binding.clone(), *item.clone());
            Ok(c)
        })
        .transpose()?;
    let predicate = plan
        .predicate_source_at(reference)?
        .as_deref()
        .filter(|s| !s.trim().is_empty())
        .map(|s| compile(s, schema, &vars))
        .transpose()?;
    if predicate.as_ref().is_some_and(|p| p.ty != scalar("bool")) {
        return Err(DataError::new(
            weftext_messages::UiMessage::error_data_query_where_requires_boolean_result(),
        ));
    }
    let columns = if plan.select.is_empty() && plan.group.is_none() {
        vec![
            QueryColumn {
                name: "title".into(),
                expr: "title".into(),
            },
            QueryColumn {
                name: "types".into(),
                expr: "types".into(),
            },
        ]
    } else {
        plan.select.clone()
    };
    let selects = columns
        .iter()
        .map(|c| compile(&c.expr, schema, &vars))
        .collect::<Result<Vec<_>>>()?;
    let orders = plan
        .order
        .iter()
        .map(|o| {
            if !matches!(o.nulls.as_str(), "first" | "last") {
                return Err(DataError::new(weftext_messages::UiMessage::error_data_query_sort_null_placement_invalid()));
            }
            let compiled=compile(&o.expr, schema, &vars)?;
            if !orderable(&compiled.ty){return Err(DataError::new(weftext_messages::UiMessage::error_data_query_sort_requires_declared_scalar_comparator()));}
            Ok(compiled)
        })
        .collect::<Result<Vec<_>>>()?;
    let (group_keys, aggregates) = if let Some(g) = &plan.group {
        g.validate_output_names()?;
        let k = g
            .keys
            .iter()
            .map(|k| compile(&k.expr, schema, &vars))
            .collect::<Result<Vec<_>>>()?;
        let a = g
            .aggregates
            .iter()
            .map(|metric| compile_aggregate(metric, schema, &vars))
            .collect::<Result<Vec<_>>>()?;
        (k, a)
    } else {
        (vec![], vec![])
    };
    let mut names = BTreeSet::new();
    for c in &columns {
        if c.name.is_empty() || !names.insert(&c.name) {
            return Err(DataError::new(
                weftext_messages::UiMessage::error_data_query_duplicate_projection_column(),
            ));
        }
    }
    let wanted = plan
        .types
        .iter()
        .map(|t| {
            schema.type_id(t).map(str::to_owned).ok_or_else(|| {
                DataError::new(weftext_messages::UiMessage::error_data_query_unknown_query_type())
            })
        })
        .collect::<Result<Vec<_>>>()?;
    let mut notes: Vec<_> = input.notes.iter().collect();
    notes.sort_by(|a, b| a.entity_key.cmp(&b.entity_key));
    let mut rows = vec![];
    let mut diagnostics = vec![];
    let mut partial = input.coverage == "partial";
    let mut env = query_env_traced(schema, trace)?;
    env.use_text_index(
        input
            .advanced
            .as_ref()
            .and_then(|context| context.text_index.as_ref()),
    );
    env.tag_structure = input
        .advanced
        .as_ref()
        .and_then(|a| a.tag_structure.clone());
    env.parameter_shapes = parameter_shapes.clone();
    let expressions = unnest
        .iter()
        .chain(predicate.iter())
        .chain(&selects)
        .chain(&orders)
        .chain(&group_keys)
        .chain(aggregates.iter().flatten());
    let file_time_reads = ["fileCreated", "fileModified"].map(|name| {
        expressions
            .clone()
            .any(|expr| expr.prepared.reads_cell(name))
    });
    if trace.is_some() {
        for expression in expressions {
            preflight_provider_expression(expression, parameters, schema, remaining, &env)?;
        }
    }
    let mut bytes = 0usize;
    let mut data_rows = vec![];
    'notes: for note in notes {
        crate::query_checkpoint()?;
        if note.lifecycle != lifecycle || !in_directory(&note.path, &plan.scope) {
            continue;
        }
        bytes = bytes.saturating_add(query_note_bytes(note, metadata)?);
        if bytes > limits.max_source_bytes || data_rows.len() >= limits.max_rows {
            partial = true;
            diagnostics
                .push(weftext_messages::UiMessage::error_data_query_host_budget_exhausted().into());
            break;
        }
        let projection = query_projection(note, schema, metadata);
        if projection.qualification != "qualified" {
            partial = true;
            diagnostics.push(
                weftext_messages::UiMessage::error_data_query_note_control_projection_unavailable(
                    weftext_messages::params::ErrorDataQueryNoteControlProjectionUnavailable {
                        entity: note.entity_key.clone(),
                    },
                )
                .into(),
            );
            if projection.budget_exhausted {
                diagnostics.extend(projection.diagnostics.iter().cloned());
            }
            continue;
        }
        if !projection.diagnostics.is_empty() {
            partial = true;
            diagnostics.push(
                weftext_messages::UiMessage::error_data_query_note_type_closure_unavailable(
                    weftext_messages::params::ErrorDataQueryNoteTypeClosureUnavailable {
                        entity: note.entity_key.clone(),
                    },
                )
                .into(),
            );
        }
        if !wanted.iter().all(|t| projection.resolved_types.contains(t)) {
            continue;
        }
        let mut cells = projection
            .fields
            .iter()
            .map(|f| (f.key.clone(), f.cell.clone()))
            .collect::<BTreeMap<_, _>>();
        // Fields outside the applicable Type closure are absent, not arbitrary
        // unknown authored members with a namesake key.
        for f in &schema.fields {
            cells.entry(f.key.clone()).or_insert(Cell::Absent);
        }
        cells.insert(
            "self".into(),
            Cell::value(NativeValue::Text(note.entity_key.clone())),
        );
        cells.insert(
            "types".into(),
            Cell::value(NativeValue::Array(
                projection
                    .types
                    .iter()
                    .cloned()
                    .map(NativeValue::Text)
                    .collect(),
            )),
        );
        for ((name, timestamp), requested) in [
            ("fileCreated", note.file_created),
            ("fileModified", note.file_modified),
        ]
        .into_iter()
        .zip(file_time_reads)
        {
            if !requested {
                continue;
            }
            let cell = timestamp
                .map(|time| {
                    let utc = chrono::DateTime::<chrono::Utc>::from(time);
                    Cell::value(NativeValue::Text(
                        utc.to_rfc3339_opts(chrono::SecondsFormat::AutoSi, true),
                    ))
                })
                .unwrap_or_else(|| Cell::Unavailable {
                    kind: crate::DataErrorKind::Unavailable,
                    diagnostics: vec![],
                    reason: UiMessage::error_data_query_file_time_unavailable().into(),
                });
            cells.insert(name.into(), cell);
        }
        if note.authorized_fields.is_some() {
            cells.insert(
                "self".into(),
                metadata
                    .get(&note.entity_key)
                    .and_then(|m| m.identity.clone())
                    .map(NativeValue::Text)
                    .map(Cell::value)
                    .unwrap_or(Cell::Unavailable {
                        kind: crate::DataErrorKind::Unavailable,
                        diagnostics: Vec::new(),
                        reason:
                            weftext_messages::UiMessage::error_data_query_identity_not_authorized()
                                .into(),
                    }),
            );
            cells.insert(
                "types".into(),
                metadata
                    .get(&note.entity_key)
                    .and_then(|m| m.types.clone())
                    .map(|types| {
                        Cell::value(NativeValue::Array(
                            types.into_iter().map(NativeValue::Text).collect(),
                        ))
                    })
                    .unwrap_or(Cell::Unavailable {
                        kind: crate::DataErrorKind::Unavailable,
                        diagnostics: Vec::new(),
                        reason: weftext_messages::UiMessage::error_data_query_types_not_authorized(
                        )
                        .into(),
                    }),
            );
        }
        cells.insert(
            "title".into(),
            note.title
                .clone()
                .map(NativeValue::Text)
                .map(Cell::value)
                .unwrap_or(Cell::Unavailable {
                kind: crate::DataErrorKind::Unavailable,
                diagnostics: Vec::new(),
                reason:
                    weftext_messages::UiMessage::error_data_query_qualified_title_product_unavailable()
                        .into(),
            }),
        );
        cells.insert(
            "body".into(),
            note.body
                .clone()
                .map(NativeValue::Text)
                .map(Cell::value)
                .unwrap_or(Cell::Unavailable {
                kind: crate::DataErrorKind::Unavailable,
                diagnostics: Vec::new(),
                reason:
                    weftext_messages::UiMessage::error_data_query_qualified_body_product_unavailable()
                        .into(),
            }),
        );
        let products = note
            .products
            .as_ref()
            .filter(|p| p.target == "html" && !p.compile_identity.is_empty());
        if let Some(products) = products {
            cells.insert("title".into(), products.title.clone());
            cells.insert("body".into(), products.body.clone());
            cells.insert("headings".into(), products.headings.clone());
        } else {
            if note.products.is_some() {
                cells.insert(
                    "title".into(),
                    Cell::Unavailable {kind: crate::DataErrorKind::Unavailable, diagnostics: Vec::new(),
                        reason: weftext_messages::UiMessage::error_data_query_qualified_html_product_unavailable().into(),
                    },
                );
                cells.insert(
                    "body".into(),
                    Cell::Unavailable {kind: crate::DataErrorKind::Unavailable, diagnostics: Vec::new(),
                        reason: weftext_messages::UiMessage::error_data_query_qualified_html_product_unavailable().into(),
                    },
                );
            }
            cells.insert(
                "headings".into(),
                Cell::Unavailable {kind: crate::DataErrorKind::Unavailable, diagnostics: Vec::new(),
                    reason: weftext_messages::UiMessage::error_data_query_qualified_html_headings_unavailable().into(),
                },
            );
        }
        cells.extend(parameters.clone());
        let expanded = if let (Some(u), Some(c)) = (&plan.unnest, &unnest) {
            match evaluate(c, &cells, schema, remaining, &env) {
                Ok(Cell::Value {
                    value: NativeValue::Array(a),
                }) => a
                    .into_iter()
                    .enumerate()
                    .map(|(i, v)| {
                        let mut c = cells.clone();
                        c.insert(u.binding.clone(), Cell::value(v));
                        (format!("{}/item/{i}", note.entity_key), c)
                    })
                    .collect(),
                Ok(_) => {
                    partial = true;
                    diagnostics.push(
                        weftext_messages::UiMessage::error_data_query_unnest_input_undecided()
                            .into(),
                    );
                    continue;
                }
                Err(e) => {
                    partial = true;
                    diagnostics.extend(e.into_diagnostics());
                    break;
                }
            }
        } else {
            vec![(note.entity_key.clone(), cells)]
        };
        for (key, cells) in expanded {
            crate::query_checkpoint()?;
            if data_rows.len() >= limits.max_rows {
                partial = true;
                diagnostics.push(
                    weftext_messages::UiMessage::error_data_query_host_budget_exhausted().into(),
                );
                break 'notes;
            }
            if let Some(p) = &predicate {
                match evaluate(p, &cells, schema, remaining, &env) {
                    Ok(Cell::Value {
                        value: NativeValue::Bool(true),
                    }) => {}
                    Ok(Cell::Value {
                        value: NativeValue::Bool(false),
                    }) => continue,
                    Ok(_) => {
                        partial = true;
                        diagnostics.push(
                            weftext_messages::UiMessage::error_data_query_row_filter_undecided(
                                weftext_messages::params::ErrorDataQueryRowFilterUndecided {
                                    row: key.clone(),
                                },
                            )
                            .into(),
                        );
                        continue;
                    }
                    Err(e) => {
                        partial = true;
                        diagnostics.extend(e.into_diagnostics());
                        break 'notes;
                    }
                }
            }
            let eval =
                |c: &Compiled, remaining: &mut u64| evaluate(c, &cells, schema, remaining, &env);
            let values = selects
                .iter()
                .map(|s| eval(s, remaining))
                .collect::<Result<Vec<_>>>();
            let order = orders
                .iter()
                .map(|s| eval(s, remaining))
                .collect::<Result<Vec<_>>>();
            let keys = group_keys
                .iter()
                .map(|s| eval(s, remaining))
                .collect::<Result<Vec<_>>>();
            let agg = aggregates
                .iter()
                .map(|s| s.as_ref().map(|s| eval(s, remaining)).transpose())
                .collect::<Result<Vec<_>>>();
            let (values, order, keys, agg) = match (values, order, keys, agg) {
                (Ok(v), Ok(o), Ok(k), Ok(a)) => (v, o, k, a),
                _ => {
                    partial = true;
                    diagnostics.push(
                        weftext_messages::UiMessage::error_data_query_host_budget_exhausted()
                            .into(),
                    );
                    break 'notes;
                }
            };
            if order
                .iter()
                .any(|c| matches!(c, Cell::Unavailable { .. } | Cell::Invalid { .. }))
            {
                partial = true;
                diagnostics.push(
                    weftext_messages::UiMessage::error_data_query_row_sort_input_undecided(
                        weftext_messages::params::ErrorDataQueryRowSortInputUndecided {
                            row: key.clone(),
                        },
                    )
                    .into(),
                );
            }
            let row = QueryRow {
                key,
                entity_key: Some(note.entity_key.clone()),
                path: Some(note.path.clone()),
                revision: Some(note.revision.clone()),
                cells: columns
                    .iter()
                    .zip(values)
                    .map(|(c, v)| (c.name.clone(), v))
                    .collect(),
                read_only: lifecycle == "trash" || plan.unnest.is_some(),
                lifecycle: Some(note.lifecycle.clone()),
            };
            data_rows.push((row, order, keys, agg));
        }
    }
    if let Some(group) = &plan.group {
        let mut grouped: BTreeMap<String, GroupBucket> = BTreeMap::new();
        for (_, _, keys, agg) in data_rows {
            crate::query_checkpoint()?;
            if keys
                .iter()
                .any(|k| matches!(k, Cell::Invalid { .. } | Cell::Unavailable { .. }))
            {
                partial = true;
                diagnostics.push(
                    weftext_messages::UiMessage::error_data_query_advanced_group_key_undecided()
                        .into(),
                );
                continue;
            }
            let k = match canonical_cells(&keys, &group_keys) {
                Ok(k) => k,
                Err(e) => {
                    partial = true;
                    diagnostics.extend(e.into_diagnostics());
                    continue;
                }
            };
            grouped
                .entry(k)
                .or_insert_with(|| (keys, vec![]))
                .1
                .push(agg);
        }
        if group.keys.is_empty() && grouped.is_empty() {
            grouped.insert("[]".into(), (vec![], vec![]));
        }
        for (key, (keys, values)) in grouped {
            crate::query_checkpoint()?;
            let mut cells = group
                .keys
                .iter()
                .zip(keys)
                .map(|(k, v)| (k.name.clone(), v))
                .collect::<BTreeMap<_, _>>();
            for (i, aggregate) in group.aggregates.iter().enumerate() {
                let values = values.iter().map(|r| r[i].as_ref()).collect::<Vec<_>>();
                let cell = aggregate_cell(
                    &aggregate.op,
                    &values,
                    aggregates[i].as_ref().map(|c| &c.ty),
                );
                if matches!(cell, Cell::Invalid { .. } | Cell::Unavailable { .. }) {
                    partial = true;
                }
                cells.insert(aggregate.name.clone(), cell);
            }
            rows.push(QueryRow {
                key: format!("group:{key}"),
                entity_key: None,
                path: None,
                revision: None,
                cells,
                read_only: true,
                lifecycle: None,
            });
        }
    } else {
        data_rows.sort_by(|(a, ak, _, _), (b, bk, _, _)| {
            for (((a, b), order), compiled) in ak.iter().zip(bk).zip(&plan.order).zip(&orders) {
                let mut c = compare_cell(a, b, &order.nulls, &compiled.ty);
                if order.descending && a.native().is_some() && b.native().is_some() {
                    c = c.reverse();
                }
                if !c.is_eq() {
                    return c;
                }
            }
            a.key.cmp(&b.key)
        });
        rows = data_rows.into_iter().map(|(r, _, _, _)| r).collect();
    }
    if env.tag_partial.load(AtomicOrdering::Relaxed) {
        partial = true;
        diagnostics.push(
            weftext_messages::UiMessage::error_data_query_advanced_tag_structure_input_unavailable(
            )
            .into(),
        );
    }
    if env.provider_partial.load(AtomicOrdering::Relaxed) {
        partial = true;
        diagnostics.push(
            weftext_messages::UiMessage::error_data_query_advanced_temporal_expansion_partial()
                .into(),
        );
    }
    if env.native_budget_partial.load(AtomicOrdering::Relaxed) {
        partial = true;
        diagnostics.push(weftext_messages::UiMessage::error_data_query_advanced_consumed_field_decoder_budget_exhausted().into());
    }
    let total_known = rows.len();
    let limited = plan.take.is_some_and(|n| n < rows.len());
    if let Some(n) = plan.take {
        rows.truncate(n);
    }
    Ok(QueryResult {
        cut_id: input.cut_id.clone(),
        schema_revision: input.schema_revision.clone(),
        rows,
        coverage: if partial { "partial" } else { "complete" }.into(),
        freshness: input.freshness.clone(),
        diagnostics,
        total_known,
        limited,
        aggregate_exact: !partial,
        runtime: "cel-rust 0.15.0; weftext.query.cel.v1".into(),
        terminal_schema: if let Some(group) = &plan.group {
            group
                .keys
                .iter()
                .zip(&group_keys)
                .map(|(k, c)| (k.name.clone(), c.ty.clone()))
                .chain(
                    group
                        .aggregates
                        .iter()
                        .zip(&aggregates)
                        .map(|(a, c)| (a.name.clone(), aggregate_output_type(&a.op, c.as_ref()))),
                )
                .collect()
        } else {
            columns
                .iter()
                .zip(&selects)
                .map(|(c, s)| (c.name.clone(), s.ty.clone()))
                .collect()
        },
    })
}
fn in_directory(path: &str, scope: &QueryScope) -> bool {
    let Some(dir) = &scope.directory else {
        return true;
    };
    let dir = dir.replace('\\', "/").trim_end_matches('/').to_string();
    let path = path.replace('\\', "/");
    let parent = path.rsplit_once('/').map_or("", |(p, _)| p);
    parent == dir
        || scope.descendants
            && parent
                .strip_prefix(&dir)
                .is_some_and(|rest| rest.starts_with('/'))
}
pub(crate) fn orderable(ty: &QType) -> bool {
    matches!(ty,QType::Scalar(s)if !matches!(s.as_str(),"none"|"schema_ref"))
}
fn compare_typed(a: &NativeValue, b: &NativeValue, ty: &QType) -> Result<Ordering> {
    match ty {
        QType::Scalar(s) if s == "exact_decimal" || s == "exact_seconds" => {
            Ok(ExactDecimal::parse(a.text().ok_or_else(|| {
                DataError::new(
                    weftext_messages::UiMessage::error_data_query_exact_decimal_expected(),
                )
            })?)?
            .compare(&ExactDecimal::parse(b.text().ok_or_else(|| {
                DataError::new(
                    weftext_messages::UiMessage::error_data_query_exact_decimal_expected(),
                )
            })?)?))
        }
        QType::Scalar(s) if s == "instant" => {
            Ok(ExactInstant::parse(a.text().ok_or_else(|| {
                DataError::new(weftext_messages::UiMessage::error_data_query_instant_expected())
            })?)?
            .compare(&ExactInstant::parse(b.text().ok_or_else(|| {
                DataError::new(weftext_messages::UiMessage::error_data_query_instant_expected())
            })?)?))
        }
        _ => compare_native(a, b),
    }
}
pub(crate) fn compare_cell(a: &Cell, b: &Cell, nulls: &str, ty: &QType) -> Ordering {
    match (a.native(), b.native()) {
        (Some(a), Some(b)) => compare_typed(a, b, ty).unwrap_or(Ordering::Equal),
        (None, None) => a.state().cmp(b.state()),
        (None, Some(_)) => {
            if nulls == "first" {
                Ordering::Less
            } else {
                Ordering::Greater
            }
        }
        (Some(_), None) => {
            if nulls == "first" {
                Ordering::Greater
            } else {
                Ordering::Less
            }
        }
    }
}
pub(crate) fn canonical_cells(c: &[Cell], compiled: &[Compiled]) -> Result<String> {
    Ok(serde_json::to_string(
        &c.iter()
            .zip(compiled)
            .map(|(v, c)| match v {
                Cell::Value { value } => canonical_native(value, &c.ty),
                v => Ok(serde_json::to_string(v)?),
            })
            .collect::<Result<Vec<_>>>()?,
    )?)
}
pub(crate) fn canonical_native(v: &NativeValue, ty: &QType) -> Result<String> {
    if let QType::Union(variants) = ty {
        let matching = variants
            .iter()
            .filter(|t| matches!(t,QType::Scalar(s)if scalar_valid(s,v)))
            .collect::<Vec<_>>();
        if matching.len() == 1 {
            return canonical_native(v, matching[0]);
        }
        let structural = variants
            .iter()
            .filter(|t| {
                matches!(
                    (t, v),
                    (QType::Record(_), NativeValue::Record(_))
                        | (QType::List(_), NativeValue::Array(_))
                )
            })
            .collect::<Vec<_>>();
        if structural.len() == 1 {
            return canonical_native(v, structural[0]);
        }
        fn exact_text(t: &QType) -> bool {
            match t {
                QType::Scalar(s) => {
                    matches!(s.as_str(), "exact_decimal" | "exact_seconds" | "instant")
                }
                QType::List(t) | QType::Map(t) => exact_text(t),
                QType::Record(m) => m.values().any(exact_text),
                QType::Union(v) => v.iter().any(exact_text),
                _ => false,
            }
        }
        if variants.iter().any(exact_text) {
            return Err(DataError::new(
                weftext_messages::UiMessage::error_data_query_union_equality_requires_selected_schema_branch(),
            ));
        }
    }
    if matches!(ty,QType::Scalar(s)if matches!(s.as_str(),"decimal"|"exact_decimal"|"exact_seconds"))
    {
        let s = match v {
            NativeValue::Decimal(s) | NativeValue::Text(s) => s,
            _ => {
                return Err(DataError::new(
                    weftext_messages::UiMessage::error_data_query_invalid_decimal_key(),
                ));
            }
        };
        let n = ExactDecimal::parse(s)?;
        let mut coefficient = n.coefficient;
        let mut scale = n.scale;
        while scale > 0
            && &coefficient % num_bigint::BigInt::from(10) == num_bigint::BigInt::from(0)
        {
            coefficient /= 10;
            scale -= 1;
        }
        return Ok(format!("decimal:{coefficient}:{scale}"));
    }
    if matches!(ty,QType::Scalar(s)if s=="instant") {
        let n = ExactInstant::parse(v.text().ok_or_else(|| {
            DataError::new(weftext_messages::UiMessage::error_data_query_invalid_instant_key())
        })?)?;
        let fraction = canonical_native(
            &NativeValue::Text(n.fraction.spelling()),
            &scalar("exact_decimal"),
        )?;
        return Ok(format!("instant:{}:{fraction}", n.utc_seconds));
    }
    match v {
        NativeValue::Array(a) => {
            let item = if let QType::List(t) = ty {
                t.as_ref()
            } else {
                &QType::Any
            };
            Ok(format!(
                "array:{}",
                serde_json::to_string(
                    &a.iter()
                        .map(|v| canonical_native(v, item))
                        .collect::<Result<Vec<_>>>()?
                )?
            ))
        }
        NativeValue::Record(a) => {
            let mut members = BTreeMap::new();
            for m in a {
                let member = if let QType::Record(t) = ty {
                    t.get(&m.key).unwrap_or(&QType::Any)
                } else {
                    &QType::Any
                };
                members.insert(&m.key, canonical_native(&m.value, member)?);
            }
            Ok(format!("record:{}", serde_json::to_string(&members)?))
        }
        NativeValue::Decimal(_) => canonical_native(v, &scalar("decimal")),
        NativeValue::Float(s) if s.parse::<f64>().is_ok_and(|f| f == 0.0) => Ok("float:0".into()),
        _ => Ok(serde_json::to_string(v)?),
    }
}
pub(crate) fn compile_aggregate(
    metric: &QueryAggregate,
    schema: &Schema,
    vars: &BTreeMap<String, QType>,
) -> Result<Option<Compiled>> {
    if metric.op == "count" {
        if metric.expr.is_some() {
            return Err(DataError::new(
                UiMessage::error_data_query_row_count_aggregate_rejects_expression(),
            ));
        }
        return Ok(None);
    }
    if !matches!(
        metric.op.as_str(),
        "sum" | "avg" | "min" | "max" | "countValues" | "countDistinct"
    ) {
        return Err(DataError::new(
            UiMessage::error_data_query_unknown_aggregate(),
        ));
    }
    let expr = metric.expr.as_deref().ok_or_else(|| {
        DataError::new(UiMessage::error_data_query_aggregate_expression_required())
    })?;
    let compiled = compile(expr, schema, vars)?;
    match metric.op.as_str() {
        "sum" | "avg" if !matches!(&compiled.ty, QType::Scalar(s) if matches!(s.as_str(), "int" | "decimal" | "exact_decimal")) =>
        {
            return Err(DataError::new(
                UiMessage::error_data_query_numeric_metric_type(),
            ));
        }
        "min" | "max" if !orderable(&compiled.ty) => {
            return Err(DataError::new(
                UiMessage::error_data_query_advanced_min_max_requires_scalar_comparator(),
            ));
        }
        _ => {}
    }
    Ok(Some(compiled))
}

pub(crate) fn aggregate_output_type(op: &str, expr: Option<&Compiled>) -> QType {
    match op {
        "count" | "countValues" | "countDistinct" => scalar("int"),
        "avg" => scalar("exact_decimal"),
        _ => expr.expect("validated aggregate expression").ty.clone(),
    }
}

/// Round once at the end. Preserve input precision above the 28-place minimum;
/// exact halves round to the even last place, independently of host floats.
fn mean_of_values(values: &[&NativeValue]) -> Result<NativeValue> {
    use num_bigint::{BigInt, Sign};
    let mut sum = ExactDecimal::parse("0")?;
    for value in values {
        crate::query_checkpoint()?;
        let (NativeValue::Int(text) | NativeValue::Decimal(text) | NativeValue::Text(text)) = value
        else {
            return Err(DataError::new(
                UiMessage::error_data_query_numeric_metric_type(),
            ));
        };
        sum = sum.add(&ExactDecimal::parse(text)?);
    }
    let scale = sum.scale.max(28);
    let scaled = sum.coefficient * BigInt::from(10).pow(scale - sum.scale);
    let denominator = BigInt::from(values.len());
    let remainder = scaled.magnitude() % denominator.magnitude();
    let twice = BigInt::from(remainder) * 2;
    let mut coefficient = &scaled / &denominator;
    if twice > denominator || (twice == denominator && &coefficient % 2 != BigInt::from(0)) {
        coefficient += if scaled.sign() == Sign::Minus { -1 } else { 1 };
    }
    let value = ExactDecimal { coefficient, scale }.spelling();
    let value = value.trim_end_matches('0').trim_end_matches('.');
    ExactDecimal::parse(value)?;
    Ok(NativeValue::Text(value.into()))
}

pub(crate) fn aggregate_cell(op: &str, values: &[Option<&Cell>], ty: Option<&QType>) -> Cell {
    if op == "count" {
        return Cell::value(NativeValue::Int(values.len().to_string()));
    }
    let vals = values.iter().filter_map(|v| *v).collect::<Vec<_>>();
    if vals.iter().any(|v| {
        matches!(v, Cell::Unavailable { .. } | Cell::Invalid { .. })
            || (matches!(v, Cell::Absent) && !matches!(op, "countValues" | "countDistinct" | "avg"))
    }) {
        return Cell::Unavailable {
            kind: crate::DataErrorKind::Unavailable,
            diagnostics: Vec::new(),
            reason: weftext_messages::UiMessage::error_data_query_aggregate_input_undecided()
                .into(),
        };
    }
    let vals = vals.iter().filter_map(|v| v.native()).collect::<Vec<_>>();
    if op == "countValues" {
        return Cell::value(NativeValue::Int(vals.len().to_string()));
    }
    if op == "countDistinct" {
        let mut unique = BTreeSet::new();
        let ty = ty.expect("validated distinct metric expression");
        for value in vals {
            let result = crate::query_checkpoint().and_then(|()| canonical_native(value, ty));
            match result {
                Ok(key) => {
                    unique.insert(key);
                }
                Err(error) => return Cell::unavailable_error(error),
            }
        }
        return Cell::value(NativeValue::Int(unique.len().to_string()));
    }
    if vals.is_empty() {
        return Cell::Absent;
    }
    if op == "avg" {
        return mean_of_values(&vals)
            .map(Cell::value)
            .unwrap_or_else(Cell::unavailable_error);
    }
    if op == "sum" {
        if matches!(ty,Some(QType::Scalar(s))if s=="exact_decimal") {
            let sum = vals
                .iter()
                .try_fold(ExactDecimal::parse("0").unwrap(), |a, v| {
                    v.text()
                        .and_then(|s| ExactDecimal::parse(s).ok())
                        .map(|b| a.add(&b))
                });
            return sum
                .map(|s| Cell::value(NativeValue::Text(s.spelling())))
                .unwrap_or(Cell::Unavailable {
                kind: crate::DataErrorKind::Unavailable,
                diagnostics: Vec::new(),
                reason:
                    weftext_messages::UiMessage::error_data_query_exact_decimal_sum_type_mismatch()
                        .into(),
            });
        }
        let first = vals[0];
        return match first {
            NativeValue::Int(_) => {
                let sum = vals
                    .iter()
                    .try_fold(0i64, |a, v| a.checked_add(v.integer()?));
                sum.map(|s| Cell::value(NativeValue::Int(s.to_string())))
                    .unwrap_or(Cell::Invalid {
                        diagnostics: vec![weftext_messages::UiMessage::error_data_query_i64_sum_overflow_or_type_mismatch().into()],
                        value: None,
                    })
            }
            NativeValue::Decimal(_) => {
                let sum = vals
                    .iter()
                    .try_fold(ExactDecimal::parse("0").unwrap(), |a, v| match v {
                        NativeValue::Decimal(s) => ExactDecimal::parse(s).ok().map(|b| a.add(&b)),
                        _ => None,
                    });
                sum.map(|s| Cell::value(NativeValue::Decimal(s.spelling())))
                    .unwrap_or(Cell::Unavailable {kind: crate::DataErrorKind::Unavailable, diagnostics: Vec::new(),
                        reason: weftext_messages::UiMessage::error_data_query_decimal_sum_type_mismatch().into(),
                    })
            }
            _ => Cell::Invalid {
                diagnostics: vec![
                    weftext_messages::UiMessage::error_data_query_sum_supports_integer_or_native_exact_decimal().into(),
                ],
                value: None,
            },
        };
    }
    let mut chosen = vals[0];
    for v in &vals[1..] {
        match compare_typed(v, chosen, ty.unwrap_or(&QType::Any)) {
            Ok(c) if op == "min" && c.is_lt() || op == "max" && c.is_gt() => chosen = v,
            Ok(_) => {}
            Err(_) => {
                return Cell::Unavailable {
                    kind: crate::DataErrorKind::Unavailable,
                    diagnostics: Vec::new(),
                    reason:
                        weftext_messages::UiMessage::error_data_query_aggregate_comparator_unavailable()
                            .into(),
                };
            }
        }
    }
    Cell::value(chosen.clone())
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SavedQuery {
    pub key: String,
    pub label: String,
    pub binding: SavedQueryBinding,
    pub plan: QueryPlan,
}
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct SavedQueryBinding {
    pub schema: String,
    pub revision: String,
    pub language: String,
}
/// Direct definitions remain owner-local. Current/pinned selection is resolved
/// from supplied immutable history and never falls back to a latest namesake.
pub fn saved_queries(source: &str) -> Result<Vec<SavedQuery>> {
    use typst_syntax::{
        Source,
        ast::{self, AstNode},
    };
    let parsed = Source::detached(source);
    if !parsed.root().errors_and_warnings().0.is_empty() {
        return Err(DataError::new(
            weftext_messages::UiMessage::error_data_query_saved_definition_source_incomplete(),
        ));
    }
    let labels = parsed
        .root()
        .children()
        .filter_map(|n| n.cast::<ast::Label>())
        .map(|l| l.get().to_string())
        .filter(|l| l.starts_with("weftext-query-"))
        .collect::<Vec<_>>();
    let mut keys = BTreeSet::new();
    let mut out = vec![];
    for label in labels {
        let Some(range) = weftext_engine::certify_metadata_declaration(source, &label) else {
            return Err(DataError::unavailable(
                weftext_messages::UiMessage::error_data_query_saved_query_binding_unavailable(),
            ));
        };
        let call = parsed
            .root()
            .children()
            .filter_map(|n| n.cast::<ast::FuncCall>())
            .find(|c| {
                parsed
                    .find(c.to_untyped().span())
                    .is_some_and(|n| n.range().start == range.from)
            })
            .ok_or_else(|| {
                DataError::new(weftext_messages::UiMessage::error_data_query_query_call_missing())
            })?;
        let expr = call
            .args()
            .items()
            .find_map(|a| {
                if let ast::Arg::Pos(e) = a {
                    Some(e)
                } else {
                    None
                }
            })
            .ok_or_else(|| {
                DataError::new(
                    weftext_messages::UiMessage::error_data_query_query_dictionary_missing(),
                )
            })?;
        let dictionary = expr
            .to_untyped()
            .cast::<ast::Dict>()
            .ok_or_else(|| DataError::new(weftext_messages::UiMessage::error_data_query_saved_query_requires_direct_native_dictionary()))?;
        for item in dictionary.items() {
            let (key, value) = match item {
                ast::DictItem::Named(n) => (n.name().get().to_string(), n.expr()),
                ast::DictItem::Keyed(n) => {
                    let key = n.key().to_untyped().cast::<ast::Str>().ok_or_else(|| {
                        DataError::new(
                            weftext_messages::UiMessage::error_data_query_saved_query_key_computed(
                            ),
                        )
                    })?;
                    (key.get().to_string(), n.expr())
                }
                _ => return Err(DataError::new(
                    weftext_messages::UiMessage::error_data_query_saved_query_dictionary_computed(),
                )),
            };
            if matches!(key.as_str(), "kind" | "key")
                && value.to_untyped().cast::<ast::Str>().is_none()
            {
                return Err(DataError::new(
                    weftext_messages::UiMessage::error_data_query_saved_query_kind_and_key_require_direct_strings(),
                ));
            }
        }
        let value = crate::native::decode_node(expr.to_untyped(), &parsed)
            .value
            .ok_or_else(|| {
                DataError::new(weftext_messages::UiMessage::error_data_query_saved_query_computed())
            })?;
        let record = value.record().ok_or_else(|| {
            DataError::new(
                weftext_messages::UiMessage::error_data_query_saved_query_requires_dictionary(),
            )
        })?;
        let allowed = [
            "kind",
            "key",
            "binding",
            "scope",
            "types",
            "where",
            "select",
            "order",
            "take",
            "group",
            "unnest",
            "advanced",
            "parameters",
        ];
        if record.iter().any(|m| !allowed.contains(&m.key.as_str())) {
            return Err(DataError::new(
                weftext_messages::UiMessage::error_data_query_unknown_saved_query_member(),
            ));
        }
        if value.member("kind").and_then(NativeValue::text) != Some("weftext.query") {
            return Err(DataError::new(
                weftext_messages::UiMessage::error_data_query_incorrect_query_role(),
            ));
        }
        let key = value
            .member("key")
            .and_then(NativeValue::text)
            .filter(|s| uuid_v4(s))
            .ok_or_else(|| {
                DataError::new(
                    weftext_messages::UiMessage::error_data_query_saved_query_key_requires_uuid_v4(
                    ),
                )
            })?
            .to_string();
        if !keys.insert(key.clone()) {
            return Err(DataError::new(
                weftext_messages::UiMessage::error_data_query_duplicate_saved_query_key(),
            ));
        }
        let binding: SavedQueryBinding =
            serde_json::from_value(native_json(value.member("binding").ok_or_else(|| {
                DataError::new(
                    weftext_messages::UiMessage::error_data_query_schema_binding_missing(),
                )
            })?)?)?;
        if binding.language != "weftext.query.cel.v1"
            || !scalar_valid("schema_ref", &NativeValue::Text(binding.schema.clone()))
            || !scalar_valid(
                "config_revision",
                &NativeValue::Text(binding.revision.clone()),
            )
        {
            return Err(DataError::new(
                weftext_messages::UiMessage::error_data_query_unsupported_saved_query_baseline_or_profile(),
            ));
        }
        let mut json = crate::query_advanced::saved_plan_json(&value)?;
        json.as_object_mut()
            .unwrap()
            .retain(|k, _| !matches!(k.as_str(), "kind" | "key" | "binding"));
        if let Some(scope) = json
            .get_mut("scope")
            .and_then(serde_json::Value::as_object_mut)
            && scope.remove("library").is_some_and(|v| v != "current")
        {
            return Err(DataError::new(
                weftext_messages::UiMessage::error_data_query_saved_scope_library_must_be_current_owner(),
            ));
        }
        let plan: QueryPlan = serde_json::from_value(json)?;
        out.push(SavedQuery {
            key,
            label,
            binding,
            plan,
        });
    }
    Ok(out)
}
fn native_json(v: &NativeValue) -> Result<serde_json::Value> {
    Ok(match v {
        NativeValue::None => serde_json::Value::Null,
        NativeValue::Text(s) => s.clone().into(),
        NativeValue::Bool(b) => (*b).into(),
        NativeValue::Int(s) => s
            .parse::<i64>()
            .map_err(|_| {
                DataError::new(weftext_messages::UiMessage::error_data_query_invalid_integer())
            })?
            .into(),
        NativeValue::Array(a) => {
            serde_json::Value::Array(a.iter().map(native_json).collect::<Result<Vec<_>>>()?)
        }
        NativeValue::Record(a) => serde_json::Value::Object(
            a.iter()
                .map(|m| Ok((m.key.clone(), native_json(&m.value)?)))
                .collect::<Result<serde_json::Map<_, _>>>()?,
        ),
        _ => {
            return Err(DataError::new(
                weftext_messages::UiMessage::error_data_query_saved_query_requires_native_structural_values(),
            ));
        }
    })
}
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "mode", rename_all = "camelCase")]
pub enum DefinitionSelection {
    Current { key: String },
    Pinned { key: String, revision: String },
}
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DefinitionRevision {
    pub revision: String,
    pub source: String,
    pub current: bool,
}
pub fn select_definition(
    selection: &DefinitionSelection,
    history: &[DefinitionRevision],
) -> Result<SavedQuery> {
    let (key, revision) = match selection {
        DefinitionSelection::Current { key } => (key, None),
        DefinitionSelection::Pinned { key, revision } => (key, Some(revision)),
    };
    let selected = history
        .iter()
        .filter(|v| revision.map_or(v.current, |r| &v.revision == r))
        .collect::<Vec<_>>();
    if selected.len() != 1 {
        return Err(DataError::unavailable(
            weftext_messages::UiMessage::error_data_query_definition_revision_not_retained_or_ambiguous(),
        ));
    }
    saved_queries(&selected[0].source)?
        .into_iter()
        .find(|v| &v.key == key)
        .ok_or_else(|| {
            DataError::unavailable(
                weftext_messages::UiMessage::error_data_query_definition_key_missing_at_revision(),
            )
        })
}

/// Insert a Core-reserved definition key or replace its exact direct declaration.
/// Core must verify the supplied binding revision is installed and preserve the
/// original key for updates. This transformation performs no filesystem IO.
pub fn upsert_saved_query(
    source: &str,
    existing_key: Option<&str>,
    key: &str,
    label: &str,
    binding: &SavedQueryBinding,
    plan: &QueryPlan,
    schema: &Schema,
) -> Result<FieldPatch> {
    upsert_saved_query_impl(
        source,
        existing_key,
        key,
        label,
        binding,
        plan,
        schema,
        None,
        true,
        None,
    )
}
/// The host supplies the exact callee/config closure frozen for this save.
#[allow(clippy::too_many_arguments)]
pub fn upsert_saved_query_with_context(
    source: &str,
    existing_key: Option<&str>,
    key: &str,
    label: &str,
    binding: &SavedQueryBinding,
    plan: &QueryPlan,
    schema: &Schema,
    context: &FrozenAdvancedInput,
) -> Result<FieldPatch> {
    upsert_saved_query_impl(
        source,
        existing_key,
        key,
        label,
        binding,
        plan,
        schema,
        Some(context),
        true,
        None,
    )
}
/// Insert a new embedded declaration at a cursor in the frozen source.
#[allow(clippy::too_many_arguments)]
pub fn insert_saved_query_at(
    source: &str,
    at: usize,
    key: &str,
    label: &str,
    binding: &SavedQueryBinding,
    plan: &QueryPlan,
    schema: &Schema,
    context: &FrozenAdvancedInput,
) -> Result<FieldPatch> {
    upsert_saved_query_impl(
        source,
        None,
        key,
        label,
        binding,
        plan,
        schema,
        Some(context),
        true,
        Some(at),
    )
}
/// Reconstruct only a previously decided save. Core must compare the exact
/// returned bytes with its retained original B and replay the original opId /
/// fingerprint. This never validates against newly observed callee definitions.
pub fn upsert_saved_query_replay(
    source: &str,
    existing_key: Option<&str>,
    key: &str,
    label: &str,
    binding: &SavedQueryBinding,
    plan: &QueryPlan,
    schema: &Schema,
) -> Result<FieldPatch> {
    upsert_saved_query_impl(
        source,
        existing_key,
        key,
        label,
        binding,
        plan,
        schema,
        None,
        false,
        None,
    )
}
#[allow(clippy::too_many_arguments)]
fn upsert_saved_query_impl(
    source: &str,
    existing_key: Option<&str>,
    key: &str,
    label: &str,
    binding: &SavedQueryBinding,
    plan: &QueryPlan,
    schema: &Schema,
    context: Option<&FrozenAdvancedInput>,
    validate: bool,
    insertion: Option<usize>,
) -> Result<FieldPatch> {
    if !uuid_v4(key) || existing_key.is_some_and(|old| old != key) {
        return Err(DataError::new(
            weftext_messages::UiMessage::error_data_query_definition_key_must_remain_core_reserved(
            ),
        ));
    }
    if !label.starts_with("weftext-query-")
        || label.len() <= "weftext-query-".len()
        || !label
            .chars()
            .all(|c| c.is_alphanumeric() || matches!(c, '-' | '_'))
    {
        return Err(DataError::new(
            weftext_messages::UiMessage::error_data_query_query_label_requires_reserved_prefix_and_native_name(),
        ));
    }
    if binding.language != "weftext.query.cel.v1"
        || !scalar_valid("schema_ref", &NativeValue::Text(binding.schema.clone()))
        || !scalar_valid(
            "config_revision",
            &NativeValue::Text(binding.revision.clone()),
        )
    {
        return Err(DataError::new(
            weftext_messages::UiMessage::error_data_query_saved_query_requires_exact_schema_profile_binding(),
        ));
    }
    if validate {
        if let Some(context) = context {
            validate_query_plan_with_context(plan, schema, context)?;
        } else {
            validate_query_plan(plan, schema)?;
        }
    }
    let definitions = saved_queries(source)?;
    if definitions.iter().any(|d| d.key != key && d.label == label) {
        return Err(DataError::new(
            weftext_messages::UiMessage::error_data_query_query_label_conflicts_with_definition(),
        ));
    }
    let mut json = serde_json::to_value(plan)?;
    let object = json.as_object_mut().unwrap();
    object.retain(|_, v| !v.is_null());
    object.insert("kind".into(), "weftext.query".into());
    object.insert("key".into(), key.into());
    object.insert("binding".into(), serde_json::to_value(binding)?);
    object
        .get_mut("scope")
        .unwrap()
        .as_object_mut()
        .unwrap()
        .insert("library".into(), "current".into());
    let mut native = crate::query_advanced::saved_plan_native(&json)?;
    // Optional fields are absent native members; never persist fabricated none.
    if let NativeValue::Record(members) = &mut native {
        members.retain(|m| !matches!(m.value, NativeValue::None));
    }
    let declaration = format!("metadata({}) <{}>", native.to_typst()?, label);
    let (from, to, text) = if let Some(old_key) = existing_key {
        let old = definitions
            .iter()
            .find(|d| d.key == old_key)
            .ok_or_else(|| DataError::new(weftext_messages::UiMessage::error_data_query_selected_definition_not_current_in_source()))?;
        let range = weftext_engine::certify_metadata_declaration(source, &old.label)
            .ok_or_else(|| DataError::unavailable(weftext_messages::UiMessage::error_data_query_definition_writer_binding_unavailable()))?;
        (range.from, range.to, declaration)
    } else {
        if definitions.iter().any(|d| d.key == key) {
            return Err(DataError::new(
                weftext_messages::UiMessage::error_data_query_definition_key_already_exists(),
            ));
        }
        // Keep root identity before every other application declaration. The
        // saved role's safe-prefix proof separately checks its static tree.
        let root =
            weftext_engine::certify_metadata_declaration(source, "weftext").ok_or_else(|| {
                DataError::new(weftext_messages::UiMessage::error_data_query_definition_insertion_requires_qualified_root())
            })?;
        if let Some(at) = insertion {
            let unavailable = || {
                DataError::unavailable(UiMessage::error_engine_editor_body_insertion_unavailable())
            };
            if at < root.to {
                return Err(unavailable());
            }
            let text =
                weftext_engine::format_body_insertion(source, at, &format!("#{declaration}"))
                    .map_err(|_| unavailable())?;
            (at, at, text)
        } else {
            let from = root.to;
            (from, from, format!("\n#{declaration}\n"))
        }
    };
    let patched = format!("{}{}{}", &source[..from], text, &source[to..]);
    let after = saved_queries(&patched)?;
    if !after.iter().any(|d| d.key == key && d.label == label) {
        return Err(DataError::new(
            weftext_messages::UiMessage::error_data_query_saved_query_official_ast_readback_failed(
            ),
        ));
    }
    // Existing root control must retain its qualification and identity.
    let before_root = project(source, schema);
    let after_root = project(&patched, schema);
    if before_root.qualification == "qualified"
        && (after_root.qualification != "qualified" || before_root.id != after_root.id)
    {
        return Err(DataError::new(
            weftext_messages::UiMessage::error_data_query_definition_edit_invalidated_root_qualification(),
        ));
    }
    Ok(FieldPatch {
        from,
        to,
        text,
        source: patched,
    })
}
pub fn validate_query_plan(plan: &QueryPlan, schema: &Schema) -> Result<()> {
    // Validation uses the exact same plan compiler as execution, without reading
    // any rows or claiming a current result. No body/title facts are supplied.
    let input = FrozenQueryInput {
        cut_id: "validation-only".into(),
        schema_revision: "validation-only".into(),
        coverage: "complete".into(),
        freshness: "stale".into(),
        notes: vec![],
        advanced: None,
    };
    crate::query_advanced::validate_advanced_plan(&input, plan, schema)
}
pub(crate) fn json_native(value: &serde_json::Value) -> Result<NativeValue> {
    Ok(match value {
        serde_json::Value::Null => NativeValue::None,
        serde_json::Value::Bool(b) => NativeValue::Bool(*b),
        serde_json::Value::String(s) => NativeValue::Text(s.clone()),
        serde_json::Value::Number(n) => NativeValue::Int(
            n.as_i64()
                .ok_or_else(|| {
                    DataError::new(
                        weftext_messages::UiMessage::error_data_query_query_numeric_values_require_i64(),
                    )
                })?
                .to_string(),
        ),
        serde_json::Value::Array(a) => {
            NativeValue::Array(a.iter().map(json_native).collect::<Result<Vec<_>>>()?)
        }
        serde_json::Value::Object(o) => NativeValue::Record(
            o.iter()
                .filter(|(_, v)| !v.is_null())
                .map(|(key, value)| {
                    Ok(NativeMember {
                        key: key.clone(),
                        value: json_native(value)?,
                    })
                })
                .collect::<Result<Vec<_>>>()?,
        ),
    })
}
