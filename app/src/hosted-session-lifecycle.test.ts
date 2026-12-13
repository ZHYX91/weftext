import { hostedSessionFixture as fixture } from "./hosted-session-lifecycle.test-support";
import { ApiError } from "./api-error";
import { message as uiMessage, UiError } from "./ui-locale";
import test from "node:test";
import assert from "node:assert/strict";
import { HostedError } from "./hosted-request-lifecycle";
import { PersonalInputRecovery } from "./personal-input-recovery";
import { PersonalInputStoreConflict } from "./personal-input-storage";
import { hostedDocumentDraft } from "./hosted-state";

function deferred<T>() {
  let resolve!: (value: T) => void, reject!: (reason: unknown) => void;
  const promise = new Promise<T>((done, fail) => { resolve = done; reject = fail; });
  return { promise, resolve, reject };
}

test("ordered Draft transmissions retain their owner across navigation and stop on an account or authorization change", async () => {
  for (const change of ["same document", "same actor new document", "new actor", "revoked generation"] as const) {
    const { context: c } = await fixture(), original = c.doc;
    original.baseId = "alice-base";
    c.draft.basis = { sessionId: original.sessionId, baseId: original.baseId };
    Object.assign(c.source, { value: "first Alice input", serial: 1, authorInputId: crypto.randomUUID() });
    const started = deferred<void>(), firstResponse = deferred<void>();
    const calls: { credential: string; sessionId: string; source: string; revision: number }[] = [];
    c.requestJson = async (path: string, wire: { sessionId: string; source: string; inputRevision: number }) => {
      assert.equal(path, "draft");
      calls.push({ credential: c.token, sessionId: wire.sessionId, source: wire.source, revision: wire.inputRevision });
      if (calls.length === 1) { started.resolve(); await firstResponse.promise; }
      return { status: "inputAcknowledged", evidence: "authorDraft", inputRevision: wire.inputRevision };
    };
    const first = c.persistHostedDraft(original);
    await started.promise;
    Object.assign(c.source, { value: "queued Alice input", serial: 2, authorInputId: crypto.randomUUID() });
    const queued = c.persistHostedDraft(original);
    const ownerChanged = change === "new actor" || change === "revoked generation";
    const checked = ownerChanged ? assert.rejects(queued) : queued;
    if (change === "same actor new document" || change === "new actor") {
      c.doc = { ...original, resource: "Other", sessionId: "other-session" };
      c.source.value = "new document input";
      c.requestEpoch++;
    }
    if (ownerChanged) {
      c.identity = { ...c.identity, generation: 1, actor: change === "new actor" ? "bob" : "alice" };
      c.authorizationEpoch++;
      if (change === "new actor") c.token = "bob-credential";
    }
    firstResponse.resolve();
    assert.equal(await first, 1);
    assert.equal(await checked, ownerChanged ? undefined : 2);
    const firstWire = { credential: "alice-credential", sessionId: original.sessionId, source: "first Alice input", revision: 1 };
    const secondWire = { ...firstWire, source: "queued Alice input", revision: 2 };
    assert.deepEqual(calls, ownerChanged ? [firstWire] : [firstWire, secondWire], change);
  }
});

test("a Preview waiting for the editor flush only dispatches for its original document and actor", async () => {
  for (const change of ["same document", "same actor new document", "new actor", "revoked generation"] as const) {
    const { context: c } = await fixture(), selected = c.doc;
    const started = deferred<void>(), flushed = deferred<void>();
    c.source.flush = () => { started.resolve(); return flushed.promise; };
    const calls: { credential: string; sessionId: string; source: string }[] = [];
    const oldFrame = c.el("render");
    c.document.createElement = (tag: string) => oldFrame.ownerDocument.createElement(tag);
    let srcdoc: string | undefined;
    oldFrame.replaceWith = (frame: { srcdoc: string }) => { srcdoc = frame.srcdoc; };
    c.requestJson = async (path: string, data: { sessionId: string; source: string }) => {
      assert.equal(path, "preview");
      calls.push({ credential: c.token, sessionId: data.sessionId, source: data.source });
      return { ok: true, html: "<p>Authorized preview</p>", explanation: null, diagnostics: [], causes: [] };
    };
    const pending = c.previewCurrentDocument();
    await started.promise;
    if (change === "same actor new document" || change === "new actor") {
      c.doc = { ...selected, resource: "Other", sessionId: "other-session" };
      c.requestEpoch++;
    }
    if (change === "new actor" || change === "revoked generation") {
      c.identity = { ...c.identity, generation: 1, actor: change === "new actor" ? "bob" : "alice" };
      c.authorizationEpoch++;
      if (change === "new actor") c.token = "bob-credential";
    }
    c.source.value = "Latest input after flush";
    flushed.resolve();
    await pending;
    assert.deepEqual(calls, change === "same document"
      ? [{ credential: "alice-credential", sessionId: selected.sessionId, source: "Latest input after flush" }] : [], change);
    assert.equal(c.focusedResult?.srcdoc, srcdoc);
    if (change === "same document") assert.match(srcdoc!, /Authorized preview/);
    else assert.equal(srcdoc, undefined, change);
  }
});

test("a pending preview cannot take focus after the user moves or edits and returns to equal text", async () => {
  for (const change of ["focus", "serial", "inputId"]) {
    const { context: c } = await fixture();
    const started = deferred<void>(), reply = deferred<void>();
    c.source.flush = async () => {};
    c.requestJson = async () => {
      started.resolve();
      await reply.promise;
      return { ok: true, html: "<p>Late preview</p>", explanation: null, diagnostics: [], causes: [] };
    };
    const pending = c.previewCurrentDocument();
    await started.promise;
    if (change === "focus") c.focusRevision++;
    else if (change === "serial") c.source.serial++;
    else c.source.authorInputId = crypto.randomUUID();
    reply.resolve();
    await pending;
    assert.equal(c.focusedResult, undefined, change);
  }
});

test("logout releases the original document before clearing its credential and all panels", async () => {
  const f = await fixture();
  let retiredSearchPreviews = 0;
  for (let index = 0; index < 40; index++) {
    f.context.doc = { sessionId: `alice-${index}`, resource: "Shared", rights: { read: true, write: true } };
    f.context.draft = { source: "saved", baseSource: "saved" };
    f.context.identity = { actor: "alice", deployment: "space", generation: 0 };
    f.context.token = "alice-credential";
    const tab = f.context.documentTabs.ownerDocument.createElement("button");
    tab.textContent = "Alice current note";
    tab.setAttribute("aria-busy", "true");
    f.context.hostedSearchPreview = { trigger: tab, retire: () => { retiredSearchPreviews++; } };
    f.context.openDocumentTitles.set("Shared", tab.textContent);
    f.context.openDocumentButtons.set("Shared", tab);
    f.context.documentTabs.append(tab);
    f.context.navigationOpen = true;
    f.nodes.get("logout").onclick();
    await f.context.retryHostedRetirements();
    assert.equal(f.context.doc, undefined); assert.equal(f.context.token, ""); assert.equal(f.context.identity, undefined);
    assert.equal(f.context.openDocumentTitles.size, 0); assert.equal(f.context.openDocumentButtons.size, 0); assert.equal(f.context.documentTabs.children.length, 0);
    assert.equal(f.context.hostedSearchPreview, undefined);
    assert.equal(f.context.navigationOpen, false);
    assert.equal(tab.getAttribute("aria-busy"), null);
    assert.equal(f.calls.length, index + 1, "logout must dispatch the owned-session close");
    assert.equal(f.calls[index].url, "/api/hosted/close");
    assert.equal((f.calls[index].options.headers as Record<string, string>).Authorization, "Bearer alice-credential");
    assert.equal(JSON.parse(f.calls[index].options.body as string).sessionId, `alice-${index}`);
    assert.equal(f.calls[index].options.keepalive, true);
  }
  assert.equal(f.calls.length, 40); assert.equal(f.cleared.length, 40 * 17);
  assert.equal(retiredSearchPreviews, 40);
  for (const name of ["latexAuthoring", "diagramAuthoring", "recognitionPanel"]) assert.equal(f.cleared.filter(item => item === name).length, 40);
});

test("cleanup of a late temporary session uses its original actor after another actor connects", async () => {
  const f = await fixture(), captured = f.context.sessionAudience();
  f.context.identity = { actor: "bob", deployment: "space", generation: 2 }; f.context.token = "bob-credential";
  f.context.doc = { sessionId: "bob-current", resource: "Other", rights: { read: true, write: true } };
  await f.context.closeOwnedSession("alice-late", captured);
  assert.equal(f.calls.length, 1);
  assert.equal((f.calls[0].options.headers as Record<string, string>).Authorization, "Bearer alice-credential");
  assert.equal(f.context.doc.sessionId, "bob-current"); assert.equal(f.context.token, "bob-credential");
  assert.equal(f.cleared.length, 0);
});

test("pagehide preserves a back-forward cached page, but final departure releases all owned coordinates", async () => {
  const f = await fixture(), handler = f.listeners.get("pagehide");
  assert.ok(handler);
  f.context.retiredStructureSessions.add("alice-retired");
  handler({ persisted: true }); assert.equal(f.calls.length, 0); assert.equal(f.context.localeDisposals, 0);
  handler({ persisted: false });
  await f.context.retryHostedRetirements();
  assert.equal(f.context.localeDisposals, 1);
  assert.deepEqual(f.calls.map(call => JSON.parse(call.options.body as string).sessionId).sort(), ["alice-original", "alice-retired"]);
  assert.equal(f.cleared.length, 0); assert.equal(f.context.source.value, "unsaved draft");
  assert.equal(f.storage.size, 1);
});

test("failed close delivery or browser storage does not block local logout and page departure", async () => {
  const f = await fixture();
  f.context.fetch = async () => { throw new Error("offline"); };
  assert.doesNotThrow(() => f.nodes.get("logout").onclick());
  await Promise.resolve();
  assert.equal(f.context.token, ""); assert.equal(f.context.doc, undefined); assert.equal(f.cleared.length, 17);
  const other = await fixture();
  other.context.sessionStorage.setItem = () => { throw new Error("quota"); };
  assert.doesNotThrow(() => other.listeners.get("pagehide")!({ persisted: false }));
  assert.equal(other.calls.length, 1);
});

test("an expired lease preserves draft and Undo, blocks saving, and does not reopen or retry the write", async () => {
  const f = await fixture(), original = f.context.doc, draft = f.context.draft;
  let requests = 0;
  f.context.requestJson = async (path: string, data: { sessionId: string }) => {
    requests++; assert.equal(path, "session/keepalive"); assert.equal(data.sessionId, "alice-original");
    throw new HostedError(new ApiError("sessionExpired", uiMessage("common.unavailable")), 410);
  };
  await f.context.refreshOpenSession();
  assert.equal(f.context.doc, original); assert.equal(f.context.draft, draft);
  assert.equal(f.context.source.value, "unsaved draft"); assert.equal(f.cleared.length, 0);
  assert.equal(f.context.compareRequired, true); assert.equal(f.nodes.get("save").disabled, true);
  assert.match(f.context.lastStatus, /草稿与 Undo 保留/);
  await f.context.refreshOpenSession(); assert.equal(requests, 1); assert.equal(f.calls.length, 0);
});

test("a late lease-expiry response cannot pause a newer document or actor", async () => {
  const f = await fixture();
  let reject!: (reason: unknown) => void;
  f.context.requestJson = () => new Promise((_, fail) => { reject = fail; });
  const pending = f.context.refreshOpenSession();
  f.context.doc = { sessionId: "newer-session", resource: "Other", rights: { read: true, write: true } };
  f.context.token = "bob-credential"; f.context.identity = { actor: "bob", deployment: "space", generation: 0 };
  reject(new HostedError(new ApiError("sessionExpired", uiMessage("common.unavailable")), 410));
  await pending;
  assert.equal(f.context.compareRequired, false); assert.equal(f.context.expiredSessionId, undefined);
  assert.equal(f.context.lastStatus, undefined); assert.equal(f.storage.size, 0);
});


test("alias recovery queries only the frozen resource, retains unknown input and adopts only after the original receipt", async () => {
  for (const terminal of [false, true]) {
    const f = await fixture(), c = f.context, originalDoc = c.doc;
    const operation = "original-save", reference = "weftext-node://workspace/node";
    const retained = { source: "later input Y", baseSource: "base B", basis: { sessionId: crypto.randomUUID(), baseId: crypto.randomUUID() }, reference, pending: { resource: "Shared", operationId: operation, source: "submitted X", request: { sessionId: "alice-original", baseId: "original-base", operationId: operation, source: "submitted X" } } };
    c.draft = retained;
    c.source.value = retained.source; c.source.pausedSession = true;
    c.source.checkNavigationCapacity = () => {}; c.source.flush = async () => {};
    let rebound = 0, installed = 0, acknowledged = 0;
    c.source.rebindResourceAlias = (resource: string) => { assert.equal(resource, "Alias"); rebound++; };
    c.nodeAudience = () => ({ ...c.sessionAudience(), epoch: c.requestEpoch, sessionId: c.doc.sessionId, source: c.source.value, serial: 1 });
      c.source.settlePersonalSave = (id: string, committed: boolean) => {
      assert.equal(id, operation); assert.equal(committed, true); acknowledged++;
    };
    c.source.open = (sessionId: string, resource: string, value: string) => {
      assert.equal(sessionId, "new-alias-session"); assert.equal(resource, "Alias");
      assert.equal(value, "later input Y"); assert.equal(c.personalReferences.get(resource), reference);
      c.source.value = value;
      installed++;
    };
    const requests: { path: string; data: any }[] = [];
    c.requestJson = async (path: string, data?: any) => {
      requests.push({ path, data });
      if (path === "me") return c.identity;
      if (path === "open") return { title: "Alias", resource: "Alias", sessionId: "new-alias-session", baseId: "unrelated-alias-base", source: terminal ? "submitted X" : "base B", rights: { read: true, write: true } };
      if (path === "navigation/ref") return { resource: "Alias", reference };
      if (path === "operation") { assert.deepEqual(JSON.parse(JSON.stringify(data)), { resource: "Shared", operationId: operation }); return { resource: "Shared", operationId: operation, status: terminal ? "committed" : "recoveryPending", baseId: "save-base" }; }
      throw new Error("unexpected author request: " + path);
    };
    if (terminal) {
      await c.open("Alias");
      assert.equal(c.doc.resource, "Alias");
      assert.equal(c.draft.reference, reference); assert.equal(c.stableReference.reference, reference);
      assert.equal(c.draft.source, "later input Y"); assert.equal(c.draft.baseSource, "submitted X");
      assert.equal(c.draft.pending, undefined);
      assert.equal(c.draftCache.read("Shared").pending, undefined);
      assert.equal(c.draftCache.read("Shared").source, retained.source);
      assert.equal(c.draftCache.read("Shared").baseSource, retained.pending.source);
      assert.equal(c.draft.basis, undefined, "alias recovery must not borrow the alias open's new Base");
    }
    else { await assert.rejects(c.open("Alias"), /原别名保存尚未终结/); assert.equal(c.doc, originalDoc); assert.equal(c.draft, retained); assert.equal(retained.pending.resource, "Shared"); }
    assert.equal(installed, terminal ? 1 : 0); assert.equal(rebound, terminal ? 1 : 0); assert.equal(acknowledged, terminal ? 1 : 0);
    assert.equal(c.source.value, "later input Y");
    assert.equal(requests.filter(call => call.path === "operation").length, 1);
    assert.equal(requests.some(call => ["save", "operation/settle"].includes(call.path)), false);
    assert.equal(f.calls.length, 1); assert.equal(JSON.parse(f.calls[0].options.body as string).sessionId, terminal ? "alice-original" : "new-alias-session");
  }
});

