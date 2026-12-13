import test from "node:test";
import { SourceEditor } from "./editor";
import { ApiError } from "./api-error";
import { restoreBufferDisposition } from "./history-state";
import { decodeWritingMap, decodeEditorMapResponse, literalTextOffset } from "./writing";
import { locale, message, UiError, uiTextValue } from "./ui-locale";
import { descriptionUiText } from "./ui-diagnostics";
import assert from "node:assert/strict";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { history, isolateHistory, undo, redo, undoDepth } from "@codemirror/commands";
import { applySourcePatches, createSourceState, sourceRevealEffect, sourceRevealExtensions, type SourceEditorEvent, type SourcePatch, type SourceSelection } from "./editor";
import { encodeWritingLiteral, encodeWritingTableLiteral, exactWritingRange, groupWritingEmptySlots, groupWritingRenderNodes, writingStructureIndex, literalRecoveryRaw, literalSourceOffset, rectangularTSV, textareaSourceDraft, utf8Offset, validateWritingResult, writingRange, WritingController, type WritingBuffer, type WritingHost, type WritingMap, type WritingRequest, type WritingResult, type WritingTransition } from "./writing";
import type { RenderNode } from "./types";
import { DocumentSession, canRebindSaveAs, sourceConsumerNeedsComparison } from "./session";
import { DeferredPaint } from "./deferred-paint";
import type { OpenedDocument } from "./types";
import { moveWritingSection } from "./writing-controls";

function map(source: string, from = 0, to = source.length, text = source.slice(from, to)): WritingMap {
  const sourceHash = `hash:${source}`, role = () => ({ status: "absent", text: null, range: null, construct: null, encoding: null });
  return { sourceHash, syntaxValid: true, literalRegions: [{ range: writingRange(source, from, to), text, role: "body", paragraphBreaks: [] }], structures: [], title: role(), subtitle: role(), bodyInsertion: writingRange(source, source.length, source.length), unavailableReason: null, notes: { sourceHash, syntaxValid: true, entries: [] }, headingNumbering: { sourceHash, settings: null, editable: true, frozenEndnotesRequired: false, reason: null }, bodyBlocks: [] };
}
function result(source: string, from: number, to: number, text: string): WritingResult {
  const insert = encodeWritingLiteral(text), next = source.slice(0, from) + insert + source.slice(to);
  const nextMap = map(next, from, from + insert.length, text);
  return { source: next, sourceHash: nextMap.sourceHash, map: nextMap, patches: [{ from: utf8Offset(source, from), to: utf8Offset(source, to), utf16From: from, utf16To: to, expected: source.slice(from, to), insert }], selection: { from: from + insert.length, to: from + insert.length } };
}
test("HTTP editor maps bind their exact draft serial before native-map decoding", () => {
  const native = map("原草稿😀"), response = { ...native, serial: 7 };
  assert.deepEqual(decodeEditorMapResponse(response, 7), native);
  assert.throws(() => decodeEditorMapResponse(response, 8));
  assert.throws(() => decodeEditorMapResponse({ ...response, serial: "7" }, 7));
  assert.throws(() => decodeEditorMapResponse({ ...response, serial: Number.MAX_SAFE_INTEGER + 1 }, Number.MAX_SAFE_INTEGER + 1));
  assert.throws(() => decodeEditorMapResponse(native, 7));
  assert.throws(() => decodeEditorMapResponse({ ...response, unexpected: true }, 7));
  assert.throws(() => decodeWritingMap(response));
});
class Buffer implements WritingBuffer {
  state: EditorState;
  generation = 0;
  composing = false;
  listeners = new Set<(event: SourceEditorEvent) => void>();
  constructor(source: string) { this.state = createSourceState(source, [history()]); }
  get source(): string { return this.state.doc.toString(); }
  get selection(): SourceSelection { return { from: this.state.selection.main.from, to: this.state.selection.main.to }; }
  observe(listener: (event: SourceEditorEvent) => void): () => void { this.listeners.add(listener); return () => this.listeners.delete(listener); }
  private emit(kind: SourceEditorEvent["kind"]): void { for (const listener of this.listeners) listener({ kind, source: this.source, generation: this.generation, selection: this.selection, composing: this.composing }); }
  applyPatches(source: string, patches: readonly SourcePatch[], selection?: SourceSelection, event = "input.native", isolated = true): void {
    assert.equal(this.source, source); applySourcePatches(source, patches);
    const transaction = this.state.update({ changes: patches.map(patch => ({ from: patch.from, to: patch.to, insert: patch.insert })), selection: selection ? { anchor: selection.from, head: selection.to } : undefined, userEvent: event, annotations: isolated ? isolateHistory.of("full") : undefined });
    this.state = transaction.state; if (transaction.docChanged) { this.generation++; this.emit("source"); }
  }
  select(from: number, to: number): void { this.state = this.state.update({ selection: { anchor: from, head: to } }).state; this.emit("selection"); }
  undo(): void { undo({ state: this.state, dispatch: transaction => { this.state = transaction.state; this.generation++; this.emit("source"); } }); }
  redo(): void { redo({ state: this.state, dispatch: transaction => { this.state = transaction.state; this.generation++; this.emit("source"); } }); }
  composition(value: boolean): void { this.composing = value; this.emit("composition"); }
}
function harness(source: string, request?: WritingHost["request"], onPersonalInput?: WritingHost["onPersonalInput"]) {
  const editor = new Buffer(source); let serial = 0; editor.observe(event => { if (event.kind === "source") serial++; });
  const calls: WritingRequest[] = [], recoveries: string[] = [];
  const controller = new WritingController({ editor, basis: () => ({ sessionId: "session", source: editor.source, serial }), editable: () => true, debounceMs: 60000, onPersonalInput, onPendingSource: draft => recoveries.push(draft), request: async intent => { calls.push(intent); if (request) return request(intent); if (intent.intent.kind !== "replaceLiteral") throw new Error("test transform unavailable"); return result(intent.source, intent.intent.range.utf16From, intent.intent.range.utf16To, intent.intent.text); } });
  controller.installMap(map(source), source, serial);
  return { editor, controller, calls, recoveries, serial: () => serial };
}

test("a whole-section move requests one native edit and can be undone in one step", async () => {
  const alpha = "= 第一章\n\n原稿😀\n\n== 小节\n\n小节正文";
  const beta = "= 第二章\n\n保留正文";
  const source = `${alpha}\n\n${beta}`;
  const moved = `${beta}\n\n${alpha}`;
  const headingStart = source.indexOf("= 第二章");
  const range = writingRange(source, headingStart, headingStart + "= 第二章".length);
  const { editor, controller, calls } = harness(source, async request => {
    assert.equal(request.source, source);
    assert.equal(request.sourceHash, `hash:${source}`);
    assert.deepEqual(request.intent, { kind: "moveSection", range, direction: "up" });
    const nextMap = map(moved);
    return { source: moved, sourceHash: nextMap.sourceHash, map: nextMap,
      patches: [{ from: 0, to: utf8Offset(source, source.length), utf16From: 0, utf16To: source.length, expected: source, insert: moved }],
      selection: { from: 0, to: 0 } };
  });
  try {
    editor.select(headingStart, headingStart);
    await moveWritingSection(controller, range, "up");
    assert.equal(calls.length, 1);
    assert.equal(editor.source, moved);
    assert.deepEqual(editor.selection, { from: 0, to: 0 });
    assert.equal(undoDepth(editor.state), 1);
    await controller.undo();
    assert.equal(editor.source, source);
    await controller.redo();
    assert.equal(editor.source, moved);
  } finally { controller.dispose(); }
});

test("a refused section move leaves the draft and undo history untouched", async () => {
  const source = "= 第一章\n\n#let name = \"私有作用域\"\n\n= 第二章\n\n正文";
  const start = source.indexOf("= 第二章");
  const { editor, controller, calls } = harness(source, async () => { throw new Error("native section boundary rejected"); });
  try {
    await assert.rejects(moveWritingSection(controller, writingRange(source, start, start + "= 第二章".length), "up"), /native section boundary rejected/);
    assert.equal(calls.length, 1);
    assert.equal(editor.source, source);
    assert.equal(undoDepth(editor.state), 0);
  } finally { controller.dispose(); }
});

test("a delayed section move cannot replace newer typing", async () => {
  const source = "= 第一章\n\n甲\n\n= 第二章\n\n乙";
  const start = source.indexOf("= 第二章");
  let requestStarted!: () => void;
  const started = new Promise<void>(resolve => { requestStarted = resolve; });
  let finish!: (result: WritingResult) => void;
  const { editor, controller } = harness(source, () => new Promise(resolve => { finish = resolve; requestStarted(); }));
  try {
    const pending = moveWritingSection(controller, writingRange(source, start, start + "= 第二章".length), "up");
    await started;
    editor.applyPatches(source, [{ from: source.length, to: source.length, expected: "", insert: "新输入" }]);
    const moved = "= 第二章\n\n乙\n\n= 第一章\n\n甲";
    const nextMap = map(moved);
    finish({ source: moved, sourceHash: nextMap.sourceHash, map: nextMap,
      patches: [{ from: 0, to: utf8Offset(source, source.length), utf16From: 0, utf16To: source.length, expected: source, insert: moved }], selection: { from: 0, to: 0 } });
    await assert.rejects(pending, { message: uiTextValue(message("writingState.draftChangedOldProposalNotApplied")) });
    assert.equal(editor.source, `${source}新输入`);
    assert.equal(undoDepth(editor.state), 1);
  } finally { controller.dispose(); }
});

test("native close includes pending table gestures and complete deferred caller delivery", async () => {
  const { controller } = harness("原稿");
  let gesture = true;
  const element = { addEventListener() {}, removeEventListener() {} } as unknown as HTMLElement;
  const stop = controller.observeSurface(element, () => undefined, { basis: () => controller.snapshot, active: () => gesture });
  assert.throws(() => controller.assertCloseReady());
  assert.equal(controller.freezeForClose(), false);
  gesture = false;
  let finish!: () => void;
  const action = controller.deferUntilCompositionEnds(() => new Promise<void>(resolve => { finish = resolve; }));
  await Promise.resolve();
  assert.throws(() => controller.assertCloseReady());
  finish(); await action;
  assert.equal(controller.freezeForClose(), true);
  await assert.rejects(controller.deferUntilCompositionEnds(() => { throw new Error("late callback ran"); }));
  controller.thawAfterClose();
  controller.assertCloseReady();
  stop(); controller.dispose();
});

test("native close rejects literal input staged after settlement before the debounce updates source", async () => {
  const { controller, editor, calls, serial } = harness("原稿");
  try {
    await controller.settleForSessionChange();
    const snapshot = controller.snapshot;
    controller.assertCloseReady();
    controller.stageLiteral(writingRange("原稿", 0, 2), "原稿", "原稿后续");
    assert.equal(controller.state.pending, true);
    assert.equal(controller.state.busy, false);
    assert.equal(editor.source, snapshot.source);
    assert.equal(editor.generation, snapshot.generation);
    assert.equal(serial(), snapshot.serial);
    assert.equal(calls.length, 0, "the debounce has not delivered this input to source");
    assert.throws(() => controller.assertCloseReady());
    assert.equal(controller.freezeForClose(), false);
    assert.equal(controller.pendingText, "原稿后续");
    controller.assertCloseReady({ allowPendingLiteral: true });
    await controller.settleForSessionChange();
    assert.equal(editor.source, "原稿后续");
    assert.equal(controller.freezeForClose(), true);
    assert.throws(() => controller.stageLiteral(writingRange(editor.source, 0, editor.source.length), editor.source, "冻结后输入"));
  } finally { controller.dispose(); }
});

test("a command waiting for its map cannot open an old object's proposal after navigation",async()=>{
  const editor=new Buffer("原稿😀");let active=true,finish!:(map:WritingMap)=>void;
  const controller=new WritingController({editor,basis:()=>({sessionId:"old",source:editor.source,serial:editor.generation}),editable:()=>true,actionAvailable:()=>active,refreshMap:()=>new Promise(resolve=>{finish=resolve;}),request:async()=>{throw Error("No edit is authorized");}});
  const pending=controller.prepareCommand();await Promise.resolve();await Promise.resolve();
  active=false;finish(map(editor.source));await assert.rejects(pending,/切换/);
  assert.equal(editor.source,"原稿😀");assert.equal(undoDepth(editor.state),0);controller.dispose();
});

test("a delayed command map cannot replace newer typed source even when the target stays active",async()=>{
  const editor=new Buffer("原稿");let finish!:(map:WritingMap)=>void;
  const controller=new WritingController({editor,basis:()=>({sessionId:"current",source:editor.source,serial:editor.generation}),editable:()=>true,refreshMap:()=>new Promise(resolve=>{finish=resolve;}),request:async()=>{throw Error("No edit is authorized");}});
  const pending=controller.prepareCommand();await Promise.resolve();await Promise.resolve();
  editor.applyPatches("原稿",[{from:2,to:2,expected:"",insert:"新输入"}]);finish(map("原稿"));
  await assert.rejects(pending,/新输入/);assert.equal(editor.source,"原稿新输入");controller.dispose();
});

test("sync consumer pause allows real in-flight literal/IME settlement before the reviewed move blocks new visual writes", async () => {
  const editor = new Buffer("甲"); let serial = 0, refreshing = false;
  const opened = { path: "D:/Library/Old/Old.typ", nodeId: "node", workspaceId: "workspace" };
  let comparison: typeof opened | undefined;
  let complete!: (output: WritingResult) => void, started!: () => void;
  const requested = new Promise<void>(resolve => { started = resolve; }); let requests = 0;
  editor.observe(event => { if (event.kind === "source") serial++; });
  const controller = new WritingController({
    editor, basis: () => ({ sessionId: "original", source: editor.source, serial }),
    editable: () => !sourceConsumerNeedsComparison(opened, comparison), debounceMs: 60000,
    request: () => { requests++; started(); return new Promise(resolve => { complete = resolve; }); },
  });
  try {
    controller.installMap(map("甲"), "甲", 0);
    controller.stageLiteral(writingRange("甲", 0, 1), "甲", "甲新😀");
    const writing = controller.flush(); await requested;
    refreshing = true; editor.composition(true);
    let settled = false;
    const settlement = controller.settleForSessionChange().then(() => { settled = true; });
    assert.equal(refreshing && !sourceConsumerNeedsComparison(opened, comparison), true, "consumers pause without revoking original input settlement");
    assert.equal(controller.recoverySource(), "甲新😀"); assert.equal(settled, false);
    editor.composition(false); complete(result("甲", 0, 1, "甲新😀"));
    await writing; await settlement; assert.equal(editor.source, "甲新😀"); assert.equal(controller.pendingText, null);
    comparison = { ...opened, path: "D:/Library/Moved/Moved.typ" }; refreshing = false;
    await assert.rejects(controller.execute({ kind: "setTitle", text: "新结构" }), /只读/);
    assert.equal(requests, 1); assert.equal(editor.source, "甲新😀");
    editor.undo(); assert.equal(editor.source, "甲"); editor.redo(); assert.equal(editor.source, "甲新😀");
  } finally { controller.dispose(); }
});

/** Controller focus/event fixture; this does not exercise browser or OS IME. */
function textareaFixture() {
  const previousDocument = Object.getOwnPropertyDescriptor(globalThis, "document"), previousFrame = Object.getOwnPropertyDescriptor(globalThis, "requestAnimationFrame");
  const documentState: { activeElement: unknown } = { activeElement: null }, frames: FrameRequestCallback[] = [];
  Object.defineProperty(globalThis, "document", { configurable: true, value: documentState });
  Object.defineProperty(globalThis, "requestAnimationFrame", { configurable: true, value: (callback: FrameRequestCallback) => { frames.push(callback); return frames.length; } });
  class Textarea extends EventTarget {
    value = ""; selectionStart = 0; selectionEnd = 0; readOnly = false; spellcheck = false; isConnected = true;
    dataset: Record<string, string> = {}; style = { height: "" }; scrollHeight = 28;
    focus(): void { documentState.activeElement = this; this.dispatchEvent(new Event("focus")); }
    blur(): void { if (documentState.activeElement === this) { documentState.activeElement = null; this.dispatchEvent(new Event("blur")); } }
    setSelectionRange(from: number, to: number): void { this.selectionStart = from; this.selectionEnd = to; }
    type(text: string): void { this.value = text; this.setSelectionRange(text.length, text.length); this.dispatchEvent(new Event("input")); }
  }
  return {
    input: () => new Textarea() as unknown as HTMLTextAreaElement & { type(text: string): void }, documentState,
    frames: () => { for (const callback of frames.splice(0)) callback(0); },
    restore: () => {
      if (previousDocument) Object.defineProperty(globalThis, "document", previousDocument); else Reflect.deleteProperty(globalThis, "document");
      if (previousFrame) Object.defineProperty(globalThis, "requestAnimationFrame", previousFrame); else Reflect.deleteProperty(globalThis, "requestAnimationFrame");
    },
  };
}

test("a delayed Undo projection restores text focus only while the writer owns it", async () => {
  for (const moved of ["never", "before render", "before frame"]) {
    const fixture = textareaFixture(), editor = new Buffer("甲");
    let focus = 0;
    const controller = new WritingController({
      editor, editable: () => true, debounceMs: 60000,
      basis: () => ({ sessionId: "test", source: editor.source, serial: editor.generation }),
      captureFocus: () => { const revision = focus; return () => revision === focus; },
      request: async () => result("甲", 1, 1, "乙"),
    });
    try {
      controller.installMap(map("甲"), "甲", editor.generation);
      const field = fixture.input(), search = fixture.input(), next = fixture.input();
      controller.bindLiteral(field, controller.map!.literalRegions[0]);
      field.focus(); field.type("甲乙"); await controller.flush();
      await controller.undo();
      assert.equal(editor.source, "甲");
      if (moved === "before render") { focus++; search.focus(); }
      controller.installMap(map("甲"), "甲", editor.generation);
      controller.bindLiteral(next, controller.map!.literalRegions[0]);
      if (moved === "before frame") { focus++; search.focus(); }
      fixture.frames();
      assert.equal(fixture.documentState.activeElement, moved === "never" ? next : search);
    } finally { controller.dispose(); fixture.restore(); }
  }
});

