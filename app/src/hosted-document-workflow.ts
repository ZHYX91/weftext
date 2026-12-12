import { consumedMoveInput, type HostedDraftCache } from "./hosted-draft-cache";
import type { HostedEditor } from "./hosted-editor";
import { sameHostedNodeAudience, type HostedNodeAudience } from "./hosted-navigation-state";
import { HostedError, type HostedIdentity, type HostedJsonRequest } from "./hosted-request-lifecycle";
import { checkedSaveStatus, type createHostedSaveRecovery, type HostedStableReference, type SaveStatus } from "./hosted-save-recovery";
import type { createHostedSessionLifecycle } from "./hosted-session-lifecycle";
import { applySaveResult, bindHostedDraftReference, draftDisposition, freezeHostedSave, hostedAliasDraft, hostedDocumentDraft, hostedOpenedDraft, qualifyHostedDraft,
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
    editor(): Pick<HostedEditor, "value" | "viewMode" | "pausedSession" | "authorInputId" | "disabled" | "checkNavigationCapacity" | "flush" |
        "personalInputReference" | "pausedAlias" | "rebindResourceAlias" | "open" | "historyBasis" | "beginPersonalSave" | "settlePersonalSave" | "refreshQueries">;
    session: Pick<ReturnType<typeof createHostedSessionLifecycle>, "sessionAudienceCurrent" | "closeOwnedSession" | "persistHostedDraft" | "acknowledgedHostedInput">;
    recovery: Pick<ReturnType<typeof createHostedSaveRecovery>, "persistPersonalInputs" | "unresolvedPersonalSave" |
        "lookupOriginalSave" | "finishPersonalOperation">;
    requestJson: HostedJsonRequest;
    draftCache: Pick<HostedDraftCache, "read" | "write" | "moveTo">;
    readDocumentReference(selected: HostedDocument): Promise<string>;
    nodeAudience(): HostedNodeAudience;
    ensureMove(resource: string, reference: string): void;
    captureVisualSwitch(): () => boolean;
    authorizationsChanged(reason: UiText, identity: HostedIdentity): void;
    list(): Promise<void>;
    clearNodeNavigation(): void;
    scheduleCurrentDraft(): void;
    historyPending(resource: string): boolean;
    status(text: UiText): void;
    controls(): void;
    showStableReference(reference: string): void;
    showTitle(title: string): void;
    showComparison(required: boolean, current: string, alternatives: readonly string[]): void;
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
    const { persistPersonalInputs, unresolvedPersonalSave, lookupOriginalSave, finishPersonalOperation } = host.recovery;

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
    function aliasForOpen(resource: string, reference: string, local?: HostedDraft) {
        const source = host.editor(), prior = state.doc;
        const saved = source.pausedAlias(resource, reference, local);
        if (prior && prior.resource !== resource && source.pausedSession && state.draft?.reference === reference) {
            if (saved) throw new UiError(uiMessage("hostedShell.bothDraftsRetainedCompareMerge"));
            return { resource: prior.resource, draft: hostedAliasDraft({ ...state.draft, source: source.value }, local) };
        }
        if (!saved) return;
        // A retained editor is never reconstructed from a similarly named
        // tab. Its exact input and the actor-scoped cache must still agree.
        const original = draftCache.read(saved.resource);
        if (original?.reference !== reference || original.inputId !== saved.inputId || original.source !== saved.source)
            throw new UiError(uiMessage("hostedEditor.draftOrSessionChanged"));
        return { resource: saved.resource, draft: hostedAliasDraft(original, local) };
    }
    function draftForOpen(opened: HostedDocument, reference: string, local?: HostedDraft, receiptSource?: string): {
        draft?: HostedDraft; alias?: string; moved?: boolean; alternative?: string;
    } {
        const resource = opened.resource;
        if (local) bindHostedDraftReference(local, reference);
        // The receipt can be durable even if writing its move failed.
        // Retry before any list, receipt or fragment can adopt this target.
        host.ensureMove(resource, reference);
        const move = draftCache.moveTo(reference, resource);
        const adopted = move && local?.adoptedMove?.operationId === move.operationId;
        const previous = move && !adopted ? draftCache.read(move.from) : undefined;
        // On a return to an earlier name, only the exact input already
        // carried forward may yield to its successor. Never infer this
        // from matching text, which can also be a separate author's edit.
        if (move && local?.reference === reference && previous?.reference === reference
            && consumedMoveInput(move, resource, local)) local = undefined;
        const adopt = (draft: HostedDraft) => move ? {
            ...draft, adoptedMove: { operationId: move.operationId, from: move.from, inputId: draft.inputId },
        } : draft;
        const alias = aliasForOpen(resource, reference, local);
        if (alias) return {
            alias: alias.resource,
            draft: adopt(alias.draft),
            alternative: opened.recoveredDraft,
        };
        host.editor().checkNavigationCapacity(resource);
        const from = move?.from ?? receiptSource;
        if (!from || from === resource || adopted)
            return { draft: local, alternative: adopted ? opened.recoveredDraft : undefined };
        const projection = !local || local.reference === reference && draftDisposition(opened.source, local) === "current" && !local.definitionReservations?.length;
        if (!projection && !move) return { draft: local };
        const original = move ? previous : draftCache.read(from);
        if (original?.reference !== reference) return { draft: local };
        // With no live editor, never infer the order of two authors from a
        // resource name. Offer the other version without changing either.
        if (!projection) return { draft: local, alternative: original.source };
        return {
            draft: adopt(original),
            moved: true,
            alternative: opened.recoveredDraft,
        };
    }
    async function open(resource: string, navigation?: { current(): boolean; opened?(): void; expectedReference?: string; relocatedFrom?: string }) {
        const source = host.editor();
        if (!navigation) clearNodeNavigation();
        const prior = state.doc, before = nodeAudience(), inputId = source.authorInputId;
        const directVisualSwitch = !navigation && prior && source.viewMode === "write" && !source.pausedSession
            ? host.captureVisualSwitch() : undefined;
        await source.flush();
        const captured = nodeAudience();
        // Recovery encodes one diff. Separate native edits may preserve raw
        // spaces between them. Only the same writer and input revision may
        // advance to that settled source; later checks use its exact bytes.
        if (directVisualSwitch && !directVisualSwitch()) return;
        const settled = directVisualSwitch && source.viewMode === "write"
            && !source.pausedSession && source.authorInputId !== inputId
            && captured.serial > before.serial;
        const expected = settled ? { ...before, source: captured.source, serial: captured.serial, navigation: captured.navigation } : before;
        if (!sameHostedNodeAudience(expected, captured)) return;
        const current = () => state.doc === prior && sameHostedNodeAudience(captured, nodeAudience())
            && (!directVisualSwitch || directVisualSwitch()) && (!navigation || navigation.current());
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
        if (!current())
            return;
        retain();
        if (!navigation) status(uiMessage("hostedShell.verifyingTargetKeepDraftUndo"));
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
            if (!current() || !await authority() || !current())
                return;
            if (opened.resource !== resource)
                throw new UiError(uiMessage("hostedShell.openReceiptTargetMismatch"));
            const reference = await readDocumentReference(opened);
            if (!current() || !await authority() || !current())
                return;
            const from = navigation?.relocatedFrom;
            if (navigation?.expectedReference !== undefined && reference !== navigation.expectedReference)
                throw new UiError(uiMessage(from ? "hostedShell.structureNewLocationEligibilityChanged" : "hostedShell.stagedTargetAuthorizedMismatch"));
            const choice = draftForOpen(opened, reference, draftCache.read(resource), from);
            const { alias, alternative } = choice;
            let targetDraft = choice.draft ?? hostedDocumentDraft(opened), recoveredSave = false;
            const transferred = alias ? !!from || alias !== prior?.resource : choice.moved;
            if (targetDraft.pending) {
                const originalResource = targetDraft.pending.resource;
                if (targetDraft.pending.request && targetDraft.pending.request.operationId !== targetDraft.pending.operationId)
                    throw new UiError(uiMessage("hostedShell.saveReceiptBasisMismatch"));
                const outcome = await lookupOriginalSave(targetDraft.pending.operationId, originalResource, current);
                if (!outcome || !current()) return;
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
            if ((alias || transferred) && targetDraft.pending)
                throw new Error("原别名保存尚未终结；原编号、resource、输入和 Undo 保留，没有将待核对提案重绑到新别名。");
            if (!await authority() || !current())
                return;
            await retain();
            if (!current())
                return;
            // Install only after every target qualification/recovery succeeds. Closing
            // the former session uses its captured actor and cannot clear the new view.
            installDocument(opened, targetDraft, reference, recoveredSave, alias, alternative);
            adopted = true;
            navigation?.opened?.();
            try {
                // Qualification may replace an unedited projection with the
                // newer saved source. Only the installed draft can be sent.
                const installed = state.doc === opened ? state.draft : undefined;
                if (transferred && alternative == null && installed && opened.rights.write && installed.source !== opened.source) {
                    await persistHostedDraft(opened, installed.source);
                    if (state.doc === opened) scheduleCurrentDraft();
                } else if (alias) scheduleCurrentDraft();
            } finally {
                if (prior)
                    await closeOwnedSession(prior.sessionId, captured);
            }
        }
        finally {
            if (opened && !adopted)
                await closeOwnedSession(opened.sessionId, captured);
        }
    }
    function installDocument(opened: HostedDocument, retainedDraft: HostedDraft, reference: string, recoveredSave = false, rebindAlias?: string, alternative?: string) {
        const source = host.editor();
        if (!rebindAlias)
            source.checkNavigationCapacity(opened.resource);
        const qualified = bindHostedDraftReference(hostedOpenedDraft(opened.source, qualifyHostedDraft(opened, retainedDraft)), reference);
        // A composition may have started during the last await without
        // changing any bytes. Never mark a move adopted until both the
        // writer and its identity have passed their synchronous checks.
        source.personalInputReference(opened.resource, reference, () => {
            try {
                draftCache.write(opened.resource, qualified);
            }
            catch {
                throw new UiError(uiMessage("hostedShell.targetRecoveryNotDurableNoSwitch"));
            }
        });
        if (rebindAlias)
            source.rebindResourceAlias(opened.resource, rebindAlias);
        clearNodeNavigation();
        state.requestEpoch++;
        state.doc = opened;
        state.draft = qualified;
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
        // A target, a conflicting alias and a separate recovered server
        // proposal can all differ. None is a substitute for the others.
        const alternatives = alternative == null ? [] : [...new Set([alternative, opened.recoveredDraft])]
            .filter((text): text is string => text != null && text !== qualified.source);
        state.compareRequired = opened.recoveredDraftConflict || draftDisposition(opened.source, state.draft) === "compare"
            || alternatives.length > 0 && !qualified.pending;
        host.showComparison(state.compareRequired, opened.source, alternatives);
        host.documentChanged();
        host.hidePreview();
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
                const current = () => epoch === state.requestEpoch && state.doc === selected && !!state.draft;
                const result = await lookupOriginalSave(op, selected.resource, current);
                if (!result || !current()) throw error;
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

    return { open, draftForOpen, installDocument, retain, save, hostedHistoryBasis, publishDocumentReference };
}
