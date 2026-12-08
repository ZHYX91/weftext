import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { DataPanel, QuickCapture, type CaptureViewDefault, type DocumentBasis, type PanelHost, type SchemaField } from "./data-panel";
import { emptyReferences, loadFormReferences, loadTagFormReferences, valueEditor, type DataSchema } from "./native-value-form";
import { ReminderDeviceControl } from "./reminder-device-control";
import { ProposalCloseGuard } from "./proposal-close-guard";
import { TagTree } from "./tag-tree";
import { displayMessage, message, uiTextValue } from "./ui-locale";

/** Bounded DOM surface for the real owner/render/action code; no browser or UI. */
function testDom(context: { after(callback: () => void): void }) {
    class Element extends EventTarget {
        childNodes: Element[] = [];
        parent: Element | null = null;
        isConnected = true;
        inert = false;
        disabled = false;
        checked = false;
        id = "";
        className = "";
        value = "";
        dataset: Record<string, string> = {};
        attributes = new Map<string, string>();
        onclick?: () => void;
        onchange?: () => void;
        private text = "";
        constructor(readonly tagName: string, readonly nodeType = 1) { super(); }
        get ownerDocument() { return dom; }
        get textContent(): string { return this.text + this.childNodes.map(child => child.textContent).join(""); }
        set textContent(value: string) { this.replaceChildren(); this.text = value; }
        private connect(value: boolean): void { this.isConnected = value; this.childNodes.forEach(child => child.connect(value)); }
        appendChild(child: Element): Element { child.remove(); child.parent = this; child.connect(this.isConnected); this.childNodes.push(child); return child; }
        get firstChild(): Element | null { return this.childNodes[0] ?? null; }
        insertBefore(child: Element, before: Element | null): Element { child.remove(); const index = before ? this.childNodes.indexOf(before) : -1; child.parent = this; child.connect(this.isConnected); if (index < 0) this.childNodes.push(child); else this.childNodes.splice(index, 0, child); return child; }
        append(...children: Element[]): void { children.forEach(child => this.appendChild(child)); }
        prepend(child: Element): void { this.appendChild(child); this.childNodes.unshift(this.childNodes.pop()!); }
        replaceChildren(...children: Element[]): void { for (const child of [...this.childNodes]) child.remove(); this.text = ""; this.append(...children); }
        remove(): void { if (this.parent) this.parent.childNodes = this.parent.childNodes.filter(child => child !== this); this.parent = null; this.connect(false); }
        setAttribute(key: string, value: string): void { this.attributes.set(key, value); }
        removeAttribute(key: string): void { this.attributes.delete(key); }
        contains(child: Element): boolean { return child === this || this.childNodes.some(item => item.contains(child)); }
        matches(selector: string): boolean { return selector === ":disabled" && this.disabled; }
        querySelectorAll(selector: string): Element[] { return this.childNodes.flatMap(child => [...(child.tagName === selector ? [child] : []), ...child.querySelectorAll(selector)]); }
    }
    class Input extends Element {
        oninput?: () => void;
        validationMessage = "";
        setCustomValidity(value: string): void { this.validationMessage = value; }
        override dispatchEvent(event: Event): boolean {
            if (event.type === "input") this.oninput?.();
            return super.dispatchEvent(event);
        }
    }
    const dom = { createElement: (tag: string) => tag === "input" ? new Input(tag) : new Element(tag),
        createTextNode: (text: string) => { const node = new Element("#text", 3); node.textContent = text; return node; } };
    for (const [name, value] of Object.entries({ document: dom, HTMLInputElement: Input, HTMLTextAreaElement: class extends Element {} })) {
        const prior = Object.getOwnPropertyDescriptor(globalThis, name);
        Object.defineProperty(globalThis, name, { value, configurable: true });
        context.after(() => { if (prior) Object.defineProperty(globalThis, name, prior); else Reflect.deleteProperty(globalThis, name); });
    }
    return { create: dom.createElement, button: (root: Element, label: string) => {
        const button = root.querySelectorAll("button").find(button => button.textContent === label);
        assert.ok(button, `Visible action missing: ${label}`); return button;
    } };
}

