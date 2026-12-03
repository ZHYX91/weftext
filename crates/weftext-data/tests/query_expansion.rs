use serde_json::json;
use std::alloc::{GlobalAlloc, Layout, System};
use std::cell::Cell as LocalCell;
use std::sync::{Arc, atomic::AtomicBool};
use weftext_data::*;

const ID: &str = "32eb9a12-e752-4bfa-8cdf-65e00f23ac26";
const KEY: &str =
    "weftext-node://58c47256-bfce-4d29-a037-b83a3a644fb0/32eb9a12-e752-4bfa-8cdf-65e00f23ac26";

fn input(aliases: Option<&[&str]>, body: &str) -> FrozenQueryInput {
    let aliases = aliases.map_or_else(String::new, |items| {
        let quoted: Vec<_> = items.iter().map(|item| format!("{item:?},")).collect();
        format!(", aliases: ({})", quoted.join(" "))
    });
    FrozenQueryInput {
        cut_id: "cut".into(),
        schema_revision: "schema".into(),
        coverage: "complete".into(),
        freshness: "current".into(),
        advanced: None,
        notes: vec![FrozenNote {
            file_created: None,
            file_modified: None,
            entity_key: KEY.into(),
            path: "Tasks/Task/Task.typ".into(),
            source: format!(
                "#metadata((id: \"{ID}\", types: (\"task\",), status: \"open\"{aliases})) <weftext>\n{body}"
            ),
            revision: "rev".into(),
            lifecycle: "live".into(),
            title: Some("Task".into()),
            body: Some(body.into()),
            authorized_fields: None,
            products: None,
        }],
    }
}

fn plan(terminal: bool) -> QueryPlan {
    let (array, body) = if terminal {
        ("termList", "payload")
    } else {
        ("aliases", "body")
    };
    let mut value = json!({
        "unnest": {"array": array, "binding": "item"},
        "where": format!("item != 'skip' && {body}.startsWith('seed')"),
        "select": [{"name": "value", "expr": "item"}]
    });
    if terminal {
        value["advanced"] = json!({"from": {"select": [
            {"name": "termList", "expr": "aliases"},
            {"name": "payload", "expr": "body"}
        ]}});
    }
    serde_json::from_value(value).unwrap()
}

#[test]
fn expansion_preserves_positions_filter_sort_and_partial_rows() {
    let schema = Schema::bundled().unwrap();
    let frozen = input(Some(&["a", "skip", "a", "z"]), "seed");
    for terminal in [false, true] {
        let mut plan = plan(terminal);
        let result = execute_query(&frozen, &plan, &schema).unwrap();
        let keys: Vec<_> = result.rows.iter().map(|row| row.key.clone()).collect();
        assert_eq!(keys, [0, 2, 3].map(|index| format!("{KEY}/item/{index}")));
        assert!(result.rows.iter().all(|row| row.read_only));
        assert_eq!(result.coverage, "complete");

        plan.order.push(QueryOrder {
            expr: "item".into(),
            descending: true,
            nulls: "last".into(),
        });
        plan.take = Some(1);
        let result = execute_query(&frozen, &plan, &schema).unwrap();
        assert_eq!(result.rows[0].key, format!("{KEY}/item/3"));
        assert_eq!(result.total_known, 3);
        assert!(result.limited);

        let budget = QueryBudget {
            max_rows: 1,
            ..Default::default()
        };
        let partial = execute_query_with_budget(&frozen, &plan, &schema, &budget).unwrap();
        assert_eq!(partial.rows[0].key, format!("{KEY}/item/0"));
        assert_eq!(partial.coverage, "partial");
        assert!(!partial.aggregate_exact);

        let error = with_query_stop(Arc::new(AtomicBool::new(true)), || {
            execute_query(&frozen, &plan, &schema)
        })
        .unwrap_err();
        assert_eq!(
            error.description().explanation,
            UiMessage::error_api_data_query_cancelled()
        );
    }
}

#[test]
fn expansion_preserves_empty_missing_and_grouped_values() {
    let schema = Schema::bundled().unwrap();
    for terminal in [false, true] {
        let mut plan = plan(terminal);
        for (aliases, coverage) in [(Some(&[][..]), "complete"), (None, "partial")] {
            let result = execute_query(&input(aliases, "seed"), &plan, &schema).unwrap();
            assert!(result.rows.is_empty());
            assert_eq!(result.coverage, coverage);
        }

        plan.select.clear();
        plan.group = Some(QueryGroup {
            keys: vec![QueryColumn {
                name: "value".into(),
                expr: "item".into(),
            }],
            aggregates: vec![QueryAggregate {
                name: "quantity".into(),
                op: "count".into(),
                expr: None,
            }],
        });
        let frozen = input(Some(&["a", "skip", "a", "z"]), "seed");
        let result = execute_query(&frozen, &plan, &schema).unwrap();
        assert!(result.aggregate_exact);
        assert_eq!(result.rows.len(), 2);
        let group = result
            .rows
            .iter()
            .find(|row| row.cells["value"].native() == Some(&NativeValue::Text("a".into())))
            .unwrap();
        assert_eq!(
            group.cells["quantity"].native(),
            Some(&NativeValue::Int("2".into()))
        );
    }
}

// Count requested bytes on the benchmark thread during the production query.
// Setup, result validation and other concurrent tests are outside the count.
struct CountingAllocator;
thread_local! {
    static BYTES: LocalCell<Option<usize>> = const { LocalCell::new(None) };
}

fn count_allocation(pointer: *mut u8, bytes: usize) -> *mut u8 {
    if !pointer.is_null() {
        let _ = BYTES.try_with(|total| total.set(total.get().map(|n| n + bytes)));
    }
    pointer
}

// SAFETY: System owns every allocation. The additional bookkeeping only
// touches an allocation-free thread-local cell and leaves pointer/layout pairs intact.
unsafe impl GlobalAlloc for CountingAllocator {
    unsafe fn alloc(&self, layout: Layout) -> *mut u8 {
        count_allocation(unsafe { System.alloc(layout) }, layout.size())
    }

    unsafe fn dealloc(&self, ptr: *mut u8, layout: Layout) {
        unsafe { System.dealloc(ptr, layout) };
    }

    unsafe fn realloc(&self, ptr: *mut u8, layout: Layout, size: usize) -> *mut u8 {
        count_allocation(unsafe { System.realloc(ptr, layout, size) }, size)
    }
}

#[global_allocator]
static ALLOCATOR: CountingAllocator = CountingAllocator;

#[test]
#[ignore = "synthetic production query allocation benchmark"]
fn query_expansion_allocations() {
    let aliases = (0..1000).map(|i| format!("term-{i}")).collect::<Vec<_>>();
    let terms = aliases.iter().map(String::as_str).collect::<Vec<_>>();
    let frozen = input(Some(&terms), &"seed".repeat(64 * 1024));
    let schema = Schema::bundled().unwrap();
    let budget = QueryBudget {
        max_rows: 1,
        ..Default::default()
    };
    for terminal in [false, true] {
        let plan = plan(terminal);
        BYTES.set(Some(0));
        let result = execute_query_with_budget(&frozen, &plan, &schema, &budget);
        let allocated = BYTES.replace(None).unwrap();
        let result = result.unwrap();
        assert_eq!(result.rows[0].key, format!("{KEY}/item/0"));
        assert_eq!(result.coverage, "partial");
        println!(
            "path={},aliases=1000,body_bytes=262144,max_rows=1,allocated_bytes={allocated}",
            if terminal { "terminal" } else { "leaf" }
        );
    }
}