test("a current projection installs after grid Undo and Redo without requiring its idle grid or toolbar to blur", async () => {
  const fixture = textareaFixture(), h = harness("原文"), grid = {}, button = {}, deferred = new DeferredPaint();
  class Surface extends EventTarget { isConnected = true; contains(element: unknown) { return element === grid || element === button; } }
  const dispose = h.controller.observeSurface(new Surface() as unknown as HTMLElement, () => undefined);
  let paints = 0;
  const presentation = () => [h.controller.snapshot.sessionId, h.editor.source, h.serial(), h.controller.map];
  try {
    fixture.documentState.activeElement = grid;
    h.controller.stageLiteral(writingRange("原文", 0, 2), "原文", "原文新字"); await h.controller.flush();
    for (const action of [() => h.controller.undo(), () => h.controller.redo()]) {
      await action(); h.controller.installMap(map(h.editor.source), h.editor.source, h.serial());
      deferred.defer(presentation());
      const before = paints;
      deferred.flush(presentation, () => h.controller.retainInput, () => paints++);
      await Promise.resolve();
      assert.equal(paints, before + 1, "An exact new map/projection must reconcile without an incidental focusout");
      assert.equal(fixture.documentState.activeElement, grid, "The test never blurs the grid to release a paint");
    }
    fixture.documentState.activeElement = button;
    assert.equal(h.controller.retainInput, false, "An idle toolbar button has no presentation lease");
    assert.equal(h.editor.source, "原文新字");
  } finally { dispose(); h.controller.dispose(); fixture.restore(); }
});

test("a table proposal owns its mounted surface through modal focus, while an external Draft change retires retention", () => {
  const fixture = textareaFixture(), h = harness("甲");
  class Surface extends EventTarget { isConnected = true; contains() { return false; } }
  const surface = new Surface() as unknown as HTMLElement, snapshot = h.controller.snapshot; let proposalOpen = true;
  const dispose = h.controller.observeSurface(surface, () => undefined, { basis: () => snapshot, active: () => proposalOpen });
  try {
    assert.equal(h.controller.retainInput, true, "focus in a body-owned confirmation must not unmount its source grid");
    proposalOpen = false; assert.equal(h.controller.retainInput, false);
    proposalOpen = true; h.editor.applyPatches("甲", [{ from: 0, to: 1, expected: "甲", insert: "外部" }]);
    assert.equal(h.controller.retainInput, false, "a proposal lease never grants an old map write authority");
    h.controller.installMap(map(h.editor.source), h.editor.source, h.serial());
    assert.equal(h.controller.retainInput, false, "a new unrelated map never revives an old source's pending proposal");
    h.editor.undo(); h.controller.installMap(map(h.editor.source), h.editor.source, h.serial());
    assert.equal(h.controller.retainInput, false, "equal source bytes at a later generation do not restore the old lease");
  } finally { dispose(); h.controller.dispose(); fixture.restore(); }
});

test("all mounted tables receive one proved native transition before installing the new map", async () => {
  const fixture = textareaFixture(), h = harness("甲\n乙");
  class Surface extends EventTarget { isConnected = true; contains() { return false; } }
  const transitions: WritingTransition[] = [], surface = new Surface() as unknown as HTMLElement;
  let snapshot = h.controller.snapshot;
  const dispose = h.controller.observeSurface(surface, transition => { if (transition) { transitions.push(transition); assert.equal(h.controller.map, null, "observers receive the mapping before new capabilities are installed"); snapshot = transition.after; } }, { basis: () => snapshot, active: () => true });
  try {
    h.controller.stageLiteral(writingRange(h.editor.source, 0, 3), "甲\n乙", "中文😀\n乙"); await h.controller.flush();
    assert.equal(transitions.length, 1); const transition = transitions[0];
    assert.equal(transition.before.source, "甲\n乙"); assert.equal(transition.after.source, h.editor.source);
    assert.equal(transition.after.generation, h.editor.generation); assert.deepEqual(applySourcePatches(transition.before.source, transition.patches), transition.after.source);
    assert.equal(h.controller.retainInput, true, "the same in-flight command retains its qualified continuation after a certified native transition");
    h.editor.undo(); assert.equal(transitions.length, 1, "Undo/source changes never impersonate a certified native adapter transition");
    h.controller.installMap(map(h.editor.source), h.editor.source, h.serial());
    assert.equal(h.controller.retainInput, false, "the old command's snapshot stays retired after the unrelated map arrives");
  } finally { dispose(); h.controller.dispose(); fixture.restore(); }
});

test("a qualified table command defers the latest projection only until settlement while idle focus stays put", async () => {
  const fixture = textareaFixture(), h = harness("甲"), grid = {}, deferred = new DeferredPaint();
  class Surface extends EventTarget { isConnected = true; contains(element: unknown) { return element === grid; } }
  let snapshot = h.controller.snapshot, busy = true, paints = 0;
  const dispose = h.controller.observeSurface(new Surface() as unknown as HTMLElement, transition => { if (transition) snapshot = transition.after; }, { basis: () => snapshot, active: () => busy });
  const presentation = () => [h.controller.snapshot.sessionId, h.editor.source, h.serial(), h.controller.map];
  const flush = () => deferred.flush(presentation, () => h.controller.retainInput, () => paints++);
  try {
    fixture.documentState.activeElement = grid;
    h.controller.stageLiteral(writingRange("甲", 0, 1), "甲", "甲新"); await h.controller.flush();
    deferred.defer(presentation()); flush(); await Promise.resolve(); assert.equal(paints, 0);
    busy = false; h.controller.surfaceStateChanged(); flush(); await Promise.resolve();
    assert.equal(paints, 1); assert.equal(fixture.documentState.activeElement, grid);
    h.controller.surfaceStateChanged(); flush(); await Promise.resolve(); assert.equal(paints, 1, "settlement without new presentation debt never remounts a copy notice");
  } finally { dispose(); h.controller.dispose(); fixture.restore(); }
});

test("table-cell recovery retains visible hard newlines without changing ordinary paragraph soft wraps", () => {
  assert.equal(encodeWritingTableLiteral("甲\r\n乙\r丙\n"), "甲\\\n乙\\\n丙\\\n");
  assert.equal(literalRecoveryRaw("甲", "甲", "甲\n乙", true), "甲\\\n乙");
  assert.equal(literalRecoveryRaw("甲", "甲", "甲\n乙"), "甲\n乙");
  assert.equal(literalSourceOffset("甲\\\n乙", "甲\n乙", 2), 3);
  const h = harness("甲"); const current = h.controller.map!; current.literalRegions[0].role = "tableCell";
  try { h.controller.stageLiteral(current.literalRegions[0].range, "甲", "甲\n乙"); assert.equal(h.controller.recoverySource(), "甲\\\n乙"); }
  finally { h.controller.dispose(); }
});

test("retired cells protect literal joins and restore exact hard breaks through Undo and Redo", () => {
  for (const [raw, before, edited, expected] of [
    ["甲-文-乙", "甲-文-乙", "甲--乙", "甲\\--乙"],
    ["甲.文..乙", "甲.文..乙", "甲...乙", "甲\\...乙"],
    ["甲/文/乙", "甲/文/乙", "甲//乙", "甲\\//乙"],
    ["甲 = 价格", "甲 = 价格", "甲\n= 价格", "甲\\\n\\= 价格"],
    ["甲 乙", "甲 乙", "甲\n 乙", "甲\\\n\\u{20}乙"],
    ["甲 乙", "甲 乙", "甲 \n乙", "甲\\u{20}\\\n乙"],
    ["首行\\\r\n甲-文-乙\\\n", "首行\n甲-文-乙\n", "首行\n甲--乙\n", "首行\\\r\n甲\\--乙\\\n"],
    ["甲\\\n乙", "甲\n乙", "丙\r\n乙", "丙\\\n乙"],
    ["甲\n\n乙", "甲\n\n乙", "甲\n丙\n乙", "甲\\\n丙\\\n乙"],
    ["甲乙", "甲乙", "\n", "\\\n"],
    ["甲乙", "甲乙", "", ""],
  ]) {
    const head = "#table(columns: 2, [", tail = "], [保留])", source = head + raw + tail;
    const { controller, editor, calls } = harness(source);
    try {
      const native = map(source, head.length, head.length + raw.length, before);
      native.literalRegions[0].role = "tableCell";
      controller.installMap(native, source, 0);
      controller.stageLiteral(native.literalRegions[0].range, before, edited);
      assert.equal(controller.recoverySource(), head + expected + tail);
      controller.settleRetiredInput("session");
      assert.equal(editor.source, head + expected + tail);
      assert.equal(calls.length, 0);
      editor.undo(); assert.equal(editor.source, source);
      editor.redo(); assert.equal(editor.source, head + expected + tail);
    } finally { controller.dispose(); }
  }
  assert.equal(literalSourceOffset("甲\\\r\n 乙", "甲\n乙", 2), 5);
  assert.equal(literalTextOffset("甲\\\r\n 乙", "甲\n乙", 3), null);
});

async function delayedTitle(options: { preview?: boolean; fail?: boolean } = {}) {
  let signal!: () => void, release!: () => void;
  const started = new Promise<void>(resolve => { signal = resolve; });
  const held = new Promise<void>(resolve => { release = resolve; });
  const h = harness("甲", async ({ source, intent }) => {
    if (intent.kind === "replaceLiteral") return result(source, 0, 1, intent.text);
    signal(); await held;
    if (options.fail) throw new Error("unsupported_edit");
    return result(source, 0, 1, "旧提案");
  });
  const intent = { kind: "setTitle", text: "旧提案" } as const;
  const command = options.preview ? h.controller.previewIntent(intent) : h.controller.execute(intent);
  await started;
  return { ...h, command, release, range: writingRange("甲", 0, 1) };
}

test("formatting immediately retires the focused textarea while its replacement render is pending", async () => {
  const fixture = textareaFixture(), source = "甲乙", range = writingRange(source, 0, 2);
  const { controller, editor } = harness(source, async () => {
    const next = "#strong[甲乙]", after = map(next, 8, 10);
    return { source: next, sourceHash: after.sourceHash, map: after, selection: { from: 8, to: 10 },
      patches: [{ ...range, expected: source, insert: next }] };
  });
  try {
    const input = fixture.input(); controller.bindLiteral(input, controller.map!.literalRegions[0]);
    input.setSelectionRange(0, 2); input.focus();
    await controller.execute({ kind: "setInline", range, format: "strong" });
    assert.equal(editor.source, "#strong[甲乙]"); assert.equal(input.readOnly, true);
    input.focus();
    const change = Object.assign(new Event("beforeinput", { cancelable: true }), { inputType: "insertText", data: "续" });
    input.dispatchEvent(change);
    assert.equal(change.defaultPrevented, true); assert.equal(controller.activeRange, null);
    assert.equal(controller.state.error, null); assert.equal(controller.pendingText, null);
    await controller.undo(); assert.equal(editor.source, source);
  } finally { controller.dispose(); fixture.restore(); }
});

test("a late structural response retires independently of the waiting literal flush", async () => {
  const { editor, controller, command, range, release, calls } = await delayedTitle();
  try {
    controller.stageLiteral(range, "甲", "后续中文甲");
    const writing = controller.flush();
    assert.equal(editor.generation, 0); assert.equal(calls.length, 1);
    release();
    await assert.rejects(command, { message: uiTextValue(message("writingState.draftChangedOldProposalNotApplied")) });
    await writing;
    assert.deepEqual(calls.map(call => call.intent.kind), ["setTitle", "replaceLiteral"]);
    assert.equal(editor.source, "后续中文甲"); assert.equal(undoDepth(editor.state), 1);
    await controller.undo(); assert.equal(editor.source, "甲");
  } finally { controller.dispose(); }
});

test("a failed structural request still lets later typing settle and reports the original failure", async () => {
  const { editor, controller, command, range, release } = await delayedTitle({ fail: true });
  try {
    controller.stageLiteral(range, "甲", "甲新");
    const writing = controller.flush();
    release();
    await assert.rejects(command, /unsupported_edit/);
    await writing;
    assert.equal(editor.source, "甲新"); assert.equal(undoDepth(editor.state), 1);
  } finally { controller.dispose(); }
});

test("a late command keeps new composition active even before the first text change", async () => {
  const { editor, controller, command, range, release } = await delayedTitle();
  try {
    controller.stageLiteral(range, "甲", "甲"); controller.compositionStart(); release();
    await assert.rejects(command, { message: uiTextValue(message("writingState.draftChangedOldProposalNotApplied")) });
    assert.equal(controller.state.composing, true); assert.equal(editor.source, "甲");
    controller.stageLiteral(range, "甲", "甲新"); controller.compositionEnd(); await controller.flush();
    assert.equal(editor.source, "甲新"); assert.equal(undoDepth(editor.state), 1);
  } finally { controller.dispose(); }
});

test("restoring focus alone keeps a command valid, but editing back to the same text retires previews", async () => {
  const focus = await delayedTitle();
  try {
    focus.controller.stageLiteral(focus.range, "甲", "甲"); focus.release(); await focus.command;
    assert.equal(focus.editor.source, "旧提案");
  } finally { focus.controller.dispose(); }
  const preview = await delayedTitle({ preview: true });
  try {
    preview.controller.stageLiteral(preview.range, "甲", "甲乙");
    preview.controller.stageLiteral(preview.range, "甲", "甲"); preview.release();
    await assert.rejects(preview.command, { message: uiTextValue(message("everydayWriting.menuBodyBasisChanged")) });
    assert.equal(preview.editor.source, "甲"); assert.equal(undoDepth(preview.editor.state), 0);
  } finally { preview.controller.dispose(); }
});

test("a confirmed structural preview rejects different native after-bytes before touching the shared Draft or Undo", async () => {
  const h = harness("甲", async request => result(request.source, 0, request.source.length, "另一份提案"));
  try {
    await assert.rejects(h.controller.execute({ kind: "setTitle", text: "作者预览" }, "作者预览"), /已预览提案不一致/);
    assert.equal(h.editor.source, "甲"); assert.equal(undoDepth(h.editor.state), 0); assert.equal(h.calls.length, 1); assert.equal(h.controller.map?.sourceHash, "hash:甲");
  } finally { h.controller.dispose(); }
});

test("native patches preserve BOM, mixed EOL, astral text and unaffected bytes", () => {
  const source = "\uFEFF= 标题\r\n甲😀\r\n乙\n"; const from = source.indexOf("甲"), output = result(source, from, from + 3, "改😀#");
  const patches = validateWritingResult(source, output);
  assert.equal(applySourcePatches(source, patches), "\uFEFF= 标题\r\n改😀\\#\r\n乙\n");
  assert.equal(exactWritingRange(source, writingRange(source, from, from + 3)), true);
});

test("native byte/UTF16 mismatch, overlapping patches, surrogate and CRLF splitting reject atomically", () => {
  const source = "甲😀\r\n乙"; const output = result(source, 0, 1, "变"); output.patches[0].from = 1;
  assert.throws(() => validateWritingResult(source, output), { message: uiTextValue(message("writingState.nativeByteUtf16Mismatch")) });
  assert.throws(() => applySourcePatches(source, [{ from: 1, to: 2, expected: source.slice(1, 2), insert: "" }]), /字符或换行/);
  assert.throws(() => applySourcePatches(source, [{ from: 4, to: 5, expected: "\n", insert: "" }]), /字符或换行/);
  assert.throws(() => applySourcePatches("abcd", [{ from: 0, to: 3, expected: "abc", insert: "x" }, { from: 2, to: 4, expected: "cd", insert: "y" }]), /重叠/);
});

test("local source reveal maps edits inside its slot and blocks boundary deletion without removing the full buffer", () => {
  const source = "before\r\n*中文*\r\nafter";
  let state = createSourceState(source, [sourceRevealExtensions]); const from = source.indexOf("*"); const to = from + 4;
  state = state.update({ effects: sourceRevealEffect.of({ from, to, raw: "*中文*" }) }).state;
  state = state.update({ changes: { from: from + 1, to: from + 3, insert: "新文字" }, userEvent: "input.type" }).state;
  assert.equal(state.doc.toString(), "before\r\n*新文字*\r\nafter");
  const rejected = state.update({ changes: { from: from - 1, to: from, insert: "" }, userEvent: "delete.backward" }).state;
  assert.equal(rejected.doc.toString(), state.doc.toString());
  state = state.update({ effects: sourceRevealEffect.of(null) }).state;
  state = state.update({ changes: { from: 0, to: 6, insert: "start" } }).state;
  assert.equal(state.doc.toString(), "start\r\n*新文字*\r\nafter");
});

test("auto-flushed escaped text can continue from a fresh native slot using the same CodeMirror history", async () => {
  const { editor, controller, calls, recoveries } = harness("原文");
  controller.stageLiteral(writingRange("原文", 0, 2), "原文", "新#文"); await controller.flush();
  assert.equal(editor.source, "新\\#文"); assert.equal(recoveries[0], "新\\#文"); assert.equal(controller.map?.literalRegions[0].text, "新#文");
  controller.stageLiteral(controller.activeRange!, "新#文", "新#文字"); await controller.flush();
  assert.equal(editor.source, "新\\#文字"); assert.equal(calls[1].source, "新\\#文"); assert.notEqual(calls[0].serial, calls[1].serial);
  await controller.undo(); assert.equal(editor.source, "原文"); await controller.redo(); assert.equal(editor.source, "新\\#文字"); controller.dispose();
});

test("empty then retyped body and view-only selection do not create a separate undo authority", async () => {
  const { editor, controller } = harness("内容"); controller.stageLiteral(writingRange("内容", 0, 2), "内容", ""); await controller.flush();
  assert.equal(editor.source, ""); controller.stageLiteral(controller.activeRange!, "", "重新写"); await controller.flush(); assert.equal(editor.source, "重新写");
  const depth = undoDepth(editor.state); editor.select(1, 2); assert.equal(undoDepth(editor.state), depth); await controller.undo(); assert.equal(editor.source, "内容"); controller.dispose();
});