const basis: DocumentBasis = { inputId: "test-input", root: "library", path: "note.typ", source: "text", sessionId: "session", serial: 1, baseId: "base" };
const field = () => ({ value: { kind: "text" as const, value: "draft" }, changed: true, revision: 1, rawInputs: {} as Record<string, string> });
test("a Capture view default requires the exact available reference, admissible shape and unchanged view form basis", () => {
    const { owner } = captureOwner(), references = emptyReferences();
    const project: SchemaField = { id: "tasks/project", key: "project", shape: { kind: "scalar", semantic: "node_ref" }, nullable: false };
    const schema: DataSchema = { definitions: {}, types: [], aliases: {}, fields: [project] };
    let current = true;
    const seed: CaptureViewDefault = { fieldId: "tasks/project", reference: "weftext-node://workspace/target",
        formBasis: { schemaRef: "weftext-config://workspace/schema", semanticDigest: "a".repeat(64) }, current: () => current };
    Object.assign(owner, { context: { viewDefault: seed }, references, schemaBasis: seed.formBasis });
    const fieldDefault = (candidate: SchemaField) => (owner as unknown as { fieldDefault(field: SchemaField, schema: DataSchema): { value: unknown } | undefined }).fieldDefault(candidate, schema)?.value;
    assert.equal(fieldDefault(project), undefined);
    references.nodes.push({ ref: seed.reference, label: "Available project" });
    assert.deepEqual(fieldDefault(project), { kind: "text", value: seed.reference });
    assert.equal(fieldDefault({ ...project, id: "other/project" }), undefined);
    assert.equal(fieldDefault({ ...project, shape: { kind: "scalar", semantic: "text" } }), undefined);
    Object.assign(owner, { schemaBasis: { ...seed.formBasis, semanticDigest: "b".repeat(64) } });
    assert.equal(fieldDefault(project), undefined);
    Object.assign(owner, { schemaBasis: seed.formBasis });

    const reference = "weftext-tag://workspace/exact", other = "weftext-tag://workspace/other";
    const tag: CaptureViewDefault = { ...seed, fieldId: "core/tags", reference };
    const ref = { shape: { kind: "scalar", semantic: "tag_ref" } as const, required: true, nullable: false };
    const item = { kind: "record", members: { ref }, unknown: "preserve" } as const;
    const tagList = { kind: "list", min: 0, max: null, items: item } as const;
    const tags: SchemaField = { id: "core/tags", key: "tags", shape: tagList, nullable: false };
    Object.assign(owner, { context: { viewDefault: tag } });
    assert.equal(fieldDefault(tags), undefined);
    references.tagTree = new TagTree([{ reference: other, tagId: "other", displayName: "Same label", parentTagId: null }], true);
    assert.equal(fieldDefault(tags), undefined);
    references.tagTree = new TagTree([{ reference, tagId: "exact", displayName: "Same label", parentTagId: null }], true);
    assert.deepEqual(fieldDefault(tags), { kind: "array", value: [{ kind: "record", value: [{ key: "ref", value: { kind: "text", value: reference } }] }] });
    assert.equal(fieldDefault({ ...tags, shape: { ...tagList, min: 2 } }), undefined);
    assert.equal(fieldDefault({ ...tags, shape: { ...tagList, items: { ...item, members: { ref, other: ref } } } }), undefined);
    current = false;
    assert.equal(fieldDefault(tags), undefined);
});
function reminderOwner() {
    const guard = new ProposalCloseGuard(), pending = new Map(), inFlight = new Set();
    const owner = Object.assign(Object.create(ReminderDeviceControl.prototype), { closeGuard: guard, pending, inFlight }) as ReminderDeviceControl;
    return { owner, guard, pending, inFlight };
}
function dataOwner() {
    const guard = new ProposalCloseGuard(), reminder = reminderOwner();
    const drafts = new Map<string, ReturnType<typeof field>>(), draftCache = new Map<string, Map<string, ReturnType<typeof field>>>();
    const typeDrafts = new Map<string, string[]>(), schemaDrafts = new Map();
    const owner = Object.assign(Object.create(DataPanel.prototype), {
        closeGuard: guard, reminderDevice: reminder.owner, drafts, draftCache, typeDrafts, typeInstalling: new Set(), schemaDrafts,
        element: { querySelectorAll() { throw new Error("Close proof must not scan DOM"); } },
    }) as DataPanel;
    return { owner, guard, reminder, drafts, draftCache, typeDrafts, schemaDrafts };
}
const sourceDigest = (source: string): string => createHash("sha256").update(source, "utf8").digest("hex");
function schemaRead() {
    const schema: DataSchema = { fields: [{ id: "field", key: "amount", shape: { kind: "scalar", semantic: "int" }, nullable: false }], definitions: {}, aliases: {}, types: [] };
    return { schema, source: JSON.stringify(schema), revision: "schema-revision", roleRef: "schema-role", builtinDefault: false, canInstall: true, semanticDigest: sourceDigest("resolved schema") };
}
function projectionResponse(document: DocumentBasis, schema = schemaRead()) {
    return { serial: document.serial, sourceHash: sourceDigest(document.source), schemaRevision: schema.revision, schemaHash: sourceDigest(schema.source), readOnly: false,
        projection: { qualification: "qualified", id: null, types: [], resolvedTypes: [], unknownFields: [], diagnostics: [], budgetExhausted: false,
            fields: [{ fieldId: "field", key: "amount", cell: { state: "value", value: { kind: "int", value: "0" } }, sourceRange: null, raw: null, writable: true, required: false, unbound: [] }] } };
}
function refreshOwner(context: { after(callback: () => void): void }, request: (route: string, body?: unknown) => Promise<unknown>) {
    const dom = testDom(context), element = dom.create("aside"), { owner, drafts } = dataOwner();
    const state = { current: { ...basis } }, rendered: unknown[] = [];
    const raw = { ...field(), rawInputs: { integer: "-" } }; drafts.set("amount", raw);
    element.textContent = "retained form controls";
    const host = { getDocument: () => state.current, request, notify() {} } as unknown as PanelHost;
    Object.assign(owner, { host, element, reminderDevice: new ReminderDeviceControl(host), basis: { ...basis }, generation: 0,
        schema: null, projection: null, pinned: new Set(), references: emptyReferences(), referencesRoot: "", reminderDisposers: [],
        render() { rendered.push((owner as unknown as { projection: unknown }).projection); } });
    return { owner, drafts, raw, state, rendered, element };
}
function captureOwner() {
    const guard = new ProposalCloseGuard();
    const owner = Object.assign(Object.create(QuickCapture.prototype), { closeGuard: guard, dirty: false, pending: null, inputRevision: 0 }) as QuickCapture;
    return { owner, guard };
}