async function navigationReferenceFixture() {
  const f = await fixture(), c = f.context, original = c.doc, originalDraft = c.draft;
  const opened = { resource: "Target", title: "Target title", sessionId: crypto.randomUUID(), baseId: crypto.randomUUID(), source: "saved B 😀", rights: { read: true, write: true } };
  const reference = "weftext-node://workspace/target", started = deferred<void>(), reply = deferred<any>(), producers: any[] = [], requests: any[] = [];
  Object.assign(c.source, {
    serial: 1, authorInputId: crypto.randomUUID(), checkNavigationCapacity() {}, flush: async () => {},
    open(sessionId: string, resource: string, value: string) {
      const bound = c.personalReferences?.get(resource);
      assert.equal(bound, reference, "the first target producer must already have its stable owner");
      producers.push({ sessionId, resource, value, reference: bound }); c.source.value = value;
    },
  });
  c.nodeAudience = () => ({ ...c.sessionAudience(), epoch: c.requestEpoch, sessionId: c.doc?.sessionId, source: c.source.value, serial: c.source.serial, inputId: c.source.authorInputId });
  c.queries.authorChanged = () => {}; c.history.documentChanged = () => {}; c.knowledgeAuthorChanged = () => {};
  c.requestJson = async (path: string, data?: any, options?: { signal?: AbortSignal; policy?: string }) => {
    requests.push({ path, data, options });
    if (path === "me") return c.identity;
    if (path === "open") return opened;
    assert.equal(path, "navigation/ref"); assert.equal(data.sessionId, opened.sessionId);
    assert.equal(options?.policy, "scoped"); assert.ok(options?.signal instanceof AbortSignal);
    started.resolve(); return reply.promise;
  };
  return { ...f, original, originalDraft, opened, reference, started, reply, producers, requests };
}

test("removing a structure source checks the active or background draft, its history and its own definition reservations", async () => {
  const { context: c } = await fixture();
  for (const resource of ["Background", c.doc.resource]) {
    const update = (value: object) => {
      const owner = { source: "later Y", baseSource: "base", ...value };
      if (resource === c.doc.resource) c.draft = owner;
      else c.draftCache.write(resource, owner);
    };
    c.queries.hasPendingDefinition = (key: string, ids: string[]) => key === resource && ids.includes("reserved");
    const check = (kind: string, source = resource) => () => c.checkStructureSource({ kind, source });
    for (const kind of ["rename", "move", "trash"]) {
      update({ pending: { resource, operationId: "original", source: "submitted X" } });
      assert.throws(check(kind), new UiError(uiMessage("hostedShell.originalSaveRestoreUnverified")));
      for (const safe of ["restore", "copy", "template"]) assert.doesNotThrow(check(safe));
      assert.doesNotThrow(check(kind, "Unrelated"));
      update({});
      c.history.hasPending = (key: string) => key === resource;
      assert.throws(check(kind), new UiError(uiMessage("hostedShell.originalSaveRestoreUnverified")));
      c.history.hasPending = () => false;
      update({ definitionReservations: ["reserved"] });
      assert.throws(check(kind), new UiError(uiMessage("definitionProposal.originalCheckRequired")));
      update({ definitionReservations: [] });
      assert.doesNotThrow(check(kind));
    }
  }
});

test("only source-removing structure commands require both original-operation caches on this connection", async () => {
  const { context: c } = await fixture();
  c.queries.hasPendingDefinition = () => false;
  const check = (kind: string) => () => c.checkStructureSource({ kind, source: "Background" });
  for (const definitions of [false, true]) for (const restores of [false, true]) {
    c.structureRecovery = { definitions, restores };
    for (const kind of ["rename", "move", "trash"]) {
      if (definitions && restores) assert.doesNotThrow(check(kind));
      else assert.throws(check(kind), new UiError(uiMessage(definitions ? "hostedHistory.cacheUnavailable" : "definitionProposal.cacheUnavailable")));
    }
    for (const kind of ["create", "restore", "copy", "template"]) assert.doesNotThrow(check(kind));
    c.controls(); assert.equal(c.el("save").disabled, false);
  }
});

test("structure commit reads another tab's pending save without replacing local edits or the durable record", async () => {
  const f = await fixture(), c = f.context, audience = c.verifiedPersonalAudience;
  c.queries.hasPendingDefinition = () => false;
  const other = new PersonalInputRecovery(f.proposalBackend);
  await other.open(audience);
  const input = { id: "other-tab", owner: { kind: "body" as const, resource: "Former", reference: "weftext-node://workspace/node" },
    origin: { baseLength: 0, pieces: [{ text: "unconfirmed Y" }], detached: [], revision: 1 },
    pending: { operationId: "lost", resource: "SaveRoute", status: "unresolved" as const } };
  await other.update(audience, [input]);
  const before = structuredClone(f.proposals.get(audience));
  c.draftCache.write("Alias", { reference: input.owner.reference, source: "later", baseSource: "saved" });
  c.draftCache.write("Other", { reference: "weftext-node://workspace/different", source: "working", baseSource: "base" });
  c.stableReference = { resource: c.doc.resource, sessionId: c.doc.sessionId, reference: input.owner.reference };
  const verify = (source: string, kind = "rename") => c.verifyStructureSource({ source, kind });
  for (const source of ["Former", "SaveRoute", "Alias", "Shared", "Unknown"]) {
    assert.doesNotThrow(() => c.checkStructureSource({ source, kind: "rename" }));
    await assert.rejects(verify(source), new UiError(uiMessage("hostedShell.originalSaveRestoreUnverified")));
  }
  await verify("Other"); await verify("SaveRoute", "restore");
  assert.equal(c.source.value, "unsaved draft");
  assert.deepEqual(c.personalInputs.list(audience), []);
  assert.deepEqual(f.proposals.get(audience), before);
  await other.settle(audience, other.list(audience)[0], "committed");
  await verify("SaveRoute");
});

test("a durable structure check cannot outlive refresh, actor change, later typing, or another local pending request", async () => {
  for (const change of ["refresh", "actor", "generation", "typing", "pending", "unreadable"]) {
    const f = await fixture(), c = f.context, read = deferred<void>();
    c.queries.hasPendingDefinition = () => false;
    f.proposalBackend.read = async () => { await read.promise; if (change === "unreadable") throw new Error("offline"); return undefined; };
    const intent = { source: "Shared", kind: "move" };
    const verifying = c.verifyStructureSource(intent);
    if (change === "refresh") c.structureRecovery = { ...c.structureRecovery };
    if (change === "actor") c.identity = { ...c.identity, actor: "bob" };
    if (change === "generation") c.identity = { ...c.identity, generation: c.identity.generation + 1 };
    if (change === "typing") c.source.authorInputId = crypto.randomUUID();
    if (change === "pending") c.draft.pending = { operationId: "new", resource: intent.source, source: "new pending" };
    read.resolve();
    await assert.rejects(verifying);
    if (change === "pending") assert.equal(c.draft.pending.operationId, "new");
  }
});

test("a late move settles only the verified original request and keeps unrelated saves on the same input", async () => {
  for (const terminal of ["committed", "resolved", "cancelled"] as const) for (const replace of [false, true]) {
    const f = await navigationReferenceFixture(), c = f.context, reference = f.reference;
    const operationId = crypto.randomUUID(), resource = "A";
    const original = { inputId: crypto.randomUUID(), reference, source: "later Y", baseSource: "base",
      pending: { operationId, resource, source: "submitted X", request: { operationId, source: "submitted X" } } };
    const nextId = crypto.randomUUID();
    const independent = { ...original, pending: { ...original.pending, operationId: nextId,
      request: { ...original.pending.request, operationId: nextId } } };
    c.draftCache.write(resource, original);
    c.draftCache.rememberMove(reference, resource, f.opened.resource, "out");
    c.source.pausedAlias = () => ({ resource, inputId: original.inputId, source: original.source });
    c.source.rebindResourceAlias = () => { c.source.pausedAlias = () => undefined; };
    c.source.settlePersonalSave = () => { if (replace) c.draftCache.write(resource, independent); };
    const request = c.requestJson;
    c.requestJson = (path: string, data: any, options: any) => {
      if (path !== "operation") return request(path, data, options);
      assert.deepEqual(data, { resource, operationId });
      return { resource, operationId, status: terminal, baseId: "committed-base" };
    };
    Object.assign(f.opened, { recoveredDraft: "server version" });
    const attempt = c.open(f.opened.resource);
    await f.started.promise;
    f.reply.resolve({ resource: f.opened.resource, reference });
    await attempt;
    assert.equal(c.draft.pending, undefined);
    const newer = { ...c.draft, inputId: crypto.randomUUID(), source: "newer Z" };
    c.draftCache.write(f.opened.resource, newer);
    c.draftCache.rememberMove(reference, f.opened.resource, resource, "back");
    Object.assign(c.source, { pausedSession: true, value: newer.source, authorInputId: newer.inputId });
    c.draft = newer;
    const reopen = () => c.draftForOpen({ resource, source: "saved" }, reference, c.draftCache.read(resource));
    if (replace) {
      assert.deepEqual(c.draftCache.read(resource), independent);
      assert.throws(reopen, new UiError(uiMessage("hostedNavigationState.targetSaveUnverified")));
    } else {
      assert.equal(c.draftCache.read(resource).pending, undefined);
      assert.equal(c.draftCache.read(resource).baseSource, terminal === "committed" ? "submitted X" : "base");
      assert.equal(reopen().draft.source, newer.source);
      assert.equal(reopen().alias, f.opened.resource);
    }
  }
});

test("a paused alias cannot replace independent target input or a pending save via the list or a structure receipt", async () => {
  for (const viaReceipt of [false, true]) for (const conflict of ["input", "pending", "identity"] as const) {
    const f = await navigationReferenceFixture(), c = f.context;
    c.source.pausedSession = true;
    c.draft.reference = f.reference;
    const target = {
      reference: conflict === "identity" ? "weftext-node://workspace/other" : f.reference,
      source: "later target input", baseSource: f.opened.source, inputId: crypto.randomUUID(),
      ...(conflict === "pending" ? {pending: { resource: f.opened.resource, operationId: crypto.randomUUID(), source: "sent" }} : {}),
    };
    c.draftCache.write(f.opened.resource, target);
    const attempt = c.open(f.opened.resource, viaReceipt ? {
      current: () => true, expectedReference: f.reference, relocatedFrom: f.original.resource,
    } : undefined);
    await f.started.promise;
    f.reply.resolve({ resource: f.opened.resource, reference: f.reference });
    await assert.rejects(attempt, new UiError(uiMessage(conflict === "identity" ? "hostedDraftState.authorizedIdentityMismatch"
      : conflict === "pending" ? "hostedNavigationState.targetSaveUnverified" : "hostedShell.bothDraftsRetainedCompareMerge")));
    assert.equal(c.doc, f.original);
    assert.equal(c.source.value, "unsaved draft");
    assert.equal(c.draftCache.read(f.original.resource).source, c.source.value);
    assert.deepEqual(c.draftCache.read(f.opened.resource), target);
    assert.deepEqual(f.producers, []);
    assert.equal(f.calls.length, 1);
    assert.equal(JSON.parse(f.calls[0].options.body as string).sessionId, f.opened.sessionId);
  }
});

