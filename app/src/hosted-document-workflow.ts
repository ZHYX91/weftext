import type { HostedDraftCache } from "./hosted-draft-cache";
import type { HostedEditor } from "./hosted-editor";
import { sameHostedNodeAudience, type HostedNodeAudience } from "./hosted-navigation-state";
import { HostedError, type HostedIdentity, type HostedJsonRequest } from "./hosted-request-lifecycle";
import { checkedSaveStatus, type createHostedSaveRecovery, type HostedStableReference, type SaveStatus } from "./hosted-save-recovery";
import type { createHostedSessionLifecycle } from "./hosted-session-lifecycle";
import { applySaveResult, bindHostedDraftReference, draftDisposition, freezeHostedSave, hostedDocumentDraft, hostedOpenedDraft, qualifyHostedDraft,
    type HostedDocument, type HostedDraft, type HostedSaveRequest } from "./hosted-state";
import { freezeOriginalAttempt } from "./original-operation";
import type { BrowserProposalAck } from "./personal-input-recovery";
import { UiError, message as uiMessage, uiTextValue, type UiText } from "./ui-locale";

interface HostedDocumentWorkflowHost {
    state: {
        doc: HostedDocument | undefined;
        draft: HostedDraft | undefined;
        readonly identity: HostedIdentity | undefined;
        stableReference: HostedStableReference | undefined;
        requestEpoch: number;
        compareRequired: boolean;
        readonly comparisonRereadRequired: WeakSet<HostedDocument>;
        installingDocument: boolean;
        readonly recoveryContinuations: WeakMap<HostedDocument, Promise<void> | null>;
    };
    editor(): Pick<HostedEditor, "value" | "pausedSession" | "authorInputId" | "disabled" | "checkNavigationCapacity" | "flush" |
        "personalInputReference" | "rebindResourceAlias" | "open" | "historyBasis" | "beginPersonalSave" | "settlePersonalSave" | "refreshQueries">;
    session: Pick<ReturnType<typeof createHostedSessionLifecycle>, "sessionAudienceCurrent" | "closeOwnedSession" | "persistHostedDraft" | "acknowledgedHostedInput">;
    recovery: Pick<ReturnType<typeof createHostedSaveRecovery>, "personalAudience" | "persistPersonalInputs" | "unresolvedPersonalSave" |
        "qualifyPersonalOriginalRoute" | "finishPersonalOperation">;
    requestJson: HostedJsonRequest;
    draftCache: Pick<HostedDraftCache, "read" | "write">;
    readDocumentReference(selected: HostedDocument): Promise<string>;
    nodeAudience(): HostedNodeAudience;
    authorizationsChanged(reason: UiText, identity: HostedIdentity): void;
    list(): Promise<void>;
    clearNodeNavigation(): void;
    scheduleCurrentDraft(): void;
    historyPending(resource: string): boolean;
    status(text: UiText): void;
    controls(): void;
    showStableReference(reference: string): void;
    showTitle(title: string): void;
    showComparison(required: boolean, current: string): void;
    documentChanged(): void;
    hidePreview(): void;
    authorChanged(settled?: boolean): void;
    refreshCatalog(): void;
}