test("command settlement keeps a visual writer live until the actual change of session", async () => {
  const fixture = textareaFixture(), { editor, controller } = harness("原文");
  try {
    const input = fixture.input();
    controller.bindLiteral(input, controller.map!.literalRegions[0]);
    input.focus();
    input.type("原文新字");
    await controller.settleForCommand();
    assert.equal(editor.source, "原文新字");
    assert.equal(input.readOnly, false);
    input.type("原文新字继续");
    assert.throws(() => controller.detachSettledInputs(), UiError);
    assert.equal(controller.pendingText, "原文新字继续");
    await controller.settleForSessionChange();
    assert.equal(editor.source, "原文新字继续");
    assert.equal(input.readOnly, true);
  } finally { controller.dispose(); fixture.restore(); }
});

test("empty Undo and Redo preserve visual selections and IME ownership", async () => {
  for (const action of ["undo", "redo"] as const) {
    const fixture = textareaFixture(), { editor, controller, calls } = harness("原文");
    try {
      const input = fixture.input();
      controller.bindLiteral(input, controller.map!.literalRegions[0]);
      input.focus();
      await controller[action]();
      input.setSelectionRange(1, 2);
      input.dispatchEvent(new Event("select"));
      assert.equal(controller.selectionRange().raw, "文");
      input.dispatchEvent(new Event("compositionstart"));
      input.type("原wen");
      assert.equal(controller.state.composing, true);
      await assert.rejects(controller.flush(), UiError);
      assert.equal(calls.length, 0);
      input.type("原闻");
      input.dispatchEvent(new Event("compositionend"));
      await controller.flush();
      assert.equal(editor.source, "原闻");
      await controller.undo();
      assert.equal(editor.source, "原文");
    } finally { controller.dispose(); fixture.restore(); }
  }
});

test("focused visual Undo and Redo retire old inputs so the current preview can rebuild and typing can continue", async () => {
  const fixture = textareaFixture(), { editor, controller, serial } = harness("原文");
  try {
    const original = fixture.input(); controller.bindLiteral(original, controller.map!.literalRegions[0]); original.focus(); original.type("原文新字"); await controller.flush();
    assert.equal(controller.retainInput, true); assert.equal(editor.source, "原文新字");
    await controller.undo();
    assert.equal(editor.source, "原文"); assert.equal(controller.retainInput, false); assert.equal(original.readOnly, true);
    controller.installMap(map(editor.source), editor.source, serial());
    const restored = fixture.input(); controller.bindLiteral(restored, controller.map!.literalRegions[0]); fixture.frames();
    assert.equal(fixture.documentState.activeElement, restored); assert.equal(restored.value, "原文");
    await controller.redo();
    assert.equal(editor.source, "原文新字"); assert.equal(controller.retainInput, false); assert.equal(restored.readOnly, true);
    controller.installMap(map(editor.source), editor.source, serial());
    const continued = fixture.input(); controller.bindLiteral(continued, controller.map!.literalRegions[0]); fixture.frames(); continued.type("原文新字继续"); await controller.flush();
    assert.equal(editor.source, "原文新字继续"); assert.equal(controller.state.error, null);
  } finally { controller.dispose(); fixture.restore(); }
});

test("late native output cannot replace a newer draft, even after equal-byte ABA", async () => {
  let complete!: (result: WritingResult) => void;
  const { editor, controller } = harness("原文", () => new Promise(resolve => { complete = resolve; }));
  controller.stageLiteral(writingRange("原文", 0, 2), "原文", "待回写"); const pending = controller.flush();
  editor.applyPatches("原文", [{ from: 0, to: 2, expected: "原文", insert: "新稿" }]); editor.applyPatches("新稿", [{ from: 0, to: 2, expected: "新稿", insert: "原文" }]);
  complete(result("原文", 0, 2, "待回写")); await assert.rejects(pending, { message: uiTextValue(message("writingState.draftChangedOldProposalNotApplied")) }); assert.equal(editor.source, "原文"); assert.equal(controller.pendingText, "待回写"); assert.equal(controller.recoverySource(), null); controller.dispose();
});

test("in-flight input replays only on the exact fresh returned slot and preserves later caret", async () => {
  let complete!: (value: WritingResult) => void; let first = true;
  const { editor, controller, calls } = harness("甲", request => { if (first) { first = false; return new Promise(resolve => { complete = resolve; }); } const intent = request.intent; if (intent.kind !== "replaceLiteral") throw new Error("wrong intent"); return Promise.resolve(result(request.source, intent.range.utf16From, intent.range.utf16To, intent.text)); });
  const range = writingRange("甲", 0, 1); controller.stageLiteral(range, "甲", "甲乙", { from: 1, to: 1 }); const pending = controller.flush(); controller.stageLiteral(range, "甲", "甲丙乙", { from: 2, to: 2 });
  complete(result("甲", 0, 1, "甲乙")); await pending;
  assert.equal(editor.source, "甲丙乙"); assert.equal(calls.length, 2); assert.deepEqual(editor.selection, { from: 2, to: 2 }); controller.dispose();
});

function switchingFields(request?: WritingHost["request"]) {
  const fixture = textareaFixture(), source = "甲\n乙\n丙", h = harness(source, request);
  const current = map(source);
  current.literalRegions = [0, 2, 4].map(start => map(source, start, start + 1).literalRegions[0]);
  h.controller.installMap(current, source, 0);
  const fields = current.literalRegions.map(region => {
    const input = fixture.input(); h.controller.bindLiteral(input, region); return input;
  });
  return { ...h, fixture, fields };
}

test("a failed first field keeps its text without retrying or handing the caret to a stale target", async () => {
  let fail!: (reason: Error) => void;
  const { controller, editor, calls, fixture, fields: [first, second, third] } = switchingFields(
    () => new Promise((_, reject) => { fail = reject; }));
  try {
    first.focus(); first.type("甲新"); first.blur();
    second.focus(); assert.equal(second.readOnly, true); second.blur();
    third.focus(); assert.equal(third.readOnly, true);
    const typing = new Event("beforeinput", { cancelable: true });
    third.dispatchEvent(typing); assert.equal(typing.defaultPrevented, true);
    third.dispatchEvent(new Event("compositionstart")); assert.equal(controller.state.composing, false);
    fail(new Error("unsupported_edit")); await new Promise(resolve => setTimeout(resolve, 0));
    assert.equal(fixture.documentState.activeElement, first);
    assert.equal(second.readOnly, false); assert.equal(third.readOnly, false);
    assert.equal(controller.pendingText, "甲新"); assert.equal(controller.recoverySource(), "甲新\n乙\n丙");
    assert.equal(editor.source, "甲\n乙\n丙"); assert.equal(calls.length, 1);
    assert.match(uiTextValue(controller.state.error!), /unsupported_edit/);
  } finally { controller.dispose(); fixture.restore(); }
});

test("a second field cannot commit or end the previous field's composition", async () => {
  const { controller, calls, fixture, fields: [first, second] } = switchingFields();
  try {
    first.focus(); first.dispatchEvent(new Event("compositionstart")); first.type("甲拼");
    first.blur(); second.focus();
    assert.equal(second.readOnly, true);
    second.dispatchEvent(new Event("compositionstart")); second.dispatchEvent(new Event("compositionend"));
    await new Promise(resolve => setTimeout(resolve, 0));
    assert.equal(fixture.documentState.activeElement, first);
    assert.equal(controller.state.composing, true); assert.equal(controller.pendingText, "甲拼");
    assert.equal(calls.length, 0);
    first.dispatchEvent(new Event("compositionend"));
    await controller.flush(); assert.equal(calls.length, 1);
  } finally { controller.dispose(); fixture.restore(); }
});

test("the new paragraph slot survives toolbar blur but never follows a shared byte offset alone", async () => {
  const source = "= 标题", fixture = textareaFixture(), { controller, editor } = harness(source);
  const current = map(source, 2), end = current.bodyInsertion!;
  const append = fixture.input(), heading = fixture.input();
  const isAppend = () => controller.isBodyInsertionSelection(controller.selectionRange({ allowCaret: true }));
  try {
    controller.installMap(current, source, 0);
    controller.bindLiteral(append, { range: end, text: "", role: "bodyInsertion", paragraphBreaks: [] }, true);
    controller.bindLiteral(heading, current.literalRegions[0]);
    editor.select(source.length, source.length);
    assert.equal(isAppend(), false);
    append.focus(); assert.equal(isAppend(), true);
    append.blur(); await controller.prepareCommand(); assert.equal(isAppend(), true);
    heading.setSelectionRange(2, 2); heading.focus();
    assert.deepEqual(controller.selectionRange({ allowCaret: true }), end);
    assert.equal(isAppend(), false);
    heading.blur(); await controller.prepareCommand();
    append.focus(); append.blur(); await controller.prepareCommand();
    editor.select(source.length, source.length); assert.equal(isAppend(), false);
    append.focus(); append.blur(); await controller.prepareCommand();
    controller.installMap({ ...current, bodyInsertion: null }, source, 0);
    assert.throws(isAppend, { message: uiTextValue(message("writingState.selectionSourceUnproven")) });
    controller.installMap(current, source, 0);
    controller.detachSettledInputs(); assert.equal(isAppend(), false);
  } finally { controller.dispose(); fixture.restore(); }
});

test("tab return schedules only the original field when the heading and new paragraph share EOF", async () => {
  for (const slot of ["heading", "append", "typed heading", "selected heading"]) {
    const source = "= 标题", fixture = textareaFixture(), { controller, editor } = harness(source);
    const current = map(source, 2); current.literalRegions[0].role = "heading";
    const bind = () => {
      const heading = fixture.input(), append = fixture.input();
      controller.bindLiteral(heading, controller.map!.literalRegions[0]);
      controller.bindLiteral(append, { range: controller.map!.bodyInsertion!, text: "", role: "bodyInsertion", paragraphBreaks: [] }, true);
      return { heading, append };
    };
    try {
      controller.installMap(current, source, 0);
      const { heading, append } = bind();
      if (slot === "append") { append.focus(); append.blur(); }
      else {
        heading.focus();
        if (slot === "typed heading") heading.type("标题续");
        else heading.setSelectionRange(slot === "selected heading" ? 1 : 2, 2);
        heading.blur();
      }
      await controller.settleForSessionChange();
      const expected = editor.selection;
      const scheduled: (() => void)[] = [];
      controller.restoreNavigationFocus(focus => scheduled.push(focus));
      // A link command may open before the pending projection ever mounts.
      await controller.prepareCommand();
      assert.equal(controller.isBodyInsertionSelection(controller.selectionRange({ allowCaret: true })), slot === "append");
      const restored = bind(), target = slot === "append" ? restored.append : restored.heading;
      assert.equal(scheduled.length, 1, slot);
      scheduled[0]();
      assert.equal(fixture.documentState.activeElement, target);
      assert.deepEqual(editor.selection, expected);
      assert.equal(target.selectionStart, expected.from - Number(target.dataset.sourceFrom));
      assert.equal(target.selectionEnd, expected.to - Number(target.dataset.sourceFrom));
      assert.equal(controller.isBodyInsertionSelection(controller.selectionRange({ allowCaret: true })), slot === "append");
    } finally { controller.dispose(); fixture.restore(); }
  }
});

test("a link opened before navigation focus rejects a changed or ambiguous field at the same EOF", async () => {
  const source = "= 标题", fixture = textareaFixture(), { controller, editor } = harness(source);
  const current = map(source, 2), end = current.bodyInsertion!;
  const isAppend = () => controller.isBodyInsertionSelection(controller.selectionRange({ allowCaret: true }));
  const error = { message: uiTextValue(message("writingState.selectionSourceUnproven")) };
  try {
    controller.installMap(current, source, 0);
    const append = fixture.input();
    controller.bindLiteral(append, { range: end, text: "", role: "bodyInsertion", paragraphBreaks: [] }, true);
    append.focus(); controller.detachSettledInputs(); controller.restoreNavigationFocus();
    await controller.prepareCommand();
    controller.installMap({ ...current, bodyInsertion: null }, source, 0);
    assert.throws(isAppend, error);
    controller.installMap(current, source, 0);
    assert.equal(isAppend(), true);
    const heading = fixture.input();
    controller.bindLiteral(heading, current.literalRegions[0]);
    heading.setSelectionRange(2, 2); heading.focus(); controller.detachSettledInputs(); controller.restoreNavigationFocus();
    assert.equal(isAppend(), false);
    controller.installMap({ ...current, literalRegions: [] }, source, 0);
    assert.throws(isAppend, error);
    controller.installMap(current, source, 0);
    editor.select(source.length, source.length); controller.restoreNavigationFocus();
    assert.throws(isAppend, error);
    controller.installMap({ ...current, literalRegions: [] }, source, 0);
    assert.equal(isAppend(), true);
  } finally { controller.dispose(); fixture.restore(); }
});

test("a stale or unproven navigation target never takes focus at a shared offset", () => {
  for (const change of ["selection", "map", "source", "unbound", "no slot"]) {
    const source = "= 标题", fixture = textareaFixture(), { controller, editor } = harness(source);
    const current = map(source, 2);
    try {
      controller.installMap(current, source, 0);
      const original = fixture.input(); controller.bindLiteral(original, current.literalRegions[0]);
      original.setSelectionRange(2, 2); original.focus(); controller.detachSettledInputs();
      if (change === "no slot") editor.select(4, 4);
      const scheduled: (() => void)[] = [];
      controller.restoreNavigationFocus(focus => scheduled.push(focus));
      const unbind = controller.bindLiteral(fixture.input(), current.literalRegions[0]);
      controller.bindLiteral(fixture.input(), { range: current.bodyInsertion!, text: "", role: "bodyInsertion", paragraphBreaks: [] }, true);
      if (change !== "no slot") assert.equal(scheduled.length, 1);
      if (change === "selection") editor.select(2, 3);
      if (change === "map") controller.installMap({ ...current, literalRegions: [] }, source, 0);
      if (change === "source") editor.applyPatches(source, [{ from: 4, to: 4, expected: "", insert: "续" }]);
      if (change === "unbound") unbind();
      for (const focus of scheduled) focus();
      assert.equal(fixture.documentState.activeElement, null, change);
    } finally { controller.dispose(); fixture.restore(); }
  }
});

test("an unmappable visual caret cannot reuse an earlier selection after blur, map refresh or command settlement", async () => {
  const raw = "甲\r\n\r\n乙", text = "甲\n\n乙", current = map(raw, 0, raw.length, text);
  const fixture = textareaFixture(), { editor, controller, calls } = harness(raw);
  const error = { message: uiTextValue(message("writingState.selectionSourceUnproven")) };
  try {
    controller.installMap(current, raw, 0);
    const input = fixture.input(); controller.bindLiteral(input, controller.map!.literalRegions[0]); input.focus();
    input.setSelectionRange(0, 1); input.dispatchEvent(new Event("select"));
    assert.equal(controller.selectionRange().raw, "甲");
    input.setSelectionRange(2, 2); input.dispatchEvent(new Event("keyup"));
    assert.throws(() => controller.selectionRange({ allowCaret: true }), error);
    input.blur(); await controller.settleForSessionChange();
    controller.installMap(current, raw, 0);
    assert.deepEqual(editor.selection, { from: 0, to: 1 });
    await assert.rejects(controller.prepareCommand(), error);
    assert.throws(() => controller.insertionPoint(), error);
    await assert.rejects(controller.execute(() => ({ kind: "setInline", range: controller.selectionRange(), format: "strong" })), error);
    assert.equal(calls.length, 0);
    editor.select(5, 6); await controller.prepareCommand();
    assert.equal(controller.selectionRange().raw, "乙");
  } finally { controller.dispose(); fixture.restore(); }
});

test("focus-preserving commands read the live visual caret even before select, keyup or blur", async () => {
  const raw = "甲\r\n\r\n乙", fixture = textareaFixture(), { editor, controller, calls } = harness(raw);
  const error = { message: uiTextValue(message("writingState.selectionSourceUnproven")) };
  try {
    controller.installMap(map(raw, 0, raw.length, "甲\n\n乙"), raw, 0);
    const input = fixture.input(); controller.bindLiteral(input, controller.map!.literalRegions[0]); input.focus();
    input.setSelectionRange(0, 1); input.dispatchEvent(new Event("select"));
    assert.equal(controller.selectionRange().raw, "甲");
    input.setSelectionRange(3, 3);
    await controller.prepareCommand();
    assert.deepEqual(controller.sourceSelection, { from: 5, to: 5 });
    assert.deepEqual(controller.selectionRange({ allowCaret: true }), writingRange(raw, 5, 5));
    input.setSelectionRange(2, 2);
    await assert.rejects(controller.prepareCommand(), error);
    assert.throws(() => controller.insertionPoint(), error);
    input.setSelectionRange(3, 4);
    assert.equal(controller.selectionRange().raw, "乙");
    input.setSelectionRange(2, 2);
    assert.throws(() => controller.selectionRange({ allowCaret: true }), error);
    input.setSelectionRange(1, 1);
    assert.equal(controller.insertionPoint(), utf8Offset(raw, 1));
    assert.equal(fixture.documentState.activeElement, input);
    assert.equal(editor.source, raw); assert.equal(calls.length, 0);
  } finally { controller.dispose(); fixture.restore(); }
});

test("blur captures a pointer-only caret and ignores a delayed select on the retired input", async () => {
  const raw = "甲\r\n\r\n乙", fixture = textareaFixture(), { editor, controller } = harness(raw);
  try {
    controller.installMap(map(raw, 0, raw.length, "甲\n\n乙"), raw, 0);
    const input = fixture.input(); controller.bindLiteral(input, controller.map!.literalRegions[0]); input.focus();
    input.setSelectionRange(1, 1); input.dispatchEvent(new Event("keyup"));
    assert.equal(controller.insertionPoint(), utf8Offset(raw, 1));
    input.setSelectionRange(2, 2); input.blur(); await controller.flush();
    input.setSelectionRange(0, 0); input.dispatchEvent(new Event("select"));
    assert.deepEqual(editor.selection, { from: 1, to: 1 });
    assert.throws(() => controller.insertionPoint(), { message: uiTextValue(message("writingState.selectionSourceUnproven")) });
    input.focus(); input.setSelectionRange(3, 3); input.dispatchEvent(new Event("keyup")); input.blur(); await controller.flush();
    assert.equal(controller.insertionPoint(), utf8Offset(raw, 5));
  } finally { controller.dispose(); fixture.restore(); }
});

