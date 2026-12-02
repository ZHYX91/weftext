import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { zhCN } from "./ui-messages.zh-CN";
import { enUS } from "./ui-messages.en-US";
import { LocaleScope, locale, message, displayMessage, normalizeUiLocale, parseUiMessage, renderUiMessage, t, type UiLocale } from "./ui-locale";

test("compiled catalogs preserve every exact wire key, parameter contract and translation", () => {
  const { messages } = JSON.parse(readFileSync(new URL("../../assets/ui-messages.json", import.meta.url), "utf8")) as {
    messages: Record<string, Record<UiLocale, string> & { params: Record<string, "text" | "integer"> }>;
  };
  const entries = Object.entries(messages);
  const placeholder = /\{([A-Za-z][A-Za-z0-9_]*)\}/g;
  const parameters = (value: string) => [...value.matchAll(placeholder)].map(match => match[1]).sort();
  assert.equal(zhCN.length, entries.length);
  assert.equal(enUS.length, entries.length);
  for (const [key, entry] of entries) {
    const params = Object.fromEntries(Object.entries(entry.params).map(([name, kind]) => [name, kind === "text" ? "作者😀" : 10]));
    const parsed = parseUiMessage({ key, params });
    assert.equal(parsed?.key, key);
    assert.deepEqual(parameters(entry["en-US"]), parameters(entry["zh-CN"]), key);
    for (const language of ["zh-CN", "en-US"] as const) {
      const expected = entry[language].replace(placeholder, (_match, name) => String(params[name]));
      assert.equal(renderUiMessage(language, parsed), expected, `${key}/${language}`);
    }
    assert.equal(parseUiMessage({ key, params: { ...params, unknownFixtureParameter: 1 } }), undefined, key);
  }
  for (const key of ["capture", "capture.", "capture.toString", "constructor.toString", ".common.save"])
    assert.equal(parseUiMessage({ key, params: {} }), undefined, key);
});

test("unknown locale and missing translation fall back without changing parameters", () => {
  const original = { operationId: "原号<{count}>😀" };
  const spec = message("common.operation", original);
  original.operationId = "new value";
  assert.equal(renderUiMessage("unknown", spec), "原操作：原号<{count}>😀");
  assert.equal(renderUiMessage("en-US", spec, {}), "原操作：原号<{count}>😀");
  assert.equal(renderUiMessage("en-US", spec), "Original operation: 原号<{count}>😀");
  assert.equal(normalizeUiLocale("en"), "zh-CN");
});

test("live labels and attributes change without replacing nodes or altering control values", () => {
  locale.set("zh-CN");
  const scope = new LocaleScope();
  const text = { textContent: "" } as Text;
  const values = new Map<string, string>();
  const input = { value: "作者文字\r\n😀", setAttribute(name: string, value: string) { values.set(name, value); } };
  scope.bindText(text, message("common.save"));
  scope.bindAttr(input as unknown as Element, "aria-label", message("capture.body"));
  const sameInput = input, sameText = text;
  locale.set("en-US");
  assert.equal(text.textContent, "Save");
  assert.equal(values.get("aria-label"), "Body");
  assert.equal(input.value, "作者文字\r\n😀");
  assert.equal(input, sameInput); assert.equal(text, sameText);
  scope.dispose();
  locale.set("zh-CN");
  assert.equal(text.textContent, "Save");
  assert.equal(values.get("aria-label"), "Body");
});

test("an explicit dynamic message keeps current state while a disposed binding cannot revive it", () => {
  locale.set("zh-CN");
  const scope = new LocaleScope();
  const target = { textContent: "" } as Text;
  let count = 1;
  const unbind = scope.bindText(target, () => message("reminder.missed", { count }));
  count = 2;
  locale.set("en-US");
  assert.equal(target.textContent, "Valid missed reminders: 2.");
  unbind(); count = 3; scope.refresh();
  assert.equal(target.textContent, "Valid missed reminders: 2.");
  scope.dispose();
  assert.throws(() => scope.bindText(target, message("common.close")), /disposed/);
  assert.throws(() => locale.set("ar" as UiLocale), /Unsupported/);
  locale.set("zh-CN");
  assert.equal(t(message("common.close")), "关闭");
});

