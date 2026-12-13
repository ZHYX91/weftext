import type { HostedEditor } from "./hosted-editor";
import type { HostedIdentity, HostedJsonRequest } from "./hosted-request-lifecycle";
import type { HostedDocument, HostedDraft } from "./hosted-state";
import { assertDraftSaveResource } from "./hosted-draft-cache";
import { pendingSaveMayTarget, type BrowserProposalAck, type PersonalInputRecovery, type PersonalInputRecord, type PersonalPendingOperation } from "./personal-input-recovery";
import { UiError, errorUiText, message as uiMessage, type UiText } from "./ui-locale";

export type HostedStableReference = { resource: string; sessionId: string; reference: string };

interface HostedSaveRecoveryHost {
    state: {
        readonly identity: HostedIdentity | undefined;
        readonly verifiedPersonalAudience: string;
        readonly draft: HostedDraft | undefined;
        readonly token: string;
        readonly authorizationEpoch: number;
        readonly stableReference: HostedStableReference | undefined;
    };
    editor(): Pick<HostedEditor, "personalInputRecords" | "settlePersonalSave">;
    personalInputs(): PersonalInputRecovery;
    sessionStorage: Pick<Storage, "length" | "key" | "getItem">;
    requestJson: HostedJsonRequest;
    authorizationsChanged(reason: UiText, identity: HostedIdentity): void;
    status(text: UiText): void;
    controls(): void;
}

export type SaveStatus = {
    status: string;
    operationId: string;
    resource?: string;
    baseId?: string;
};

export function checkedSaveStatus(result: SaveStatus, operationId: string, resource: string): SaveStatus {
    if (!result || typeof result !== "object" || result.operationId !== operationId || !["committed", "cancelled", "resolved", "recoveryPending", "notCommitted", "notRegistered"].includes(result.status) || (result.status !== "notRegistered" || Object.hasOwn(result, "resource")) && result.resource !== resource || result.status === "committed" && (typeof result.baseId !== "string" || !result.baseId))
        throw new UiError(uiMessage("hostedShell.saveReceiptBasisMismatch"));
    return result;
}

function checkSaveEvidence(evidence: PersonalPendingOperation[], resource: string, status: string): void {
    if (evidence.some(fact => fact.resource !== resource || fact.status !== "unresolved" && fact.status !== status))
        throw new UiError(uiMessage("hostedShell.saveReceiptBasisMismatch"));
}

