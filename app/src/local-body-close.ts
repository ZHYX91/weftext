import { newUuid } from "./uuid";
import type { AuthoringAssetsAdapter } from "./authoring-assets-adapter";
import type { EmbeddedQueryController } from "./embedded-query";
import type { SourceEditor } from "./editor";
import type { CloseParticipant, CloseRequest, DocumentCloseInput, DocumentCloseProof, DocumentCloseReceipt } from "./native-host";
import type { DocumentSession } from "./session";
import type { OpenedDocument } from "./types";
import { message, UiError } from "./ui-locale";
import type { WritingController } from "./writing";

interface BodyDocument {
    session: Pick<DocumentSession, "baseId" | "source" | "serial" | "inputId" | "path" | "savePending" | "lastDraftSource" | "lastDraftSerial" | "acknowledgedInputRevision"> & {
        opened: Pick<OpenedDocument, "sessionId" | "workspaceId" | "nodeId">;
    };
    editor: Pick<SourceEditor, "source" | "generation" | "composing" | "freezeForClose" | "thawAfterClose">;
    writing: Pick<WritingController, "state" | "assertCloseReady" | "settleForSessionChange" | "freezeForClose" | "thawAfterClose">;
    queries: Pick<EmbeddedQueryController, "hasUnappliedAuthorInputs" | "freezeForClose" | "thawAfterClose">;
    authoringAssets: Pick<AuthoringAssetsAdapter, "assertCloseReady" | "freezeForClose" | "thawAfterClose">;
    lastSave?: unknown;
    renderTimer?: ReturnType<typeof setTimeout>;
    draftTimer?: ReturnType<typeof setTimeout>;
}

type Binding = { sessionId: string; generation: string };
type BodySnapshot<Document> = Binding & {
    doc: Document;
    baseId: string;
    editorBaseId: string;
    saveAttempt: unknown;
    source: string;
    serial: number;
    inputId: string;
    editorGeneration: number;
};
/** Prepares the active body writers. Other producers supply their own close evidence. */
export class LocalBodyClose<Document extends BodyDocument> implements CloseParticipant {
    private readonly owners = new WeakMap<Document, Binding>();
    private readonly frozenRenders = new Set<Document>();
    private prepared?: { request: string; snapshots: BodySnapshot<Document>[] };
    private bodyFrozen = false;

    constructor(private readonly host: {
        documents(): readonly Document[];
        persistDraft(doc: Document, baseId: string): Promise<void>;
        closeBaseId?(doc: Document): string | undefined;
        sourceDigest(source: string): Promise<string>;
        prepareDocumentClose(request: CloseRequest, input: DocumentCloseInput): Promise<DocumentCloseReceipt>;
        editorReadOnly(doc: Document): boolean;
        resumeRender(doc: Document): void;
    }) {}

    get frozen(): boolean { return this.bodyFrozen; }

    private closeBaseId(doc: Document): string | undefined {
        if (this.host.closeBaseId) return this.host.closeBaseId(doc);
        return doc.lastSave ? undefined : doc.session.baseId;
    }

    private snapshot(doc: Document, baseId: string): BodySnapshot<Document> {
        const sessionId = doc.session.opened.sessionId;
        let owner = this.owners.get(doc);
        if (!owner || owner.sessionId !== sessionId) {
            owner = { sessionId, generation: newUuid() };
            this.owners.set(doc, owner);
        }
        return {
            doc, ...owner, baseId, editorBaseId: doc.session.baseId, saveAttempt: doc.lastSave,
            source: doc.session.source, serial: doc.session.serial,
            inputId: doc.session.inputId, editorGeneration: doc.editor.generation,
        };
    }

    private current(snapshot: BodySnapshot<Document>): boolean {
        const { doc } = snapshot;
        return this.host.documents().includes(doc) && this.owners.get(doc)?.generation === snapshot.generation
            && doc.session.opened.sessionId === snapshot.sessionId && doc.session.baseId === snapshot.editorBaseId
            && doc.lastSave === snapshot.saveAttempt && this.closeBaseId(doc) === snapshot.baseId
            && doc.session.source === snapshot.source && doc.session.serial === snapshot.serial && doc.session.inputId === snapshot.inputId
            && doc.editor.generation === snapshot.editorGeneration && doc.editor.source === snapshot.source
            && !doc.session.savePending && !doc.editor.composing
            && !doc.writing.state.pending && !doc.writing.state.composing && !doc.writing.state.busy;
    }