test("DataPanel close checks current and inactive drafts, type and schema proposals without a DOM scan", () => {
    const { owner, drafts, draftCache, typeDrafts, schemaDrafts } = dataOwner();
    owner.assertCloseReady();
    drafts.set("field", field()); assert.throws(() => owner.assertCloseReady()); assert.equal(owner.freezeForClose(), false);
    drafts.clear();
    draftCache.set("inactive-note", new Map([["field", { ...field(), changed: false, rawInputs: { exact: "-" } }]]));
    assert.throws(() => owner.assertCloseReady()); draftCache.clear();
    typeDrafts.set("inactive-note", ["task"]); assert.equal(owner.freezeForClose(), false); typeDrafts.clear();
    schemaDrafts.set("another-library", { source: "{ incomplete" }); assert.equal(owner.freezeForClose(), false); schemaDrafts.clear();
    assert.equal(owner.freezeForClose(), true); owner.thawAfterClose(); owner.assertCloseReady();
});

test("DataPanel freezes its ReminderDevice owner only after its actual work and pending mutations settle", () => {
    const { owner, guard, reminder } = dataOwner();
    const finish = reminder.guard.begin();
    assert.equal(owner.freezeForClose(), false); assert.equal(guard.frozen, false); finish();
    reminder.pending.set("inactive-owner", { route: "/api/reminders/library", request: {} });
    assert.throws(() => owner.assertCloseReady()); assert.equal(owner.freezeForClose(), false);
    reminder.pending.clear(); assert.equal(owner.freezeForClose(), true);
    assert.equal(reminder.guard.frozen, true); owner.thawAfterClose(); assert.equal(reminder.guard.frozen, false);
});

