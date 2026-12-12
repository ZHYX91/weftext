import test from "node:test";
import assert from "node:assert/strict";
import { ApiError } from "./api-error";
import { parseUiMessage, renderUiMessage } from "./ui-locale";

function deferred<T>() {
    let resolve!: (value: T) => void;
    const promise = new Promise<T>(done => { resolve = done; });
    return { promise, resolve };
}

async function withTransport(fetch: typeof globalThis.fetch, run: (api: typeof import("./api")) => Promise<void>): Promise<void> {
    const globals = globalThis as unknown as Record<string, unknown>;
    const saved = new Map(["location", "sessionStorage", "fetch"].map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)]));
    Object.defineProperty(globalThis, "location", { configurable: true, value: { hash: "", pathname: "/", search: "" } });
    Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: { getItem: () => null } });
    Object.defineProperty(globalThis, "fetch", { configurable: true, value: fetch });
    try { await run(await import("./api")); }
    finally { for (const [name, descriptor] of saved) if (descriptor) Object.defineProperty(globalThis, name, descriptor); else delete globals[name]; }
}

test("a damaged local reply keeps its HTTP status without accepting the body", async () => {
    for (const status of [200, 413, 503]) {
        await withTransport(async () => new Response("not a JSON response", { status }), async ({api}) => {
            await assert.rejects(api("/api/edit", {}), (error: unknown) =>
                error instanceof ApiError && error.code === "invalidResponse" && error.httpStatus === status);
        });
    }
});

test("the actual local HTTP transport rejects duplicate fields before decoding and preserves safe message integers", async () => {
    const globals = globalThis as unknown as Record<string, unknown>;
    const saved = new Map(["location", "sessionStorage", "fetch"].map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)]));
    const replies: Response[] = [];
    Object.defineProperty(globalThis, "location", { configurable: true, value: { hash: "", pathname: "/", search: "" } });
    Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: { getItem: () => null } });
    Object.defineProperty(globalThis, "fetch", { configurable: true, value: async () => { const response = replies.shift(); assert.ok(response); return response; } });
    try {
        const { api } = await import("./api");
        for (const body of ['{"value":{"key":"common.save","key":"common.close","params":{}}}', '{"error":{"code":"first","code":"second","explanation":{"key":"common.save","params":{}},"diagnostics":[],"causes":[]}}']) {
            replies.push(new Response(body, { status: body.includes('"error"') ? 409 : 200 }));
            await assert.rejects(api("/api/test"), (error: unknown) => error instanceof ApiError && error.code === "invalidResponse");
        }
        replies.push(new Response('{"value":{"key":"reminder.missed","params":{"count":9007199254740991.0}}}'));
        const response = await api<{value: unknown}>("/api/test"), spec = parseUiMessage(response.value);
        assert.ok(spec); assert.match(renderUiMessage("en-US", spec), /9007199254740991/);
        replies.push(new Response('{"error":{"code":"unavailable","explanation":{"key":"common.operation","params":{"operationId":"原号\\u0000😀"}},"diagnostics":[{"origin":"typst","text":"原诊断\\ud800"}],"causes":[]}}', {status:409}));
        await assert.rejects(api("/api/test"), (error: unknown) => error instanceof ApiError && error.code === "unavailable" && error.diagnostics[0].text === "原诊断\ud800" && renderUiMessage("en-US", error.explanation).endsWith("原号\0😀"));
        const failure = { code: "sync-failure", explanation: { key: "common.unavailable", params: {} }, diagnostics: [], causes: [] };
        for (const error of [null, failure]) {
            const progress = { requestId: "original-sync", status: error ? "failed" : "running", sentObjects: 0, receivedObjects: 0, error };
            replies.push(new Response(JSON.stringify(progress), { status: 200 }));
            assert.deepEqual(await api("/api/test"), progress, "a successful result's own error slot is not an API failure envelope");
        }
        replies.push(new Response(JSON.stringify({ error: failure }), { status: 200 }));
        await assert.rejects(api("/api/test"), (error: unknown) => error instanceof ApiError && error.code === "sync-failure");
        assert.equal(replies.length, 0);
    } finally {
        for (const [name, descriptor] of saved) if (descriptor) Object.defineProperty(globalThis, name, descriptor); else delete globals[name];
    }
});