test("a failed follow-up edit leaves the newest complete proposal after ordinary rebinding", async () => {
  let complete!: (value: WritingResult) => void;
  const { editor, controller, recoveries, calls } = harness("甲", async request => {
    if (request.source === "甲") return new Promise<WritingResult>(resolve => { complete = resolve; });
    throw new Error("second edit failed");
  });
  try {
    editor.observe(event => { if (event.kind === "source") recoveries.push(controller.recoverySource() ?? editor.source); });
    const range = controller.map!.literalRegions[0].range;
    controller.stageLiteral(range, "甲", "甲乙");
    const first = controller.flush();
    controller.stageLiteral(range, "甲", "甲乙丙");
    complete(result("甲", 0, 1, "甲乙"));
    await assert.rejects(first, /second edit failed/);
    assert.equal(calls.length, 2);
    assert.equal(editor.source, "甲乙");
    assert.equal(recoveries.at(-1), "甲乙丙");
    assert.equal(controller.recoverySource(), "甲乙丙");
  } finally { controller.dispose(); }
});

test("a stable reply commits only the earlier IME while the next preedit and waiting command remain live", async () => {
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const fixture = textareaFixture(), { controller, editor, calls } = harness("甲", async request => {
    assert.equal(request.intent.kind, "replaceLiteral");
    if (request.source === "甲") await gate;
    return result(request.source, 0, request.source.length, request.intent.text);
  });
  try {
    const input = fixture.input(); controller.bindLiteral(input, controller.map!.literalRegions[0]); input.focus();
    input.dispatchEvent(new Event("compositionstart")); input.type("甲乙"); input.dispatchEvent(new Event("compositionend"));
    const writing = controller.flush();
    let ready = false;
    const command = controller.settleForCommand().then(() => { ready = true; });
    await Promise.resolve();
    input.dispatchEvent(new Event("compositionstart")); input.type("甲乙丙拼");
    release(); await new Promise(resolve => setTimeout(resolve, 0));
    assert.equal(editor.source, "甲乙"); assert.equal(undoDepth(editor.state), 1);
    assert.equal(calls.length, 1); assert.equal(ready, false);
    assert.equal(controller.state.error, null); assert.equal(controller.state.composing, true);
    assert.equal(controller.recoverySource(), "甲乙丙拼"); assert.equal(controller.pendingText, "甲乙丙拼");
    assert.equal(fixture.documentState.activeElement, input); assert.equal(input.readOnly, false);
    assert.equal(input.value, "甲乙丙拼"); assert.equal(input.selectionStart, 4); assert.equal(input.selectionEnd, 4);
    input.type("甲乙丙"); input.dispatchEvent(new Event("compositionend"));
    await Promise.all([writing, command]);
    assert.equal(ready, true); assert.equal(controller.state.error, null); assert.equal(controller.pendingText, null);
    assert.deepEqual(calls.map(call => call.source), ["甲", "甲乙"]);
    assert.equal(editor.source, "甲乙丙"); assert.equal(undoDepth(editor.state), 2);
    await controller.undo(); assert.equal(editor.source, "甲乙");
    await controller.undo(); assert.equal(editor.source, "甲");
    await controller.redo(); assert.equal(editor.source, "甲乙");
    await controller.redo(); assert.equal(editor.source, "甲乙丙");
  } finally { controller.dispose(); fixture.restore(); }
});

test("a same-session retry preserves every unapplied composition and never replays accepted edits", async () => {
  for (const failAt of [1, 2]) {
    let attempts = 0;
    const { controller, editor, calls } = harness("甲", async request => {
      assert.equal(request.intent.kind, "replaceLiteral");
      if (++attempts === failAt) throw new Error("temporary failure");
      return result(request.source, 0, request.source.length, request.intent.text);
    });
    try {
      const range = controller.map!.literalRegions[0].range;
      controller.stageLiteral(range, "甲", "甲");
      const commit = (text: string) => {
        controller.compositionStart();
        controller.stageLiteral(range, "甲", text);
        controller.compositionEnd();
      };
      commit("甲乙");
      const pending = controller.flush();
      commit("甲乙丙");
      await assert.rejects(pending, /temporary failure/);
      assert.equal(controller.recoverySource(), "甲乙丙");
      await controller.flush();
      assert.equal(controller.state.error, null);
      assert.deepEqual(calls.map(c => c.source), failAt === 1 ? ["甲", "甲", "甲乙"] : ["甲", "甲乙", "甲乙"]);
      assert.equal(editor.source, "甲乙丙");
      await controller.undo(); assert.equal(editor.source, "甲乙");
      await controller.undo(); assert.equal(editor.source, "甲");
      await controller.redo(); assert.equal(editor.source, "甲乙");
      await controller.redo(); assert.equal(editor.source, "甲乙丙");
    } finally { controller.dispose(); }
  }
});

test("an unreadable success receipt preserves each queued composition", async () => {
  for (const malformed of [{}, { ...result("甲", 0, 1, "甲乙"), sourceHash: "wrong" }]) {
    let first = true;
    const { controller, editor } = harness("甲", async request => {
      if (first) { first = false; return malformed as WritingResult; }
      assert.equal(request.intent.kind, "replaceLiteral");
      return result(request.source, 0, request.source.length, request.intent.text);
    });
    try {
      const range = controller.map!.literalRegions[0].range;
      controller.stageLiteral(range, "甲", "甲");
      const commit = (text: string) => {
        controller.compositionStart();
        controller.stageLiteral(range, "甲", text);
        controller.compositionEnd();
      };
      commit("甲乙");
      const pending = controller.flush();
      commit("甲乙丙");
      await assert.rejects(pending);
      assert.equal(editor.source, "甲");
      await controller.flush();
      assert.equal(editor.source, "甲乙丙");
      for (const text of ["甲乙", "甲"]) { await controller.undo(); assert.equal(editor.source, text); }
      for (const text of ["甲乙", "甲乙丙"]) { await controller.redo(); assert.equal(editor.source, text); }
    } finally { controller.dispose(); }
  }
});

test("typing after a transient failure retains prior compositions through Undo and Redo", async () => {
  for (const failure of [
    new TypeError("offline"),
    new ApiError("busy", message("error.nativeLocalBusy"), [], undefined, [], 429),
    ...[undefined, 200, 503].map(status => new ApiError("invalidResponse", message("error.invalidResponse"), [], undefined, [], status)),
  ]) {
    let first = true;
    const { controller, editor } = harness("甲", async request => {
      if (first) { first = false; throw failure; }
      assert.equal(request.intent.kind, "replaceLiteral");
      return result(request.source, 0, request.source.length, request.intent.text);
    });
    try {
      const range = controller.map!.literalRegions[0].range;
      controller.stageLiteral(range, "甲", "甲");
      const commit = (text: string) => {
        controller.compositionStart();
        controller.stageLiteral(range, "甲", text);
        controller.compositionEnd();
      };
      commit("甲乙");
      const pending = controller.flush();
      commit("甲乙丙");
      await assert.rejects(pending, failure);
      commit("甲乙丙丁");
      await controller.flush();
      assert.equal(editor.source, "甲乙丙丁");
      for (const text of ["甲乙丙","甲乙","甲"]) { await controller.undo(); assert.equal(editor.source, text); }
      for (const text of ["甲乙","甲乙丙","甲乙丙丁"]) { await controller.redo(); assert.equal(editor.source, text); }
    } finally { controller.dispose(); }
  }
});

test("editing a rejected literal lets the corrected proposal replace it", async () => {
  const { controller, editor, calls } = harness("甲", async request => {
    assert.equal(request.intent.kind, "replaceLiteral");
    if (request.intent.text === "甲错") throw new Error("invalid literal");
    return result(request.source, 0, request.source.length, request.intent.text);
  });
  try {
    const range = controller.map!.literalRegions[0].range;
    controller.stageLiteral(range, "甲", "甲错");
    await assert.rejects(controller.flush(), /invalid literal/);
    controller.stageLiteral(range, "甲", "甲对");
    await controller.flush();
    assert.equal(calls.length, 2);
    assert.equal(editor.source, "甲对");
    assert.equal(controller.state.error, null);
  } finally { controller.dispose(); }
});

test("a late rejection drops only its own proposal and permits the latest corrected draft", async () => {
  for (const composing of [false, true]) for (const refusal of [
    new ApiError("unsupported_edit", message("common.unavailable"), [], undefined, [], 422),
    ...[400, 413, 422].map(status => new ApiError("invalidResponse", message("error.invalidResponse"), [], undefined, [], status)),
  ]) {
    const { controller, editor, calls } = harness("甲", async request => {
      assert.equal(request.intent.kind, "replaceLiteral");
      if (request.intent.text === "甲错") throw refusal;
      return result(request.source, 0, request.source.length, request.intent.text);
    });
    try {
      const range = controller.map!.literalRegions[0].range;
      controller.stageLiteral(range, "甲", "甲错");
      const pending = controller.flush();
      controller.stageLiteral(range, "甲", "甲对");
      if (composing) {
        controller.compositionStart();
        controller.stageLiteral(range, "甲", "甲对了");
        controller.compositionEnd();
      }
      await assert.rejects(pending, refusal);
      await controller.settleForCommand();
      assert.equal(controller.state.error, null);
      assert.equal(calls.length, composing ? 3 : 2);
      if (composing) {
        assert.equal(editor.source, "甲对了");
        await controller.undo();
      }
      assert.equal(editor.source, "甲对");
      await controller.undo();
      assert.equal(editor.source, "甲");
    } finally { controller.dispose(); }
  }
});

test("rapid IME commits retain each boundary before the timer and while earlier replies are in flight", async () => {
  for (const delayed of [false, true]) {
    let release!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    const { controller, editor, calls } = harness("甲", async request => {
      assert.equal(request.intent.kind, "replaceLiteral"); await gate;
      return result(request.source, 0, request.source.length, request.intent.text);
    });
    try {
      const range = controller.map!.literalRegions[0].range;
      controller.stageLiteral(range, "甲", "甲");
      const commit = (text: string) => {
        controller.compositionStart();
        controller.stageLiteral(range, "甲", text + "拼");
        controller.stageLiteral(range, "甲", text);
        controller.compositionEnd();
      };
      commit("甲乙");
      const first = delayed ? controller.flush() : undefined;
      commit("甲乙丙"); commit("甲乙丙"); commit("甲");
      assert.equal(controller.state.pending, true);
      assert.equal(calls.length, delayed ? 1 : 0);
      release(); await Promise.all([first, controller.flush()]);
      assert.deepEqual(calls.map(call => call.source), ["甲", "甲乙", "甲乙丙"]);
      assert.equal(controller.state.error, null); assert.equal(controller.state.pending, false);
      assert.equal(editor.source, "甲"); assert.equal(undoDepth(editor.state), 3);
      for (const text of ["甲乙丙", "甲乙", "甲"]) {
        await controller.undo(); assert.equal(editor.source, text);
      }
    } finally { controller.dispose(); }
  }
});

test("ordinary input before IME remains independently undoable across debounce, cancellation and an in-flight reply", async () => {
  for (const mode of ["debounced", "in flight", "cancelled"]) {
    let release!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    const fixture = textareaFixture(), { editor, controller, calls } = harness("甲", async request => {
      assert.equal(request.intent.kind, "replaceLiteral"); await gate;
      return result(request.source, 0, request.source.length, request.intent.text);
    });
    const buffer: WritingBuffer = editor, apply = buffer.applyPatches.bind(editor);
    const events: unknown[] = [];
    buffer.applyPatches = (...args) => { events.push([args[3], args[4]]); apply(...args); };
    try {
      const input = fixture.input(); controller.bindLiteral(input, controller.map!.literalRegions[0]); input.focus();
      input.type("甲A");
      const writing = mode === "in flight" ? controller.flush() : undefined;
      input.dispatchEvent(new Event("compositionstart")); input.type("甲Azhong");
      release();
      if (writing) {
        await new Promise(resolve => setTimeout(resolve, 0));
        assert.equal(editor.source, "甲A"); assert.equal(input.value, "甲Azhong");
        assert.equal(controller.state.composing, true); assert.equal(input.readOnly, false);
      }
      input.type(mode === "cancelled" ? "甲A" : "甲A中");
      input.dispatchEvent(new Event("compositionend"));
      await Promise.all([writing, controller.flush()]);
      const composed = mode !== "cancelled";
      assert.deepEqual(calls.map(call => call.source), composed ? ["甲", "甲A"] : ["甲"]);
      assert.deepEqual(events, composed ? [["input.type", false], ["input.compose", true]] : [["input.type", false]]);
      assert.equal(undoDepth(editor.state), composed ? 2 : 1);
      assert.equal(editor.source, composed ? "甲A中" : "甲A");
      if (composed) { await controller.undo(); assert.equal(editor.source, "甲A"); }
      await controller.undo(); assert.equal(editor.source, "甲");
      await controller.redo(); assert.equal(editor.source, "甲A");
      if (composed) { await controller.redo(); assert.equal(editor.source, "甲A中"); }
    } finally { controller.dispose(); fixture.restore(); }
  }
});

test("deleting the last paragraph before IME never installs a transient map without its writer", async () => {
  for (const timing of ["debounced", "preedit", "committed", "restored"]) {
    const prefix = "= 标题\n\n", source = prefix + "甲";
    let release!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    const fixture = textareaFixture(), { controller, editor, calls } = harness(source, async request => {
      assert.equal(request.intent.kind, "replaceLiteral");
      const text = request.intent.text;
      const reply = result(request.source, prefix.length, request.source.length, text);
      if (!text) {
        await gate;
        // The native map retains the heading and body insertion, not an
        // empty writable body literal at the deleted paragraph's position.
        reply.map = map(prefix, 2, 4);
        reply.map.literalRegions[0].role = "heading";
      }
      return reply;
    });
    try {
      controller.installMap(map(source, prefix.length), source, 0);
      const input = fixture.input(); controller.bindLiteral(input, controller.map!.literalRegions[0]);
      input.focus(); input.type("");
      const pending = timing === "debounced" ? undefined : controller.flush();
      input.dispatchEvent(new Event("compositionstart"));
      input.type(timing === "restored" ? "甲" : "乙");
      if (timing === "preedit") {
        release(); await new Promise(resolve => setTimeout(resolve, 0));
        assert.equal(controller.state.composing, true); assert.equal(editor.source, source);
        assert.equal(controller.state.error, null); assert.equal(controller.recoverySource(), prefix + "乙");
      }
      input.dispatchEvent(new Event("compositionend")); release();
      await Promise.all([pending, controller.flush()]);
      assert.equal(controller.state.error, null); assert.equal(controller.state.pending, false);
      assert.equal(fixture.documentState.activeElement, input); assert.equal(input.readOnly, false);
      if (timing === "restored") {
        assert.equal(calls.length, 1); assert.equal(editor.source, source); assert.equal(undoDepth(editor.state), 0);
        continue;
      }
      assert.deepEqual(calls.map(call => call.source), pending ? [source, source] : [source]);
      assert.equal(editor.source, prefix + "乙"); assert.equal(undoDepth(editor.state), 1);
      input.type("乙续"); await controller.settleForCommand(); assert.equal(editor.source, prefix + "乙续");
      await controller.undo(); assert.equal(editor.source, prefix + "乙");
      await controller.undo(); assert.equal(editor.source, source);
    } finally { controller.dispose(); fixture.restore(); }
  }
});

test("a trailing Enter followed by typing or IME keeps the complete paragraph writable before or after dispatch", async () => {
  for (const dispatched of [false, true]) for (const ime of [false, true]) {
    let release!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    const fixture = textareaFixture(), { controller, editor, calls } = harness("甲", async request => {
      assert.equal(request.intent.kind, "replaceLiteral");
      const text = request.intent.text;
      if (text === "甲\n\n") {
        await gate;
        const reply = result("甲", 1, 1, "\n\n");
        reply.map = map(reply.source, 0, 1, "甲");
        return reply;
      }
      return result(request.source, 0, request.source.length, text);
    });
    try {
      const input = fixture.input(); controller.bindLiteral(input, controller.map!.literalRegions[0]); input.focus();
      input.type("甲\n\n");
      const split = dispatched ? controller.flush() : undefined;
      if (ime) input.dispatchEvent(new Event("compositionstart"));
      input.type("甲\n\n乙");
      if (ime) input.dispatchEvent(new Event("compositionend"));
      release(); await Promise.all([split, controller.flush()]);
      assert.deepEqual(calls.map(call => call.source), dispatched ? ["甲", "甲"] : ["甲"]);
      assert.equal(controller.state.error, null); assert.equal(controller.state.pending, false);
      assert.equal(editor.source, "甲\n\n乙"); assert.equal(undoDepth(editor.state), 1);
      assert.equal(fixture.documentState.activeElement, input); assert.equal(input.readOnly, false);
      if (!ime) {
        await controller.undo(); assert.equal(editor.source, "甲");
        await controller.redo(); assert.equal(editor.source, "甲\n\n乙");
        continue;
      }
      input.type("甲\n\n乙续"); await controller.flush();
      assert.equal(editor.source, "甲\n\n乙续");
      await controller.undo(); assert.equal(editor.source, "甲\n\n乙");
      await controller.undo(); assert.equal(editor.source, "甲");
    } finally { controller.dispose(); fixture.restore(); }
  }
});

test("a late paragraph reply cannot retire a writer during a new composition", async () => {
  let complete!: (value: WritingResult) => void;
  const fixture = textareaFixture(), { editor, controller } = harness("甲", () => new Promise(resolve => { complete = resolve; }));
  try {
    const input = fixture.input(); controller.bindLiteral(input, controller.map!.literalRegions[0]); input.focus();
    input.type("甲\n\n");
    const first = controller.flush();
    input.dispatchEvent(new Event("compositionstart"));
    const reply = result("甲", 1, 1, "\n\n");
    reply.map = map(reply.source, 0, 1, "甲");
    complete(reply);
    await assert.rejects(first, { message: uiTextValue(message("writingState.compositionPendingTextRetained")) });
    assert.equal(controller.state.composing, true);
    assert.equal(fixture.documentState.activeElement, input);
    assert.equal(editor.source, "甲");
    input.type("甲\n\n乙");
    input.dispatchEvent(new Event("compositionend"));
    const settled = controller.flush();
    complete(result("甲", 1, 1, "\n\n乙"));
    await settled;
    assert.equal(editor.source, "甲\n\n乙");
    assert.equal(controller.state.pending, false);
  } finally { controller.dispose(); fixture.restore(); }
});

