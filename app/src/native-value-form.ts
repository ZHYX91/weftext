import {textareaSourceDraft} from "./writing";
import {decodeCoreDescription,coreDescriptionUiText} from "./ui-diagnostics";
/** Single native schema form implementation, shared by DataPanel, queries and Capture. */
import { nativeControlAddress, registerNativeControl, type NativeControlIdentity, type NativeControlBinding } from "./native-control-identity";
export { nativeControlKey, nativeControlAddress, registerNativeControl, type NativeControlAddress, type NativeControlIdentity, type NativeControlBinding } from "./native-control-identity";
import { uiDisplayParameter, message as uiMessage, displayMessage, setUiValidity, setUiText, setUiAttr, uiTextValue, joinUiText, errorUiText, UiError, type UiText } from "./ui-locale";
import type { ValuePath } from "./author-input";
import type { PanelFieldInputFactory } from "./panel-field-input";
import type { NativeValue } from "./native-values";
export type { NativeValue } from "./native-values";
import type { OpenedDocument } from "./types";
import { TagTree } from "./tag-tree";
import { tagPicker } from "./tag-picker";
export type Shape = {
    kind: "scalar";
    semantic: string;
} | {
    kind: "enum";
    values: string[];
    open: boolean;
} | {
    kind: "list";
    items: Shape;
    min: number;
    max: number | null;
} | {
    kind: "record";
    members: Record<string, {
        shape: Shape;
        required: boolean;
        nullable: boolean;
    }>;
    unknown: string;
} | {
    kind: "union";
    variants: Shape[];
    discriminator: null | {
        kind: string;
        keys?: string[];
        key?: string;
        present?: number;
        absent?: number;
    };
} | {
    kind: "use";
    name: string;
};
export interface SchemaField {
    id: string;
    key: string;
    shape: Shape;
    nullable: boolean;
    default?: {
        kind: string;
        source?: string;
    };
}
export interface SchemaType {
    id: string;
    fields: {
        id: string;
        required: boolean;
    }[];
    requires: string[];
    conflicts: string[];
}
export interface DataSchema {
    definitions: Record<string, Shape>;
    fields: SchemaField[];
    types: SchemaType[];
    aliases: Record<string, string>;
    relations?: { id: string }[];
    series_policies?: {
        key: string;
        kinds: string[];
        rule: string;
        scope: {
            kind: string;
        };
        multiplicity: string;
    }[];
}
interface ReferenceChoice {
    ref: string;
    label: UiText;
}
export interface FormReferences {
    nodes: ReferenceChoice[];
    tagTree?: TagTree;
    state: "loading" | "ready" | "partial" | "unavailable";
    messages: UiText[];
}
export interface DocumentBasis {
    /** Client-side author identity; not a transport revision. */
    inputId: string;
    sessionId: string;
    source: string;
    serial: number;
    baseId: string;
    path: string;
    root: string;
    nodeId?: string;
    workspaceId?: string;
    dirty?: boolean;
    /** Present only when this exact input identity, source and serial have a Core-qualified author Draft or saved-view cut. */
    inputRevision?: number;
}
export interface SourcePatch {
    from: number;
    to: number;
    text: string;
}
export interface SchemaRead {
    schema: DataSchema;
    source: string;
    roleRef?: string;
    revision: string | null;
    builtinDefault: boolean;
    canInstall: boolean;
}
export function decodeSourcePatch(result: SourcePatch | {
    edit: SourcePatch;
} | {
    patches: SourcePatch[];
    source?: string;
}, source: string): SourcePatch {
    if ("edit" in result)
        return result.edit;
    if (!("patches" in result))
        return result;
    const patches = [...result.patches].sort((a, b) => a.from - b.from);
    if (!patches.length)
        return { from: 0, to: 0, text: "" };
    let prior = -1;
    for (const patch of patches) {
        if (!Number.isInteger(patch.from) || !Number.isInteger(patch.to) || patch.from < 0 || patch.to < patch.from || patch.to > source.length || patch.from < prior)
            throw new UiError(uiMessage("dataValidation.patchRangeInvalid"));
        prior = patch.to;
    }
    const from = patches[0].from;
    const to = patches.at(-1)!.to;
    let text = "";
    let cursor = from;
    for (const patch of patches) {
        text += source.slice(cursor, patch.from) + patch.text;
        cursor = patch.to;
    }
    text += source.slice(cursor, to);
    if (result.source !== undefined && source.slice(0, from) + text + source.slice(to) !== result.source)
        throw new UiError(uiMessage("dataValidation.patchReadbackMismatch"));
    return { from, to, text };
}
export interface PanelHost {
    fieldInputs?: PanelFieldInputFactory;
    authorInputs?(basis: DocumentBasis): import("./author-input").AuthorInputSession | undefined;
    canEdit?(): boolean;
    request<T>(path: string, body?: unknown): Promise<T>;
    requestBlob?(path: string, body: unknown): Promise<Blob>;
    getDocument(): DocumentBasis | null;
    applyPatch(patch: SourcePatch, basis: DocumentBasis): Promise<void>;
    openDocument(path: string, root?: string): Promise<void>;
    /** Begin the navigation before loading. The document owner releases any
     * returned handle that did not become a document or comparison. */
    openResolved?(
        load: (current: () => boolean) => Promise<OpenedDocument | undefined>,
        options?: import("./local-navigation").ResolvedNavigationOptions,
    ): Promise<import("./local-navigation").ResolvedNavigationReceipt | undefined>;
    openTemplates?(): void | Promise<void>;
    notify(message: UiText, error?: boolean): void;
    /** A confirmed Core mutation changed the original library's Query environment. */
    environmentChanged?(root: string): void;
    prepareAction?(): Promise<void>;
    /** A create success must be opened by the host, using its returned Core session. */
    created?(result: unknown, operationId: string | undefined): Promise<void>;
    /** Explicitly acknowledges the Core save of a query and its owning note. */
    savedDefinition?(result: unknown, basis: DocumentBasis): Promise<void>;
    /** Reconcile one committed original Core operation without replacing later input. */
    applyOperationReceipt?(receipt: unknown, basis: DocumentBasis): Promise<void>;
}
export const fieldNames: Record<string, UiText> = { reminder: uiMessage("reminder.label"), status: uiMessage("field.status"), due: uiMessage("field.due"), start: uiMessage("field.start"), priority: uiMessage("field.priority"), project: uiMessage("field.project"), completed_at: uiMessage("field.completedAt"), title: uiMessage("queryColumn.title"), names: uiMessage("field.names"), phones: uiMessage("field.phones"), emails: uiMessage("field.emails"), addresses: uiMessage("field.addresses"), websites: uiMessage("field.websites"), accounts: uiMessage("field.accounts"), tags: uiMessage("field.tags"), publication: uiMessage("field.publication"), contributors: uiMessage("field.contributors"), resources: uiMessage("field.resources"), note: uiMessage("field.note"), notes: uiMessage("field.note"), label: uiMessage("field.tags"), number: uiMessage("field.number"), value: uiMessage("field.value"), text: uiMessage("field.text"), ref: uiMessage("field.nodeReference"), kind: uiMessage("field.kind"), role: uiMessage("field.role"), agent: uiMessage("field.agent"), credited_as: uiMessage("field.creditedAs"), date: uiMessage("field.date"), amount: uiMessage("field.amount"), currency: uiMessage("field.currency"), unit: uiMessage("field.unit"), during: uiMessage("field.validity"), source: uiMessage("field.source"), validity: uiMessage("field.validity"), period: uiMessage("field.period"), range: uiMessage("field.range"), event: uiMessage("field.event"), dependency: uiMessage("field.dependency") };
export const typeNames: Record<string, UiText> = { person: uiMessage("type.person"), organization: uiMessage("type.organization"), org: uiMessage("type.organization"), task: uiMessage("type.task"), project: uiMessage("field.project"), work: uiMessage("type.work"), paper: uiMessage("type.paper"), event: uiMessage("field.event"), period: uiMessage("type.periodNote"), "period-note": uiMessage("type.periodNote"), range: uiMessage("type.rangeNote"), "range-note": uiMessage("type.rangeNote") };
export const cellLabels = { value: uiMessage("nativeValue.hasValue"), absent: uiMessage("queryValue.absent"), null: uiMessage("nativeValue.explicitNone"), invalid: uiMessage("queryValue.invalid"), unavailable: uiMessage("nativeValue.unavailableComputed") };
export const commonFields = new Set(["title", "names", "status", "due", "reminder", "project", "priority", "phones", "emails", "tags", "publication", "period", "range"]);
export function resolveShape(shape: Shape, schema: DataSchema, seen = new Set<string>()): Shape {
    if (shape.kind !== "use")
        return shape;
    if (seen.has(shape.name) || !schema.definitions[shape.name])
        throw new UiError(displayMessage("dataValidation.schemaExpansionFailed", { p0: uiDisplayParameter(shape.name) }));
    return resolveShape(schema.definitions[shape.name], schema, new Set([...seen, shape.name]));
}
export function fieldsForTypes(schema: DataSchema, tokens: string[]): {
    field: SchemaField;
    required: boolean;
}[] {
    const required = new Map<string, boolean>();
    const visited = new Set<string>();
    const visit = (token: string): void => {
        const id = schema.aliases[token] ?? token;
        if (visited.has(id))
            return;
        visited.add(id);
        const type = schema.types.find(item => item.id === id);
        if (!type)
            return;
        type.requires.forEach(visit);
        type.fields.forEach(item => required.set(item.id, !!item.required || !!required.get(item.id)));
    };
    tokens.forEach(visit);
    return schema.fields.filter(field => required.has(field.id)).map(field => ({ field, required: required.get(field.id)! }));
}
export function typeConflicts(schema: DataSchema, tokens: string[]): UiText[] {
    const expanded = new Set<string>();
    const visit = (token: string): void => {
        const id = schema.aliases[token] ?? token;
        if (expanded.has(id))
            return;
        expanded.add(id);
        schema.types.find(type => type.id === id)?.requires.forEach(visit);
    };
    tokens.forEach(visit);
    return schema.types.filter(type => expanded.has(type.id)).flatMap(type => type.conflicts.filter(id => expanded.has(id)).map(id => displayMessage("dataValidation.typeConflict", { p0: uiDisplayParameter(type.id), p1: uiDisplayParameter(id) })));
}
export function nativeMember(value: NativeValue | undefined, key: string): NativeValue | undefined { return value?.kind === "record" ? value.value.find(item => item.key === key)?.value : undefined; }
export function replaceNativeMember(value: NativeValue, key: string, replacement: NativeValue | undefined): NativeValue {
    if (value.kind !== "record")
        throw new UiError(uiMessage("dataValidation.recordValueRequired"));
    const items = value.value.map(item => ({ ...item }));
    const index = items.findIndex(item => item.key === key);
    if (replacement === undefined) {
        if (index >= 0)
            items.splice(index, 1);
    }
    else if (index >= 0)
        items[index] = { key, value: replacement };
    else
        items.push({ key, value: replacement });
    return { kind: "record", value: items };
}
export function moveOrderedValue(value: NativeValue, from: number, to: number): NativeValue {
    if (value.kind !== "array" || from < 0 || to < 0 || from >= value.value.length || to >= value.value.length)
        return value;
    const items = [...value.value];
    const [item] = items.splice(from, 1);
    items.splice(to, 0, item);
    return { kind: "array", value: items };
}
export function unionVariant(shape: Extract<Shape, {
    kind: "union";
}>, value: NativeValue, schema: DataSchema): number {
    const discriminator = shape.discriminator;
    if (value.kind === "record" && discriminator) {
        if (discriminator.kind === "member") {
            const matching = (discriminator.keys ?? []).map((key, index) => nativeMember(value, key) ? index : -1).filter(index => index >= 0);
            return matching.length === 1 ? matching[0] : -1;
        }
        if (discriminator.kind === "record_presence")
            return nativeMember(value, discriminator.key!) ? discriminator.present! : discriminator.absent!;
        if (discriminator.kind === "tag") {
            const tag = nativeMember(value, discriminator.key!);
            if (tag?.kind !== "text")
                return -1;
            const matching = shape.variants.flatMap((variant, index) => {
                const resolved = resolveShape(variant, schema);
                if (resolved.kind !== "record")
                    return [];
                const member = resolved.members[discriminator.key!];
                if (!member)
                    return [];
                const memberShape = resolveShape(member.shape, schema);
                return memberShape.kind === "enum" && memberShape.values.includes(tag.value) ? [index] : [];
            });
            return matching.length === 1 ? matching[0] : -1;
        }
    }
    const matching = shape.variants.flatMap((variant, index) => { const resolved = resolveShape(variant, schema); const kind = resolved.kind === "enum" ? "text" : resolved.kind === "list" ? "array" : resolved.kind === "record" ? "record" : resolved.kind === "scalar" ? nativeKind(resolved.semantic) : "?"; return kind === value.kind ? [index] : []; });
    return matching.length === 1 ? matching[0] : -1;
}
function nativeKind(semantic: string): NativeValue["kind"] { return ({ local_datetime: "localDatetime", exact_decimal: "text", exact_seconds: "text" } as Record<string, NativeValue["kind"]>)[semantic] ?? (["bool", "int", "float", "decimal", "date", "time", "duration"].includes(semantic) ? semantic as NativeValue["kind"] : "text"); }
export function emptyNativeValue(shape: Shape, schema: DataSchema): NativeValue {
    const resolved = resolveShape(shape, schema);
    if (resolved.kind === "union")
        return emptyNativeValue(resolved.variants[0], schema);
    if (resolved.kind === "list")
        return { kind: "array", value: Array.from({ length: resolved.min }, () => emptyNativeValue(resolved.items, schema)) };
    if (resolved.kind === "record")
        return { kind: "record", value: Object.entries(resolved.members).filter(([, member]) => member.required).map(([key, member]) => ({ key, value: emptyNativeValue(member.shape, schema) })) };
    if (resolved.kind === "enum")
        return { kind: "text", value: resolved.values[0] ?? "" };
    if (resolved.kind !== "scalar")
        throw new UiError(uiMessage("dataValidation.shapeUnknown"));
    const kind = nativeKind(resolved.semantic);
    if (kind === "bool")
        return { kind, value: false };
    return { kind: kind as "text", value: ["int", "float", "decimal", "duration"].includes(kind) ? "0" : "" };
}
export function switchUnionValue(shape: Extract<Shape, {
    kind: "union";
}>, current: NativeValue, branch: number, schema: DataSchema): NativeValue {
    const target = resolveShape(shape.variants[branch], schema);
    let next = emptyNativeValue(target, schema);
    if (current.kind !== "record")
        return next;
    const known = new Set(shape.variants.flatMap(variant => { const resolved = resolveShape(variant, schema); return resolved.kind === "record" ? Object.keys(resolved.members) : []; }));
    const unknown = current.value.filter(item => !known.has(item.key));
    if (unknown.length && (target.kind !== "record" || target.unknown !== "preserve"))
        throw new UiError(uiMessage("dataValidation.unionUnknownMembersPreserved"));
    if (target.kind === "record" && next.kind === "record") {
        const oldBranch = unionVariant(shape, current, schema);
        const old = oldBranch >= 0 ? resolveShape(shape.variants[oldBranch], schema) : undefined;
        for (const item of current.value)
            if (!known.has(item.key) || (old?.kind === "record" && target.members[item.key] && JSON.stringify(old.members[item.key]?.shape) === JSON.stringify(target.members[item.key].shape)))
                next = replaceNativeMember(next, item.key, item.value);
    }
    return next;
}
/** Never parse exact numerics through Number. The backend performs domain validation. */
export function scalarFromInput(shape: Shape, schema: DataSchema, text: string): NativeValue {
    const resolved = resolveShape(shape, schema);
    if (resolved.kind === "enum")
        return { kind: "text", value: text };
    if (resolved.kind !== "scalar")
        throw new UiError(uiMessage("dataValidation.scalarRequired"));
    const kind = nativeKind(resolved.semantic);
    if (kind === "bool")
        return { kind, value: text === "true" };
    if (kind === "int" && !/^-?(0|[1-9][0-9]*)$/.test(text))
        throw new UiError(uiMessage("dataValidation.exactIntegerIncomplete"));
    if (["float", "decimal", "duration"].includes(kind) && !/^[+-]?(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)(?:[eE][+-]?[0-9]+)?$/.test(text))
        throw new UiError(uiMessage("dataValidation.numberIncomplete"));
    return { kind: kind as "text", value: text };
}
export function formatNativeValue(value: NativeValue | undefined): UiText {
    if (!value)
        return uiMessage("queryValue.absent");
    if (value.kind === "none")
        return "none";
    if (value.kind === "bool")
        return value.value ? uiMessage("nativeValue.booleanYes") : uiMessage("nativeValue.booleanNo");
    if (value.kind === "array")
        return () => value.value.map(item => uiTextValue(formatNativeValue(item))).join("; ");
    if (value.kind === "record")
        return () => value.value.map(item => `${item.key}: ${uiTextValue(formatNativeValue(item.value))}`).join(" · ");
    return value.value;
}
/** Native input values retain their exact serialized scalar representation. */
export function nativeInputValue(value: NativeValue): string {
    if (value.kind === "none")
        return "none";
    if (value.kind === "array" || value.kind === "record")
        throw new Error("A structured value has no scalar control value");
    return String(value.value);
}
export function diagnosticText(value: unknown): string { return typeof value === "string" ? value : JSON.stringify(value); }
export function ui<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text: UiText = ""): HTMLElementTagNameMap[K] { const element = document.createElement(tag); element.className = className; setUiText(element, text); return element; }
export function action(label: UiText, run: () => void | Promise<void>, className = "data-button"): HTMLButtonElement {
    const button = ui("button", className, label);
    button.type = "button";
    button.onclick = () => {
        if (button.isConnected === false)
            return;
        void run();
    };
    return button;
}
let nextInputId = 0;
export function labelFor(label: UiText, input: HTMLElement): HTMLLabelElement { const result = ui("label", "data-label", label); input.id ||= `data-input-${++nextInputId}`; result.htmlFor = input.id; return result; }
const cloneValue = (value: NativeValue): NativeValue => structuredClone(value);
export const emptyReferences = (): FormReferences => ({ nodes: [], state: "loading", messages: [] });
const refreshTagPickers = new WeakMap<HTMLElement, () => void>();
const nodePickerValues = new WeakMap<HTMLSelectElement, () => string>();
function referenceDescriptions(value:unknown):UiText[] {
    if(!Array.isArray(value)) throw new UiError(uiMessage("error.invalidResponse"));
    return value.map(value=>{const description=decodeCoreDescription(value);if(!description)throw new UiError(uiMessage("error.invalidResponse"));return coreDescriptionUiText(description);});
}

