import { consumedMoveInput, type HostedDraftCache } from "./hosted-draft-cache";
import type { HostedEditor } from "./hosted-editor";
import { sameHostedNodeAudience, type HostedNodeAudience } from "./hosted-navigation-state";
import { HostedError, type HostedIdentity, type HostedJsonRequest } from "./hosted-request-lifecycle";
import { checkedSaveStatus, type createHostedSaveRecovery, type HostedStableReference, type SaveStatus } from "./hosted-save-recovery";
import type { createHostedSessionLifecycle } from "./hosted-session-lifecycle";
import type { StructureRequest } from "./hosted-structure-state";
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
        readonly structureRecovery: { definitions: boolean; restores: boolean };
        stableReference: HostedStableReference | undefined;
        requestEpoch: number;
        compareRequired: boolean;
        readonly comparisonRereadRequired: WeakSet<HostedDocument>;
        installingDocument: boolean;
        readonly recoveryContinuations: WeakMap<HostedDocument, Promise<void> | null>;
    };
    editor(): Pick<HostedEditor, "value" | "viewMode" | "pausedSession" | "authorInputId" | "disabled" | "checkNavigationCapacity" | "flush" |
        "personalInputReference" | "pausedAlias" | "pauseSession" | "rebindResourceAlias" | "open" | "historyBasis" | "beginPersonalSave" | "settlePersonalSave" | "refreshQueries">;
    session: Pick<ReturnType<typeof createHostedSessionLifecycle>, "sessionAudienceCurrent" | "closeOwnedSession" | "persistHostedDraft" | "acknowledgedHostedInput">;
    recovery: Pick<ReturnType<typeof createHostedSaveRecovery>, "persistPersonalInputs" | "unresolvedPersonalSave" | "unresolvedSaveAt" |
        "lookupOriginalSave" | "finishPersonalOperation" | "storedSaveMayTarget">;
    requestJson: HostedJsonRequest;
    draftCache: Pick<HostedDraftCache, "read" | "write" | "moveTo">;
    readDocumentReference(selected: HostedDocument): Promise<string>;
    nodeAudience(): HostedNodeAudience;
    ensureMove(resource: string, reference: string): void;
    captureDirectSwitch(): () => boolean;
    authorizationsChanged(reason: UiText, identity: HostedIdentity): void;
    list(): Promise<void>;
    clearNodeNavigation(): void;
    scheduleCurrentDraft(): void;
    historyPending(resource: string): boolean;
    definitionPending(resource: string, ids: readonly string[]): boolean;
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
    function checkStructureSource(intent: Pick<StructureRequest, "kind" | "source">) {
        const resource = intent.source;
        // Removing a source can make status lookup on that exact slot
        // unavailable. Restoring it may be needed to regain access.
        if (!resource || !["rename", "move", "trash"].includes(intent.kind)) return;
        if (!state.structureRecovery.definitions)
            throw new UiError(uiMessage("definitionProposal.cacheUnavailable"));
        if (!state.structureRecovery.restores)
            throw new UiError(uiMessage("hostedHistory.cacheUnavailable"));
        const active = state.doc?.resource === resource ? state.doc : undefined;
        const original = active ? state.draft : draftCache.read(resource);
        const stable = state.stableReference;
        const bound = stable?.resource === resource && stable.sessionId === active?.sessionId;
        const reference = active ? (bound ? stable.reference : undefined) : original?.reference;
        if (original?.pending || host.historyPending(resource) || host.recovery.unresolvedSaveAt(resource, reference))
            throw new UiError(uiMessage("hostedShell.originalSaveRestoreUnverified"));
        if (host.definitionPending(resource, original?.definitionReservations ?? []))
            throw new UiError(uiMessage("definitionProposal.originalCheckRequired"));
        return { resource, reference };
    }
    async function verifyStructureSource(intent: Pick<StructureRequest, "kind" | "source">) {
        const target = checkStructureSource(intent);
        if (!target) return;
        // A different tab may have recorded a save after this one connected.
        // Inspect its durable evidence without replacing the live editor or
        // its local recovery revision, then verify the same source again.
        const before = nodeAudience(), owner = state.structureRecovery, selected = state.doc, input = host.editor().authorInputId;
        const blocked = await host.recovery.storedSaveMayTarget(target.resource, target.reference);
        if (owner !== state.structureRecovery || state.doc !== selected || input !== host.editor().authorInputId ||
            !sameHostedNodeAudience(before, nodeAudience()))
            throw new UiError(uiMessage("hostedShell.structureProtectionBodyOrUserChanged"));
        if (blocked || checkStructureSource(intent)?.reference !== target.reference)
            throw new UiError(uiMessage("hostedShell.originalSaveRestoreUnverified"));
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
        draft?: HostedDraft; alias?: string; moved: boolean; alternatives: string[];
    } {
        const resource = opened.resource;
        if (local) bindHostedDraftReference(local, reference);
        // The receipt can be durable even if writing its move failed.
        // Retry before any list, receipt or fragment can adopt this target.
        host.ensureMove(resource, reference);
        const move = draftCache.moveTo(reference, resource);
        const adopted = move && local?.adoptedMove?.operationId === move.operationId ? local.adoptedMove : undefined;
        const projection = (draft: HostedDraft) => draftDisposition(opened.source, draft) === "current" && !draft.definitionReservations?.length;
        const origins = move?.origins ?? (receiptSource ? [{ resource: receiptSource, consumed: undefined }] : []);
        const candidates: { resource: string; draft: HostedDraft }[] = [];
        for (const origin of origins) {
            if (origin.resource === resource) continue;
            const draft = draftCache.read(origin.resource);
            if (draft?.reference !== reference || projection(draft)) continue;
            const consumed = adopted?.from === origin.resource ? adopted.inputId : origin.consumed;
            if (!consumedMoveInput(draft, consumed)) candidates.push({ resource: origin.resource, draft });
        }
        // Only a witnessed adoption can retire the exact input at a
        // returning name. Independent drafts remain available on each open.
        const prior = origins.find(origin => origin.resource === resource);
        if (candidates.length && local?.reference === reference && consumedMoveInput(local, prior?.consumed)) local = undefined;
        const alias = aliasForOpen(resource, reference, local);
        if (!alias) host.editor().checkNavigationCapacity(resource);
        // Keep unresolved operations at their original resource. If another
        // draft can be opened, offer both the current and submitted texts
        // for comparison without replaying that operation.
        const available = candidates.find(candidate => !candidate.draft.pending) ?? candidates[0];
        const selected = alias ?? (!local || !adopted && local.reference === reference && projection(local) ? available : undefined);
        const draft = selected && move ? {
            ...selected.draft, adoptedMove: { operationId: move.operationId, from: selected.resource, inputId: selected.draft.inputId },
        } : selected?.draft ?? local;
        const alternatives = new Set<string>();
        for (const candidate of candidates) {
            if (candidate.resource === selected?.resource) continue;
            alternatives.add(candidate.draft.source);
            if (candidate.draft.pending) alternatives.add(candidate.draft.pending.source);
        }
        if ((move || selected || candidates.length) && opened.recoveredDraft != null) alternatives.add(opened.recoveredDraft);
        return { draft, alias: alias?.resource, moved: !!selected, alternatives: [...alternatives] };
    }
    async function verifyOpenAuthority(captured: HostedNodeAudience): Promise<boolean> {
        if (!sessionAudienceCurrent(captured)) return false;
        const next = await requestJson<HostedIdentity>("me", undefined, { policy: "identity" });
        if (!sessionAudienceCurrent(captured)) return false;
        if (next.actor !== captured.actor || next.deployment !== captured.deployment || next.generation !== captured.generation) {
            authorizationsChanged(uiMessage("hostedShell.authorizationUpdatedReselectDocument"), next);
            return false;
        }
        return true;
    }
    async function open(resource: string, navigation?: { current(): boolean; opened?(): void; expectedReference?: string; relocatedFrom?: string }) {
        const source = host.editor();
        // Composition may have ended after a committed rename retired the
        // writer. Finish its local edits before capturing navigation serials.
        if (!navigation && source.pausedSession) source.pauseSession();
        if (!navigation) clearNodeNavigation();
        const prior = state.doc, before = nodeAudience(), inputId = source.authorInputId;
        const directSwitch = !navigation ? host.captureDirectSwitch() : undefined;
        const visualWrite = prior && source.viewMode === "write" && !source.pausedSession;
        await source.flush();
        const captured = nodeAudience();
        // Recovery encodes one diff. Separate native edits may preserve raw
        // spaces between them. Only the same writer and input revision may
        // advance to that settled source; later checks use its exact bytes.
        if (directSwitch && !directSwitch()) return;
        const settled = directSwitch && visualWrite && source.viewMode === "write"
            && !source.pausedSession && source.authorInputId !== inputId
            && captured.serial > before.serial;
        const expected = settled ? { ...before, source: captured.source, serial: captured.serial, navigation: captured.navigation } : before;
        if (!sameHostedNodeAudience(expected, captured)) return;
        const current = () => state.doc === prior && sameHostedNodeAudience(captured, nodeAudience())
            && (!directSwitch || directSwitch()) && (!navigation || navigation.current());
        if (!current())
            return;
        retain();
        if (!navigation) status(uiMessage("hostedShell.verifyingTargetKeepDraftUndo"));
        const currentIdentity = await requestJson<HostedIdentity>("me", undefined, { policy: "identity" });
        if (!sessionAudienceCurrent(captured))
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
            if (!current() || !await verifyOpenAuthority(captured) || !current())
                return;
            if (opened.resource !== resource)
                throw new UiError(uiMessage("hostedShell.openReceiptTargetMismatch"));
            const reference = await readDocumentReference(opened);
            if (!current() || !await verifyOpenAuthority(captured) || !current())
                return;
            const from = navigation?.relocatedFrom;
            if (navigation?.expectedReference !== undefined && reference !== navigation.expectedReference)
                throw new UiError(uiMessage(from ? "hostedShell.structureNewLocationEligibilityChanged" : "hostedShell.stagedTargetAuthorizedMismatch"));
            const choice = draftForOpen(opened, reference, draftCache.read(resource), from);
            const { alias, alternatives } = choice;
            let targetDraft = choice.draft ?? hostedDocumentDraft(opened), recoveredSave = false;
            const transferred = alias ? !!from || alias !== prior?.resource : choice.moved;
            const originalSave = choice.moved ? targetDraft.pending : undefined;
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
            if (!current())
                return;
            await retain();
            // Retention can wait for local storage. Recheck authority last,
            // with no asynchronous work between verification and installation.
            if (!current() || !await verifyOpenAuthority(captured) || !current())
                return;
            // A late receipt can move the editor despite a pending save.
            // Retention above may just have rewritten the old manifest.
            // Settle only the exact verified request there, never another
            // operation on the same input or an independently reused slot.
            if (originalSave && originalSave.resource !== resource && !targetDraft.pending) {
                const original = draftCache.read(originalSave.resource);
                if (original?.reference === reference && original.inputId === targetDraft.inputId &&
                    original.pending?.operationId === originalSave.operationId &&
                    original.pending.resource === originalSave.resource && original.pending.source === originalSave.source &&
                    JSON.stringify(original.pending.request) === JSON.stringify(originalSave.request)) {
                    const settled = recoveredSave ? applySaveResult(original, originalSave.source, null) : { ...original };
                    delete settled.pending;
                    draftCache.write(originalSave.resource, settled);
                    if (prior?.resource === originalSave.resource) state.draft = settled;
                }
            }
            // Install only after every target qualification/recovery succeeds. Closing
            // the former session uses its captured actor and cannot clear the new view.
            installDocument(opened, targetDraft, reference, recoveredSave, alias, alternatives);
            adopted = true;
            navigation?.opened?.();
            try {
                // Qualification may replace an unedited projection with the
                // newer saved source. Only the installed draft can be sent.
                const installed = state.doc === opened ? state.draft : undefined;
                if (transferred && !alternatives.length && installed && opened.rights.write && installed.source !== opened.source) {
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
    function installDocument(opened: HostedDocument, retainedDraft: HostedDraft, reference: string, recoveredSave = false, rebindAlias?: string, versions: readonly string[] = []) {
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
        const alternatives = versions.filter(text => text !== qualified.source);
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

    return { open, verifyOpenAuthority, draftForOpen, installDocument, retain, save, hostedHistoryBasis, publishDocumentReference, checkStructureSource, verifyStructureSource };
}