test("an invalid raw field input becomes an owner draft before any close probe", () => {
    const { owner, drafts } = dataOwner();
    const draft = { ...field(), changed: false }; drafts.set("number", draft);
    const wrapper = { dataset: { fieldKey: "number" }, querySelector: () => ({}) };
    Object.assign(owner, {
        renderedIdentity: "note", draftIdentity: "note",
        element: { querySelectorAll: () => [wrapper] },
        formInputs: () => [["exact-number", { validity: { valid: false }, value: "-" }]],
    });
    (owner as unknown as { rememberInputs(): void }).rememberInputs();
    assert.equal(draft.changed, true); assert.deepEqual(draft.rawInputs, { "exact-number": "-" });
    Object.assign(owner, { element: { querySelectorAll() { throw new Error("No close-time DOM read"); } } });
    assert.equal(owner.freezeForClose(), false);
});

test("DataPanel remains busy across patch delivery and preserves later edits in its real draft owner", async () => {
    for (const laterInput of [false, true]) {
        const { owner, drafts } = dataOwner(); const draft = field(); drafts.set("field", draft);
        let deliver!: () => void, reached!: () => void;
        const delivery = new Promise<void>(resolve => { deliver = resolve; });
        const entered = new Promise<void>(resolve => { reached = resolve; });
        const host = {
            getDocument: () => basis,
            request: async () => ({ from: 0, to: 0, text: "patch" }),
            applyPatch: async () => { reached(); await delivery; },
            notify: () => {},
        } as unknown as PanelHost;
        Object.assign(owner, { host, element: { setAttribute() {}, removeAttribute() {} }, refresh: async () => {} });
        const applying = (owner as unknown as { applyField(key: string, value: unknown, basis: DocumentBasis): Promise<void> }).applyField("field", draft.value, basis);
        await entered; assert.equal(owner.freezeForClose(), false);
        if (laterInput) { draft.revision++; draft.rawInputs = { exact: "later invalid raw" }; }
        deliver(); await applying;
        assert.equal(drafts.has("field"), laterInput);
        assert.equal(owner.freezeForClose(), !laterInput);
    }
});

test("DataPanel applying an old note never deletes a same-key draft in the newly selected note", async () => {
    const { owner, drafts, draftCache } = dataOwner(); const original = field(); drafts.set("field", original);
    let deliver!: () => void, reached!: () => void;
    const delivery = new Promise<void>(resolve => { deliver = resolve; }), entered = new Promise<void>(resolve => { reached = resolve; });
    const host = { getDocument: () => basis, request: async () => ({ from: 0, to: 0, text: "patch" }), applyPatch: async () => { reached(); await delivery; }, notify() {} } as unknown as PanelHost;
    Object.assign(owner, { host, element: { setAttribute() {}, removeAttribute() {} }, refresh: async () => {} });
    const applying = (owner as unknown as { applyField(key: string, value: unknown, basis: DocumentBasis): Promise<void> }).applyField("field", original.value, basis);
    await entered;
    const next = new Map([["field", field()]]); draftCache.set("old-note", drafts); Object.assign(owner, { drafts: next });
    deliver(); await applying;
    assert.equal(drafts.has("field"), false); assert.equal(next.has("field"), true); assert.equal(owner.freezeForClose(), false);
});

test("QuickCapture rejects raw-only input, unresolved original creation and busy delivery; freeze blocks new input", () => {
    const { owner, guard } = captureOwner();
    (owner as unknown as { markInput(): void }).markInput();
    assert.equal(owner.freezeForClose(), false);
    Object.assign(owner, { dirty: false, pending: { operationId: "original" } });
    assert.throws(() => owner.assertCloseReady()); assert.equal(owner.freezeForClose(), false);
    Object.assign(owner, { pending: null }); const finish = guard.begin();
    assert.equal(owner.freezeForClose(), false); finish(); assert.equal(owner.freezeForClose(), true);
    (owner as unknown as { markInput(): void }).markInput(); owner.assertCloseReady();
    owner.thawAfterClose(); (owner as unknown as { markInput(): void }).markInput(); assert.throws(() => owner.assertCloseReady());
});

