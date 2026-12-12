import type { Inventory, OpenedDocument } from "./types";
import type { DocumentSession } from "./session";
import { errorUiText, joinUiText, message } from "./ui-locale";

export type NavigationOutcome<Document> =
    | { kind: "adopted"; document: Document }
    | { kind: "superseded" }
    | { kind: "no-document" };

export class NavigationAttempt {
    readonly #sessions = new Set<string>();
    /** Capture the interactive destination before releasing any spare sessions. */
    onPublished?: () => void;

    #inputCurrent?: () => boolean;

    constructor(private readonly active: () => boolean) {}

    /** The first checkpoint owns the attempt across later opens and refreshes. */
    guardInput(current: () => boolean): void {
        this.#inputCurrent ??= current;
    }

    isCurrent(): boolean {
        return this.active() && (this.#inputCurrent?.() ?? true);
    }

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
        published?(document: Document): void;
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
        received?: OpenedDocument,
    ): Promise<NavigationOutcome<Document>> {
        const attempt = this.begin();
        // A native delivery already owns a handle before the first writer settles.
        if (received) attempt.track(received);
        let document: Document | undefined;
        const published = (doc: Document) => this.host.current() === doc && this.host.live(doc);
        try {
            document = await navigate(attempt);
            // Finish the visible transition before yielding to session cleanup.
            // Input during cleanup belongs to the newly visible workspace.
            if (document && this.active === attempt && published(document)) {
                this.host.published?.(document);
                attempt.onPublished?.();
            }
        }
        finally { await attempt.releaseUnowned(this.host.owns, this.host.release); }
        // A returned document has already been published. Its own input or
        // session may have changed during release; only a newer navigation
        // can supersede that publication.
        if (this.active !== attempt || (!document && !attempt.isCurrent())) return { kind: "superseded" };
        if (!document || !published(document)) return { kind: "no-document" };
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

export interface SavedDocumentNavigation {
    inventory: Inventory | null;
    query: string;
    collapsed: string[];
    scroll: number;
}

interface OpenTab {
    session: Pick<DocumentSession, "opened" | "baseSource" | "error" | "projection" | "acknowledgeSave">;
    sourceTrashed?: boolean;
    externalSource?: string;
    editor: { clearTokens(): void };
    queries: { invalidate(): void };
}

/** Activate an already open tab while retaining the original draft writer. */
export async function selectLocalDocument<Document extends OpenTab>(
    attempt: NavigationAttempt,
    doc: Document,
    host: {
        alive(doc: Document): boolean;
        current(): Document | null;
        inventory(): Inventory | null;
        saved(doc: Document): SavedDocumentNavigation | undefined;
        assertLibraryChange(inventory: Inventory | null): void;
        prepare(): Promise<void>;
        request<T>(path: string, body: unknown): Promise<T>;
        readOnly(doc: Document): boolean;
        resolveNavigation(attempt: NavigationAttempt, opened: OpenedDocument): Promise<Document | undefined>;
        setComparison(doc: Document, opened: OpenedDocument): void;
        persistDraft(doc: Document): Promise<void>;
        publish(doc: Document, saved: SavedDocumentNavigation | undefined): void;
    },
): Promise<Document | undefined> {
    const canSelect = () => attempt.isCurrent() && host.alive(doc);
    if (!canSelect()) return;
    const initial = host.saved(doc);
    host.assertLibraryChange(initial ? initial.inventory : host.inventory());
    const activeLibrary = host.inventory();
    if (doc.sourceTrashed && activeLibrary && activeLibrary.workspaceId === doc.session.opened.workspaceId
        && activeLibrary.entries.some(entry => entry.identityStatus === "admitted" && entry.nodeId === doc.session.opened.nodeId)) {
        await host.prepare();
        if (!canSelect()) return;
        const opened = attempt.track(await host.request<OpenedDocument>("/api/data/open", {
            root: activeLibrary.root, entityKey: `weftext-node://${doc.session.opened.workspaceId}/${doc.session.opened.nodeId}`,
        }));
        if (!canSelect()) return;
        return host.resolveNavigation(attempt, opened);
    }
    if (host.current() === doc) return doc;
    await host.prepare();
    if (!canSelect()) return;
    const prior = doc.session.opened;
    let fresh: OpenedDocument | null = null;
    try {
        fresh = attempt.track(await host.request<OpenedDocument>("/api/open", { sessionId: prior.sessionId }));
    } catch (error) {
        if (!canSelect()) return;
        doc.session.error = joinUiText([message("shell.originalFileSessionUnavailable"), error instanceof Error ? errorUiText(error) : String(error)]);
        // A stable entity lookup after losing the original session can supply a comparison.
        if (prior.nodeId && prior.workspaceId && !host.readOnly(doc)) {
            try {
                fresh = attempt.track(await host.request<OpenedDocument>("/api/data/open", {
                    root: prior.root, entityKey: `weftext-node://${prior.workspaceId}/${prior.nodeId}`,
                }));
            } catch { /* Leave the original local input intact. */ }
        }
    }
    if (!canSelect()) return;
    const retained = host.saved(doc);
    const saved = retained ? { ...retained, collapsed: [...retained.collapsed] } : undefined;
    if (saved?.inventory) {
        const latest = await host.request<Inventory>("/api/library/open", { path: saved.inventory.root });
        if (!canSelect()) return;
        host.assertLibraryChange(latest);
        saved.inventory = latest;
    }
    host.assertLibraryChange(saved ? saved.inventory : host.inventory());
    if (fresh?.sessionId === prior.sessionId && fresh.source === doc.session.baseSource) {
        doc.session.opened = fresh;
        doc.session.acknowledgeSave(fresh.source, fresh.baseId, fresh.path);
        doc.sourceTrashed = false;
        doc.editor.clearTokens();
        doc.queries.invalidate();
        doc.session.projection = null;
        await host.persistDraft(doc);
    } else if (fresh) {
        doc.externalSource = fresh.source;
        host.setComparison(doc, fresh);
        doc.session.error = message("shell.returnTargetDiskChanged");
    }
    if (!canSelect()) return;
    host.assertLibraryChange(saved ? saved.inventory : host.inventory());
    host.publish(doc, saved);
    return doc;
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
    writing: { settleForCommand(): Promise<void> };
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
    // The existing writer may still be the visible document if this open
    // fails or a newer navigation supersedes it during the refresh.
    await existing.writing.settleForCommand();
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
