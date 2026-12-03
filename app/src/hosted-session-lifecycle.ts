import type { HostedNodeAudience } from "./hosted-navigation-state";
import type { HostedJsonRequest } from "./hosted-request-lifecycle";
import type { HostedDraft } from "./hosted-state";
import { OrderedDraft, type OrderedDraftInput, type OrderedDraftTransmission } from "./ordered-draft";
import { UiError, message, type UiText } from "./ui-locale";

export type HostedSessionAudience = Pick<HostedNodeAudience, "authorization" | "credential" | "actor" | "generation" | "deployment">;
const audienceKeys = ["authorization", "credential", "actor", "generation", "deployment"] as const;

type WriterDocument = {
    sessionId: string;
    baseId: string;
    rights: { write: boolean };
};
type SendDraft = Parameters<OrderedDraft["persist"]>[1];
type DraftAck = Awaited<ReturnType<SendDraft>> & { status: string; evidence: string };
type RetirementCut = {
    target: WriterDocument;
    audience: HostedSessionAudience;
    transmission?: OrderedDraftTransmission;
};
type Retirement = {
    sessionId: string;
    audience: HostedSessionAudience;
    waitFor?: RetirementCut;
    closing?: Promise<void>;
};

interface HostedSessionHost {
    audience(): HostedSessionAudience;
    document(): WriterDocument | undefined;
    draft(): Pick<HostedDraft, "basis" | "baseSource"> | undefined;
    input(): { value: string; serial: number; authorInputId: string };
    retiredSessions(): Iterable<string>;
    request: HostedJsonRequest;
    fetch: typeof fetch;
}

function changed() {
    return new UiError(message("hostedEditor.draftOrSessionChanged"));
}

function requireDraftAck(ack: DraftAck) {
    if (ack.status !== "inputAcknowledged" || !["authorDraft", "savedView"].includes(ack.evidence))
        throw changed();
    return ack;
}