test("a paused background author can replace only a verified unedited projection, never an independent draft or save", async () => {
  for (const scenario of ["projection", "new author", "pending", "stale owner"] as const) {
    const f = await navigationReferenceFixture(), c = f.context;
    const inputId = crypto.randomUUID(), viewInputId = crypto.randomUUID();
    const original = { inputId, reference: f.reference, source: "paused input", baseSource: "original basis" };
    const target = {
      reference: f.reference, source: f.opened.source, baseSource: f.opened.source, viewInputId,
      inputId: scenario === "new author" ? crypto.randomUUID() : viewInputId,
      ...(scenario === "pending" ? { pending: { resource: f.opened.resource, operationId: crypto.randomUUID(), source: "sent" } } : {}),
    };
    c.draftCache.write("Old", original);
    c.draftCache.write(f.opened.resource, target);
    c.source.pausedAlias = () => ({ resource: "Old", source: original.source,
      inputId: scenario === "stale owner" ? crypto.randomUUID() : inputId });
    let rebound = 0;
    c.source.rebindResourceAlias = (to: string, from: string) => {
      assert.equal(from, "Old"); assert.equal(to, f.opened.resource); rebound++;
    };
    const request = c.requestJson;
    c.requestJson = (path: string, data: any, options: any) => {
      if (path !== "draft") return request(path, data, options);
      assert.equal(data.source, original.source);
      return { status: "inputAcknowledged", evidence: "authorDraft", inputRevision: data.inputRevision };
    };
    const attempt = c.open(f.opened.resource);
    await f.started.promise;
    f.reply.resolve({ resource: f.opened.resource, reference: f.reference });
    if (scenario === "projection") {
      await attempt;
      assert.equal(rebound, 1);
      assert.equal(c.doc, f.opened);
      assert.equal(c.source.value, original.source);
      assert.equal(c.draftCache.read(f.opened.resource).inputId, inputId);
    } else {
      await assert.rejects(attempt, UiError);
      assert.equal(rebound, 0);
      assert.equal(c.doc, f.original);
      assert.deepEqual(c.draftCache.read(f.opened.resource), target);
    }
    assert.deepEqual(c.draftCache.read("Old"), original);
  }
});

test("a durable move follows later input back to a previously consumed name without overwriting an independent draft or pending save", async () => {
  const { context: c, reference } = await navigationReferenceFixture();
  const old = { reference, inputId: crypto.randomUUID(), source: "paused F", baseSource: "original basis" };
  c.draftCache.write("Old", old);
  c.draftCache.rememberMove(reference, "Old", "New", "out");
  const select = (resource: string) => c.draftForOpen({ resource, source: "saved", recoveredDraft: "earlier E" }, reference, c.draftCache.read(resource));
  const choice = select("New");
  assert.equal(choice.draft.source, old.source);
  assert.deepEqual(choice.alternatives, ["earlier E"]);
  const later = { ...choice.draft, inputId: crypto.randomUUID(), source: "newer G" };
  c.draftCache.write("New", later);
  assert.deepEqual(select("New").draft, later);
  c.draftCache.rememberMove(reference, "New", "Old", "back");
  assert.equal(select("Old").draft.source, later.source);
  for (const conflict of [
    { ...old, inputId: crypto.randomUUID() },
    { ...old, pending: { operationId: "original", resource: "Old", source: "frozen" } },
  ]) {
    c.draftCache.write("Old", conflict);
    assert.deepEqual(select("Old").draft, conflict);
    assert.deepEqual(select("Old").alternatives, [later.source, "earlier E"]);
  }
});

test("a multi-hop return adopts the exact ancestor after intermediate edits and skipped names", async () => {
  for (const live of [false, true]) for (const skip of [false, true]) {
    const f = await navigationReferenceFixture(), c = f.context, reference = f.reference;
    const put = (resource: string, draft: any) => c.draftCache.write(resource, draft);
    const select = (resource: string) => c.draftForOpen({ resource, source: "saved", recoveredDraft: "independent server" },
      reference, c.draftCache.read(resource));
    const move = (from: string, to: string) => c.draftCache.rememberMove(reference, from, to, from + "-" + to);
    const first = { reference, source: "F", baseSource: "base", inputId: crypto.randomUUID() };
    put("A", first);
    move("A", "B");
    put("B", { ...select("B").draft, inputId: crypto.randomUUID(), source: "intermediate edit" });
    if (skip) { move("B", "Skipped"); move("Skipped", "C"); }
    else move("B", "C");
    const latest = { ...select("C").draft, inputId: crypto.randomUUID(), source: "G" };
    put("C", latest);
    move("C", "A");
    if (live) {
      c.source.pausedSession = true; c.doc.resource = "C";
      c.draft = latest; c.source.value = latest.source; c.source.authorInputId = latest.inputId;
    }
    const choice = select("A");
    assert.equal(choice.draft.source, "G");
    assert.equal(choice.draft.inputId, latest.inputId);
    assert.equal(choice.alias, live ? "C" : undefined);
    assert.deepEqual(choice.alternatives, ["independent server"]);
    // A delayed first receipt cannot rewind this cycle, even at the same name.
    move("A", "B");
    assert.equal(select("A").draft.source, "G");
    for (const independent of [{ ...first, inputId: crypto.randomUUID() },
      { ...first, pending: { operationId: "original", resource: "A", source: "submitted" } }]) {
      put("A", independent);
      if (live) assert.throws(() => select("A"), UiError);
      else assert.deepEqual(select("A").draft, independent);
      assert.deepEqual(c.draftCache.read("A"), independent);
    }
  }
});

test("independent unadopted inputs survive further moves and reload without resurrecting consumed snapshots", async () => {
  const f = await navigationReferenceFixture(), { context: c, reference } = f;
  const draft = (source: string) => ({ reference, source, inputId: crypto.randomUUID(), baseSource: "base" });
  const old = draft("paused F"), independent = draft("separate G");
  const select = (resource: string) => c.draftForOpen({ resource, source: "saved", recoveredDraft: "server" },
    reference, c.draftCache.read(resource));
  c.draftCache.write("A", old);
  c.draftCache.write("B", independent);
  c.draftCache.rememberMove(reference, "A", "B", "op1");
  c.draftCache.rememberMove(reference, "B", "C", "op2");
  c.draftCache.clearMemory();
  Object.assign(f.opened, { resource: "C", recoveredDraft: "server" });
  const attempt = c.open("C");
  await f.started.promise;
  f.reply.resolve({ resource: "C", reference });
  await attempt;
  assert.equal(c.source.value, independent.source);
  assert.deepEqual(c.alternatives, [old.source, "server"]);
  const current = { ...c.draft, ...draft("C updated") };
  c.draftCache.write("C", current);
  assert.deepEqual(select("C").alternatives, [old.source, "server"]);
  c.draftCache.rememberMove(reference, "C", "D", "op3");
  const pending = { ...draft("D later"), pending: { resource: "D", operationId: "unresolved", source: "D proposed" } };
  c.draftCache.write("D", pending);
  c.draftCache.rememberMove(reference, "D", "E", "op4");
  assert.equal(select("E").draft.source, current.source);
  const versions = [pending.source, pending.pending.source, old.source, "server"];
  assert.deepEqual(select("E").alternatives, versions);
  c.draftCache.write("E", select("E").draft);
  c.draftCache.clearMemory();
  assert.deepEqual(select("E").alternatives, versions);
  assert.deepEqual(c.draftCache.read("D"), pending);
  assert.deepEqual(c.draftCache.read("A"), old);
  assert.deepEqual(c.draftCache.read("B"), independent);
});

test("a reused intermediate slot belonging to another node never captures or drops the moving writer", async () => {
  const { context: c, reference } = await navigationReferenceFixture();
  const other = { reference: "weftext-node://workspace/foreign", source: "X", inputId: crypto.randomUUID(), baseSource: "base" };
  const own = { reference, source: "Y", inputId: crypto.randomUUID(), baseSource: "base" };
  const select = (resource: string, ref = reference) => c.draftForOpen({ resource, source: "saved" }, ref, c.draftCache.read(resource));
  c.draftCache.write("B", other);
  c.draftCache.rememberMove(other.reference, "B", "D", "move-x");
  c.draftCache.write("A", own);
  c.draftCache.rememberMove(reference, "A", "B", "move-y");
  c.draftCache.write("A", { ...own, inputId: crypto.randomUUID(), source: "paused F" });
  assert.throws(() => select("B"), new UiError(uiMessage("hostedDraftState.authorizedIdentityMismatch")));
  c.draftCache.rememberMove(reference, "B", "C", "move-y-again");
  c.draftCache.clearMemory();
  assert.equal(select("C").draft?.source, "paused F");
  assert.deepEqual(select("C").alternatives, []);
  assert.equal(select("D", other.reference).draft.source, other.source);
  assert.deepEqual(c.draftCache.read("B"), other);
});

test("an independent target keeps both the moved draft and separate server recovery available", async () => {
  const f = await navigationReferenceFixture(), c = f.context;
  const draft = (source: string) => ({ reference: f.reference, inputId: crypto.randomUUID(), source, baseSource: "base" });
  c.draftCache.write("Former", draft("moved"));
  c.draftCache.rememberMove(f.reference, "Former", f.opened.resource, "move");
  c.draftCache.write(f.opened.resource, draft("independent"));
  Object.assign(f.opened, { recoveredDraft: "server" });
  const attempt = c.open(f.opened.resource);
  await f.started.promise;
  f.reply.resolve({ resource: f.opened.resource, reference: f.reference });
  await attempt;
  assert.equal(c.source.value, "independent");
  assert.deepEqual(c.alternatives, ["moved", "server"]);
  assert.equal(c.compareRequired, true);
  assert.equal(f.requests.some(({ path }) => path === "draft"), false);
});

test("a move with independent server recovery exposes both texts without uploading the former name over it", async () => {
  for (const paused of [false, true]) {
    const f = await navigationReferenceFixture(), c = f.context;
    const original = { inputId: c.source.authorInputId, source: c.source.value, baseSource: "prior", reference: f.reference };
    c.source.pausedSession = paused;
    c.source.rebindResourceAlias = () => {};
    const from = paused ? f.original.resource : "Former";
    if (paused) c.draft = original;
    c.draftCache.write(from, original);
    c.ensureMove = (resource: string, reference: string) => {
      assert.equal(resource, f.opened.resource);
      assert.equal(reference, f.reference);
      c.draftCache.rememberMove(reference, from, resource, "move");
    };
    Object.assign(f.opened, { recoveredDraft: "independent input" });
    const attempt = c.open(f.opened.resource, { current: () => true, expectedReference: f.reference, relocatedFrom: from });
    await f.started.promise;
    f.reply.resolve({ resource: f.opened.resource, reference: f.reference });
    await attempt;
    assert.equal(c.source.value, original.source);
    assert.deepEqual(c.alternatives, ["independent input"]);
    assert.equal(c.compareRequired, true);
    assert.equal(f.requests.some(({ path }) => path === "draft"), false);
    assert.equal(c.draftCache.read(f.opened.resource).adoptedMove.operationId, "move");
  }
});

test("a structure receipt never sends an old unedited projection over a newer saved source", async () => {
  const f = await navigationReferenceFixture(), c = f.context;
  const id = crypto.randomUUID();
  c.draftCache.write("Old", {
    reference: f.reference, inputId: id, viewInputId: id, source: "old saved", baseSource: "old saved",
  });
  const attempt = c.open(f.opened.resource, { current: () => true, expectedReference: f.reference, relocatedFrom: "Old" });
  await f.started.promise;
  f.reply.resolve({ resource: f.opened.resource, reference: f.reference });
  await attempt;
  assert.equal(c.doc, f.opened);
  assert.equal(c.source.value, f.opened.source);
  assert.equal(c.draftCache.read(f.opened.resource).source, f.opened.source);
  assert.equal(c.draftCache.read("Old").source, "old saved");
  assert.equal(f.requests.some(({ path }) => path === "draft"), false);
  assert.equal(f.calls.length, 1);
  assert.equal(JSON.parse(f.calls[0].options.body as string).sessionId, f.original.sessionId);
});

test("a stable link rejects a reassigned resource before installing the new document", async () => {
  for (const matches of [false, true]) {
    const f = await navigationReferenceFixture(), c = f.context, input = c.source.authorInputId;
    let installed = false;
    const pending = c.open(f.opened.resource, { current: () => true, expectedReference: f.reference, opened: () => { installed = true; } });
    await f.started.promise;
    f.reply.resolve({ resource: f.opened.resource, reference: matches ? f.reference : "weftext-node://workspace/reassigned" });
    if (matches) await pending;
    else {
      await assert.rejects(pending, /暂存目标与获权对象不符/);
      assert.equal(c.draft, f.originalDraft);
      assert.equal(c.source.value, "unsaved draft");
      assert.equal(c.source.authorInputId, input);
      assert.equal(c.draftCache.read(f.opened.resource), undefined);
    }
    assert.equal(installed, matches);
    assert.equal(c.doc, matches ? f.opened : f.original);
    assert.equal(f.producers.length, matches ? 1 : 0);
    assert.equal(f.calls.length, 1);
    assert.equal(JSON.parse(f.calls[0].options.body as string).sessionId, matches ? f.original.sessionId : f.opened.sessionId);
  }
});

test("a direct visual switch accepts exact writebacks but never advances a stale navigation", async () => {
  for (const change of ["writeback", "multiple", "reopen", "later text", "ABA", "another navigation", "session", "authorization", "paused", "source mode", "link", "no writeback", "no new input ID"] as const) {
    const f = await navigationReferenceFixture(), c = f.context;
    if (change === "reopen") f.opened.resource = f.original.resource;
    const audience = c.nodeAudience;
    c.nodeAudience = () => ({ ...audience(), navigation: c.navigationVersion });
    c.source.viewMode = change === "source mode" ? "source" : "write";
    c.source.inputRevision = 2;
    c.source.value = "甲x\\u{20}乙y";
    const settledId = crypto.randomUUID();
    c.source.flush = async () => {
      if (change !== "no writeback") c.source.serial++;
      if (change !== "no new input ID") c.source.authorInputId = settledId;
      c.navigationVersion++;
      if (change !== "writeback" && change !== "reopen") c.source.value = "甲x 乙y";
      if (change === "multiple") { c.source.serial++; c.navigationVersion += 2; }
      if (change === "later text") { c.source.value += "!"; c.source.inputRevision++; }
      if (change === "ABA") { c.source.inputRevision += 2; c.navigationVersion += 2; }
      if (change === "another navigation") c.clearNodeNavigation();
      if (change === "session") c.doc.sessionId = crypto.randomUUID();
      if (change === "authorization") c.authorizationEpoch++;
      if (change === "paused") c.source.pausedSession = true;
    };
    f.reply.resolve({ resource: f.opened.resource, reference: f.reference });
    await c.open(f.opened.resource, change === "link" ? { current: () => true } : undefined);
    if (change === "writeback" || change === "multiple" || change === "reopen") {
      assert.equal(c.doc, f.opened);
      assert.equal(c.draftCache.read(f.original.resource).inputId, settledId);
      assert.equal(c.draftCache.read(f.original.resource).source, change === "multiple" ? "甲x 乙y" : "甲x\\u{20}乙y");
      assert.equal(f.producers.length, 1);
    } else {
      assert.equal(c.doc, f.original, change);
      assert.deepEqual(f.requests, [], change);
      assert.deepEqual(f.producers, [], change);
    }
  }
});

