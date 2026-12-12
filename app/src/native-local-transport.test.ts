import test from "node:test";
import assert from "node:assert/strict";
import { ApiError } from "./api-error";
import { isAppleSettledProfileEntry, isLinuxControlledViewer, isAppleSettledProfileResponse, nativeLocalPlatform, nativeLocalTransport } from "./native-local-transport";
import { submitOriginal, TerminatedAttempt } from "./original-operation";

const owner = {
    ownerId: "10000000-0000-4000-8000-000000000001",
    ownerGeneration: "10000000-0000-4000-8000-000000000002",
    surfaceId: "10000000-0000-4000-8000-000000000003",
    surfaceEpoch: "10000000-0000-4000-8000-000000000004",
};
const nativeContract = {
    schemaVersion: 1, binding: owner,
    calls: [
        { path: "/api/bootstrap", kind: "capabilities", method: "get" },
        { path: "/api/open", kind: "open", method: "post" },
        { path: "/api/render", kind: "render", method: "post" },
        { path: "/api/save", kind: "save", method: "post" },
        { path: "/api/session/release", kind: "sessionRelease", method: "post" },
    ],
};
type Request = typeof owner & { requestId: string; schemaVersion: number; kind: string; bodyBase64: string };
type NativeApi = typeof import("./api");
const apple = "weftext-bundle://app/index.html";
const android = "https://appassets.androidplatform.net/index.html";
const generation = "10000000-0000-4000-8000-000000000005";
const objectName = "weftextNative_" + generation.replaceAll("-", "");
const encoded = (text: string) => Buffer.from(text, "utf-8").toString("base64");
const envelope = (request: Request, body: string, status = 200) => ({
    schemaVersion: 1, ...owner, requestId: request.requestId, status, contentType: "application/json", bodyBase64: encoded(body),
});
const code = (expected: string) => (error: unknown) => error instanceof ApiError && error.code === expected;

async function nativeWindow(
    address: string, exposed: Record<string, unknown>,
    run: (api: NativeApi, view: EventTarget) => Promise<void>,
): Promise<void> {
    const keys = ["window", "location", "sessionStorage", "fetch"];
    const previous = new Map(keys.map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)]));
    const location = new URL(address), counters = { fetch: 0, storage: 0 };
    const view = Object.assign(new EventTarget(), { document: {}, location });
    Object.assign(view, { top: view, ...exposed });
    for (const [key, value] of Object.entries({
        window: view, location,
        fetch: () => { counters.fetch++; throw new Error("Native asset origins cannot use HTTP for business requests"); },
        sessionStorage: { getItem() { counters.storage++; }, setItem() { counters.storage++; } },
    })) Object.defineProperty(globalThis, key, { configurable: true, value });
    try {
        await run(await import("./api"), view);
        assert.deepEqual(counters, { fetch: 0, storage: 0 });
    } finally {
        view.dispatchEvent(new Event("pagehide"));
        for (const [key, descriptor] of previous)
            if (descriptor) Object.defineProperty(globalThis, key, descriptor); else Reflect.deleteProperty(globalThis, key);
    }
}

function announce(view: EventTarget, localContract: unknown): void {
    view.dispatchEvent(new CustomEvent("weftext-native-surface", {
        detail: { objectName, generation, ...(localContract === undefined ? {} : { localContract }) },
    }));
}

test("browser fixture query parameters never enable production native transport", () => {
    for (const query of ["?controlled-author-fixture", "?controlled-author-fixture=managed"]) {
        const location = new URL("http://127.0.0.1:3000/index.html" + query);
        assert.equal(nativeLocalPlatform(location), undefined);
    }
});

test("only the exact top-level bundled port opts into the Linux read-only view", () => {
    const view = { location: new URL(apple) } as unknown as Window & { weftextNative?: unknown };
    Object.assign(view, { top: view });
    assert.equal(isLinuxControlledViewer(view), false);
    view.weftextNative = { call() {}, viewerRole: "linuxControlledReadOnly" };
    assert.equal(isLinuxControlledViewer(view), true);
    Object.assign(view, { top: {} });
    assert.equal(isLinuxControlledViewer(view), false);
    Object.assign(view, { top: view, location: new URL("http://127.0.0.1:3000/index.html") });
    assert.equal(isLinuxControlledViewer(view), false);
});