test("frozen DataPanel and Capture entry points start no background requests", async () => {
    const data = dataOwner(), capture = captureOwner();
    const host = { request() { throw new Error("No requests while frozen"); } };
    Object.assign(data.owner, { host }); Object.assign(capture.owner, { host });
    assert.equal(data.owner.freezeForClose(), true); assert.equal(capture.owner.freezeForClose(), true);
    await data.owner.refresh(); await capture.owner.initialize(); capture.owner.updateContext();
});

test("reference helpers cannot mutate a frozen owner's state or start requests", async () => {
    const references = emptyReferences(); references.state = "ready";
    const host = { request() { throw new Error("Frozen owner request"); } } as unknown as PanelHost;
    const container = { querySelectorAll() { throw new Error("Frozen owner DOM mutation"); } } as unknown as HTMLElement;
    await loadFormReferences(host, "library", references, container, () => false);
    await loadTagFormReferences(host, "library", references, container, () => false);
    assert.equal(references.state, "ready");
});

test("same-name reference choices show only available parent paths and retain exact reference values", async context => {
    testDom(context);
    const references = emptyReferences(), root = String.raw`D:\库`;
    const ref = (id: string) => `weftext-node://workspace/${id}`;
    const changes: unknown[] = [];
    const editor = valueEditor({ kind: "scalar", semantic: "node_ref" }, { kind: "text", value: ref("second") },
        { fields: [], types: [], definitions: {}, aliases: {} }, value => changes.push(value),
        "Reference", { fieldId: "example/ref", path: [] }, 0, references);
    const select = editor.querySelectorAll<HTMLSelectElement>("select")[0];
    const input = editor.querySelectorAll<HTMLInputElement>("input")[0];
    const container = {
        querySelectorAll: (selector: string) => selector === "select[data-ref-kind]" ? [select] : [],
    } as unknown as HTMLElement;
    const nodes = [
        { ref: ref("first"), displayLabel: "同名", path: String.raw`D:\库\深层\甲\同名\同名.typ` },
        { ref: ref("second"), displayLabel: "同名", path: "D:/库/乙/同名/同名.typ" },
        { ref: ref("missing"), displayLabel: "同名" },
        { ref: ref("outside"), displayLabel: "同名", path: "D:/库备份/私有/同名.typ" },
        { ref: ref("other"), displayLabel: "独立", path: "D:/库/独立/独立.typ" },
    ];
    let available = true, pending: Promise<void> | undefined;
    const host = { async request(route: string, body: unknown) {
        assert.deepEqual(body, { root });
        if (route === "/api/navigation/tags") return { tags: [], complete: true, warnings: [] };
        assert.equal(route, "/api/data/references");
        if (pending) await pending;
        if (!available) throw new Error("Reference list unavailable");
        return { nodes, complete: true, diagnostics: [] };
    } } as unknown as PanelHost;
    const choices = () => Array.from(select.querySelectorAll("option")).slice(1).map(option => [option.value, option.textContent]);
    const fallback = (name: string) => uiTextValue(displayMessage("referenceForm.filenameFallback", { p0: name }));
    const typeReference = (reference: string) => {
        input.value = reference;
        input.dispatchEvent(new Event("input"));
    };

    assert.equal(select.value, "");
    await loadFormReferences(host, root, references, container);
    assert.deepEqual(choices(), [
        [ref("first"), `${fallback("同名")} · 甲/同名`],
        [ref("second"), `${fallback("同名")} · 乙/同名`],
        [ref("missing"), `${fallback("同名")} · ${ref("missing")}`],
        [ref("outside"), `${fallback("同名")} · ${ref("outside")}`],
        [ref("other"), fallback("独立")],
    ]);
    assert.equal(select.value, ref("second"));
    assert.deepEqual(changes, []);

    select.value = ref("first");
    select.onchange?.(new Event("change"));
    assert.equal(input.value, ref("first"));
    assert.deepEqual(changes, [{ kind: "text", value: ref("first") }]);
    select.value = "";
    select.onchange?.(new Event("change"));
    assert.equal(input.value, ref("first"));

    let complete!: () => void;
    pending = new Promise<void>(resolve => { complete = resolve; });
    const updating = loadFormReferences(host, root, references, container);
    typeReference(ref("second"));
    nodes[1].path = "D:/库/新位置/同名/同名.typ";
    complete();
    await updating;
    assert.deepEqual(choices()[1], [ref("second"), `${fallback("同名")} · 新位置/同名`]);
    assert.equal(select.value, ref("second"));

    for (const raw of ["", "同名", ref("unavailable"), " " + ref("second")]) {
        typeReference(raw);
        assert.equal(select.value, "");
        assert.equal(input.value, raw);
    }
    typeReference(ref("missing"));
    assert.equal(select.value, ref("missing"));
    available = false;
    await loadFormReferences(host, root, references, container);
    assert.deepEqual(choices(), []);
    assert.equal(select.value, "");
    assert.equal(input.value, ref("missing"));

    available = true;
    let accepts = true;
    const retired = loadFormReferences(host, root, references, container, () => accepts);
    accepts = false;
    await retired;
    assert.deepEqual(choices(), []);
    assert.equal(input.value, ref("missing"));
});