test("an inspector edit during an ordinary open retires the staged session without changing the writer", async () => {
  for (const mode of ["source", "styled", "write", "read"]) {
    const f = await navigationReferenceFixture(), c = f.context;
    c.source.viewMode = mode;
    const attempt = c.open(f.opened.resource);
    await f.started.promise;
    c.navigationIntent++;
    f.reply.resolve({resource:f.opened.resource, reference:f.reference});
    await attempt;
    assert.equal(c.doc, f.original, mode);
    assert.equal(c.draft, f.originalDraft);
    assert.deepEqual(f.producers, []);
    assert.equal(f.calls.length, 1);
    assert.equal(JSON.parse(f.calls[0].options.body as string).sessionId, f.opened.sessionId);
  }
});

test("a delayed staged reference keeps A's exact Draft and Undo owner until the first B producer has a stable identity", async () => {
  const f = await navigationReferenceFixture(), c = f.context, pending = c.open(f.opened.resource);
  await f.started.promise;
  assert.equal(c.doc, f.original); assert.equal(c.draft, f.originalDraft); assert.equal(c.source.value, "unsaved draft");
  assert.deepEqual(f.producers, []); assert.equal(c.personalReferences?.has(f.opened.resource) ?? false, false); assert.equal(f.calls.length, 0);
  assert.equal(c.draftCache.read(f.opened.resource), undefined);
  f.reply.resolve({ resource: f.opened.resource, reference: f.reference }); await pending;
  assert.equal(c.doc, f.opened); assert.equal(c.draft.reference, f.reference); assert.equal(c.source.value, f.opened.source);
  assert.equal(f.nodes.get("copy-reference").disabled, false, "publishing the qualified target must enable the original copy-reference entry synchronously");
  assert.deepEqual(f.producers, [{ sessionId: f.opened.sessionId, resource: f.opened.resource, value: f.opened.source, reference: f.reference }]);
  assert.equal(f.calls.length, 1); assert.equal(JSON.parse(f.calls[0].options.body as string).sessionId, f.original.sessionId);
  assert.equal((f.calls[0].options.headers as Record<string, string>).Authorization, "Bearer alice-credential");
});

test("installing a target at the retained-editor capacity leaves every current owner and reference unchanged", async () => {
  const f = await navigationReferenceFixture(), c = f.context, epoch = c.requestEpoch, inputId = c.source.authorInputId;
  c.source.checkNavigationCapacity = (resource: string) => { assert.equal(resource, f.opened.resource); throw new Error("retained editor capacity"); };
  assert.throws(() => c.installDocument(f.opened, hostedDocumentDraft(f.opened), f.reference), /retained editor capacity/);
  assert.equal(c.doc, f.original); assert.equal(c.draft, f.originalDraft); assert.equal(c.source.value, "unsaved draft"); assert.equal(c.source.authorInputId, inputId); assert.equal(c.requestEpoch, epoch);
  assert.equal(c.personalReferences?.size ?? 0, 0); assert.equal(c.stableReference, undefined); assert.deepEqual(f.producers, []); assert.equal(f.calls.length, 0);
  assert.equal(c.draftCache.read(f.opened.resource), undefined);
});

test("late target references cannot install over a different actor or over newer input in A", async () => {
  for (const changed of ["actor", "source"] as const) {
    const f = await navigationReferenceFixture(), c = f.context, pending = c.open(f.opened.resource);
    await f.started.promise;
    let expectedDoc = f.original;
    if (changed === "actor") {
      expectedDoc = { sessionId: "bob-current", resource: "Other", rights: { read: true, write: true } };
      c.doc = expectedDoc; c.token = "bob-credential"; c.identity = { actor: "bob", deployment: "space", generation: 1 }; c.authorizationEpoch++; c.requestEpoch++;
    } else { c.source.value = "newer A input 😀"; c.source.serial++; }
    f.reply.resolve({ resource: f.opened.resource, reference: f.reference }); await pending;
    assert.equal(c.doc, expectedDoc); assert.equal(c.draft, f.originalDraft); assert.deepEqual(f.producers, []);
    assert.equal(c.source.value, changed === "source" ? "newer A input 😀" : "unsaved draft");
    assert.equal(c.personalReferences?.has(f.opened.resource) ?? false, false); assert.equal(c.draftCache.read(f.opened.resource), undefined);
    assert.equal(f.calls.length, 1); assert.equal(JSON.parse(f.calls[0].options.body as string).sessionId, f.opened.sessionId);
    assert.equal((f.calls[0].options.headers as Record<string, string>).Authorization, "Bearer alice-credential");
    assert.equal(c.token, changed === "actor" ? "bob-credential" : "alice-credential");
  }
});

test("failed or malformed staged references preserve A and close B using its original actor", async () => {
  for (const failure of ["network", "resource", "reference"] as const) {
    const f = await navigationReferenceFixture(), c = f.context, pending = c.open(f.opened.resource), rejected = assert.rejects(pending);
    await f.started.promise;
    if (failure === "network") f.reply.reject(new Error("reference unavailable"));
    else f.reply.resolve({ resource: failure === "resource" ? "unrelated" : f.opened.resource, reference: failure === "reference" ? "https://untrusted/node" : f.reference });
    await rejected;
    assert.equal(c.doc, f.original); assert.equal(c.draft, f.originalDraft); assert.equal(c.source.value, "unsaved draft"); assert.deepEqual(f.producers, []);
    assert.equal(c.personalReferences?.has(f.opened.resource) ?? false, false); assert.equal(c.draftCache.read(f.opened.resource), undefined);
    assert.equal(f.calls.length, 1); assert.equal(JSON.parse(f.calls[0].options.body as string).sessionId, f.opened.sessionId);
    assert.equal((f.calls[0].options.headers as Record<string, string>).Authorization, "Bearer alice-credential");
  }
});

test("a late writer veto cannot durably adopt a move before the paused writer finishes", async () => {
  const f = await navigationReferenceFixture(), c = f.context, from = f.original.resource;
  c.source.pausedSession = true;
  c.source.rebindResourceAlias = () => {};
  c.draft.reference = f.reference;
  c.draft.inputId = c.source.authorInputId;
  c.draftCache.write(from, c.draft);
  c.draftCache.rememberMove(f.reference, from, f.opened.resource, "move");
  const bind = c.source.personalInputReference;
  const first = c.open(f.opened.resource);
  await f.started.promise;
  c.source.personalInputReference = () => { throw new Error("still composing"); };
  f.reply.resolve({ resource: f.opened.resource, reference: f.reference });
  await assert.rejects(first, /still composing/);
  assert.equal(c.doc, f.original);
  assert.equal(c.draftCache.read(f.opened.resource), undefined);
  assert.equal(f.producers.length, 0);
  c.source.personalInputReference = bind;
  c.source.authorInputId = crypto.randomUUID();
  c.source.value += "末";
  await c.retain();
  const latest = c.source.value;
  await c.open(f.opened.resource);
  assert.equal(c.source.value, latest);
  assert.equal(c.draftCache.read(f.opened.resource).source, latest);
  assert.equal(c.draftCache.read(f.opened.resource).adoptedMove.operationId, "move");
});

test("target cache failure precedes any producer or alias change on direct installs", async () => {
  for (const alias of [undefined, "Shared"]) {
    const f = await navigationReferenceFixture(), c = f.context, epoch = c.requestEpoch;
    let rebound = false, writes = 0;
    c.source.rebindResourceAlias = () => { rebound = true; };
    c.draftCache.write = (resource: string) => {
      assert.equal(resource, f.opened.resource);
      writes++;
      throw new Error("quota");
    };
    assert.throws(() => c.installDocument(f.opened, hostedDocumentDraft(f.opened), f.reference, false, alias));
    assert.equal(writes, 1);
    assert.equal(rebound, false);
    assert.equal(c.doc, f.original); assert.equal(c.draft, f.originalDraft);
    assert.equal(c.requestEpoch, epoch); assert.equal(c.personalReferences?.size ?? 0, 0);
    assert.deepEqual(f.producers, []);
  }
});

test("a final retention failure after target qualification does not publish B or replace A's producer", async () => {
  const f = await navigationReferenceFixture(), c = f.context, write = c.draftCache.write.bind(c.draftCache);
  let qualified = false;
  c.draftCache.write = (resource: string, draft: unknown) => {
    if (qualified && resource === f.original.resource) throw new Error("final retention failed");
    return write(resource, draft);
  };
  const pending = c.open(f.opened.resource), rejected = assert.rejects(pending, /final retention failed/);
  await f.started.promise; qualified = true; f.reply.resolve({ resource: f.opened.resource, reference: f.reference }); await rejected;
  assert.equal(c.doc, f.original); assert.equal(c.draft, f.originalDraft); assert.equal(c.source.value, "unsaved draft"); assert.deepEqual(f.producers, []);
  assert.equal(c.personalReferences?.has(f.opened.resource) ?? false, false); assert.equal(c.draftCache.read(f.opened.resource), undefined);
  assert.equal(f.calls.length, 1); assert.equal(JSON.parse(f.calls[0].options.body as string).sessionId, f.opened.sessionId);
  assert.equal((f.calls[0].options.headers as Record<string, string>).Authorization, "Bearer alice-credential");
});

test("an acknowledged target keeps a failed close handle until the original credential confirms expiry", async()=>{
 const f=await fixture();const previous={...f.context.doc};const target={...previous,sessionId:"target",baseId:"base",source:"B"};
 Object.assign(f.context,{doc:target,draft:{source:"Y",baseSource:"B",basis:{sessionId:"target",baseId:"base"}},source:{value:"Y",serial:1,authorInputId:crypto.randomUUID()},requestJson:async(_path:string,wire:any)=>({status:"inputAcknowledged",evidence:"authorDraft",inputRevision:wire.inputRevision})});
 f.context.queueHostedWriterRetirement(previous,target);let closed=0;
 f.context.fetch=async(_path:string,options:any)=>{closed++;assert.equal(options.headers.Authorization,"Bearer alice-credential");return {ok:false,status:closed===1?500:410,arrayBuffer:async()=>new ArrayBuffer(0)};};
 await assert.rejects(f.context.persistHostedDraft(target));assert.ok(f.context.hostedWriterRetirements.has(previous.sessionId));assert.equal(f.context.source.value,"Y");
 await f.context.persistHostedDraft(target);assert.equal(closed,2);assert.equal(f.context.hostedWriterRetirements.size,0);
});
test("departure retains both writers across a failed target ACK and retries only with their original actor",async()=>{
 const f=await fixture();const previous={...f.context.doc};const target={...previous,sessionId:"target",baseId:"base",source:"B"};
 Object.assign(f.context,{doc:target,draft:{source:"Y",baseSource:"B",basis:{sessionId:"target",baseId:"base"}},source:{value:"Y",serial:1,authorInputId:crypto.randomUUID()}});
 f.context.queueHostedWriterRetirement(previous,target);let accept=false;const calls:string[]=[];
 f.context.fetch=async(path:string,options:any)=>{assert.equal(options.headers.Authorization,"Bearer alice-credential");calls.push(path);return {ok:accept,status:accept?200:500,json:async()=>path.endsWith("/draft")?{status:"inputAcknowledged",evidence:"authorDraft",inputRevision:JSON.parse(options.body).inputRevision}:{closed:true},arrayBuffer:async()=>new ArrayBuffer(0)};};
 f.context.releaseViewSessions();await f.context.retryHostedRetirements();assert.equal(calls.some(path=>path.endsWith("/close")),false);assert.equal(f.context.hostedWriterRetirements.size,2);
 f.context.token="bob-credential";f.context.identity={actor:"bob",generation:1,deployment:"space"};accept=true;await f.context.retryHostedRetirements();
 assert.equal(f.context.hostedWriterRetirements.size,0);assert.equal(calls.filter(path=>path.endsWith("/close")).length,2);assert.equal(f.context.token,"bob-credential");
});

test("ordinary navigation cannot close a target before its dependent writer's cut is confirmed",async()=>{
 const f=await fixture(),c=f.context,previous={...c.doc},target={...previous,sessionId:"target",baseId:"base",source:"B"};
 Object.assign(c,{doc:target,draft:{source:"Y",baseSource:"B",basis:{sessionId:"target",baseId:"base"}},source:{value:"Y",serial:1,authorInputId:crypto.randomUUID()}});
 c.queueHostedWriterRetirement(previous,target);const audience=c.sessionAudience();let accept=false;const effects:string[]=[];
 c.requestJson=async()=>{throw new Error("original Draft reply unavailable");};
 await assert.rejects(c.persistHostedDraft(target));
 c.fetch=async(path:string,options:any)=>{effects.push(path);assert.equal(options.headers.Authorization,"Bearer alice-credential");return {ok:accept,status:accept?200:500,json:async()=>path.endsWith("/draft")?{status:"inputAcknowledged",evidence:"authorDraft",inputRevision:JSON.parse(options.body).inputRevision}:{closed:true},arrayBuffer:async()=>new ArrayBuffer(0)};};
 c.doc={sessionId:"next-note"};c.token="bob-credential";
 await assert.rejects(c.closeOwnedSession(target.sessionId,audience));
 assert.equal(effects.some(path=>path.endsWith("/close")),false);assert.equal(c.hostedWriterRetirements.size,2);
 accept=true;await c.closeOwnedSession(target.sessionId,audience);await c.retryHostedRetirements();
 assert.equal(c.hostedWriterRetirements.size,0);assert.equal(effects.filter(path=>path.endsWith("/close")).length,2);
});

