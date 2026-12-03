import { uiTextValue } from "./ui-locale";
import test from "node:test";
import assert from "node:assert/strict";
import { addPlanFilter, queryPlanFields } from "./query-plan-controls";
import { directQueryField, type QueryRow } from "./query-panel";
import { type QueryPlan } from "./query-plan";
import { occurrenceBuckets, decodeOccurrenceView, occurrenceProjection } from "./query-result-view";
import { validateQueryArrangement, type EmbeddedQueryOccurrence } from "./embedded-query";
import { utf8Offset } from "./writing";
import type { DataSchema, Cell } from "./data-panel";
const schema: DataSchema = { definitions: {}, types: [], aliases: {}, fields: [{ id: "money/amount", key: "amount", shape: { kind: "scalar", semantic: "decimal" }, nullable: true }, { id: "tasks/project", key: "project", shape: { kind: "scalar", semantic: "node_ref" }, nullable: false }] };
const plan = (): QueryPlan => ({ scope: { descendants: true, lifecycle: "live" }, types: [], where: 'phones.exists(p, p.number == "重复" && p.label == "工作")', select: [{ name: "amount", expr: 'field("money/amount")' }], order: [] });

function cel(plan: QueryPlan): string {
  assert.ok(typeof plan.where === "string");
  return plan.where;
}

test("visible Query conditions preserve native decimal precision, reference type and existing same-item CEL", () => {
  const original = plan(), fields = queryPlanFields(schema, original);
  const next = addPlanFilter(original, fields.find(field => field.key === "amount")!, ">", { kind: "decimal", value: "9007199254740993.0000000001" }, schema);
  assert.equal(next.where, '(' + original.where + ') && (!isAbsent(field("money/amount")) && !isNull(field("money/amount")) && (field("money/amount") > decimal("9007199254740993.0000000001")))'); assert.equal(original.where, plan().where);
  const ref = addPlanFilter(original, fields.find(field => field.key === "project")!, "==", { kind: "text", value: "weftext-node://owner/target" }, schema); assert.ok(cel(ref).includes('nodeRef("weftext-node://owner/target")'));
  assert.throws(() => addPlanFilter(original, fields[0], "bad", { kind: "text", value: "x" }, schema));
});
test("the shared filter vocabulary generates exact typed bounds, list membership, text and direct field state predicates", () => {
  const original = plan();
  const fields = queryPlanFields(schema, original);
  const [title, amount, project] = ["title", "amount", "project"].map(key => fields.find(field => field.key === key)!);
  for (const op of ["<=", ">="]) {
    assert.match(cel(addPlanFilter(original, amount, op, { kind: "decimal", value: "0.000000000000000001" }, schema)), new RegExp(op + ' decimal'));
  }
  for (const op of ["contains", "startsWith", "endsWith"]) {
    const raw = 'A"\n😀';
    assert.ok(cel(addPlanFilter(original, title, op, { kind: "text", value: raw }, schema)).endsWith(`(title.${op}(${JSON.stringify(raw)}))`));
    assert.throws(() => addPlanFilter(original, project, op, { kind: "text", value: "x" }, schema));
  }
  const list = { ...project, shape: { kind: "list" as const, min: 0, max: null, items: project.shape! } };
  assert.ok(cel(addPlanFilter(original, list, "member", { kind: "text", value: "weftext-node://owner/target" }, schema)).endsWith('(nodeRef("weftext-node://owner/target") in field("tasks/project")))'));
  for (const [op, predicate] of [["present", "!isAbsent"], ["absent", "isAbsent"], ["null", "isNull"], ["invalid", "isInvalid"], ["unavailable", "isUnavailable"]]) {
    assert.ok(cel(addPlanFilter(original, list, op, { kind: "none" }, schema)).endsWith(`(${predicate}(field("tasks/project")))`));
    assert.throws(() => addPlanFilter(original, title, op, { kind: "none" }, schema));
  }
  assert.ok(cel(addPlanFilter(original, list, "empty", { kind: "none" }, schema)).endsWith('(size(field("tasks/project")) == 0))'));
  assert.equal(original.where, plan().where);
});
test("row writers require a direct permanent field, and aggregate, computed and producer rows remain read-only", () => {
  assert.equal(directQueryField(plan(), schema, "amount")?.id, "money/amount");
  const computed = plan(); computed.select[0].expr = 'field("money/amount") + decimal("1")'; assert.equal(directQueryField(computed, schema, "amount"), undefined);
  const grouped = plan(); grouped.group = { keys: [], aggregates: [{ name: "count", op: "count" }] }; assert.equal(directQueryField(grouped, schema, "amount"), undefined);
  const replaced = structuredClone(schema); replaced.fields[0].id = "money/new-amount"; assert.equal(directQueryField(plan(), replaced, "amount"), undefined);
});
test("personal board and calendar keep every row and distinguish absent, null, invalid and unprojected values", () => {
  const cells: (Cell | undefined)[] = [{ state: "absent" }, { state: "null" }, { state: "invalid",value:null,diagnostics:[] }, undefined, { state: "value", value: { kind: "date", value: "2026-10-19" } }, { state: "value", value: { kind: "text", value: "2026-10-19" } }];
  const rows: QueryRow[] = cells.map((cell, i): QueryRow => ({ key: String(i), cells: cell ? { due: cell } : {}, readOnly: true }));
  assert.equal(occurrenceBuckets(rows, "due", false).length, 6);
  const calendar = occurrenceBuckets(rows, "due", true); assert.equal(calendar.find(group => group.key === "2026-10-19")!.rows.length, 1); assert.equal(calendar.reduce((count, group) => count + group.rows.length, 0), rows.length);
  assert.match(uiTextValue(decodeOccurrenceView("broken").warning!), /无效/);
});
test("Query arrangement accepts only the exact adjacent AST evidence and rejects an outside-source mutation", () => {
  const source = "前😀\r\n甲查询\r\n\r\n乙查询\n后";
  const occurrence = (raw: string, key: string): EmbeddedQueryOccurrence => { const from = source.indexOf(raw), to = from + raw.length; return { id: key, key, label: key, kind: "definition", callFrom: utf8Offset(source, from), writable: true, builderSupported: true, runnable: true, plan: null, binding: null, call: null, reason: null, controlKind: null, controlReason: null, controlDiagnostics: [], range: { from: utf8Offset(source, from), to: utf8Offset(source, to), utf16From: from, utf16To: to, raw, writable: true } }; };
  const one = occurrence("甲查询", "one"), two = occurrence("乙查询", "two"), basis = { inputId: "test-input", sessionId: "s", source, serial: 2 }, text = "乙查询\r\n\r\n甲查询", changed = source.slice(0, one.range.utf16From) + text + source.slice(two.range.utf16To), result = { source: changed, serial: 2, patches: [{ from: one.range.utf16From, to: two.range.utf16To, text }] };
  assert.equal(validateQueryArrangement(basis, two, [one, two], "up", result).length, 1);
  assert.throws(() => validateQueryArrangement(basis, two, [one, two], "up", { ...result, source: changed + "x" }));
  assert.throws(() => validateQueryArrangement(basis, one, [one, two], "up", result));
});

