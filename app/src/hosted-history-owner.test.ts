import test from "node:test";
import assert from "node:assert/strict";
import { createHostedRequestLifecycle, HostedError } from "./hosted-request-lifecycle";
import { hostedSessionFixture } from "./hosted-session-lifecycle.test-support";
import { message as uiMessage } from "./ui-locale";

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(done => { resolve = done; });
  return { promise, resolve };
}
const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status, headers: { "Content-Type": "application/json" } });
const unavailable = () => json({ error: { code: "unavailable", explanation: uiMessage("common.unavailable"), diagnostics: [], causes: [] } }, 404);

async function fixture() {
  const { context, cleared } = await hostedSessionFixture();
  const calls: { path: string; credential: string; body: any }[] = [];
  const initial = { resource: "AlicePrivate", sessionId: "alice-original", baseId: "alice-base", source: "saved Alice", rights: { read: true, write: true, history: true, download: true } };
  const fresh = { ...initial, sessionId: "alice-late-history" }, bob = { ...initial, resource: "BobPrivate", sessionId: "bob-current", source: "saved Bob" };
  const opened = deferred<Response>(), openStarted = deferred<void>();
  let acceptLateClose = false;
  Object.assign(context, {
    doc: initial, draft: { source: "Alice draft", baseSource: initial.source },
    persistPersonalInputs: () => undefined, controls() {},
    fetch: async (url: string, options: RequestInit) => {
      const call = { path: url.replace("/api/hosted/", ""), credential: (options.headers as Record<string, string>).Authorization, body: options.body ? JSON.parse(String(options.body)) : undefined };
      calls.push(call);
      if (call.path === "open") {
        if (call.credential === "Bearer alice-credential") { openStarted.resolve(); return opened.promise; }
        assert.equal(call.credential, "Bearer bob-credential"); assert.equal(call.body.resource, bob.resource); return json(bob);
      }
      if (call.path === "history/status") {
        assert.equal(call.body.resource, initial.resource); return unavailable();
      }
      if (call.path === "me") return json({ ...context.identity, version: "fixture" });
      if (call.path === "navigation/ref") {
        assert.equal(call.credential, "Bearer alice-credential");
        assert.ok([initial.sessionId, fresh.sessionId].includes(call.body.sessionId));
        return json({ resource: initial.resource, reference: "weftext-node://workspace/alice-node" });
      }
      if (call.path === "close") {
        if (call.body.sessionId === fresh.sessionId && !acceptLateClose) return json({ closed: false }, 500);
        return json({ closed: true });
      }
      throw new Error(`unexpected transport ${call.path}`);
    },
  });
  const clearSource = context.source.clear;
  Object.assign(context.source, { value: "Alice draft", serial: 1, authorInputId: "alice-input", flush: async () => {},
    clear() { clearSource(); context.source.value = ""; } });
  context.queries.version = 0;
  const requests = createHostedRequestLifecycle({
    audience: () => ({ requestEpoch: context.requestEpoch, epoch: context.authorizationEpoch, credential: context.token,
      actor: context.identity?.actor, deployment: context.identity?.deployment, generation: context.identity?.generation,
      sessionId: context.doc?.sessionId, queryVersion: context.queries.version }),
    fetch: context.fetch,
    isRetired: () => false,
    clearDisplay: context.clearDisplay,
    confirmIdentity: async () => { assert.fail("history did not dispatch an identity probe"); },
    refuseQuery: () => { assert.fail("history did not execute a query"); },
  });
  context.requestJson = requests.requestJson;
  return { context, initial, fresh, bob, calls, cleared, opened, openStarted, acceptLateClose() { acceptLateClose = true; } };
}

function historyRecord() {
  return { request: { resource: "AlicePrivate", operationId: "alice-restore" }, status: { resource: "AlicePrivate", operationId: "alice-restore", status: "committed", resultStatus: "available", result: { source: "historical Alice" } } };
}

