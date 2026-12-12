import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { createHostedRequestLifecycle, HostedError, type HostedIdentity, type HostedRequestAudience } from "./hosted-request-lifecycle";
import type { HostedHistoryRecord } from "./hosted-history-state";
import { hostedCachePrefix } from "./hosted-state";
import { TestDocument } from "./dom.test-support";
import { message, uiTextValue, type UiText } from "./ui-locale";

const stylesheet = new URL("./history-panel.css", import.meta.url).href;
const hook = registerHooks({ load: (url, context, next) => url === stylesheet
    ? { format: "module", source: "", shortCircuit: true } : next(url, context) });
const { HostedHistory } = await import("./hosted-history").finally(() => hook.deregister());

const originalTicket = "52ae1614-324c-4438-9bfe-7e568ef61c16";

function deferred<T>() {
    let resolve!: (value: T) => void;
    const promise = new Promise<T>(done => { resolve = done; });
    return { promise, resolve };
}
function fixture(fetch: typeof globalThis.fetch, overrides: Partial<Parameters<typeof createHostedRequestLifecycle>[0]> = {}) {
    const identity = { actor: "alice", deployment: "fixture", generation: 1, version: "fixture" };
    const state: HostedRequestAudience = { ...identity, requestEpoch: 0, epoch: 0, credential: "alice-credential", sessionId: "alice-doc", queryVersion: 0 };
    const cleared: { reason: UiText; clearToken: boolean }[] = [], refused: UiText[] = [], confirmed: HostedIdentity[] = [];
    const client = createHostedRequestLifecycle({
        fetch, audience: () => ({ ...state }), isRetired: () => false,
        clearDisplay: (reason, clearToken = false) => { cleared.push({ reason, clearToken }); state.epoch++; state.requestEpoch++; state.sessionId = undefined; if (clearToken) state.credential = ""; },
        refuseQuery: reason => { refused.push(reason); },
        confirmIdentity: async next => { confirmed.push(next); Object.assign(state, next); },
        ...overrides,
    });
    return { client, state, identity, cleared, refused, confirmed };
}

function failed(status: number, code = "unavailable") {
    return Response.json({ error: { code, explanation: { key: "common.unavailable", params: {} }, diagnostics: [], causes: [] } }, { status });
}
const isFailure = (status: number, code = "unavailable") => (error: unknown) => error instanceof HostedError && error.http === status && error.code === code;

test("Hosted JSON and bytes have explicit delivery contracts and transport abort stays a named option", async () => {
    const requests: { path: string; init?: RequestInit }[] = [];
    const body = new Uint8Array([0, 1, 255]);
    const { client } = fixture(async (path, init) => {
        requests.push({ path: String(path), init });
        return String(path).endsWith("download/chunk") ? new Response(body) : Response.json({ active: true });
    });
    const controller = new AbortController();
    assert.deepEqual(await client.requestJson("session/keepalive", { sessionId: "original-session" }, { policy: "currentDocument", signal: controller.signal }), { active: true });
    assert.equal(requests[0].init?.signal, controller.signal);
    assert.equal(new Headers(requests[0].init?.headers).get("X-Weftext-Query-Run"), null);
    assert.deepEqual(new Uint8Array(await client.requestBytes("download/chunk", { ticket: "original-download", offset: 0 }, { policy: "scoped" })), body);
    assert.equal(requests.length, 2);
});