test("failed DataPanel reads retain an explicit discard action, blocked while busy and usable after failure", async context => {
    const dom = testDom(context), element = dom.create("aside");
    const { owner, drafts, draftCache, typeDrafts, schemaDrafts } = dataOwner();
    drafts.set("current", field()); draftCache.set("hidden", new Map([["raw", { ...field(), rawInputs: { exact: "-" } }]]));
    typeDrafts.set("hidden", ["task"]); schemaDrafts.set("library", { source: "{" });
    let rejectRead!: (error: Error) => void, requests = 0, notifications = 0;
    const host = { getDocument: () => basis, request: async () => { if (++requests === 1) throw new Error("offline"); await new Promise((_resolve, reject) => { rejectRead = reject; }); }, notify() { notifications++; } } as unknown as PanelHost;
    const reminder = new ReminderDeviceControl(host);
    Object.assign(owner, { host, element, reminderDevice: reminder, basis, generation: 0, schema: null, projection: null });
    await owner.refresh();
    const label = uiTextValue(message("dataPanel.discardAllFormChanges"));
    assert.equal(owner.freezeForClose(), false); assert.equal(drafts.size, 1); assert.equal(draftCache.size, 1);
    const discard = dom.button(element, label), reading = owner.refresh();
    discard.onclick?.(); assert.equal(notifications, 1); assert.equal(drafts.size, 1); assert.equal(draftCache.size, 1);
    rejectRead(new Error("still offline")); await reading;
    dom.button(element, label).onclick?.();
    assert.equal(drafts.size, 0); assert.equal(draftCache.size, 0); assert.equal(typeDrafts.size, 0); assert.equal(schemaDrafts.size, 0);
    assert.equal(element.querySelectorAll("button").some(button => button.textContent === label), false);
    assert.equal(owner.freezeForClose(), true);
});

test("DataPanel refresh consumes the production projection envelope and retains raw form input", async context => {
    const schema = schemaRead(), response = { ...projectionResponse(basis, schema), readOnly: true };
    const requests: string[] = [];
    const { owner, drafts, raw, rendered } = refreshOwner(context, async route => {
        requests.push(route);
        if (route === "/api/data/schema") return schema;
        assert.equal(route, "/api/data/project"); return response;
    });
    await owner.refresh();
    assert.deepEqual(requests, ["/api/data/schema", "/api/data/project"]);
    assert.equal(rendered.length, 1);
    const accepted = rendered[0] as { readOnly: boolean; fields: { fieldId: string }[] };
    assert.equal(accepted.readOnly, true); assert.equal(accepted.fields[0].fieldId, "field");
    assert.equal(drafts.get("amount"), raw); assert.deepEqual(raw.rawInputs, { integer: "-" });
    assert.equal(owner.freezeForClose(), false);
});

