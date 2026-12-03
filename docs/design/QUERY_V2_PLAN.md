---
source_language: zh-CN
translation_of: QUERY_V2_PLAN.zh-CN.md
translation_status: synced
---

[简体中文](QUERY_V2_PLAN.zh-CN.md)

# Query refactoring scope and acceptance criteria

WefText is in development. It has no user notes, deployed queries or production data. Update the repository's examples and fixtures alongside the implementation. Each replacement covers readers, writers, examples, tests and both documentation languages, and removes the superseded format, parser branches and adapters.

## Repository baseline

This inventory describes main at `bd0aad3b`. See [RQ15](../REQUIREMENTS.md) and the [Query technical design](FEATURES.md) for product requirements. [MVP](../MVP.md) records the scope of runtime acceptance.

| Surface | Existing behavior | Acceptance focus |
| --- | --- | --- |
| `weftext-data/src/query.rs` and `query_advanced.rs` | Type-checked CEL, UNNEST, multiple sort keys, grouping keys and aggregates, DISTINCT, relations and saved calls | Share parameter and condition semantics. Specify ordering, empty states, cost and cancellation. Measure record lookup/equality and per-row context and AST cloning |
| Local, hosted and embedded queries | Scopes, plans, parameters and frozen inputs reach the shared evaluator | Use one definition contract for the API, saves, calls, native Typst, copy and sync checks. Execute one definition with different inputs |
| `app/src/query-panel.ts` and `query-plan-controls.ts` | Local table, list, board, calendar and numeric bar chart. Builder surfaces expose different operator sets | Align applicable operators and explanations. Qualify multiple metrics, embedded views and hosted views per actual surface |
| Text and search | The panel can compile user text into title or body CEL substring conditions | Keep exact substring semantics distinct. Specify scopes, tokenization, phrase, all, any and excluded terms. Compose search with property filters |
| Product checks | Linux frontend checks and real Windows Rust, HTTP and package gates exist | Run regressions through each product entry. Record design-model and source evidence separately from browser and platform results |

## User operations

1. Support nested all/any/negated groups within a documented depth, with editing, removal and reordering. Offer equality, inequality, all four ordered comparisons, contains, prefixes, suffixes, membership, emptiness and state predicates as applicable to each field. Bind any/all conditions to the same record in a collection. Support array expansion, unions and nested members.
2. Scope search to titles, bodies, headings and authorized properties. Specify Chinese and English tokenization, Unicode, case handling, term order and phrases. Test match locations, snippets and ordering. Fuzzy matching and relevance ranking require an implementation and quality evidence.
3. Specify relation types, directions, depth and deduplication. Start with direct and bounded two-hop traversals. Cover repeated edges, cycles, missing and unauthorized targets, excess fan-out and stable results. Greater depth needs its own cost model.
4. Cover today, yesterday, this and last week/month/quarter/year, the past or next N days and custom ranges. Freeze one instant, timezone and rule version for the run. Handle civil dates and instants separately. Cover month boundaries, leap days and daylight-saving transitions.
5. Declarations describe names, types, labels, help, required inputs and defaults. The caller supplies values separately. Cover text, exact numbers, booleans, date/time, enums, multi-select, node/tag references and explicit nulls. Validate names, types and defaults statically. Demonstrate reuse of the same definition with different arguments.
6. Align the builder and runtime for multi-key sorting, null/missing placement, stable ties, multiple grouping keys and metrics. Verify count, distinct count, sum, average, min and max for each applicable type. Mixed currency or units require an explicitly versioned conversion. Table, list, board, calendar, chart, summary and export consume a frozen result. Switching presentation preserves membership and revision.

Task start and due fields accept civil dates, offset instants and calendar dates with retained precision. Relative date filters use an explicit IANA time zone. Bounded windows match overlapping periods; before/through today require the entire period to end before the cutoff. Next week begins on the following Monday. Ordering uses an explicit `calendarDayBound(due, "Asia/Shanghai", "first")` to sort by earliest possible day; `"last"` returns the latest possible day. The original precision is retained. Missing values follow the specified null placement.

Grouped metrics distinguish total rows (`count`), filled values (`countValues`), typed distinct values (`countDistinct`) and the average of filled values (`avg`). Missing and explicit nulls are excluded from the last three metrics; invalid or unavailable values leave the metric undecided. An empty average is absent. Integer and exact decimal averages use an integer coefficient, rounding once at 28 decimal places (or the original precision if greater) with ties to even.

Inside an embedded query, `self` is the candidate note and `host.note` is the containing note. A saved query called from an embedded occurrence keeps that occurrence’s host. For a meeting template with a participant list of node references, `host.note in participants` filters by the person whose page is open. Hosted access additionally checks the identity product on the actual containing resource. Standalone queries can use an explicit node parameter instead.

## Expressions and execution

The visual and expression editors share a canonical plan. Evaluate CEL syntax, static checks, extensions, diagnostics and runtime costs against real workloads. A retained CEL profile needs consistent typed constructors, collection operations and stable diagnostics, and excludes ambient I/O, network, dynamic evaluation and arbitrary callbacks. Preserve the source of expressions the builder cannot edit losslessly. The full-plan editor is separate from ordinary condition editing.