test("Hosted Query cancellation keeps one execution and its original authorization until the ACK", { timeout: 5000 }, async () => {
    const executionStarted = deferred<void>(), cancellationStarted = deferred<void>();
    const execution = deferred<Response>(), cancellation = deferred<Response>();
    const requests: { path: string; init?: RequestInit }[] = [];
    const { client } = fixture(async (path, init) => {
        requests.push({ path: String(path), init });
        if (String(path).endsWith("query/prepare")) return Response.json({ runId: originalTicket });
        if (String(path).endsWith("query/embedded/run")) { executionStarted.resolve(); return execution.promise; }
        assert.equal(path, "/api/hosted/query/cancel"); cancellationStarted.resolve(); return cancellation.promise;
    });
    const controller = new AbortController();
    const pending = client.runQuery("query/embedded/run", { serial: 7 }, controller.signal, "independentQuery");
    await executionStarted.promise; controller.abort(); await cancellationStarted.promise;
    execution.resolve(Response.json({ error: { code: "queryCancelled", explanation: { key: "common.unavailable", params: {} }, diagnostics: [], causes: [] } }, { status: 409 }));
    let settled = false;
    const rejected = assert.rejects(pending, (error: any) => error.code === "queryCancelled").then(() => { settled = true; });
    await new Promise(resolve => setImmediate(resolve)); assert.equal(settled, false);
    cancellation.resolve(Response.json({ status: "cancelled" })); await rejected;
    assert.deepEqual(requests.map(request => request.path), ["/api/hosted/query/prepare", "/api/hosted/query/embedded/run", "/api/hosted/query/cancel"]);
    assert.equal(new Headers(requests[1].init?.headers).get("X-Weftext-Query-Run"), originalTicket);
    assert.equal(requests[1].init?.signal, undefined);
    assert.deepEqual(JSON.parse(String(requests[2].init?.body)), { runId: originalTicket });
});

test("an authorization change after Query reservation cannot dispatch business work under a new actor", async () => {
    const prepared = deferred<Response>(), started = deferred<void>();
    const requests: string[] = [];
    const { client, state } = fixture(async path => { requests.push(String(path)); started.resolve(); return prepared.promise; });
    const pending = client.runQuery("query", {}, new AbortController().signal, "query");
    await started.promise; state.credential = "another-fixture-credential"; state.requestEpoch++;
    prepared.resolve(Response.json({ runId: originalTicket }));
    await assert.rejects(pending);
    assert.deepEqual(requests, ["/api/hosted/query/prepare"]);
});

test("an invalid Query reservation cannot execute unticketed work", async () => {
    for (const response of [null, {}, { runId: "" }, { runId: 3 }, { runId: "not-a-uuid" }]) {
        const requests: string[] = [];
        const { client } = fixture(async path => { requests.push(String(path)); return Response.json(response); });
        await assert.rejects(client.runQuery("query", {}, new AbortController().signal, "query"));
        assert.deepEqual(requests, ["/api/hosted/query/prepare"]);
    }
});

test("the policy protects an independent target while a current document 404 clears its display", async () => {
    const calls: string[] = [];
    const { client, identity, state, cleared } = fixture(async path => {
        calls.push(String(path));
        return String(path).endsWith("/me") ? Response.json(identity) : failed(404);
    });
    const wire = { sessionId: "target-session" };
    await assert.rejects(client.requestJson("editor/map", wire, { policy: "scoped" }), isFailure(404));
    assert.equal(state.sessionId, "alice-doc");
    assert.deepEqual(cleared, []);
    assert.deepEqual(calls, ["/api/hosted/editor/map", "/api/hosted/me"]);
    await assert.rejects(client.requestJson("editor/map", { sessionId: state.sessionId }, { policy: "currentDocument" }), isFailure(404));
    assert.deepEqual(calls, ["/api/hosted/editor/map", "/api/hosted/me", "/api/hosted/editor/map"]);
    assert.deepEqual(cleared, [{ reason: message("hostedShell.objectAuthorizationChangedRefreshDocuments"), clearToken: false }]);
});

test("missing open targets, scoped resources and retired coordinates leave the current document intact", async () => {
    const cases = [
        { path: "open", status: 404, policy: "scoped" },
        { path: "office/legacy-capabilities", status: 404, policy: "scoped" },
        { path: "download/prepare", status: 404, policy: "scoped" },
        { path: "download/chunk", status: 404, policy: "scoped" },
        { path: "recognition/operation", status: 410, policy: "scoped" },
        { path: "media/download/chunk", status: 410, policy: "media" },
        { path: "draft", status: 404, policy: "draftInput", retired: true },
    ] as const;
    for (const { path, status, policy, ...coordinate } of cases) {
        const retiredSession = "retired-session", target = { sessionId: retiredSession };
        const calls: string[] = [];
        const { client, identity, state, cleared } = fixture(async url => {
            calls.push(String(url));
            return String(url).endsWith("/me") ? Response.json(identity) : failed(status);
        }, { isRetired: candidate => "retired" in coordinate && candidate === target });
        await assert.rejects(client.requestJson(path, target, { policy }), isFailure(status));
        assert.deepEqual(calls, [`/api/hosted/${path}`, "/api/hosted/me"]);
        assert.equal(state.sessionId, "alice-doc");
        assert.deepEqual(cleared, []);
    }
});