test("explicit comparison installs only its frozen known basis before the next actual ACK",async()=>{
 for(const aba of [false,true]){
  const f=await fixture(),c=f.context,selected=c.doc,inputId=crypto.randomUUID();selected.baseId="confirmed-base";selected.source="saved B";
  c.draft={source:"unknown Y",baseSource:"old B",inputId};c.source.value="unknown Y";c.source.serial=0;c.source.authorInputId=inputId;c.source.flush=async()=>{};
  c.knowledgeAuthorChanged=()=>{};c.retain=()=>{};c.compareRequired=true;
  let finish!:()=>void;const sent=new Promise<void>(resolve=>{finish=resolve;});let release!:(value:unknown)=>void;
  c.requestJson=async(path:string,wire:any)=>{if(path==="draft/resolve"){finish();return new Promise(resolve=>{release=resolve;});}
   assert.equal(path,"draft");assert.equal(wire.baseId,"confirmed-base");assert.equal("retainedBaseSource"in wire,false);
   return {status:"inputAcknowledged",evidence:"authorDraft",inputRevision:wire.inputRevision};};
  const confirmation=c.confirmDraftBasis();await sent;if(aba)c.source.authorInputId=crypto.randomUUID();release({status:"draftRebased"});
  if(aba){await assert.rejects(confirmation);assert.equal(c.draft.basis,undefined);assert.equal(c.compareRequired,true);}
  else {await confirmation;assert.equal(c.draft.basis.sessionId,selected.sessionId);assert.equal(c.draft.basis.baseId,selected.baseId);assert.equal(c.compareRequired,false);await c.persistHostedDraft(selected);}
 }
});

test("history comparison needs a qualified reread only when the comparison came from another session", async () => {
  for (const independent of [false, true]) {
    const f = await fixture(), c = f.context, original = c.doc;
    Object.assign(original, { sessionId: crypto.randomUUID(), baseId: crypto.randomUUID(), source: "original saved C" });
    const restoredSource = "restored saved A", observedSource = independent ? "independently saved F" : restoredSource;
    const observed = { ...original, sessionId: independent ? crypto.randomUUID() : original.sessionId, baseId: crypto.randomUUID(), source: observedSource };
    const pendingRef = deferred<void>(), releasedRef = deferred<void>(), reopened: typeof observed[] = [];
    const source = c.source;
    Object.assign(source, {
      value: "retained input E", serial: 2, authorInputId: crypto.randomUUID(),
      flush: async () => {}, checkNavigationCapacity() {},
      open(_sessionId: string, _resource: string, value: string) { this.value = value; },
      applyHistorySource() { assert.fail("a dirty restore keeps the original author buffer"); },
    });
    c.draft = { source: source.value, baseSource: original.source, basis: { sessionId: original.sessionId, baseId: original.baseId }, inputId: source.authorInputId };
    const record = {
      request: { resource: original.resource, operationId: "original-restore" },
      basis: { sessionId: original.sessionId, baseId: original.baseId, source: source.value, baseSource: original.source,
        inputId: source.authorInputId, serial: source.serial, dirty: true, path: `resource:${original.resource}`, nodeId: "node", workspaceId: "workspace", root: "" },
      status: { status: "committed", resultStatus: "available", resultBasis: independent ? "superseded" : "current",
        currentRevision: independent ? "later-version" : "restore-version", result: { source: restoredSource, receipt: { revisionId: "restore-version" } } },
    };
    const reference = "weftext-node://workspace/node", requests: { path: string; body: any }[] = [];
    c.history.installStatus = () => record.status;
    c.history.documentChanged = () => {};
    c.knowledgeAuthorChanged = () => {};
    c.queries.authorChanged = () => {};
    c.queries.refreshCatalog = async () => {};
      c.nodeAudience = () => ({ ...c.sessionAudience(), epoch: c.requestEpoch, sessionId: c.doc?.sessionId, source: source.value, serial: source.serial });
      c.requestJson = async (path: string, body: any) => {
      requests.push({ path, body });
      if (path === "me") return c.identity;
      if (path === "open") {
        if (body.sessionId) return observed;
        const qualified = { ...observed, sessionId: crypto.randomUUID(), baseId: crypto.randomUUID() };
        reopened.push(qualified);
        return qualified;
      }
      if (path === "navigation/ref") {
        if (body.sessionId === reopened[0]?.sessionId) {
          pendingRef.resolve();
          await releasedRef.promise;
        }
        return { resource: original.resource, reference };
      }
      if (path === "history/status") return record.status;
      if (path === "draft") return { status: "inputAcknowledged", evidence: "authorDraft", inputRevision: body.inputRevision };
      assert.equal(path, "draft/resolve");
      return { status: "draftRebased" };
    };
    assert.equal(await c.acknowledgeHistory(record), "superseded");
    assert.equal(c.doc, independent ? original : observed);
    assert.equal(f.nodes.get("current").textContent, observedSource);
    assert.equal(f.nodes.get("save").disabled, true);
    assert.equal(f.nodes.get("rebase").disabled, independent);
    assert.equal(f.nodes.get("comparison-reread").hidden, !independent);
    assert.equal(c.draft.baseSource, original.source);

    if (independent) {
      await assert.rejects(c.confirmDraftBasis(), /重新读取与核对/);
      assert.equal(requests.some(request => request.path === "draft/resolve"), false);
      const lateReread = c.rereadDraftComparison();
      await pendingRef.promise;
      source.value = "later input F while rereading";
      source.serial++;
      source.authorInputId = crypto.randomUUID();
      await c.retain();
      releasedRef.resolve();
      await lateReread;
      assert.equal(c.doc, original);
      assert.equal(f.nodes.get("rebase").disabled, true);
      assert.equal(f.nodes.get("comparison-reread").disabled, false);
      assert.equal(c.draftCache.read(original.resource).source, source.value);
      await c.rereadDraftComparison();
      assert.equal(c.doc, reopened[1]);
      assert.equal(f.nodes.get("comparison-reread").hidden, true);
      assert.equal(f.nodes.get("rebase").disabled, false);
      assert.equal(f.nodes.get("current").textContent, observedSource);
      assert.equal(c.draft.baseSource, original.source);
      assert.equal(c.draft.source, "later input F while rereading");
    }
    const confirming = c.doc, latestInput = source.value;
    await c.confirmDraftBasis();
    assert.deepEqual(JSON.parse(JSON.stringify(requests.filter(request => request.path === "draft/resolve").map(request => request.body))),
      [{ sessionId: confirming.sessionId, source: latestInput }]);
    assert.equal(c.draft.baseSource, observedSource);
    assert.equal(c.draft.basis.baseId, confirming.baseId);
    assert.equal(c.compareRequired, false);
  }
});

test("a late comparison confirmation cannot clear a newer independent comparison", async () => {
  for (const phase of ["flush", "response"] as const) {
    const f = await fixture(), c = f.context, selected = c.doc;
    const started = deferred<void>(), released = deferred<void>();
    const hold = () => { started.resolve(); return released.promise; };
    Object.assign(c.source, { value: "retained input", authorInputId: crypto.randomUUID(), flush: phase === "flush" ? hold : async () => {} });
    c.compareRequired = true;
    let resolves = 0;
    c.requestJson = async (path: string) => { assert.equal(path, "draft/resolve"); resolves++; await hold(); return { status: "draftRebased" }; };
    const rejected = assert.rejects(c.confirmDraftBasis());
    await started.promise;
    c.comparisonRereadRequired.add(selected);
    c.controls();
    released.resolve();
    await rejected;
    assert.equal(resolves, phase === "response" ? 1 : 0);
    assert.equal(c.compareRequired, true);
    assert.equal(c.draft.baseSource, "saved source");
    assert.equal(f.nodes.get("rebase").disabled, true);
    assert.equal(f.nodes.get("comparison-reread").hidden, false);
  }
});

test("navigation retirement replays the latest actual Y transmission after two lost replies without issuing S under revision 3", async () => {
  const f = await fixture(), c = f.context, previous = { ...c.doc }, captured = c.sessionAudience();
  const target = { ...previous, sessionId: "target-writer", baseId: "base-B", source: "B" };
  Object.assign(c, { doc: target, draft: { source: "S", baseSource: "B", basis: { sessionId: target.sessionId, baseId: target.baseId } },
    source: { value: "S", serial: 1, authorInputId: "input-S" } });
  c.queueHostedWriterRetirement(previous, target);
  const yStarted = deferred<void>(), yReply = deferred<any>(), retryStarted = deferred<void>(), retryReply = deferred<boolean>();
  const sent: any[] = [], closed: string[] = [];
  c.requestJson = async (path: string, wire: any) => {
    assert.equal(path, "draft"); sent.push(structuredClone(wire));
    if (wire.inputRevision === 1) throw new Error("S ACK reply lost");
    yStarted.resolve(); return yReply.promise;
  };
  await assert.rejects(c.persistHostedDraft(target), /S ACK reply lost/);
  Object.assign(c.source, { value: "Y", serial: 2, authorInputId: "input-Y", historyBasis: async () => ({ source: "Y", serial: 2, inputId: "input-Y" }) });
  c.draft.source = "Y";
  const history = c.hostedHistoryBasis(true), historyFailure = assert.rejects(history, /Y ACK reply lost/);
  await yStarted.promise;
  c.fetch = async (path: string, options: any) => {
    assert.equal(options.headers.Authorization, "Bearer alice-credential");
    if (path.endsWith("/close")) { closed.push(JSON.parse(options.body).sessionId); return { ok: true, status: 200, json: async () => ({ closed: true }) }; }
    const wire = JSON.parse(options.body); sent.push(wire); retryStarted.resolve();
    const accepted = await retryReply.promise;
    return { ok: accepted, status: accepted ? 200 : 500, json: async () => ({ status: "inputAcknowledged", evidence: "authorDraft", inputRevision: wire.inputRevision }) };
  };
  c.doc = { sessionId: "Other", resource: "Other" }; c.source.value = "Other source"; c.token = "bob-credential"; c.requestEpoch++;
  const retirement = c.closeOwnedSession(target.sessionId, captured), retirementFailure = assert.rejects(retirement);
  assert.equal(closed.length, 0);
  yReply.reject(new Error("Y ACK reply lost")); await historyFailure; await retryStarted.promise;
  assert.equal(closed.length, 0); retryReply.resolve(false); await retirementFailure;
  assert.equal(c.hostedWriterRetirements.size, 2);
  assert.deepEqual(sent.map(wire => [wire.source, wire.inputRevision]), [["S", 1], ["Y", 2], ["Y", 2]]);
  c.fetch = async (path: string, options: any) => {
    assert.equal(options.headers.Authorization, "Bearer alice-credential");
    const wire = JSON.parse(options.body);
    if (path.endsWith("/close")) { closed.push(wire.sessionId); return { ok: true, status: 200, json: async () => ({ closed: true }) }; }
    sent.push(wire); return { ok: true, status: 200, json: async () => ({ status: "inputAcknowledged", evidence: "authorDraft", inputRevision: wire.inputRevision }) };
  };
  await c.retryHostedRetirements();
  assert.deepEqual(sent.map(wire => [wire.source, wire.inputRevision]), [["S", 1], ["Y", 2], ["Y", 2], ["Y", 2]]);
  assert.deepEqual(sent[1], sent[2]); assert.deepEqual(sent[1], sent[3]);
  assert.deepEqual(closed.sort(), [previous.sessionId, target.sessionId].sort()); assert.equal(c.hostedWriterRetirements.size, 0);
  assert.equal(c.doc.sessionId, "Other"); assert.equal(c.source.value, "Other source");
});

test("a Core-consumed cut stays retained after cleanup retry fails instead of manufacturing a new transmission", async () => {
  const f = await fixture(), c = f.context, previous = { ...c.doc }, captured = c.sessionAudience();
  const target = { ...previous, sessionId: "consumed-writer", baseId: "consumed-base", source: "B" };
  Object.assign(c, { doc: target, draft: { source: "S", baseSource: "B", basis: { sessionId: target.sessionId, baseId: target.baseId } },
    source: { value: "S", serial: 1, authorInputId: "input-S" } });
  c.requestJson = async (_path: string, wire: any) => ({ status: "inputAcknowledged", evidence: "authorDraft", inputRevision: wire.inputRevision });
  await c.persistHostedDraft(target); c.queueHostedWriterRetirement(previous, target);
  c.doc = { sessionId: "Other" }; c.token = "bob-credential";
  const retries: any[] = [];
  c.fetch = async (path: string, options: any) => {
    assert.equal(path, "/api/hosted/draft", "neither writer may close without the exact cut");
    assert.equal(options.headers.Authorization, "Bearer alice-credential"); retries.push(JSON.parse(options.body));
    return { ok: false, status: 409 };
  };
  await assert.rejects(c.closeOwnedSession(target.sessionId, captured)); await c.retryHostedRetirements();
  assert.ok(retries.length >= 2); assert.ok(retries.every(wire => wire.inputRevision === 1 && wire.source === "S" && wire.baseId === "consumed-base"));
  assert.equal(c.hostedWriterRetirements.size, 2); assert.equal(c.hostedWriterRetirements.get(previous.sessionId).waitFor.transmission.inputRevision, 1);
});

function unavailableHistoryRecord(resource: string) {
  const request = { resource, operationId: "unavailable-restore" };
  return { request, status: { ...request, status: "committed", resultStatus: "unavailable" } };
}