    async prepare(request: CloseRequest): Promise<DocumentCloseProof[]> {
        this.prepared = undefined;
        if (this.frozen) throw new UiError(message("shell.closePreparationFrozen"));
        const owned = [...this.host.documents()], snapshots: BodySnapshot<Document>[] = [], proofs: DocumentCloseProof[] = [];
        for (const doc of owned) {
            // Settle existing literal input, then reject any input staged during the asynchronous checkpoint.
            doc.writing.assertCloseReady({ allowPendingLiteral: true });
            doc.authoringAssets.assertCloseReady();
            const baseId = this.closeBaseId(doc);
            const saveAttempt = doc.lastSave;
            if (doc.editor.composing || doc.session.savePending || baseId === undefined || doc.queries.hasUnappliedAuthorInputs)
                throw new UiError(message("shell.closeAuthorInputPending"));
            await doc.writing.settleForSessionChange();
            if (this.closeBaseId(doc) !== baseId || doc.lastSave !== saveAttempt) throw new UiError(message("shell.closeBasisChanged"));
            await this.host.persistDraft(doc, baseId);
            if (doc.lastSave !== saveAttempt) throw new UiError(message("shell.closeBasisChanged"));
            const snapshot = this.snapshot(doc, baseId);
            if (doc.session.lastDraftSource !== snapshot.source || doc.session.lastDraftSerial !== snapshot.serial || doc.session.acknowledgedInputRevision === null)
                throw new UiError(message("shell.closeNewInputAfterDraft"));
            const sourceDigest = await this.host.sourceDigest(snapshot.source);
            const result = await this.host.prepareDocumentClose(request, {
                sessionId: snapshot.sessionId, baseId: snapshot.baseId, sourceDigest, inputId: snapshot.inputId,
            });
            if (!this.current(snapshot) || !result || result.sessionId !== snapshot.sessionId || result.baseId !== snapshot.baseId
                || result.sourceDigest !== sourceDigest || !["authorDraft", "savedView"].includes(result.evidence)
                || typeof result.recordDigest !== "string" || !/^[a-f0-9]{64}$/.test(result.recordDigest))
                throw new UiError(message("shell.closeRecoveryUnconfirmed"));
            doc.writing.assertCloseReady();
            snapshots.push(snapshot);
            proofs.push({
                kind: "document", ownerId: JSON.stringify([doc.session.opened.workspaceId ?? "local", doc.session.opened.nodeId ?? doc.session.path]),
                ownerGeneration: snapshot.generation, sessionId: snapshot.sessionId, baseId: snapshot.baseId, sourceDigest,
                inputId: snapshot.inputId, evidence: result.evidence, recordDigest: result.recordDigest,
            });
        }
        const live = this.host.documents();
        if (live.length !== owned.length || owned.some((doc, at) => live[at] !== doc) || snapshots.some(snapshot => !this.current(snapshot)))
            throw new UiError(message("shell.closeBasisChanged"));
        this.prepared = { request: JSON.stringify(request), snapshots };
        return proofs;
    }

    freeze(request: CloseRequest): boolean {
        const live = this.host.documents(), prepared = this.prepared;
        if (!prepared || prepared.request !== JSON.stringify(request) || prepared.snapshots.length !== live.length
            || prepared.snapshots.some((snapshot, at) => live[at] !== snapshot.doc || !this.current(snapshot) || snapshot.doc.queries.hasUnappliedAuthorInputs))
            return false;
        try {
            for (const { doc } of prepared.snapshots) doc.writing.assertCloseReady();
        } catch {
            return false;
        }
        this.bodyFrozen = true;
        for (const { doc } of prepared.snapshots) {
            if (!doc.writing.freezeForClose() || !doc.queries.freezeForClose() || !doc.authoringAssets.freezeForClose() || !doc.editor.freezeForClose()) {
                this.thaw();
                return false;
            }
            if (doc.renderTimer !== undefined) this.frozenRenders.add(doc);
            clearTimeout(doc.renderTimer);
            clearTimeout(doc.draftTimer);
            doc.renderTimer = doc.draftTimer = undefined;
        }
        return true;
    }

    thaw(): void {
        this.bodyFrozen = false;
        this.prepared = undefined;
        const live = this.host.documents();
        for (const doc of live) {
            doc.writing.thawAfterClose();
            doc.queries.thawAfterClose();
            doc.authoringAssets.thawAfterClose();
            doc.editor.thawAfterClose(this.host.editorReadOnly(doc));
        }
        for (const doc of this.frozenRenders) if (live.includes(doc)) this.host.resumeRender(doc);
        this.frozenRenders.clear();
    }
}
