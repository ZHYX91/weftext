import type { SourceEditor } from "./editor";
import type { PersonalInputRecord } from "./personal-input-recovery";
import { personalInputId } from "./source-input-origin";
import { message, UiError } from "./ui-locale";

type Editor = Pick<SourceEditor, "personalInput" | "beginPersonalSave" | "settlePersonalSave">;
type InputRecord = Omit<PersonalInputRecord, "sequence" | "kind">;
type BodyOwner = { kind: "body"; resource: string; reference: string };
type SaveRoute = { operationId: string; resource: string };
type EditorIdentity = { resource: string; personalOwner: BodyOwner; saveRoute?: SaveRoute };
type LiteralInput = { recordId: string; inputId: string; resource: string; text: string; revision: number };
type ActiveEditor = { editor?: Editor; resource: string; sessionId: string; paused: boolean };

/** Keep local recovery ownership distinct from the route of a hosted operation. */
export class HostedEditorPersonalInput {
    private readonly references = new Map<string, string>();
    private readonly identities = new WeakMap<Editor, EditorIdentity>();
    private readonly literals = new Map<string, LiteralInput>();

    constructor(
        private readonly changed: () => void,
        private readonly error: (error: Error) => void,
    ) {}

    bindReference(resource: string, reference: string, beforeBind?: () => void): void {
        const prior = this.references.get(resource);
        if (!/^weftext-node:\/\//.test(reference) || prior && prior !== reference)
            throw new UiError(message("hostedDraftState.authorizedIdentityMismatch"));
        beforeBind?.();
        this.references.set(resource, reference);
    }

    reference(resource: string): string | undefined {
        return this.references.get(resource);
    }

    mount(editor: Editor, resource: string): Readonly<Pick<EditorIdentity, "resource">> {
        const reference = this.reference(resource);
        if (reference === undefined)
            throw new UiError(message("hostedShell.noteAuthorizedStableIdentityMissing"));
        const identity = {
            resource,
            personalOwner: Object.freeze({ kind: "body" as const, resource, reference }),
        };
        this.identities.set(editor, identity);
        return identity;
    }

    rebindAlias(editor: Editor, resource: string): void {
        const identity = this.identities.get(editor);
        if (!identity || this.reference(resource) !== identity.personalOwner.reference)
            throw new UiError(message("hostedDraftState.authorizedIdentityMismatch"));
        identity.resource = resource;
    }

    publishLiteral(resource: string, inputId: string, text: string, revision: number): void {
        const key = JSON.stringify([resource, inputId]);
        // New input follows the authorized alias, while earlier input keeps its owner.
        const recordId = this.literals.get(key)?.recordId ?? personalInputId();
        this.literals.set(key, { recordId, inputId, resource, text, revision });
        try {
            this.changed();
        } catch (error) {
            this.error(error instanceof Error ? error : new Error(String(error)));
        }
        if (!text)
            this.literals.delete(key);
    }

    records(editors: readonly Editor[]): InputRecord[] {
        const records: InputRecord[] = editors.map(editor => {
            const input = editor.personalInput(), identity = this.identities.get(editor);
            if (!identity)
                throw new UiError(message("hostedEditor.draftOrSessionChanged"));
            const record = { ...input, owner: identity.personalOwner };
            if (!input.candidate)
                return record;
            const route = identity.saveRoute;
            if (!route?.resource || route.operationId !== input.candidate.operationId)
                throw new UiError(message("hostedEditor.draftOrSessionChanged"));
            return { ...record, pending: { operationId: route.operationId, resource: route.resource, status: "unresolved" } };
        });
        for (const { recordId, inputId, resource, text, revision } of this.literals.values()) {
            records.push({
                id: recordId,
                owner: { kind: "body", resource, reference: this.reference(resource) },
                slot: "literal-pending",
                origin: { baseLength: 0, pieces: [], detached: text ? [{ id: inputId, revision, text }] : [], revision },
            });
        }
        return records;
    }

    async beginSave(current: () => ActiveEditor, composing: () => boolean, operationId: string, submitted: string): Promise<void> {
        const { editor, resource, sessionId, paused } = current();
        if (!editor || paused || composing())
            throw new UiError(message("hostedEditor.saveInputUnsettled"));
        const identity = this.identities.get(editor), prior = identity?.saveRoute;
        if (!identity || prior && (prior.operationId !== operationId || prior.resource !== resource))
            throw new UiError(message("hostedEditor.saveEditorChanged"));
        identity.saveRoute = { operationId, resource };
        try {
            await editor.beginPersonalSave(operationId, submitted);
        } catch (error) {
            if (editor.personalInput().candidate?.operationId !== operationId && identity.saveRoute?.operationId === operationId)
                identity.saveRoute = undefined;
            throw error;
        }
        const after = current();
        if (after.editor !== editor || after.resource !== resource || after.sessionId !== sessionId || after.paused) {
            editor.settlePersonalSave(operationId, false);
            if (identity.saveRoute?.operationId === operationId)
                identity.saveRoute = undefined;
            throw new UiError(message("hostedEditor.saveEditorChanged"));
        }
    }

    settleSave(editors: readonly Editor[], operationId: string, committed: boolean): void {
        for (const editor of editors) {
            editor.settlePersonalSave(operationId, committed);
            const identity = this.identities.get(editor);
            if (identity?.saveRoute?.operationId === operationId)
                identity.saveRoute = undefined;
        }
    }

    clear(): void {
        this.references.clear();
        this.literals.clear();
    }
}