test("unavailable-history review reads the current configured note before any editor opens", async () => {
  const f = await fixture(), c = f.context, old = c.doc, record = unavailableHistoryRecord(old.resource);
  const original = { source: "old protected input", baseSource: "old basis", reference: "weftext-node://workspace/original" };
  c.draftCache.write(old.resource, original);
  const before = new Map(f.storage), retainedRecord = structuredClone(record);
  c.doc = undefined;
  c.draft = undefined;
  c.source.open = () => assert.fail("read-only review does not adopt an editor");
  c.retain = () => assert.fail("read-only review does not rewrite the original draft");
  const fresh = { resource: old.resource, sessionId: "temporary-session", rights: { read: true }, title: "New note",
    source: "currently authorized saved source", recoveredDraft: "different note's draft not delivered" };
  const reference = "weftext-node://workspace/current", requests: [string, unknown][] = [];
  c.requestJson = async (path: string, body: unknown) => {
    requests.push([path, body]);
    if (path === "history/status") return record.status;
    if (path === "open") return fresh;
    if (path === "navigation/ref") return { resource: fresh.resource, reference };
    assert.equal(path, "me");
    return c.identity;
  };
  const reviewed = await c.finishUnavailableHistory(record);
  assert.deepEqual(JSON.parse(JSON.stringify(reviewed)), { status: record.status, title: fresh.title, source: fresh.source, reference });
  assert.deepEqual(JSON.parse(JSON.stringify(requests)), [
    ["history/status", record.request], ["open", { resource: old.resource }], ["navigation/ref", { sessionId: fresh.sessionId }], ["me", null],
  ]);
  assert.deepEqual(record, retainedRecord);
  assert.deepEqual(f.storage, before);
  assert.equal(c.doc, undefined);
  assert.equal(c.draft, undefined);
  assert.equal(c.personalReferences?.size ?? 0, 0);
  assert.equal(f.calls.length, 1);
  assert.equal(f.calls[0].url, "/api/hosted/close");
  assert.deepEqual(JSON.parse(String(f.calls[0].options.body)), { sessionId: fresh.sessionId });
});

test("unavailable-history review refuses a mismatched receipt before opening any note", async () => {
  const f = await fixture(), c = f.context, record = unavailableHistoryRecord(c.doc.resource);
  c.requestJson = async (path: string) => {
    assert.equal(path, "history/status");
    return { ...record.status, operationId: "unexpected-receipt" };
  };
  await assert.rejects(c.finishUnavailableHistory(record), /原结果交付状态已变化/);
  assert.equal(f.calls.length, 0);
});

test("unavailable-history cleanup retains Alice's late open handle when Bob connects and close delivery fails", async () => {
  const f = await fixture(), c = f.context, selected = c.doc;
  const record = unavailableHistoryRecord(selected.resource);
  const started = deferred<void>(), opened = deferred<any>();
  c.requestJson = async (path: string) => {
    if (path === "open") { started.resolve(); return opened.promise; }
    assert.equal(path, "history/status"); return record.status;
  };
  const pending = c.finishUnavailableHistory(record), failed = assert.rejects(pending);
  await started.promise;
  c.identity = { actor: "bob", deployment: "space", generation: 1 }; c.token = "bob-credential"; c.authorizationEpoch++; c.requestEpoch++;
  c.doc = { sessionId: "bob-current", resource: "Other" };
  let accepts = false; const credentials: string[] = [];
  c.fetch = async (path: string, options: any) => {
    assert.equal(path, "/api/hosted/close"); assert.equal(JSON.parse(options.body).sessionId, "alice-late-history");
    credentials.push(options.headers.Authorization);
    return { ok: accepts, status: accepts ? 200 : 500, json: async () => ({ closed: true }) };
  };
  opened.resolve({ ...selected, sessionId: "alice-late-history" }); await failed;
  const queued = c.hostedWriterRetirements.get("alice-late-history");
  assert.ok(queued); assert.equal(queued.audience.actor, "alice"); assert.equal(queued.audience.credential, "alice-credential");
  accepts = true; await c.retryHostedRetirements();
  assert.deepEqual(credentials, ["Bearer alice-credential", "Bearer alice-credential"]); assert.equal(c.hostedWriterRetirements.size, 0);
  assert.equal(c.doc.sessionId, "bob-current"); assert.equal(c.token, "bob-credential");
});

test("unavailable-history reference failures and later authorization changes leave the original producer intact", async () => {
  for (const failure of ["network", "resource", "actor", "generation"] as const) {
    const f = await fixture(), c = f.context, selected = c.doc, originalDraft = c.draft;
    const fresh = { ...selected, sessionId: crypto.randomUUID(), source: "saved history source", title: "Current note" };
    const record = unavailableHistoryRecord(selected.resource);
    const started = deferred<void>(), reply = deferred<any>(), producers: any[] = [];
    c.source.open = (...args: any[]) => producers.push(args);
    let observedGeneration: number | undefined;
    c.authorizationsChanged = (_message: unknown, current: {generation: number}) => { observedGeneration = current.generation; };
    c.requestJson = async (path: string, data?: any, options?: { signal?: AbortSignal; policy?: string }) => {
      if (path === "open") return fresh;
      if (path === "history/status") return record.status;
      if (path === "me") {
        assert.equal(failure, "generation");
        return { ...c.identity, generation: 1 };
      }
      assert.equal(path, "navigation/ref"); assert.equal(data.sessionId, fresh.sessionId);
      assert.equal(options?.policy, "scoped"); assert.ok(options?.signal instanceof AbortSignal);
      started.resolve(); return reply.promise;
    };
    const pending = c.finishUnavailableHistory(record), rejected = assert.rejects(pending); await started.promise;
    assert.equal(c.doc, selected); assert.equal(c.draft, originalDraft); assert.equal(c.source.value, "unsaved draft"); assert.deepEqual(producers, []); assert.equal(f.calls.length, 0);
    let expectedDoc = selected;
    if (failure === "actor") {
      expectedDoc = { sessionId: "bob-current", resource: "Other" }; c.doc = expectedDoc;
      c.token = "bob-credential"; c.identity = { actor: "bob", deployment: "space", generation: 1 }; c.authorizationEpoch++; c.requestEpoch++;
    }
    if (failure === "network") reply.reject(new Error("unavailable history reference failed"));
    else reply.resolve({ resource: failure === "resource" ? "unrelated" : fresh.resource, reference: "weftext-node://workspace/original" });
    await rejected;
    assert.equal(c.doc, expectedDoc); assert.equal(c.draft, originalDraft); assert.equal(c.source.value, "unsaved draft"); assert.deepEqual(producers, []);
    assert.equal(c.personalReferences?.size ?? 0, 0); assert.equal(f.calls.length, 1); assert.equal(JSON.parse(f.calls[0].options.body as string).sessionId, fresh.sessionId);
    assert.equal((f.calls[0].options.headers as Record<string, string>).Authorization, "Bearer alice-credential");
    assert.equal(observedGeneration, failure === "generation" ? 1 : undefined);
  }
});

async function personalOperationFixture(status: "unresolved" | "cancelled" | "committed" | "resolved" = "unresolved", reference: string | null = "weftext-node://workspace/original") {
  const f = await fixture(), c = f.context, audience = c.verifiedPersonalAudience;
  const original = { id: "original-input", owner: { kind: "body" as const, resource: "Shared", ...(reference ? { reference } : {}) },
    origin: { baseLength: 0, pieces: [{ text: "own alias input 😀" }], detached: [], revision: 1 },
    pending: { operationId: "save-through-alias", resource: "Alias-B", status } };
  await c.personalInputs.update(audience, [original]);
  const finished: any[] = [], requests: any[] = [];
  c.source.settlePersonalSave = (operationId: string, committed: boolean) => finished.push({ operationId, committed });
  return { ...f, audience, original, record: c.personalInputs.list(audience)[0], finished, requests };
}

test("unresolved saves block matching aliases and uncertain identities until a fresh different node excludes them", async () => {
  const cases = [
    { name: "operation resource", resource: "Alias-B", ownerReference: "weftext-node://workspace/original", currentReference: "weftext-node://workspace/other", blocked: true },
    { name: "original resource", resource: "Shared", ownerReference: "weftext-node://workspace/original", currentReference: "weftext-node://workspace/other", blocked: true },
    { name: "alias of same node", resource: "Alias", ownerReference: "weftext-node://workspace/original", currentReference: "weftext-node://workspace/original", blocked: true },
    { name: "missing original reference", resource: "Other", ownerReference: null, currentReference: "weftext-node://workspace/other", blocked: true },
    { name: "missing current reference", resource: "Other", ownerReference: "weftext-node://workspace/original", currentReference: undefined, blocked: true },
    { name: "fresh different node", resource: "Other", ownerReference: "weftext-node://workspace/original", currentReference: "weftext-node://workspace/other", blocked: false },
  ];
  for (const scenario of cases) {
    const f = await personalOperationFixture("unresolved", scenario.ownerReference), c = f.context;
    c.doc.resource = scenario.resource; c.stableReference = scenario.currentReference ? { resource: c.doc.resource, sessionId: c.doc.sessionId, reference: scenario.currentReference } : undefined;
    c.queries.hasPendingDefinition = () => false;
    assert.equal(c.unresolvedPersonalSave(c.doc), scenario.blocked, scenario.name); c.controls(); assert.equal(f.nodes.get("save").disabled, scenario.blocked, scenario.name);
    for (const kind of ["rename", "move", "trash"]) {
      const check = () => c.checkStructureSource({ source: scenario.resource, kind });
      if (scenario.blocked) assert.throws(check, new UiError(uiMessage("hostedShell.originalSaveRestoreUnverified")), scenario.name);
      else assert.doesNotThrow(check, scenario.name);
    }
    assert.equal(c.personalInputs.pending(), false, "browser transport is durable even while the save is unresolved");
    if (scenario.blocked) { let requests = 0; c.requestJson = async () => { requests++; throw new Error("blocked save must not issue an author request"); }; await c.save(); assert.equal(requests, 0); }
    assert.equal(c.source.value, "unsaved draft"); assert.equal(c.personalInputs.list(f.audience)[0].pending.resource, "Alias-B");
  }
  for (const terminal of ["committed", "cancelled", "resolved"] as const) {
    const f = await personalOperationFixture(terminal), c = f.context; assert.equal(c.unresolvedPersonalSave(c.doc), false); c.controls(); assert.equal(f.nodes.get("save").disabled, false); assert.equal(c.personalInputs.pending(), false);
  }
});

test("an unreadable input store blocks a new save without issuing an author request", async () => {
  const f = await personalOperationFixture(), c = f.context;
  c.queries.hasPendingDefinition = () => false;
  const original = { commitId: 3, metadata: JSON.stringify({ version: 99, records: [] }), texts: new Map<string, string>() };
  f.proposals.set(f.audience, original);
  c.personalInputs = new PersonalInputRecovery(f.proposalBackend);
  await assert.rejects(c.personalInputs.open(f.audience));
  let requests = 0; c.requestJson = async () => { requests++; throw new Error("unreadable input must not cause an author request"); };
  assert.equal(c.unresolvedPersonalSave(c.doc), true); await c.save();
  assert.throws(() => c.checkStructureSource({ source: "Shared", kind: "rename" }), new UiError(uiMessage("hostedShell.originalSaveRestoreUnverified")));
  assert.equal(requests, 0); assert.equal(c.source.value, "unsaved draft"); assert.deepEqual(f.proposals.get(f.audience), original);
});

test("a known unresolved original remains a Save barrier after actual logout and a fresh recovery instance", async () => {
  const f = await personalOperationFixture(), c = f.context, original = c.doc;
  const previousPanels = c.structureRecovery;
  f.nodes.get("logout").onclick(); await c.retryHostedRetirements(); assert.equal(c.doc, undefined); assert.equal(c.identity, undefined);
  c.identity = { actor: "alice", deployment: "space", generation: 0 }; c.token = "alice-credential"; c.verifiedPersonalAudience = f.audience; c.cachePrefix = "weftext-hosted-draft:space:alice:g0:";
  c.personalInputs = new PersonalInputRecovery(f.proposalBackend); await c.personalInputs.open(f.audience);
  c.doc = { ...original, resource: "Current-alias", sessionId: "relogin-session" }; c.draft = { source: "unsaved draft", baseSource: "saved source" };
  previousPanels.definitions = previousPanels.restores = true;
  assert.throws(() => c.checkStructureSource({ source: "Shared", kind: "rename" }), new UiError(uiMessage("definitionProposal.cacheUnavailable")));
  c.structureRecovery = { definitions: true, restores: true };
  c.stableReference = { resource: c.doc.resource, sessionId: c.doc.sessionId, reference: f.original.owner.reference };
  c.queries.hasPendingDefinition = () => false;
  const other = "weftext-node://workspace/unrelated";
  const background = (resource: string, reference: string) => c.draftCache.write(resource, { source: "text", baseSource: "base", reference });
  assert.equal(c.draftCache.read("Shared"), undefined);
  background("Other-alias", f.original.owner.reference!);
  background("Unrelated", other);
  background("Alias-B", other);
  for (const kind of ["rename", "move", "trash"]) {
    for (const source of ["Shared", "Alias-B", "Current-alias", "Other-alias", "Unknown"])
      assert.throws(() => c.checkStructureSource({ source, kind }), new UiError(uiMessage("hostedShell.originalSaveRestoreUnverified")), source);
    assert.doesNotThrow(() => c.checkStructureSource({ source: "Unrelated", kind }));
  }
  for (const kind of ["restore", "copy", "template"]) assert.doesNotThrow(() => c.checkStructureSource({ source: "Alias-B", kind }));
  let requests = 0, flushes = 0; c.source.flush = async () => { flushes++; }; c.requestJson = async () => { requests++; throw new Error("a retained unresolved operation cannot issue a new Save"); };
  assert.equal(c.unresolvedPersonalSave(c.doc), true); c.controls(); assert.equal(f.nodes.get("save").disabled, true); await c.save();
  assert.equal(requests, 0); assert.equal(flushes, 0); assert.deepEqual(c.personalInputs.list(f.audience)[0].pending, f.record.pending); assert.equal(c.source.value, "unsaved draft");
  c.requestJson = async (path: string, data: unknown) => {
    if (path === "me") return c.identity;
    assert.equal(path, "operation");
    assert.deepEqual(data, { resource: "Alias-B", operationId: "save-through-alias" });
    requests++;
    return { resource: "Alias-B", operationId: "save-through-alias", status: "committed", baseId: "receipt-base" };
  };
  await c.recoverPersonalOperation(c.personalInputs.list(f.audience)[0], f.audience);
  assert.equal(requests, 1);
  for (const source of ["Shared", "Alias-B", "Current-alias", "Other-alias", "Unknown"])
    assert.doesNotThrow(() => c.checkStructureSource({ source, kind: "rename" }));
});

