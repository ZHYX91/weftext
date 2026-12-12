import { LibrarySearchResults, librarySearchRange, openLibrarySearch, type LibraryHit, type LibrarySearchRange, type LibrarySearchRevealMode, type SearchPage } from "./library-search";
import type { ChangeDesc } from "@codemirror/state";
import { sourceBoundary } from "./editor";
import { sourceDigest } from "./data-projection-read";
import { type WorkspaceRibbon, type RibbonTab } from "./workspace-chrome";
import { ProposalCloseGuard } from "./proposal-close-guard";
import { openReminderOverview } from "./reminder-overview";
import { activateReminderNotification } from "./reminder-activation";
import { joinUiText } from "./ui-locale";
import { apiErrorUiText } from "./api-error";
import { decodeProcessingRead } from "./style-wire";
import { uiDisplayParameter } from "./ui-locale";
import { message as uiMessage, displayMessage, setUiText, setUiAttr, setUiValidity, uiTextNode, uiTextValue, errorUiText, UiError, type UiText } from "./ui-locale";
import { committedDeliveryComplete, deliverCommitted, originalCommitted, originalDeliveryErrors } from "./original-operation";
import "./data-view.css";
import "./style-panel.css";
import "./export-panel.css";
import { api, apiBlob, queryApi, operationId } from "./api";
import { openSyncPanel } from "./sync-panel";
import { createLibraryTrashController } from "./library-trash";
import { mountMediaViewer, mountResourceViewer } from "./media-viewer";
import { decodeResourceList } from "./media-wire";
import { resourceOpenError, type ResourceOpenTarget } from "./media-selection";
import { matchesPdfCitationText, type PdfCitationLocation, type PdfTextRange } from "./pdf-citation";
import { separateLinkFromSuffix } from "./links";
import "./media-viewer.css";
import { DataPanel, type DocumentBasis, type PanelHost, type SourcePatch } from "./data-panel";
import { QueryPanel, type QueryPanelHost } from "./query-panel";
import { OutputPanel } from "./export-panel";
import { mountKnowledgePanel, type KnowledgeContext, type KnowledgeHost, type KnowledgePlan, type KnowledgeReceipt, type KnowledgeTextMapping } from "./knowledge-panel";
import { decodeKnowledgeDelivery, sameKnowledgeBasis, type KnowledgeNodeRef } from "./knowledge-state";
import { openLibraryStylePanel, type NativeStyleController } from "./style-panel";
import { LatexInsertionPanel } from "./latex-insertion";
import { DiagramPanel } from "./diagram-ui";
import "./diagram.css";
import { openProcessingSettingsPanel, decodeProcessingDocument, type ProcessingRead } from "./processing-settings-panel";
import type { OpenedDocument } from "./types";
import type { FrozenQuery, EmbeddedQuerySelection } from "./export-state";
import type { StructureHeading } from "./heading-structure-state";
import { DocumentOutlineView, type OutlineSnapshot } from "./document-outline";
type LibrarySearchDraftBasis = Pick<DocumentBasis, "sessionId" | "source" | "inputId" | "nodeId"> & { workspaceId?: string };
export interface WorkspaceToolsHost {
    embeddedQueries?(): EmbeddedQuerySelection[];
    getDocument(): (DocumentBasis & {
        dirty: boolean;
        workspaceId?: string;
    }) | null;
    selection(): KnowledgeContext["selection"];
    /** Live UTF-16 range, including a collapsed caret, in an explicit source editor. */
    sourceInsertionRange(): { from: number; to: number } | undefined;
    getOutlineSnapshot(): OutlineSnapshot | null;
    applyPatch(patch: SourcePatch, basis: DocumentBasis): Promise<void>;
    openDocument(path: string, root?: string): Promise<void>;
    openResolved: NonNullable<PanelHost["openResolved"]>;
    created(document: OpenedDocument, operationId: string | undefined): Promise<void>;
    applyReceipt(receipt: KnowledgeReceipt, context: KnowledgeContext): Promise<void>;
    savedDefinition(result: unknown, basis: DocumentBasis): Promise<void>;
    navigate(target: string | KnowledgeNodeRef): Promise<void>;
    previewBacklink?: KnowledgeHost["previewBacklink"];
    previewLibrarySearch?(hit: LibraryHit, needle: string, releaseFocus: () => void, accepts: () => boolean): Promise<void>;
    selectSource(from: number, to: number): void;
    revealLibrarySearchHit(range: LibrarySearchRange | undefined, mode: LibrarySearchRevealMode): void | Promise<void>;
    getLibrarySearchDraft?(opened: OpenedDocument): LibrarySearchDraftBasis | undefined;
    isReadingOutline?(): boolean;
    revealHeading?(heading: StructureHeading): boolean;
    extractSection?(item: StructureHeading): void;
    moveSection?(item: StructureHeading, direction: "up" | "down", neighbor?: StructureHeading): void;
    beforeAction(): Promise<void>;
    canEditSource(): boolean;
    notify(message: UiText, error?: boolean): void;
    stylesChanged(root: string): Promise<void>;
    refreshLibrary?(root: string): Promise<void>;
    syncApplied(root: string): Promise<void>;
}
export type WorkspaceViewKind = "data" | "knowledge" | "query" | "outline";
export interface WorkspaceToolsPresentation {
    reveal(kind: WorkspaceViewKind): void;
    hide(kind: WorkspaceViewKind): void;
    visible(kind: WorkspaceViewKind): boolean;
}
/** UI composition only: every action uses the document's existing Draft or Core. */
export class WorkspaceTools {
    private readonly closeGuard = new ProposalCloseGuard();
    private readonly dataHost: PanelHost;
    private closeOwners(): { assertCloseReady(): void; freezeForClose(): boolean; thawAfterClose(): void }[] {
        return [this.propertyPanel, this.queryPanel, this.outputPanel, this.knowledgePanel, this.libraryTrash, ...this.styles.values()];
    }
    assertCloseReady(): void { this.closeGuard.assertReady(this.pendingImport !== null); for (const owner of this.closeOwners()) owner.assertCloseReady(); }
    freezeForClose(): boolean {
        try { this.assertCloseReady(); } catch { return false; }
        const frozen: ReturnType<WorkspaceTools["closeOwners"]> = [];
        try {
            for (const owner of this.closeOwners()) {
                frozen.push(owner);
                if (!owner.freezeForClose()) throw new Error("Workspace proposal owner refused close");
            }
            if (!this.closeGuard.freeze(this.pendingImport !== null)) throw new Error("Workspace proposal changed during close");
        }
        catch {
            for (const owner of frozen.reverse()) owner.thawAfterClose();
            this.closeGuard.thaw();
            return false;
        }
        clearTimeout(this.refreshTimer);
        return true;
    }
    thawAfterClose(): void { this.closeGuard.thaw(); for (const owner of this.closeOwners()) owner.thawAfterClose(); }
    openReminders(): void { this.closeGuard.assertMutable(); openReminderOverview(this.dataHost); }
    activateReminder(activationKey: string, current: () => boolean): Promise<void> {
        return this.closeGuard.run(() => activateReminderNotification(this.dataHost, activationKey, current));
    }
    private readonly commandGroups: { tab: RibbonTab; id: string; label: UiText; nodes: HTMLElement[] }[] = [];
    /** Stable content owners. Dock layout only moves these elements. */
    readonly views: Readonly<Record<WorkspaceViewKind, HTMLElement>>;
    private readonly propertyPanel: DataPanel;
    private readonly queryPanel: QueryPanel;
    private readonly outputPanel: OutputPanel;
    private readonly knowledgeContainer = document.createElement("div");
    private readonly knowledgePanel;
    private readonly outlinePanel: DocumentOutlineView;
    private readonly libraryTrash;
    private library: {
        root: string;
        workspaceId?: string;
    } | null = null;
    private librarySearch = new LibrarySearchResults("");
    private closeLibrarySearchDialog?: () => void;
    private librarySearchScope = 0;
    private librarySearchStepping = false;
    private readonly librarySearchDrafts = new Map<string, {entityKey: string; sourceHash: string; inputId: string; source: string; changes?: ChangeDesc; invalid?: boolean}>();
    private presentation: WorkspaceToolsPresentation | null = null;
    private readonly styles = new Map<string, NativeStyleController>();
    private refreshTimer?: ReturnType<typeof setTimeout>;
    private pendingImport: {
        plan: KnowledgePlan;
        context: KnowledgeContext;
        receipt?: KnowledgeReceipt;
    } | null = null;
    constructor(private readonly host: WorkspaceToolsHost) {
        this.libraryTrash = createLibraryTrashController({ request: api, created: host.created, notify: host.notify, environmentChanged: root => this.invalidateLibraryEnvironment(root) });
        const dataHost: QueryPanelHost = {
            selectSource: host.selectSource,
            canEdit: host.canEditSource,
            request: api, runQuery: queryApi, requestBlob: apiBlob, getDocument: host.getDocument, applyPatch: host.applyPatch,
            openDocument: host.openDocument, openResolved: host.openResolved, notify: host.notify,
            environmentChanged: root => this.invalidateLibraryEnvironment(root),
            savedDefinition: host.savedDefinition,
            applyOperationReceipt: (receipt, basis) => host.applyReceipt(receipt as KnowledgeReceipt, { ...basis, dirty: basis.dirty ?? false }),
            prepareAction: host.beforeAction,
            openTemplates: async () => {
                await this.show("knowledge");
                this.knowledgePanel.selectTab("templates");
            },
            created: async (result, operationId) => {
                const opened = result as OpenedDocument;
                if (!opened || typeof opened.sessionId !== "string" || typeof opened.source !== "string")
                    throw new UiError(uiMessage("workspaceTools.createdNoteOpenResultMissing"));
                await host.created(opened, operationId);
            },
        };
        this.dataHost = dataHost;
        this.propertyPanel = new DataPanel(dataHost);
        this.outputPanel = new OutputPanel({ ...dataHost, embeddedQueries: host.embeddedQueries, imported: async (receipt) => {
                const root = receipt.root ?? dataHost.getDocument()?.root;
                if (!root)
                    throw new UiError(uiMessage("workspaceTools.importReceiptLibraryLocationMissing"));
                await host.refreshLibrary?.(root);
                if (this.library?.root === root)
                    await this.queryPanel.refresh();
            } });
        this.queryPanel = new QueryPanel(dataHost, query => this.outputPanel.open(query));
        const latex = new LatexInsertionPanel({ ...dataHost, selection: () => host.sourceInsertionRange() ?? host.selection(), editable: host.canEditSource });
        const diagrams = new DiagramPanel(dataHost, host.canEditSource);
        this.knowledgePanel = mountKnowledgePanel(this.knowledgeContainer, {
            context: () => this.context(), sourceInsertionRange: () => host.sourceInsertionRange(),
            load: context => api("/api/knowledge/read", { context }),
            proofread: async (context, options) => {
                const render = await api<{
                    ok: boolean;
                }>("/api/render", { sessionId: context.sessionId, source: context.source, serial: context.serial });
                if (!render.ok)
                    throw new UiError(uiMessage("workspaceTools.compileBeforeProofreading"));
                return api("/api/knowledge/proofread", { context, options });
            },
            processingDefaults: async () => {
                const root = this.library?.root;
                if (!root)
                    throw new UiError(uiMessage("workspaceTools.openLibraryFirst"));
                const suggestion = decodeProcessingRead(await api("/api/processing/read", { root }), decodeProcessingDocument);
                if (this.library?.root !== root)
                    throw new UiError(uiMessage("workspaceTools.libraryChangedRereadSuggestions"));
                if (suggestion.warning)
                    throw new UiError(apiErrorUiText(suggestion.warning));
                return { processing: suggestion.processing === null ? null : decodeProcessingDocument(suggestion.processing), source: suggestion.source, baseId: suggestion.baseId };
            },
            prepare: (intent, context, id) => api("/api/knowledge/prepare", { operationId: id, context, intent }),
            commit: (plan, context) => this.commit(plan, context),
            navigate: host.navigate, previewBacklink: host.previewBacklink, notify: host.notify, beforeAction: host.beforeAction, canEditSource: host.canEditSource,
            inspectOperation: async (id, context) => {
                const receipt = decodeKnowledgeDelivery(await api<KnowledgeReceipt>("/api/operations/status", { operationId: id, context }));
                if (receipt.operationId !== id) throw new UiError(uiMessage("error.invalidResponse"));
                if (originalCommitted(receipt) && !committedDeliveryComplete(receipt)) this.invalidateLibraryEnvironment(context.root);
                return deliverCommitted(receipt, value => host.applyReceipt(value, context));
            },
            selectSource: host.selectSource,
            previewTemplate: (id, parameters, context) => api("/api/knowledge/template-preview", { templateId: id, parameters, context }),
            linkCopy: (link, form, context) => api("/api/knowledge/link-copy", { occurrence: link.occurrence, form, context }),
            mountMedia: (container, selected, initial) => mountMediaViewer(container, {
                context: () => this.context(), list: async (sessionId) => decodeResourceList(await api("/api/resources/list", { sessionId })),
                read: (sessionId, resource, revision) => apiBlob("/api/resources/read", { sessionId, resource, revision }),
                importResource: (file, sessionId) => this.importResource(file, sessionId), notify: host.notify,
            }, selected, initial),
        });
        const outline = document.createElement("section");
        this.outlinePanel = new DocumentOutlineView(outline, {
            getDocument: host.getDocument, getOutlineSnapshot: host.getOutlineSnapshot,
            selectSource: host.selectSource, moveSection: host.moveSection, extractSection: host.extractSection, isReadingOutline: host.isReadingOutline, revealHeading: host.revealHeading, notify: host.notify,
            canNavigate: () => !this.closeGuard.frozen, canMoveSection: host.canEditSource,
        });
        this.views = Object.freeze({ data: this.propertyPanel.element, knowledge: this.knowledgeContainer, query: this.queryPanel.element, outline });
        for (const [kind, view] of Object.entries(this.views)) {
            view.classList.add("workspace-tool-view");
            view.dataset.workspaceTool = kind;
            this.closeGuard.bind(view);
        }
        const add = (tab: RibbonTab, id: string, label: UiText, nodes: HTMLElement[]) => this.commandGroups.push({ tab, id, label, nodes });
        add("knowledge", "note", uiMessage("localChrome.note"), [
            this.button(uiMessage("dataPanel.title"), () => this.toggle("data")),
            this.button(uiMessage("workspaceTools.linksAnnotations"), () => this.toggle("knowledge")),
            this.button(uiMessage("workspaceTools.queriesViews"), () => this.toggle("query")),
        ]);
        add("file", "exchange", uiMessage("localChrome.exchange"), [this.button(uiMessage("export.title"), () => this.outputPanel.open())]);
        add("knowledge", "library", uiMessage("localChrome.library"), [
            this.button(uiMessage("error.api.hostedLibrary.styleRoleTitle"), () => this.showStyles()),
            this.button(uiMessage("knowledge.recycleBin"), async () => {
                if (!this.library?.workspaceId) throw new UiError(uiMessage("workspaceTools.openLibraryFirst"));
                await this.host.beforeAction();
                await this.libraryTrash.open(this.library.root);
            }),
            this.button(uiMessage("workspaceTools.sync"), async () => { await this.host.beforeAction(); await openSyncPanel(this.library?.root ?? "", { beforeAction: this.host.beforeAction, applied: this.host.syncApplied }); }),
            this.button(uiMessage("workspaceTools.processingDefaultsVocabulary"), () => this.showProcessingSettings()),
        ]);
        add("insert", "objects", uiMessage("localChrome.objects"), [
            this.button(uiMessage("hostedShell.latexEquation"), () => latex.open()),
            this.button(uiMessage("hostedShell.mermaidDiagram"), () => diagrams.open()),
        ]);
        add("review", "review", uiMessage("localChrome.review"), [
            this.button(uiMessage("localChrome.annotations"), async () => { await this.show("knowledge"); this.selectKnowledgeTab("annotations"); }),
            this.button(uiMessage("knowledge.proofreading"), async () => { await this.show("knowledge"); this.selectKnowledgeTab("proofreading"); }),
        ]);
    }
    /** Ribbon switches retain these same command nodes and every proposal owner. */
    mountRibbon(ribbon: WorkspaceRibbon): void {
        this.closeGuard.bind(ribbon.element);
        for (const group of this.commandGroups) ribbon.setGroup(group.tab, group.id, group.label, group.nodes);
    }

