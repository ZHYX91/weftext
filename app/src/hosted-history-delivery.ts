import type { HistoryContext } from "./history-state";
import { restoreBufferDisposition } from "./history-state";
import type { HostedEditor } from "./hosted-editor";
import type { HostedHistoryUnavailableReview } from "./hosted-history";
import { currentHostedHistoryResult, hostedHistoryStatus, unavailableCommittedHistory, type HostedHistoryRecord, type HostedHistoryStatus } from "./hosted-history-state";
import type { HostedJsonRequest } from "./hosted-request-lifecycle";
import type { createHostedSessionLifecycle } from "./hosted-session-lifecycle";
import type { HostedDocument, HostedDraft } from "./hosted-state";
import { UiError, message } from "./ui-locale";

interface HostedHistoryDeliveryHost {
    request: HostedJsonRequest;
    session: Pick<ReturnType<typeof createHostedSessionLifecycle>,
        "sessionAudience" | "sessionAudienceCurrent" | "closeOwnedSession" | "adoptDraftOrder" | "persistHostedDraft">;
    editor: Pick<HostedEditor, "value" | "serial" | "authorInputId" | "disabled" | "flush" | "open" | "personalInputReference" | "applyHistorySource">;
    document(): HostedDocument | undefined;
    draft(): HostedDraft | undefined;
    requestEpoch(): number;
    personalAudience(): string | null;
    verifyPersonalIdentity(audience: string, authorization: number): Promise<void>;
    installStatus(record: HostedHistoryRecord, incoming: HostedHistoryStatus): HostedHistoryStatus;
    retain(): Promise<unknown> | void;
    requireComparisonReread(selected: HostedDocument): void;
    selectDocument(target: HostedDocument): void;
    showDraft(draft: HostedDraft, replaceClean: boolean, fresh: HostedDocument): void;
    publishRestore(target: HostedDocument, reference: string): void;
}