test("a retiring paragraph writer uses only the final proven caret, including a move after command preparation starts", async () => {
  for (const [from, to, expected] of [[0, 1, "甲"], [1, 2, "乙"], [3, 3, null], [4, 4, ""]] as const) {
    let complete!: (value: WritingResult) => void;
    const fixture = textareaFixture(), { editor, controller } = harness("甲乙", () => new Promise(resolve => { complete = resolve; }));
    try {
      const input = fixture.input(); controller.bindLiteral(input, controller.map!.literalRegions[0]); input.focus();
      input.type("甲乙\n\n");
      const writing = controller.flush();
      input.setSelectionRange(0, 1); input.dispatchEvent(new Event("select"));
      const command = controller.prepareCommand();
      input.setSelectionRange(from, to); // A collapsed move can arrive without a select event.
      const reply = result("甲乙", 2, 2, "\n\n");
      reply.map = map(reply.source, 0, 2, "甲乙");
      complete(reply); await writing;
      assert.equal(editor.source, "甲乙\n\n"); assert.equal(controller.activeRange, null);
      if (expected === null) {
        const error = { message: uiTextValue(message("writingState.selectionSourceUnproven")) };
        await assert.rejects(command, error);
        assert.throws(() => controller.insertionPoint(), error);
        assert.throws(() => controller.selectionRange({ allowCaret: true }), error);
      } else {
        await command;
        assert.equal(controller.selectionRange({ allowCaret: true }).raw, expected);
        assert.deepEqual(editor.selection, { from, to });
      }
    } finally { controller.dispose(); fixture.restore(); }
  }
});

test("a slow write cannot substitute the native default caret for a later unmappable visual caret", async () => {
  const raw = "甲\r\n\r\n乙", text = "甲\n\n乙", next = raw + "新";
  let complete!: (value: WritingResult) => void;
  const fixture = textareaFixture(), { editor, controller } = harness(raw, () => new Promise(resolve => { complete = resolve; }));
  try {
    controller.installMap(map(raw, 0, raw.length, text), raw, 0);
    const input = fixture.input(); controller.bindLiteral(input, controller.map!.literalRegions[0]); input.focus(); input.type(text + "新");
    const writing = controller.flush();
    input.setSelectionRange(2, 2); input.blur();
    const reply = result(raw, raw.length, raw.length, "新");
    reply.map = map(next, 0, next.length, text + "新");
    complete(reply); await writing; await controller.settleForSessionChange();
    assert.equal(editor.source, next);
    assert.throws(() => controller.insertionPoint(), { message: uiTextValue(message("writingState.selectionSourceUnproven")) });
  } finally { controller.dispose(); fixture.restore(); }
});

test("a selection moved during a slow visual write transfers the latest exact escaped source range when leaving the view", async () => {
  let complete!: (value: WritingResult) => void;
  const fixture = textareaFixture(), { editor, controller } = harness("原文", () => new Promise(resolve => { complete = resolve; }));
  try {
    const input = fixture.input(); controller.bindLiteral(input, controller.map!.literalRegions[0]); input.focus(); input.type("新#😀字");
    const pending = controller.flush(), location = controller.captureLiteralLocation();
    input.setSelectionRange(1, 4); input.dispatchEvent(new Event("select"));
    complete(result("原文", 0, 2, "新#😀字")); await pending; await controller.settleForSessionChange();
    assert.equal(location(), false);
    assert.equal(editor.source, "新\\#😀字"); assert.deepEqual(editor.selection, { from: 1, to: 5 });
  } finally { controller.dispose(); fixture.restore(); }
});

test("input revision accepts its own writeback but changes on literal and source ABA", async () => {
  const { controller, editor } = harness("原文");
  try {
    controller.stageLiteral(writingRange("原文", 0, 2), "原文", "甲");
    const initial = controller.inputRevision, location = controller.captureLiteralLocation();
    await controller.settleForCommand();
    assert.equal(controller.inputRevision, initial);
    assert.equal(location(), true);
    const range = writingRange("甲", 0, 1);
    controller.stageLiteral(range, "甲", "甲乙");
    controller.stageLiteral(range, "甲", "甲");
    assert.notEqual(controller.inputRevision, initial);
    const afterLiteral = controller.inputRevision;
    editor.undo();
    editor.redo();
    assert.equal(editor.source, "甲");
    assert.notEqual(controller.inputRevision, afterLiteral);
  } finally { controller.dispose(); }
});

test("restored native focus preserves a pending jump until the caret moves or composition starts", () => {
  const fixture = textareaFixture(), { controller, recoveries } = harness("原文");
  try {
    const input = fixture.input();
    controller.bindLiteral(input, controller.map!.literalRegions[0]);
    const current = controller.captureLiteralLocation();
    input.setSelectionRange(1, 1);
    input.focus();
    assert.equal(current(), true);
    assert.deepEqual(recoveries, []);
    input.setSelectionRange(0, 0); // A collapsed pointer move may not dispatch select.
    assert.equal(current(), false);
    input.dispatchEvent(new Event("select"));
    const next = controller.captureLiteralLocation();
    assert.equal(next(), true);
    controller.compositionStart();
    assert.equal(next(), false);
    controller.compositionEnd();
    assert.equal(next(), false);
  } finally { controller.dispose(); fixture.restore(); }
});

test("synthetic composition state defers commands and emits one shared undo unit; real OS IME remains a separate check", async () => {
  const { editor, controller, calls } = harness("甲"); const range = writingRange("甲", 0, 1);
  controller.stageLiteral(range, "甲", "甲"); controller.compositionStart(); controller.stageLiteral(range, "甲", "甲你好");
  let switched = false; const switching = controller.deferUntilCompositionEnds(() => { switched = true; });
  await assert.rejects(controller.flush(), { message: uiTextValue(message("writingState.compositionPendingTextRetained")) }); assert.equal(switched, false); assert.equal(calls.length, 0);
  controller.compositionEnd(); await new Promise(resolve => setTimeout(resolve, 10)); await switching;
  assert.equal(editor.source, "甲你好"); assert.equal(switched, true); assert.equal(undoDepth(editor.state), 1); await controller.undo(); assert.equal(editor.source, "甲"); controller.dispose();
});

test("a failed composition writeback rejects every waiting command and releases the local recovery barrier", async () => {
  const failure = new Error("old writer unavailable");
  const { controller, editor, calls } = harness("甲", async () => { throw failure; });
  const range = writingRange("甲", 0, 1);
  let invoked = false;
  try {
    controller.stageLiteral(range, "甲", "甲");
    controller.compositionStart();
    controller.stageLiteral(range, "甲", "甲新");
    const actions = Promise.all([
      assert.rejects(controller.deferUntilCompositionEnds(() => { invoked = true; }), failure),
      assert.rejects(controller.settleForCommand(), failure),
    ]);
    controller.compositionEnd();
    controller.stageLiteral(range, "甲", "甲新字");
    await actions;
    assert.equal(calls.length, 1);
    assert.equal(controller.recoverySource(), "甲新字");
    controller.settleRetiredInput("session");
    controller.detachSettledInputs();
    assert.equal(editor.source, "甲新字");
    editor.undo(); assert.equal(editor.source, "甲");
    assert.equal(invoked, false);
  } finally { controller.dispose(); }
});

test("retiring a writer cancels queued mode and flush actions without discarding the composition", async () => {
  const { controller, editor, calls } = harness("甲");
  const range = writingRange("甲", 0, 1);
  let invoked = false;
  try {
    controller.stageLiteral(range, "甲", "甲");
    controller.compositionStart();
    controller.stageLiteral(range, "甲", "甲新");
    const actions = Promise.all([
      assert.rejects(controller.deferUntilCompositionEnds(() => { invoked = true; }), UiError),
      assert.rejects(controller.settleForCommand(), UiError),
    ]);
    controller.cancelDeferred();
    await actions;
    assert.throws(() => controller.settleRetiredInput("session"), UiError);
    controller.stageLiteral(range, "甲", "甲新字");
    controller.compositionEnd();
    controller.settleRetiredInput("session");
    controller.detachSettledInputs();
    assert.equal(editor.source, "甲新字");
    editor.undo(); assert.equal(editor.source, "甲");
    editor.redo(); assert.equal(editor.source, "甲新字");
    assert.equal(calls.length, 0);
    assert.equal(invoked, false);
  } finally { controller.dispose(); }
});

test("structural output is one shared undo unit and stale dialog snapshots are distinguishable", async () => {
  const { editor, controller } = harness("正文", request => Promise.resolve(result(request.source, 0, request.source.length, "标题\n正文")));
  const snapshot = controller.snapshot; await controller.execute({ kind: "setTitle", text: "标题" }); assert.equal(undoDepth(editor.state), 1); assert.equal(controller.isSnapshotCurrent(snapshot), false);
  await controller.undo(); assert.equal(editor.source, "正文"); assert.equal(controller.isSnapshotCurrent(snapshot), false); controller.dispose();
});

test("render grouping uses exact native provenance and rejects duplicate occurrences or equal text elsewhere", () => {
  const source = "甲\\#乙"; const sourceMap = map(source, 0, source.length, "甲#乙");
  const leaf = (key: string, from: number, to: number, text: string): RenderNode => ({ key, kind: "text", tag: null, text, children: [], attrs: {}, writable: true, origin: { path: "a.typ", ...writingRange(source, from, to), isMain: true, syntaxKind: "Text" } });
  const tree = (children: RenderNode[]): RenderNode => ({ key: "root", kind: "element", tag: "p", text: null, children, attrs: {}, origin: null, writable: false });
  const nodes = [leaf("a", 0, 1, "甲"), leaf("b", 1, 3, "#"), leaf("c", 3, 4, "乙")];
  assert.deepEqual(groupWritingRenderNodes(tree(nodes), sourceMap, source)[0].memberKeys, ["a", "b", "c"]);
  assert.equal(groupWritingRenderNodes(tree([...nodes, ...nodes]), sourceMap, source).length, 0);
  assert.equal(groupWritingRenderNodes(tree([leaf("wrong", 0, 4, "别的")]), sourceMap, source).length, 0);
});

test("indexed native grouping distinguishes equal text, preserves render order and rejects corrupt byte addresses", () => {
  const source = "同😀\n同😀", nativeMap = map(source), first = writingRange(source, 0, 3), second = writingRange(source, 4, 7);
  nativeMap.literalRegions = [first, second].map(range => ({ range, text: "同😀", role: "body", paragraphBreaks: [] }));
  const leaf = (key: string, range: typeof first): RenderNode => ({ key, kind: "text", tag: null, text: "同😀", children: [], attrs: {}, writable: true, origin: { path: "a.typ", ...range, isMain: true, syntaxKind: "Text" } });
  const tree: RenderNode = { key: "root", kind: "element", tag: "p", text: null, children: [leaf("second", second), leaf("first", first)], attrs: {}, origin: null, writable: false };
  assert.deepEqual(groupWritingRenderNodes(tree, nativeMap, source).map(group => group.memberKeys), [["first"], ["second"]]);
  nativeMap.literalRegions[0].range = { ...first, to: first.to - 1 };
  assert.deepEqual(groupWritingRenderNodes(tree, nativeMap, source).map(group => group.memberKeys), [["second"]]);
  nativeMap.literalRegions = [{ range: writingRange(source, 0, 7), text: "同😀同😀", role: "body", paragraphBreaks: [] }];
  assert.equal(groupWritingRenderNodes(tree, nativeMap, source).length, 0, "sorting for lookup must never certify reordered output");
  const common = { body: null, level: null, levelWritable: false, levelReason: null, label: null, language: null, table: null, runIn: false }, original = { ...common, kind: "heading", range: first }, other = { ...common, kind: "table", range: first };
  nativeMap.structures = [original, other];
  assert.equal(writingStructureIndex(nativeMap).get("0:3"), original, "the first native structure remains the owner at a shared range");
});

test("rectangular TSV validation preserves repeated and empty cell values and refuses partial ragged paste", () => {
  assert.deepEqual(rectangularTSV("相同\t相同\r\n\t末格\r\n"), [["相同", "相同"], ["", "末格"]]);
  assert.throws(() => rectangularTSV("a\tb\nc"), /列数一致/);
});

test("native literal caret mapping supports mixed authored escapes, punctuation and Unicode escape without splitting astral text", () => {
  assert.equal(encodeWritingLiteral("1. #文字"), "1\\.\\u{20}\\#文字");
  assert.equal(encodeWritingLiteral(" \t\x01"), "\\u{20}\\u{9}\\u{1}");
  assert.equal(literalSourceOffset("a\\#😀.b", "a#😀.b", 4), 5);
  assert.equal(literalSourceOffset("\\u{1F600}.", "😀.", 2), 9);
  assert.equal(literalSourceOffset("\\u{1F600}.", "😀.", 1), null);
  assert.equal(literalSourceOffset("...", "…", 1), null);
  assert.equal(literalSourceOffset("甲\r\n乙", "甲 乙", 2), 3);
  assert.equal(literalRecoveryRaw("甲\r\n\r\n乙.", "甲\n\n乙.", "甲\n\n乙.新#字"), "甲\r\n\r\n乙.新\\#字");
});

function delayedHeadingRetirement() {
  const source = "= Title", editor = new Buffer(source); let serial = 0; editor.observe(event => { if (event.kind === "source") serial++; });
  let complete!: (value: WritingResult) => void, requests = 0; const saved: string[] = [];
  const controller = new WritingController({ editor, basis: () => ({ sessionId: "heading", source: editor.source, serial }), editable: () => true, debounceMs: 60000,
    request: () => { requests++; return new Promise(resolve => { complete = resolve; }); },
    onPendingSource: proposal => saved.push(proposal), onApplied: intermediate => { saved.length = 0; saved.push(intermediate.source); },
  });
  const initial = map(source, 2, source.length, "Title"); initial.literalRegions[0].role = "heading"; controller.installMap(initial, source, serial);
  const range = initial.literalRegions[0].range; controller.stageLiteral(range, "Title", "Title\n"); const pending = controller.flush(); controller.stageLiteral(range, "Title", "Title\nmore");
  const accepted = "= Title\n", next = map(accepted, 2, 7, "Title"); next.literalRegions[0].role = "heading";
  complete({ source: accepted, sourceHash: next.sourceHash, map: next, patches: [{ from: 2, to: 7, utf16From: 2, utf16To: 7, expected: "Title", insert: "Title\n" }], selection: { from: 8, to: 8 } });
  return { editor, controller, pending, saved, range, requests: () => requests };
}

test("a retired session can detach net-zero composition input without replacing accepted history", async () => {
  for (const rejected of [false, true]) {
    let retired = false;
    const { controller, editor, calls } = harness("原", async () => {
      if (retired) throw new Error("session retired");
      return result("原", 0, 1, "原稿");
    });
    try {
      controller.stageLiteral(writingRange("原", 0, 1), "原", "原稿");
      await controller.flush();
      retired = true;
      const range = writingRange("原稿", 0, 2);
      controller.compositionStart();
      controller.stageLiteral(range, "原稿", "原稿临");
      controller.compositionEnd();
      controller.stageLiteral(range, "原稿", "原稿");
      if (rejected) await assert.rejects(controller.flush(), /session retired/);
      assert.equal(controller.state.pending, true);
      assert.throws(() => controller.settleRetiredInput("other"), UiError);
      assert.equal(controller.state.pending, true);
      controller.settleRetiredInput("session");
      controller.detachSettledInputs();
      assert.equal(controller.state.pending, false);
      assert.equal(controller.state.error, null);
      assert.equal(calls.length, rejected ? 2 : 1);
      assert.equal(editor.source, "原稿");
      editor.undo(); assert.equal(editor.source, "原");
      editor.redo(); assert.equal(editor.source, "原稿");
    } finally { controller.dispose(); }
  }
});

test("a retired session admits only its exact settled literal and preserves Undo without a remote edit", () => {
  const { controller, editor, calls } = harness("原稿");
  const range = writingRange("原稿", 0, 2);
  controller.stageLiteral(range, "原稿", "原稿");
  controller.compositionStart();
  controller.stageLiteral(range, "原稿", "原稿#新字😀");
  assert.throws(() => controller.settleRetiredInput("session"));
  controller.compositionEnd();
  const proposed = controller.recoverySource();
  assert.ok(proposed?.includes("新字😀"));
  assert.throws(() => controller.settleRetiredInput("other"));
  const release = controller.registerCloseGuard(() => true);
  assert.throws(() => controller.settleRetiredInput("session"));
  assert.equal(editor.source, "原稿");
  assert.equal(controller.recoverySource(), proposed);
  release();
  controller.settleRetiredInput("session");
  controller.detachSettledInputs();
  assert.equal(controller.pendingText, null);
  assert.equal(editor.source, proposed);
  editor.undo(); assert.equal(editor.source, "原稿");
  editor.redo(); assert.equal(editor.source, proposed);
  assert.equal(calls.length, 0);
  controller.dispose();
});