test("the Apple settled-profile entry requires an exact Capabilities-only bundle binding and response", async () => {
    const bootstrap = { version: "0.7.0-rc.11", platform: "macos", initialDocument: null, initialDocumentError: null, recoveries: [], capabilities: {
        ordinaryFiles: false, folderNodes: false, sourceEditing: false, boundedRichEditing: false, nativeTypst: false,
        serverSync: false, officeExport: false, localNoteTimeline: false, embeddedQueryViews: false,
    } };
    const localContract = { ...nativeContract, calls: [nativeContract.calls[0]] };
    const requests: string[] = [];
    const port = { localContract, call(wire: string) {
        const request = JSON.parse(Buffer.from(wire, "base64").toString("utf-8")) as Request;
        requests.push(request.kind);
        return encoded(JSON.stringify(envelope(request, JSON.stringify(bootstrap))));
    } };
    await nativeWindow(apple, { weftextNative: port }, async ({ api }) => {
        assert.equal(isAppleSettledProfileEntry(), true);
        assert.deepEqual(requests, []);
        assert.equal(isAppleSettledProfileResponse(await api("/api/bootstrap")), true);
        assert.deepEqual(requests, ["capabilities"]);
    });
    for (const [address, bridge] of [[apple, { ...port, localContract: nativeContract }],
        [apple, { ...port, viewerRole: "linuxControlledReadOnly" }], ["https://example.test/index.html", port]] as const) {
        const view = { location: new URL(address), weftextNative: bridge } as unknown as Window;
        Object.assign(view, { top: view });
        assert.equal(isAppleSettledProfileEntry(view), false);
    }
    assert.equal(isAppleSettledProfileResponse({ ...bootstrap, platform: "ios" }), true);
    assert.equal(isAppleSettledProfileResponse({ ...bootstrap, platform: "android" }), false);
    assert.equal(isAppleSettledProfileResponse({ ...bootstrap, capabilities: { ...bootstrap.capabilities, sourceEditing: true } }), false);
    assert.equal(isAppleSettledProfileResponse({ ...bootstrap, initialDocument: {} }), false);
});

test("native call availability checks the verified binding and the exact path, kind and method", async () => {
    const save = { path: "/api/save", kind: "save", method: "post" } as const;
    await nativeWindow(apple, { weftextNative: { localContract: nativeContract, call() { assert.fail("Capability check must not dispatch"); } } }, async (_api, view) => {
        const transport = nativeLocalTransport()!;
        assert.equal(await transport.offers([save]), true);
        assert.equal(await transport.offers([save, { path: "/api/operations/status", kind: "operationStatus", method: "post" }]), false);
        assert.equal(await transport.offers([{ ...save, kind: "saveAs" }]), false);
        assert.equal(await transport.offers([{ ...save, method: "get" }]), false);
        view.dispatchEvent(new Event("pagehide"));
        assert.equal(await transport.offers([save]), false);
    });
    await nativeWindow(apple, { weftextNative: { localContract: { ...nativeContract, binding: {} }, call() { assert.fail(); } } }, async () => {
        await assert.rejects(nativeLocalTransport()!.offers([save]), code("nativeLocalUnavailable"));
    });
});

test("native admission capacity positively terminates a Save that never reached its port", async () => {
    const seen: string[] = [];
    let ready!: () => void, release!: () => void;
    const full = new Promise<void>(resolve => { ready = resolve; });
    const paused = new Promise<void>(resolve => { release = resolve; });
    await nativeWindow(apple, { weftextNative: { localContract: nativeContract, call: async (wire: string) => {
        const request = JSON.parse(Buffer.from(wire, "base64").toString("utf-8")) as Request;
        seen.push(request.kind);
        if (seen.length === 8) ready();
        await paused;
        return encoded(JSON.stringify(envelope(request, "{}")));
    } } }, async ({ api }) => {
        const inFlight = Array.from({length: 8}, () => api("/api/render", {}));
        try {
            await full;
            await assert.rejects(submitOriginal(api, "/api/save", { operationId: "original" }, "save"),
                (error: unknown) => error instanceof TerminatedAttempt && code("nativeLocalBusy")(error.originalError));
            assert.deepEqual(seen, Array(8).fill("render"));
        } finally {
            release();
            await Promise.all(inFlight);
        }
    });
});