for (const changed of ["schemaRevision", "schemaHash"] as const) test(`DataPanel rejects a changed ${changed} without discarding raw input`, async context => {
    const schema = schemaRead(), response = projectionResponse(basis, schema);
    if (changed === "schemaRevision") response.schemaRevision = "later-schema-revision";
    else response.schemaHash = sourceDigest(schema.source + " ");
    const { owner, drafts, raw, rendered, element } = refreshOwner(context, async route => route === "/api/data/schema" ? schema : response);
    await owner.refresh();
    assert.equal(rendered.length, 0);
    assert.equal(drafts.get("amount"), raw); assert.deepEqual(raw.rawInputs, { integer: "-" });
    assert.ok(element.textContent.includes(uiTextValue(message("error.invalidResponse"))));
    assert.equal(owner.freezeForClose(), false);
});

for (const outcome of ["success", "failure"] as const) for (const changed of ["document", "inputIdentity"] as const) {
    test(`DataPanel ignores late ${outcome} after ${changed} changes and preserves the original raw owner`, async context => {
        const schema = schemaRead();
        let release!: (value: unknown) => void, reject!: (error: Error) => void, entered!: () => void;
        const pending = new Promise<unknown>((resolve, fail) => { release = resolve; reject = fail; });
        const reached = new Promise<void>(resolve => { entered = resolve; });
        const { owner, drafts, raw, state, rendered, element } = refreshOwner(context, async route => {
            if (route === "/api/data/schema") return schema;
            assert.equal(route, "/api/data/project"); entered(); return pending;
        });
        const reading = owner.refresh(); await reached;
        if (changed === "document") state.current = { ...basis, path: "other.typ", source: "other source", sessionId: "other-session", inputId: "other-input" };
        else state.current.inputId = "same-bytes-new-input";
        if (outcome === "success") release(projectionResponse(basis, schema));
        else reject(new Error("late read failure"));
        await reading;
        assert.equal(rendered.length, 0); assert.equal(element.textContent, "retained form controls");
        assert.equal(drafts.get("amount"), raw); assert.deepEqual(raw.rawInputs, { integer: "-" });
        assert.equal(owner.freezeForClose(), false);
    });
}

test("DataPanel ignores an earlier refresh failure after a later refresh accepts the current snapshot", async context => {
    const schema = schemaRead();
    let reject!: (error: Error) => void, entered!: () => void, projects = 0;
    const pending = new Promise<unknown>((_resolve, fail) => { reject = fail; });
    const reached = new Promise<void>(resolve => { entered = resolve; });
    const { owner, drafts, raw, rendered, element } = refreshOwner(context, async route => {
        if (route === "/api/data/schema") return schema;
        assert.equal(route, "/api/data/project");
        if (++projects === 1) { entered(); return pending; }
        return projectionResponse(basis, schema);
    });
    const earlier = owner.refresh(); await reached;
    await owner.refresh(); assert.equal(rendered.length, 1);
    reject(new Error("retired refresh failure")); await earlier;
    assert.equal(rendered.length, 1); assert.equal(element.textContent, "retained form controls");
    assert.equal(drafts.get("amount"), raw); assert.deepEqual(raw.rawInputs, { integer: "-" });
});