test("a faulty retired listener cannot stop other live labels from updating", () => {
  locale.set("zh-CN");
  const scope = new LocaleScope(), target = { textContent: "" } as Text;
  const unsubscribe = locale.subscribe(() => { throw new Error("retired component"); });
  scope.bindText(target, message("common.save"));
  assert.throws(() => locale.set("en-US"), AggregateError);
  assert.equal(target.textContent, "Save");
  unsubscribe(); scope.dispose(); locale.set("zh-CN");
});

test("message wire rejects raw diagnostics, unexpected keys and inexact numeric parameters", () => {
  assert.deepEqual(parseUiMessage({ key: "common.operation", params: { operationId: "original" } }), message("common.operation", { operationId: "original" }));
  for (const value of [
    { key: "common.save", params: { source: "protected" } },
    { key: "common.save", params: { "": "unexpected" } },
    { key: "common.operation", params: {} },
    { key: "common.save", params: {}, extra: true },
    { key: "unknown.message", params: {} },
    { key: "reminder.missed", params: { count: 0.5 } },
    { key: "reminder.missed", params: { count: Number.MAX_SAFE_INTEGER + 1 } },
    { key: "reminder.missed", params: { count: 1n } },
    { key: "common.operation", params: { operationId: "\ud800" } },
    "raw diagnostic",
  ]) assert.equal(parseUiMessage(value), undefined);
  assert.throws(() => message("common.operation", { operationId: "\ud800" }), /Invalid product/);
  assert.throws(() => message("reminder.missed", { count: Infinity }), /Invalid product/);
  assert.throws(() => message("reminder.missed", { count: 1.5 }), /Invalid product/);
  const safe = message("reminder.missed", { count: Number.MAX_SAFE_INTEGER });
  assert.deepEqual(parseUiMessage(JSON.parse(JSON.stringify(safe))), safe);
});

test("a failed initial binding leaves no retained callback or locale subscription", () => {
  locale.set("zh-CN");
  const scope = new LocaleScope(), target = { textContent: "" } as Text;
  let attempts = 0;
  assert.throws(() => scope.bindText(target, () => { attempts++; throw new Error("initial failure"); }), /initial failure/);
  assert.doesNotThrow(() => locale.set("en-US"));
  assert.equal(attempts, 1);
  scope.bindText(target, message("common.save"));
  assert.equal(target.textContent, "Save");
  scope.dispose(); locale.set("zh-CN");
});

// Compile-time guards remain narrow even though display consumers share a small branded interface.
test("local display preserves exact UTF-16 without becoming the wire protocol", () => {
  const raw = "author\ud800\u0000😀", spec = displayMessage("common.operation", { operationId: raw });
  assert.ok(renderUiMessage("zh-CN", spec).endsWith(raw));
  assert.ok(renderUiMessage("en-US", spec).endsWith(raw));
  assert.equal(parseUiMessage(spec), undefined);
  assert.throws(() => JSON.stringify(spec), /cannot be sent/);
});

test("local composition retains the captured read cut and resolves nested labels in the current language", () => {
  let current = { title: "original\ud800\u0000" };
  const spec = displayMessage("common.operation", { operationId: () => current.title });
  const captured = displayMessage("common.operation", { operationId: current.title });
  const nested = displayMessage("common.operation", { operationId: message("common.save") });
  current = { title: "later different account" };
  assert.ok(renderUiMessage("en-US", captured).endsWith("original\ud800\u0000"));
  locale.set("zh-CN"); assert.match(t(nested), /保存/);
  assert.match(renderUiMessage("en-US", nested), /Save/);
  locale.set("en-US"); assert.match(t(nested), /Save/);
  assert.ok(t(spec).endsWith(current.title)); locale.set("zh-CN");
});

if (false) {
  // @ts-expect-error Product integer parameters cannot become strings.
  message("reminder.missed", { count: "2" });
  // @ts-expect-error Parameter-free messages reject authored payloads.
  message("common.save", { source: "author text" });
  // @ts-expect-error Unknown catalog keys cannot be produced.
  message("missing.catalogKey");
  // @ts-expect-error A local display cannot become a wire descriptor.
  const wire: import("./ui-locale").UiMessage = displayMessage("common.save");
}
