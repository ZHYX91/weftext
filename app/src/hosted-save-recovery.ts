import type { HostedEditor } from "./hosted-editor";
import type { HostedIdentity, HostedJsonRequest } from "./hosted-request-lifecycle";
import type { HostedDocument } from "./hosted-state";
import type { BrowserProposalAck, PersonalInputRecovery, PersonalInputRecord, PersonalOriginalRouteProof } from "./personal-input-recovery";
import { UiError, errorUiText, message as uiMessage, type UiText } from "./ui-locale";

export type HostedStableReference = { resource: string; sessionId: string; reference: string };

interface HostedSaveRecoveryHost {
    state: {
        readonly identity: HostedIdentity | undefined;
        readonly verifiedPersonalAudience: string;
        readonly token: string;
        readonly authorizationEpoch: number;
        readonly stableReference: HostedStableReference | undefined;
    };
    editor(): Pick<HostedEditor, "personalInputRecords" | "settlePersonalSave">;
    personalInputs(): PersonalInputRecovery;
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
    if (!result || typeof result !== "object" || result.operationId !== operationId || !["committed", "cancelled", "resolved", "recoveryPending", "notCommitted", "notRegistered"].includes(result.status) || result.status !== "notRegistered" && result.resource !== resource || result.status === "committed" && (typeof result.baseId !== "string" || !result.baseId))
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
        const stable = state.stableReference;
        const reference = stable?.resource === selected.resource && stable.sessionId === selected.sessionId ? stable.reference : undefined;
        return host.personalInputs().list(audience).some(record => {
            const pending = record.pending;
            if (!pending || pending.status !== "unresolved")
                return false;
            // This exact newly prepared request has not been sent yet. Every older
            // operation remains a barrier, including one recovered after logout.
            if (pending.operationId === preparedOperationId && pending.route === "known" && pending.resource === selected.resource)
                return false;
            return record.owner.kind !== "body" || !record.owner.reference || !reference || record.owner.resource === selected.resource || record.owner.reference === reference || pending.route === "known" && pending.resource === selected.resource;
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
    async function qualifyPersonalOriginalRoute(proof: PersonalOriginalRouteProof): Promise<void> {
        const audience = personalAudience(), epoch = state.authorizationEpoch, credential = state.token;
        if (!audience || proof.audience !== audience)
            throw new UiError(uiMessage("hostedShell.reauthenticateOriginalAccount"));
        const operationId = proof.kind === "hostedDraft" ? proof.pending.operationId : proof.receipt.operationId;
        const original = host.personalInputs().list(audience).find(record => record.pending?.operationId === operationId && record.pending.route === "unknownOriginalRoute");
        if (!original)
            return;
        await observePersonalWrite(host.personalInputs().proveOriginalRoute(audience, original, proof), audience);
        if (personalAudience() !== audience || epoch !== state.authorizationEpoch || credential !== state.token)
            throw new UiError(uiMessage("hostedShell.recoveryAccountOrAuthorizationChanged"));
    }
    async function finishPersonalOperation(operationId: string, terminal: "committed" | "cancelled" | "resolved", receipt: SaveStatus): Promise<void> {
        const audience = personalAudience(), epoch = state.authorizationEpoch, credential = state.token;
        if (!audience || typeof receipt.resource !== "string" || receipt.status !== terminal)
            throw new UiError(uiMessage("hostedShell.saveReceiptBasisMismatch"));
        checkedSaveStatus(receipt, operationId, receipt.resource);
        await qualifyPersonalOriginalRoute({ kind: "coreReceipt", audience, receipt: { operationId, resource: receipt.resource, status: terminal } });
        if (personalAudience() !== audience || epoch !== state.authorizationEpoch || credential !== state.token)
            throw new UiError(uiMessage("hostedShell.recoveryAccountOrAuthorizationChanged"));
        host.editor().settlePersonalSave(operationId, terminal === "committed");
        await Promise.all(host.personalInputs().list(audience).filter(record => record.pending?.operationId === operationId).map(record => observePersonalWrite(host.personalInputs().settle(audience, record, terminal), audience)));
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
        if (record.pending.route !== "known")
            throw new UiError(uiMessage("personalInput.unknownOriginalRoute"));
        const resource = record.pending.resource;
        let outcome = await requestJson<SaveStatus>("operation", { resource, operationId: record.pending.operationId }, { policy: "scoped" });
        if (state.authorizationEpoch !== epoch || personalAudience() !== audience)
            return;
        checkedSaveStatus(outcome, record.pending.operationId, resource);
        if (["notRegistered", "notCommitted"].includes(outcome.status))
            outcome = await requestJson<SaveStatus>("operation/settle", { resource, operationId: record.pending.operationId }, { policy: "scoped" });
        if (state.authorizationEpoch !== epoch || personalAudience() !== audience)
            return;
        host.personalInputs().current(audience, record);
        checkedSaveStatus(outcome, record.pending.operationId, resource);
        if (!["committed", "cancelled", "resolved"].includes(outcome.status))
            throw new UiError(uiMessage("hostedShell.originalSaveUnknownIdRetained"));
        await finishPersonalOperation(record.pending.operationId, outcome.status as "committed" | "cancelled" | "resolved", outcome);
    }

    return {
        personalAudience, unresolvedPersonalSave, observePersonalWrite, persistPersonalInputs, qualifyPersonalOriginalRoute,
        finishPersonalOperation, verifyPersonalIdentity, recoverPersonalOperation,
    };
}
