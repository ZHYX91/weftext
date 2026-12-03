import assert from "node:assert/strict";
import test from "node:test";
import { HostedEditorPersonalInput } from "./hosted-editor-personal-input";
import { PersonalInputRecovery, personalInputText } from "./personal-input-recovery";
import type { PersonalInputBackend, PersonalInputBundle } from "./personal-input-storage";
import { personalInputId, type InputOrigin, type PendingInputCheckpoint } from "./source-input-origin";
import { UiError } from "./ui-locale";

const audience = JSON.stringify(["deployment", "alice"]);
const reference = "weftext-node://workspace/same-node";

async function recoveryFixture() {
    let bundle: PersonalInputBundle | undefined;
    const backend: PersonalInputBackend = {
        async read() { return structuredClone(bundle); },
        async compareAndWrite(_audience, expected, metadata, texts) {
            assert.equal(expected, bundle?.commitId ?? 0);
            bundle = { commitId: expected + 1, metadata, texts: new Map(texts) };
            return bundle.commitId;
        },
    };
    const store = new PersonalInputRecovery(backend);
    await store.open(audience);
    return {
        store,
        update: (records: ReturnType<HostedEditorPersonalInput["records"]>) => store.update(audience, structuredClone(records)),
        async reopen() {
            const reopened = new PersonalInputRecovery(backend);
            await reopened.open(audience);
            return reopened;
        },
        get commitId() { return bundle?.commitId; },
    };
}

function editorFixture(origin: () => InputOrigin, beforeCandidate?: () => Promise<void>, ready?: () => void) {
    const id = personalInputId();
    let candidate: PendingInputCheckpoint | undefined;
    return {
        id,
        personalInput: () => ({ id, baseHash: "a".repeat(64), origin: origin(), candidate }),
        async beginPersonalSave(operationId: string) {
            if (beforeCandidate)
                await beforeCandidate();
            const input = origin();
            candidate = { operationId, baseHash: "b".repeat(64), origin: { ...input, revision: input.revision + 1 } };
            ready?.();
        },
        settlePersonalSave(operationId: string) {
            if (candidate?.operationId !== operationId)
                return false;
            candidate = undefined;
            return true;
        },
    };
}

function textOrigin(text: string): InputOrigin {
    return { baseLength: 0, pieces: [{ text }], detached: [], revision: 1 };
}

test("hosted literal proposals retain stable IDs and separate alias owners", async () => {
    const { store, update, reopen } = await recoveryFixture();
    const writes: Promise<unknown>[] = [], errors: Error[] = [];
    const inputs = new HostedEditorPersonalInput(() => {
        writes.push(update(inputs.records([])));
    }, error => errors.push(error));
    const firstReference = "weftext-node://11111111-1111-4111-8111-111111111111/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    const secondReference = "weftext-node://11111111-1111-4111-8111-111111111111/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
    inputs.bindReference("alias:A", firstReference);
    inputs.bindReference("alias:B", secondReference);

    const id = personalInputId();
    inputs.publishLiteral("alias:A", id, "OWN_RICH_WAITING_😀", 1);
    await Promise.all(writes);
    assert.deepEqual(errors, []);
    const first = store.list(audience)[0];
    assert.match(first.id, /^[a-f0-9]{32}$/);
    assert.equal(first.origin.detached[0].id, id);

    inputs.publishLiteral("alias:A", id, "OWN_RICH_NEW", 2);
    await Promise.all(writes);
    assert.equal(store.list(audience)[0].id, first.id);
    inputs.publishLiteral("alias:B", id, "OWN_OTHER_ALIAS", 3);
    await Promise.all(writes);
    const retained = store.list(audience);
    assert.equal(retained.length, 2);
    assert.equal(new Set(retained.map(record => record.id)).size, 2);
    assert.deepEqual(retained.map(record => record.owner), [
        { kind: "body", resource: "alias:A", reference: firstReference },
        { kind: "body", resource: "alias:B", reference: secondReference },
    ]);
    assert.deepEqual((await reopen()).list(audience).map(personalInputText), ["OWN_RICH_NEW", "OWN_OTHER_ALIAS"]);
});

test("a qualified reference binds before collection and cannot change a retained owner", async () => {
    const recovery = await recoveryFixture();
    let callbacks = 0, text = "early own input 😀";
    const inputs = new HostedEditorPersonalInput(() => callbacks++, () => assert.fail("unexpected publish error"));
    const editor = editorFixture(() => textOrigin(text));
    assert.throws(() => inputs.mount(editor, "A"), UiError);
    inputs.bindReference("A", reference);
    inputs.mount(editor, "A");
    await recovery.update(inputs.records([editor]));
    const firstOwner = recovery.store.list(audience)[0].owner;

    text = "later own input 😀";
    inputs.bindReference("A", reference);
    await recovery.update(inputs.records([editor]));
    assert.deepEqual(recovery.store.list(audience)[0].owner, firstOwner);
    assert.equal(callbacks, 0, "binding a reference must not collect the editor");
    assert.throws(() => inputs.bindReference("A", "weftext-node://workspace/other-node"), UiError);
    assert.equal(inputs.reference("A"), reference);
    assert.equal(personalInputText(recovery.store.list(audience)[0]), "later own input 😀");
    assert.equal(recovery.commitId, 2);
});