test("only a direct unsent IPC Promise rejection from the original GTK author terminates initial submission", async () => {
    const operationId = "original";
    const localContract = { ...nativeContract, calls: [...nativeContract.calls,
        { path: "/api/operations/status", kind: "operationStatus", method: "post" },
    ] };
    for (const failure of ["gtk-promise", "apple-promise", "gtk-throw", "gtk-wire", "gtk-replaced"] as const) {
        const seen: string[] = [];
        await nativeWindow(apple, { weftextNative: { localContract, viewerRole: failure === "apple-promise" ? undefined : "linuxControlledAuthor",
            call(wire: string) {
                const request = JSON.parse(Buffer.from(wire, "base64").toString("utf-8")) as Request;
                seen.push(request.kind);
                const reply = (body: string, status?: number) => Promise.resolve(encoded(JSON.stringify(envelope(request, body, status))));
                if (request.kind === "operationStatus") return reply(JSON.stringify({operationId, status: "committed"}));
                if (failure === "gtk-throw") throw "nativeLocalNotSubmitted";
                if (failure === "gtk-replaced") Object.assign(window, { weftextNative: {} });
                if (failure === "gtk-wire") return reply(JSON.stringify({ error: {
                    code: "nativeLocalNotSubmitted", explanation: { key: "common.unavailable", params: {} }, diagnostics: [], causes: [],
                } }), 409);
                return Promise.reject("nativeLocalNotSubmitted");
            },
        } }, async ({ api }) => {
            const saving = submitOriginal(api, "/api/save", { operationId }, "save");
            if (failure === "gtk-promise") {
                await assert.rejects(saving, (error: unknown) => error instanceof TerminatedAttempt && code("nativeLocalNotSubmitted")(error.originalError));
                assert.deepEqual(seen, ["save"]);
            } else {
                assert.equal((await saving).status, "committed");
                assert.deepEqual(seen, ["save", "operationStatus"]);
            }
        });
    }
    await nativeWindow(apple, { weftextNative: { localContract, viewerRole: "linuxControlledAuthor", call: () => Promise.reject("nativeLocalNotSubmitted") } }, async ({ api }) => {
        await assert.rejects(submitOriginal(api, "/api/save", { operationId }, "save", true), code("nativeLocalNotSubmitted"));
    });
});