test("ordinary and retired recovery acknowledge only the exact personal fragment after successful installation", async () => {
  for (const mode of ["heading", "paragraph", "retired"]) {
    const retired = mode === "retired";
    let complete!: (value: WritingResult) => void;
    const personal: { id: string; text: string; revision: number }[] = [];
    const fixture = textareaFixture(), source = mode === "heading" ? "= 他人原稿" : "他人原稿";
    let requested = false;
    const { controller, editor } = harness(source, async request => {
      if (!requested) {
        requested = true;
        return new Promise<WritingResult>(resolve => { complete = resolve; });
      }
      assert.equal(mode, "paragraph");
      assert.equal(request.intent.kind, "replaceLiteral");
      assert.equal(request.intent.text, source + "\n\n本人补字");
      return result(source, 0, source.length, request.intent.text);
    },
      (id, text, revision) => personal.push({ id, text, revision }));
    try {
      const input = fixture.input();
      if (mode === "heading") {
        const initial = map(source, 2);
        initial.literalRegions[0].role = "heading";
        controller.installMap(initial, source, 0);
      }
      controller.bindLiteral(input, controller.map!.literalRegions[0]); input.focus();
      const type = (data: string) => {
        input.setSelectionRange(input.value.length, input.value.length);
        input.dispatchEvent(Object.assign(new Event("beforeinput"), { inputType: "insertText", data }));
        input.value += data;
        input.setSelectionRange(input.value.length, input.value.length);
        input.dispatchEvent(Object.assign(new Event("input"), { inputType: "insertText", data }));
      };
      if (!retired) {
        type("\n\n");
        const pending = controller.flush();
        type("本人补字");
        const reply = result(source, source.length, source.length, "\n\n");
        reply.map = map(reply.source, mode === "heading" ? 2 : 0, source.length);
        if (mode === "heading") reply.map.literalRegions[0].role = "heading";
        complete(reply);
        if (mode === "paragraph") {
          const expected = personal.at(-1)!;
          assert.equal(expected.text, "\n\n本人补字");
          const buffer: WritingBuffer = editor, apply = buffer.applyPatches.bind(editor);
          buffer.applyPatches = (...args) => { assert.deepEqual(args[5], expected); apply(...args); };
          await pending;
          assert.equal(editor.source, source + expected.text);
          assert.deepEqual(personal.at(-1), { ...expected, text: "" });
          continue;
        }
        await assert.rejects(pending, { message: uiTextValue(message("writingState.intermediateInputWrittenLaterRetained")) });
      } else type("本人补字");
      const expected = personal.at(-1)!;
      assert.equal(expected.text, retired ? "本人补字" : "\n\n本人补字");
      const buffer: WritingBuffer = editor, apply = buffer.applyPatches.bind(editor);
      let fail = true;
      buffer.applyPatches = (...args) => {
        assert.equal(args[3], "input.recovery"); assert.deepEqual(args[5], expected);
        if (fail) throw new Error("write failed");
        apply(...args);
      };
      const settle = async () => retired ? controller.settleRetiredInput("session") : controller.settleForSessionChange();
      await assert.rejects(settle(), /write failed/);
      assert.equal(personal.at(-1), expected); assert.equal(controller.recoverySource(), source + expected.text);
      fail = false; await settle();
      assert.equal(editor.source, source + expected.text);
      assert.deepEqual(personal.at(-1), { ...expected, text: "" });
    } finally { controller.dispose(); fixture.restore(); }
  }
});

test("retired paragraph input preserves native CRLF gaps and the endnotes boundary", () => {
  for (const newline of ["\n", "\r\n"]) {
    for (const tail of ["", "#endnotes()" + newline]) {
      for (const breaks of [0, 1, 2]) {
        const head = '= 标题' + newline + '正文' + newline.repeat(breaks);
        const source = head + tail, at = head.length;
        const { controller, editor, calls } = harness(source);
        try {
          const slot = writingRange(source, at, at);
          controller.installMap({ ...map(source), bodyInsertion: slot }, source, 0);
          controller.stageLiteral(slot, "", "新增", undefined, undefined, true);
          const expected = head + newline.repeat(2 - breaks) + "新增" + (tail ? newline.repeat(2) + tail : "");
          assert.equal(controller.recoverySource(), expected);
          controller.settleRetiredInput("session");
          assert.equal(editor.source, expected);
          editor.undo(); assert.equal(editor.source, source);
          editor.redo(); assert.equal(editor.source, expected);
          assert.equal(calls.length, 0);
        } finally { controller.dispose(); }
      }
    }
  }
});

test("retired literal recovery preserves Typst shorthand glyphs at either edge of the changed text", () => {
  for (const [raw, before, edited, expected] of [
    ["a--b-c", "a–b-c", "a–-c", "a–-c"],
    ["a--b--c", "a–b–c", "a––c", "a–--c"],
    ["a--b---c", "a–b—c", "a–—c", "a–---c"],
    ["a--b-?c", "a–b\u00adc", "a–\u00adc", "a–-?c"],
    ["a---b-c", "a—b-c", "a—-c", "a----c"],
    ["a-b--c", "a-b–c", "a-–c", "a\\---c"],
    ["a~b-c", "a\u00a0b-c", "a\u00a0-c", "a~-c"],
    ["a...b...c", "a…b…c", "a……c", "a......c"],
    ["a -1c", "a −1c", "a −c", "a −c"],
    ["a -123", "a −123", "a−123", "a−123"],
    ["a-- -123", "a– −123", "a–−123", "a--−123"],
    ["a\\aB-1", "aaB-1", "aa-1", "a\\a\\-1"],
    ["1B...x", "1B…x", "1…x", "1…x"],
    ["B12...x", "B12…x", "12…x", "12…x"],
    ["1....x", "1.…x", "X1.…x", "X1\\....x"],
  ]) {
    assert.equal(literalRecoveryRaw(raw, before, edited), expected);
    assert.equal(literalRecoveryRaw(raw, before, edited, true), expected);
  }
});

test("recovery and Undo preserve literal punctuation beside code in body and table runs", () => {
  for (const cell of [false, true]) {
    const head = (cell ? "#table(columns: 2, [" : "") + "#strong[甲]";
    for (const [raw, text, output, rest = "", before = raw] of [
      ["x;乙", ";乙", "\\;乙"], ["x(1)乙", "(1)乙", "\\(1)乙"], ["x.乙", ".乙", "\\.乙"],
      ["x[1]乙", "[1]乙", "\\[1\\]乙"], ["x[[1]]乙", "[[1]]乙", "\\[[1]\\]乙"],
      ["x[1]乙", "[2]乙", "\\[2\\]乙"], ["x[", "[", "/**/[", "*字*]乙"], ["x[y", "[z", "/**/[z", "*字*]乙"],
      ["乙", ";乙", "\\;乙"], ["乙", "(1)乙", "\\(1)乙"], ["乙", ".乙", "\\.乙"],
      ["乙", "[1]乙", "\\[1\\]乙"], ["乙", "[乙", "\\[乙"],
      ["x...乙", "…乙", "...乙", "", "x…乙"], ["x\\;乙", ";乙", "\\;乙", "", "x;乙"],
      ["x;乙\\#丙", ";乙#丙", "\\;乙\\#丙", "", "x;乙#丙"],
    ]) {
      const tail = rest + (cell ? "], [保留])" : "");
      const source = head + raw + tail, expected = head + output + tail;
      const { controller, editor, calls } = harness(source);
      try {
        const native = map(source, head.length, head.length + raw.length, before);
        if (cell) native.literalRegions[0].role = "tableCell";
        controller.installMap(native, source, 0);
        controller.stageLiteral(native.literalRegions[0].range, before, text);
        assert.equal(controller.recoverySource(), expected);
        controller.settleRetiredInput("session");
        assert.equal(editor.source, expected);
        assert.equal(calls.length, 0);
        editor.undo(); assert.equal(editor.source, source);
        editor.redo(); assert.equal(editor.source, expected);
      } finally { controller.dispose(); }
    }
  }
  assert.equal(literalRecoveryRaw(",;乙", ",;乙", ";乙", false, "#let p_ = [甲]\n#p_"), "\\;乙");
  for (const head of ["*甲*", "#strong[甲]/**/", "#strong[甲] _乙_"])
    assert.equal(literalRecoveryRaw("x;乙", "x;乙", ";乙", false, head), ";乙");
});

test("checkpoint and retired recovery keep names, numbers and adjacent formatted text separate", () => {
  for (const head of ["#let p = [甲]\n#let pfoo = [丙]\n#p", "#let p_ = [甲]\n#p_", "#let p- = [甲]\n#p-",
    "#let p = (x: [甲])\n#p.x", "#let 文字 = [甲]\n#文字", "#let p = [甲]\n#table(columns: 1, [#p"]) {
    const cell = head.includes("#table"), tail = cell ? "])" : "#strong[乙]";
    for (const [raw, edited, output, before = raw] of [
      [",foo", "foo", "/**/foo"], [",中文", "中文", "/**/中文"], [",3", "3", "/**/3"],
      [",--b", "–b", "/**/--b", ",–b"], [",---b", "—b", "/**/---b", ",—b"],
      [",-?b", "\u00adb", "/**/-?b", ",\u00adb"], [",a*b", "a*b", "/**/a*b"],
      [",旧", "foo", "/**/foo"], [",\\a", "a", "\\a", ",a"], [",...b", "…b", "...b", ",…b"],
      [",1. 物品", "1. 物品", "/**/1. 物品"],
    ]) {
      const source = head + raw + tail, expected = head + output + tail;
      const { controller, editor, recoveries } = harness(source);
      try {
        const native = map(source, head.length, head.length + raw.length, before);
        if (cell) native.literalRegions[0].role = "tableCell";
        controller.installMap(native, source, 0);
        controller.stageLiteral(native.literalRegions[0].range, before, edited);
        assert.equal(recoveries.at(-1), expected);
        assert.equal(controller.recoverySource(), expected);
        controller.settleRetiredInput("session");
        assert.equal(editor.source, expected);
        editor.undo(); assert.equal(editor.source, source);
        editor.redo(); assert.equal(editor.source, expected);
      } finally { controller.dispose(); }
    }
  }
  for (const [head, text, expected] of [
    ["#1", "2", "/**/2"], ["#1.", "中文", "/**/中文"], ["#1.2", "%", "/**/%"],
    ["#1e-3", "2", "/**/2"], ["#1pt", "foo", "/**/foo"], ["#1%", "foo", "/**/foo"],
    ["#1", "中文", "中文"], ["#(1)", "foo", "foo"], ["#strong[甲]", "foo", "foo"],
  ]) assert.equal(literalRecoveryRaw("," + text, "," + text, text, false, head), expected);
  for (const tail of ["*word*", "_word_"]) assert.equal(literalRecoveryRaw(",", ",", "", false, "#p", tail), "/**/");
  assert.equal(literalRecoveryRaw("1. 物品", "1. 物品", "1. 物品甲", false, "#p/**/"), "1. 物品甲");
});

test("an automatic URL keeps the heading or list nonempty when trailing punctuation is deleted", async () => {
  for (const [marker, role] of [["= ", "heading"], ["- ", "bulletListItem"], ["+ ", "numberedListItem"]]) {
    const head = marker + "https://example.org", source = head + "，";
    const { controller, editor, recoveries } = harness(source, async () => { throw new Error("offline"); });
    try {
      const native = map(source, head.length, source.length, "，");
      Object.assign(native.literalRegions[0], { preceding: "autoLink", role });
      controller.installMap(decodeWritingMap(native), source, 0);
      controller.stageLiteral(native.literalRegions[0].range, "，", "");
      assert.equal(recoveries.at(-1), head);
      await assert.rejects(controller.flush(), /offline/);
      controller.settleRetiredInput("session");
      assert.equal(editor.source, head);
      editor.undo(); assert.equal(editor.source, source);
    } finally { controller.dispose(); }
  }
});

test("disconnected recovery and Undo keep the preceding URL or reference and adjacent markup intact", async () => {
  const url = "https://example.org", ref = '#set heading(numbering: "1.")\n= 甲 <a>\n\n= 乙 <ab>\n\n@a';
  for (const [head, raw, text, output, tail = "", before = raw] of [
    [url, "，foo", "foo", "\\u{66}oo", "#strong[乙]"], [url, "，中文", "中文", "中文"],
    [url, "，a*b", "a*b", "\\u{61}\\*b"], [url, "，--b", "–b", "\\u{2013}b", "", "，–b"],
    [url, "，[1]", "[1]", "\\u{5b}1\\]"], [url, "，[", "[", "``[", "*字*]乙"],
    [url, "，", "", "``", "*word*"], [url, "，", "", "``", "#strong[甲]"],
    [url, "，", "", "", " #strong[甲]"], [url, "，", "", ""],
    [ref, "，b", "b", "/**/b"], [ref, "，中文", "中文", "/**/中文"],
    [ref, "，.foo", ".foo", "/**/.foo"], [ref, "，", "", "/**/", "_word_"],
    [ref, "，", "", "", "#strong[乙]"],
  ]) {
    const source = head + raw + tail, expected = head + output + tail;
    const { controller, editor, recoveries } = harness(source, async () => { throw new Error("offline"); });
    try {
      const native = map(source, head.length, head.length + raw.length, before);
      native.literalRegions[0].preceding = head === url ? "autoLink" : "reference";
      controller.installMap(decodeWritingMap(native), source, 0);
      controller.stageLiteral(native.literalRegions[0].range, before, text);
      assert.equal(recoveries.at(-1), expected);
      await assert.rejects(controller.flush(), /offline/);
      assert.equal(controller.recoverySource(), expected);
      controller.settleRetiredInput("session");
      assert.equal(editor.source, expected);
      editor.undo(); assert.equal(editor.source, source);
      editor.redo(); assert.equal(editor.source, expected);
    } finally { controller.dispose(); }
  }
  const invalid = map("x");
  assert.throws(() => decodeWritingMap({ ...invalid, literalRegions: [{ ...invalid.literalRegions[0], preceding: "link" }] }));
});

test("continued edits after a URL or reference use the exact updated range and separate history", async () => {
  for (const [head, text, marker, raw] of [
    ["https://example.org", "foo", "", "\\u{66}oo"], ["@a", "b", "/**/", "b"],
    ["https://example.org", "[", "``", "["],
  ]) {
    const tail = text === "[" ? "*字*]乙" : "#strong[乙]";
    const source = head + "，" + text + tail, first = head + marker + raw + tail;
    const start = head.length + marker.length, end = start + raw.length;
    const { controller, editor } = harness(source, async request => {
      const initial = request.source === source;
      const current = initial ? first : head + marker + raw + "后" + tail;
      const stop = initial ? end : end + 1;
      const updated = map(current, start, stop, initial ? text : text + "后");
      if (!marker) updated.literalRegions[0].preceding = "autoLink";
      const receipt = initial ? result(source, head.length, head.length + 1 + text.length, text) : result(first, end, end, "后");
      if (initial) receipt.patches[0].insert = marker + raw;
      else {
        assert.equal(request.intent.kind, "replaceLiteral");
        assert.deepEqual(request.intent.range, writingRange(first, start, end));
      }
      return { ...receipt, source: current, sourceHash: updated.sourceHash, map: updated, selection: { from: stop, to: stop } };
    });
    try {
      const native = map(source, head.length, head.length + 1 + text.length);
      native.literalRegions[0].preceding = head === "@a" ? "reference" : "autoLink";
      controller.installMap(native, source, 0);
      controller.stageLiteral(native.literalRegions[0].range, "，" + text, text);
      await controller.flush();
      assert.equal(controller.activeRange?.raw, raw);
      controller.compositionStart();
      controller.stageLiteral(controller.activeRange!, text, text + "后");
      controller.compositionEnd();
      await controller.flush();
      assert.equal(editor.source, head + marker + raw + "后" + tail);
      await controller.undo(); assert.equal(editor.source, first);
      await controller.undo(); assert.equal(editor.source, source);
    } finally { controller.dispose(); }
  }
});

test("a delayed separator insertion keeps the latest caret, next commit and separate Undo steps", async () => {
  const head = "#let p = [甲]\n#let pfoo = [丙]\n#p", tail = "#strong[乙]";
  const source = head + ",foo" + tail, first = head + "/**/foo" + tail, start = head.length + 4;
  let done!: (reply: WritingResult) => void;
  const { controller, editor, calls } = harness(source, async request => {
    if (request.source === source) return new Promise(resolve => { done = resolve; });
    assert.equal(request.source, first);
    assert.equal(request.intent.kind, "replaceLiteral");
    assert.deepEqual(request.intent.range, writingRange(first, start, start + 3));
    return result(first, start, start + 3, request.intent.text);
  });
  try {
    const native = map(source, head.length, head.length + 4), range = native.literalRegions[0].range;
    controller.installMap(native, source, 0);
    controller.stageLiteral(range, ",foo", "foo", { from: 0, to: 0 });
    const pending = controller.flush();
    controller.compositionStart();
    controller.stageLiteral(range, ",foo", "foo后");
    controller.compositionEnd();
    const receipt = result(source, head.length, head.length + 1, "");
    receipt.patches[0].insert = "/**/";
    const updated = map(first, start, start + 3);
    done({ ...receipt, source: first, sourceHash: updated.sourceHash, map: updated, selection: { from: start, to: start } });
    await pending;
    assert.equal(calls.length, 2);
    assert.equal(editor.source, head + "/**/foo后" + tail);
    assert.deepEqual(editor.selection, { from: start + 4, to: start + 4 });
    assert.equal(controller.activeRange?.raw, "foo后");
    await controller.undo(); assert.equal(editor.source, first);
    await controller.undo(); assert.equal(editor.source, source);
  } finally { controller.dispose(); }
});

test("an opening bracket that spans emphasis keeps its exact writable run after the delimiter", async () => {
  const head = "#strong[甲]", tail = "*字*]乙", source = head + "x[" + tail;
  const next = head + "/**/[" + tail, start = head.length + 4;
  const { controller, editor } = harness(source, async () => {
    const receipt = result(source, head.length, head.length + 2, "[");
    const native = map(next, start, start + 1);
    receipt.patches[0].insert = "/**/[";
    return { ...receipt, source: next, sourceHash: native.sourceHash, map: native, selection: { from: start + 1, to: start + 1 } };
  });
  try {
    const native = map(source, head.length, head.length + 2);
    controller.installMap(native, source, 0);
    controller.stageLiteral(native.literalRegions[0].range, "x[", "[", { from: 0, to: 1 });
    await controller.flush();
    assert.equal(editor.source, next);
    assert.deepEqual(editor.selection, { from: start, to: start + 1 });
    assert.equal(controller.selectionRange().raw, "[");
    editor.undo(); assert.equal(editor.source, source);
  } finally { controller.dispose(); }
});