test("the same editor keeps its first personal owner across an alias while each save retains its operation route", async () => {
    const { store, update, reopen } = await recoveryFixture();
    let text = "original own input 😀";
    const editor = editorFixture(() => textOrigin(text));
    const inputs = new HostedEditorPersonalInput(() => {}, () => assert.fail("unexpected publish error"));
    inputs.bindReference("A", reference);
    const identity = inputs.mount(editor, "A");
    const active = { editor, resource: "A", sessionId: "session-A", paused: false };
    const begin = (operationId: string) => inputs.beginSave(() => active, () => false, operationId, text);
    const adopt = (resource: string, initialReference = reference) => {
        inputs.bindReference(resource, initialReference);
        inputs.rebindAlias(editor, resource);
        Object.assign(active, { resource, sessionId: "session-" + resource });
    };
    await update(inputs.records([editor]));
    adopt("B");
    text = "later own input under B 😀";
    await update(inputs.records([editor]));
    const personalOwner = { kind: "body", resource: "A", reference };
    assert.equal(identity.resource, "B");
    assert.equal(store.list(audience).length, 1);
    assert.equal(store.list(audience)[0].id, editor.id);
    assert.deepEqual(store.list(audience)[0].owner, personalOwner);
    assert.throws(() => adopt("Different", "weftext-node://workspace/different-node"), UiError);
    assert.equal(identity.resource, "B");

    await begin("operation-B");
    await update(inputs.records([editor]));
    const pending = store.list(audience)[0];
    assert.deepEqual(pending.pending, { route: "known", resource: "B", operationId: "operation-B", status: "unresolved" });
    assert.deepEqual(pending.owner, personalOwner);
    adopt("C");
    await assert.rejects(begin("operation-B"), UiError);
    assert.deepEqual(inputs.records([editor])[0].pending, pending.pending);
    inputs.settleSave([editor], "operation-B", true);
    await store.settle(audience, pending, "committed");
    assert.equal(editor.personalInput().candidate, undefined);

    const recovered = (await reopen()).list(audience)[0];
    assert.deepEqual(recovered.owner, personalOwner);
    assert.deepEqual(recovered.pending, { route: "known", resource: "B", operationId: "operation-B", status: "committed" });
    assert.equal(personalInputText(recovered), text);
    await begin("operation-C");
    inputs.settleSave([editor], "operation-B", true);
    assert.deepEqual(inputs.records([editor])[0].pending, { route: "known", resource: "C", operationId: "operation-C", status: "unresolved" });
    assert.equal(store.list(audience)[0].pending?.operationId, "operation-B");
});

test("an alias during the first save hash cannot relabel a candidate collected before the session guard", async () => {
    const { store, update } = await recoveryFixture();
    let release!: () => void;
    const hash = new Promise<void>(resolve => { release = resolve; });
    const writes: Promise<unknown>[] = [];
    const inputs = new HostedEditorPersonalInput(() => {}, () => assert.fail("unexpected publish error"));
    const editor = editorFixture(
        () => ({ baseLength: 1, pieces: [{ base: 0, length: 1 }], detached: [], revision: 0 }),
        () => hash,
        // The editor-ready callback can collect before the awaited hash continuation checks the new session.
        () => queueMicrotask(() => writes.push(update(inputs.records([editor])))),
    );
    inputs.bindReference("A", reference);
    const identity = inputs.mount(editor, "A");
    const active = { editor, resource: "A", sessionId: "session-A", paused: false };
    const rejected = assert.rejects(inputs.beginSave(() => active, () => false, "operation-A", "S"), UiError);
    inputs.bindReference("B", reference);
    inputs.rebindAlias(editor, "B");
    Object.assign(active, { resource: "B", sessionId: "session-B" });
    release();
    await rejected;
    await Promise.all(writes);

    assert.equal(identity.resource, "B");
    assert.equal(editor.personalInput().candidate, undefined);
    assert.equal(inputs.records([editor])[0].pending, undefined);
    const retained = store.list(audience)[0];
    assert.deepEqual(retained.owner, { kind: "body", resource: "A", reference });
    assert.deepEqual(retained.pending, { route: "known", resource: "A", operationId: "operation-A", status: "unresolved" });
    assert.equal(personalInputText(retained), "", "protected Base bytes are not copied into personal recovery");
});