Build each snapshot from one frozen input. Preserve absent, null, invalid and unavailable states. Report coverage and freshness separately. Keep order, occurrence identity and paging stable. Recheck current permission on every page and action, and stop delivery on revocation. Keep grouped, aggregated, distinct and ambiguous-origin rows read-only. Describe the precise consistency boundary across authorities.

## Performance evidence

Generate deterministic fixtures of 1k, 10k, 50k and 100k entities with representative field lengths, nested values and high-cardinality groups. Record hardware, build mode, data shape and seed. Cover indexed and unindexed filters, full text, collections, sorting, grouping, traversal, paging and repeated refresh. Record cold and warm p50/p95, peak RSS, allocations, index build/update cost, cancellation latency and concurrency. Compare index results with a full scan.

The Windows full-text benchmark accepts `--profile` to alternate scalar and warm full-text queries on the same server and fixture. CPU and I/O counters describe the server process. Use elapsed time for requests that also run child processes. An authorized local call can request timings for scope capture, native products, evaluation and result preparation.

Enforce budgets for steps, time, input/decoded bytes, rows, result size, memory, nesting and fan-out where work or allocation occurs. Observe cancellation during scan, evaluation, sort, aggregate, index and serialization. Keep editing and navigation responsive and distinguish progress, interruption and partial results. Measure and remove quadratic paths, per-row registration, repeated parsing/cloning and unbounded materialization.

Ordinary and advanced queries share item-by-item expansion. Each input row evaluates its array once, checks cancellation and the row budget before binding the next item, and reuses the remaining fields. Expanded row identities retain array positions. Filtering and grouping stay in their existing stages, and `take` applies to the result.

Indexes are rebuildable projections. Define version, coverage, freshness, incremental updates, crash recovery and permission filtering. Measure size, write amplification, update latency and query benefit separately for full-text, common scalar, type, tag and relation indexes.

Local, saved and embedded queries support cancellation while running. The client reserves a short-lived, single-use ticket at the authenticated `query/prepare` endpoint and passes it in the `X-Weftext-Query-Run` header. The `query/cancel` endpoint matches the original credential and ticket, and waits for active reads and native processes to finish. Once result delivery begins, cancellation returns unavailable.

During local scope qualification, Core can service ordered editor Draft persistence between guarded reads. The same Core retains the complete source handle set for the indivisible capture. Other writes still use the exclusive Core lease. A Draft acknowledgement uses its own persistence outcome even if the Query is cancelled.

## Delivery order

Use independently executable slices for the entry-point inventory, core conditions and parameters, execution and benchmarks, text search, collections and relations, relative dates and parameter forms, frozen result views, and removal of obsolete code and documentation. Each slice records success and refusal cases and the commands and outcomes. Before release, combine index updates/recovery/revocation, concurrency and cancellation, paging and changed-input scenarios. Record implemented behavior, tested behavior and outstanding acceptance per surface.

Embedded definitions with union, distinct, relation or unnest can edit their outer limit, simple CEL filter and existing sort expressions without rewriting the nested source. The writer compares the structural plan and reads the complete proposal back before applying it. A commented value can be edited in source.

The built-in instant products `fileCreated` and `fileModified` read the physical file creation and modification times from the same Core handle used to capture its source. They support relative date filters, ordering and projection. An unsupported filesystem timestamp is unavailable. Unsaved typing does not change file times. Hosted queries require separate grants for each product.

A typed result stage uses `advanced.from` to read the output columns of another plan. Its `where`, `select` and `order` work on those columns, including grouped metrics. It preserves the input row keys. In the builder, **Filter and calculate result rows** accepts a predicate and an optional named calculated column. The [project task summary](examples/query.project-tasks.json) uses the owner query to seed projects, counts assigned live tasks, retains selected projects without tasks and excludes assignments to projects outside the selection. It reports completed tasks and whole-number completion percent. An empty project shows zero for both.

Native Typst dictionaries can name projection columns directly, for example `select: (task: "self", state: "status")`. The same form works for grouping keys and distinct keys. Write `order: ("-priority", "title")` to sort named inputs descending then ascending, with missing values last. A computed sort or custom null placement uses the explicit `expr`, `descending` and `nulls` dictionary. The [native example](examples/native-cases/saved-query.typ) contains a complete carrier. Errors identify the offending column or sort term.

The shared plan builder can add group keys and metrics incrementally. Repeating the same choice keeps the existing alias. Rename, change the expression or aggregate function, move columns within their group, or remove an individual column. The builder reports duplicate output names before adoption. Direct output-name sorts follow a renamed column, retaining the original sort target even through a temporarily duplicate or empty name while typing. Computed author sort expressions stay intact and the compiler checks their references. Sum and average offer exact numeric fields; other applicable functions also support text and dates. Choose null placement separately for each new sort key.

In the local CEL filter or shared condition editor, type part of a field or parameter name and press Ctrl+Space. The picker shows its schema type and the precise expression to insert. Enter accepts the match and Escape returns to the draft. You can also select text and insert an expression from the picker. These suggestions use the currently available schema. The native compiler checks the full expression when the query is applied or run.
