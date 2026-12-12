import assert from "node:assert/strict";
import test from "node:test";
import { LibraryCloseActivity } from "./library-native-close";
import { adoptResolvedDocument, loadNavigationDocument, LocalNavigation, type NavigationAttempt } from "./local-navigation";
import { DocumentSession } from "./session";
import type { OpenedDocument } from "./types";

function deferred<T>() {
    let resolve!: (value: T) => void;
    const promise = new Promise<T>(done => { resolve = done; });
    return { promise, resolve };
}

function opened(sessionId: string, nodeId = sessionId, source = "disk"): OpenedDocument {
    return { sessionId, nodeId, source, kind: "managed", path: `${nodeId}.typ`, root: "library", workspaceId: "workspace", baseId: "base" };
}

interface Document {
    session: DocumentSession;
    writing: { settleForCommand(): Promise<void> };
    comparison?: OpenedDocument;
    pendingSave?: boolean;
}

function fixture(initial = opened("A"), beforeRelease?: () => Promise<void>) {
    const published: Document[] = [];
    const documents: Document[] = [], released: string[] = [], fragments: [Document, string][] = [];
    const releaseErrors = new Map<string, Error>(), releaseAlerts: [string, Error][] = [];
    const activity = new LibraryCloseActivity();
    const add = (opened: OpenedDocument): Document => {
        const doc = { session: new DocumentSession(opened), writing: { settleForCommand: async () => {} } };
        documents.push(doc);
        return doc;
    };
    const origin = add(initial);
    let current: Document | null = origin;
    const select = (doc: Document) => { current = doc; };
    const navigation = new LocalNavigation({
        current: () => current,
        live: doc => documents.includes(doc),
        published: doc => { published.push(doc); },
        owns: id => documents.some(doc => doc.session.opened.sessionId === id || doc.comparison?.sessionId === id),
        release: async id => {
            released.push(id);
            await beforeRelease?.();
            const error = releaseErrors.get(id);
            if (error) {
                releaseAlerts.push([id, error]);
                throw error;
            }
        },
    });
    const ports = {
        documents: () => documents,
        prepare: async () => {},
        assertAvailable: () => {},
        readOnly: (doc: Document) => !!doc.session.opened.readOnly,
        pendingSave: (doc: Document) => !!doc.pendingSave,
        add: (opened: OpenedDocument) => {
            const doc = add(opened);
            select(doc);
            return doc;
        },
        refresh: async (id: string) => documents.find(doc => doc.session.opened.sessionId === id)!.session.opened,
        refreshFailed: (_doc: Document, error: unknown) => { throw error; },
        refreshWriter: async (doc: Document, opened: OpenedDocument) => {
            doc.session.opened = opened;
            doc.session.acknowledgeSave(opened.source, opened.baseId, opened.path);
        },
        compare: (doc: Document, opened: OpenedDocument) => { doc.comparison = opened; },
        select,
    };
    const open = (load: (attempt: NavigationAttempt) => Promise<OpenedDocument | undefined>, fragment?: string) =>
        activity.run(() => navigation.run(async attempt => {
            const doc = await load(attempt);
            if (doc) return adoptResolvedDocument(attempt, doc, ports);
        }, doc => { if (fragment) fragments.push([doc, fragment]); }));
    return { activity, add, documents, published, released, fragments, releaseErrors, releaseAlerts, navigation, ports, origin, open, current: () => current };
}

test("native delivery is owned before writer settlement and released only if unused", async () => {
    const f = fixture();
    const pending = deferred<void>();
    const first = f.navigation.run(async () => { await pending.promise; return undefined; }, undefined, opened("B"));
    f.navigation.begin();
    pending.resolve();
    assert.equal((await first).kind, "superseded");
    const fail = async (): Promise<never> => { throw new Error("edit failed"); };
    await assert.rejects(f.navigation.run(fail, undefined, opened("C")), /edit failed/);
    await assert.rejects(f.navigation.run(fail, undefined, opened("A")), /edit failed/);
    const incoming = opened("D");
    const adopted = await f.navigation.run(attempt => adoptResolvedDocument(attempt, incoming, f.ports), undefined, incoming);
    assert.equal(adopted.kind, "adopted");
    assert.deepEqual(f.released, ["B", "C"]);
});