/** Qualify the original history receipt and the target identity before updating the live editor. */
export function createHostedHistoryDelivery(host: HostedHistoryDeliveryHost) {
    const { session, editor, request } = host;

    async function readDocumentReference(selected: HostedDocument): Promise<string> {
        const result = await request<{ resource: string; reference: string }>("navigation/ref", { sessionId: selected.sessionId }, { policy: "scoped", signal: AbortSignal.timeout(10000) });
        if (result.resource !== selected.resource || typeof result.reference !== "string" || !/^weftext-node:\/\//.test(result.reference))
            throw new UiError(message("hostedShell.noteAuthorizedStableIdentityMissing"));
        return result.reference;
    }

    async function acknowledgeHistory(record: HostedHistoryRecord): Promise<"applied" | "superseded"> {
        const selected = host.document(), epoch = host.requestEpoch(), audience = session.sessionAudience();
        if (!selected || !host.draft() || selected.resource !== record.request.resource || !record.status?.result)
            throw new UiError(message("hostedShell.openOriginalForRestoreReceipt"));
        const current = () => epoch === host.requestEpoch() && host.document() === selected && host.draft() && session.sessionAudienceCurrent(audience);
        const requireCurrent = () => {
            if (!current())
                throw new UiError(message("hostedShell.restoreObjectOrUserChanged"));
        };
        await editor.flush();
        if (!current())
            throw new UiError(message("hostedShell.objectChangedRestoreReceiptRetained"));
        const fresh = await request<HostedDocument>("open", { resource: selected.resource, sessionId: selected.sessionId }, { policy: "scoped" });
        let adopted = false;
        try {
            requireCurrent();
            const target = fresh.sessionId === selected.sessionId ? fresh : selected;
            const reference = await readDocumentReference(target);
            requireCurrent();
            const confirmed = await request<HostedHistoryStatus>("history/status", { resource: record.request.resource, operationId: record.request.operationId }, { policy: "currentDocument" });
            requireCurrent();
            const accepted = host.installStatus(record, confirmed);
            if (!accepted.result)
                throw new UiError(message("hostedShell.restoreResultNoCurrentDeliveryRight"));
            await host.retain();
            requireCurrent();
            editor.personalInputReference(target.resource, reference);
            const installed = currentHostedHistoryResult(record, fresh.source, accepted);
            const buffer = { sessionId: selected.sessionId, source: editor.value, serial: editor.serial, inputId: editor.authorInputId };
            const context: HistoryContext = { ...buffer, path: `resource:${selected.resource}`, root: "", baseId: selected.baseId, baseSource: selected.source, dirty: buffer.source !== selected.source, nodeId: record.basis.nodeId, workspaceId: record.basis.workspaceId };
            const replaceClean = installed && fresh.sessionId === selected.sessionId && !fresh.recoveredDraftConflict && restoreBufferDisposition(record.basis, context) === "replaceClean";
            if (replaceClean)
                editor.applyHistorySource(accepted.result.source, buffer);
            const retainedSource = editor.value, originalDraftBase = host.draft()!.baseSource;
            // Keep the initiating producer. A returned comparison never grants
            // a different writer permission to adopt this editor's later input.
            if (target !== selected)
                session.adoptDraftOrder(selected, target);
            if (fresh.sessionId !== selected.sessionId)
                host.requireComparisonReread(selected);
            host.selectDocument(target);
            editor.open(target.sessionId, target.resource, retainedSource);
            editor.disabled = !target.rights.write;
            const draft = host.draft()!;
            host.showDraft({ ...draft, source: retainedSource, baseSource: replaceClean ? fresh.source : originalDraftBase,
                basis: replaceClean ? { sessionId: target.sessionId, baseId: target.baseId } : draft.basis }, replaceClean, fresh);
            adopted = target === fresh;
            host.retain();
            host.publishRestore(target, reference);
            if (target.rights.write)
                await session.persistHostedDraft(target, retainedSource);
            return replaceClean ? "applied" : "superseded";
        } finally {
            if (!adopted && fresh.sessionId !== selected.sessionId) {
                try { await session.closeOwnedSession(fresh.sessionId, audience); }
                catch { /* Keep the original receipt if session cleanup fails. */ }
            }
        }
    }

    async function finishUnavailableHistory(record: HostedHistoryRecord): Promise<HostedHistoryUnavailableReview> {
        const audience = host.personalAudience(), captured = session.sessionAudience();
        if (!unavailableCommittedHistory(record))
            throw new UiError(message("hostedHistory.finishDeliveryUnavailable"));
        if (!audience)
            throw new UiError(message("hostedShell.reauthenticateOriginalAccount"));
        const requireCurrent = () => {
            if (!session.sessionAudienceCurrent(captured) || host.personalAudience() !== audience)
                throw new UiError(message("hostedShell.rereadObjectOrUserChanged"));
        };
        const { resource, operationId } = record.request;
        const confirmed = await request<HostedHistoryStatus>("history/status", { resource, operationId }, { policy: "scoped" });
        requireCurrent();
        const status = hostedHistoryStatus(record, confirmed);
        if (status.guardReason || !unavailableCommittedHistory({ ...record, status }))
            throw new UiError(message("hostedShell.originalDeliveryStatusChanged"));
        const fresh = await request<HostedDocument>("open", { resource }, { policy: "scoped" });
        if (!fresh || typeof fresh.sessionId !== "string" || !fresh.sessionId)
            throw new UiError(message("hostedShell.openReceiptTargetMismatch"));
        let reference: string;
        try {
            requireCurrent();
            if (fresh.resource !== resource || fresh.rights?.read !== true || typeof fresh.source !== "string" || typeof fresh.title !== "string")
                throw new UiError(message("hostedShell.openReceiptTargetMismatch"));
            reference = await readDocumentReference(fresh);
            requireCurrent();
        } finally {
            try { await session.closeOwnedSession(fresh.sessionId, captured); }
            catch { /* Retry only the temporary session's owned cleanup. */ }
        }
        requireCurrent();
        await host.verifyPersonalIdentity(audience, captured.authorization);
        requireCurrent();
        return { status, reference, source: fresh.source, title: fresh.title };
    }

    return { readDocumentReference, acknowledgeHistory, finishUnavailableHistory };
}
