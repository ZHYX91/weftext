import test, { type TestContext } from "node:test";
import assert from "node:assert/strict";
import { decodeProofreadingOptions, ProofreadingPanel, type ProofreadOptions } from "./proofreading-panel";
import type { KnowledgeContext } from "./knowledge-panel";
import { TestDocument, TestElement } from "./dom.test-support";
import { decodeProcessingSettings, defaultProcessingSettings, parseProcessingLanguages } from "./processing-settings";
import { decodeProofreadResult, proofreadFindingUiText, processingMatchUiText } from "./proofreading-wire";
import { locale, message, uiTextValue } from "./ui-locale";

test("proofread result has one declared product or author message and preserves original author UTF16", () => {
  const author = "作者规则\ud800\u0000 العربية", finding = { id: "one", category: "typo", ruleId: "rule", ruleVersion: "1", excerpt: "原文", replacement: null, sourceRange: { from: 0, to: 6, utf16From: 0, utf16To: 2, raw: "原文" }, executable: false };
  const raw = { coverage: "partial", findings: [{ ...finding, messageOrigin: "product", explanation: message("common.save") }, { ...finding, id: "two", messageOrigin: "author", authorMessage: author }], warnings: [message("common.unavailable")], checkedCharacters: 2, existing: [], processing: defaultProcessingSettings(), processingOrigin: null, fragments: [{ language: null, nativeLanguage: null, source: "unknown", checkedRules: [], skippedRules: [["rule", "missingDependency"]] }] }, frozen = JSON.stringify(raw);
  const parsed = decodeProofreadResult(JSON.parse(frozen), "local");
  try { locale.set("en-US"); assert.equal(uiTextValue(proofreadFindingUiText(parsed.findings[0])), "Save"); assert.equal(uiTextValue(proofreadFindingUiText(parsed.findings[1])), author); assert.match(uiTextValue(processingMatchUiText(parsed.fragments[0].skippedRules[0][1])), /dependency/); locale.set("zh-CN"); assert.equal(uiTextValue(proofreadFindingUiText(parsed.findings[0])), "保存"); assert.equal(uiTextValue(proofreadFindingUiText(parsed.findings[1])), author); } finally { locale.set("zh-CN"); }
  assert.equal(JSON.stringify(raw), frozen);
  for (const changed of [{ ...raw.findings[0], authorMessage: "second source" }, { ...finding, message: "old rendered message" }, { ...raw.findings[1], authorMessage: message("common.save") }]) assert.throws(() => decodeProofreadResult({ ...raw, findings: [changed] }, "local"));
  assert.throws(() => decodeProofreadResult({ ...raw, warnings: ["old rendered warning"] }, "local"));
  const hosted = { ...raw, scanId: "original-scan", sourceHash: "original-source", findings: raw.findings.map(value => { const copy = structuredClone(value); delete (copy.sourceRange as { raw?: string }).raw; return copy; }) };
  assert.equal(decodeProofreadResult(hosted, "hosted").scanId, "original-scan");
  assert.throws(() => decodeProofreadResult(raw, "hosted"));
  assert.throws(() => decodeProofreadResult(hosted, "local"));
});

test("portable rules reject duplicate identities and executable sensitive terms without altering prior settings", () => {
  const options = { characters: true, typos: true, pairs: true, sensitive: true, selection: [0, 3], rules: [{ id: "user.typo", version: "1", category: "typo", text: "错字", message: "核对", replacement: "正字" }], allowlist: ["许可词"] };
  const decoded = decodeProofreadingOptions(options);
  assert.equal(decoded.selection, null);
  decoded.rules[0].message = "changed";
  assert.equal(options.rules[0].message, "核对");
  assert.throws(() => decodeProofreadingOptions({ ...options, rules: [...options.rules, ...options.rules] }));
  assert.throws(() => decodeProofreadingOptions({ ...options, rules: [{ ...options.rules[0], category: "sensitive" }] }));
  assert.throws(() => decodeProofreadingOptions({ ...options, allowlist: [null] }));
});

test("legacy dictionaries remain undeclared until explicit confirmation and choices keep unknown region", () => {
  const options = { characters: true, typos: true, pairs: true, sensitive: false, rules: [{ id: "old", version: "1", category: "typo", text: "x", message: "old", replacement: "y" }], allowlist: ["x"] };
  const decoded = decodeProofreadingOptions(options);
  assert.equal(decoded.rules[0].scope, undefined);
  assert.deepEqual(decoded.allowlist, ["x"]);
  assert.deepEqual(decoded.processing?.languages, []);
  assert.deepEqual(parseProcessingLanguages("zh-Hant-HK, en"), [{ language: "zh", script: "Hant", region: "HK" }, { language: "en", script: null, region: null }]);
  assert.throws(() => parseProcessingLanguages("zh-CN-Hant"));
  assert.throws(() => decodeProcessingSettings({ ...defaultProcessingSettings(), scheme: "invoice-cn" }));
  assert.throws(() => decodeProofreadingOptions({ ...options, rules: [{ ...options.rules[0], scope: { universal: true, regions: ["CN"] } }] }));
});

const note = (id: string): KnowledgeContext => ({
  sessionId: `session-${id}`, workspaceId: "library", nodeId: id, root: "/library", path: `/library/${id}.typ`,
  inputId: `input-${id}`, inputRevision: 1, serial: 1, baseId: `base-${id}`, source: id, dirty: false,
});