test("a type selection reverted during Apply remains a new proposal after the original delivery", async context => {
    const dom = testDom(context), element = dom.create("aside"), { owner, typeDrafts } = dataOwner();
    const schema = { fields: [], definitions: {}, aliases: {}, types: ["A", "B"].map(id => ({ id, fields: [], requires: [], conflicts: [] })) };
    let deliver!: () => void, entered!: () => void;
    const delivered = new Promise<void>(resolve => { deliver = resolve; }), applying = new Promise<void>(resolve => { entered = resolve; });
    const host = { getDocument: () => basis, request: async () => ({ from: 0, to: 0, text: "patch" }), applyPatch: async () => { entered(); await delivered; }, notify() {} } as unknown as PanelHost;
    Object.assign(owner, { host, element, basis, schema, draftIdentity: "note", refresh: async () => {} });
    (owner as unknown as { renderTypes(schema: unknown, tokens: string[]): void }).renderTypes(schema, ["A"]);
    const checkbox = element.querySelectorAll("input")[1]; checkbox.checked = true; checkbox.onchange?.();
    const apply = (owner as unknown as { applyTypes(types: string[], basis: DocumentBasis, identity: string): Promise<void> }).applyTypes(["A", "B"], basis, "note");
    await applying; checkbox.checked = false; checkbox.onchange?.();
    assert.deepEqual(typeDrafts.get("note"), ["A"]); deliver(); await apply;
    assert.deepEqual(typeDrafts.get("note"), ["A"]); assert.equal(owner.freezeForClose(), false);
});

test("ReminderDevice retains original retry/discard across failed reads and retire, never discarding in-flight work", async context => {
    const dom = testDom(context); let documentBasis: DocumentBasis | null = basis;
    let finishRequest!: () => void, entered!: () => void;
    const delivered = new Promise<void>(resolve => { finishRequest = resolve; }), submitting = new Promise<void>(resolve => { entered = resolve; });
    const requests: unknown[] = [];
    const host = { getDocument: () => documentBasis, request: async (route: string, body: unknown) => { if (route === "/api/reminders/inspect") throw new Error("offline"); requests.push(body); entered(); await delivered; }, notify() {} } as unknown as PanelHost;
    const owner = new ReminderDeviceControl(host), root = owner.element as unknown as ReturnType<typeof dom.create>;
    const pending = new Map([["retained", { route: "/api/reminders/library", request: { mutationId: "original" }, basis }]]);
    Object.assign(owner, { pending });
    await owner.refresh(basis);
    const discardLabel = uiTextValue(message("reminder.discardPending")), retryLabel = uiTextValue(message("reminder.retryOriginal"));
    dom.button(root, discardLabel); documentBasis = null; owner.retire();
    dom.button(root, retryLabel).onclick?.(); await submitting;
    const busyDiscard = dom.button(root, discardLabel); assert.equal(busyDiscard.disabled, true); busyDiscard.onclick?.();
    assert.equal(pending.size, 1); assert.equal(owner.freezeForClose(), false);
    finishRequest(); await new Promise<void>(resolve => setImmediate(resolve));
    assert.deepEqual(requests, [{ mutationId: "original" }]); assert.equal(pending.size, 0); assert.equal(owner.freezeForClose(), true);
    owner.thawAfterClose(); pending.set("retained", { route: "/api/reminders/library", request: { mutationId: "unknown" }, basis }); owner.retire();
    dom.button(root, discardLabel).onclick?.(); await new Promise<void>(resolve => setImmediate(resolve));
    assert.equal(pending.size, 0); assert.equal(owner.freezeForClose(), true);
});

test("DataPanel keeps retained reminder actions reachable with no document, including after form discard", async context => {
    const dom = testDom(context), element = dom.create("aside"), { owner, drafts } = dataOwner();
    const host = { getDocument: () => null, notify() {} } as unknown as PanelHost;
    const reminder = new ReminderDeviceControl(host);
    Object.assign(reminder, { pending: new Map([["old-note", { route: "/api/reminders/library", request: { mutationId: "unknown" }, basis }]]) });
    drafts.set("form", field());
    Object.assign(owner, { host, element, reminderDevice: reminder, basis, generation: 0, reminderDisposers: [] });
    await owner.refresh();
    const label = uiTextValue(message("reminder.discardPending")); dom.button(element, label);
    dom.button(element, uiTextValue(message("dataPanel.discardAllFormChanges"))).onclick?.();
    assert.equal(drafts.size, 0); assert.equal(owner.freezeForClose(), false);
    dom.button(element, label).onclick?.(); await new Promise<void>(resolve => setImmediate(resolve));
    assert.equal(reminder.hasPending(), false); assert.equal(owner.freezeForClose(), true);
});