test("History recovers the original operation for A while B stays open, and rechecks actor revocation", { timeout: 5000 }, async t => {
    const dom = new TestDocument(), mount = dom.createElement("section");
    dom.body.append(mount);
    const original = { resource: "note-A", operationId: "original-restore", sessionId: "session-A", baseId: "base-A", versionId: "version-A", draftAction: "retain", source: "retained A", serial: 2, sourceHash: "hash-A" } as const;
    const record: HostedHistoryRecord = {
        request: original,
        basis: { ...original, inputId: "input-A", path: "resource:note-A", root: "", dirty: true, baseSource: "saved A",
            selectedVersionId: original.versionId, selectedSource: "old A" },
    };
    const note = { resource: "note-B", sessionId: "session-B", baseId: "base-B", inputId: "input-B", path: "resource:note-B", root: "", source: "working B", baseSource: "saved B", serial: 3, dirty: true };
    const key = hostedCachePrefix("history", "fixture", "alice", 1) + "restores";
    const storage = new Map([[key, JSON.stringify([record])]]);
    for (const [name, value] of [["document", dom], ["sessionStorage", { getItem: (key: string) => storage.get(key) ?? null, setItem: (key: string, value: string) => storage.set(key, value) }]] as const) {
        const previous = Object.getOwnPropertyDescriptor(globalThis, name);
        Object.defineProperty(globalThis, name, { value, configurable: true });
        t.after(() => { if (previous) Object.defineProperty(globalThis, name, previous); else Reflect.deleteProperty(globalThis, name); });
    }
    let generation = 1, onPendingChanged = () => {};
    const calls: { path: string; body?: unknown }[] = [];
    const { client, identity, state, cleared, confirmed } = fixture(async (url, init) => {
        const path = String(url).replace("/api/hosted/", "");
        calls.push({ path, body: init?.body ? JSON.parse(String(init.body)) : undefined });
        return path === "me" ? Response.json({ ...identity, generation }) : failed(404);
    });
    state.sessionId = note.sessionId;
    const history = new HostedHistory(mount as unknown as HTMLElement, client.requestJson, {
        context: () => state.sessionId === note.sessionId ? note : null,
        basis: async () => assert.fail("recovery does not use B's author basis"),
        restored: async () => assert.fail("recovery cannot apply the missing receipt"),
        finishUnavailable: async () => assert.fail("recovery cannot finish an unknown receipt"),
        pendingChanged: () => onPendingChanged(),
    });
    const clickHistory = async (key: "hostedHistory.retryOriginal" | "hostedHistory.settleOriginal" | "hostedHistory.inspectOriginal") => {
        const done = deferred<void>(), button = mount.find("button", uiTextValue(message(key)));
        assert.equal(button.disabled, false);
        onPendingChanged = done.resolve;
        button.onclick!();
        await done.promise;
    };
    await history.connect("fixture", "alice", 1);
    await clickHistory("hostedHistory.retryOriginal");
    await clickHistory("hostedHistory.settleOriginal");
    const locate = { resource: original.resource, operationId: original.operationId };
    assert.deepEqual(calls, [
        { path: "history/status", body: locate }, { path: "me", body: undefined },
        { path: "history/restore", body: original }, { path: "me", body: undefined },
        { path: "history/settle", body: locate }, { path: "me", body: undefined },
    ]);
    assert.deepEqual(cleared, []);
    assert.equal(state.sessionId, note.sessionId);
    assert.equal(history.hasPending(original.resource), true);
    assert.deepEqual(JSON.parse(storage.get(key)!), [record]);
    generation = 2;
    await clickHistory("hostedHistory.inspectOriginal");
    assert.deepEqual(calls.slice(-2), [{ path: "history/status", body: locate }, { path: "me", body: undefined }]);
    assert.equal(cleared.length, 1);
    assert.deepEqual(confirmed, [{ ...identity, generation: 2 }]);
    assert.equal(state.sessionId, undefined);
});

