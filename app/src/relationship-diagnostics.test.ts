import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { TestDocument, TestElement } from "./dom.test-support";
import { diagnosticGroups, issueRuleKey, PersonalRelationRules, RelationshipDiagnosticsView, ruleMatches, visibleCandidate, type RelationDiagnostics, type RelationIssue } from "./relationship-diagnostics";
import { locale } from "./ui-locale";

function renderDiagnostics(t: TestContext, data: RelationDiagnostics) {
  class Element extends TestElement {
    prepend(node: TestElement): void { this.insertBefore(node, this.childNodes[0] ?? null); }
  }
  class Document extends TestDocument {
    override createElement(tag: string): TestElement { return new Element(tag, this); }
  }
  const priorDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
  const priorLocale = locale.current;
  const document = new Document();
  Object.defineProperty(globalThis, "document", { configurable: true, value: document });
  locale.set("zh-CN");
  t.after(() => {
    locale.set(priorLocale);
    if (priorDocument) Object.defineProperty(globalThis, "document", priorDocument);
    else Reflect.deleteProperty(globalThis, "document");
  });
  const rules = new PersonalRelationRules();
  const view = new RelationshipDiagnosticsView(rules, async () => {}, async () => {}, error => assert.fail(String(error)));
  const parent = document.createElement("main");
  document.body.append(parent);
  view.render(parent as unknown as HTMLElement, data);
  return { document, parent, rules };
}

test("target grouping preserves every independently locatable occurrence", () => {
  const source = { key: "a", title: "A", reference: "a" };
  const issues: RelationIssue[] = [{ source, address: "missing", status: "missing", from: 1, to: 5 }, { source, address: "missing", status: "missing", from: 8, to: 12 }];
  assert.equal(diagnosticGroups(issues, "target").length, 1);
  assert.deepEqual(diagnosticGroups(issues, "target")[0][1].map(i => i.from), [1, 8]);
  assert.equal(diagnosticGroups(issues, "occurrence").length, 2);
  assert.equal(issueRuleKey(issues[0]), issueRuleKey(issues[1]));
});
test("exact personal exclusions respect source scope and retain overlapping alternatives", () => {
  const rules = [{ kind: "term" as const, value: "山", source: "a" }, { kind: "target" as const, value: "one" }];
  assert.equal(visibleCandidate(rules, "a", "山", "two"), false);
  assert.equal(visibleCandidate(rules, "b", "山", "two"), true);
  assert.equal(visibleCandidate(rules, "a", "白云山", "two"), true);
  assert.equal(visibleCandidate(rules, "a", "白云山", "one"), false);
  assert.equal(ruleMatches(rules, "expected", "one"), false);
});
test("failed preference persistence is atomic; undo restores only personal rules", () => {
  let fail = false; const saved: unknown[] = [];
  const rules = new PersonalRelationRules(value => { if (fail) throw Error("disk"); saved.push(value); });
  rules.save([{ kind: "expected", value: "node" }]); fail = true;
  assert.throws(() => rules.save([])); assert.equal(rules.rules.length, 1);
  assert.throws(() => rules.undo()); assert.equal(rules.rules.length, 1);
  fail = false; rules.undo(); assert.deepEqual(rules.rules, []); assert.equal(saved.length, 2);
});

test("issue ignore preview counts known matches from the same note and address, including filtered matches", t => {
  const source = { key: "note-a", title: "甲", reference: "a" };
  const first = { source, address: "missing", status: "missing", from: 1, to: 5 };
  const issues = [
    first,
    { ...first, status: "unavailable", from: 8, to: 12 },
    { ...first, source: { key: "note-b", title: "乙", reference: "b" } },
    { ...first, address: "other" },
  ];
  const { document, parent, rules } = renderDiagnostics(t, { coverage: "partial", scannedNodes: 2, issues, nodes: [] });
  const status = parent.all().find(node => node.getAttribute("aria-label") === "问题状态")!;
  status.value = "missing";
  status.onchange?.();
  assert.match(parent.textContent, /当前可见 3 处 \/ 已知问题 4 处/);
  const ignore = parent.find("button", "忽略该笔记中指向同一地址的问题（已知 2 处）…");
  ignore.onclick?.();
  const preview = document.body.find("dialog");
  assert.match(preview.textContent, /笔记「甲」中所有指向地址 missing 的链接问题/);
  assert.match(preview.textContent, /当前获权结果匹配 2 项/);
  preview.find("button", "保存个人规则").onclick?.();

  assert.deepEqual(rules.rules, [{ kind: "issue", value: issueRuleKey(first) }]);
  assert.match(parent.textContent, /当前可见 2 处 \/ 已知问题 4 处/);
  assert.equal(parent.all().filter(node => node.tag === "button" && node.textContent === "定位来源").length, 2);
});

test("a partial scan with no checked notes cannot claim an empty authorized scope", t => {
  const { parent } = renderDiagnostics(t, { coverage: "partial", scannedNodes: 0, issues: [], nodes: [] });
  assert.match(parent.textContent, /本次返回的结果中没有已知链接问题，检查范围不完整/);
  assert.doesNotMatch(parent.textContent, /没有获权笔记|本次范围未发现链接问题/);
});