test("publication precedes spare cleanup while fragment delivery rechecks navigation after cleanup", async () => {
    for (const supersede of [false, true]) {
        const entered = deferred<void>(), resume = deferred<void>();
        const f = fixture(opened("A"), () => { entered.resolve(); return resume.promise; });
        const writer = f.add(opened("writer-B", "B"));
        const pending = f.open(async () => opened("spare-B", "B"), "target");
        await entered.promise;
        assert.deepEqual(f.published, [writer]);
        assert.deepEqual(f.fragments, []);
        if (supersede) f.navigation.begin();
        resume.resolve();
        assert.equal((await pending).kind, supersede ? "superseded" : "adopted");
        assert.deepEqual(f.published, [writer]);
        assert.deepEqual(f.released, ["spare-B"]);
        assert.deepEqual(f.fragments, supersede ? [] : [[writer, "target"]]);
    }
});

test("native close waits through document adoption", async () => {
    const f = fixture(), entered = deferred<void>(), resume = deferred<void>();
    f.ports.prepare = async () => { entered.resolve(); await resume.promise; };
    const pending = f.open(async () => opened("B"));
    await entered.promise;
    assert.throws(() => f.activity.checkpoint());
    resume.resolve();
    assert.deepEqual(await pending, { kind: "adopted", document: f.current() });
    assert.equal(f.activity.freeze(f.activity.checkpoint()), true);
    assert.deepEqual(f.released, []);
});

test("a later navigation supersedes a result already awaiting draft preparation", async () => {
    const f = fixture(), entered = deferred<void>(), resume = deferred<void>();
    f.ports.prepare = async () => { entered.resolve(); await resume.promise; };
    const pending = f.open(async () => opened("late-open"));
    await entered.promise;
    f.navigation.begin();
    resume.resolve();
    assert.deepEqual(await pending, { kind: "superseded" });
    assert.equal(f.current(), f.origin);
    assert.deepEqual(f.released, ["late-open"]);
});

test("a checkpoint guard stops a late open but cannot revoke its own publication", async () => {
    const f = fixture();
    const late = await f.navigation.run(async attempt => {
        const id = f.origin.session.inputId;
        attempt.guardInput(() => f.origin.session.inputId === id);
        f.origin.session.edit("newer");
        attempt.guardInput(() => true);
        assert.equal(attempt.isCurrent(), false);
        return undefined;
    });
    assert.equal(late.kind, "superseded");
    const confirmed: Document[] = [];
    const result = await f.navigation.run(async attempt => {
        const id = f.origin.session.inputId;
        attempt.guardInput(() => f.origin.session.inputId === id);
        f.origin.session.edit("published");
        return f.origin;
    }, doc => confirmed.push(doc));
    assert.equal(result.kind, "adopted");
    assert.deepEqual(confirmed, [f.origin]);
});

test("a late result cannot adopt an existing writer removed during settlement", async () => {
    const f = fixture(), existing = f.add(opened("old-B", "B")), entered = deferred<void>(), resume = deferred<void>();
    existing.session.edit("unsaved author input");
    existing.writing.settleForCommand = async () => { entered.resolve(); await resume.promise; };
    const pending = f.open(async () => opened("new-B", "B"));
    await entered.promise;
    f.documents.splice(f.documents.indexOf(existing), 1);
    resume.resolve();
    assert.deepEqual(await pending, { kind: "no-document" });
    assert.equal(existing.session.source, "unsaved author input");
    assert.deepEqual(f.released, ["new-B"]);
});

test("opening an existing writer preserves its draft and reveals the fragment on that exact document", async () => {
    const f = fixture(), existing = f.add(opened("old-B", "B"));
    existing.session.edit("unsaved author input");
    const matching = await f.open(async () => opened("new-B", "B"), "exact-label");
    assert.deepEqual(matching, { kind: "adopted", document: existing });
    assert.deepEqual(f.released, ["new-B"]);
    assert.deepEqual(f.fragments, [[existing, "exact-label"]]);
    assert.equal(existing.session.opened.sessionId, "old-B");
    assert.equal(existing.session.source, "unsaved author input");

    existing.pendingSave = true;
    const comparison = opened("disk-B", "B", "changed disk");
    assert.deepEqual(await f.open(async () => comparison), { kind: "adopted", document: existing });
    assert.equal(existing.comparison, comparison);
    assert.equal(existing.session.source, "unsaved author input");
    assert.deepEqual(f.released, ["new-B"]);
});

