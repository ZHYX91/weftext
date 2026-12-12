import assert from "node:assert/strict";
import test from "node:test";
import { applePrivateAuthor, isLinuxControlledAuthor, NativeSurface, type CloseRequest, type DocumentCloseInput, type DocumentCloseProof } from "./native-host";

const address = "weftext-bundle://app/index.html";
const binding = { surfaceId: "surface", surfaceEpoch: "epoch" };
const identity = { ...binding, closeAttemptId: "attempt" };
const input = { sessionId: "session", baseId: "base", sourceDigest: "ab".repeat(32), inputId: "input" };
const receipt = { sessionId: input.sessionId, baseId: input.baseId, sourceDigest: input.sourceDigest, evidence: "savedView", recordDigest: "cd".repeat(32) } as const;

test("the controlled author close port is confined to the original bundle main frame", () => {
    const entry = (href: string, mainFrame: boolean, viewerRole: string) => {
        const view = { location: { href }, weftextNative: { viewerRole } };
        return { ...view, get top() { return mainFrame ? this : view; } } as unknown as Window;
    };
    assert.equal(isLinuxControlledAuthor(entry(address, true, "linuxControlledAuthor")), true);
    assert.equal(isLinuxControlledAuthor(entry(address, false, "linuxControlledAuthor")), false);
    assert.equal(isLinuxControlledAuthor(entry(address + "#other", true, "linuxControlledAuthor")), false);
    assert.equal(isLinuxControlledAuthor(entry("https://app/index.html", true, "linuxControlledAuthor")), false);
    for (const query of ["?controlled-author-fixture", "?controlled-author-fixture=managed"]) {
        assert.equal(isLinuxControlledAuthor(entry(address + query, true, "linuxControlledAuthor")), false);
        assert.equal(isLinuxControlledAuthor(entry("http://127.0.0.1/index.html" + query, true, "linuxControlledAuthor")), false);
    }
    assert.equal(isLinuxControlledAuthor(entry(address, true, "linuxControlledReadOnly")), false);
});

test("the controlled author port carries Core evidence through prepare, freeze and cancellation", async t => {
    const elements = { inert: false };
    const posted: unknown[] = [];
    let onmessage: ((event: { data: unknown }) => void) | undefined;
    let onpost: (value: unknown) => void = () => {};
    const closePort = {
        addEventListener(type: string, listener: (event: { data: unknown }) => void) {
            assert.equal(type, "message");
            onmessage = listener;
        },
        postMessage(value: unknown) { posted.push(value); onpost(value); },
        async prepareDocumentClose(request: CloseRequest & DocumentCloseInput) {
            assert.deepEqual(request, { ...identity, ...input });
            return receipt;
        },
    };
    const prepareCalls = t.mock.method(closePort, "prepareDocumentClose");
    const view = {
        location: { href: address },
        get top() { return this; },
        chrome: { webview: { addEventListener() { assert.fail("The GTK author cannot fall back to the Windows bridge"); } } },
        weftextNative: { viewerRole: "linuxControlledAuthor", closePort: undefined as typeof closePort | undefined },
    };
    const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
    const originalDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
    Object.defineProperty(globalThis, "window", { configurable: true, value: view });
    Object.defineProperty(globalThis, "document", { configurable: true, value: { documentElement: elements, addEventListener() {} } });
    t.after(() => {
        if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow);
        else Reflect.deleteProperty(globalThis, "window");
        if (originalDocument) Object.defineProperty(globalThis, "document", originalDocument);
        else Reflect.deleteProperty(globalThis, "document");
    });
    assert.equal(new NativeSurface("library").isNative, false);
    view.weftextNative.closePort = closePort;
    const surface = new NativeSurface("library");
    const proof = { ...input, ...receipt, kind: "document", ownerId: "owner", ownerGeneration: "generation" } satisfies DocumentCloseProof;
    let frozen = false;
    const listenerEvents: unknown[] = [];
    surface.listen(event => {
        assert.equal(frozen, false);
        assert.equal(elements.inert, false);
        listenerEvents.push(event);
    });
    surface.register("owner", {
        async prepare(request) {
            assert.deepEqual(await surface.prepareDocumentClose(request, input), receipt);
            return [proof];
        },
        freeze(request) { assert.deepEqual(request, identity); frozen = true; return true; },
        thaw() { frozen = false; },
    });
    assert.equal(surface.isNative, true);
    surface.markReady();
    assert.deepEqual(posted.at(-1), { type: "surface-ready", kind: "library" });
    assert.ok(onmessage);
    onmessage({ data: { type: "surface-bound", ...binding } });
    assert.deepEqual(posted.at(-1), { type: "surface-edited", ...binding, surfaceEditRevision: 0 });
    await assert.rejects(surface.prepareDocumentClose(identity, input), /original native document close is unavailable/);
    assert.equal(prepareCalls.mock.callCount(), 0);
    const prepared = new Promise<unknown>(resolve => { onpost = resolve; });
    onmessage({ data: { type: "prepare-close", ...identity } });
    assert.deepEqual(await prepared, { type: "close-prepared", ...identity, surfaceEditRevision: 0, proofs: [proof] });
    assert.equal(prepareCalls.mock.callCount(), 1);
    onmessage({ data: { type: "commit-close", ...identity } });
    assert.deepEqual(posted.at(-1), { type: "close-frozen", ...identity, surfaceEditRevision: 0 });
    assert.equal(frozen, true);
    assert.equal(elements.inert, true);
    onmessage({ data: { type: "close-cancelled", ...identity, closeAttemptId: "unrelated" } });
    assert.equal(elements.inert, true);
    assert.deepEqual(listenerEvents, []);
    const cancelled = { type: "close-cancelled", ...identity };
    onmessage({ data: cancelled });
    assert.equal(frozen, false);
    assert.equal(elements.inert, false);
    onmessage({ data: cancelled });
    assert.deepEqual(listenerEvents, [cancelled]);
});


test("the Apple author scope requires the original entry, private operation and digest port", () => {
    const operationId = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
    const closePort = { sourceDigest: async () => "hash", postMessage() {}, addEventListener() {}, prepareDocumentClose: async () => receipt };
    const view = {
        location: { href: address },
        get top() { return this; },
        weftextNative: { viewerRole: "applePrivateAuthor", saveOperationId: operationId, closePort },
    };
    assert.equal(applePrivateAuthor(view as unknown as Window)?.operationId, operationId);
    view.weftextNative.saveOperationId = "a different unqualified operation";
    assert.equal(applePrivateAuthor(view as unknown as Window), undefined);
    view.weftextNative.saveOperationId = operationId;
    view.location.href += "#second-document";
    assert.equal(applePrivateAuthor(view as unknown as Window), undefined);
});