export async function loadTagFormReferences(host: PanelHost, root: string, references: FormReferences, container: HTMLElement, accepts = (): boolean => true): Promise<void> {
    if (!accepts()) return;
    references.tagTree = undefined;
    try {
        const result = await host.request<{
            tags: {
                tagRef: string;
                tagId: string;
                displayName: string;
                parentTagId: string | null;
            }[];
            complete: boolean;
            warnings:unknown[];
        }>("/api/navigation/tags", { root });
        if (!accepts())
            return;
        const warnings=referenceDescriptions(result.warnings);
        references.tagTree = new TagTree(result.tags.map(tag => ({ ...tag, reference: tag.tagRef })), result.complete === true);
        references.messages.push(...warnings);
        references.state = "ready";
    }
    catch (error) {
        if (!accepts())
            return;
        references.state = "unavailable";
        references.messages.push(errorUiText(error));
    }
    for (const picker of container.querySelectorAll<HTMLElement>(".data-tag-reference-picker"))
        refreshTagPickers.get(picker)?.();
}
function syncReferenceChoice(select: HTMLSelectElement, references: FormReferences): void {
    const reference = nodePickerValues.get(select)?.();
    select.value = reference && references.nodes.some(choice => choice.ref === reference) ? reference : "";
}

function populateReferenceChoices(select: HTMLSelectElement, references: FormReferences): void {
    const choices = references.nodes;
    select.replaceChildren();
    const option = ui("option", "", references.state === "loading" ? uiMessage("referenceForm.loadingChoices") : choices.length ? uiMessage("referenceForm.chooseActual") : uiMessage("referenceForm.noChoices"));
    option.value = "";
    select.append(option);
    for (const choice of choices) {
        const item = ui("option", "", choice.label);
        item.value = choice.ref;
        select.append(item);
    }
    syncReferenceChoice(select, references);
}
function referenceStatus(references: FormReferences): UiText { return ({ loading: uiMessage("referenceForm.loadingHelp"), ready: uiMessage("referenceForm.exactChoiceHelp"), partial: uiMessage("referenceForm.partialHelp"), unavailable: uiMessage("referenceForm.unavailableHelp") })[references.state]; }
function referenceParent(root: string, path: string | undefined): string | undefined {
    if (!root || typeof path !== "string") return;
    const windows = /^(?:[a-z]:[\\/]|[\\/]{2})/i.test(root);
    const folder = (windows ? root.replaceAll("\\", "/") : root).replace(/\/+$/, "");
    const file = windows ? path.replaceAll("\\", "/") : path;
    const prefix = `${folder}/`;
    if (!file.startsWith(prefix)) return;
    const parts = file.slice(prefix.length).split("/");
    if (parts.length < 2 || parts.some(part => !part || part === "." || part === "..")) return;
    return parts.slice(0, -1).join("/");
}