test("a reported spare release failure still delivers the adopted writer and its exact fragment", async () => {
    const f = fixture(), existing = f.add(opened("old-B", "B"));
    const releaseError = new Error("release effect unknown");
    f.releaseErrors.set("spare-B", releaseError);
    existing.session.edit("unsaved author input");

    const outcome = await f.open(async () => opened("spare-B", "B"), "exact-label");

    assert.deepEqual(outcome, { kind: "adopted", document: existing });
    assert.deepEqual(f.fragments, [[existing, "exact-label"]]);
    assert.equal(f.current(), existing);
    assert.equal(existing.session.source, "unsaved author input");
    assert.deepEqual(f.released, ["spare-B"]);
    assert.deepEqual(f.releaseAlerts, [["spare-B", releaseError]]);
});

test("a reported release failure preserves the exact original navigation error", async () => {
    const f = fixture(), primaryError = new Error("target source changed"), releaseError = new Error("release effect unknown");
    f.releaseErrors.set("spare-B", releaseError);

    await assert.rejects(f.open(attempt => loadNavigationDocument(attempt, async () => opened("spare-B", "B"), {
        validate: async () => { throw primaryError; },
    }), "exact-label"), error => error === primaryError);

    assert.equal(f.current(), f.origin);
    assert.deepEqual(f.fragments, []);
    assert.deepEqual(f.released, ["spare-B"]);
    assert.deepEqual(f.releaseAlerts, [["spare-B", releaseError]]);
});

test("A → B → A retires the original activation even when A is the same document object", async () => {
    const f = fixture(), reply = deferred<OpenedDocument>();
    const pending = f.open(attempt => loadNavigationDocument(attempt, () => reply.promise), "retired-fragment");
    await f.open(async () => opened("B"));
    await f.navigation.run(async () => { f.ports.select(f.origin); return f.origin; });
    reply.resolve(opened("retired-A", "A"));
    assert.deepEqual(await pending, { kind: "superseded" });
    assert.equal(f.current(), f.origin);
    assert.deepEqual(f.released, ["retired-A"]);
    assert.deepEqual(f.fragments, []);
});

test("rapid links keep the later attempt's selection and exact fragment while releasing the old handle", async () => {
    const f = fixture(), old = deferred<OpenedDocument>(), latest = deferred<OpenedDocument>();
    const releaseError = new Error("release effect unknown");
    f.releaseErrors.set("late-B", releaseError);
    const oldLink = f.open(attempt => loadNavigationDocument(attempt, () => old.promise), "same-label");
    const newLink = f.open(attempt => loadNavigationDocument(attempt, () => latest.promise), "same-label");
    latest.resolve(opened("C"));
    const result = await newLink;
    assert.equal(result.kind, "adopted");
    old.resolve(opened("late-B", "B"));
    assert.deepEqual(await oldLink, { kind: "superseded" });
    assert.equal(f.current()!.session.opened.sessionId, "C");
    assert.deepEqual(f.fragments, [[f.current(), "same-label"]]);
    assert.deepEqual(f.released, ["late-B"]);
    assert.deepEqual(f.releaseAlerts, [["late-B", releaseError]]);
});

test("no-document cleanup reports failures, continues releasing, and leaves owned or transferred handles alone", async () => {
    const f = fixture(), releaseError = new Error("release effect unknown");
    f.releaseErrors.set("first", releaseError);
    const outcome = await f.open(async attempt => {
        for (const id of ["first", "first", "A", "second"]) attempt.track(opened(id));
        attempt.transfer(attempt.track(opened("viewer")));
        return undefined;
    }, "no-fragment");

    assert.deepEqual(outcome, { kind: "no-document" });
    assert.equal(f.current(), f.origin);
    assert.deepEqual(f.fragments, []);
    assert.deepEqual(f.released, ["first", "second"]);
    assert.deepEqual(f.releaseAlerts, [["first", releaseError]]);
});