/** Adopt an authorized document or commit its exact editor input through the current owner. */
export function createHostedDocumentWorkflow(host: HostedDocumentWorkflowHost) {
    const { state, requestJson, draftCache, nodeAudience, clearNodeNavigation, authorizationsChanged, list, readDocumentReference,
        scheduleCurrentDraft, status, controls } = host;
    const { sessionAudienceCurrent, closeOwnedSession, persistHostedDraft, acknowledgedHostedInput } = host.session;
    const { personalAudience, persistPersonalInputs, unresolvedPersonalSave, qualifyPersonalOriginalRoute, finishPersonalOperation } = host.recovery;

    function retain(): Promise<BrowserProposalAck | undefined> {
        const source = host.editor();
        if (!state.doc || !state.draft)
            return Promise.resolve(undefined);
        state.draft.source = source.value;
        state.draft.inputId = source.authorInputId;
        // Storage failure is visible and prevents a save request that could lose an
        // unknown operation receipt on reload.
        const write = persistPersonalInputs();
        draftCache.write(state.doc.resource, state.draft);
        return write;
    }
    function publishDocumentReference(selected: HostedDocument, reference: string): void {
        state.stableReference = { resource: selected.resource, sessionId: selected.sessionId, reference };
        host.showStableReference(reference);
        controls();
    }
    async function open(resource: string) {
        const source = host.editor();
        source.checkNavigationCapacity(resource);
        clearNodeNavigation();
        const prior = state.doc, captured = nodeAudience();
        const current = () => state.doc === prior && sameHostedNodeAudience(captured, nodeAudience());
        const sameIdentity = () => sessionAudienceCurrent(captured);
        const authority = async () => {
            if (!sameIdentity())
                return false;
            const next = await requestJson<HostedIdentity>("me", undefined, { policy: "identity" });
            if (!sameIdentity())
                return false;
            if (next.actor !== captured.actor || next.deployment !== captured.deployment || next.generation !== captured.generation) {
                authorizationsChanged(uiMessage("hostedShell.authorizationUpdatedReselectDocument"), next);
                return false;
            }
            return true;
        };
        await source.flush();
        if (!current())
            return;
        retain();
        status(uiMessage("hostedShell.verifyingTargetKeepDraftUndo"));
        const currentIdentity = await requestJson<HostedIdentity>("me", undefined, { policy: "identity" });
        if (!sameIdentity())
            return;
        if (state.identity && (currentIdentity.generation !== state.identity.generation || currentIdentity.actor !== state.identity.actor || currentIdentity.deployment !== state.identity.deployment)) {
            authorizationsChanged(uiMessage("hostedShell.authorizationUpdatedReselectDocument"), currentIdentity);
            await list();
            return;
        }
        if (!current())
            return;
        let opened: HostedDocument | undefined, adopted = false;
        try {
            opened = await requestJson<HostedDocument>("open", { resource }, { policy: "scoped" });
            if (!await authority() || !current())
                return;
            if (opened.resource !== resource)
                throw new UiError(uiMessage("hostedShell.openReceiptTargetMismatch"));
            const reference = await readDocumentReference(opened);
            if (!await authority() || !current())
                return;
            let targetDraft = draftCache.read(resource) ?? hostedDocumentDraft(opened);
            let alias = false, recoveredSave = false;
            if (prior && state.draft?.reference && source.pausedSession && prior.resource !== resource) {
                if (reference === state.draft.reference) {
                    targetDraft = { ...state.draft, source: source.value };
                    alias = true;
                }
            }
            if (targetDraft.pending) {
                const originalResource = targetDraft.pending.resource;
                const audience = personalAudience();
                if (targetDraft.pending.request && audience) {
                    await qualifyPersonalOriginalRoute({ kind: "hostedDraft", audience, pending: { operationId: targetDraft.pending.operationId, resource: originalResource, request: targetDraft.pending.request } });
                    if (!current())
                        return;
                }
                let outcome = await requestJson<SaveStatus>("operation", { resource: originalResource, operationId: targetDraft.pending.operationId }, { policy: "scoped" });
                if (!current())
                    return;
                checkedSaveStatus(outcome, targetDraft.pending.operationId, originalResource);
                if (["notRegistered", "notCommitted"].includes(outcome.status))
                    outcome = await requestJson<SaveStatus>("operation/settle", { resource: originalResource, operationId: targetDraft.pending.operationId }, { policy: "scoped" });
                if (!current())
                    return;
                checkedSaveStatus(outcome, targetDraft.pending.operationId, originalResource);
                if (outcome.status === "committed") {
                    await finishPersonalOperation(targetDraft.pending.operationId, "committed", outcome);
                    targetDraft = applySaveResult(targetDraft, targetDraft.pending.source, null);
                    recoveredSave = true;
                }
                else if (["cancelled", "resolved"].includes(outcome.status)) {
                    await finishPersonalOperation(targetDraft.pending.operationId, outcome.status as "cancelled" | "resolved", outcome);
                    delete targetDraft.pending;
                }
            }
            if (alias && targetDraft.pending)
                throw new Error("原别名保存尚未终结；原编号、resource、输入和 Undo 保留，没有将待核对提案重绑到新别名。");
            if (!await authority() || !current())
                return;
            await retain();
            if (!current())
                return;
            targetDraft = bindHostedDraftReference(hostedOpenedDraft(opened.source, qualifyHostedDraft(opened, targetDraft)), reference);
            // A quota failure must happen while the original editor and session still
            // exist. This exact prepared cache is not written again during install.
            try {
                draftCache.write(opened.resource, targetDraft);
            }
            catch {
                throw new UiError(uiMessage("hostedShell.targetRecoveryNotDurableNoSwitch"));
            }
            // Install only after every target qualification/recovery succeeds. Closing
            // the former session uses its captured actor and cannot clear the new view.
            installDocument(opened, targetDraft, reference, recoveredSave, true, alias);
            adopted = true;
            if (alias)
                scheduleCurrentDraft();
            if (prior)
                await closeOwnedSession(prior.sessionId, captured);
        }
        finally {
            if (opened && !adopted)
                await closeOwnedSession(opened.sessionId, captured);
        }
    }
    function installDocument(opened: HostedDocument, retainedDraft: HostedDraft, reference: string, recoveredSave = false, stagedCache = false, rebindAlias = false) {
        const source = host.editor();
        if (!rebindAlias)
            source.checkNavigationCapacity(opened.resource);
        const qualified = bindHostedDraftReference(qualifyHostedDraft(opened, retainedDraft), reference);
        source.personalInputReference(opened.resource, reference);
        if (rebindAlias)
            source.rebindResourceAlias(opened.resource);
        clearNodeNavigation();
        state.requestEpoch++;
        state.doc = opened;
        state.draft = stagedCache ? qualified : hostedOpenedDraft(opened.source, qualified);
        state.installingDocument = true;
        if (opened.recoveredDraft != null && opened.recoveredDraftWitness && state.draft.source === opened.recoveredDraft)
            state.recoveryContinuations.set(opened, null);
        try {
            source.open(opened.sessionId, opened.resource, state.draft.source, state.draft.inputId);
            source.disabled = !opened.rights.write;
        }
        finally {
            state.installingDocument = false;
        }
        host.showTitle(opened.title);
        state.comparisonRereadRequired.delete(opened);
        state.compareRequired = opened.recoveredDraftConflict || draftDisposition(opened.source, state.draft) === "compare";
        host.showComparison(state.compareRequired, opened.source);
        host.documentChanged();
        host.hidePreview();
        if (!stagedCache)
            retain();
        controls();
        host.authorChanged(true);
        publishDocumentReference(opened, reference);
        if (recoveredSave)
            host.refreshCatalog();
        status(state.draft.pending ? uiMessage("hostedShell.originalSaveUnknownCannotSaveAgain") : state.compareRequired ? uiMessage("hostedShell.bothDraftsRetainedCompareMerge") : state.draft.source !== opened.source ? uiMessage("hostedShell.personalDraftRecoveredBodyUnsaved") : uiMessage("hostedShell.currentDraftRead"));
    }
    async function hostedHistoryBasis(settle: boolean) {
        const source = host.editor();
        const selected = state.doc, epoch = state.requestEpoch;
        const basis = await source.historyBasis(settle);
        if (!selected || selected !== state.doc || epoch !== state.requestEpoch) throw new UiError(uiMessage("hostedEditor.draftOrSessionChanged"));
        await persistHostedDraft(selected, basis.source);
        if (selected !== state.doc || epoch !== state.requestEpoch || acknowledgedHostedInput(selected) === undefined) throw new UiError(uiMessage("hostedEditor.draftOrSessionChanged"));
        return basis;
    }
    async function save() {
        const source = host.editor();
        if (!state.doc || !state.draft || state.draft.pending || state.compareRequired || host.historyPending(state.doc.resource))
            return;
        if (unresolvedPersonalSave(state.doc)) {
            status(uiMessage("hostedShell.originalSaveUnknownCannotSaveAgain"));
            return;
        }
        await source.flush();
        if (!state.doc || !state.draft || state.draft.pending || state.compareRequired || host.historyPending(state.doc.resource))
            return;
        if (unresolvedPersonalSave(state.doc)) {
            status(uiMessage("hostedShell.originalSaveUnknownCannotSaveAgain"));
            return;
        }
        state.draft.source = source.value;
        const epoch = state.requestEpoch;
        const selected = state.doc;
        const sent = source.value;
        const inputRevision = await persistHostedDraft(selected, sent);
        if (epoch !== state.requestEpoch || state.doc !== selected || acknowledgedHostedInput(selected) !== inputRevision) throw new UiError(uiMessage("hostedEditor.draftOrSessionChanged"));
        const op = crypto.randomUUID();
        // Freeze the exact wire independently of the mutable editor before hashing.
        const frozen = freezeOriginalAttempt(freezeHostedSave({ ...state.draft, source: sent }, selected.sessionId, selected.baseId, op, inputRevision), "save");
        const exactRequest: HostedSaveRequest = JSON.parse(frozen.wire);
        await source.beginPersonalSave(op, sent);
        if (epoch !== state.requestEpoch || state.doc !== selected || !state.draft) {
            source.settlePersonalSave(op, false);
            return;
        }
        state.draft.source = source.value;
        state.draft.pending = { resource: selected.resource, operationId: op, source: sent, request: exactRequest };
        await retain();
        if (epoch !== state.requestEpoch || state.doc !== selected || !state.draft)
            return;
        if (unresolvedPersonalSave(selected, op)) {
            controls();
            status(uiMessage("hostedShell.originalSaveUnknownCannotSaveAgain"));
            return;
        }
        controls();
        host.authorChanged();
        try {
            const result = await requestJson<SaveStatus>("save", exactRequest, { policy: "currentDocument" });
            if (epoch !== state.requestEpoch || state.doc !== selected || !state.draft)
                return;
            checkedSaveStatus(result, op, selected.resource);
            if (result.status !== "committed") {
                status(uiMessage("hostedShell.saveUnconfirmedCheckOriginal"));
                return;
            }
            state.doc.baseId = result.baseId!;
            state.doc.source = sent;
            await finishPersonalOperation(op, "committed", result);
            if (epoch !== state.requestEpoch || state.doc !== selected || !state.draft)
                return;
            state.draft = applySaveResult(state.draft, sent, {sessionId:selected.sessionId,baseId:result.baseId!});
            retain();
            source.refreshQueries();
            host.authorChanged(true);
            host.refreshCatalog();
            const laterInputRetained = state.draft.source !== sent;
            status(() => uiTextValue(uiMessage("shell.savedSentence")) + uiTextValue(laterInputRetained ? uiMessage("hostedShell.newInputStillInDraft") : ""));
        }
        catch (error) {
            if (epoch !== state.requestEpoch || !state.draft)
                throw error;
            // Network/unknown failure keeps the exact original ID until status lookup.
            if (error instanceof HostedError && error.http === 409) {
                let result = await requestJson<SaveStatus>("operation", { resource: selected.resource, operationId: op }, { policy: "scoped" });
                if (epoch !== state.requestEpoch || state.doc !== selected || !state.draft)
                    throw error;
                checkedSaveStatus(result, op, selected.resource);
                if (["notRegistered", "notCommitted"].includes(result.status))
                    result = await requestJson<SaveStatus>("operation/settle", { resource: selected.resource, operationId: op }, { policy: "scoped" });
                if (epoch !== state.requestEpoch || state.doc !== selected || !state.draft)
                    throw error;
                checkedSaveStatus(result, op, selected.resource);
                if (result.status === "cancelled") {
                    await finishPersonalOperation(op, "cancelled", result);
                    if (epoch !== state.requestEpoch || state.doc !== selected || !state.draft)
                        return;
                    delete state.draft.pending;
                    state.compareRequired = true;
                }
            }
            retain();
            throw error;
        }
    }

    return { open, installDocument, retain, save, hostedHistoryBasis, publishDocumentReference };
}