test("only a matching terminal receipt permits the next actual prepared Save", async () => {
  const f = await personalOperationFixture(), c = f.context, selected = c.doc, inputId = crypto.randomUUID(), baseId = crypto.randomUUID();
  Object.assign(selected, { sessionId: crypto.randomUUID(), baseId, source: "saved B" });
  c.draft = { source: "new X 😀", baseSource: selected.source, basis: { sessionId: selected.sessionId, baseId }, inputId };
  c.stableReference = { resource: selected.resource, sessionId: selected.sessionId, reference: f.record.owner.reference };
  let prepared: any, posts = 0;
  Object.assign(c.source, {
    value: "new X 😀", serial: 1, authorInputId: inputId, flush: async () => {}, refreshQueries() {},
    beginPersonalSave: async (operationId: string, source: string) => { prepared = { id: "prepared-input", owner: { kind: "body", resource: selected.resource, reference: f.record.owner.reference }, origin: { baseLength: 0, pieces: [{ text: source }], detached: [], revision: 1 }, pending: { operationId, resource: selected.resource, status: "unresolved" } }; },
    settlePersonalSave: (operationId: string, committed: boolean) => { if (prepared?.pending.operationId === operationId) prepared.pending.status = committed ? "committed" : "cancelled"; },
    personalInputRecords: () => prepared ? [prepared] : [],
  });
  c.queries = { authorChanged() {}, refreshCatalog: async () => {} }; c.knowledgeAuthorChanged = () => {};
  c.requestJson = async (path: string, wire: any) => {
    if (path === "draft") return { status: "inputAcknowledged", evidence: "authorDraft", inputRevision: wire.inputRevision };
    assert.equal(path, "save"); posts++; assert.notEqual(wire.operationId, "save-through-alias"); assert.equal(c.unresolvedPersonalSave(selected), true); assert.equal(c.unresolvedPersonalSave(selected, wire.operationId), false);
    return { resource: selected.resource, operationId: wire.operationId, status: "committed", baseId: crypto.randomUUID() };
  };
  await assert.rejects(c.finishPersonalOperation("save-through-alias", "cancelled", { resource: "Shared", operationId: "save-through-alias", status: "cancelled" }));
  assert.equal(c.unresolvedPersonalSave(selected), true); await c.save(); assert.equal(posts, 0);
  await c.finishPersonalOperation("save-through-alias", "cancelled", { resource: "Alias-B", operationId: "save-through-alias", status: "cancelled" });
  assert.equal(c.unresolvedPersonalSave(selected), false); c.controls(); assert.equal(f.nodes.get("save").disabled, false); await c.save();
  assert.equal(posts, 1); assert.equal(c.draft.pending, undefined); assert.equal(c.source.value, "new X 😀"); assert.equal(c.personalInputs.list(f.audience).find((record: any) => record.id === "original-input").pending.status, "cancelled");
});

test("a same-node unresolved operation merged during final retention prevents the new Save POST without inventing a terminal result", async () => {
  const f = await fixture(), c = f.context, audience = c.verifiedPersonalAudience, selected = c.doc, inputId = crypto.randomUUID(), baseId = crypto.randomUUID();
  Object.assign(selected, { sessionId: crypto.randomUUID(), baseId, source: "saved B" });
  c.draft = { source: "new X 😀", baseSource: selected.source, basis: { sessionId: selected.sessionId, baseId }, inputId };
  c.stableReference = { resource: selected.resource, sessionId: selected.sessionId, reference: "weftext-node://workspace/same-node" };
  let prepared: any, posted = 0; const settled: string[] = [];
  Object.assign(c.source, {
    value: "new X 😀", serial: 1, authorInputId: inputId, flush: async () => {}, refreshQueries() {},
    beginPersonalSave: async (operationId: string, source: string) => { prepared = { id: "new-prepared-input", owner: { kind: "body", resource: selected.resource, reference: c.stableReference.reference }, origin: { baseLength: 0, pieces: [{ text: source }], detached: [], revision: 1 }, pending: { operationId, resource: selected.resource, status: "unresolved" } }; },
    settlePersonalSave: (operationId: string) => settled.push(operationId), personalInputRecords: () => prepared ? [prepared] : [],
  });
  c.queries = { authorChanged() {}, refreshCatalog: async () => {} }; c.knowledgeAuthorChanged = () => {};
  const write = f.proposalBackend.compareAndWrite.bind(f.proposalBackend); let injected = false;
  f.proposalBackend.compareAndWrite = async (...args) => {
    if (!injected && args[0] === audience && JSON.parse(args[2]).records.some((record: any) => record.id === "new-prepared-input")) {
      injected = true;
      const anotherPage = new PersonalInputRecovery(f.proposalBackend); await anotherPage.open(audience);
      await anotherPage.update(audience, [{ id: "older-unresolved-input", owner: { kind: "body", resource: "Original-alias", reference: c.stableReference.reference },
        origin: { baseLength: 0, pieces: [{ text: "other page original input" }], detached: [], revision: 1 },
        pending: { operationId: "older-unresolved-save", resource: "Original-alias", status: "unresolved" } }]);
    }
    if ((f.proposals.get(args[0])?.commitId ?? 0) !== args[1]) throw new PersonalInputStoreConflict();
    return write(...args);
  };
  c.requestJson = async (path: string, wire: any) => { if (path === "draft") return { status: "inputAcknowledged", evidence: "authorDraft", inputRevision: wire.inputRevision }; posted++; throw new Error("final guard must prevent every new author request"); };
  await c.save(); assert.equal(injected, true); assert.equal(posted, 0); assert.deepEqual(settled, []); assert.equal(c.source.value, "new X 😀");
  assert.equal(c.draft.pending.operationId, prepared.pending.operationId); assert.equal(c.draft.pending.request.operationId, prepared.pending.operationId);
  const retained = c.personalInputs.list(audience); assert.equal(retained.length, 2);
  assert.deepEqual(retained.find((record: any) => record.id === "new-prepared-input").pending, prepared.pending);
  assert.equal(retained.find((record: any) => record.id === "older-unresolved-input").pending.status, "unresolved");
  assert.equal(c.unresolvedPersonalSave(selected, prepared.pending.operationId), true);
  const reloaded = new PersonalInputRecovery(f.proposalBackend); await reloaded.open(audience); assert.deepEqual(reloaded.list(audience), retained);
});

test("a terminal receipt is persisted for its original actor before notifying only the still-authorized editor", async () => {
  for (const actorChanged of [false, true]) {
    const f = await personalOperationFixture(), c = f.context, started = deferred<void>(), acknowledged = deferred<void>(), settled: any[] = [];
    const write = f.proposalBackend.compareAndWrite.bind(f.proposalBackend); let first = true;
    f.proposalBackend.compareAndWrite = async (...args) => { if (first && args[0] === f.audience) { first = false; started.resolve(); await acknowledged.promise; } return write(...args); };
    c.source.settlePersonalSave = (operationId: string, committed: boolean) => settled.push({ operationId, committed });
    const pending = c.finishPersonalOperation("save-through-alias", "committed", { operationId: "save-through-alias", resource: "Alias-B", status: "committed", baseId: "saved-base" });
    const finished = actorChanged ? assert.rejects(pending) : pending; await started.promise;
    assert.deepEqual(settled, []); assert.equal(JSON.parse(f.proposals.get(f.audience)!.metadata).records[0].pending.status, "unresolved");
    if (actorChanged) { c.token = "bob-credential"; c.identity = { actor: "bob", deployment: "space", generation: 1 }; c.authorizationEpoch++; }
    acknowledged.resolve(); await finished;
    const record = c.personalInputs.list(f.audience)[0]; assert.deepEqual(record.owner, f.record.owner); assert.equal(record.id, f.record.id);
    assert.deepEqual(record.pending, { operationId: "save-through-alias", resource: "Alias-B", status: "committed" });
    assert.deepEqual(settled, actorChanged ? [] : [{ operationId: "save-through-alias", committed: true }]); assert.equal(c.source.value, "unsaved draft");
  }
});

test("an alias with duplicate resource members cannot be silently redirected during manual recovery", async () => {
  const f = await personalOperationFixture(), c = f.context, requests: string[] = [];
  const key = "weftext-hosted-draft:space:alice:g0:Shared";
  const raw = String.raw`{"source":"now","baseSource":"base","pending":{"operationId":"\u0073ave-through-alias","source":"old","resource":"Shared","resource":"Alias-B"}}`;
  f.storage.set(key, raw);
  c.requestJson = async (path: string) => {
    if (path === "me") return c.identity;
    requests.push(path);
    return { operationId: "save-through-alias", status: "notRegistered" };
  };
  await assert.rejects(c.recoverPersonalOperation(f.record, f.audience), new UiError(uiMessage("hostedDraftCache.recoveryUnreadable")));
  assert.deepEqual(requests, []);
  assert.equal(f.storage.get(key), raw);
  assert.deepEqual(f.finished, []);
});

test("personal recovery refuses contradictory current-generation draft routes before lookup or settlement", async () => {
  for (const source of ["owner", "other alias", "active", "after lookup"] as const) {
    const f = await personalOperationFixture(), c = f.context;
    const draft = { source: "later text", baseSource: "base", pending: { operationId: "save-through-alias", resource: "Shared", source: "submitted" } };
    if (source === "active") c.draft = draft;
    else if (source !== "after lookup") c.draftCache.write(source === "owner" ? "Shared" : "Another alias", draft);
    const requests: string[] = [];
    c.requestJson = async (path: string) => {
      if (path === "me") return c.identity;
      requests.push(path);
      if (source === "after lookup") c.draftCache.write("Shared", draft);
      return { operationId: "save-through-alias", status: "notRegistered" };
    };
    await assert.rejects(c.recoverPersonalOperation(f.record, f.audience), new UiError(uiMessage("hostedShell.saveReceiptBasisMismatch")));
    assert.deepEqual(requests, source === "after lookup" ? ["operation"] : [], source);
    assert.deepEqual(f.finished, []); assert.deepEqual(c.personalInputs.list(f.audience)[0], f.record);
  }
});

test("opening a draft rejects an IndexedDB operation with the same ID and a different resource before lookup", async () => {
  const f = await navigationReferenceFixture(), c = f.context;
  c.draftCache.write(f.opened.resource, { source: "later text", baseSource: "base",
    pending: { operationId: "original", resource: f.opened.resource, source: "submitted" } });
  await c.personalInputs.update(c.verifiedPersonalAudience, [{ id: "input", owner: { kind: "body", resource: f.opened.resource },
    origin: { baseLength: 0, pieces: [{ text: "own text" }], detached: [], revision: 1 },
    pending: { operationId: "original", resource: "Alias-B", status: "unresolved" } }]);
  f.reply.resolve({ resource: f.opened.resource, reference: f.reference });
  await assert.rejects(c.open(f.opened.resource), new UiError(uiMessage("hostedShell.saveReceiptBasisMismatch")));
  assert.equal(f.requests.some(({ path }) => path === "operation" || path === "operation/settle"), false);
  assert.equal(c.doc, f.original); assert.deepEqual(f.producers, []);
});

test("cross-page evidence guards both original lookup and terminal delivery even without local records", async () => {
  for (const phase of ["before", "during", "settling"] as const) {
    const f = await navigationReferenceFixture(), c = f.context, resource = f.opened.resource, operationId = "original";
    const audience = c.verifiedPersonalAudience;
    c.doc = undefined; c.draft = undefined;
    const draft = { source: "later text", baseSource: "base", pending: { operationId, resource, source: "submitted" } };
    c.draftCache.write(resource, draft);
    const other = new PersonalInputRecovery(f.proposalBackend);
    await other.open(audience);
    const conflict = () => other.update(audience, [{ id: "input", owner: { kind: "body", resource },
      origin: { baseLength: 0, pieces: [{ text: "own text" }], detached: [], revision: 1 },
      pending: { operationId, resource: phase === "before" ? "Alias-B" : resource, status: "cancelled" } }]);
    if (phase === "before") await conflict();
    const prior = c.requestJson, lookups: string[] = [], settled: string[] = [];
    c.source.settlePersonalSave = (id: string) => settled.push(id);
    c.requestJson = async (path: string, data: any, options: any) => {
      if (path !== "operation" && path !== "operation/settle") return prior(path, data, options);
      lookups.push(path);
      if (phase === "settling" && path === "operation") return { operationId, status: "notRegistered" };
      if (phase !== "before") await conflict();
      return { resource, operationId, status: "committed", baseId: "new-base" };
    };
    f.reply.resolve({ resource, reference: f.reference });
    await assert.rejects(c.open(resource), new UiError(uiMessage("hostedShell.saveReceiptBasisMismatch")));
    assert.deepEqual(lookups, phase === "before" ? [] : phase === "during" ? ["operation"] : ["operation", "operation/settle"]);
    assert.deepEqual(c.draftCache.read(resource), draft);
    assert.deepEqual(settled, []); assert.equal(c.doc, undefined);
  }
});

