import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import { ApiError, decodeApiError } from "./api-error";
import { cancellableQuery } from "./cancellable-query";
import { readStrictJsonResponse } from "./strict-json";
import { sameHostedQueryIdentity } from "./hosted-state";
import { UiError, message as uiMessage } from "./ui-locale";

const source = ts.createSourceFile("hosted.ts", readFileSync(new URL("./hosted.ts", import.meta.url), "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
const names = new Set(["requestJson", "requestBytes", "runHostedQuery", "sendHostedRequest"]);
const selected = source.statements.filter(node => ts.isFunctionDeclaration(node) && node.name && names.has(node.name.text)
    || ts.isClassDeclaration(node) && node.name?.text === "HostedError");
assert.equal(selected.length, names.size + 1, "exercise the production delivery and error paths");
const compiled = ts.transpileModule(selected.map(node => node.getText(source)).join("\n"), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None } }).outputText;

function deferred<T>() {
    let resolve!: (value: T) => void;
    const promise = new Promise<T>(done => { resolve = done; });
    return { promise, resolve };
}
function fixture(fetch: typeof globalThis.fetch) {
    const context: any = { fetch, token: "fixture-only-credential", requestEpoch: 0, authorizationEpoch: 0,
        identity: { actor: "fixture-actor", deployment: "fixture-deployment", generation: 1 }, doc: undefined,
        queries: { version: 0 }, recoveryContinuations: new WeakMap(), retiredStructureSessions: new Set(), retiredStructureSources: new Set(),
        cancellableQuery, readStrictJsonResponse, sameHostedQueryIdentity, ApiError, decodeApiError, UiError, uiMessage, setTimeout };
    vm.runInNewContext(compiled, context);
    return context;
}

test("Hosted JSON and bytes have explicit delivery contracts and transport abort stays a named option", async () => {
    const requests: { path: string; init?: RequestInit }[] = [];
    const body = new Uint8Array([0, 1, 255]);
    const client = fixture(async (path, init) => {
        requests.push({ path: String(path), init });
        return String(path).endsWith("download/chunk") ? new Response(body) : Response.json({ active: true });
    });
    const controller = new AbortController();
    assert.deepEqual(await client.requestJson("session/keepalive", { sessionId: "original-session" }, { signal: controller.signal }), { active: true });
    assert.equal(requests[0].init?.signal, controller.signal);
    assert.equal(new Headers(requests[0].init?.headers).get("X-Weftext-Query-Run"), null);
    assert.deepEqual(new Uint8Array(await client.requestBytes("download/chunk", { ticket: "original-download", offset: 0 })), body);
    assert.equal(requests.length, 2);
});

test("Hosted Query cancellation keeps one execution and its original authorization until the ACK", { timeout: 5000 }, async () => {
    const executionStarted = deferred<void>(), cancellationStarted = deferred<void>();
    const execution = deferred<Response>(), cancellation = deferred<Response>();
    const requests: { path: string; init?: RequestInit }[] = [];
    const client = fixture(async (path, init) => {
        requests.push({ path: String(path), init });
        if (String(path).endsWith("query/prepare")) return Response.json({ runId: "original-ticket" });
        if (String(path).endsWith("query/embedded/run")) { executionStarted.resolve(); return execution.promise; }
        assert.equal(path, "/api/hosted/query/cancel"); cancellationStarted.resolve(); return cancellation.promise;
    });
    const controller = new AbortController();
    const pending = client.runHostedQuery("query/embedded/run", { serial: 7 }, controller.signal);
    await executionStarted.promise; controller.abort(); await cancellationStarted.promise;
    execution.resolve(Response.json({ error: { code: "queryCancelled", explanation: { key: "common.unavailable", params: {} }, diagnostics: [], causes: [] } }, { status: 409 }));
    let settled = false;
    const rejected = assert.rejects(pending, (error: any) => error.code === "queryCancelled").then(() => { settled = true; });
    await new Promise(resolve => setImmediate(resolve)); assert.equal(settled, false);
    cancellation.resolve(Response.json({ status: "cancelled" })); await rejected;
    assert.deepEqual(requests.map(request => request.path), ["/api/hosted/query/prepare", "/api/hosted/query/embedded/run", "/api/hosted/query/cancel"]);
    assert.equal(new Headers(requests[1].init?.headers).get("X-Weftext-Query-Run"), "original-ticket");
    assert.equal(requests[1].init?.signal, undefined);
    assert.deepEqual(JSON.parse(String(requests[2].init?.body)), { runId: "original-ticket" });
});

test("an authorization change after Query reservation cannot dispatch business work under a new actor", async () => {
    const prepared = deferred<Response>(), started = deferred<void>();
    const requests: string[] = [];
    const client = fixture(async path => { requests.push(String(path)); started.resolve(); return prepared.promise; });
    const pending = client.runHostedQuery("query", {}, new AbortController().signal);
    await started.promise; client.token = "another-fixture-credential"; client.requestEpoch++;
    prepared.resolve(Response.json({ runId: "original-ticket" }));
    await assert.rejects(pending);
    assert.deepEqual(requests, ["/api/hosted/query/prepare"]);
});