    attachDock(presentation: WorkspaceToolsPresentation): void {
        this.closeGuard.assertMutable();
        this.presentation = presentation;
    }
    private viewVisible(kind: WorkspaceViewKind): boolean { return this.presentation?.visible(kind) ?? false; }

    private async showProcessingSettings(): Promise<void> {
        return this.closeGuard.run(async () => {
            await this.host.beforeAction();
            const root = this.library?.root;
            if (!root)
                throw new UiError(uiMessage("workspaceTools.openLibraryFirst"));
            await openProcessingSettingsPanel({
                persistenceKey: `weftext-processing:${root}`,
                read: () => api<ProcessingRead>("/api/processing/read", { root }),
                prepare: request => api("/api/processing/prepare", { root, ...request }),
                status: request => api("/api/processing/status", { root, ...request }),
                settle: request => api("/api/processing/settle", { root, ...request }),
                apply: request => api("/api/processing/apply", { request: { root, ...request.request }, planId: request.planId }),
                committed: () => this.invalidateLibraryEnvironment(root),
                onApplied: () => { this.host.notify(uiMessage("workspaceTools.sharedDefaultsCommitted")); },
            });
        });
    }
    private button(label: UiText, run: () => void | Promise<void>): HTMLButtonElement {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "text-button";
        setUiText(button, label);
        button.onclick = () => { void this.closeGuard.run(async () => { await run(); }).catch(error => this.host.notify(errorUiText(error), true)); };
        return button;
    }
    private context(): KnowledgeContext | null { const doc = this.host.getDocument(); return doc ? { ...doc, selection: this.host.selection() } : null; }
    assertLibraryDeparture(): void {
        this.closeGuard.assertMutable();
        this.queryPanel.assertLibraryDeparture();
    }
    /** All rejecting owners are checked before either consumer changes scope. */
    assertLibraryChange(library: { root: string; workspaceId?: string } | null): void {
        this.closeGuard.assertMutable();
        this.queryPanel.assertLibraryChange(library);
    }
    setLibrary(library: {
        root: string;
        workspaceId?: string;
    } | null, scope: string | null = null): void {
        this.assertLibraryChange(library);
        if (library?.root !== this.library?.root || library?.workspaceId !== this.library?.workspaceId) this.resetLibrarySearch();
        this.queryPanel.setLibrary(library);
        this.queryPanel.setScope(scope);
        this.library = library;
    }
    invalidateLibraryEnvironment(root = this.library?.root, nextLibrarySearch?: LibrarySearchResults): void { if (this.closeGuard.frozen) return;
        if (root) {
            if (root === this.library?.root) this.resetLibrarySearch(nextLibrarySearch);
            this.knowledgePanel.environmentChanged(root);
            this.queryPanel.environmentChanged(root);
        }
    }
    noteSaved(root: string, committed?: { sessionId: string; source: string }): void {
        if (root !== this.library?.root) { this.invalidateLibraryEnvironment(root); return; }
        const hit = this.librarySearch.hits[this.librarySearch.selected];
        const basis = committed ? this.librarySearchDrafts.get(committed.sessionId) : undefined;
        const changes = basis && !basis.invalid && hit?.entityKey === basis.entityKey && hit.sourceHash === basis.sourceHash &&
            basis.source === committed?.source ? basis.changes : undefined;
        this.invalidateLibraryEnvironment(root, this.librarySearch.afterSave(changes));
    }
    private resetLibrarySearch(next = new LibrarySearchResults("")): void {
        this.librarySearchScope++;
        this.closeLibrarySearchDialog?.();
        this.librarySearch = next;
        this.librarySearchDrafts.clear();
    }
    observeLibrarySearchDraft(sessionId: string, previousInputId: string, inputId: string, changes: ChangeDesc, source: string): void {
        const basis = this.librarySearchDrafts.get(sessionId);
        if (!basis || basis.invalid) return;
        if (basis.inputId !== previousInputId || basis.source.length !== changes.length || source.length !== changes.newLength) {
            basis.invalid = true;
            return;
        }
        basis.changes = basis.changes ? basis.changes.composeDesc(changes) : changes;
        basis.inputId = inputId; basis.source = source;
    }
    private librarySearchContext() {
        const library = this.library;
        if (!library?.workspaceId) throw new UiError(uiMessage("workspaceTools.openLibraryFirst"));
        const root = library.root, scope = this.librarySearchScope;
        const currentLibrary = () => this.librarySearchScope === scope && this.library?.root === root && this.library.workspaceId === library.workspaceId;
        return { root, workspaceId: library.workspaceId, currentLibrary };
    }
    private async loadLibrarySearch(context: ReturnType<WorkspaceTools["librarySearchContext"]>, needle: string, after?: string): Promise<SearchPage> {
        const page = await api<SearchPage>("/api/knowledge/search", {root:context.root, needle, after});
        if (!context.currentLibrary()) throw new UiError(uiMessage("queryHit.changed"));
        return page;
    }
    findInLibrary(text = ""): void {
        if (this.closeLibrarySearchDialog || this.librarySearchStepping) return;
        const context = this.librarySearchContext();
        const writing = this.host.getDocument(), selection = this.host.sourceInsertionRange();
        const end = this.closeGuard.begin();
        const initial = text.trim();
        const changedNeedle = initial && initial !== this.librarySearch.needle;
        const state = changedNeedle ? new LibrarySearchResults(initial) : this.librarySearch.afterReopen();
        if (!changedNeedle) this.librarySearch = state;
        const finish = () => { this.closeLibrarySearchDialog = undefined; end(); };
        const preview = this.host.previewLibrarySearch;
        try {
            this.closeLibrarySearchDialog = openLibrarySearch(state, {
                end: finish,
                remember: next => {
                    if (this.librarySearch !== next) this.librarySearchDrafts.clear();
                    this.librarySearch = next;
                },
                load: (needle, after) => this.loadLibrarySearch(context, needle, after),
                insert: writing && selection && this.host.canEditSource() ? async source => {
                    if (!context.currentLibrary()) throw new UiError(uiMessage("queryHit.changed"));
                    const text = separateLinkFromSuffix(source, writing.source, selection.to);
                    await this.host.applyPatch({from:selection.to,to:selection.to,text},writing);
                } : undefined,
                notifyFailure: error => this.host.notify(error instanceof Error ? errorUiText(error) : uiMessage("error.invalidResponse"), true),
                open: (hit, needle, edit, dismiss) => this.closeGuard.run(() => this.openLibrarySearchHit(context, hit, needle, edit, dismiss)),
                preview: preview && ((hit, needle, releaseFocus, accepts) => this.closeGuard.run(() =>
                    preview(hit, needle, releaseFocus, () => context.currentLibrary() && accepts()))),
            });
        } catch (error) { finish(); throw error; }
    }
    canStepLibrarySearch(direction: -1 | 1): boolean { return this.librarySearch.canStep(direction); }
    async stepLibrarySearch(direction: -1 | 1): Promise<void> {
        if (this.closeLibrarySearchDialog || this.librarySearchStepping || !this.canStepLibrarySearch(direction)) return;
        const context = this.librarySearchContext(), state = this.librarySearch;
        await this.closeGuard.run(async () => {
            this.librarySearchStepping = true;
            try {
                while (!state.loaded || state.awaitingAnchor && state.next) {
                    const after = state.next ?? undefined;
                    state.addPage(await this.loadLibrarySearch(context, state.needle, after), after);
                }
                const index = state.stepIndex(direction);
                while (index === state.hits.length && state.next) {
                    const after = state.next;
                    state.addPage(await this.loadLibrarySearch(context, state.needle, after), after);
                }
                const hit = state.hits[index];
                if (!hit) return;
                if (await this.openLibrarySearchHit(context, hit, state.needle, false)) state.select(index);
            } finally { this.librarySearchStepping = false; }
        });
    }
    private rangeInLibrarySearchDraft(hit: LibraryHit, needle: string, saved: string, active: LibrarySearchDraftBasis): LibrarySearchRange | undefined {
        const basis = this.librarySearchDrafts.get(active.sessionId);
        const same = basis?.entityKey === hit.entityKey && basis.sourceHash === hit.sourceHash ? basis : undefined;
        if (same && (same.invalid || same.inputId !== active.inputId || same.source !== active.source))
            throw new UiError(uiMessage("queryHit.changed"));
        return librarySearchRange(hit, needle, saved, active.source, same?.changes);
    }
    private async openLibrarySearchHit(context: ReturnType<WorkspaceTools["librarySearchContext"]>, hit: LibraryHit, needle: string, edit: boolean, dismiss?: () => void): Promise<boolean> {
        const {root, workspaceId, currentLibrary} = context, origin = this.host.getDocument();
        const wasReading = this.host.isReadingOutline?.() === true;
        let checkedDraftBeforeOpen = false;
        if (!currentLibrary()) throw new UiError(uiMessage("queryHit.changed"));
        const receipt = await this.host.openResolved(() => api<OpenedDocument>("/api/data/open", {root,entityKey:hit.entityKey}), {
            current: currentLibrary,
            validate: async opened => {
                const digest = await sourceDigest(opened.source), current = this.host.getDocument();
                if (current?.sessionId !== origin?.sessionId || current?.inputId !== origin?.inputId ||
                    digest !== hit.sourceHash || opened.workspaceId !== workspaceId || hit.entityKey !== `weftext-node://${opened.workspaceId}/${opened.nodeId}`)
                    throw new UiError(uiMessage("queryHit.changed"));
                if (edit && (opened.readOnly === true || hit.kind !== "body" || hit.from === null))
                    throw new UiError(uiMessage("everydayWriting.writableSessionRequired"));
                if (!hit.annotation) {
                    const knownDraft = this.host.getLibrarySearchDraft?.(opened) ??
                        (origin?.nodeId === opened.nodeId && origin?.workspaceId === opened.workspaceId ? origin : undefined);
                    if (knownDraft) {
                        this.rangeInLibrarySearchDraft(hit, needle, opened.source, knownDraft);
                        checkedDraftBeforeOpen = true;
                    } else {
                        if (edit && opened.recoveredDraft != null && opened.recoveredDraft !== opened.source)
                            throw new UiError(uiMessage("queryHit.changed"));
                        librarySearchRange(hit, needle, opened.source);
                    }
                }
            },
        });
        if (!receipt?.isCurrent()) return false;
        const { opened } = receipt;
        if (hit.annotation) await this.show("knowledge");
        const active = this.host.getDocument();
        if (!receipt.isCurrent() || !currentLibrary() || !active || active.nodeId !== opened.nodeId || active.workspaceId !== opened.workspaceId)
            throw new UiError(uiMessage("queryHit.changed"));
        const basis = this.librarySearchDrafts.get(active.sessionId);
        const sameBasis = basis?.entityKey === hit.entityKey && basis.sourceHash === hit.sourceHash ? basis : undefined;
        let range: LibrarySearchRange | undefined;
        if (hit.annotation) {
            // The annotation ledger can change while the note's source digest stays the same.
            const annotation = this.knowledgePanel.currentAnnotation(hit.annotation);
            if (!annotation?.body.includes(needle)) throw new UiError(uiMessage("queryHit.changed"));
            range = annotation.thread.targetResolution === "exact" || annotation.thread.targetResolution === "mapped"
                ? annotation.thread.sourceLocation : undefined;
            if (range && (!Number.isSafeInteger(range.from) || !Number.isSafeInteger(range.to) || range.from < 0 || range.to < range.from ||
                range.to > active.source.length || !sourceBoundary(active.source, range.from) || !sourceBoundary(active.source, range.to)))
                throw new UiError(uiMessage("queryHit.changed"));
        } else {
            try { range = this.rangeInLibrarySearchDraft(hit, needle, opened.source, active); }
            catch (error) {
                if (!edit && !checkedDraftBeforeOpen && opened.recoveredDraft != null && active.source !== opened.source)
                    throw new UiError(uiMessage("librarySearch.draftLocationChanged"));
                throw error;
            }
        }
        if (!sameBasis && active.inputId !== undefined && active.source === opened.source)
            this.librarySearchDrafts.set(active.sessionId, {entityKey: hit.entityKey, sourceHash: hit.sourceHash, inputId: active.inputId, source: active.source});
        // A modal must release focus before the verified hit can be selected.
        dismiss?.();
        await this.host.revealLibrarySearchHit(range, edit ? "edit" : wasReading || opened.readOnly ? "read" : "current");
        if (hit.annotation) this.knowledgePanel.revealAnnotation(hit.annotation);
        return true;
    }
    async search(text: string, includeBody: boolean): Promise<void> {
        return this.closeGuard.run(async () => {
            this.queryPanel.setSearch(text, includeBody);
            await this.show("query");
        });
    }
    showBoardCapture(root: string, parent: string, status: string, created: NonNullable<PanelHost["created"]>): Promise<void> {
        return this.queryPanel.showBoardCapture(root, parent, status, created);
    }
    openQueryOutput(query: FrozenQuery): void { if (this.closeGuard.frozen) return; this.outputPanel.open(query); }
    openResource(documentBasis: OpenedDocument, target: ResourceOpenTarget, release?: () => void): void {
        const end = this.closeGuard.begin();
        const dialog = document.createElement("dialog");
        dialog.className = "modal";
        const title = document.createElement("h2");
        setUiText(title, uiMessage("workspaceTools.noteResources"));
        const container = document.createElement("div");
        // A read-only resource view owns the exact resolved session, independently
        // of a conflicting editor Draft or a later active-tab change.
        const writing = this.host.getDocument(), insertion = this.host.sourceInsertionRange();
        let inserted = false, pageIndex = target.pageIndex, pageLoading = false, citationGeneration = 0;
        const citations = document.createElement("details"), summary = document.createElement("summary"), rows = document.createElement("div");
        const filter = document.createElement("input"), filterLabel = document.createElement("label"), status = document.createElement("p"), coverage = document.createElement("p");
        filter.type = "checkbox";
        filterLabel.append(filter, uiTextNode(uiMessage("pdfEvidence.filterExactTextRange")));
        filterLabel.hidden = true;
        status.setAttribute("role", "status");
        let selectedText: PdfTextRange | null = null, citationActivation = 0;
        let loadedCitations: { complete: boolean; items: { row: HTMLElement; location: PdfCitationLocation | null }[] } | null = null;
        let materialUnavailable: UiText | null = null;
        const paintCitations = () => {
            filterLabel.hidden = !selectedText || !loadedCitations;
            if (!loadedCitations) return;
            const filterRange = filter.checked ? selectedText : null;
            let shown = 0;
            for (const { row, location } of loadedCitations.items) {
                row.hidden = !!filterRange && pageIndex !== undefined && !matchesPdfCitationText(location, pageIndex, filterRange);
                if (!row.hidden) shown++;
            }
            setUiText(status, filterRange && !shown ? uiMessage("pdfEvidence.noMatchingTextRange")
                : loadedCitations.complete && !shown ? uiMessage("pdfEvidence.none") : "");
            setUiText(coverage, loadedCitations.complete ? "" : uiMessage("pdfEvidence.partial"));
        };
        const clearCitations = () => {
            citationGeneration++;
            loadedCitations = null;
            rows.replaceChildren();
            setUiText(status, materialUnavailable ?? "");
            setUiText(coverage, "");
            paintCitations();
        };
        filter.onchange = () => { citationActivation++; paintCitations(); };
        const listResources = async (sessionId: string) => decodeResourceList(await api("/api/resources/list", { sessionId }));
        const controller = mountResourceViewer(container, {
            context: () => ({ sessionId: documentBasis.sessionId }),
            pageChanged: index => {
                pageIndex = index;
                pageLoading = index === undefined;
                selectedText = null;
                filter.checked = false;
                clearCitations();
                if (citations.open && !pageLoading) void loadCitations();
            },
            pdfTextSelectionChanged: (index, range) => {
                if (pageLoading || index !== pageIndex) return;
                if (filter.checked && (selectedText?.from !== range?.from || selectedText?.to !== range?.to))
                    citationActivation++;
                selectedText = range;
                if (!range) filter.checked = false;
                paintCitations();
            },
            list: listResources,
            read: (sessionId, resource, revision) => apiBlob("/api/resources/read", { sessionId, resource, revision }),
            insertCitation: writing && insertion && this.host.canEditSource() ? async source => {
                if (inserted) throw new UiError(uiMessage("pdfEvidence.alreadyInserted"));
                const text = separateLinkFromSuffix(source, writing.source, insertion.to);
                await this.host.applyPatch({from:insertion.to, to:insertion.to, text}, writing);
                inserted = true;
            } : undefined,
            notify: this.host.notify,
        }, target);
        const close = (): void => { controller.dispose(); dialog.close(); dialog.remove(); release?.(); end(); };
        setUiText(summary, uiMessage("pdfEvidence.citingNotes"));
        citations.append(summary, filterLabel, rows, coverage, status);
        const loadCitations = async () => {
            if (!citations.open || pageLoading || materialUnavailable) return;
            const ticket = ++citationGeneration;
            const citationPage = pageIndex;
            const current = () => ticket === citationGeneration && dialog.open && citations.open;
            try {
                const result = await api<{ complete: boolean; hits: {entityKey:string; sourceHash:string; label:string; from:number; to:number; excerpt:string; location:PdfCitationLocation | null}[] }>("/api/knowledge/resource-citations",
                    {sessionId:documentBasis.sessionId, resource:target.resource, revision:target.revision, pageIndex:citationPage});
                if (!current()) return;
                rows.replaceChildren();
                loadedCitations = { complete: result.complete, items: [] };
                for (const hit of result.hits) {
                    const row = document.createElement("div");
                    const link = this.button(hit.label, async () => {
                        const activation = ++citationActivation;
                        const stillCurrent = () => activation === citationActivation && current() && row.isConnected && !row.hidden;
                        if (!stillCurrent()) return;
                        const receipt = await this.host.openResolved(() => api<OpenedDocument>("/api/data/open", {root:documentBasis.root,entityKey:hit.entityKey}), {
                            current: stillCurrent,
                            validate: async opened => {
                                if (opened.root !== documentBasis.root || opened.workspaceId !== documentBasis.workspaceId
                                    || !opened.nodeId || `weftext-node://${opened.workspaceId}/${opened.nodeId}` !== hit.entityKey
                                    || !Number.isSafeInteger(hit.from) || !Number.isSafeInteger(hit.to) || hit.from < 0 || hit.to <= hit.from
                                    || !sourceBoundary(opened.source, hit.from) || !sourceBoundary(opened.source, hit.to)
                                    || await sourceDigest(opened.source) !== hit.sourceHash)
                                    throw new UiError(uiMessage("queryHit.changed"));
                                if (!stillCurrent()) return;
                                // A saved note can still contain this link after the material changes.
                                // Recheck only this owner's manifest before adopting the note.
                                const list = await listResources(documentBasis.sessionId).catch(error => {
                                    if (stillCurrent()) setUiText(status, errorUiText(error));
                                    throw error;
                                });
                                if (!stillCurrent()) return;
                                const material = list.resources.find(resource => resource.resource === target.resource);
                                let error = material ? resourceOpenError({
                                    resource: target.resource, revision: target.revision, pageIndex: citationPage,
                                    rectangle: hit.location?.rectangle, textRange: hit.location?.textRange,
                                }, material) : uiMessage("media.resourceOutsideAuthorizedManifest");
                                if (!error && material?.currentness !== "accepted")
                                    error = uiMessage("mediaSelection.resourceIdentityChanged");
                                if (!error && hit.location?.pageIndex !== citationPage)
                                    error = uiMessage("mediaSelection.exactPdfPageUnavailable");
                                if (error) {
                                    materialUnavailable = error;
                                    clearCitations();
                                    throw new UiError(error);
                                }
                            },
                        });
                        if (!stillCurrent() || !receipt?.isCurrent()) return;
                        const { opened } = receipt;
                        const active = this.host.getDocument();
                        if (!active || active.source !== opened.source || active.nodeId !== opened.nodeId
                            || active.workspaceId !== opened.workspaceId || hit.from < 0 || hit.to > active.source.length)
                            throw new UiError(uiMessage("queryHit.changed"));
                        close();
                        this.host.selectSource(hit.from, hit.to);
                    });
                    const excerpt = document.createElement("p");
                    excerpt.textContent = hit.excerpt;
                    row.append(link, excerpt);
                    rows.append(row);
                    loadedCitations.items.push({ row, location: hit.location });
                }
                paintCitations();
            } catch(e) { if (current()) this.host.notify(e instanceof Error ? errorUiText(e) : uiMessage("error.invalidResponse"), true); }
        };
        citations.ontoggle = () => { if (citations.open) void loadCitations(); else clearCitations(); };
        dialog.append(title, container, citations, this.button(uiMessage("common.close"), close));
        dialog.oncancel = event => { event.preventDefault(); close(); };
        document.body.append(dialog);
        dialog.showModal();
    }
    /** Opening a view never replaces another view or its proposal owner. */
    async show(kind: WorkspaceViewKind): Promise<void> {
        return this.closeGuard.run(async () => {
            if (kind !== "outline") await this.host.beforeAction();
            if (!this.presentation) throw new Error("Workspace dock is not attached");
            this.presentation.reveal(kind);
            await this.refreshView(kind);
        });
    }
    /** Only toolbar switches use toggle; explicit open actions always use show. */
    private async toggle(kind: WorkspaceViewKind): Promise<void> {
        return this.closeGuard.run(async () => {
            if (kind !== "outline") await this.host.beforeAction();
            if (!this.presentation) throw new Error("Workspace dock is not attached");
            if (this.presentation.visible(kind)) {
                this.presentation.hide(kind);
                return;
            }
            this.presentation.reveal(kind);
            await this.refreshView(kind);
        });
    }
    setReadingHeading(snapshot: OutlineSnapshot["snapshot"] | null, key?: string): void {
        this.outlinePanel.setReadingHeading(snapshot, key);
    }
    /** Accepted native projections can refresh navigation without a preview surface. */
    refreshOutline(): void {
        if (this.closeGuard.frozen) return;
        this.outlinePanel.refresh();
    }
    /** Dock-tab activation reads the current context without settling author input. */
    async refreshView(kind: WorkspaceViewKind): Promise<void> {
        return this.closeGuard.run(async () => {
            if (kind === "outline")
                this.outlinePanel.refresh();
            else if (kind === "data")
                await this.propertyPanel.refresh();
            else if (kind === "query")
                await this.queryPanel.refresh();
            else
                await this.knowledgePanel.refresh();
        });
    }
    async annotateSelection(): Promise<void> {
        const selection = this.context()?.selection;
        if (!selection) throw new UiError(uiMessage("knowledge.selectExactSourceRange"));
        await this.beginSelectionReview(selection, "comment");
    }
    async beginSelectionReview(selection: NonNullable<KnowledgeContext["selection"]>, kind: "comment" | "suggestion"): Promise<void> {
        const basis = this.context();
        if (!basis) throw new UiError(uiMessage("shell.openNoteFirst"));
        await this.show("knowledge");
        this.knowledgePanel.beginSelectionReview({ ...basis, selection }, kind);
    }
    async revealReview(workspaceId: string, nodeId: string, id: string): Promise<void> {
        const active = this.host.getDocument();
        if (!active || active.workspaceId !== workspaceId || active.nodeId !== nodeId) throw new UiError(uiMessage("queryHit.changed"));
        await this.show("knowledge");
        if (this.host.getDocument()?.sessionId !== active.sessionId) throw new UiError(uiMessage("queryHit.changed"));
        this.knowledgePanel.revealAnnotation(id, true);
    }
    selectKnowledgeTab(tab: import("./knowledge-panel").KnowledgePanelTab): void {
        if (this.closeGuard.frozen) return;
        const visible = this.viewVisible("knowledge");
        this.presentation?.reveal("knowledge");
        this.knowledgePanel.selectTab(tab);
        if (!visible)
            void this.refreshView("knowledge").catch(error => this.host.notify(errorUiText(error), true));
    }
    /** Selection/adoption must renew an open property consumer even when its
     * empty or previous form owns focus. Body edits keep their debounce below. */
    async selectedDocumentChanged(): Promise<void> {
        if (this.closeGuard.frozen) return;
        return this.closeGuard.run(async () => {
            this.knowledgePanel.contextChanged();
            this.outlinePanel.refresh();
            if (this.viewVisible("data")) {
                clearTimeout(this.refreshTimer);
                await this.propertyPanel.refresh();
            }
            if (this.viewVisible("knowledge") || this.knowledgePanel.backgroundEnabled() || !this.host.getDocument())
                await this.knowledgePanel.refresh();
        });
    }
    documentChanged(): void { if (this.closeGuard.frozen) return;
        this.knowledgePanel.contextChanged();
        clearTimeout(this.refreshTimer);
        this.outlinePanel.invalidate();
        this.knowledgePanel.attachSurface(null);
        // A known moved writer has no current consumer context until explicit
        // comparison. This retires snapshots/late delivery without reading paths.
        if (!this.host.getDocument())
            void this.knowledgePanel.refresh().catch(error => this.host.notify(String(error), true));
        this.refreshTimer = setTimeout(() => {
            if (this.closeGuard.frozen) return;
            if (this.viewVisible("data") && !this.views.data.contains(document.activeElement))
                void this.propertyPanel.refresh().catch(error => this.host.notify(String(error), true));
            if (this.viewVisible("query") && !this.views.query.contains(document.activeElement))
                this.queryPanel.documentChanged();
            if (this.viewVisible("knowledge") || this.knowledgePanel.backgroundEnabled())
                void this.knowledgePanel.refresh().catch(error => this.host.notify(errorUiText(error), true));
        }, 450);
    }
    async refreshAfterSync(root: string): Promise<void> {
        return this.closeGuard.run(async () => {
            clearTimeout(this.refreshTimer);
            // Retire pre-sync knowledge before any other consumer can await.
            this.knowledgePanel.environmentChanged(root);
            this.outlinePanel.refresh();
            const sameRoot = (value?: string): boolean => value?.replaceAll("\\", "/").replace(/\/$/, "").toLowerCase() === root.replaceAll("\\", "/").replace(/\/$/, "").toLowerCase();
            // Query results depend on the library, even without an open source. The
            // panel retains its current plan/parameters; frozen outputs stay frozen.
            if (sameRoot(this.library?.root))
                await this.queryPanel.refresh();
            if (!this.host.getDocument()) {
                if (this.viewVisible("data"))
                    await this.propertyPanel.refresh();
                await this.knowledgePanel.refresh();
                return;
            }
            if (!sameRoot(this.host.getDocument()?.root))
                return;
            if (this.viewVisible("data"))
                await this.propertyPanel.refresh();
            // Knowledge refresh also renews the selected media/annotation catalog.
            // Its own input guard retains an actively edited review form.
            if (this.viewVisible("knowledge") || this.knowledgePanel.backgroundEnabled())
                await this.knowledgePanel.refresh();
        });
    }
    async projectionChanged(surface: HTMLElement | null, mappings: KnowledgeTextMapping[]): Promise<void> {
        return this.closeGuard.run(async () => {
            this.outlinePanel.refresh();
            this.knowledgePanel.attachSurface(surface, mappings);
            // Knowledge discovery observes the projection; it must never delay body
            // installation or an unrelated property/navigation action. Default-off
            // hints also avoid compiling other notes while this panel is closed.
            if (this.host.getDocument()?.nodeId && (this.viewVisible("knowledge") || this.knowledgePanel.backgroundEnabled()))
                void this.knowledgePanel.refresh().catch(error => this.host.notify(String(error), true));
        });
    }
    attachSurface(surface: HTMLElement | null, mappings: KnowledgeTextMapping[] = []): void { if (this.closeGuard.frozen) return; this.knowledgePanel.attachSurface(surface, mappings); }
    private async importResource(file: File, sessionId: string): Promise<void> {
        return this.closeGuard.run(async () => {
            if (this.pendingImport) {
                const pending = this.pendingImport;
                const status = decodeKnowledgeDelivery(await api<KnowledgeReceipt>("/api/operations/status", { operationId: pending.plan.operationId, context: pending.context }));
                if (status.operationId !== pending.plan.operationId)
                    throw new UiError(uiMessage("error.invalidResponse"));
                if (pending.receipt && originalCommitted(pending.receipt) && !originalCommitted(status))
                    throw new UiError(uiMessage("workspaceTools.importCommittedStatusMismatch"));
                pending.receipt = status;
                if (originalCommitted(status)) {
                    if (!committedDeliveryComplete(status)) this.invalidateLibraryEnvironment(pending.context.root);
                    const delivered = await deliverCommitted(status, value => this.host.applyReceipt(value, pending.context));
                    pending.receipt = delivered;
                    if (!committedDeliveryComplete(delivered))
                        throw new UiError(originalDeliveryErrors(delivered).length ? joinUiText(originalDeliveryErrors(delivered), "\n") : uiMessage("workspaceTools.resourceImportDeliveryPending"));
                    this.pendingImport = null;
                    this.host.notify(uiMessage("workspaceTools.previousResourceImportConfirmed"));
                    return;
                }
                if (status.status === "resolved") {
                    this.pendingImport = null;
                    throw new UiError(uiMessage("workspaceTools.originalImportEnded"));
                }
                throw new UiError(uiMessage("workspaceTools.originalImportPending"));
            }
            if (file.size > 64 * 1024 * 1024)
                throw new UiError(uiMessage("workspaceTools.resourceSizeLimit"));
            await this.host.beforeAction();
            const context = this.context();
            if (!context || context.sessionId !== sessionId)
                throw new UiError(uiMessage("workspaceTools.noteChangedSelectResourceAgain"));
            const array = new Uint8Array(await file.arrayBuffer());
            let binary = "";
            for (let index = 0; index < array.length; index += 8192)
                binary += String.fromCharCode(...array.subarray(index, index + 8192));
            const plan = await api<KnowledgePlan>("/api/resources/prepare-import", { sessionId, name: file.name, bytes: btoa(binary), operationId: operationId() });
            const dialog = document.createElement("dialog");
            dialog.className = "modal";
            const title = document.createElement("h2");
            setUiText(title, uiMessage("workspaceTools.importResource"));
            const description = document.createElement("p");
            setUiText(description, displayMessage("workspaceTools.resourceCopyDescription", { p0: uiDisplayParameter(file.name), p1: uiDisplayParameter(file.size.toLocaleString()) }));
            const list = document.createElement("ul");
            for (const change of plan.changes ?? []) {
                const item = document.createElement("li");
                setUiText(item, change.path ?? uiMessage("workspaceTools.currentResourceManifest"));
                list.append(item);
            }
            dialog.append(title, description, list);
            document.body.append(dialog);
            const accepted = await new Promise<boolean>(resolve => {
                const finish = (result: boolean): void => { dialog.close(); dialog.remove(); resolve(result); };
                dialog.append(this.button(uiMessage("common.cancel"), () => finish(false)), this.button(uiMessage("workspaceTools.import"), () => finish(true)));
                dialog.oncancel = event => { event.preventDefault(); finish(false); };
                dialog.showModal();
            });
            if (!accepted)
                return;
            this.pendingImport = { plan, context };
            try {
                const result = await this.commit(plan, context);
                this.pendingImport.receipt = result;
                if (committedDeliveryComplete(result))
                    this.pendingImport = null;
                else
                    throw new UiError(originalDeliveryErrors(result).length ? joinUiText(originalDeliveryErrors(result), "\n") : uiMessage("workspaceTools.originalImportResultPending"));
            }
            catch (error) {
                this.host.notify(uiMessage("workspaceTools.resourceImportUnconfirmed"), true);
                throw error;
            }
        });
    }
    private async commit(plan: KnowledgePlan, context: KnowledgeContext): Promise<KnowledgeReceipt> {
        return this.closeGuard.run(async () => {
            if (!sameKnowledgeBasis(context, this.context()))
                throw new UiError(uiMessage("workspaceTools.draftChangedPrepareAgain"));
            if (plan.draftOnly === true) {
                const edit = plan.edit as SourcePatch | undefined;
                if (!edit || typeof edit.from !== "number" || typeof edit.to !== "number" || typeof edit.text !== "string" || typeof plan.source !== "string")
                    throw new UiError(uiMessage("workspaceTools.linkSourceChangesIncomplete"));
                if (context.source.slice(0, edit.from) + edit.text + context.source.slice(edit.to) !== plan.source)
                    throw new UiError(uiMessage("workspaceTools.linkProposalPreviewMismatch"));
                await this.host.applyPatch(edit, context);
                this.host.notify(uiMessage("workspaceTools.linkUpdatedInDraft"));
                return { status: "committed", operationId: plan.operationId };
            }
            const receipt = decodeKnowledgeDelivery(await api<KnowledgeReceipt>("/api/operations/commit", { operationId: plan.operationId, planId: plan.planId, context }));
            if (receipt.operationId !== plan.operationId)
                throw new UiError(uiMessage("error.invalidResponse"));
            // Delivery errors still describe a known library commit; their early
            // return in deliverCommitted cannot leave pre-commit reads eligible.
            if (originalCommitted(receipt) && !committedDeliveryComplete(receipt)) this.invalidateLibraryEnvironment(context.root);
            const delivered = await deliverCommitted(receipt, value => this.host.applyReceipt(value, context));
            if (!committedDeliveryComplete(delivered))
                this.host.notify(uiMessage("workspaceTools.committedUiUpdateIncomplete"), true);
            return delivered;
        });
    }
    private async showStyles(): Promise<void> {
        return this.closeGuard.run(async () => {
            const library = this.library;
            if (!library?.workspaceId)
                throw new UiError(uiMessage("workspaceTools.openLibraryBeforeStyle"));
            await this.host.beforeAction();
            const root = library.root;
            const controller = await openLibraryStylePanel({
                read: () => api("/api/styles/read", { root }),
                prepare: request => api("/api/styles/prepare", { root, ...request }),
                apply: request => api("/api/styles/apply", { root, ...request }),
                committed: () => this.invalidateLibraryEnvironment(root),
                openSource: path => this.host.openDocument(path, root),
                onApplied: () => this.host.stylesChanged(root), operationId,
            }, this.styles.get(root));
            this.styles.set(root, controller);
        });
    }
}