test("retired literal recovery protects new markup boundaries and Undo restores all original bytes", () => {
  const cases = [
    ["甲/文/乙", "甲//乙", "甲\\//乙"],
    ["甲-文-乙", "甲--乙", "甲\\--乙"],
    ["甲.文..乙", "甲...乙", "甲\\...乙"],
    ["a_b_c", "_b_c", "\\_b_c"],
    ["a*b*c", "*b*c", "\\*b*c"],
    ["a_b_c", "a_\n\nb_c", "a\\_\n\nb_c"],
    ["X-123", "-123", "\\-123"],
    ["甲 @ 字", "甲 @字", "甲 \\@字"],
    ["1x. 费用", "1. 费用", "1\\. 费用"],
    ["=x 价格", "= 价格", "\\= 价格"],
    ["甲 乙", "甲 ", "甲\\u{20}"],
    ["前\\#文\r\n\r\na--b--c", "前#文\n\na––c", "前\\#文\r\n\r\na–--c", "前#文\n\na–b–c"],
    ["原\\#文--字\r\n\r\n甲 = 价格", "原#文–字\n\n甲 \n\n= 价格",
      "原\\#文--字\r\n\r\n甲\\u{20}\n\n\\= 价格", "原#文–字\n\n甲 = 价格"],
  ];
  for (const [tail, escaped] of [["= 价格", "\\= 价格"], ["== 价格", "\\== 价格"], ["- 项目", "\\- 项目"],
    ["+ 项目", "\\+ 项目"], ["13. 物品", "13\\. 物品"], ["/ 术语: 文字", "\\/ 术语: 文字"]]) {
    cases.push(["原文 " + tail, "原文 \n\n" + tail, "原文\\u{20}\n\n" + escaped]);
    cases.push(["原文 " + tail, tail, escaped]);
  }
  for (const [raw, edited, expected, before = raw] of cases) {
    const head = "= 章节\r\n\r\n", tail = "\r\n\r\n= 末尾";
    const source = head + raw + tail, { controller, editor, calls } = harness(source);
    try {
      const native = map(source, head.length, head.length + raw.length, before);
      controller.installMap(native, source, 0);
      controller.stageLiteral(native.literalRegions[0].range, before, edited);
      assert.equal(controller.recoverySource(), head + expected + tail);
      controller.settleRetiredInput("session");
      assert.equal(editor.source, head + expected + tail);
      assert.equal(calls.length, 0);
      editor.undo(); assert.equal(editor.source, source);
      editor.redo(); assert.equal(editor.source, head + expected + tail);
    } finally { controller.dispose(); }
  }
});

test("a leading Enter restores the surviving body and keeps later ordinary or composing input", async () => {
  for (const timing of ["settled", "typing", "composition"]) {
    const fixture = textareaFixture();
    let release!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    const { controller, editor, calls } = harness("甲", async request => {
      assert.equal(request.intent.kind, "replaceLiteral");
      const text = request.intent.text;
      if (text === "\n\n甲") await gate;
      const reply = result(request.source, request.intent.range.utf16From, request.intent.range.utf16To, text);
      reply.map = map(reply.source, 2);
      return reply;
    });
    try {
      const input = fixture.input();
      controller.bindLiteral(input, controller.map!.literalRegions[0]); input.focus();
      input.type("\n\n甲"); input.setSelectionRange(2, 2);
      const pending = controller.flush();
      if (timing === "settled") {
        release(); await pending;
        assert.deepEqual(editor.selection, { from: 2, to: 2 });
        const next = fixture.input();
        controller.bindLiteral(next, controller.map!.literalRegions[0]); fixture.frames();
        assert.equal(fixture.documentState.activeElement, next);
        assert.equal(next.selectionStart, 0); assert.equal(next.selectionEnd, 0);
        next.type("丙甲"); next.setSelectionRange(1, 1);
      } else {
        if (timing === "composition") input.dispatchEvent(new Event("compositionstart"));
        input.type("\n\n丙甲"); input.setSelectionRange(3, 3);
        release();
        if (timing === "composition") {
          await new Promise(resolve => setTimeout(resolve, 0));
          assert.equal(fixture.documentState.activeElement, input);
          input.dispatchEvent(new Event("compositionend"));
        }
        await pending;
      }
      await controller.flush();
      assert.equal(editor.source, "\n\n丙甲");
      assert.equal(controller.state.pending, false); assert.equal(controller.state.error, null);
      assert.deepEqual(editor.selection, { from: 3, to: 3 });
      assert.equal(calls.at(-1)!.source, timing === "settled" ? "\n\n甲" : "甲");
    } finally { controller.dispose(); fixture.restore(); }
  }
});

test("multiple blank lines preserve raw mixed line endings at each visual editing boundary", () => {
  for (const gap of ["\n\n\n\n", "\r\n\r\n\n\n", "\n\r\n\n\r\n"]) {
    const raw = "甲" + gap + "乙", text = "甲\n\n\n\n乙", lines = gap.match(/\r?\n/g)!;
    for (let n = 0; n <= 4; n++) {
      const offset = 1 + lines.slice(0, n).join("").length;
      assert.equal(literalSourceOffset(raw, text, 1 + n), offset);
      assert.equal(literalTextOffset(raw, text, offset), 1 + n);
      assert.equal(literalRecoveryRaw(raw, text, text.slice(0, 1 + n) + "丙" + text.slice(1 + n)),
        raw.slice(0, offset) + "丙" + raw.slice(offset));
    }
    if (gap.includes("\r")) assert.equal(literalTextOffset(raw, text, raw.indexOf("\r") + 1), null);
  }
});

test("only the confirmed Enter inside a root paragraph separator can continue before a final newline or heading", async () => {
  for (const tail of ["\n", "\r\n", "\n= 第二节\n\n乙", "\r\n  = 第二节\r\n\r\n乙",
    "\n\n= 第二节\n\n乙", "\r\n\r\n= 第二节\r\n\r\n乙", " #strong[乙]", "\t  #strong[乙]"]) {
    const source = "甲😀" + tail, at = "甲😀".length, split = result(source, at, at, "\n\n");
    split.map = map(split.source, 0, at);
    const range = split.map.literalRegions[0].range;
    split.map.literalRegions[0].continuation = writingRange(split.source, at + 2, at + 2);
    split.map.bodyBlocks = [{ kind: "paragraph", body: range, range }];
    const { controller, editor, calls } = harness(source, async () => split);
    try {
      controller.installMap(map(source, 0, at), source, 0);
      controller.stageLiteral(range, range.raw, range.raw + "\n\n");
      await controller.flush();
      const slot = writingRange(split.source, at + 2, at + 2);
      assert.deepEqual(editor.selection, { from: at + 2, to: at + 2 });
      const stage = () => controller.stageLiteral(slot, "", "丙", undefined, undefined, true);
      assert.throws(() => controller.stageLiteral(writingRange(split.source, at + 1, at + 1), "", "丙", undefined, undefined, true));
      const unproven = structuredClone(split.map);
      delete unproven.literalRegions[0].continuation;
      controller.installMap(unproven, split.source, 1);
      assert.throws(stage);
      unproven.literalRegions[0].continuation = { ...slot, writable: false };
      controller.installMap(unproven, split.source, 1);
      assert.throws(stage);
      controller.installMap(split.map, split.source, 1);
      stage();
      assert.equal(controller.recoverySource(), "甲😀\n\n丙" + tail);
      controller.settleRetiredInput("session");
      assert.equal(editor.source, "甲😀\n\n丙" + tail);
      editor.undo(); assert.equal(editor.source, split.source);
      editor.undo(); assert.equal(editor.source, source);
      assert.equal(calls.length, 1);
    } finally { controller.dispose(); }
  }
});

test("a joined multiline paste keeps its visual selection through soft breaks and exterior line endings", async () => {
  for (const [leading, trailing] of [["", ""], ["\n", ""], ["\n\n", "\n"], ["", "\n\n"]]) {
    const prefix = "前文\r\n", gap = "\r\n", text = leading + "甲\n乙#😀" + trailing;
    const fixture = textareaFixture(), append = fixture.input(), body = fixture.input();
    const reply = result(prefix, prefix.length, prefix.length, gap + text);
    const end = reply.source.length - trailing.length, display = "前文\n\n" + leading + "甲 乙#😀";
    reply.map = map(reply.source, 0, end, display);
    reply.map.literalRegions[0].paragraphBreaks = [writingRange(reply.source, 2, prefix.length + gap.length + leading.length)];
    const { controller, editor } = harness(prefix, async () => reply);
    try {
      controller.installMap(map(prefix, 0, 2), prefix, 0);
      controller.bindLiteral(append, { range: controller.map!.bodyInsertion!, role: "bodyInsertion", text: "", paragraphBreaks: [] }, true);
      append.focus(); append.type(text);
      append.setSelectionRange(leading.length + 1, text.length - trailing.length);
      await controller.flush();
      assert.equal(editor.source, reply.source);
      assert.deepEqual(editor.selection, { from: prefix.length + gap.length + leading.length + 1, to: end });
      assert.equal(controller.selectionRange().raw, "\n乙\\#😀");
      append.blur(); await Promise.resolve();
      controller.bindLiteral(body, controller.map!.literalRegions[0]); fixture.frames();
      assert.equal(fixture.documentState.activeElement, body);
      assert.equal(body.value.slice(body.selectionStart, body.selectionEnd), " 乙#😀");
      await controller.undo(); assert.equal(editor.source, prefix);
    } finally { controller.dispose(); fixture.restore(); }
  }
});

test("the Enter slot before inline markup continues without adding a second separator", async () => {
  for (const tail of ["#strong[乙]", '#link("B.typ")[乙]', "$a$", "*word*", "_word_", " #strong[乙]", "\r\n\t= 标题",
    "https://example.org", "  https://example.org/p#frag", ' "text"', "/**/*word*", "/*注释*/#strong[乙]", "// 注释\n#strong[乙]"]) {
    const source = "甲" + tail, separator = /^[*_]/.test(tail) ? "/**/" : "";
    const split = result(source, 1, 1, "\n\n");
    split.map = map(split.source, 0, 1);
    split.map.literalRegions[0].continuation = writingRange(split.source, 3, 3);
    const write = result(split.source, 3, 3, "A");
    write.source = "甲\n\nA" + separator + tail;
    write.patches[0].insert = "A" + separator;
    write.map = map(write.source, 0, 4); write.sourceHash = write.map.sourceHash;
    write.map.literalRegions[0].paragraphBreaks = [writingRange(write.source, 1, 3)];
    const { controller, editor, calls } = harness(source, async request => request.source === source ? split : write);
    try {
      const range = writingRange(source, 0, 1);
      controller.installMap(map(source, 0, 1), source, 0);
      controller.stageLiteral(range, "甲", "甲\n\n"); await controller.flush();
      const slot = writingRange(split.source, 3, 3);
      assert.equal(editor.source, split.source);
      controller.stageLiteral(slot, "", "A", undefined, undefined, true);
      assert.equal(controller.recoverySource(), write.source);
      await controller.flush();
      assert.deepEqual(calls[1].intent, { kind: "insertBlock", at: 5, block: { kind: "paragraphContinuation", text: "A" } });
      assert.equal(editor.source, write.source);
      assert.deepEqual(editor.selection, { from: 4, to: 4 });
      await controller.undo(); assert.equal(editor.source, split.source);
      await controller.undo(); assert.equal(editor.source, source);
    } finally { controller.dispose(); }
  }
});

test("a pasted or delayed word beside emphasis preserves both the live selection and the recovery source", async () => {
  for (const emphasis of ["*word*", "_word_"]) {
    assert.equal(literalRecoveryRaw("。后", "。后", "B后", false, emphasis), "\\u{42}后");
    assert.equal(literalRecoveryRaw("。", "。", "A", false, emphasis, emphasis), "\\u{41}");
    for (const timing of ["paste", "delayed", "recovery"]) {
      const source = "前。" + emphasis, text = "前。\n\nA", expected = text + "/**/" + emphasis;
      const split = result(source, 2, 2, "\n\n");
      split.map = map(split.source, 0, 2);
      split.map.literalRegions[0].continuation = writingRange(split.source, 4, 4);
      const write = result(source, 2, 2, "\n\nA");
      write.source = expected; write.patches[0].insert += "/**/";
      write.map = map(expected, 0, text.length); write.sourceHash = write.map.sourceHash;
      write.map.literalRegions[0].paragraphBreaks = [writingRange(expected, 2, 4)];
      write.selection = { from: text.length + 4, to: text.length + 4 };
      const { controller, editor, calls } = harness(source, async request => {
        assert.equal(request.intent.kind, "replaceLiteral");
        return request.intent.text === text ? write : split;
      });
      try {
        controller.installMap(map(source, 0, 2), source, 0);
        const stage = (value: string) => controller.stageLiteral(writingRange(source, 0, 2), "前。", value);
        if (timing === "delayed") stage("前。\n\n");
        const pending = controller.flush();
        stage(text);
        assert.equal(controller.recoverySource(), expected);
        await pending;
        if (timing === "recovery") controller.settleRetiredInput("session");
        else {
          await controller.flush();
          assert.deepEqual(editor.selection, { from: text.length, to: text.length });
          assert.equal(controller.activeRange?.raw, text);
        }
        assert.equal(editor.source, expected);
        if (timing === "delayed") assert.deepEqual(calls.map(call => call.source), [source, source]);
        editor.undo(); assert.equal(editor.source, source);
        editor.redo(); assert.equal(editor.source, expected);
      } finally { controller.dispose(); }
    }
  }
});

test("a joined paragraph restores an exact selection beyond escaped text, emoji and CRLF, before endnotes", async () => {
  const raw = "甲\\#😀", text = "甲#😀", gap = "\r\n\r\n", tail = "#endnotes()\r\n";
  const at = raw.length + gap.length, source = raw + gap + tail;
  const fixture = textareaFixture(), append = fixture.input(), body = fixture.input();
  let complete!: (reply: WritingResult) => void;
  const { editor, controller } = harness(source, () => new Promise(resolve => { complete = resolve; }));
  try {
    const slot = writingRange(source, at, at);
    controller.installMap({ ...map(source, 0, raw.length, text), bodyInsertion: slot }, source, 0);
    controller.bindLiteral(append, { range: slot, role: "bodyInsertion", text: "", paragraphBreaks: [] }, true);
    append.focus(); append.type("乙#😀");
    const pending = controller.flush();
    append.setSelectionRange(1, 4);
    const reply = result(source, at, at, "乙#😀" + gap);
    const end = reply.source.length - gap.length - tail.length;
    reply.map = map(reply.source, 0, end, text + "\n\n乙#😀");
    reply.map.bodyInsertion = writingRange(reply.source, end + gap.length, end + gap.length);
    reply.map.literalRegions[0].paragraphBreaks = [writingRange(reply.source, raw.length, at)];
    complete(reply); await pending;
    assert.deepEqual(editor.selection, { from: at + 1, to: end });
    assert.equal(controller.selectionRange().raw, "\\#😀");
    assert.equal(controller.captureLiteralLocation()(), true);
    assert.equal(controller.retainInput, false);
    append.blur(); await Promise.resolve();
    controller.bindLiteral(body, controller.map!.literalRegions[0]); fixture.frames();
    assert.equal(fixture.documentState.activeElement, body);
    assert.equal(body.value, text + "\n\n乙#😀");
    assert.deepEqual([body.selectionStart, body.selectionEnd], [text.length + 3, text.length + 6]);
    assert.equal(editor.source, raw + gap + "乙\\#😀" + gap + tail);
  } finally { controller.dispose(); fixture.restore(); }
});

test("a joined body rebases a queued IME commit and preserves later preedit without adding the old paragraph to personal input", async () => {
  const fixture = textareaFixture(), append = fixture.input();
  let complete!: (reply: WritingResult) => void;
  const { editor, controller, calls } = harness("甲", async request => {
    if (request.intent.kind === "insertBlock") return new Promise(resolve => { complete = resolve; });
    assert.equal(request.intent.kind, "replaceLiteral");
    const text = request.intent.text;
    const reply = result(request.source, request.source.length, request.source.length, text.slice(request.source.length));
    reply.map = map(reply.source);
    reply.map.literalRegions[0].paragraphBreaks = [writingRange(reply.source, 1, 3)];
    return reply;
  });
  const buffer: WritingBuffer = editor, apply = buffer.applyPatches.bind(editor);
  const personal: string[] = [];
  buffer.applyPatches = (...args) => { if (args[5]) personal.push(args[5].text); apply(...args); };
  try {
    controller.bindLiteral(append, { range: controller.map!.bodyInsertion!, role: "bodyInsertion", text: "", paragraphBreaks: [] }, true);
    append.focus();
    const start = () => append.dispatchEvent(new Event("compositionstart"));
    const finish = (data: string) => append.dispatchEvent(Object.assign(new Event("compositionend"), { data }));
    start(); append.type("乙"); finish("乙");
    const pending = controller.flush();
    start(); append.type("乙丙"); finish("丙");
    start(); append.type("乙丙拼");
    const reply = result("甲", 1, 1, "\n\n乙"); reply.map = map(reply.source);
    reply.map.literalRegions[0].paragraphBreaks = [writingRange(reply.source, 1, 3)];
    complete(reply); await new Promise(resolve => setTimeout(resolve, 0));
    assert.equal(controller.state.composing, true); assert.equal(controller.state.error, null);
    assert.equal(controller.retainInput, true); assert.equal(append.value, "乙丙拼");
    assert.equal(controller.recoverySource(), "甲\n\n乙丙拼"); assert.equal(editor.source, "甲\n\n乙");
    append.type("乙丙丁"); finish("丁"); await pending;
    assert.deepEqual(calls.map(call => call.source), ["甲", "甲\n\n乙", "甲\n\n乙丙"]);
    assert.equal(editor.source, "甲\n\n乙丙丁"); assert.equal(undoDepth(editor.state), 3);
    assert.deepEqual(personal, ["乙", "乙丙", "乙丙丁"]);
    for (const expected of ["甲\n\n乙丙", "甲\n\n乙", "甲"]) {
      await controller.undo(); assert.equal(editor.source, expected);
    }
  } finally { controller.dispose(); fixture.restore(); }
});