function nameReferenceContext(parent: string | undefined, peers: readonly (string | undefined)[]): string | undefined {
    if (!parent) return;
    const directories = parent.split("/");
    for (let length = 1; length <= directories.length; length++) {
        const suffix = directories.slice(-length).join("/");
        const count = peers.filter(path => path === suffix || path?.endsWith(`/${suffix}`)).length;
        if (count === 1) return suffix;
    }
}

export async function loadFormReferences(host: PanelHost, root: string, references: FormReferences, container: HTMLElement, accepts = (): boolean => true): Promise<void> {
    if (!accepts()) return;
    references.state = "loading";
    const results = await Promise.allSettled([host.request<{
            nodes: {
                ref: string;
                displayLabel: string;
                path?: string;
            }[];
            complete: boolean;
            diagnostics: unknown[];
        }>("/api/data/references", { root }).then(result=>({...result,diagnostics:referenceDescriptions(result.diagnostics)})), host.request<{
            tags: {
                tagRef: string;
                tagId: string;
                displayName: string;
                parentTagId: string | null;
            }[];
            complete: boolean;
            warnings: unknown[];
        }>("/api/navigation/tags", { root }).then(result=>({...result,warnings:referenceDescriptions(result.warnings)}))]);
    if (!accepts())
        return;
    references.messages = [];
    references.tagTree = undefined;
    if (results[0].status === "fulfilled") {
        const { nodes, diagnostics } = results[0].value;
        const candidates = nodes.map(node => ({ ...node, parent: referenceParent(root, node.path) }));
        const parentPaths = new Map<string, (string | undefined)[]>();
        for (const { displayLabel, parent } of candidates) {
            const peers = parentPaths.get(displayLabel);
            if (peers) peers.push(parent);
            else parentPaths.set(displayLabel, [parent]);
        }
        references.nodes = candidates.map(node => {
            const name = displayMessage("referenceForm.filenameFallback", { p0: uiDisplayParameter(node.displayLabel) });
            const peers = parentPaths.get(node.displayLabel)!;
            const label = peers.length > 1
                ? joinUiText([name, nameReferenceContext(node.parent, peers) ?? node.ref], " · ")
                : name;
            return { ref: node.ref, label };
        });
        references.messages.push(...diagnostics);
    }
    else {
        references.nodes = [];
        references.messages.push(uiMessage("referenceForm.nodeListUnavailable"));
    }
    if (results[1].status === "fulfilled") {
        try {
            references.tagTree = new TagTree(results[1].value.tags.map(tag => ({ ...tag, reference: tag.tagRef })), results[1].value.complete === true);
        }
        catch (error) {
            references.messages.push(errorUiText(error));
        }
        references.messages.push(...results[1].value.warnings);
    }
    else
        references.messages.push(uiMessage("referenceForm.tagRegistryUnavailable"));
    references.state = results.every(result => result.status === "rejected") ? "unavailable" : results.some(result => result.status === "rejected") || results.some(result => result.status === "fulfilled" && "complete" in result.value && result.value.complete === false) ? "partial" : "ready";
    for (const select of container.querySelectorAll<HTMLSelectElement>("select[data-ref-kind]"))
        populateReferenceChoices(select, references);
    for (const picker of container.querySelectorAll<HTMLElement>(".data-tag-reference-picker"))
        refreshTagPickers.get(picker)?.();
    for (const message of container.querySelectorAll<HTMLElement>(".data-reference-status"))
        setUiText(message, referenceStatus(references));
}
/** Recursive form edits a local value. Unknown record members survive unchanged. */
function bindNativeControl(control: HTMLElement, identity: NativeControlIdentity, role: string): void { registerNativeControl(control, identity, role); }
interface BoundNativeControl {
    slot: string;
    path: readonly ValuePath[];
}
function validBeforeNativeReshape(container: HTMLElement): boolean {
    // A redraw starts from typed values, not from invalid raw child inputs.
    const pending = container.querySelector<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>("input:invalid,textarea:invalid,select:invalid");
    if (!pending) return true;
    pending.focus();
    pending.reportValidity();
    return false;
}
function firstNativeEditControl(container: HTMLElement | undefined): HTMLElement | null | undefined {
    return container?.querySelector<HTMLElement>(":scope > .native-value-editor :is(input,select,textarea):not(:disabled)")
        ?? container?.querySelector<HTMLElement>(":scope > .native-value-editor button:not(:disabled)");
}
export function valueEditor(shape: Shape, initial: NativeValue, schema: DataSchema, changed: (value: NativeValue) => void, label: UiText, identity: NativeControlIdentity, depth = 0, references?: FormReferences, binding?: NativeControlBinding, lifetime = new Set<BoundNativeControl>()): HTMLElement {
    const retire = () => {
        for (const entry of lifetime)
            if (identity.path.every((part, index) => JSON.stringify(part) === JSON.stringify(entry.path[index]))) {
                binding?.session.invalidate(entry.slot, entry.path);
                lifetime.delete(entry);
            }
    };
    const host = ui("div", "native-value-editor");
    let value = cloneValue(initial);
    let resolved: Shape;
    try {
        resolved = resolveShape(shape, schema);
    }
    catch (error) {
        host.append(ui("p", "data-warning", String(error)));
        return host;
    }
    if (depth > 18) {
        host.append(ui("p", "data-warning", uiMessage("nativeEditor.nestingLimit")));
        return host;
    }
    if (value.kind === "none") {
        host.append(ui("span", "data-empty", uiMessage("nativeValue.explicitNone")), action(uiMessage("nativeEditor.fillValue"), () => { retire(); value = emptyNativeValue(resolved, schema); changed(value); host.replaceChildren(valueEditor(resolved, value, schema, changed, label, identity, depth, references, binding, lifetime)); }));
        return host;
    }
    if (resolved.kind === "union") {
        let branch = unionVariant(resolved, value, schema);
        const select = ui("select", "data-input");
        bindNativeControl(select, identity, "variant");
        const absent = ui("option", "", uiMessage("nativeEditor.chooseBranch"));
        absent.value = "-1";
        select.append(absent);
        resolved.variants.forEach((variant, index) => { const candidate = resolveShape(variant, schema); const description = candidate.kind === "record" ? joinUiText(Object.keys(candidate.members).slice(0, 3).map(key => fieldNames[key] ?? key), " / ") : candidate.kind === "scalar" ? candidate.semantic : candidate.kind; const option = ui("option", "", () => `${index + 1}. ${uiTextValue(description)}`); option.value = String(index); select.append(option); });
        select.value = String(branch);
        host.append(labelFor(() => displayMessage("nativeEditor.branchLabel", { p0: uiDisplayParameter(uiTextValue(label)) }), select), select);
        const body = ui("div", "native-union-body");
        host.append(body);
        const show = (): void => {
            body.replaceChildren();
            if (branch >= 0)
                body.append(valueEditor(resolved.variants[branch], value, schema, next => { value = next; changed(next); }, label, { ...identity, variants: [...identity.variants ?? [], branch] }, depth + 1, references, binding, lifetime));
            else
                body.append(ui("p", "data-warning", uiMessage("nativeEditor.ambiguousBranch")));
        };
        select.onchange = () => {
            if (select.isConnected === false)
                return;
            const next = Number(select.value);
            if (next < 0)
                return;
            try {
                retire();
                value = switchUnionValue(resolved, value, next, schema);
                branch = next;
                changed(value);
                show();
            }
            catch (error) {
                select.value = String(branch);
                body.append(ui("p", "data-warning", error instanceof Error ? errorUiText(error) : String(error)));
            }
        };
        show();
        return host;
    }
    if (resolved.kind === "record") {
        if (value.kind !== "record") {
            host.append(ui("p", "data-warning", uiMessage("nativeEditor.shapeMismatch")));
            return host;
        }
        const record = ui("div", "native-record");
        host.append(record);
        const updateMember = (key: string, next: NativeValue | undefined): void => {
            if (!validBeforeNativeReshape(record)) return;
            retire();
            value = replaceNativeMember(value, key, next);
            changed(value);
            render(key);
        };
        const render = (focusMember?: string): void => {
            record.replaceChildren();
            let focus: HTMLElement | null | undefined;
            for (const [key, member] of Object.entries(resolved.members)) {
                const present = nativeMember(value, key);
                const row = ui("div", "native-member");
                const heading = ui("div", "native-member-heading");
                heading.append(ui("span", "", () => `${uiTextValue(fieldNames[key] ?? key)}${uiTextValue(member.required ? " *" : "")}`));
                row.append(heading);
                if (!present) {
                    heading.append(ui("span", "data-empty", uiMessage("queryValue.absent")), action(uiMessage("nativeEditor.addMember"), () => updateMember(key, emptyNativeValue(member.shape, schema)), "data-button compact"));
                }
                else {
                    if (!member.required)
                        heading.append(action(uiMessage("nativeEditor.removeMember"), () => updateMember(key, undefined), "data-button compact"));
                    if (member.nullable && present.kind !== "none")
                        heading.append(action(uiMessage("nativeEditor.setNone"), () => updateMember(key, { kind: "none" }), "data-button compact"));
                    row.append(valueEditor(member.shape, present, schema, next => { value = replaceNativeMember(value, key, next); changed(value); }, () => `${uiTextValue(label)} · ${uiTextValue(fieldNames[key] ?? key)}`, { ...identity, path: [...identity.path, { kind: "member", key }] }, depth + 1, references, binding, lifetime));
                }
                record.append(row);
                if (key === focusMember) focus = firstNativeEditControl(row) ?? heading.querySelector<HTMLButtonElement>("button:not(:disabled)");
            }
            if (value.kind === "record")
                for (const unknown of value.value.filter(item => !resolved.members[item.key])) {
                    const row = ui("div", "native-unknown");
                    row.append(ui("strong", "", displayMessage("nativeEditor.unboundReadOnly", { p0: uiDisplayParameter(unknown.key) })), ui("p", "", formatNativeValue(unknown.value)));
                    record.append(row);
                }
            focus?.focus();
        };
        render();
        return host;
    }
    if (resolved.kind === "list") {
        if (value.kind !== "array") {
            host.append(ui("p", "data-warning", uiMessage("nativeEditor.arrayRequired")));
            return host;
        }
        const items = ui("div", "native-list");
        host.append(items);
        type FocusTarget = { index: number; action: "up" | "down" | "remove" | "input" };
        const render = (focus?: FocusTarget): void => {
            items.replaceChildren();
            if (value.kind !== "array")
                return;
            if (!value.value.length)
                items.append(ui("span", "data-empty", uiMessage("nativeEditor.emptyArray")));
            const rows: { row: HTMLFieldSetElement; up: HTMLButtonElement; down: HTMLButtonElement; remove: HTMLButtonElement }[] = [];
            const move = (index: number, delta: -1 | 1, action: "up" | "down") => {
                if (!validBeforeNativeReshape(items)) return;
                retire();
                const target = index + delta;
                value = moveOrderedValue(value, index, target);
                changed(value);
                render({ index: target, action });
            };
            value.value.forEach((item, index) => {
                const row = ui("fieldset", "native-list-item");
                row.append(ui("legend", "", displayMessage("nativeEditor.itemLegend", { p0: index + 1 })));
                const controls = ui("div", "native-list-controls");
                const up = action(uiMessage("queryShortcut.moveUp"), () => move(index, -1, "up"), "data-button compact");
                up.disabled = index === 0;
                const down = action(uiMessage("nodeContents.moveDown"), () => move(index, 1, "down"), "data-button compact");
                down.disabled = value.kind !== "array" || index === value.value.length - 1;
                const remove = action(uiMessage("nativeEditor.removeMember"), () => {
                    if (value.kind !== "array" || !validBeforeNativeReshape(items))
                        return;
                    retire();
                    value = { kind: "array", value: value.value.filter((_, ordinal) => ordinal !== index) };
                    changed(value);
                    render({ index: Math.min(index, value.value.length - 1), action: "remove" });
                }, "data-button compact");
                remove.disabled = value.kind !== "array" || value.value.length <= resolved.min;
                controls.append(up, down, remove);
                row.append(controls, valueEditor(resolved.items, item, schema, next => {
                    if (value.kind !== "array")
                        return;
                    const nextItems = [...value.value];
                    nextItems[index] = next;
                    value = { kind: "array", value: nextItems };
                    changed(value);
                }, () => displayMessage("nativeEditor.itemLabel", { p0: uiDisplayParameter(uiTextValue(label)), p1: index + 1 }), { ...identity, path: [...identity.path, { kind: "index", index }] }, depth + 1, references, binding, lifetime));
                rows.push({ row, up, down, remove });
                items.append(row);
            });
            const add = action(uiMessage("nativeEditor.addItem"), () => {
                if (value.kind !== "array" || !validBeforeNativeReshape(items))
                    return;
                retire();
                value = { kind: "array", value: [...value.value, emptyNativeValue(resolved.items, schema)] };
                changed(value);
                render({ index: value.value.length - 1, action: "input" });
            });
            add.disabled = resolved.max != null && value.value.length >= resolved.max;
            items.append(add);
            if (!focus) return;
            const current = rows[focus.index];
            const control = firstNativeEditControl(current?.row);
            const preferred = focus.action === "input" ? control
                : current?.[focus.action];
            const inverse = focus.action === "up" ? current?.down : focus.action === "down" ? current?.up : undefined;
            [preferred, inverse, control, add, current?.remove].find(element => element && !element.matches(":disabled"))?.focus();
        };
        render();
        return host;
    }
    const scalar = resolved.kind === "scalar" ? resolved.semantic : "enum";
    if (scalar === "bool") {
        const input = ui("input");
        bindNativeControl(input, identity, "value:bool");
        input.type = "checkbox";
        input.checked = value.kind === "bool" && value.value;
        const control = labelFor(label, input);
        control.prepend(input);
        host.append(control);
        input.onchange = () => {
            if (input.isConnected === false)
                return;
            changed({ kind: "bool", value: input.checked });
        };
        return host;
    }
    if (resolved.kind === "enum" && !resolved.open) {
        const input = ui("select", "data-input");
        bindNativeControl(input, identity, "value:enum");
        resolved.values.forEach(optionValue => { const option = ui("option", "", "fieldId" in identity && identity.fieldId === "tasks/status" ? ({ open: uiMessage("queryEdit.openStatus"), done: uiMessage("queryEdit.doneStatus"), cancelled: uiMessage("nativeEditor.cancelledStatus") } as Record<string, UiText>)[optionValue] ?? optionValue : optionValue); option.value = optionValue; input.append(option); });
        if (value.kind === "text" && !resolved.values.includes(value.value)) {
            const originalText = value.value;
            const unknown = ui("option", "", displayMessage("nativeEditor.unregisteredEnumChoice", { p0: originalText }));
            unknown.value = value.value;
            input.append(unknown);
        }
        input.value = nativeInputValue(value);
        setUiAttr(input, "aria-label", label);
        host.append(input);
        input.onchange = () => {
            if (input.isConnected === false)
                return;
            changed({ kind: "text", value: input.value });
        };
        return host;
    }
    const input = scalar === "text" || scalar === "nonempty_text" ? ui("textarea", "data-input") : ui("input", "data-input");
    bindNativeControl(input, identity, `value:${scalar}`);
    if (input instanceof HTMLTextAreaElement)
        input.rows = 2;
    input.value = nativeInputValue(value);
    setUiAttr(input, "aria-label", label);
    if (input instanceof HTMLInputElement)
        input.type = "text";
    if (["int", "float", "decimal", "exact_decimal", "duration", "exact_seconds"].includes(scalar))
        input.setAttribute("inputmode", "decimal");
    if (binding) {
        const slot = JSON.stringify([binding.slot, `value:${scalar}`, identity.variants ?? []]);
        binding.session.bind(input, slot, identity.path);
        lifetime.add({ slot, path: identity.path });
    }
    setUiAttr(input, "placeholder", ({ date: "2026-10-13", time: "12:30:00", local_datetime: "2026-10-13T12:30:00", instant: "2026-10-13T12:30:00+08:00", node_ref: uiMessage("nativeEditor.nodeAddressPlaceholder"), phone: uiMessage("nativeEditor.phonePlaceholder"), exact_decimal: uiMessage("nativeEditor.exactDecimalPlaceholder") } as Record<string, UiText>)[scalar] ?? "");
    input.oninput = () => {
        if (input.isConnected === false)
            return;
        try {
            const raw = input instanceof HTMLTextAreaElement && value.kind === "text" ? textareaSourceDraft(value.value,input.value) : input.value;
            const next = scalarFromInput(resolved, schema, raw);
            value = next;
            setUiValidity(input, "");
            changed(next);
        }
        catch (error) {
            setUiValidity(input, error instanceof Error ? errorUiText(error) : String(error));
        }
    };
    if (scalar === "tag_ref" && references) {
        const pickerHost = ui("div", "data-tag-reference-picker");
        const renderPicker = () => {
            pickerHost.replaceChildren();
            if (references.tagTree) {
                const picker = tagPicker(references.tagTree, { label: () => displayMessage("nativeEditor.tagPickerLabel", { p0: uiDisplayParameter(uiTextValue(label)) }), value: input.value, changed: ref => {
                        if (!ref)
                            return;
                        input.value = ref;
                        input.dispatchEvent(new Event("input", { bubbles: true }));
                    } });
                for (const control of picker.querySelectorAll<HTMLElement>("input,select"))
                    bindNativeControl(control, identity, control.dataset.controlRole!);
                pickerHost.append(picker);
            }
            else
                pickerHost.append(ui("p", "data-help", uiMessage("nativeEditor.tagTreeUnavailable")));
        };
        refreshTagPickers.set(pickerHost, renderPicker);
        renderPicker();
        host.append(pickerHost);
    }
    if (scalar === "node_ref" && references) {
        const picker = ui("select", "data-input data-ref-picker");
        bindNativeControl(picker, identity, "node-selection");
        picker.dataset.refKind = scalar;
        nodePickerValues.set(picker, () => value.kind === "text" && value.value === input.value ? value.value : "");
        populateReferenceChoices(picker, references);
        input.addEventListener("input", () => syncReferenceChoice(picker, references));
        setUiAttr(picker, "aria-label", () => displayMessage("nativeEditor.nodePickerLabel", { p0: uiDisplayParameter(uiTextValue(label)) }));
        picker.onchange = () => {
            if (!picker.value || input.isConnected === false)
                return;
            input.value = picker.value;
            input.dispatchEvent(new Event("input", { bubbles: true }));
        };
        host.append(picker, ui("p", "data-help data-reference-status", referenceStatus(references)));
    }
    host.append(input);
    if (resolved.kind === "enum" && resolved.open) {
        // A native single-line input cannot select a blank option or preserve a line break.
        const choices = resolved.values.filter(choice => choice && !/[\r\n]/.test(choice));
        if (choices.length) {
            const list = ui("datalist");
            const id = `data-open-enum-${++nextInputId}`;
            list.setAttribute("id", id);
            for (const choice of choices) {
                const option = ui("option");
                option.value = choice;
                list.append(option);
            }
            input.setAttribute("list", id);
            host.append(list);
        }
    }
    if (["date", "time", "local_datetime", "instant"].includes(scalar))
        host.append(ui("p", "data-help", scalar === "instant" ? uiMessage("nativeEditor.instantHelp") : uiMessage("nativeEditor.civilTimeHelp")));
    return host;
}
export function nativeFormControls(wrapper: HTMLElement): [
    string,
    HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
][] {
    const seen = new Set<string>();
    return [...wrapper.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>("input, select, textarea")].map(control => {
        const key = nativeControlAddress(control).key;
        if (!key || seen.has(key))
            throw new Error("Native form control identity is missing or duplicated");
        seen.add(key);
        return [key, control];
    });
}