test("the Apple bridge uses the fixed Core envelope and preserves UTF-8 JSON and Blob replies", async () => {
    const seen: Request[] = [];
    let responseText = '{"source":"原稿😀\\r\\n"}';
    await nativeWindow(apple, { weftextNative: { localContract: nativeContract, call: async (wire: string) => {
        const request = JSON.parse(Buffer.from(wire, "base64").toString("utf-8")) as Request;
        seen.push(request);
        return encoded(JSON.stringify(envelope(request, responseText)));
    } } }, async ({ api, apiBlob, queryApi }) => {
        assert.deepEqual(await api("/api/bootstrap"), { source: "原稿😀\r\n" });
        const body = { sessionId: "source-session", source: "作者😀\r\n", operationId: "original-operation" };
        assert.deepEqual(await api("/api/save", body), { source: "原稿😀\r\n" });
        assert.deepEqual(await api("/api/open", { sessionId: body.sessionId }), { source: "原稿😀\r\n" });
        assert.deepEqual(await api("/api/session/release", { sessionId: body.sessionId }), { source: "原稿😀\r\n" });
        responseText = '{"source":"精确字节😀"}';
        const blob = await apiBlob("/api/render", { sessionId: body.sessionId, serial: 1, source: body.source });
        assert.equal(blob.type, "application/json");
        assert.deepEqual(new Uint8Array(await blob.arrayBuffer()), new Uint8Array(Buffer.from(responseText)));
        await assert.rejects(api("/api/admin"), code("nativeLocalOperationUnavailable"));
        await assert.rejects(api("/api/bootstrap", {}), code("nativeLocalOperationUnavailable"));
        await assert.rejects(api("/api/open"), code("nativeLocalOperationUnavailable"));
        await assert.rejects(queryApi("/api/query/run", {}, new AbortController().signal), code("nativeLocalOperationUnavailable"));
        assert.deepEqual(seen.map(item => item.kind), ["capabilities", "save", "open", "sessionRelease", "render"]);
        assert.equal(seen[0].bodyBase64, "");
        assert.deepEqual(Buffer.from(seen[1].bodyBase64, "base64"), Buffer.from(JSON.stringify(body)));
        assert.equal(new Set(seen.map(call => call.requestId)).size, 5);
        for (const request of seen) {
            const { requestId, schemaVersion, kind, bodyBase64, ...binding } = request;
            assert.match(requestId, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
            assert.equal(schemaVersion, 1);
            assert.deepEqual(binding, owner);
            assert.ok(kind);
            assert.equal(typeof bodyBase64, "string");
        }
    });
});

test("native business errors preserve typed diagnostics, while wrong bindings and malformed bytes fail", async () => {
    const typed = '{"error":{"code":"draftChanged","explanation":{"key":"common.unavailable","params":{}},"diagnostics":[{"origin":"typst","text":"原诊断\\ud800"}],"causes":[]}}';
    const replies: ((request: Request) => unknown)[] = [
        request => envelope(request, typed, 409),
        request => ({ ...envelope(request, "{}"), ownerGeneration: owner.surfaceEpoch }),
        request => envelope(request, '{"duplicate":1,"duplicate":2}'),
        request => ({ ...envelope(request, ""), bodyBase64: "YR==" }),
        request => ({ ...envelope(request, ""), bodyBase64: "/w==" }),
        request => ({ ...envelope(request, "{}"), contentType: "application/json\n" }),
    ];
    await nativeWindow(apple, { weftextNative: { localContract: nativeContract, call: async (wire: string) =>
        encoded(JSON.stringify(replies.shift()!(JSON.parse(Buffer.from(wire, "base64").toString("utf-8"))))) } }, async ({ api }) => {
        await assert.rejects(api("/api/save", {}), (error: unknown) => error instanceof ApiError
            && error.code === "draftChanged" && error.diagnostics[0].text === "原诊断\ud800");
        while (replies.length) await assert.rejects(api("/api/bootstrap"), code("invalidResponse"));
    });
});

test("reserved origins fail closed without an original top-frame bridge and Core binding", async () => {
    await nativeWindow(apple, { weftextNative: { call() { throw new Error("unqualified call"); } } }, async ({ api }) => {
        await assert.rejects(api("/api/bootstrap"), code("nativeLocalUnavailable"));
    });
    await nativeWindow(apple, { top: {} }, async ({ api }) => {
        await assert.rejects(api("/api/bootstrap"), code("nativeLocalUnavailable"));
    });
    await nativeWindow(apple + "#token=unrelated", {}, async ({ api }) => {
        await assert.rejects(api("/api/bootstrap"), code("nativeLocalUnavailable"));
    });
    await nativeWindow(android, {}, async ({ api }, view) => {
        const bootstrap = api("/api/bootstrap");
        const rejected = assert.rejects(bootstrap, code("nativeLocalUnavailable"));
        announce(view, undefined);
        await rejected;
    });
});

test("Android correlates out-of-order responses and retires pending delivery without retry", async () => {
    const sent: Request[] = [];
    const port = {
        onmessage: null as ((event: { data: string }) => void) | null,
        postMessage(wire: string) { sent.push(JSON.parse(wire)); },
    };
    await nativeWindow(android, { [objectName]: port }, async ({ api, nativeApiIdle, freezeNativeApi }, view) => {
        const first = api("/api/open", { path: "原稿.typ" });
        const second = api("/api/save", { operationId: "original" });
        assert.equal(nativeApiIdle(), false);
        assert.equal(sent.length, 0);
        announce(view, nativeContract);
        await new Promise(resolve => setImmediate(resolve));
        assert.deepEqual(sent.map(call => call.kind), ["open", "save"]);
        assert.equal(freezeNativeApi(), false);
        port.onmessage!({ data: JSON.stringify({ ...envelope(sent[0], "null"), surfaceEpoch: owner.ownerGeneration }) });
        port.onmessage!({ data: JSON.stringify(envelope(sent[1], '{"status":"saved"}')) });
        assert.deepEqual(await second, { status: "saved" });
        assert.equal(nativeApiIdle(), false);
        port.onmessage!({ data: JSON.stringify(envelope(sent[0], '{"opened":true}')) });
        assert.deepEqual(await first, { opened: true });
        assert.equal(nativeApiIdle(), true);

        const outstanding = Array.from({ length: 8 }, (_, index) =>
            assert.rejects(api("/api/save", { operationId: "original-" + index }), code("nativeLocalResultUnknown")));
        await assert.rejects(api("/api/save", { operationId: "too-many" }), code("nativeLocalBusy"));
        assert.equal(sent.length, 10);
        const receive = port.onmessage!;
        view.dispatchEvent(new Event("pagehide"));
        assert.equal(port.onmessage, null);
        receive({ data: JSON.stringify(envelope(sent[2], '{"status":"saved"}')) });
        await Promise.all(outstanding);
        await assert.rejects(api("/api/bootstrap"), code("nativeLocalUnavailable"));
        assert.equal(sent.length, 10);
        assert.equal(nativeApiIdle(), true);
    });
});
