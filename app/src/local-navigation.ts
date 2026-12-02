import type { OpenedDocument } from "./types";
import type { DocumentSession } from "./session";

export type NavigationOutcome<Document> =
    | { kind: "adopted"; document: Document }
    | { kind: "superseded" }
    | { kind: "no-document" };

export class NavigationAttempt {
    readonly #sessions = new Set<string>();

    constructor(readonly isCurrent: () => boolean) {}

    track(opened: OpenedDocument): OpenedDocument {
        this.#sessions.add(opened.sessionId);
        return opened;
    }

    transfer(opened: OpenedDocument): void {
        this.#sessions.delete(opened.sessionId);
    }

    async releaseUnowned(owns: (id: string) => boolean, release: (id: string) => Promise<void>): Promise<void> {
        // Check ownership immediately before each release. A comparison can
        // retain a handle even when the editor keeps its original producer.
        for (const id of this.#sessions) {
            if (owns(id)) continue;
            try { await release(id); }
            catch { /* The release owner already reported the failure. Continue the remaining cleanup. */ }
        }
    }
}

export class LocalNavigation<Document> {
    #active: NavigationAttempt | undefined;

    get active(): NavigationAttempt | undefined { return this.#active; }

    constructor(private readonly host: {
        current(): Document | null;
        live(document: Document): boolean;
        owns(sessionId: string): boolean;
        /** The host reports a failed release for the original session before rejecting. */
        release(sessionId: string): Promise<void>;
    }) {}

    begin(): NavigationAttempt {
        const attempt: NavigationAttempt = new NavigationAttempt((): boolean => this.active === attempt);
        this.#active = attempt;
        return attempt;
    }

    async run(
        navigate: (attempt: NavigationAttempt) => Promise<Document | undefined>,
        onAdopted?: (document: Document) => void,
    ): Promise<NavigationOutcome<Document>> {
        const attempt = this.begin();
        let document: Document | undefined;
        try { document = await navigate(attempt); }
        finally { await attempt.releaseUnowned(this.host.owns, this.host.release); }
        if (!attempt.isCurrent()) return { kind: "superseded" };
        if (!document || this.host.current() !== document || !this.host.live(document)) return { kind: "no-document" };
        onAdopted?.(document);
        return { kind: "adopted", document };
    }
}

export interface ResolvedNavigationOptions {
    current?: () => boolean;
    validate?: (opened: OpenedDocument) => Promise<void>;
}

export interface ResolvedNavigationReceipt {
    opened: OpenedDocument;
    isCurrent(): boolean;
}

export async function loadNavigationDocument(
    attempt: NavigationAttempt,
    load: (current: () => boolean) => Promise<OpenedDocument | undefined>,
    options?: ResolvedNavigationOptions,
): Promise<OpenedDocument | undefined> {
    const current = () => attempt.isCurrent() && (options?.current?.() ?? true);
    if (!current()) return;
    const opened = await load(current);
    if (!opened) return;
    attempt.track(opened);
    if (!current()) return;
    try { await options?.validate?.(opened); }
    catch (error) {
        if (current()) throw error;
        return;
    }
    if (current()) return opened;
}

interface AdoptionDocument {
    session: Pick<DocumentSession, "opened" | "baseSource">;
    writing: { settleForSessionChange(): Promise<void> };
}

export async function adoptResolvedDocument<Document extends AdoptionDocument>(
    attempt: NavigationAttempt,
    opened: OpenedDocument,
    host: {
        assertAvailable(): void;
        current?(): boolean;
        prepare(): Promise<void>;
        documents(): readonly Document[];
        readOnly(document: Document): boolean;
        pendingSave(document: Document): boolean;
        add(opened: OpenedDocument): Document;
        refresh(sessionId: string): Promise<OpenedDocument>;
        refreshFailed(document: Document, error: unknown): void;
        refreshWriter(document: Document, opened: OpenedDocument): Promise<void>;
        compare(document: Document, opened: OpenedDocument): void;
        select(document: Document): void;
    },
): Promise<Document | undefined> {
    attempt.track(opened);
    const canAdopt = () => attempt.isCurrent() && (host.current?.() ?? true);
    if (!canAdopt()) return;
    host.assertAvailable();
    await host.prepare();
    if (!canAdopt()) return;
    const readOnly = opened.readOnly === true || opened.kind === "trash" || opened.kind === "managedTrash";
    const existing = opened.nodeId && opened.workspaceId ? host.documents().find(document =>
        document.session.opened.nodeId === opened.nodeId && document.session.opened.workspaceId === opened.workspaceId
        && host.readOnly(document) === readOnly) : undefined;
    if (!existing) return host.add(opened);

    const existingCurrent = () => canAdopt() && host.documents().includes(existing);
    await existing.writing.settleForSessionChange();
    if (!existingCurrent()) return;
    host.assertAvailable();
    let candidate = opened;
    if (!host.readOnly(existing) && !host.pendingSave(existing)) {
        try { candidate = attempt.track(await host.refresh(existing.session.opened.sessionId)); }
        catch (error) { if (existingCurrent()) host.refreshFailed(existing, error); }
        if (!existingCurrent()) return;
    }
    // Only the original Session can refresh this writer. Another producer's
    // matching NodeID or source may supply a comparison.
    if (candidate.sessionId === existing.session.opened.sessionId
        && candidate.source === existing.session.baseSource && !host.pendingSave(existing)) {
        await host.refreshWriter(existing, candidate);
        if (!existingCurrent()) return;
    } else {
        host.compare(existing, candidate);
    }
    host.assertAvailable();
    host.select(existing);
    return existing;
}