test("History finishes an unavailable receipt before opening an editor and keeps its review out of recovery storage", { timeout: 5000 }, async t => {
    const dom = new TestDocument(), mount = dom.createElement("section");
    dom.body.append(mount);
    const request = { resource: "remapped-slot", operationId: "original-restore", sessionId: "original-session", baseId: "original-base",
        versionId: "original-version", draftAction: "retain", source: "protected original draft", serial: 2, sourceHash: "hash" } as const;
    const record: HostedHistoryRecord = { request,
        basis: { ...request, inputId: "original-input", path: "resource:remapped-slot", root: "", dirty: true, baseSource: "original basis",
            selectedVersionId: request.versionId, selectedSource: "protected original version" } };
    const status = { resource: request.resource, operationId: request.operationId, status: "committed", resultStatus: "unavailable" } as const;
    const key = hostedCachePrefix("history", "fixture", "alice", 1) + "restores";
    const storage = new Map([[key, JSON.stringify([record])]]);
    let refuseStorage = false;
    const sessionStorage = {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => {
            if (refuseStorage) throw new Error("storage quota");
            storage.set(key, value);
        },
    };
    for (const [name, value] of [["document", dom], ["sessionStorage", sessionStorage]] as const) {
        const previous = Object.getOwnPropertyDescriptor(globalThis, name);
        Object.defineProperty(globalThis, name, { value, configurable: true });
        t.after(() => { if (previous) Object.defineProperty(globalThis, name, previous); else Reflect.deleteProperty(globalThis, name); });
    }
    const { client } = fixture(async path => {
        assert.equal(path, "/api/hosted/history/status");
        return Response.json(status);
    });
    let pendingChanged: (scope?: "readOnly") => void = () => {};
    const current = { status, reference: "weftext-node://workspace/current", title: "Current note", source: "currently authorized saved source" };
    const history = new HostedHistory(mount as unknown as HTMLElement, client.requestJson, {
        context: () => null, basis: async () => assert.fail("read-only review requires no editor"),
        restored: async () => assert.fail("the old restore cannot be applied"),
        finishUnavailable: async original => {
            assert.deepEqual(original.request, request);
            return current;
        },
        pendingChanged: scope => pendingChanged(scope),
    });
    await history.connect("fixture", "alice", 1);
    const beforeFinish = storage.get(key);
    const clickFinish = async () => {
        const finished = deferred<"readOnly" | undefined>();
        pendingChanged = finished.resolve;
        const button = mount.find("button", uiTextValue(message("hostedHistory.finishUnavailableDelivery")));
        assert.equal(button.disabled, false);
        button.onclick!();
        assert.equal(await finished.promise, "readOnly");
    };
    refuseStorage = true;
    await clickFinish();
    assert.equal(storage.get(key), beforeFinish);
    assert.equal(history.hasPending(request.resource), true);
    assert.equal(mount.all().some(node => node.dataset.reference === current.reference), false);
    refuseStorage = false;
    await clickFinish();
    const displayed = mount.all().find(node => node.dataset.reference === current.reference);
    assert.equal(displayed?.find("pre").textContent, current.source);
    assert.equal(history.hasPending(request.resource), false);
    assert.deepEqual(JSON.parse(storage.get(key)!), [{ ...record, status, acknowledged: true }]);
    assert.equal(storage.get(key)!.includes(current.source), false);
    history.clear(false);
    assert.equal(mount.all().some(node => node.dataset.reference === current.reference), false);
});

