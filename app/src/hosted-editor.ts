import { directQueryField } from "./query-panel";
import { UiError } from "./ui-locale";
import { disposeUiTree } from "./ui-locale";
import {decodeErrorDescription,descriptionUiText,type ErrorDescription} from "./ui-diagnostics";
import { uiDisplayParameter } from "./ui-locale";
import { message as uiMessage, displayMessage, setUiText, setUiAttr, setUiValidity, uiTextNode, uiTextValue, errorUiText, type UiText } from "./ui-locale";
import { SourceEditor, sourceBoundary, type SourcePatch } from "./editor";
import { readingAppearanceControls } from "./reading-appearance";
import { installWritingContext } from "./writing-context";
import { everydayWritingCommands } from "./everyday-writing";
import type { EverydayCommand } from "./everyday-navigation";
import { EmbeddedQueryController, sameQueryBasis, queryBasisWire, type EmbeddedQueryBasis } from "./embedded-query";
import type { QueryResult, QueryRow } from "./query-panel";
import type { HostedRequests } from "./hosted-query";
import type { QueryPlan } from "./query-plan";
import type { FrozenQuery } from "./export-state";
import type { AuthorInputFactory } from "./author-input";
import { decodeEditorMapResponse, WritingController, groupWritingRenderNodes, groupWritingEmptySlots, writingStructureIndex, type WritingMap, type WritingRange } from "./writing";
import { createWritingCommandGroups, createStructureControls, insertWritingLink, type WritingControlOptions } from "./writing-controls";
import { WorkspaceRibbon } from "./workspace-chrome";
import "./workspace-chrome.css";
import { createMathSelectionControls } from "./math-selection";
import { mountDocumentNotes, openDocumentNotes, retireDocumentNotes, type DocumentNotesMount } from "./document-notes";
import { AuthoringAssetsAdapter } from "./authoring-assets-adapter";
import { documentNotesHost, numberingHost, personalNumberingKeys, personalNumberingVisible, markPersonalHeading, displayPersonalHeadings, type AuthoringPanelsEnvironment } from "./authoring-panels-adapter";
import { openNumberingPanel } from "./numbering-panel";
import { headingMatchesDisplay, type StructureHeading } from "./heading-structure-state";
import { DeferredPaint } from "./deferred-paint";
import "./document-notes.css";
import { nativeElement } from "./native-node";
import { OfflineFontLoader } from "./font-readiness";
import type { Origin, RenderNode, SyntaxToken, ViewMode } from "./types";
import "./writing.css";
import "./hosted-editor.css";
import "./embedded-query.css";
import type { HostedQueryDependencies } from "./hosted-query-state";
import { HostedEditorPersonalInput } from "./hosted-editor-personal-input";
import type { InputOrigin } from "./source-input-origin";
interface Projection {
    ok: boolean;
    tree: RenderNode | null;
    source: string;
    serial: number;
    failure: ErrorDescription|null;
    sourceInfo: {
        syntaxTokens: SyntaxToken[];
        notes?: import("./document-notes").NotesSourceMap;
    };
}
interface HostedScrollPosition {
    scroll: number;
    sourceScroll: number;
    surfaceScrollTop: number;
}
export interface HostedEditorQueryHost {
    rowFieldActions?: { canEdit(resource: string, id: string): boolean; open(resource: string, id: string): Promise<void> };
    openRow(row: QueryRow, plan: QueryPlan | null): Promise<void>;
    canOpenRow(row: QueryRow, plan: QueryPlan | null): boolean;
    openOwner(origin: Origin): Promise<void>;
    output(query: FrozenQuery, result: QueryResult): void | Promise<void>;
    modeChanged?(): void;
    beforeLocation?(): void;
    focusRevision?(): number;
    filterFocused?(): boolean;
    showHeadingStructure?(): void | Promise<void>;
    navigateReference?(reference: string): Promise<void>;
    navigateResource?(reference: string): Promise<void>;
    dependencies?(): HostedQueryDependencies;
    personalInputChanged?(): void;
    authorInputs?: AuthorInputFactory;
}
const modes: [
    ViewMode,
    UiText
][] = [["source", uiMessage("hostedEditor.modeSource")], ["styled", uiMessage("hostedEditor.modeStyledSource")], ["focus", uiMessage("hostedEditor.modeSyntaxOnDemand")], ["write", uiMessage("hostedEditor.modeVisualWriting")], ["read", uiMessage("hostedEditor.modeReading")]] as const;
function node<K extends keyof HTMLElementTagNameMap>(tag: K, text: UiText = "", name = ""): HTMLElementTagNameMap[K] { const el = document.createElement(tag); setUiText(el, text); el.className = name; return el; }
/** One actual buffer and undo history; remote endpoints propose native patches. */
export class HostedEditor {
    private editor?: SourceEditor;
    private writing?: WritingController;
    private sessionId = "";
    private resource = "";
    private blocked = true;
    private paused = false;
    // A paused editor keeps its old ID only until its local literal has
    // settled. All remote uses of the session stop at the start of pause.
    private get retiring(): boolean { return this.paused && !!this.sessionId; }
    private mode: ViewMode = "styled";
    private projection?: Projection;
    private deferredPaint = new DeferredPaint();
    private generation = 0;
    private timer?: ReturnType<typeof setTimeout>;
    private ribbon = new WorkspaceRibbon();
    private externalRibbon = false;
    private commandOwner?: SourceEditor;
    private readingAppearance?: HTMLElement;
    private viewControls = node("div", "", "hosted-modes");
    private editControls = node("div", "", "hosted-edit-controls");
    private notesControls = node("div", "", "hosted-notes-controls");
    private formatControls = node("div", "", "hosted-format-controls");
    private insertControls = node("div", "", "hosted-insert-controls");
    private modeControls = new Map<ViewMode, HTMLButtonElement>();
    private queryPreviewControl?: HTMLButtonElement;
    private collapseSyntaxControl?: HTMLButtonElement;
    private sourceHost = node("div", "", "hosted-source");
    private flow = node("div", "", "hosted-flow");
    private scrollHost: HTMLElement;
    private message = node("p", "", "hint");
    private fonts: OfflineFontLoader;
    private renderedMode?: ViewMode;
    private renderedBlocked?: boolean;
    private queries?: EmbeddedQueryController;
    private queryPreview = false;
    private notesMount?: DocumentNotesMount;
    private authoringAssets: AuthoringAssetsAdapter;
    private personalKeys?: ReturnType<typeof personalNumberingKeys>;
    private personalAudience = "";
    private retained = new Map<string, HostedScrollPosition & {
        editor: SourceEditor;
        paused: boolean;
        writing: WritingController;
        queries?: EmbeddedQueryController;
        mode: ViewMode;
    }>();
    private restoredView?: HostedScrollPosition & {
        current(): boolean;
        focusInput?(): void;
        appliedFocus?: number;
        resource: string;
    };
    private readonly personalInput = new HostedEditorPersonalInput(() => this.queryHost?.personalInputChanged?.(), error => this.error(error));
    constructor(private container: HTMLElement, private requests: HostedRequests, private changed: () => void, private save: () => void, private error: (e: Error) => void, private queryHost?: HostedEditorQueryHost) {
        this.scrollHost = container;
        this.fonts = new OfflineFontLoader({ fonts: document.fonts, readManifest: () => requests.request("fonts", undefined, { policy: "identity" }) });
        this.authoringAssets = new AuthoringAssetsAdapter({ request: (path, body) => requests.request(path, body, { policy: "scoped" }), prefix: "editor/endnotes-module", context: () => this.sessionId && !this.paused && !this.blocked && this.mode !== "read" && this.personalAudience ? { sessionId: this.sessionId, audience: this.personalAudience } : null, changed: async () => { this.projection = undefined; this.queries?.invalidate(); this.generation++; await this.compile(); } });
        container.classList.add("hosted-editor");
        this.message.setAttribute("role", "status");
        container.addEventListener("keydown", event => {
            if (event.defaultPrevented || event.isComposing || event.keyCode === 229 || this.composing || this.blocked || this.paused || this.mode !== "write" || !(event.ctrlKey || event.metaKey) || !["z", "y"].includes(event.key.toLowerCase()) || event.target instanceof Element && event.target.closest("input,textarea,[contenteditable=true],dialog,.embedded-query-builder,.embedded-query-parameters"))
                return;
            const writing = this.writing;
            if (!writing)
                return;
            event.preventDefault();
            const redo = event.shiftKey || event.key.toLowerCase() === "y";
            void (redo ? writing.redo() : writing.undo()).catch(this.error);
        });
    }
    /** Presentation owns no author/session state. Switching ribbon tabs never calls paint. */
    attachRibbon(ribbon: WorkspaceRibbon): void {
        if (this.ribbon === ribbon) return;
        this.clearRibbonGroups();
        if (!this.externalRibbon) this.ribbon.dispose();
        this.ribbon = ribbon;
        this.externalRibbon = true;
        if (this.editor && this.writing) this.syncCommandControls(this.editor, this.writing);
    }
    /** The containing workspace supplies its actual scroll surface before open. */
    attachScrollHost(host: HTMLElement): void {
        if (this.editor && host !== this.scrollHost) throw new Error("An active editor retains its scroll host");
        this.scrollHost = host;
    }
    private clearRibbonGroups(): void {
        for (const [tab, id] of [["home", "hosted-editor-history"], ["home", "hosted-editor-format"], ["insert", "hosted-editor-content"], ["insert", "hosted-editor-notes"], ["view", "hosted-editor-view"]] as const)
            this.ribbon.clearGroup(tab, id);
    }
    get value(): string { return this.writing?.recoverySource() ?? this.editor?.source ?? ""; }
    get authorInputId(): string { return this.editor?.authorInputId ?? ""; }
    get serial(): number { return this.editor?.generation ?? 0; }
    get viewMode(): ViewMode { return this.mode; }
    /** Only physically retained editor owners are open document tabs. */
    get openResources(): readonly string[] { return [...(this.resource && this.editor ? [this.resource] : []), ...this.retained.keys()]; }
    get selection(): {
        from: number;
        to: number;
    } | undefined { return this.editor?.selection; }
    captureNavigationInput(): () => boolean {
        // Settling a pending edit can change the source and serial. Only a
        // subsequent author edit changes the writer's input revision.
        const writing = this.writing, revision = writing?.inputRevision, sessionId = this.sessionId;
        return () => this.writing === writing && this.sessionId === sessionId && writing?.inputRevision === revision && !this.composing;
    }
    captureLocation(): () => boolean {
        const editor = this.editor, selection = editor?.view.state.selection;
        const focus = this.queryHost?.focusRevision?.(), restore = this.restoredView;
        const literalCurrent = this.writing?.captureLiteralLocation();
        // A pending visual edit installs a fresh CodeMirror selection itself.
        // In that case the writer tracks independent native and source caret moves.
        const settling = this.mode === "write" && this.writing?.state.pending;
        return () => {
            const current = this.queryHost?.focusRevision?.();
            return this.editor === editor && !this.composing && literalCurrent?.() !== false && (settling || editor?.view.state.selection === selection)
                && (current === focus || current === restore?.appliedFocus);
        };
    }
    get pausedSession(): boolean { return this.paused; }
    get composing(): boolean { return !!this.editor?.composing || !!this.writing?.state.composing; }
    personalInputRecords() {
        const editors = [...this.retained.values()].map(saved => saved.editor);
        if (this.editor)
            editors.push(this.editor);
        return this.personalInput.records(editors);
    }
    /** Bind a staged session's verified identity before its first author input.
     * A retained producer never changes the owner of already collected text. */
    personalInputReference(resource: string, reference: string, beforeBind?: () => void): void {
        // Check again before the workflow adopts another session. A new input
        // may have arrived while the target's reference was being qualified.
        const state = this.writing?.state;
        if (this.retiring || state?.pending || state?.composing || state?.busy)
            throw new UiError(uiMessage("writingState.inputPersistenceUnconfirmed"));
        this.personalInput.bindReference(resource, reference, beforeBind);
    }
    beginPersonalSave(operationId: string, submitted: string): Promise<void> {
        return this.personalInput.beginSave(
            () => ({ editor: this.editor, resource: this.resource, sessionId: this.sessionId, paused: this.paused }),
            () => this.composing, operationId, submitted,
        );
    }
    settlePersonalSave(operationId: string, committed: boolean): void {
        const editors = this.editor ? [this.editor] : [];
        for (const saved of this.retained.values())
            editors.push(saved.editor);
        this.personalInput.settleSave(editors, operationId, committed);
    }
    restorePersonalInput(value: string, origin: InputOrigin, baseHash: string, basis: EmbeddedQueryBasis): void {
        if (!this.editor || this.blocked || this.paused || this.composing || !sameQueryBasis({ sessionId: this.sessionId, source: this.value, serial: this.serial, inputId: this.authorInputId }, basis))
            throw new UiError(uiMessage("hostedEditor.draftOrSessionChanged"));
        this.editor.restorePersonalInput(value, origin, baseHash);
        this.schedule(0);
    }
    revealRendered(key: string, expected?: StructureHeading): boolean {
        if (this.paused || !this.current() || !this.flow.isConnected || !this.flow.getClientRects().length)
            return false;
        if (expected && !headingMatchesDisplay(this.projection?.tree, expected))
            return false;
        const target = Array.from(this.flow.querySelectorAll<HTMLElement>("[data-document-node-key]")).find(node => node.dataset.documentNodeKey === key);
        if (!target)
            return false;
        this.restoredView = undefined;
        this.queryHost?.beforeLocation?.();
        if (!target.hasAttribute("tabindex"))
            target.tabIndex = -1;
        target.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });
        target.focus({ preventScroll: true });
        return true;
    }
    checkNavigationCapacity(resource: string): void {
        if (this.resource !== resource && !this.retained.has(resource) && this.retained.size >= 15)
            throw new UiError(uiMessage("hostedEditor.retainedSessionLimit"));
    }
    commands(insertQuery?: () => Promise<void>): EverydayCommand[] { return everydayWritingCommands(this.writing, !this.blocked && !this.paused && this.mode !== "read" && !this.composing, insertQuery); }
    pauseSession(committedSession?: string): void {
        if (this.paused && !this.sessionId)
            return;
        if (committedSession !== undefined) {
            if (!committedSession || this.sessionId !== committedSession)
                throw new UiError(uiMessage("hostedEditor.draftOrSessionChanged"));
            // Invalidate even in-flight previews before checking IME and
            // surface leases. A subsequent flush retries detachment locally.
            this.paused = true;
            clearTimeout(this.timer);
            this.generation++;
            this.writing?.cancelDeferred();
            this.queries?.invalidate();
        }
        if (this.retiring)
            this.writing?.settleRetiredInput(this.sessionId);
        else
            this.writing?.assertCloseReady();
        this.writing?.detachSettledInputs();
        clearTimeout(this.timer);
        this.generation++;
        this.paused = true;
        this.sessionId = "";
        this.projection = undefined;
        this.authoringAssets.invalidate();
        if (this.writing)
            retireDocumentNotes(this.writing);
        this.queries?.invalidate();
        this.mode = "source";
        this.editor?.clearTokens();
        this.editor?.readOnly(this.blocked);
        this.paint(true);
        setUiText(this.message, uiMessage("hostedEditor.structureSessionPaused"));
    }
    pauseRetainedAlias(resource: string, reference: string): void {
        const saved = this.retained.get(resource);
        if (saved && this.personalInput.reference(resource) === reference)
            saved.paused = true;
    }
    pausedAlias(resource: string, reference: string, local?: { source: string; inputId?: string }) {
        let owner: { resource: string; source: string; inputId: string } | undefined;
        for (const [key, saved] of this.retained) {
            if (!saved.paused || key === resource || this.personalInput.reference(key) !== reference) continue;
            if (owner) throw new UiError(uiMessage("hostedShell.bothDraftsRetainedCompareMerge"));
            owner = { resource: key, source: saved.editor.source, inputId: saved.editor.authorInputId };
        }
        const currentAlias = this.paused && this.resource !== resource && this.personalInput.reference(this.resource) === reference;
        const target = this.resource === resource ? this.editor : this.retained.get(resource)?.editor;
        if ((owner || currentAlias) && target && (target.authorInputId !== local?.inputId || target.source !== local.source))
            throw new UiError(uiMessage("hostedEditor.draftOrSessionChanged"));
        return owner;
    }
    rebindResourceAlias(resource: string, from: string): void {
        // Only after the target cache has accepted the verified input may
        // the retained editor (including history and selection) change tabs.
        const saved = this.retained.get(from);
        if (saved?.paused) {
            this.personalInput.rebindAlias(saved.editor, resource);
            this.retained.delete(from);
            if (resource === this.resource) this.clear(false);
        } else {
            if (from !== this.resource || !this.editor || !this.paused || this.retiring)
                throw new UiError(uiMessage("hostedEditor.aliasRebindRequiresPausedEditor"));
            this.personalInput.rebindAlias(this.editor, resource);
            this.resource = resource;
        }
        const projection = this.retained.get(resource);
        if (projection) {
            projection.queries?.dispose();
            projection.writing.dispose();
            projection.editor.destroy();
            this.retained.delete(resource);
        }
        if (saved) this.retained.set(resource, saved);
    }
    selectSourceRange(from: number, to: number): void {
        const blocked = this.writing?.sourceJumpBlocked;
        if (blocked) throw new UiError(blocked);
        if (!this.editor || this.writing?.state.composing || !Number.isSafeInteger(from) || !Number.isSafeInteger(to) || from < 0 || to < from || to > this.value.length || !sourceBoundary(this.value, from) || !sourceBoundary(this.value, to))
            throw new UiError(uiMessage("hostedEditor.sourceOccurrenceExactRangeMissing"));
        this.restoredView = undefined;
        this.queryHost?.beforeLocation?.();
        this.applyMode(this.editor, "source");
        this.editor.select(from, to);
    }
    locateNodeFragment(origin: Origin, basis: EmbeddedQueryBasis): void {
        if (!this.editor || this.writing?.state.composing || !sameQueryBasis({ sessionId: this.sessionId, source: this.value, serial: this.serial, inputId: this.authorInputId }, basis) || origin.isMain !== true || origin.path !== `resource:${this.resource}` || !sourceBoundary(basis.source, origin.utf16From) || !sourceBoundary(basis.source, origin.utf16To) || basis.source.slice(origin.utf16From, origin.utf16To) !== origin.raw)
            throw new UiError(uiMessage("hostedEditor.targetDraftChangedDuringLocation"));
        // Selecting the actual native author range changes neither source nor Undo.
        this.selectSourceRange(origin.utf16From, origin.utf16To);
    }
    set disabled(value: boolean) {
        this.editor?.readOnly(value || this.mode === "read" || this.paused && this.mode !== "source");
        if (this.blocked === value)
            return;
        if (value)
            this.editor?.clearTokens();
        this.blocked = value;
        this.paint(true);
    }
    async flush(): Promise<void> {
        if (this.retiring) this.pauseSession();
        else await this.writing?.settleForCommand();
    }
    async historyBasis(settle = false): Promise<EmbeddedQueryBasis & { inputId: string }> {
        if (settle)
            await this.flush();
        const basis = { sessionId: this.sessionId, source: this.value, serial: this.serial, inputId: this.authorInputId };
        if (!this.editor || this.paused || !basis.sessionId)
            throw new UiError(uiMessage("hostedEditor.bodySessionChangedNoRegistration"));
        await this.requests.request("editor/map", { sessionId: basis.sessionId, source: basis.source, serial: basis.serial }, { policy: "currentDocument" });
        if (!this.editor || this.paused || basis.inputId !== this.authorInputId || !sameQueryBasis({ sessionId: this.sessionId, source: this.value, serial: this.serial, inputId: this.authorInputId }, basis))
            throw new UiError(uiMessage("hostedEditor.draftChangedDuringRead"));
        return basis;
    }
    applyHistorySource(value: string, basis: EmbeddedQueryBasis & { inputId?: string }): void {
        if (!this.editor || this.paused || basis.inputId !== this.authorInputId || !sameQueryBasis({ sessionId: this.sessionId, source: this.value, serial: this.serial, inputId: this.authorInputId }, basis))
            throw new UiError(uiMessage("hostedEditor.recoveryNewInputRetained"));
        this.editor.applyPatches(basis.source, [{ from: 0, to: basis.source.length, expected: basis.source, insert: value }], undefined, "input.commit.result");
        this.schedule(0);
    }
    refreshQueries(): void {
        if (!this.editor)
            return;
        this.queries?.invalidate();
        this.schedule(0);
    }
    refreshEnvironment(): void {
        if (!this.editor)
            return;
        this.projection = undefined;
        this.editor.clearTokens();
        this.queryPreview = false;
        this.queries?.invalidate();
        setUiText(this.message, uiMessage("hostedEditor.libraryBasisChangedRecompile"));
        this.schedule(0);
    }
    queryInputsChanged(): void { this.queries?.runInputsChanged(); }
    outputSelections(): {
        occurrenceId: string;
        queryId: string;
    }[] { return this.queries?.outputSelections() ?? []; }
    async prepareQueryBasis(): Promise<EmbeddedQueryBasis> {
        await this.flush();
        const basis = { sessionId: this.sessionId, source: this.value, serial: this.serial, inputId: this.authorInputId };
        if (!this.editor || this.paused || this.blocked || this.mode === "read" || this.writing?.state.composing)
            throw new UiError(uiMessage("hostedEditor.savedDefinitionRequiresWritableBody"));
        await this.requests.request("editor/map", queryBasisWire(basis), { policy: "currentDocument" });
        if (!sameQueryBasis({ sessionId: this.sessionId, source: this.value, serial: this.serial, inputId: this.authorInputId }, basis) || this.paused || this.blocked || this.viewMode === "read")
            throw new UiError(uiMessage("hostedEditor.registrationBasisChangedCheckPlan"));
        return basis;
    }
    open(sessionId: string, resource: string, source: string, inputId?: string): void {
        this.checkNavigationCapacity(resource);
        // A filter may already own focus by the time the new session arrives.
        const captureFocus = () => {
            const revision = this.queryHost?.focusRevision?.(), editingFilter = this.queryHost?.filterFocused?.();
            return () => !editingFilter && revision === this.queryHost?.focusRevision?.();
        };
        if (this.personalInput.reference(resource) === undefined)
            throw new UiError(uiMessage("hostedShell.noteAuthorizedStableIdentityMissing"));
        this.writing?.detachSettledInputs();
        const paused = this.paused;
        this.paused = false;
        this.restoredView = undefined;
        let restore: HostedScrollPosition | undefined;
        // Reopening the same retained draft changes its Base/session, not Undo.
        if (this.resource !== resource || !this.editor) {
            if (this.editor && this.writing && this.resource) {
                this.queries?.invalidate();
                this.queries?.detach();
                retireDocumentNotes(this.writing);
                this.retained.set(this.resource, { editor: this.editor, paused, writing: this.writing, queries: this.queries, mode: this.mode, scroll: this.flow.scrollTop, sourceScroll: this.editor.view.scrollDOM.scrollTop, surfaceScrollTop: this.scrollHost.scrollTop });
                this.editor = undefined;
                this.writing = undefined;
                this.queries = undefined;
            }
            this.clear(false);
            this.resource = resource;
            const saved = this.retained.get(resource);
            this.retained.delete(resource);
            if (saved && saved.editor.source === source) {
                this.editor = saved.editor;
                this.writing = saved.writing;
                this.queries = saved.queries;
                this.mode = saved.mode;
                restore = { scroll: saved.scroll, sourceScroll: saved.sourceScroll, surfaceScrollTop: saved.surfaceScrollTop };
            }
            else {
                if (saved) {
                    saved.queries?.dispose();
                    saved.writing.dispose();
                    saved.editor.destroy();
                }
                this.editor = new SourceEditor(source, () => { this.queries?.invalidate(); this.changed(); this.schedule(); }, this.save, () => this.queryHost?.personalInputChanged?.(), inputId);
                const editor = this.editor, identity = this.personalInput.mount(editor, resource);
                this.writing = new WritingController({ editor,
                    captureFocus,
                    authorInputs: () => {
                        const sessionId = this.sessionId, resource = identity.resource;
                        return this.queryHost?.authorInputs?.({ kind: "body", resource, reference: this.personalInput.reference(resource) }, () => this.editor === editor && this.sessionId === sessionId && this.resource === resource && identity.resource === resource && !this.paused, undefined, () => editor.generation);
                    },
                    refreshMap: basis => this.requests.request<unknown>("editor/map", basis, { policy: "currentDocument" }).then(value => decodeEditorMapResponse(value, basis.serial)),
                    basis: () => ({ sessionId: this.sessionId, source: editor.source, serial: editor.generation }),
                    actionAvailable: () => this.editor === editor && !this.paused,
                    editable: () => this.editor === editor && !this.blocked && this.mode !== "read",
                    request: request => this.requestEdit(request), onError: this.error,
                    onPendingSource: () => { editor.markAuthorInput(); this.queries?.invalidate(); this.changed(); }, onApplied: () => this.schedule(50),
                    onPersonalInput: (id, text, revision) => this.personalInput.publishLiteral(identity.resource, id, text, revision),
                    onState: () => {
                        this.deferredPaint.flush(() => this.editor === editor ? this.paintBasis() : undefined, () => !!this.writing?.retainInput || !!this.editor?.composing, () => this.paint());
                    },
                });
                installWritingContext(editor, this.writing, () => this.editor === editor && !this.paused && !this.blocked && this.mode !== "read",
                    text => this.error(new UiError(text)));
                if (this.queryHost)
                    this.queries = new EmbeddedQueryController({
                        queryResultScope: "hosted",
                        authorInputs: () => {
                        const sessionId = this.sessionId, resource = identity.resource;
                        return this.queryHost?.authorInputs?.({ kind: "body", resource, reference: this.personalInput.reference(resource) }, () => this.editor === editor && this.sessionId === sessionId && this.resource === resource && identity.resource === resource && !this.paused, undefined, () => editor.generation);
                    },
                        catalog: async () => (await this.requests.request<{
                            formSchema?: import("./data-panel").DataSchema;
                        }>("query/catalog", undefined, { policy: "scoped" })).formSchema ?? null,
                        basis: () => ({ sessionId: this.sessionId, source: this.value, serial: this.serial, inputId: this.authorInputId }), mode: () => this.mode,
                        editable: () => this.editor === editor && !this.paused && !this.blocked && this.mode !== "read" && !this.writing?.state.composing,
                        request: (path, body) => {
                            const routes: Record<string, string> = { "/api/query/embedded/discover": "query/embedded/discover", "/api/query/embedded/edit": "query/embedded/edit" };
                            if (!routes[path])
                                throw new UiError(uiMessage("hostedEditor.queryReadEndpointUnavailable"));
                            return this.requests.request(routes[path], body, { policy: "scoped" });
                        },
                        runQuery: (_path, body, signal) => {
                            const dependencies = this.queryHost?.dependencies?.() ?? { providers: {}, seriesPolicies: {} };
                            return this.requests.runQuery("query/embedded/run", { ...(body as object), ...dependencies }, signal, "independentQuery");
                        },
                        prepareEdit: () => this.flush(), apply: async (patches, basis, event) => this.applyQueryPatches(patches, basis, event),
                        reveal: (item, host) => {
                            if (this.editor !== editor || this.mode !== "focus" || this.blocked)
                                return false;
                            if (!editor.reveal({ from: item.range.utf16From, to: item.range.utf16To, raw: item.range.raw }, this.value))
                                return false;
                            editor.readOnly(false);
                            editor.mount(host);
                            return true;
                        },
                        canEditRowField: (row, field) => !!row.resource && this.queryHost?.rowFieldActions?.canEdit(row.resource, field.id) === true,
                        peekRow: async (row, plan, _result, current, field) => {
                            const actions = this.queryHost?.rowFieldActions;
                            if (!current() || !row.resource || !field || !actions?.canEdit(row.resource, field.id))
                                throw new UiError(uiMessage("hostedFields.fieldWriteUnauthorized"));
                            const { formSchema } = await this.requests.request<{ formSchema?: import("./data-panel").DataSchema }>("query/catalog", undefined, { policy: "scoped" });
                            if (!current() || !actions.canEdit(row.resource, field.id) || directQueryField(plan, formSchema ?? null, field.column)?.id !== field.id)
                                throw new UiError(uiMessage("queryEdit.fieldIdentityChanged"));
                            await actions.open(row.resource, field.id);
                            return false;
                        },
                        closeReveal: () => editor.clearReveal(), openRow: this.queryHost.openRow, canOpenRow: this.queryHost.canOpenRow, openResource: this.queryHost.navigateResource,
                        openOwner: this.queryHost.openOwner, canOpenOwner: () => false, output: this.queryHost.output, notify: message => this.error(new UiError(message)),
                    });
            }
        }
        else if (this.editor.source !== source) {
            this.editor.apply(0, this.editor.source.length, source);
        }
        if (inputId) this.editor.authorInputId = inputId;
        this.sessionId = sessionId;
        this.projection = undefined;
        this.generation++;
        this.editor.clearTokens();
        this.editor.clearReveal();
        this.editor.readOnly(this.blocked || this.mode === "read");
        this.paint();
        if (restore) {
            const editor = this.editor, mode = this.mode;
            const pending: NonNullable<HostedEditor["restoredView"]> = { resource, ...restore, current: () => false };
            this.restoredView = pending;
            // Let synchronous document installation close the drawer and return
            // focus before watching for subsequent user navigation.
            void Promise.resolve().then(() => {
                if (this.restoredView !== pending) return;
                const canFocus = captureFocus();
                const surface = this.scrollHost.scrollTop, flow = this.flow.scrollTop, sourceScroll = editor.view.scrollDOM.scrollTop;
                pending.current = () => this.editor === editor && this.sessionId === sessionId && this.mode === mode
                    && canFocus() && this.scrollHost.scrollTop === surface
                    && this.flow.scrollTop === flow && editor.view.scrollDOM.scrollTop === sourceScroll;
            });
            if (mode === "write") this.writing?.restoreNavigationFocus(focus => { pending.focusInput = focus; });
        }
        this.schedule(0);
        void this.preparePersonalNumbering().catch(() => { });
    }
    /** Match the exact editor that open() would retain, without installing it or
     * lending the current note's serial to another target. Server qualification
     * still binds the new session, source hash and actual compile separately. */
    retainedSourceSerial(resource: string, source: string): number {
        const editor = this.resource === resource ? this.editor : this.retained.get(resource)?.editor;
        return editor?.source === source ? editor.generation : 0;
    }
    clear(clearRetained = true): void {
        this.deferredPaint.clear();
        if (clearRetained) {
            for (const saved of this.retained.values()) {
                saved.queries?.dispose();
                saved.writing.dispose();
                saved.editor.destroy();
            }
            this.retained.clear();
            this.personalInput.clear();
        }
        this.restoredView = undefined;
        this.authoringAssets.invalidate();
        this.notesMount?.dispose();
        this.notesMount = undefined;
        this.personalKeys = undefined;
        this.personalAudience = "";
        this.sessionId = "";
        this.projection = undefined;
        if (this.writing)
            retireDocumentNotes(this.writing);
        clearTimeout(this.timer);
        this.generation++;
        this.queries?.dispose();
        this.queries = undefined;
        this.queryPreview = false;
        this.writing?.dispose();
        this.editor?.destroy();
        this.writing = undefined;
        this.editor = undefined;
        this.projection = undefined;
        this.resource = "";
        this.sessionId = "";
        this.blocked = true;
        this.container.replaceChildren();
        this.paused = false;
        this.sourceHost.replaceChildren();
        this.flow.replaceChildren();
        this.clearRibbonGroups();
        this.commandOwner = undefined;
        for (const controls of [this.viewControls, this.editControls, this.notesControls, this.formatControls, this.insertControls]) disposeUiTree(controls);
        this.modeControls.clear();
        this.viewControls.replaceChildren();
        this.editControls.replaceChildren();
        this.notesControls.replaceChildren();
        this.formatControls.replaceChildren();
        this.insertControls.replaceChildren();
        this.queryPreviewControl = undefined;
        this.collapseSyntaxControl = undefined;
        setUiText(this.message, "");
        // Shared structure dialogs may contain the just-revoked source. Dispose
        // both their visible data and their pending controller capability.
        document.querySelectorAll<HTMLDialogElement>('.writing-dialog,.numbering-dialog').forEach(dialog => { disposeUiTree(dialog); dialog.close(); dialog.remove(); });
    }
    private async preparePersonalNumbering(): Promise<ReturnType<typeof personalNumberingKeys>> {
        const sessionId = this.sessionId, editor = this.editor, resource = this.resource;
        if (!sessionId || !editor || this.paused)
            throw new UiError(uiMessage("hostedEditor.stableSessionMissingPersonalNumbering"));
        const [identity, reference] = await Promise.all([this.requests.request<{
                actor: string;
                deployment: string;
            }>("me", undefined, { policy: "identity" }), this.requests.request<{
                nodeRef: {
                    workspaceId: string;
                    nodeId: string;
                };
            }>("navigation/ref", { sessionId }, { policy: "scoped" })]);
        if (this.editor !== editor || this.sessionId !== sessionId || this.resource !== resource || this.paused || !identity.actor || !identity.deployment || !reference.nodeRef?.workspaceId || !reference.nodeRef.nodeId)
            throw new UiError(uiMessage("hostedEditor.personalNumberingReadContextChanged"));
        this.personalAudience = JSON.stringify([identity.deployment, identity.actor]);
        this.personalKeys = personalNumberingKeys(this.personalAudience, reference.nodeRef.workspaceId, reference.nodeRef.nodeId);
        displayPersonalHeadings(this.flow, personalNumberingVisible(this.personalKeys));
        return this.personalKeys;
    }
    private authoringEnvironment(): AuthoringPanelsEnvironment {
        const writing = this.writing, editor = this.editor;
        if (!writing || !editor)
            throw new UiError(uiMessage("hostedEditor.bodyNotOpen"));
        const readable = () => this.editor === editor && this.writing === writing && !!this.sessionId && !this.paused;
        return {
            controller: writing, readable, editable: () => readable() && !this.blocked && this.mode !== "read",
            projection: () => readable() && this.current() ? this.projection ?? null : null, selection: () => editor.selection,
            requestEdit: request => this.requestEdit(request), previewProposal: request => this.requests.request("editor/preview", request, { policy: "currentDocument" }),
            revealSource: range => this.selectSourceRange(range.utf16From, range.utf16To), revealRendered: key => {
                if (!readable() || !this.flow.isConnected || !this.flow.getClientRects().length)
                    return false;
                const target = Array.from(this.flow.querySelectorAll<HTMLElement>("[data-document-node-key]")).find(item => item.dataset.documentNodeKey === key);
                if (!target)
                    return false;
                target.scrollIntoView({ block: "center", inline: "nearest" });
                target.focus({ preventScroll: true });
                return true;
            },
            ensureEndnoteModule: async () => { await this.preparePersonalNumbering(); await this.authoringAssets.install(); setUiText(this.message, uiMessage("shell.endnoteResourcesVerified")); },
            recoverEndnoteModule: async () => { await this.preparePersonalNumbering(); const receipt = await this.authoringAssets.recover(); setUiText(this.message, receipt ? displayMessage("shell.originalEndnoteModuleStatus", { p0: uiDisplayParameter(receipt.status) }) : uiMessage("hostedEditor.noPendingModuleInstallation")); },
            retryEndnoteModule: async () => { await this.preparePersonalNumbering(); await this.authoringAssets.retryOriginal(); setUiText(this.message, uiMessage("shell.endnoteModuleConfirmedBodyUnsaved")); },
            restartEndnoteModule: async () => { await this.preparePersonalNumbering(); await this.authoringAssets.restartAfterCancelled(); setUiText(this.message, uiMessage("hostedEditor.cancelledModuleReprepared")); },
            settleEndnoteModule: async () => { await this.preparePersonalNumbering(); const receipt = await this.authoringAssets.settleOriginal(); setUiText(this.message, displayMessage("shell.originalModuleStatus", { p0: uiDisplayParameter(receipt.status) })); },
            onError: this.error,
        };
    }
    private async openNumbering(): Promise<void> {
        const writing = this.writing;
        if (!writing)
            return;
        await writing.deferUntilCompositionEnds(() => writing.flush());
        const keys = await this.preparePersonalNumbering();
        if (this.writing !== writing)
            throw new UiError(uiMessage("hostedEditor.sessionChangedNumberingNotOpened"));
        await openNumberingPanel(numberingHost(this.authoringEnvironment(), { ...keys, display: enabled => displayPersonalHeadings(this.flow, enabled) }));
    }
    private schedule(delay = 250): void { clearTimeout(this.timer); this.generation++; this.timer = setTimeout(() => { void this.compile(); }, delay); }
    private async requestEdit(request: {
        sessionId: string;
        source: string;
        serial: number;
        sourceHash: string;
        intent: import("./writing").WritingIntent;
    }): Promise<import("./writing").WritingResult> {
        const editor = this.editor;
        const current = () => !!editor && this.editor === editor && !this.blocked && !this.paused && this.mode !== "read" && this.sessionId === request.sessionId && editor.source === request.source && editor.generation === request.serial;
        if (!current())
            throw new UiError(uiMessage("hostedEditor.editingBasisChangedNoRegistration"));
        // A previous native result installs its map immediately. Register that exact
        // new Draft before the next proposal instead of waiting for a debounced
        // preview to advance the server's observed serial.
        await this.requests.request("editor/map", { sessionId: request.sessionId, source: request.source, serial: request.serial, sourceHash: request.sourceHash }, { policy: "currentDocument" });
        if (!current())
            throw new UiError(uiMessage("hostedEditor.registrationBasisChangedNoSend"));
        const result = await this.requests.request<import("./writing").WritingResult>("editor/edit", request, { policy: "currentDocument" });
        if (!current())
            throw new UiError(uiMessage("hostedEditor.draftOrSessionChanged"));
        return result;
    }
    async applyQueryPatches(patches: SourcePatch[], basis: EmbeddedQueryBasis, event = "input.query.proposal"): Promise<void> {
        if (!this.editor || this.paused || this.blocked || this.mode === "read" || this.writing?.state.composing || !sameQueryBasis({ sessionId: this.sessionId, source: this.value, serial: this.serial, inputId: this.authorInputId }, basis))
            throw new UiError(uiMessage("hostedEditor.queryProposalBasisChanged"));
        this.editor.applyPatches(basis.source, patches, undefined, event);
        this.schedule(0);
    }
    private async compile(): Promise<void> {
        const editor = this.editor, writing = this.writing;
        if (!editor || !writing || !this.sessionId || this.paused)
            return;
        const basis = { sessionId: this.sessionId, source: editor.source, serial: editor.generation, inputId: this.authorInputId }, generation = this.generation, syntaxBasis = editor.syntaxBasis();
        setUiText(this.message, uiMessage("hostedEditor.updatingDraftPreview"));
        try {
            const [map, projection] = await Promise.all([this.requests.request<unknown>("editor/map", queryBasisWire(basis), { policy: "currentDocument" }).then(value => decodeEditorMapResponse(value, basis.serial)), this.requests.request<Projection>("editor/render", queryBasisWire(basis), { policy: "currentDocument" }), this.fonts.ensureDefaults()]);
            if (this.editor !== editor || this.generation !== generation || this.sessionId !== basis.sessionId || editor.source !== basis.source || editor.generation !== basis.serial || this.authorInputId !== basis.inputId)
                return;
            const failure = projection.failure === null ? null : decodeErrorDescription(projection.failure);
            if (failure === undefined || (projection.ok ? failure !== null : failure === null))
                throw new UiError(uiMessage("error.invalidResponse"));
            projection.failure = failure;
            if (projection.source !== basis.source || projection.serial !== basis.serial)
                throw new UiError(uiMessage("hostedEditor.previewSourceGenerationMismatch"));
            if (this.queries) {
                try {
                    await this.queries.discover(basis);
                }
                catch (error) {
                    if (this.editor === editor && this.generation === generation)
                        this.error(error instanceof Error ? error : new Error(String(error)));
                }
                if (this.editor !== editor || this.generation !== generation || this.sessionId !== basis.sessionId || editor.source !== basis.source || editor.generation !== basis.serial || this.authorInputId !== basis.inputId)
                    return;
            }
            if (projection.sourceInfo.notes?.sourceHash === map.sourceHash)
                map.notes = projection.sourceInfo.notes;
            this.projection = projection;
            writing.installMap(map, basis.source, basis.serial);
            editor.tokens(projection.sourceInfo.syntaxTokens, this.mode === "styled", syntaxBasis);
            setUiText(this.message, projection.ok ? uiMessage("hostedEditor.previewCurrentSaveExplicitly") : descriptionUiText(projection.failure!));
            this.paint();
            const restored = this.restoredView;
            if (restored?.resource === this.resource) {
                this.restoredView = undefined;
                const scrollHost = this.scrollHost;
                requestAnimationFrame(() => {
                    if (this.editor !== editor || this.resource !== restored.resource || this.sessionId !== basis.sessionId || this.generation !== generation || this.scrollHost !== scrollHost || !restored.current())
                        return;
                    restored.focusInput?.();
                    if (["source", "styled"].includes(this.mode))
                        editor.view.focus();
                    // A pending source jump may accept this view's normal focus
                    // restoration, but never a subsequent change of focus.
                    restored.appliedFocus = this.queryHost?.focusRevision?.();
                    this.flow.scrollTop = restored.scroll;
                    editor.view.scrollDOM.scrollTop = restored.sourceScroll;
                    scrollHost.scrollTop = restored.surfaceScrollTop;
                });
            }
        }
        catch (error) {
            if (this.editor !== editor || this.generation !== generation)
                return;
            setUiText(this.message, error instanceof Error ? errorUiText(error) : String(error));
            if ((error as {
                code?: string;
            }).code === "busy")
                this.schedule(800);
        }
    }
    private button(label: UiText, action: () => void | Promise<void>): HTMLButtonElement {
        const button = node("button", label);
        button.type = "button";
        // A command preserves the source/native selection through its click.
        button.addEventListener("mousedown", event => event.preventDefault());
        button.onclick = () => { Promise.resolve().then(action).catch(this.error); };
        return button;
    }
    private async changeMode(mode: ViewMode): Promise<void> {
        const writing = this.writing, editor = this.editor;
        if (!writing || !editor)
            return;
        if (writing.state.composing) {
            await writing.deferUntilCompositionEnds(() => this.changeMode(mode));
            return;
        }
        await writing.settleForSessionChange();
        if (this.editor !== editor)
            return;
        this.applyMode(editor, mode);
    }
    private applyMode(editor: SourceEditor, mode: ViewMode): void {
        editor.clearReveal();
        this.mode = mode;
        editor.readOnly(this.blocked || mode === "read" || this.paused && mode !== "source");
        this.queries?.modeChanged();
        this.queryHost?.modeChanged?.();
        if (this.current())
            editor.tokens(this.projection!.sourceInfo.syntaxTokens, mode === "styled", editor.syntaxBasis());
        else if (this.paused || this.blocked)
            editor.clearTokens();
        editor.styleMode(mode === "styled");
        this.paint(true);
    }
    private reveal(origin: Origin | WritingRange): void {
        if (!this.editor || !this.writing || !this.current() || this.mode === "read")
            return;
        const blocked = this.writing.sourceJumpBlocked;
        if (blocked) { this.error(new UiError(blocked)); return; }
        const construct = this.writing.map?.structures.filter(s => s.range.utf16From <= origin.utf16From && s.range.utf16To >= origin.utf16To).sort((a, b) => (a.range.to - a.range.from) - (b.range.to - b.range.from))[0]?.range ?? origin;
        if (this.mode === "focus") {
            if (!this.editor.reveal({ from: construct.utf16From, to: construct.utf16To, raw: construct.raw }))
                return;
            this.paint(true);
        }
        else
            this.applyMode(this.editor, "source");
        this.editor.select(origin.utf16From, origin.utf16To);
    }
    private current(): boolean { return !!this.editor && this.projection?.source === this.editor.source && this.projection?.serial === this.editor.generation; }
    private paintBasis(): readonly unknown[] { return [this.editor, this.sessionId, this.resource, this.editor?.source, this.editor?.generation, this.projection, this.writing?.map, this.mode, this.blocked, this.paused, this.queryPreview, this.flow]; }
    private syncCommandControls(editor: SourceEditor, writing: WritingController): void {
        if (this.commandOwner !== editor) {
            this.commandOwner = editor;
            this.viewControls.setAttribute("role", "group");
            setUiAttr(this.viewControls, "aria-label", uiMessage("shell.documentView"));
            for (const [mode, label] of modes) {
                const button = this.button(label, () => this.changeMode(mode));
                this.modeControls.set(mode, button);
                this.viewControls.append(button);
            }
            this.queryPreviewControl = this.button(uiMessage("hostedEditor.showBodyQueryPreview"), () => { this.queryPreview = !this.queryPreview; this.paint(true); });
            this.collapseSyntaxControl = this.button(uiMessage("shell.collapseSyntax"), () => { editor.clearReveal(); this.paint(true); });
            this.readingAppearance = readingAppearanceControls();
            this.viewControls.append(this.readingAppearance, this.queryPreviewControl, this.collapseSyntaxControl, this.button(uiMessage("hostedEditor.updateWritingPreview"), () => this.compile()));
            const groups = createWritingCommandGroups(writing, this.writingControlOptions(writing));
            this.formatControls.append(groups.format);
            this.insertControls.append(groups.insert);
            this.editControls.append(groups.history);
            const notes = node("div", "", "document-notes-summary");
            this.notesControls.append(this.button(uiMessage("shell.numberingControls"), () => this.openNumbering()), notes);
            this.viewControls.append(this.button(uiMessage("shell.outlineHeadingStructure"), () => this.queryHost?.showHeadingStructure?.()));
            this.notesMount = mountDocumentNotes(notes, documentNotesHost(this.authoringEnvironment()));
        }
        for (const [mode, button] of this.modeControls) button.setAttribute("aria-pressed", String(this.mode === mode));
        this.readingAppearance!.hidden = this.mode !== "read";
        this.flow.classList.toggle("reading-appearance", this.mode === "read");
        this.queryPreviewControl!.hidden = this.mode !== "source" || !this.queries?.hasQueries;
        setUiText(this.queryPreviewControl!, this.queryPreview ? uiMessage("hostedEditor.collapseBodyQueryPreview") : uiMessage("hostedEditor.showBodyQueryPreview"));
        this.collapseSyntaxControl!.hidden = this.mode !== "focus" || !editor.revealed;
        const editable = !this.blocked && this.mode !== "read" && (!this.paused || this.mode === "source");
        this.ribbon.setGroup("home", "hosted-editor-history", uiMessage("hostedChrome.editing"), editable ? [this.editControls] : []);
        this.ribbon.setGroup("home", "hosted-editor-format", uiMessage("hostedChrome.format"), editable && this.mode === "write" ? [this.formatControls] : []);
        this.ribbon.setGroup("insert", "hosted-editor-content", uiMessage("hostedChrome.content"), editable && this.mode === "write" ? [this.insertControls] : []);
        this.ribbon.setGroup("insert", "hosted-editor-notes", uiMessage("documentNotes.title"), [this.notesControls]);
        this.ribbon.setGroup("view", "hosted-editor-view", uiMessage("shell.documentView"), [this.viewControls]);
    }
    private writingControlOptions(writing: WritingController): WritingControlOptions {
        return { onError: this.error, revealSource: range => this.reveal(range), insertLink: () => insertWritingLink(writing) };
    }
    private paint(force = false): void {
        const editor = this.editor, writing = this.writing;
        if (!editor || !writing)
            return;
        const options = this.writingControlOptions(writing);
        if (!force && (writing.retainInput || editor.composing)) {
            this.deferredPaint.defer(this.paintBasis());
            return;
        }
        this.deferredPaint.clear();
        this.syncCommandControls(editor, writing);
        this.sourceHost.hidden = !["source", "styled"].includes(this.mode) && !(this.mode === "focus" && editor.revealed);
        this.flow.hidden = this.mode === "source" && !this.queryPreview;
        if (!this.sourceHost.hidden && editor.view.dom.parentElement !== this.sourceHost)
            editor.mount(this.sourceHost);
        if (force || !this.container.contains(this.flow) || this.renderedMode !== this.mode || this.renderedBlocked !== this.blocked) {
            const layout = node("div", "", `hosted-editor-body mode-${this.mode}`);
            layout.append(this.sourceHost, this.flow);
            this.container.replaceChildren(...(this.externalRibbon ? [] : [this.ribbon.element]), this.message, layout);
            this.renderedMode = this.mode;
            this.renderedBlocked = this.blocked;
        }
        this.flow.replaceChildren();
        const projection = this.projection;
        if (!projection?.ok || !projection.tree) {
            this.flow.append(node("p", projection?.failure ? descriptionUiText(projection.failure) : uiMessage("hostedEditor.draftPreviewNotReady")));
            return;
        }
        const current = this.current(), writable = current && !this.blocked && this.mode === "write";
        this.queries?.beginProjection(projection.tree, { sessionId: this.sessionId, source: editor.source, serial: editor.generation, inputId: editor.authorInputId });
        if (this.mode === "source") {
            const visit = (item: RenderNode): void => {
                const query = this.queries?.forNode(item);
                if (query)
                    this.flow.append(query);
                else
                    for (const child of item.children)
                        visit(child);
            };
            if (this.queryPreview) {
                this.flow.append(node("p", uiMessage("hostedEditor.sourceQueryPreviewHint"), "hint"));
                visit(projection.tree);
            }
            return;
        }
        if (!current)
            this.flow.append(node("p", uiMessage("hostedEditor.previousPreviewRangeReadOnly"), "hint"));
        const writingMap = writable ? writing.map : null;
        const structures = writingStructureIndex(writingMap);
        const groups = writingMap ? groupWritingRenderNodes(projection.tree, writingMap, editor.source) : [];
        const grouped = new Map(groups.flatMap(group => group.memberKeys.map(key => [key, group] as const)));
        const empty = new Map((writingMap ? groupWritingEmptySlots(projection.tree, writingMap, editor.source) : []).map(slot => [slot.nodeKey, slot.region]));
        const input = (label: UiText, region: Parameters<WritingController["renderLiteral"]>[1]) => { const el = node("textarea", "", "literal-input"); el.rows = 1; el.spellcheck = false; setUiAttr(el, "aria-label", label); return writing.renderLiteral(el, region); };
        let personalHeadingOrdinal = 0;
        const draw = (item: RenderNode): Node => {
            const query = this.queries?.forNode(item);
            if (query)
                return query;
            if (item.kind === "tag")
                return document.createDocumentFragment();
            if (item.kind === "text") {
                const group = grouped.get(item.key);
                if (writable && group)
                    return group.firstKey === item.key ? input(uiMessage("shell.editParagraphText"), group.region) : document.createDocumentFragment();
                if (this.mode === "focus" && current && item.origin?.isMain) {
                    const span = node("span", item.text ?? "", "focus-text");
                    span.tabIndex = 0;
                    span.setAttribute("role", "button");
                    setUiAttr(span, "aria-label", displayMessage("shell.expandSourceExcerpt", { p0: uiDisplayParameter((item.text ?? "").slice(0, 30)) }));
                    span.onclick = () => this.reveal(item.origin!);
                    span.onkeydown = e => {
                        if (["Enter", " "].includes(e.key)) {
                            e.preventDefault();
                            this.reveal(item.origin!);
                        }
                    };
                    return span;
                }
                return uiTextNode(item.text ?? "");
            }
            if (item.kind === "frame")
                return node("p", uiMessage("hostedEditor.layoutNeedsPaginationHint"), "hint");
            const el = nativeElement(item);
            el.setAttribute("data-document-node-key", item.key);
            const semanticRole = item.attrs["data-weftext-role"], noteId = item.attrs["data-weftext-note-id"], targetId = item.attrs["data-weftext-target-id"];
            if (semanticRole === "heading")
                markPersonalHeading(el, ++personalHeadingOrdinal);
            if (current && typeof noteId === "string" && ["footnote-reference", "endnote-reference"].includes(String(semanticRole))) {
                el.setAttribute("role", "button");
                el.setAttribute("tabindex", "0");
                setUiAttr(el, "aria-label", displayMessage("shell.viewNoteBodyMarkers", { p0: uiDisplayParameter(semanticRole === "endnote-reference" ? uiMessage("shell.endnote") : uiMessage("shell.footnote")) }));
                const open = () => openDocumentNotes(documentNotesHost(this.authoringEnvironment()), semanticRole === "endnote-reference" ? "endnote" : "footnote", noteId);
                el.addEventListener("click", event => { event.preventDefault(); event.stopPropagation(); void open().catch(this.error); }, true);
                el.addEventListener("keydown", event => {
                    if (event instanceof KeyboardEvent && !event.isComposing && !writing.state.composing && ["Enter", " "].includes(event.key)) {
                        event.preventDefault();
                        event.stopPropagation();
                        void open().catch(this.error);
                    }
                });
            }
            let openReference: HTMLButtonElement | undefined;
            if (item.tag === "a" && typeof item.attrs.href === "string") {
                setUiAttr(el, "title", item.attrs.href);
                if (/^https?:\/\//i.test(item.attrs.href)) {
                    el.setAttribute("href", item.attrs.href);
                    el.setAttribute("target", "_blank");
                    el.setAttribute("rel", "noopener noreferrer");
                }
                else if (/^weftext-node:\/\//.test(item.attrs.href) && this.queryHost?.navigateReference) {
                    const reference = item.attrs.href;
                    el.setAttribute("href", "#");
                    el.addEventListener("click", event => {
                        if (event.target instanceof Element && event.target.closest("input,textarea,button,[contenteditable=true],[role=button]"))
                            return;
                        event.preventDefault();
                        void this.queryHost!.navigateReference!(reference).catch(this.error);
                    });
                    if (writable)
                        openReference = this.button(uiMessage("hostedEditor.openStableLink"), () => this.queryHost!.navigateReference!(reference));
                }
                else if (/^weftext-resource:\/\//.test(item.attrs.href) && this.queryHost?.navigateResource) {
                    const reference = item.attrs.href;
                    el.setAttribute("href", "#");
                    el.addEventListener("click", event => {
                        if (event.target instanceof Element && event.target.closest("input,textarea,button,[contenteditable=true],[role=button]"))
                            return;
                        event.preventDefault();
                        void this.queryHost!.navigateResource!(reference).catch(this.error);
                    });
                    if (writable)
                        openReference = this.button(uiMessage("hostedEditor.viewStableResourceLink"), () => this.queryHost!.navigateResource!(reference));
                }
            }
            for (const child of item.children ?? [])
                el.append(draw(child));
            if (item.text)
                el.append(uiTextNode(item.text));
            if (current && typeof targetId === "string" && ["figure", "equation"].includes(String(semanticRole))) {
                const actions = node("span", "", "document-notes-object-actions");
                actions.append(this.button(semanticRole === "equation" ? uiMessage("shell.equationNumberCaption") : uiMessage("shell.objectCaptionNumbering"), () => openDocumentNotes(documentNotesHost(this.authoringEnvironment()), "caption", targetId)));
                el.append(actions);
            }
            if (current && typeof noteId === "string" && ["footnote-body", "endnote-body"].includes(String(semanticRole)))
                el.append(this.button(uiMessage("shell.viewBodyMarkersNotes"), () => openDocumentNotes(documentNotesHost(this.authoringEnvironment()), semanticRole === "endnote-body" ? "endnote" : "footnote", noteId)));
            const slot = empty.get(item.key);
            if (writable && slot)
                el.append(input(uiMessage("shell.editEmptyContent"), slot));
            if (writable && item.origin?.isMain) {
                const structure = structures.get(`${item.origin.utf16From}:${item.origin.utf16To}`);
                const controls = structure && createStructureControls(writing, structure, { ...options, renderedTable: el });
                if (controls) {
                    const wrapper = node("div");
                    if (controls.classList.contains("writing-table-surface"))
                        wrapper.append(controls);
                    else
                        wrapper.append(el, controls);
                    if (openReference)
                        wrapper.append(openReference);
                    return wrapper;
                }
            }
            if (openReference) {
                const wrapper = node("div");
                wrapper.append(el, openReference);
                return wrapper;
            }
            if (item.tag === "math" && current) {
                const wrapper = node("div", "", "math-discussion-target");
                const isCurrent = (): boolean => this.editor === editor && this.projection === projection && this.value === projection.source && this.serial === projection.serial && !this.paused;
                wrapper.append(el, createMathSelectionControls({ math: item, tree: projection.tree!, source: projection.source, current: isCurrent,
                    notify: message => this.error(new UiError(message)), select: selection => {
                        if (isCurrent())
                            editor.select(selection.from, selection.to, false);
                    } }));
                return wrapper;
            }
            return el;
        };
        this.flow.append(draw(projection.tree));
        if (this.personalKeys)
            displayPersonalHeadings(this.flow, personalNumberingVisible(this.personalKeys));
        if (writable && writing.map?.bodyInsertion?.writable) {
            const el = node("textarea", "", "literal-input append-input");
            el.rows = 1;
            setUiAttr(el, "placeholder", uiMessage("shell.continueWritingPlaceholder"));
            setUiAttr(el, "aria-label", uiMessage("shell.newParagraphInput"));
            writing.bindBodyInput(el);
            this.flow.append(el);
        }
        if (this.mode === "write")
            this.flow.append(node("p", uiMessage("hostedEditor.generatedAndDependencyReadOnly"), "hint"));
    }
}