export function createHostedSaveRecovery(host: HostedSaveRecoveryHost) {
    const { state, requestJson, status, controls, authorizationsChanged } = host;

    function personalAudience(): string | null {
        const identity = state.identity;
        const current = identity ? JSON.stringify([identity.deployment, identity.actor]) : "";
        return current && current === state.verifiedPersonalAudience ? current : null;
    }
    /** An active document must use the reference bound to this exact session. */
    function unresolvedPersonalSave(selected: HostedDocument, preparedOperationId?: string): boolean {
        const stable = state.stableReference;
        const reference = stable?.resource === selected.resource && stable.sessionId === selected.sessionId ? stable.reference : undefined;
        return unresolvedSaveAt(selected.resource, reference, preparedOperationId);
    }
    async function storedSaveMayTarget(resource: string, reference?: string) {
        const audience = personalAudience();
        if (!audience) throw new UiError(uiMessage("hostedShell.reauthenticateOriginalAccount"));
        return host.personalInputs().storedSaveMayTarget(audience, resource, reference);
    }
    // The input owner can differ from the frozen save route. Both survive
    // logout, even when this tab no longer has a document or draft.
    function unresolvedSaveAt(resource: string, reference?: string, preparedOperationId?: string): boolean {
        const audience = personalAudience();
        if (!audience)
            return false;
        if (host.personalInputs().notice(audience))
            return true;
        if (preparedOperationId && state.identity)
            assertDraftSaveResource(host.sessionStorage, state.identity, state.draft, preparedOperationId, resource);
        return host.personalInputs().list(audience).some(record => {
            const pending = record.pending;
            if (!pending || pending.status !== "unresolved")
                return false;
            // This exact newly prepared request has not been sent yet. Every older
            // operation remains a barrier, including one recovered after logout.
            if (pending.operationId === preparedOperationId && pending.resource === resource)
                return false;
            return pendingSaveMayTarget(record, resource, reference);
        });
    }
    function observePersonalWrite(write: Promise<BrowserProposalAck>, audience: string): Promise<BrowserProposalAck> {
        void write.catch(error => {
            if (personalAudience() === audience) {
                status(errorUiText(error));
                controls();
            }
        });
        return write;
    }
    function persistPersonalInputs(): Promise<BrowserProposalAck | undefined> {
        const audience = personalAudience();
        if (!audience)
            return Promise.resolve(undefined);
        const updates = host.editor().personalInputRecords();
        return observePersonalWrite(host.personalInputs().update(audience, updates), audience);
    }
    function originalSaveRecords(operationId: string, resource: string): PersonalInputRecord[] {
        const audience = personalAudience();
        if (!audience || !state.identity)
            throw new UiError(uiMessage("hostedShell.reauthenticateOriginalAccount"));
        const recovery = host.personalInputs();
        if (recovery.notice(audience)?.kind === "read")
            throw new UiError(uiMessage("personalInput.invalidRecord"));
        const records = recovery.list(audience).filter(record => record.pending?.operationId === operationId);
        if (!operationId || !resource || records.some(record => record.pending!.resource !== resource))
            throw new UiError(uiMessage("hostedShell.saveReceiptBasisMismatch"));
        assertDraftSaveResource(host.sessionStorage, state.identity, state.draft, operationId, resource);
        return records;
    }
    async function lookupOriginalSave(operationId: string, resource: string, current: () => boolean, selected?: PersonalInputRecord): Promise<SaveStatus | undefined> {
        const observed = originalSaveRecords(operationId, resource).map(record => record.pending!);
        const audience = personalAudience()!;
        observed.push(...await host.personalInputs().storedSaveEvidence(audience, operationId, selected));
        if (!current() || personalAudience() !== audience) return;
        observed.push(...originalSaveRecords(operationId, resource).map(record => record.pending!));
        if (observed.some(fact => fact.resource !== resource))
            throw new UiError(uiMessage("hostedShell.saveReceiptBasisMismatch"));
        const query = { resource, operationId };
        const status = await requestJson<SaveStatus>("operation", query, { policy: "scoped" });
        if (!current()) return;
        checkedSaveStatus(status, operationId, resource);
        checkSaveEvidence(observed, resource, status.status);
        if (status.status !== "notRegistered" && status.status !== "notCommitted") return status;

        // A missing server record is not proof that a prior commit never happened.
        // Before creating a cancellation, check both the fresh durable cut and any
        // in-memory receipt or alias change observed during the asynchronous reads.
        const durable = await host.personalInputs().storedSaveEvidence(audience, operationId, selected);
        if (!current() || personalAudience() !== audience) return;
        checkSaveEvidence(durable, resource, status.status);
        checkSaveEvidence(originalSaveRecords(operationId, resource).map(record => record.pending!), resource, status.status);
        const settled = await requestJson<SaveStatus>("operation/settle", query, { policy: "scoped" });
        if (current()) return checkedSaveStatus(settled, operationId, resource);
    }
    async function finishPersonalOperation(operationId: string, terminal: "committed" | "cancelled" | "resolved", receipt: SaveStatus, selected?: PersonalInputRecord): Promise<void> {
        const audience = personalAudience(), epoch = state.authorizationEpoch, credential = state.token;
        if (!audience || typeof receipt.resource !== "string" || receipt.status !== terminal)
            throw new UiError(uiMessage("hostedShell.saveReceiptBasisMismatch"));
        checkedSaveStatus(receipt, operationId, receipt.resource);
        const checkAuthority = () => {
            if (personalAudience() !== audience || epoch !== state.authorizationEpoch || credential !== state.token)
                throw new UiError(uiMessage("hostedShell.recoveryAccountOrAuthorizationChanged"));
        };
        // A page with just a session draft has no local row to protect it via CAS.
        const durable = await host.personalInputs().storedSaveEvidence(audience, operationId, selected);
        checkAuthority();
        // Manual recovery applies to the revision the user selected. A normal
        // save can instead advance the base while keeping later input.
        if (selected) host.personalInputs().currentSaveSelection(audience, selected);
        checkSaveEvidence(durable, receipt.resource, terminal);
        const records = originalSaveRecords(operationId, receipt.resource);
        checkSaveEvidence(records.map(record => record.pending!), receipt.resource, terminal);
        if (records.length) {
            await Promise.all(records.map(record => observePersonalWrite(host.personalInputs().settle(audience, record, terminal), audience)));
            checkAuthority();
            checkSaveEvidence(originalSaveRecords(operationId, receipt.resource).map(record => record.pending!), receipt.resource, terminal);
        }
        host.editor().settlePersonalSave(operationId, terminal === "committed");
    }
    async function verifyPersonalIdentity(audience: string, epoch: number): Promise<void> {
        const next = await requestJson<HostedIdentity>("me", undefined, { policy: "identity" });
        if (state.authorizationEpoch !== epoch || personalAudience() !== audience)
            throw new UiError(uiMessage("hostedShell.recoveryAccountOrAuthorizationChanged"));
        if (!state.identity || next.actor !== state.identity.actor || next.deployment !== state.identity.deployment || next.generation !== state.identity.generation) {
            authorizationsChanged(uiMessage("hostedShell.authorizationChangedNewInputRetained"), next);
            throw new UiError(uiMessage("hostedShell.reopenOriginalUnderNewAuthorization"));
        }
    }
    async function recoverPersonalOperation(record: PersonalInputRecord, audience: string): Promise<void> {
        const epoch = state.authorizationEpoch;
        await verifyPersonalIdentity(audience, epoch);
        record = host.personalInputs().currentSaveSelection(audience, record);
        if (!record.pending || record.owner.kind !== "body")
            throw new UiError(uiMessage("hostedShell.bodySaveOperationMissing"));
        const current = () => {
            if (state.authorizationEpoch !== epoch || personalAudience() !== audience) return false;
            host.personalInputs().currentSaveSelection(audience, record);
            return true;
        };
        const outcome = await lookupOriginalSave(record.pending.operationId, record.pending.resource, current, record);
        if (!outcome || !current()) return;
        if (!["committed", "cancelled", "resolved"].includes(outcome.status))
            throw new UiError(uiMessage("hostedShell.originalSaveUnknownIdRetained"));
        await finishPersonalOperation(record.pending.operationId, outcome.status as "committed" | "cancelled" | "resolved", outcome, record);
    }

    return {
        personalAudience, unresolvedPersonalSave, unresolvedSaveAt, storedSaveMayTarget, observePersonalWrite, persistPersonalInputs, lookupOriginalSave,
        finishPersonalOperation, verifyPersonalIdentity, recoverPersonalOperation,
    };
}