test("a caller's abort reaches its held identity probe without changing views", { timeout: 5000 }, async () => {
    const controller = new AbortController(), started = deferred<AbortSignal | null | undefined>();
    const { client, cleared, state } = fixture(async (url, init) => {
        if (!String(url).endsWith("/me"))
            return failed(404);
        started.resolve(init?.signal);
        return new Promise((_, reject) => controller.signal.addEventListener("abort", () => reject(controller.signal.reason), { once: true }));
    });
    const pending = assert.rejects(client.requestJson("navigation/ref", { sessionId: "staged-target" }, { policy: "scoped", signal: controller.signal }), isFailure(404));
    const probeSignal = await started.promise;
    controller.abort();
    await pending;
    assert.equal(probeSignal, controller.signal);
    assert.deepEqual(cleared, []);
    assert.equal(state.sessionId, "alice-doc");
});

test("scoped failure clears protected views after a current actor's authorization changes", async () => {
    const { client, identity, state, cleared, confirmed } = fixture(async url =>
        String(url).endsWith("/me") ? Response.json({ ...identity, generation: 2 }) : failed(410));
    await assert.rejects(client.requestBytes("media/asset", { asset: "removed" }, { policy: "media" }), isFailure(410));
    assert.deepEqual(cleared, [{ reason: message("hostedShell.authorizationChangedRefreshMedia"), clearToken: false }]);
    assert.deepEqual(confirmed, [{ ...identity, generation: 2 }]);
    assert.equal(state.credential, "alice-credential");
    assert.equal(state.generation, 2);
});

test("a stale 401, an old document 404 and a late identity probe cannot clear the new view", async () => {
    for (const scenario of ["credential", "document", "probe"] as const) {
        const started = deferred<void>(), response = deferred<Response>();
        const { client, state, cleared, confirmed } = fixture(async url => {
            if (scenario === "probe" && !String(url).endsWith("/me"))
                return failed(404);
            started.resolve();
            return response.promise;
        });
        const status = scenario === "credential" ? 401 : 404;
        const pending = assert.rejects(client.requestJson("original", {}, { policy: scenario === "probe" ? "scoped" : "currentDocument" }), isFailure(status));
        await started.promise;
        state.requestEpoch++;
        state.sessionId = "next-doc";
        if (scenario !== "document") {
            state.epoch++;
            state.actor = "bob";
            state.credential = "bob-credential";
        }
        response.resolve(scenario === "probe" ? Response.json({ actor: "alice", deployment: "fixture", generation: 2, version: "fixture" }) : failed(status));
        await pending;
        assert.deepEqual(cleared, []);
        assert.deepEqual(confirmed, []);
        assert.equal(state.sessionId, "next-doc");
    }
});

test("the current credential is cleared when the server rejects it", async () => {
    const { client, state, cleared } = fixture(async () => failed(401));
    await assert.rejects(client.requestJson("me", undefined, { policy: "identity" }), isFailure(401));
    assert.deepEqual(cleared, [{ reason: message("hostedShell.credentialsInvalidCacheCleared"), clearToken: true }]);
    assert.equal(state.credential, "");
});

test("non-JSON editor refusals retain HTTP status for the composition queue", async () => {
    for (const status of [400, 413, 422, 429, 503]) {
        const { client, state, cleared } = fixture(async () => new Response("<html>gateway</html>", { status }));
        await assert.rejects(client.requestJson("editor/edit", { sessionId: state.sessionId }, { policy: "currentDocument" }),
            error => error instanceof HostedError && error.httpStatus === status && error.code === "invalidResponse");
        assert.deepEqual(cleared, []);
    }
});

test("an empty or malformed error response still enforces its HTTP failure policy", async () => {
    const { client, state, cleared } = fixture(async () => new Response(null, { status: 401 }));
    await assert.rejects(client.requestJson("me", undefined, { policy: "identity" }), isFailure(401, "invalidResponse"));
    assert.deepEqual(cleared, [{ reason: message("hostedShell.credentialsInvalidCacheCleared"), clearToken: true }]);
    assert.equal(state.credential, "");
    const duplicate = fixture(async () => new Response('{"error":null,"error":null}', { status: 404 }));
    await assert.rejects(duplicate.client.requestJson("editor/map", { sessionId: duplicate.state.sessionId }, { policy: "currentDocument" }), isFailure(404, "invalidResponse"));
    assert.deepEqual(duplicate.cleared, [{ reason: message("hostedShell.objectAuthorizationChangedRefreshDocuments"), clearToken: false }]);
});