test("a pending Draft left after a durable terminal receipt cannot create a cancellation on reopen", async () => {
  for (const terminal of ["committed", "cancelled", "resolved"] as const) {
    for (const missing of ["notRegistered", "notCommitted"] as const) {
      const f = await navigationReferenceFixture(), c = f.context, resource = f.opened.resource, operationId = "original";
      const audience = c.verifiedPersonalAudience;
      c.doc = undefined; c.draft = undefined;
      const draft = { source: "later text", baseSource: "base", pending: { operationId, resource, source: "submitted" } };
      c.draftCache.write(resource, draft);
      await c.personalInputs.update(audience, [{ id: "input", owner: { kind: "body", resource },
        origin: { baseLength: 0, pieces: [{ text: "own text" }], detached: [], revision: 1 },
        pending: { operationId, resource, status: terminal } }]);
      const original = structuredClone(f.proposals.get(audience));
      c.personalInputs = new PersonalInputRecovery(f.proposalBackend);
      await c.personalInputs.open(audience);
      const prior = c.requestJson, lookups: string[] = [];
      c.requestJson = async (path: string, data: any, options: any) => {
        if (path !== "operation" && path !== "operation/settle") return prior(path, data, options);
        lookups.push(path);
        if (path === "operation/settle") return { resource, operationId, status: "cancelled" };
        return missing === "notRegistered" ? { operationId, status: missing } : { operationId, resource, status: missing };
      };
      f.reply.resolve({ resource, reference: f.reference });
      await assert.rejects(c.open(resource), new UiError(uiMessage("hostedShell.saveReceiptBasisMismatch")));
      assert.deepEqual(lookups, ["operation"], terminal + "/" + missing);
      assert.deepEqual(f.proposals.get(audience), original);
      assert.deepEqual(c.draftCache.read(resource), draft);
      assert.equal(c.doc, undefined); assert.deepEqual(f.producers, []);
    }
  }
});

test("manual recovery never cancels or consumes a selection revised or removed by another page", async () => {
  for (const phase of ["before", "lookup", "delivery", "removed"] as const) {
    const f = await personalOperationFixture(), c = f.context, requests: string[] = [];
    const other = new PersonalInputRecovery(f.proposalBackend);
    await other.open(f.audience);
    const revise = async () => {
      await other.update(f.audience, [{ ...f.original, origin: { ...f.original.origin, pieces: [{ text: "other page" }], revision: 2 } }]);
    };
    if (phase === "before") await revise();
    c.requestJson = async (path: string, data: any) => {
      if (path === "me") return c.identity;
      requests.push(path);
      if (path === "operation/settle") return { ...data, status: "cancelled" };
      if (phase === "removed") {
        await other.settle(f.audience, other.list(f.audience)[0], "cancelled");
        await other.remove(f.audience, other.list(f.audience)[0]);
      } else if (phase !== "before") await revise();
      return phase === "delivery" ? { ...data, status: "committed", baseId: "base" }
        : { operationId: data.operationId, status: "notRegistered" };
    };
    await assert.rejects(c.recoverPersonalOperation(f.record, f.audience), new UiError(uiMessage("personalInput.inputChanged")));
    assert.deepEqual(requests, phase === "before" ? [] : ["operation"]);
    assert.deepEqual(f.finished, []);
    assert.deepEqual(c.personalInputs.list(f.audience), [f.record]);
    const reopened = new PersonalInputRecovery(f.proposalBackend);
    await reopened.open(f.audience);
    assert.deepEqual(reopened.list(f.audience), other.list(f.audience));
  }
});

test("another page can persist a terminal fact during lookup without the first page creating a cancellation", async () => {
  const f = await personalOperationFixture(), c = f.context, requests: string[] = [];
  const other = new PersonalInputRecovery(f.proposalBackend);
  await other.open(f.audience);
  c.requestJson = async (path: string, data: any) => {
    if (path === "me") return c.identity;
    requests.push(path);
    if (path === "operation/settle") return { ...data, status: "cancelled" };
    await other.settle(f.audience, other.list(f.audience)[0], "committed");
    return { operationId: data.operationId, status: "notRegistered" };
  };
  await assert.rejects(c.recoverPersonalOperation(f.record, f.audience), new UiError(uiMessage("hostedShell.saveReceiptBasisMismatch")));
  assert.deepEqual(requests, ["operation"]);
  assert.deepEqual(f.finished, []);
  assert.equal(JSON.parse(f.proposals.get(f.audience)!.metadata).records[0].pending.status, "committed");
});

test("notRegistered may omit a resource but cannot redirect settlement, and foreign drafts cannot block it", async () => {
  for (const response of [{}, { resource: "Alias-B" }, { resource: "Shared" }, { resource: null }]) {
    const f = await personalOperationFixture(), c = f.context, requests: string[] = [];
    const conflicting = JSON.stringify({ pending: { operationId: "save-through-alias", resource: "Shared" } });
    for (const prefix of ["space:alice:g1:", "space:bob:g0:", "other:alice:g0:"])
      f.storage.set("weftext-hosted-draft:" + prefix + "Shared", conflicting);
    c.requestJson = async (path: string, data: any) => {
      if (path === "me") return c.identity;
      requests.push(path);
      assert.deepEqual(data, { operationId: "save-through-alias", resource: "Alias-B" });
      return path === "operation"
        ? { operationId: data.operationId, status: "notRegistered", ...response }
        : { ...data, status: "cancelled" };
    };
    const recovery = c.recoverPersonalOperation(f.record, f.audience);
    if ("resource" in response && response.resource !== "Alias-B") {
      await assert.rejects(recovery, new UiError(uiMessage("hostedShell.saveReceiptBasisMismatch")));
      assert.deepEqual(requests, ["operation"]); assert.deepEqual(f.finished, []);
    } else {
      await recovery;
      assert.deepEqual(requests, ["operation", "operation/settle"]);
      assert.deepEqual(f.finished, [{ operationId: "save-through-alias", committed: false }]);
    }
  }
});

test("personal operation recovery uses its frozen alias route while the same input keeps its original owner", async () => {
  for (const initial of ["committed", "notCommitted"] as const) {
    const f = await personalOperationFixture(), c = f.context;
    c.requestJson = async (path: string, data?: any) => {
      if (path === "me") return c.identity;
      f.requests.push({ path, data }); assert.equal(c.token, "alice-credential");
      assert.deepEqual(JSON.parse(JSON.stringify(data)), { resource: "Alias-B", operationId: "save-through-alias" });
      assert.ok(path === "operation" || path === "operation/settle");
      return { resource: "Alias-B", operationId: "save-through-alias", status: path === "operation" ? initial : "cancelled", baseId: "saved-base" };
    };
    await c.recoverPersonalOperation(f.record, f.audience);
    assert.deepEqual(f.requests.map(request => request.path), initial === "committed" ? ["operation"] : ["operation", "operation/settle"]);
    assert.deepEqual(f.finished, [{ operationId: "save-through-alias", committed: initial === "committed" }]);
    const retained = c.personalInputs.list(f.audience)[0]; assert.equal(retained.id, f.original.id); assert.deepEqual(retained.owner, f.original.owner);
    assert.deepEqual(retained.pending, { operationId: "save-through-alias", resource: "Alias-B", status: initial === "committed" ? "committed" : "cancelled" });
    assert.equal(c.source.value, "unsaved draft"); assert.equal(f.calls.length, 0);
  }
});

test("personal recovery cannot accept another operation, its input-owner route, or a still-unknown original result", async () => {
  for (const malformed of ["operation", "resource", "unresolved"] as const) {
    const f = await personalOperationFixture(), c = f.context;
    c.requestJson = async (path: string, data?: any) => {
      if (path === "me") return c.identity;
      assert.equal(path, "operation"); assert.equal(data.resource, "Alias-B");
      return { resource: malformed === "resource" ? "Shared" : "Alias-B", operationId: malformed === "operation" ? "another-save" : "save-through-alias", status: malformed === "unresolved" ? "recoveryPending" : "committed", baseId: "saved-base" };
    };
    await assert.rejects(c.recoverPersonalOperation(f.record, f.audience));
    assert.deepEqual(f.finished, []); assert.deepEqual(c.personalInputs.list(f.audience)[0], f.record); assert.equal(c.source.value, "unsaved draft");
  }
});

test("actor changes during personal recovery cannot settle Alice's original under Bob", async () => {
  for (const phase of ["identity", "operation"] as const) {
    const f = await personalOperationFixture(), c = f.context, started = deferred<void>(), reply = deferred<any>();
    c.requestJson = async (path: string, data?: any) => {
      if (path === "me" && phase !== "identity") return c.identity;
      assert.equal(path, phase === "identity" ? "me" : "operation"); if (data) assert.equal(data.resource, "Alias-B");
      started.resolve(); return reply.promise;
    };
    const pending = c.recoverPersonalOperation(f.record, f.audience), rejected = phase === "identity" ? assert.rejects(pending) : pending;
    await started.promise;
    c.token = "bob-credential"; c.identity = { actor: "bob", deployment: "space", generation: 1 }; c.authorizationEpoch++;
    reply.resolve(phase === "identity" ? { actor: "alice", deployment: "space", generation: 0 } : { resource: "Alias-B", operationId: "save-through-alias", status: "notCommitted" });
    await rejected;
    assert.deepEqual(f.finished, []); assert.deepEqual(c.personalInputs.list(f.audience)[0], f.record); assert.equal(c.token, "bob-credential"); assert.equal(c.source.value, "unsaved draft");
  }
});

test("a personal recovery response cannot settle a newer revision of the same input record", async () => {
  const f = await personalOperationFixture(), c = f.context, started = deferred<void>(), reply = deferred<any>();
  c.requestJson = async (path: string) => { if (path === "me") return c.identity; assert.equal(path, "operation"); started.resolve(); return reply.promise; };
  const pending = c.recoverPersonalOperation(f.record, f.audience), rejected = assert.rejects(pending, new UiError(uiMessage("personalInput.inputChanged"))); await started.promise;
  await c.personalInputs.update(f.audience, [{ ...f.original, origin: { ...f.original.origin, pieces: [{ text: "newer own input 😀" }], revision: 2 } }]);
  reply.resolve({ resource: "Alias-B", operationId: "save-through-alias", status: "committed", baseId: "saved-base" }); await rejected;
  assert.deepEqual(f.finished, []); const latest = c.personalInputs.list(f.audience)[0]; assert.equal(latest.pending.resource, "Alias-B"); assert.equal(latest.pending.status, "unresolved"); assert.equal(latest.origin.pieces[0].text, "newer own input 😀");
});

test("manual recovery rechecks the selected revision after the final durable read", async () => {
  const f = await personalOperationFixture(), c = f.context;
  const read = f.proposalBackend.read.bind(f.proposalBackend);
  c.requestJson = async (path: string) => {
    if (path === "me") return c.identity;
    assert.equal(path, "operation");
    f.proposalBackend.read = async audience => {
      f.proposalBackend.read = read;
      await c.personalInputs.update(f.audience, [{ ...f.original,
        origin: { ...f.original.origin, pieces: [{ text: "late input" }], revision: 2 } }]);
      return read(audience);
    };
    return { resource: "Alias-B", operationId: "save-through-alias", status: "committed", baseId: "saved-base" };
  };
  await assert.rejects(c.recoverPersonalOperation(f.record, f.audience), new UiError(uiMessage("personalInput.inputChanged")));
  assert.deepEqual(f.finished, []);
  const latest = c.personalInputs.list(f.audience)[0];
  assert.equal(latest.pending.status, "unresolved");
  assert.equal(latest.origin.pieces[0].text, "late input");
});

test("the actual normal Save consumer advances its confirmed Base while late Y remains the next author input", async () => {
  const f = await fixture(), c = f.context, selected = c.doc;
  const unrelated = "weftext-hosted-draft:space:alice:g0:Other";
  const damaged = '{"pending":{"operationId":"unrelated","resource":"A","resource":"B"}}';
  f.storage.set(unrelated, damaged);
  const baseB = crypto.randomUUID(), savedBase = crypto.randomUUID(), inputX = crypto.randomUUID(), inputY = crypto.randomUUID();
  Object.assign(selected, { sessionId: crypto.randomUUID(), baseId: baseB, source: "B" });
  c.draft = { source: "X", baseSource: "B", basis: { sessionId: selected.sessionId, baseId: selected.baseId }, inputId: inputX };
  Object.assign(c.source, { value: "X", serial: 1, authorInputId: inputX, flush: async () => {}, beginPersonalSave: async () => {}, settlePersonalSave() {}, refreshQueries() {} });
  c.queries = { authorChanged() {}, refreshCatalog: async () => {} }; c.history.hasPending = () => false; c.knowledgeAuthorChanged = () => {};
  const started = deferred<any>(), committed = deferred<any>(), inputs: any[] = [];
  c.requestJson = async (path: string, wire: any) => {
    if (path === "draft") { inputs.push(structuredClone(wire)); return { status: "inputAcknowledged", evidence: "authorDraft", inputRevision: wire.inputRevision }; }
    assert.equal(path, "save"); started.resolve(wire); return committed.promise;
  };
  const saving = c.save(), wire = await started.promise;
  Object.assign(c.source, { value: "late Y", serial: 2, authorInputId: inputY }); await c.retain();
  committed.resolve({ status: "committed", operationId: wire.operationId, resource: selected.resource, baseId: savedBase }); await saving;
  assert.equal(f.storage.get(unrelated), damaged);
  assert.equal(c.source.value, "late Y"); assert.equal(c.draft.source, "late Y"); assert.equal(c.draft.baseSource, "X"); assert.equal(c.draft.pending, undefined);
  assert.deepEqual(JSON.parse(JSON.stringify(c.draft.basis)), { sessionId: selected.sessionId, baseId: savedBase }); assert.equal(c.draft.inputId, inputY);
  await c.persistHostedDraft(selected);
  assert.deepEqual(inputs.map(input => [input.source, input.inputRevision, input.baseId]), [["X", 1, baseB], ["late Y", 2, savedBase]]);
  assert.ok(inputs.every(input => !("retainedBaseSource" in input))); assert.equal(wire.source, "X"); assert.equal(wire.baseId, baseB);
});