test("applying a receipt cannot query Alice history using Bob or retire Bob after Alice's late open", async () => {
    const f = await fixture(), c = f.context, record = historyRecord(), originalRecord = structuredClone(record);
    const pending = c.acknowledgeHistory(record), rejected = assert.rejects(pending);
    await f.openStarted.promise;
    c.clearDisplay(uiMessage("common.close"), true); await c.retryHostedRetirements();
    c.identity = { actor: "bob", deployment: "space", generation: 1 }; c.token = "bob-credential";
    const bob = await c.requestJson("open", { resource: f.bob.resource }, { policy: "scoped" });
    c.doc = bob; c.draft = { source: "unsaved Bob", baseSource: bob.source }; c.source.value = "unsaved Bob";
    const bobDraft = c.draft, clearCount = f.cleared.length;
    f.opened.resolve(json(f.fresh)); await rejected; await c.retryHostedRetirements();
    assert.equal(f.calls.filter(call => call.path === "history/status").length, 0, JSON.stringify(f.calls));
    assert.equal(c.doc, bob); assert.equal(c.draft, bobDraft); assert.equal(c.source.value, "unsaved Bob");
    assert.equal(c.token, "bob-credential"); assert.equal(c.identity.actor, "bob"); assert.equal(f.cleared.length, clearCount);
    assert.equal(f.calls.filter(call => call.path === "close" && call.body.sessionId === bob.sessionId).length, 0);
    const handle = c.hostedWriterRetirements.get(f.fresh.sessionId);
    assert.ok(handle); assert.equal(handle.audience.credential, "alice-credential"); assert.equal(handle.audience.actor, "alice");
    assert.deepEqual(record, originalRecord, "stale delivery retains the original receipt");
    f.acceptLateClose(); await c.retryHostedRetirements();
    const freshCloses = f.calls.filter(call => call.path === "close" && call.body.sessionId === f.fresh.sessionId);
    assert.ok(freshCloses.length >= 2); assert.ok(freshCloses.every(call => call.credential === "Bearer alice-credential"));
    assert.equal(c.hostedWriterRetirements.size, 0); assert.equal(c.doc, bob); assert.equal(c.draft, bobDraft);
});

test("applying a receipt still clears a genuinely current owner's view on history authorization 404", async () => {
    const f = await fixture(), c = f.context;
    const pending = c.acknowledgeHistory(historyRecord()), rejected = assert.rejects(pending);
    await f.openStarted.promise; f.opened.resolve(json(f.fresh)); await rejected; await c.retryHostedRetirements();
    assert.equal(f.calls.filter(call => call.path === "history/status" && call.credential === "Bearer alice-credential").length, 1);
    assert.equal(c.doc, undefined); assert.equal(c.draft, undefined); assert.equal(c.source.value, ""); assert.equal(f.cleared.length, 17);
    assert.ok(f.calls.some(call => call.path === "close" && call.body.sessionId === f.initial.sessionId && call.credential === "Bearer alice-credential"));
    const handle = c.hostedWriterRetirements.get(f.fresh.sessionId);
    assert.ok(handle); assert.equal(handle.audience.credential, "alice-credential"); assert.equal(c.identity.actor, "alice");
});

test("unavailable receipt review denial checks the original resource and preserves another open note", async () => {
  const f = await fixture(), c = f.context, record = { ...historyRecord(), status: {
    resource: f.initial.resource, operationId: "alice-restore", status: "committed", resultStatus: "unavailable",
  } };
  const other = { ...f.initial, resource: "Other", sessionId: "alice-other" };
  c.doc = other;
  const draft = c.draft;
  await assert.rejects(c.finishUnavailableHistory(record), error => error instanceof HostedError && error.http === 404);
  assert.deepEqual(f.calls.map(call => [call.path, call.body]), [
    ["history/status", record.request], ["me", undefined],
  ]);
  assert.equal(c.doc, other);
  assert.equal(c.draft, draft);
  assert.deepEqual(f.cleared, []);
});