test("personal columns cannot silently bind the same output name after schema replacement", () => {
  const plan: QueryPlan = { scope: { descendants: true, lifecycle: "live" }, types: [], select: [{ name: "status", expr: "status" }], order: [] };
  const retained = occurrenceProjection(plan, "original-field-domain");
  assert.equal(occurrenceProjection(structuredClone(plan), "original-field-domain"), retained);
  assert.notEqual(occurrenceProjection(plan, "replacement-field-domain"), retained);
  assert.notEqual(occurrenceProjection({ ...plan, select: [{ name: "status", expr: "title" }] }, "original-field-domain"), retained);
});

test("aggregate additions preserve raw expressions and aliases, choose distinct output names and check known types", async () => {
  const { extendQueryGroup, supportsAggregate, groupWithKey } = await import("./query-grouping");
  const { parseQueryPlan } = await import("./query-plan");
  const before = { keys: [{ name: "price", expr: "custom(a + b)" }], aggregates: [{ name: "count", op: "count" as const }] };
  const field = { key: "price", expr: 'field("money/amount")' };
  const once = groupWithKey(before, field);
  assert.deepEqual(once.keys.map(key => key.name), ["price", "price_2"]);
  const { group } = extendQueryGroup(once, field, "avg", field);
  assert.deepEqual(group.aggregates, [{ name: "count", op: "count" }, { name: "avg_price", op: "avg", expr: field.expr }]);
  assert.deepEqual(extendQueryGroup(group, field, "avg", field).group, group);
  assert.equal(before.keys.length, 1);
  assert.ok(supportsAggregate("avg", {kind:"scalar", semantic:"decimal"}, schema));
  assert.ok(!supportsAggregate("avg", {kind:"scalar", semantic:"text"}, schema));
  assert.ok(supportsAggregate("countDistinct", {kind:"scalar", semantic:"text"}, schema));
  assert.deepEqual(parseQueryPlan(JSON.stringify({ group })).group, group);
  assert.throws(() => parseQueryPlan(JSON.stringify({group: {keys: group.keys, aggregates: [{name:"price",op:"count"}]}})));
  assert.throws(() => parseQueryPlan('{"group":{"keys":[],"aggregates":[{"name":"n","op":"count","expr":"title"}]}}'));
  assert.throws(() => parseQueryPlan('{"group":{"keys":[],"aggregates":[{"name":"n","op":"sum"}]}}'));
});

test("renaming a grouped output retains direct sort identities through collisions and incomplete input", async () => {
  const { groupColumnRenamer, groupWithKey } = await import("./query-grouping");
  const key = { name: "category", expr: "title" }, metric = { name: "total", op: "count" as const };
  const original: QueryPlan = { ...plan(), group: { keys: [key], aggregates: [metric] }, order: [
    { expr: "total", descending: true, nulls: "first" },
    { expr: "category", descending: false, nulls: "last" },
    { expr: "total + 1", descending: false, nulls: "last" },
  ] };
  const rename = groupColumnRenamer(original);
  rename(metric, "category");
  rename(metric, "");
  rename(metric, "number");
  assert.deepEqual(original.order, [
    { expr: "number", descending: true, nulls: "first" },
    { expr: "category", descending: false, nulls: "last" },
    { expr: "total + 1", descending: false, nulls: "last" },
  ]);
  original.group = groupWithKey(original.group, { key: "amount", expr: 'field("money/amount")' });
  original.order.push({ expr: "number", descending: false, nulls: "last" });
  rename(metric, "records");
  rename(key, "topic");
  assert.deepEqual(original.order.map(term => term.expr), ["records", "topic", "total + 1", "records"]);
  // An independent replacement of a sort expression retires the old binding.
  original.order[0].expr = "amount";
  rename(metric, "rows");
  assert.deepEqual(original.order.map(term => term.expr), ["amount", "topic", "total + 1", "rows"]);
});
