import type { LibraryCloseActivity } from "./library-native-close";
import type { OpenedDocument } from "./types";
import { message, UiError, type UiText } from "./ui-locale";

interface DocumentSessions {
    session: { opened: Pick<OpenedDocument, "sessionId">; acknowledgedInputRevision: number | null };
    writing: { retainInput: boolean };
    comparisonTarget?: Pick<OpenedDocument, "sessionId">;
    retiringSessions?: Set<string>;
}

/** Owns the local handles held by live writers and their comparisons. */
export class LocalOpenedSessions {
    constructor(private readonly host: {
        documents(): readonly DocumentSessions[];
        closeActivity: LibraryCloseActivity;
        request(path: "/api/session/release", body: { sessionId: string }): Promise<{ released: boolean; sessionId: string }>;
        reportReleaseFailure(reason: UiText): void;
    }) {}

    owns(sessionId: string): boolean {
        return this.host.documents().some(doc => doc.session.opened.sessionId === sessionId || doc.comparisonTarget?.sessionId === sessionId);
    }

    setComparison(doc: DocumentSessions, target?: OpenedDocument): void {
        const prior = doc.comparisonTarget;
        doc.comparisonTarget = target;
        if (prior?.sessionId !== target?.sessionId) this.retireUnowned(prior?.sessionId);
    }

    /** A former writer only becomes eligible after durable input handoff. */
    retireUnowned(...ids: (string | undefined)[]): void {
        for (const id of new Set(ids)) if (id && !this.owns(id))
            void this.release(id).catch(() => undefined);
    }

    async retireHandedOffWriters(doc: DocumentSessions): Promise<void> {
        if (doc.writing.retainInput || doc.session.acknowledgedInputRevision === null) return;
        for (const id of doc.retiringSessions ?? []) if (!this.owns(id)) {
            try {
                await this.release(id);
                doc.retiringSessions?.delete(id);
            } catch { /* Keep the handle for a later ACK. The release already reported the failure. */ }
        }
    }

    /** Releasing an unused handle does not authorize native surface close. */
    async release(sessionId: string): Promise<void> {
        await this.host.closeActivity.run(async () => {
            if (this.owns(sessionId)) throw new UiError(message("desktop.sessionAlreadyAdopted"));
            const failure = message("desktop.sessionReleaseFailed", { sessionId });
            try {
                const result = await this.host.request("/api/session/release", { sessionId });
                if (result.released !== true || result.sessionId !== sessionId) throw new UiError(failure);
                for (const doc of this.host.documents()) doc.retiringSessions?.delete(sessionId);
            } catch (error) {
                this.host.reportReleaseFailure(failure);
                throw error;
            }
        });
    }
}