test("the native Draft branch uses the same strict typed error decoder without HTTP or legacy message adoption", async () => {
    const globals = globalThis as unknown as Record<string, unknown>;
    const names = ["window", "location", "sessionStorage", "fetch"], saved = new Map(names.map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)]));
    let listener!: (event: {data: unknown}) => void;
    let reply: unknown;
    const sent: {type: string; surfaceId: string; surfaceEpoch: string; requestId: string; request: {body: unknown}}[] = [];
    Object.defineProperty(globalThis, "location", { configurable: true, value: { hash: "", pathname: "/", search: "" } });
    Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: { getItem: () => null } });
    Object.defineProperty(globalThis, "fetch", { configurable: true, value: () => { throw new Error("A bound native Draft call must not use HTTP"); } });
    Object.defineProperty(globalThis, "window", { configurable: true, value: { chrome: {webview: {
        addEventListener(_kind: string, callback: typeof listener) { listener = callback; },
        postMessage(envelope: typeof sent[number]) { sent.push(envelope); listener({data: {type: "core-draft-result", surfaceId: envelope.surfaceId, surfaceEpoch: envelope.surfaceEpoch, requestId: envelope.requestId, body: reply}}); },
    }} } });
    try {
        const {api} = await import("./api"), {bindNativeDraftSurface} = await import("./native-draft");
        bindNativeDraftSurface({surfaceId: "owned-surface", surfaceEpoch: "owned-epoch"});
        await assert.rejects((api as (...args: unknown[]) => Promise<unknown>)("/api/draft", {}, new AbortController().signal), TypeError);
        assert.equal(sent.length, 0, "an invalid third argument cannot enter the bound native Draft port");
        const body = {sessionId: "7b67f37a-5c73-4a41-9951-798e67c639d5", source: "本人原文😀\r\n"};
        reply = {error: {code: "draftChanged", explanation: {key: "common.operation", params: {operationId: "original-id"}}, diagnostics: [{origin: "typst", text: "原诊断\ud800"}], causes: []}};
        await assert.rejects(api("/api/draft", body), (error: unknown) => error instanceof ApiError && error.code === "draftChanged" && error.diagnostics[0].text === "原诊断\ud800" && renderUiMessage("en-US", error.explanation).endsWith("original-id"));
        reply = {error: {code: "draftChanged", message: "old untyped message", diagnostics: [], causes: []}};
        await assert.rejects(api("/api/draft", body), (error: unknown) => error instanceof ApiError && error.code === "invalidResponse");
        assert.equal(sent.length, 2); assert.deepEqual(sent[0].request.body, body); assert.deepEqual(sent[1].request.body, body);
        assert.notEqual(sent[0].requestId, sent[1].requestId);
    } finally {
        for (const [name, descriptor] of saved) if (descriptor) Object.defineProperty(globalThis, name, descriptor); else delete globals[name];
    }
});

test("ordinary JSON does not reserve a Query ticket and Query routes are checked before dispatch", async () => {
    const requests: { path: string; init?: RequestInit }[] = [];
    await withTransport(async (path, init) => {
        requests.push({ path: String(path), init });
        return Response.json({ status: "saved" });
    }, async ({ api, queryApi }) => {
        assert.deepEqual(await api("/api/save", { operationId: "original" }), { status: "saved" });
        assert.deepEqual(requests.map(request => request.path), ["/api/save"]);
        assert.equal(new Headers(requests[0].init?.headers).get("X-Weftext-Query-Run"), null);
        await assert.rejects(queryApi("/api/save", {}, new AbortController().signal), TypeError);
        assert.equal(requests.length, 1, "an invalid Query route cannot even reserve a ticket");
    });
});

test("Query cancellation dispatches the original execution once and waits for the same ticket's ACK", { timeout: 5000 }, async () => {
    const executionStarted = deferred<void>(), cancellationStarted = deferred<void>();
    const execution = deferred<Response>(), cancellation = deferred<Response>();
    const requests: { path: string; init?: RequestInit }[] = [];
    await withTransport(async (path, init) => {
        requests.push({ path: String(path), init });
        if (path === "/api/query/prepare") return Response.json({ runId: "original-ticket" });
        if (path === "/api/query/embedded/run") { executionStarted.resolve(); return execution.promise; }
        assert.equal(path, "/api/query/cancel"); cancellationStarted.resolve(); return cancellation.promise;
    }, async ({ queryApi }) => {
        const controller = new AbortController();
        const pending = queryApi("/api/query/embedded/run", { serial: 7 }, controller.signal);
        await executionStarted.promise;
        controller.abort(); await cancellationStarted.promise;
        execution.resolve(Response.json({ error: { code: "queryCancelled", explanation: { key: "common.unavailable", params: {} }, diagnostics: [], causes: [] } }, { status: 409 }));
        let settled = false;
        const rejected = assert.rejects(pending, (error: unknown) => error instanceof ApiError && error.code === "queryCancelled").then(() => { settled = true; });
        await new Promise(resolve => setImmediate(resolve));
        assert.equal(settled, false);
        cancellation.resolve(Response.json({ status: "cancelled" })); await rejected;
        assert.deepEqual(requests.map(request => request.path), ["/api/query/prepare", "/api/query/embedded/run", "/api/query/cancel"]);
        assert.equal(new Headers(requests[1].init?.headers).get("X-Weftext-Query-Run"), "original-ticket");
        assert.deepEqual(JSON.parse(String(requests[2].init?.body)), { runId: "original-ticket" });
        assert.equal(requests[1].init?.signal, undefined, "business cancellation must retain the execution response");
    });
});


test("an ordinary request rejects an extra signal before HTTP or native dispatch", async () => {
    let calls = 0;
    await withTransport(async () => { calls++; return Response.json({}); }, async ({ api }) => {
        const invalid = api as (...args: unknown[]) => Promise<unknown>;
        for (const path of ["/api/query/run", "/api/draft"])
            await assert.rejects(invalid(path, {}, new AbortController().signal),
                (error: unknown) => error instanceof TypeError && error.message.includes("queryApi"));
        assert.equal(calls, 0);
    });
});
