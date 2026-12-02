import test from "node:test";
import assert from "node:assert/strict";
import { message, uiTextValue, UiError, type UiText } from "./ui-locale";
import { LibraryCloseActivity } from "./library-native-close";
import { LocalBodyClose } from "./local-body-close";
import { LocalOpenedSessions } from "./local-opened-sessions";
import type { CloseRequest } from "./native-host";
import { WritingController, writingRange, type WritingBuffer, type WritingMap } from "./writing";

function fixture() {
  const calls: { path: string; body: { sessionId: string } }[] = [];
  const errors: UiText[] = [];
  const document = (sessionId: string) => ({
    session: { opened: { sessionId }, acknowledgedInputRevision: null },
    writing: { retainInput: false },
    comparisonTarget: undefined as { sessionId: string } | undefined,
    retiringSessions: new Set<string>(),
  });
  const context = {
    documents: [document("adopted-original")],
    api: async (path: string, body: { sessionId: string }) => {
      calls.push({ path, body });
      return { released: true, sessionId: body.sessionId };
    },
  };
  const sessions = new LocalOpenedSessions({
    closeActivity: new LibraryCloseActivity(),
    documents: () => context.documents,
    request: (path, body) => context.api(path, body),
    reportReleaseFailure: reason => errors.push(reason),
  });
  return { context, sessions, calls, errors, document };
}
test("an adopted document cannot be released as a temporary OpenResult", async () => {
  const f = fixture();
  await assert.rejects(f.sessions.release("adopted-original"), (error: unknown) => error instanceof UiError && error.message === uiTextValue(message("desktop.sessionAlreadyAdopted")));
  assert.equal(f.calls.length, 0);
  assert.equal(f.context.documents[0].session.opened.sessionId, "adopted-original");
});

test("a comparison target is also owned by the live document and cannot be released", async () => {
  const f=fixture();
  f.context.documents[0].comparisonTarget={sessionId:"comparison-open-result"};
  await assert.rejects(f.sessions.release("comparison-open-result"), (error: unknown) => error instanceof UiError && error.message === uiTextValue(message("desktop.sessionAlreadyAdopted")));
  assert.equal(f.calls.length,0);
});
test("late temporary cleanup keeps the newly selected document and sends only the original ID", async () => {
  const f = fixture();
  f.context.documents = [f.document("new-current-document")];
  await f.sessions.release("late-unadopted-result");
  assert.equal(f.calls.length, 1);
  assert.equal(f.calls[0].path, "/api/session/release");
  assert.equal(f.calls[0].body.sessionId, "late-unadopted-result");
  assert.equal(f.context.documents[0].session.opened.sessionId, "new-current-document");
  assert.equal(f.errors.length, 0);
});
test("a failed release reports to the host after its requesting owner is gone", async () => {
  const f = fixture();
  let reject!: (error: Error) => void;
  f.context.api = () => new Promise((_resolve, failed) => { reject = failed; });
  const pending = f.sessions.release("original-unadopted-session");
  f.context.documents = [];
  reject(new Error("transport effect unknown"));
  await assert.rejects(pending, /effect unknown/);
  assert.equal(f.errors.length, 1);
  assert.match(uiTextValue(f.errors[0]), /original-unadopted-session/);
});
test("a mismatched acknowledgement cannot manufacture a successful session release", async () => {
  const f = fixture();
  f.context.api = async () => ({ released: true, sessionId: "other-session" });
  await assert.rejects(f.sessions.release("original-session"), (error: unknown) => error instanceof UiError && error.message === uiTextValue(message("desktop.sessionReleaseFailed", {sessionId: "original-session"})));
  assert.equal(f.errors.length, 1);
  assert.match(uiTextValue(f.errors[0]), /original-session/);
});
const closeRequest = (closeAttemptId: string): CloseRequest => ({
  surfaceId: "library", surfaceEpoch: "epoch", closeAttemptId,
});
function bodyCloseFixture(pauseAt?: "digest" | "document-flush") {
  const original = "accepted body", later = "later staged literal";
  let resume!: () => void, reached!: () => void;
  const paused = new Promise<void>(resolve => { resume = resolve; });
  const entered = new Promise<void>(resolve => { reached = resolve; });
  const pause = async (point: typeof pauseAt): Promise<void> => {
    if (point === pauseAt) { reached(); await paused; }
  };
  let editorFreezes = 0;
  const editor: WritingBuffer & { freezeForClose(): boolean; thawAfterClose(): void } = {
    source: original, generation: 0, selection: { from: 0, to: 0 }, composing: false,
    observe: () => () => {}, select() {}, undo() {}, redo() {},
    applyPatches() { throw new Error("The staged literal must not be installed by the close regression"); },
    freezeForClose() { editorFreezes++; return true; }, thawAfterClose() {},
  };
  const session = {
    opened: { sessionId: "body-session", workspaceId: "workspace", nodeId: "node" },
    baseId: "base", source: original, serial: 3, inputId: "input", path: "note.typ", savePending: false,
    lastDraftSource: original, lastDraftSerial: 3, acknowledgedInputRevision: 1,
  };
  const writing = new WritingController({
    editor, basis: () => ({ sessionId: session.opened.sessionId, source: session.source, serial: session.serial }),
    editable: () => true, debounceMs: 60000,
    request: async () => { throw new Error("Pending literal input was unexpectedly submitted"); },
  });
  const sourceHash = "accepted-source-hash", role = () => ({ status: "absent", text: null, range: null, construct: null, encoding: null });
  const map: WritingMap = {
    sourceHash, syntaxValid: true,
    literalRegions: [{ range: writingRange(original, 0, original.length), text: original, role: "body", paragraphBreaks: [] }],
    structures: [], title: role(), subtitle: role(), bodyInsertion: writingRange(original, original.length, original.length), unavailableReason: null,
    notes: { sourceHash, syntaxValid: true, entries: [] },
    headingNumbering: { sourceHash, settings: null, editable: true, frozenEndnotesRequired: false, reason: null }, bodyBlocks: [],
  };
  assert.equal(writing.installMap(map, original, session.serial), true);
  const doc = {
    session, editor, writing, mode: "source",
    renderTimer: undefined as ReturnType<typeof setTimeout> | undefined,
    queries: { hasUnappliedAuthorInputs: false, freezeForClose: () => true, thawAfterClose() {} },
    authoringAssets: { assertCloseReady() {}, freezeForClose: () => true, thawAfterClose() {} },
  };
  let resumedRenders = 0;
  const bodyClose = new LocalBodyClose({
    documents: () => [doc],
    sourceDigest: async () => { await pause("digest"); return "ab".repeat(32); },
    persistDraft: async () => { session.lastDraftSource = session.source; session.lastDraftSerial = session.serial; },
    request: async (path, body) => {
      assert.equal(path, "/api/desktop/document-flush");
      await pause("document-flush");
      return { ...body, evidence:"authorDraft", recordDigest: "cd".repeat(32) };
    },
    editorReadOnly: () => false,
    resumeRender: () => { resumedRenders++; },
  });
  const stage = () => {
    writing.stageLiteral(map.literalRegions[0].range, original, later);
    assert.equal(writing.state.pending, true);
    assert.equal(writing.state.busy, false);
    assert.equal(writing.state.composing, false);
    assert.equal(session.source, original);
    assert.equal(editor.source, original);
    assert.equal(session.serial, 3);
    assert.equal(editor.generation, 0);
  };
  return { bodyClose, doc, writing, later, entered, resume, stage, editorFreezes: () => editorFreezes, resumedRenders: () => resumedRenders };
}