function report(context: KnowledgeContext, scope: "local" | "hosted") {
  return {
    coverage: "complete" as const, warnings: [], checkedCharacters: 1, existing: [], fragments: [],
    processing: defaultProcessingSettings(), processingOrigin: null,
    findings: [{ id: "one", category: "typo", ruleId: "rule", ruleVersion: "1", excerpt: `finding-${context.nodeId}`,
      replacement: null, sourceRange: { from: 0, to: 1, utf16From: 0, utf16To: 1, ...(scope === "local" ? { raw: context.source } : {}) },
      executable: false, messageOrigin: "author" as const, authorMessage: "Review the original." }],
    ...(scope === "hosted" ? { scanId: "original-scan", sourceHash: "original-source" } : {}),
  };
}

function harness(t: TestContext, resultScope: "local" | "hosted" = "local") {
  const doc = new TestDocument();
  const oldDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", { configurable: true, value: doc });
  t.after(() => {
    if (oldDocument) Object.defineProperty(globalThis, "document", oldDocument);
    else Reflect.deleteProperty(globalThis, "document");
  });
  let current = note("a"), readGeneration: string | null = "library-cut", scans = 0, writes = 0, jumps = 0;
  let pause: Promise<void> | null = null;
  const host = doc.createElement("section");
  doc.body.append(host);
  const panel = new ProofreadingPanel({
    resultScope, context: () => current, localReadGeneration: () => readGeneration,
    scan: async context => { scans++; if (pause) await pause; return report(context, resultScope); },
    perform: async () => { writes++; return false; }, selectSource: () => { jumps++; }, notify() {},
  }, { storageKey: null, title: "Proofreading" });
  const actions = panel as unknown as { run(): Promise<void>; add(ignore: boolean): Promise<void>; options: ProofreadOptions; save(): boolean };
  const render = () => panel.render(host as unknown as HTMLElement);
  const open = (context: KnowledgeContext, generation: string | null = "library-cut") => { current = context; readGeneration = generation; render(); };
  const button = (name: "proofreading.locateFinding" | "proofreading.annotateSelected"): TestElement | undefined =>
    host.all().find(el => el.tag === "button" && el.textContent === uiTextValue(message(name)));
  render();
  return { actions, panel, host, open, button, pause: (next: Promise<void>) => { pause = next; }, get scans() { return scans; }, get writes() { return writes; }, get jumps() { return jumps; } };
}

test("local revisit waits for the same authorized basis and restores a report without a write or scan", async t => {
  const h = harness(t);
  await h.actions.run();
  assert.match(h.host.textContent, /finding-a/);
  assert.ok(h.button("proofreading.annotateSelected"));
  h.open(note("b"));
  assert.doesNotMatch(h.host.textContent, /finding-a/);
  h.open(note("a"), null);
  assert.doesNotMatch(h.host.textContent, /finding-a/);
  h.open(note("a"));
  assert.match(h.host.textContent, /finding-a/);
  assert.equal(h.button("proofreading.annotateSelected"), undefined);
  h.button("proofreading.locateFinding")?.onclick?.();
  assert.equal(h.jumps, 1);
  await h.actions.add(false);
  assert.equal(h.writes, 0);
  assert.equal(h.scans, 1);
});

test("revisit rejects changed source, author input, environment, rules and hosted sessions", async t => {
  const h = harness(t);
  await h.actions.run();
  h.open(note("b"));
  for (const context of [{ ...note("a"), source: "new text" }, { ...note("a"), inputId: "new input" },
    { ...note("a"), inputRevision: 2 }, { ...note("a"), sessionId: "different authorization" }]) {
    h.open(context);
    assert.doesNotMatch(h.host.textContent, /finding-a/);
  }
  h.open(note("a"), "different-library-cut");
  assert.doesNotMatch(h.host.textContent, /finding-a/);
  h.open(note("b"));
  h.actions.options.typos = false;
  h.actions.save();
  h.open(note("a"));
  assert.doesNotMatch(h.host.textContent, /finding-a/);
  assert.equal(h.scans, 1);
});

test("a library invalidation expires a restored report's location control", async t => {
  const h = harness(t);
  await h.actions.run();
  h.open(note("b"));
  h.open(note("a"));
  const locate = h.button("proofreading.locateFinding");
  assert.ok(locate);
  h.panel.invalidateRevisits();
  locate.onclick?.();
  assert.equal(h.jumps, 0);
  h.open(note("a"));
  assert.doesNotMatch(h.host.textContent, /finding-a/);
});

test("late local scan delivery leaves the new pane intact", async t => {
  const h = harness(t);
  let resolve!: () => void;
  h.pause(new Promise<void>(done => { resolve = done; }));
  const scan = h.actions.run();
  await Promise.resolve();
  assert.equal(h.scans, 1);
  h.open(note("b"));
  const rendered = h.host.children[0];
  resolve();
  await scan;
  assert.strictEqual(h.host.children[0], rendered);
  assert.doesNotMatch(h.host.textContent, /finding-a/);
});

test("hosted scans are not placed in the local revisit cache", async t => {
  const h = harness(t, "hosted");
  await h.actions.run();
  assert.match(h.host.textContent, /finding-a/);
  h.open(note("b"));
  h.open(note("a"));
  assert.doesNotMatch(h.host.textContent, /finding-a/);
  assert.equal(h.scans, 1);
});