test("Query scope refusal is limited to the active Query and a verified identity", async () => {
    for (const scenario of ["same", "independent", "new-query", "unverified", "revoked"] as const) {
        const started = deferred<void>(), probe = deferred<Response>();
        const { client, identity, state, cleared, refused, confirmed } = fixture(async url => {
            if (!String(url).endsWith("/me"))
                return failed(404);
            started.resolve();
            return probe.promise;
        });
        const pending = assert.rejects(client.requestJson("query", {}, { policy: scenario === "independent" ? "independentQuery" : "query" }), isFailure(404));
        await started.promise;
        if (scenario === "new-query") state.queryVersion++;
        probe.resolve(Response.json(scenario === "unverified" ? {} : { ...identity, generation: scenario === "revoked" ? 2 : identity.generation }));
        await pending;
        assert.deepEqual(refused, scenario === "same" ? [message("hostedShell.queryObjectOrScopeUnavailable")]
            : scenario === "unverified" ? [message("hostedShell.queryEligibilityUnverified")] : []);
        assert.deepEqual(cleared, scenario === "revoked" ? [{ reason: message("hostedShell.authorizationChangedRefreshDocuments"), clearToken: false }] : []);
        assert.deepEqual(confirmed, scenario === "revoked" ? [{ ...identity, generation: 2 }] : []);
    }
});

test("overloaded read-only preview retries exact bytes and leaves the original save to operation recovery", async () => {
    let waits = 0;
    const calls: { path: string; body: unknown }[] = [];
    const { client, identity, cleared } = fixture(async (url, init) => {
        const path = String(url);
        calls.push({ path, body: init?.body });
        return path.endsWith("/me") ? Response.json(identity) : failed(path.endsWith("/operation") ? 404 : 429);
    }, { waitForCompiler: async () => { waits++; if (waits === 1) preview.source = "later input"; } });
    const preview = { sessionId: "alice-doc", source: "confirmed preview 😀" };
    const exactPreview = JSON.stringify(preview);
    await assert.rejects(client.requestJson("preview", preview, { policy: "preview" }), isFailure(429));
    assert.equal(waits, 5);
    assert.deepEqual(calls, Array.from({ length: 6 }, () => ({ path: "/api/hosted/preview", body: exactPreview })));
    const save = { sessionId: "alice-doc", operationId: "original-id", source: "exact save" };
    await assert.rejects(client.requestJson("save", save, { policy: "currentDocument" }), isFailure(429));
    const operation = { resource: "original-alias", operationId: save.operationId };
    await assert.rejects(client.requestJson("operation", operation, { policy: "scoped" }), isFailure(404));
    assert.equal(waits, 5);
    assert.deepEqual(calls.slice(6), [
        { path: "/api/hosted/save", body: JSON.stringify(save) },
        { path: "/api/hosted/operation", body: JSON.stringify(operation) },
        { path: "/api/hosted/me", body: undefined },
    ]);
    assert.deepEqual(cleared, []);
});

test("a pending Preview retry and a pending author Draft continuation cannot dispatch for a different actor", async () => {
    for (const policy of ["preview", "draftInput"] as const) {
        const started = deferred<void>(), continuation = deferred<void>();
        const wait = () => { started.resolve(); return continuation.promise; };
        const calls: string[] = [];
        const { client, state } = fixture(async (_url, init) => {
            calls.push(new Headers(init?.headers).get("Authorization")!);
            return failed(429);
        }, { waitForCompiler: wait, resumeDraftInput: wait });
        const pending = assert.rejects(client.requestJson(policy === "preview" ? "preview" : "draft", { sessionId: state.sessionId }, { policy }));
        await started.promise;
        state.requestEpoch++;
        state.epoch++;
        state.actor = "bob";
        state.credential = "bob-credential";
        continuation.resolve();
        await pending;
        assert.deepEqual(calls, policy === "preview" ? ["Bearer alice-credential"] : []);
    }
});
