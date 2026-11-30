import { strict as assert } from "node:assert";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { projectTaskSummary, queryResultStage } from "./query-result-stage";
import { parseQueryPlan } from "./query-plan";

test("the project rollup preserves the owner scope and shares its executed native fixture", () => {
    const fixture = parseQueryPlan(readFileSync(new URL("../../docs/design/examples/query.project-tasks.json", import.meta.url), "utf8"));
    const owners = parseQueryPlan('{"scope":{"directory":"Projects"}}');
    assert.deepEqual(projectTaskSummary(owners), fixture);
    owners.where = "title.startsWith('Team')";
    const report = projectTaskSummary(owners);
    assert.equal(report.advanced!.from!.advanced!.unionAll![0].where, owners.where);
    assert.equal(report.advanced!.from!.advanced!.unionAll![1].where, fixture.advanced!.from!.advanced!.unionAll![1].where);
    assert.throws(() => projectTaskSummary(report));
});

test("a typed result stage preserves a grouped input and filters before its calculated projection", () => {
    const original = parseQueryPlan('{"group":{"keys":[],"aggregates":[{"name":"allRows","op":"count"}]}}');
    const next = queryResultStage(original, "allRows > 1", "doubled", "allRows * 2");
    assert.deepEqual(next.select.map(item => item.name), ["allRows", "doubled"]);
    assert.deepEqual(next.advanced!.from, original);
    assert.equal(next.where, "allRows > 1");
    assert.throws(() => queryResultStage(original, "", "allRows", "1"));
    assert.throws(() => parseQueryPlan('{"advanced":{"from":{},"unionAll":[{}]}}'));
});