test("Undo of the focused append returns to its original paragraph slot even before repaint", async () => {
  const fixture = textareaFixture(), { controller, editor, serial } = harness("甲", async () => {
    const reply = result("甲", 1, 1, "\n\n乙"); reply.map = map(reply.source);
    reply.map.literalRegions[0].paragraphBreaks = [writingRange(reply.source, 1, 3)];
    return reply;
  });
  try {
    const append = fixture.input(), slot = { range: controller.map!.bodyInsertion!, role: "bodyInsertion", text: "", paragraphBreaks: [] };
    controller.bindLiteral(append, slot, true);
    append.focus(); append.type("乙"); await controller.flush();
    assert.equal(append.value, "乙");
    await controller.undo();
    assert.equal(editor.source, "甲");
    controller.installMap(map(editor.source), editor.source, serial());
    controller.bindLiteral(fixture.input(), controller.map!.literalRegions[0]);
    const next = fixture.input(); controller.bindLiteral(next, slot, true);
    fixture.frames();
    assert.equal(fixture.documentState.activeElement, next);
    assert.equal(controller.isBodyInsertionSelection(controller.selectionRange({ allowCaret: true })), true);
  } finally { controller.dispose(); fixture.restore(); }
});

test("an append without a certified native paragraph boundary never adopts another body by its text", async () => {
  const fixture = textareaFixture(), { controller } = harness("甲", async () => {
    const reply = result("甲", 1, 1, "\n\n甲"); reply.map = map(reply.source);
    return reply;
  });
  try {
    const input = fixture.input();
    controller.bindLiteral(input, { range: controller.map!.bodyInsertion!, text: "", role: "bodyInsertion", paragraphBreaks: [] }, true);
    input.focus(); input.type("甲"); await controller.flush();
    assert.equal(controller.activeRange, null); assert.equal(input.readOnly, true);
    assert.throws(() => controller.selectionRange({ allowCaret: true }), { message: uiTextValue(message("writingState.selectionSourceUnproven")) });
  } finally { controller.dispose(); fixture.restore(); }
});

test("later paragraph input does not absorb the trailing endnotes separator", async () => {
  const head = "正文\r\n\r\n", tail = "#endnotes()\r\n", source = head + tail, at = head.length;
  let complete!: (value: WritingResult) => void;
  const { controller, editor } = harness(source, () => new Promise(resolve => { complete = resolve; }));
  try {
    const slot = writingRange(source, at, at);
    controller.installMap({ ...map(source), bodyInsertion: slot }, source, 0);
    controller.stageLiteral(slot, "", "甲", undefined, undefined, true);
    const pending = controller.flush();
    controller.stageLiteral(slot, "", "甲乙", undefined, undefined, true);
    complete(result(source, at, at, "甲\r\n\r\n"));
    await assert.rejects(pending, { message: uiTextValue(message("writingState.intermediateInputWrittenLaterRetained")) });
    const expected = head + "甲乙\r\n\r\n" + tail;
    assert.equal(controller.recoverySource(), expected);
    await controller.settleForSessionChange();
    assert.equal(editor.source, expected);
    editor.undo(); assert.equal(editor.source, head + "甲\r\n\r\n" + tail);
  } finally { controller.dispose(); }
});

test("retirement cannot apply a stale recovery range over another edit", () => {
  const { controller, editor, calls } = harness("原稿");
  controller.stageLiteral(writingRange("原稿", 0, 2), "原稿", "后续输入");
  editor.applyPatches("原稿", [{ from: 0, to: 2, expected: "原稿", insert: "不同的稿件" }]);
  assert.throws(() => controller.settleRetiredInput("session"));
  assert.equal(editor.source, "不同的稿件");
  assert.equal(controller.pendingText, "后续输入");
  assert.equal(calls.length, 0);
  controller.dispose();
});

test("later heading input remains a complete current-source recovery proposal after a delayed reply retires its native writer", async () => {
  const { editor, controller, pending, saved, range, requests } = delayedHeadingRetirement();
  await assert.rejects(pending, { message: uiTextValue(message("writingState.intermediateInputWrittenLaterRetained")) });
  assert.equal(editor.source, "= Title\n"); assert.equal(controller.pendingText, "Title\nmore"); assert.equal(controller.recoverySource(), "= Title\nmore"); assert.equal(saved.at(-1), "= Title\nmore");
  controller.stageLiteral(range, "Title", "Title\nmore 后续"); assert.equal(controller.recoverySource(), "= Title\nmore\\u{20}后续");
  await assert.rejects(controller.flush(), { message: uiTextValue(message("writingState.laterInputRetainedStructureChanged")) }); assert.equal(requests(), 1); controller.dispose();
});

test("session settlement brings a qualified recovery-only proposal into shared CodeMirror with its own undo unit", async () => {
  const { editor, controller, pending } = delayedHeadingRetirement(); await assert.rejects(pending, { message: uiTextValue(message("writingState.intermediateInputWrittenLaterRetained")) });
  await controller.settleForSessionChange(); assert.equal(editor.source, "= Title\nmore"); assert.equal(controller.pendingText, null); assert.equal(controller.map, null);
  editor.undo(); assert.equal(editor.source, "= Title\n"); editor.undo(); assert.equal(editor.source, "= Title"); controller.dispose();
});

test("session settlement refuses a recovery-only proposal after equal-byte ABA and keeps later text", async () => {
  const { editor, controller, pending } = delayedHeadingRetirement(); await assert.rejects(pending, { message: uiTextValue(message("writingState.intermediateInputWrittenLaterRetained")) });
  editor.applyPatches(editor.source, [{ from: 0, to: editor.source.length, expected: editor.source, insert: "external" }]);
  editor.applyPatches(editor.source, [{ from: 0, to: editor.source.length, expected: editor.source, insert: "= Title\n" }]);
  await assert.rejects(controller.settleForSessionChange()); assert.equal(editor.source, "= Title\n"); assert.equal(controller.pendingText, "Title\nmore"); assert.equal(controller.recoverySource(), null); controller.dispose();
});

test("undo outside a local source reveal retires its decorations and preserves the full source history", () => {
  let state = createSourceState("before\nslot\nafter", [history(), sourceRevealExtensions]);
  state = state.update({ changes: { from: 0, to: 6, insert: "edited" }, userEvent: "input.type" }).state;
  state = state.update({ effects: sourceRevealEffect.of({ from: 7, to: 11, raw: "slot" }) }).state;
  assert.equal((state.facet(EditorView.decorations)[0] as { size: number }).size, 2);
  undo({ state, dispatch: transaction => { state = transaction.state; } });
  assert.equal(state.doc.toString(), "before\nslot\nafter"); assert.equal((state.facet(EditorView.decorations)[0] as { size: number }).size, 0);
});

test("raw code textarea edits preserve untouched mixed EOL, tabs and no-edit original bytes", () => {
  const original = "\t中文😀\r\nprint(1)\n末行\r";
  assert.equal(textareaSourceDraft(original, "\t中文😀\nprint(1)\n末行\n"), original);
  assert.equal(textareaSourceDraft(original, "\t中文😀\nprint(2)\n末行\n"), "\t中文😀\r\nprint(2)\n末行\r");
});

test("paragraph grouping requires both an official Parbreak gap and actual native paragraph boundaries", () => {
  const source = "甲\n\n乙", nativeMap = map(source); nativeMap.literalRegions[0].paragraphBreaks = [writingRange(source, 1, 3)];
  const leaf = (key: string, from: number, to: number, text: string): RenderNode => ({ key, kind: "text", tag: null, text, children: [], attrs: {}, writable: true, origin: { ...writingRange(source, from, to), path: "a.typ", isMain: true, syntaxKind: "Text" } });
  const paragraph = (key: string, children: RenderNode[]): RenderNode => ({ key, kind: "element", tag: "p", text: null, children, attrs: {}, origin: null, writable: false });
  const root: RenderNode = { ...paragraph("root", []), tag: "div", children: [paragraph("p1", [leaf("a", 0, 1, "甲")]), paragraph("p2", [leaf("b", 3, 4, "乙")])] };
  assert.equal(groupWritingRenderNodes(root, nativeMap, source).length, 1);
  assert.equal(groupWritingRenderNodes(paragraph("same", [leaf("a", 0, 1, "甲"), leaf("b", 3, 4, "乙")]), nativeMap, source).length, 0);
  nativeMap.literalRegions[0].paragraphBreaks = []; assert.equal(groupWritingRenderNodes(root, nativeMap, source).length, 0);
});

test("merely focusing a minimally escaped native literal preserves exact recovery bytes", () => {
  const source = "1. yes \\#", text = "1. yes #"; const { controller } = harness(source);
  controller.installMap(map(source, 0, source.length, text), source, 0); controller.stageLiteral(writingRange(source, 0, source.length), text, text);
  assert.equal(controller.recoverySource(), source); controller.dispose();
});

test("failed native qualification retains unapplied text and its explicit exact-source recovery proposal", async () => {
  const { controller, editor } = harness("甲", async () => { throw new Error("unsupported_edit"); });
  controller.stageLiteral(writingRange("甲", 0, 1), "甲", "保留#文字"); await assert.rejects(controller.flush(), /unsupported_edit/);
  assert.equal(editor.source, "甲"); assert.equal(controller.pendingText, "保留#文字"); assert.equal(controller.recoverySource(), "保留\\#文字"); controller.dispose();
});

test("two equal native slots target the chosen second range rather than the first matching string", async () => {
  const source = "相同|相同", { controller, editor, calls } = harness(source);
  const nativeMap = map(source); nativeMap.literalRegions = [{ range: writingRange(source, 0, 2), text: "相同", role: "tableCell", paragraphBreaks: [] }, { range: writingRange(source, 3, 5), text: "相同", role: "tableCell", paragraphBreaks: [] }]; controller.installMap(nativeMap, source, 0);
  controller.stageLiteral(nativeMap.literalRegions[1].range, "相同", "第二格"); await controller.flush();
  assert.equal(editor.source, "相同|第二格"); const intent = calls[0].intent; assert.equal(intent.kind, "replaceLiteral"); if (intent.kind === "replaceLiteral") assert.equal(intent.range.utf16From, 3); controller.dispose();
});

test("empty slot grouping requires a unique actual native owner and never chooses an empty table cell by order", () => {
  const source = "= #box[]", nativeMap = map(source, 7, 7, ""); nativeMap.literalRegions[0].role = "heading";
  nativeMap.structures = [{ kind: "heading", range: writingRange(source, 0, 8), body: writingRange(source, 2, 8), level: 1, levelWritable: true, levelReason: null, label: null, language: null, table: null, runIn: false }];
  const heading: RenderNode = { key: "heading", kind: "element", tag: "h1", text: null, children: [], attrs: {}, writable: false, origin: { ...writingRange(source, 0, 8), path: "a.typ", isMain: true, syntaxKind: "Heading" } };
  assert.deepEqual(groupWritingEmptySlots(heading, nativeMap, source).map(slot => slot.nodeKey), ["heading"]);
  const duplicated: RenderNode = { key: "root", kind: "element", tag: "div", text: null, children: [heading, { ...heading, key: "heading2" }], attrs: {}, origin: null, writable: false };
  assert.equal(groupWritingEmptySlots(duplicated, nativeMap, source).length, 0);
  const tableSource = "#table(columns: 2, [], [])", first = tableSource.indexOf("[]") + 1, second = tableSource.lastIndexOf("[]") + 1;
  const tableMap = map(tableSource, first, first, ""); tableMap.literalRegions.push({ range: writingRange(tableSource, second, second), text: "", role: "tableCell", paragraphBreaks: [] });
  const cells = [tableMap.literalRegions[0].range, tableMap.literalRegions[1].range];
  tableMap.structures = [{ kind: "table", range: writingRange(tableSource, 0, tableSource.length), body: null, level: null, levelWritable: false, levelReason: null, label: null, language: null, runIn: false, table: { columns: 2, rows: 1, cells, gridWritable: true, logicalCells: cells.map((body, column) => ({ row: 0, column, rowspan: 1, colspan: 1, body, range: body, header: false })), topologyWritable: true, unavailableReason: null, headerRows: 0, headerColumns: 0 } }];
  const table: RenderNode = { ...heading, key: "table", tag: "table", origin: { ...writingRange(tableSource, 0, tableSource.length), path: "a.typ", isMain: true, syntaxKind: "FuncCall" }, children: [{ ...heading, key: "cell1", tag: "td" }, { ...heading, key: "cell2", tag: "td" }] };
  assert.equal(groupWritingEmptySlots(table, tableMap, tableSource).length, 0);
});

test("continuous input accepts minimal native patches while preserving untouched authored CRLF and punctuation", async () => {
  const source = "甲\r\n乙.", text = "甲 乙.", { controller, editor, recoveries } = harness(source, request => {
    const next = request.source + "新", nextMap = map(next, 0, next.length, "甲 乙.新");
    return Promise.resolve({ source: next, sourceHash: nextMap.sourceHash, map: nextMap, patches: [{ from: utf8Offset(source, source.length), to: utf8Offset(source, source.length), utf16From: source.length, utf16To: source.length, expected: "", insert: "新" }], selection: { from: next.length, to: next.length } });
  });
  controller.installMap(map(source, 0, source.length, text), source, 0); controller.stageLiteral(writingRange(source, 0, source.length), text, text + "新", { from: 3, to: 3 }); await controller.flush();
  assert.equal(editor.source, "甲\r\n乙.新"); assert.equal(recoveries[0], "甲\r\n乙.新"); assert.equal(controller.activeRange?.raw, "甲\r\n乙.新"); assert.deepEqual(editor.selection, { from: 4, to: 4 }); controller.dispose();
});

test("controller settles input typed during delayed reopening before the real file session rebind, preserving draft and Undo", async () => {
  const original: OpenedDocument = { sessionId: "old-session", path: "original.typ", root: ".", source: "原稿", baseId: "old-base", kind: "ordinary" };
  const session = new DocumentSession(original), editor = new Buffer(session.source); editor.observe(event => { if (event.kind === "source") session.edit(event.source); });
  let completeEdit!: (value: WritingResult) => void, completeOpen!: (value: OpenedDocument) => void;
  const calls: WritingRequest[] = [], controller = new WritingController({ editor, basis: () => ({ sessionId: session.opened.sessionId, source: session.source, serial: session.serial }), editable: () => true, debounceMs: 60000,
    request: request => { calls.push(request); return new Promise(resolve => { completeEdit = resolve; }); },
  });
  controller.installMap(map(session.source), session.source, session.serial);
  const reopening = new Promise<OpenedDocument>(resolve => { completeOpen = resolve; });
  const rebind = (async () => {
    const reopened = await reopening; assert.equal(canRebindSaveAs(original.source, reopened), true);
    await controller.settleForSessionChange();
    session.opened = reopened; session.acknowledgeSave(original.source, reopened.baseId, reopened.path);
  })();
  controller.stageLiteral(writingRange(original.source, 0, 2), "原稿", "原稿，继续#输入"); const editing = controller.flush();
  completeOpen({ ...original, sessionId: "new-session", path: "copy.typ", baseId: "new-base" });
  await Promise.resolve(); assert.equal(session.opened.sessionId, "old-session");
  completeEdit(result(original.source, 0, 2, "原稿，继续#输入")); await editing; await rebind;
  assert.equal(calls[0].sessionId, "old-session"); assert.equal(session.opened.sessionId, "new-session"); assert.equal(session.path, "copy.typ");
  assert.equal(session.source, "原稿，继续\\#输入"); assert.equal(editor.source, session.source); assert.equal(session.dirty, true); assert.equal(controller.pendingText, null);
  editor.undo(); assert.equal(session.source, "原稿"); assert.equal(session.opened.sessionId, "new-session"); assert.equal(session.dirty, false);
  editor.redo(); assert.equal(session.source, "原稿，继续\\#输入"); assert.equal(session.dirty, true); controller.dispose();
});

test("a reviewed-merge snapshot becomes stale during delayed resolution even when Undo restores equal source bytes", async () => {
  const original: OpenedDocument = { sessionId: "merge-session", path: "original.typ", root: ".", source: "原稿\r\n", baseId: "base", kind: "ordinary" };
  const session = new DocumentSession(original), editor = new Buffer(session.source); editor.observe(event => { if (event.kind === "source") session.edit(event.source); });
  const controller = new WritingController({ editor, basis: () => ({ sessionId: session.opened.sessionId, source: session.source, serial: session.serial }), editable: () => true, request: async () => { throw new Error("no native transform required"); } });
  const confirmed = controller.snapshot; let complete!: () => void;
  const resolving = new Promise<void>(resolve => { complete = resolve; });
  editor.applyPatches(editor.source, [{ from: 0, to: 2, expected: "原稿", insert: "后续输入" }]); editor.undo();
  complete(); await resolving; await controller.settleForSessionChange();
  assert.equal(session.source, confirmed.source); assert.equal(controller.isSnapshotCurrent(confirmed), false);
  assert.equal(session.opened.sessionId, original.sessionId); editor.redo(); assert.equal(session.source, "后续输入\r\n"); controller.dispose();
});

test("real pending literal ABA changes the author identity while accepted source and serial stay unchanged", async () => {
 const editor = new Buffer("S"); const identity={authorInputId:crypto.randomUUID()};
 const basis={sessionId:"session",path:"note.typ",root:"",baseId:"base",baseSource:"S",source:"S",serial:0,inputId:identity.authorInputId,dirty:false,selectedVersionId:"version",selectedSource:"X"};
 let requests=0;
 const controller=new WritingController({editor,basis:()=>({sessionId:"session",source:editor.source,serial:0}),editable:()=>true,debounceMs:60000,
  onPendingSource:()=>SourceEditor.prototype.markAuthorInput.call(identity as SourceEditor),request:async()=>{requests++;throw new Error("ABA should not require an engine edit");}});
 const snapshot=map("S");controller.installMap(snapshot,"S",0);const range=snapshot.literalRegions[0].range;
 controller.stageLiteral(range,"S","S",{from:0,to:0});
 assert.equal(identity.authorInputId,basis.inputId,"restoring a literal caret is not a new draft");
 controller.stageLiteral(range,"S","T");
 const pendingId=identity.authorInputId;
 assert.notEqual(pendingId,basis.inputId);
 controller.stageLiteral(range,"S","T",{from:0,to:0});
 assert.equal(identity.authorInputId,pendingId,"selection alone preserves the pending input");
 controller.stageLiteral(range,"S","S");await controller.flush();
 assert.notEqual(identity.authorInputId,pendingId,"returning to the original bytes is an edit");
 assert.equal(editor.source,"S");assert.equal(editor.generation,0);assert.equal(requests,0);assert.notEqual(identity.authorInputId,basis.inputId);
 assert.equal(restoreBufferDisposition(basis,{...basis,inputId:identity.authorInputId}),"retainDraft");controller.dispose();
});
