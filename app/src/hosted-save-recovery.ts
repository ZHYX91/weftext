import type { HostedEditor } from "./hosted-editor";
import type { HostedIdentity, HostedJsonRequest } from "./hosted-request-lifecycle";
import type { HostedDocument, HostedDraft } from "./hosted-state";
import { assertDraftSaveResource } from "./hosted-draft-cache";
import type { BrowserProposalAck, PersonalInputRecovery, PersonalInputRecord } from "./personal-input-recovery";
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

export function createHostedSaveRecovery(host: HostedSaveRecoveryHost) {
    const { state, requestJson, status, controls, authorizationsChanged } = host;

    function personalAudience(): string | null {
        const identity = state.identity;
        const current = identity ? JSON.stringify([identity.deployment, identity.actor]) : "";
        return current && current === state.verifiedPersonalAudience ? current : null;
    }
    /** A known route is not a terminal operation result. A fresh session state.identity
     * can exclude a separately proved node, never guess an alias. */
    function unresolvedPersonalSave(selected: HostedDocument, preparedOperationId?: string): boolean {
        const audience = personalAudience();
        if (!audience)
            return false;
        if (host.personalInputs().notice(audience)?.kind === "read")
            return true;
        const stable = state.stableReference;
        const reference = stable?.resource === selected.resource && stable.sessionId === selected.sessionId ? stable.reference : undefined;
        return host.personalInputs().list(audience).some(record => {
            const pending = record.pending;
            if (!pending || pending.status !== "unresolved")
                return false;
            // This exact newly prepared request has not been sent yet. Every older
            // operation remains a barrier, including one recovered after logout.
            if (pending.operationId === preparedOperationId && pending.resource === selected.resource)
                return false;
            return record.owner.kind !== "body" || !record.owner.reference || !reference || record.owner.resource === selected.resource || record.owner.reference === reference || pending.resource === selected.resource;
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
    async function lookupOriginalSave(operationId: string, resource: string, current: () => boolean): Promise<SaveStatus | undefined> {
        originalSaveRecords(operationId, resource);
        const query = { resource, operationId };
        const status = await requestJson<SaveStatus>("operation", query, { policy: "scoped" });
        if (!current()) return;
        checkedSaveStatus(status, operationId, resource);
        if (status.status !== "notRegistered" && status.status !== "notCommitted") return status;

        // Settlement can create a durable cancellation. A draft or alias may
        // have changed while the read-only request was in flight.
        originalSaveRecords(operationId, resource);
        const settled = await requestJson<SaveStatus>("operation/settle", query, { policy: "scoped" });
        if (current()) return checkedSaveStatus(settled, operationId, resource);
    }
    async function finishPersonalOperation(operationId: string, terminal: "committed" | "cancelled" | "resolved", receipt: SaveStatus): Promise<void> {
        const audience = personalAudience(), epoch = state.authorizationEpoch, credential = state.token;
        if (!audience || typeof receipt.resource !== "string" || receipt.status !== terminal)
            throw new UiError(uiMessage("hostedShell.saveReceiptBasisMismatch"));
        checkedSaveStatus(receipt, operationId, receipt.resource);
        const records = originalSaveRecords(operationId, receipt.resource);
        if (records.some(record => record.pending!.status !== "unresolved" && record.pending!.status !== terminal))
            throw new UiError(uiMessage("hostedShell.saveReceiptBasisMismatch"));
        await Promise.all(records.map(record => observePersonalWrite(host.personalInputs().settle(audience, record, terminal), audience)));
        if (personalAudience() !== audience || epoch !== state.authorizationEpoch || credential !== state.token)
            throw new UiError(uiMessage("hostedShell.recoveryAccountOrAuthorizationChanged"));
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
        record = host.personalInputs().current(audience, record);
        if (!record.pending || record.owner.kind !== "body")
            throw new UiError(uiMessage("hostedShell.bodySaveOperationMissing"));
        const current = () => {
            if (state.authorizationEpoch !== epoch || personalAudience() !== audience) return false;
            host.personalInputs().current(audience, record);
            return true;
        };
        const outcome = await lookupOriginalSave(record.pending.operationId, record.pending.resource, current);
        if (!outcome || !current()) return;
        if (!["committed", "cancelled", "resolved"].includes(outcome.status))
            throw new UiError(uiMessage("hostedShell.originalSaveUnknownIdRetained"));
        await finishPersonalOperation(record.pending.operationId, outcome.status as "committed" | "cancelled" | "resolved", outcome);
    }

    return {
        personalAudience, unresolvedPersonalSave, observePersonalWrite, persistPersonalInputs, lookupOriginalSave,
        finishPersonalOperation, verifyPersonalIdentity, recoverPersonalOperation,
    };
}
