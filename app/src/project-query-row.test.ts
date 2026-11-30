import test from "node:test";
import assert from "node:assert/strict";
import { taskRowFields } from "./project-query-row";
import type { QueryPlan } from "./query-plan";
import type { QueryRow } from "./query-panel";
import { queryDataResult } from "./query-result.test-support";

const plan: QueryPlan = { scope: { descendants: true, lifecycle: "live" }, types: ["task"], order: [], select: [
    { name: "state", expr: 'field("tasks/status")' }, { name: "when", expr: "due" }, { name: "due", expr: "completed_at" },
] };
const row: QueryRow = { key: "1", entityKey: "weftext-node://library/1", lifecycle: "live", readOnly: false, cells: {
    state: { state: "value", value: { kind: "text", value: "open" } }, when: { state: "absent" }, due: { state: "absent" },
} };
test("embedded task actions follow the exact projection including aliases and an explicitly empty deadline", () => {
    assert.deepEqual(taskRowFields(plan, row, queryDataResult()), [{ id: "tasks/status", column: "state" }, { id: "tasks/due", column: "when" }]);
    assert.deepEqual(taskRowFields(plan, { ...row, cells: { due: row.cells.due } }, queryDataResult()), []);
});
test("old or derived rows never acquire a task action from their display names", () => {
    for (const result of [queryDataResult({ superseded: true }), queryDataResult({ externalPending: true }), queryDataResult({ freshness: "stale" })])
        assert.deepEqual(taskRowFields(plan, row, result), []);
    for (const patch of [{ advanced: {} }, { group: { keys: [], aggregates: [] } }, { unnest: { binding: "x", array: "participants" } }])
        assert.deepEqual(taskRowFields({ ...plan, ...patch }, row, queryDataResult()), []);
    for (const patch of [{ readOnly: true }, { lifecycle: "trash" as const }, { entityKey: null }])
        assert.deepEqual(taskRowFields(plan, { ...row, ...patch }, queryDataResult()), []);
});