/** Own the live writer order and the original credential and cut used to retire a session. */
export function createHostedSessionLifecycle(host: HostedSessionHost) {
    const orders = new WeakMap<WriterDocument, OrderedDraft>();
    const retirements = new Map<string, Retirement>();
    const sessionAudience = () => host.audience();

    function sessionAudienceCurrent(captured: HostedSessionAudience) {
        const current = sessionAudience();
        return audienceKeys.every(key => captured[key] === current[key]);
    }

    function draftOrder(selected: WriterDocument) {
        let order = orders.get(selected);
        if (!order) {
            order = new OrderedDraft();
            orders.set(selected, order);
        }
        return order;
    }

    function hostedInput(selected: WriterDocument, value?: string): OrderedDraftInput {
        const editor = host.input();
        const input = { sessionId: selected.sessionId, source: value === undefined ? editor.value : value, serial: editor.serial, inputId: editor.authorInputId };
        const draft = host.document() === selected ? host.draft() : undefined;
        if (!draft)
            return { ...input, baseId: selected.baseId };
        return draft.basis?.sessionId === selected.sessionId
            ? { ...input, baseId: draft.basis.baseId }
            : { ...input, retainedBaseSource: draft.baseSource };
    }

    function acknowledgedHostedInput(selected: WriterDocument) {
        return draftOrder(selected).acknowledged(hostedInput(selected));
    }

    function adoptDraftOrder(previous: WriterDocument, target: WriterDocument) {
        orders.set(target, draftOrder(previous));
    }

    function bindTransmission(selected: WriterDocument, transmission: OrderedDraftTransmission) {
        for (const entry of retirements.values()) {
            if (entry.waitFor?.target.sessionId === selected.sessionId)
                entry.waitFor.transmission = transmission;
        }
    }

    function issueHostedInput(selected: WriterDocument, input: OrderedDraftInput, send: SendDraft) {
        let transmission!: OrderedDraftTransmission;
        const result = draftOrder(selected).persist(input, send, cut => {
            transmission = cut;
            bindTransmission(selected, cut);
        });
        return { transmission, result };
    }

    function sendOwned(route: "close" | "draft", credential: string, body: unknown) {
        return host.fetch(`/api/hosted/${route}`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${credential}` },
            body: JSON.stringify(body),
            cache: "no-store",
            keepalive: true,
            signal: AbortSignal.timeout(10000),
        });
    }

    async function capturedDraftAck(wire: Parameters<SendDraft>[0], captured: HostedSessionAudience) {
        const response = await sendOwned("draft", captured.credential, wire);
        if (!response.ok)
            throw changed();
        const ack = requireDraftAck(await response.json());
        if (ack.inputRevision !== wire.inputRevision)
            throw changed();
        return ack;
    }

    function waitingFor(sessionId: string) {
        return [...retirements.values()].some(entry => entry.waitFor?.target.sessionId === sessionId);
    }

    async function confirmRetirementCuts(sessionId: string) {
        for (const entry of [...retirements.values()]) {
            while (entry.waitFor?.target.sessionId === sessionId) {
                const pending = entry.waitFor, transmission = pending.transmission;
                if (!transmission)
                    throw changed();
                const order = draftOrder(pending.target);
                await order.retry(transmission, wire => capturedDraftAck(wire, pending.audience));
                await order.settled();
                if (entry.waitFor === pending && pending.transmission === transmission)
                    entry.waitFor = undefined;
            }
        }
        if (waitingFor(sessionId))
            throw changed();
    }

    async function closeOwnedSession(sessionId: string, captured: HostedSessionAudience): Promise<void> {
        const entry = retirements.get(sessionId) ?? { sessionId, audience: captured };
        retirements.set(sessionId, entry);
        if (entry.closing)
            return entry.closing;
        const closing = (async () => {
            if (waitingFor(sessionId))
                await confirmRetirementCuts(sessionId);
            if (entry.waitFor || !entry.audience.credential)
                throw changed();
            const response = await sendOwned("close", entry.audience.credential, { sessionId });
            if (response.status === 410)
                await response.arrayBuffer();
            else if (!response.ok || (await response.json()).closed !== true)
                throw changed();
            if (retirements.get(sessionId) === entry)
                retirements.delete(sessionId);
        })();
        entry.closing = closing;
        try {
            await closing;
        } finally {
            if (entry.closing === closing)
                entry.closing = undefined;
        }
    }

    async function retryHostedRetirements() {
        const waiting = new Set([...retirements.values()].flatMap(entry => entry.waitFor ? [entry.waitFor.target.sessionId] : []));
        for (const id of waiting) {
            try { await confirmRetirementCuts(id); }
            catch { /* Keep the exact target cut and both handles. */ }
        }
        for (const entry of [...retirements.values()]) {
            if (!entry.waitFor) {
                try { await closeOwnedSession(entry.sessionId, entry.audience); }
                catch { /* Retain the original handle for the next cleanup. */ }
            }
        }
    }

    function queueHostedWriterRetirement(previous: WriterDocument, target: WriterDocument) {
        if (previous.sessionId === target.sessionId)
            return;
        const cut = { target, audience: sessionAudience(), transmission: draftOrder(target).issued(hostedInput(target)) };
        for (const entry of retirements.values()) {
            if (entry.waitFor?.target.sessionId === previous.sessionId)
                entry.waitFor = cut;
        }
        retirements.set(previous.sessionId, { sessionId: previous.sessionId, audience: sessionAudience(), waitFor: cut });
    }

    async function retireWriters(selected: WriterDocument, transmission: OrderedDraftTransmission) {
        if (draftOrder(selected).acknowledged(transmission) !== transmission.inputRevision)
            return;
        for (const entry of retirements.values()) {
            if (entry.waitFor?.target.sessionId === selected.sessionId && entry.waitFor.transmission === transmission)
                entry.waitFor = undefined;
        }
        for (const entry of [...retirements.values()]) {
            if (!entry.waitFor)
                await closeOwnedSession(entry.sessionId, entry.audience);
        }
    }

    function releaseViewSessions() {
        const captured = sessionAudience(), selected = host.document();
        const input = selected && waitingFor(selected.sessionId) ? hostedInput(selected) : undefined;
        const transmission = selected && input ? draftOrder(selected).issued(input) : undefined;
        const sessions = new Set(host.retiredSessions());
        if (selected)
            sessions.add(selected.sessionId);
        for (const id of sessions) {
            const entry = retirements.get(id) ?? { sessionId: id, audience: captured };
            if (selected && input)
                entry.waitFor = { target: selected, audience: captured, transmission };
            retirements.set(id, entry);
        }
        if (selected && input) {
            if (transmission)
                bindTransmission(selected, transmission);
            else if (selected.rights.write) {
                // Departure is an actual current-input checkpoint. Capture it once
                // so subsequent cleanup reuses this original transmission.
                const issued = issueHostedInput(selected, input, wire => capturedDraftAck(wire, captured));
                void issued.result.then(() => retireWriters(selected, issued.transmission)).catch(() => {});
            }
        }
        void retryHostedRetirements().catch(() => {});
    }

    async function persistHostedDraft(selected: WriterDocument, value?: string) {
        const audience = sessionAudience();
        const issued = issueHostedInput(selected, hostedInput(selected, value), async wire => {
            if (!sessionAudienceCurrent(audience))
                throw changed();
            return requireDraftAck(await host.request<DraftAck>("draft", wire, { policy: "draftInput" }));
        });
        const revision = await issued.result;
        await retireWriters(selected, issued.transmission);
        return revision;
    }

    return {
        sessionAudience, sessionAudienceCurrent, closeOwnedSession, releaseViewSessions, retryHostedRetirements,
        queueHostedWriterRetirement, adoptDraftOrder, acknowledgedHostedInput, persistHostedDraft,
        hostedWriterRetirements: retirements as ReadonlyMap<string, Retirement>,
    };
}

interface HostedDepartureHost {
    logout: Pick<HTMLButtonElement, "onclick">;
    credential: Pick<HTMLInputElement, "value">;
    page: Pick<Window, "addEventListener">;
    clearDisplay(reason: UiText, clearToken?: boolean): void;
    disposeInterfaceLocale(): void;
    retain(): unknown;
    releaseViewSessions(): void;
}

export function bindHostedSessionDeparture(host: HostedDepartureHost): void {
    host.logout.onclick = () => {
        host.clearDisplay(message("hostedShell.signedOut"), true);
        host.credential.value = "";
    };
    host.page.addEventListener("pagehide", event => {
        if (!event.persisted)
            host.disposeInterfaceLocale();
    });
    host.page.addEventListener("pagehide", event => {
        if (event.persisted)
            return;
        try {
            host.retain();
        } catch { /* A storage refusal must not prevent session release. */ }
        host.releaseViewSessions();
    });
}