test("body close preparation rejects a staged literal arriving during digest or document flush without a source revision", async t => {
  for (const point of ["digest", "document-flush"] as const) {
    await t.test(point, async t => {
      const f = bodyCloseFixture(point); t.after(() => { f.resume(); f.writing.dispose(); });
      const preparing = f.bodyClose.prepare(closeRequest(point));
      await Promise.race([f.entered, preparing.then(() => { throw new Error("Close preparation skipped its controlled async boundary"); })]);
      f.stage(); f.resume();
      await assert.rejects(preparing, (error: unknown) => error instanceof UiError);
      assert.equal(f.writing.pendingText, f.later);
      assert.equal(f.editorFreezes(), 0);
    });
  }
});

test("body close freeze rejects staged literal input after preparation even when the accepted source basis is unchanged", async t => {
  const f = bodyCloseFixture(); t.after(() => f.writing.dispose());
  const request = closeRequest("after-prepared");
  const proofs = await f.bodyClose.prepare(request);
  assert.equal(proofs.length, 1);
  f.stage();
  assert.equal(f.bodyClose.freeze(request), false);
  assert.equal(f.writing.pendingText, f.later);
  assert.equal(f.editorFreezes(), 0);
});

test("body close freezes the exact prepared request and thaw restores displaced rendering", async t => {
  const f = bodyCloseFixture(), request = closeRequest("prepared");
  const render = setTimeout(() => assert.fail("frozen render timer fired"), 60_000);
  t.after(() => { clearTimeout(render); f.writing.dispose(); });
  f.doc.renderTimer = render;
  const [proof] = await f.bodyClose.prepare(request);
  assert.equal(proof.sessionId, f.doc.session.opened.sessionId);
  assert.equal(proof.inputId, f.doc.session.inputId);
  assert.equal(proof.recordDigest, "cd".repeat(32));
  assert.equal(f.bodyClose.freeze(closeRequest("other")), false);
  assert.equal(f.bodyClose.freeze(request), true);
  assert.equal(f.bodyClose.frozen, true);
  assert.equal(f.doc.renderTimer, undefined);
  assert.equal(f.editorFreezes(), 1);
  f.bodyClose.thaw();
  assert.equal(f.bodyClose.frozen, false);
  assert.equal(f.bodyClose.freeze(request), false);
  assert.equal(f.resumedRenders(), 1);
});

test("comparison release settles the same handle in every writer retirement set", async () => {
  const f = fixture();
  f.context.documents.push(f.document("another-writer"));
  for (const doc of f.context.documents) doc.retiringSessions.add("former-writer");
  await f.sessions.release("former-writer");
  assert.ok(f.context.documents.every(doc => doc.retiringSessions.size === 0));
  assert.equal(f.calls.length, 1);
});
