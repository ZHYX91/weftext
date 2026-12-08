import { action, decodeSourcePatch, emptyNativeValue, fieldNames, formatNativeValue, ui, valueEditor, type NativeValue, type PanelHost, type SchemaRead, type SourcePatch } from "./native-value-form";
import type { Cell } from "./data-projection";
import { readNoteProjection } from "./data-projection-read";
import { directQueryField, queryRowLifecycle, type QueryResult, type QueryRow } from "./query-panel";
import type { QueryPlan } from "./query-plan";
import { errorUiText, message, setUiText, UiError } from "./ui-locale";

const taskFields = ["tasks/status", "tasks/due"] as const;
export type ProjectTaskField = typeof taskFields[number];
export type RowFieldAction = { id: ProjectTaskField; column: string };

export function taskRowFields(plan: QueryPlan | null, row: QueryRow, result: QueryResult): RowFieldAction[] {
    if (!plan || row.readOnly || (!row.entityKey && !row.resource) || queryRowLifecycle(row, plan) !== "live"
        || result.superseded || result.externalPending || (result.freshness !== "current" && result.snapshotMode !== "admittedFrozen")
        || plan.group || plan.unnest || plan.advanced) return [];
    const fields: RowFieldAction[] = [];
    for (const column of plan.select) {
        const value = row.cells[column.name];
        if (!value || !["value", "absent", "null"].includes(value.state)) continue;
        for (const id of taskFields) {
            const key = id.slice("tasks/".length);
            if ((column.expr.trim() === key || column.expr.trim() === `field("${id}")`) && !fields.some(field => field.id === id))
                fields.push({ id, column: column.name });
        }
    }
    return fields;
}

export interface ProjectRowTarget {
    request: PanelHost["request"];
    basis(): {sessionId:string; source:string; serial:number; inputId:string; baseId:string};
    available(): boolean;
    writable(): boolean;
    apply(patch: SourcePatch): Promise<void>;
    save(): Promise<void>;
    open(): Promise<void>;
    dirty(): boolean;
}

export interface ProjectRowNavigation {
    previous?: () => void;
    next?: () => void;
    focus?: "previous" | "next";
}

export async function showProjectRow(row: QueryRow, plan: QueryPlan | null, result: QueryResult, schema: SchemaRead,
    target: ProjectRowTarget, current: () => boolean, focus?: RowFieldAction, navigation?: ProjectRowNavigation): Promise<boolean> {
    const original = target.basis();
    const available = () => {
        const live = target.basis();
        return target.available() && live.sessionId === original.sessionId && live.serial === original.serial
            && live.inputId === original.inputId && live.baseId === original.baseId && live.source === original.source;
    };
    const eligible = taskRowFields(plan, row, result);
    const projection = eligible.length && schema.revision === result.schemaRevision
        ? await readNoteProjection(target.request, original, schema) : null;
    if (!current() || !available()) throw new UiError(message("queryEdit.documentIdentityMismatch"));
    if (document.querySelector("dialog.project-query-peek[open]")) return false;
    const dialog = ui("dialog", "project-query-peek source-side-preview"), title = ui("h2"), error = ui("p", "data-warning");
    error.setAttribute("role", "status");
    const name = row.cells.title;
    setUiText(title, name?.state === "value" ? formatNativeValue(name.value) : row.path?.split(/[\\/]/).at(-1) ?? message("queryColumn.note"));
    const dismiss = action(message("common.close"), () => dialog.close());
    dialog.append(title, dismiss);
    let edited = false, saving = false, openFull = false, appliedInputId: string | null = null;
    let fieldInputChanged = false;
    const navigationButtons = new Map<"previous" | "next", HTMLButtonElement>();
    const stopNavigation = () => {
        fieldInputChanged = true;
        for (const button of navigationButtons.values()) button.disabled = true;
    };
    if (navigation) {
        const controls = ui("div", "project-query-navigation");
        for (const direction of ["previous", "next"] as const) {
            const step = navigation[direction];
            const button = action(message(direction === "previous" ? "projectRow.previousResult" : "projectRow.nextResult"), () => {
                if (!step || saving || fieldInputChanged || !dialog.open) return;
                if (!current() || !available()) {
                    setUiText(error, message("queryEdit.documentIdentityMismatch"));
                    return;
                }
                step();
                dialog.close();
            });
            button.disabled = !step;
            navigationButtons.set(direction, button);
            controls.append(button);
        }
        dialog.append(controls);
    }
    const close = new Promise<void>(resolve => dialog.addEventListener("close", () => { dialog.remove(); resolve(); }, { once: true }));
    const fields = ui("fieldset", "project-query-fields");
    if (target.writable() && projection && !projection.readOnly && projection.qualification === "qualified") {
        for (const entry of eligible) {
            const field = directQueryField(plan, schema.schema, entry.column);
            const actual = projection.fields.find(item => item.fieldId === entry.id);
            if (field?.id !== entry.id || !actual?.writable || !sameCell(actual.cell, row.cells[entry.column])) continue;
            const section = ui("section"), label = fieldNames[field.key] ?? field.key;
            let next: NativeValue | undefined;
            const initial = actual.cell.state === "value" ? actual.cell.value : emptyNativeValue(field.shape, schema.schema);
            const editor = valueEditor(field.shape, initial, schema.schema, value => { next = value; stopNavigation(); }, label, { fieldId: field.id, path: [] });
            const submit = async (value: NativeValue) => {
                if (saving || edited) return;
                stopNavigation();
                saving = true; fields.disabled = true; dismiss.disabled = true;
                try {
                    if (!current() || !available()) throw new UiError(message("queryEdit.documentIdentityMismatch"));
                    const edit = await target.request<Parameters<typeof decodeSourcePatch>[0]>("/api/data/edit", {
                        sessionId: original.sessionId, serial: original.serial, source: original.source, key: field.id, expectedSchemaRevision: schema.revision, path: [], value });
                    if (!current() || !available()) throw new UiError(message("queryEdit.documentIdentityMismatch"));
                    await target.apply(decodeSourcePatch(edit, original.source));
                    edited = true; appliedInputId = target.basis().inputId; setUiText(error, message("projectRow.draftApplied"));
                    save.hidden = false;
                } catch (failure) { setUiText(error, errorUiText(failure)); }
                finally { saving = false; dismiss.disabled = false; fields.disabled = edited; }
            };
            const apply = action(message("queryEdit.applyField"), async () => {
                const invalid = section.querySelector<HTMLInputElement>(":invalid");
                if (invalid) { invalid.reportValidity(); return; }
                if (next) await submit(next);
            });
            section.append(ui("strong", "", label), editor, apply);
            if (entry.id === "tasks/status" && actual.cell.state === "value" && actual.cell.value.kind === "text" && ["open", "done"].includes(actual.cell.value.value)) {
                const done = actual.cell.value.value === "done";
                section.append(action(done ? message("queryEdit.openStatus") : message("queryEdit.doneStatus"), () => submit({ kind: "text", value: done ? "open" : "done" })));
            }
            if (focus?.id === entry.id) section.dataset.fieldFocus = "";
            fields.append(section);
        }
    }
    if (focus && !fields.querySelector("[data-field-focus]")) throw new UiError(message("queryEdit.fieldIdentityChanged"));
    if (fields.childElementCount) dialog.append(fields);
    const source = ui("details"); source.append(ui("summary", "", message("projectRow.noteSource")), ui("pre", "", original.source));
    const save = action(message("projectRow.saveNote"), async () => {
        if (saving || !edited) return;
        saving = true; save.disabled = true; dismiss.disabled = true;
        try {
            if (!target.available() || !target.writable() || appliedInputId !== target.basis().inputId) throw new UiError(message("queryEdit.documentIdentityMismatch"));
            await target.save();
            if (!target.dirty()) dialog.close();
        } catch (failure) { setUiText(error, errorUiText(failure)); }
        finally { saving = false; save.disabled = false; dismiss.disabled = false; }
    });
    save.hidden = true;
    dialog.append(source, error, save, action(message("projectRow.openNote"), () => { if (!saving) { openFull = true; dialog.close(); } }));
    dialog.addEventListener("cancel", event => { if (saving) event.preventDefault(); });
    document.body.append(dialog); dialog.showModal();
    if (navigation?.focus) {
        const button = navigationButtons.get(navigation.focus);
        if (button && !button.disabled) button.focus({ preventScroll: true });
    }
    dialog.querySelector<HTMLElement>("[data-field-focus] input, [data-field-focus] select")?.focus({ preventScroll: true });
    await close;
    if (openFull) await target.open();
    return edited;
}

function sameCell(left: Cell, right: Cell): boolean {
    if (left.state !== right.state) return false;
    return left.state === "value" ? right.state === "value" && JSON.stringify(left.value) === JSON.stringify(right.value)
        : left.state === "absent" || left.state === "null";
}
