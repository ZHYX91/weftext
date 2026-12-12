import "./ui-locale-default";
import { installSelectionReview, type SelectionReview } from "./selection-review";
import { captureNotes, captureSections, captureTextInsertion } from "./section-capture";
import { showHomeInbox, type ReviewItem } from "./home-inbox";
import "./capture.css";
import { LibraryResume } from "./library-resume";
import { showProjectRow } from "./project-query-row";
import type { SchemaRead } from "./native-value-form";
import { WorkspaceRibbon } from "./workspace-chrome";
import "./workspace-chrome.css";
import { disposeUiTree } from "./ui-locale";
import { LibraryCloseActivity } from "./library-native-close";
import { LocalBodyClose } from "./local-body-close";
import { LocalOpenedSessions } from "./local-opened-sessions";
import { createLibraryModal } from "./local-library-modal";
import { savedOccurrenceRange, showSavedSourcePreview } from "./source-side-preview";
import { sourceDigest } from "./data-projection-read";
import { adoptResolvedDocument, loadNavigationDocument, selectLocalDocument, LocalNavigation, type NavigationAttempt, type NavigationOutcome, type ResolvedNavigationReceipt, type SavedDocumentNavigation } from "./local-navigation";
import { fileTreeEntries } from "./file-tree";
import { originalSaveAsSelection } from "./save-as-origin";
import { applePrivateAuthor, isLinuxControlledAuthor, NativeSurface, type CloseRequest } from "./native-host";
import { isLinuxControlledViewer, nativeLocalTransport } from "./native-local-transport";
import { nativeApiIdle, freezeNativeApi, thawNativeApi } from "./api";
import { assertNativeProposalOwnersCloseReady, freezeNativeProposalOwnersForClose, thawNativeProposalOwnersAfterClose } from "./native-proposal-owners";
import { joinUiText } from "./ui-locale";
import {apiErrorUiText,userErrorPresentation,type ApiErrorBody} from "./api-error";
import { InterfaceLocaleControl, localLocalePreferences } from "./ui-locale-settings";
import { locale } from "./ui-locale";
import "./ui-locale.css";
import { uiDisplayParameter } from "./ui-locale";
import { message as uiMessage, displayMessage, setUiText, setUiAttr, setUiValidity, uiTextNode, uiTextValue, errorUiText, UiError, type UiText } from "./ui-locale";
import "./style.css";
import { originalCommitted, submitOriginal, TerminatedAttempt, type OriginalFact } from "./original-operation";
import { fileSaveReceipt, fileSaveFailure } from "./file-save-result";
import { LazyRecognitionPanel } from "./lazy-recognition-panel";
import { api, apiBlob, queryApi, ApiError, operationId } from "./api";
import { mountNodeContents } from "./node-contents";
import { contentsTypstReferences, selectedContentsNoteIds } from "./node-contents-state";
import { SourceEditor, applySourcePatches, sourceBoundary, type SourceSelection } from "./editor";
import { countSourceCodePoints } from "./source-statistics";
import { readingAppearanceControls } from "./reading-appearance";
import { mapReadingReturnAnchor, type ReadingReturnAnchor } from "./reading-return-anchor";
import { DeferredPaint } from "./deferred-paint";
import { EverydayNavigation, type EverydayEntry, type EverydayCommand } from "./everyday-navigation";
import { openEverydayMenu, openEverydayPicker } from "./everyday-ui";
import { everydayWritingCommands } from "./everyday-writing";
import { EmbeddedQueryController, queryBasisWire } from "./embedded-query";
import "./embedded-query.css";
import { HistoryPanel } from "./history-panel";
import { compareSourceChanges } from "./review-changes-view";
import { restoreBufferDisposition, type HistoryContext } from "./history-state";
import { DocumentSession, encodeLiteral, canRebindSaveAs, rebindCommittedSave, sourceConsumerNeedsComparison, sourceMoveComparisonMessage, uniqueRetainedDrafts } from "./session";
import { decodeEditorMapResponse, WritingController, groupWritingRenderNodes, groupWritingEmptySlots, literalTextOffset, writingStructureIndex, textareaSourceDraft, type WritingMap, type WritingSnapshot, type WritingRange } from "./writing";
import { nativeElement } from "./native-node";
import { installNavigationLayout } from "./navigation-layout";
import { WorkspaceDock } from "./workspace-dock";
import { sameOutlineBasis, type OutlineBasis } from "./document-outline";
import "./workspace-dock.css";
import "./workspace-views.css";
import { WorkPanel } from "./work-panel";
import "./work-panel.css";
import { workActivity } from "./work-activity";
import { TimelineView } from "./timeline-view";
import "./timeline-view.css";
import { mountResourceViewer } from "./media-viewer";
import { inventoryResource } from "./inventory-resource";
import { ensureOfflineFonts } from "./font-readiness";
import "./navigation-layout.css";
import "./writing.css";
import "./paged-preview.css";
import { createWritingCommandGroups, createStructureControls } from "./writing-controls";
import { moveWritingSection } from "./writing-controls";
import { installWritingContext } from "./writing-context";
import { createMathSelectionControls } from "./math-selection";
import { mountDocumentNotes, openDocumentNotes, type DocumentNotesMount } from "./document-notes";
import { AuthoringAssetsAdapter } from "./authoring-assets-adapter";
import { documentNotesHost, numberingHost, personalNumberingKeys, personalNumberingVisible, markPersonalHeading, displayPersonalHeadings, type AuthoringPanelsEnvironment } from "./authoring-panels-adapter";
import { openNumberingPanel } from "./numbering-panel";
import { headingMatchesDisplay, readingHeadingKeys } from "./heading-structure-state";
import { ReadingOutlineTracker } from "./reading-outline-location";
import { NoteInputRecovery } from "./note-input-recovery";
import { openLibraryCreation } from "./library-creation";
import "./document-notes.css";
import { WorkspaceTools } from "./workspace-tools";
import { librarySearchRange, type LibrarySearchRange, type LibrarySearchRevealMode } from "./library-search";
import type { KnowledgeTextMapping, KnowledgeContext } from "./knowledge-panel";
import { PagedPreview } from "./paged-preview";
import { absoluteFileTarget, relativeFileTarget, quoteTypstString, separateLinkFromSuffix } from "./links";
import type { Inventory, InventoryEntry, OpenedDocument, Origin, Receipt, RecoveryInfo, RenderNode, RenderOutput, ViewMode } from "./types";
const paths: Record<string, string> = {
    book: "M4 4h6a3 3 0 0 1 3 3v14a4 4 0 0 0-4-2H4z M20 4h-4a3 3 0 0 0-3 3v14a4 4 0 0 1 4-2h3z",
    folder: "M3 6h7l2 2h9v11H3z",
    file: "M6 3h8l4 4v14H6z M14 3v5h4 M9 12h6 M9 16h6",
    plus: "M12 5v14 M5 12h14",
    search: "M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13 M16 16l5 5",
    arrow: "M4 12h15 M13 6l6 6-6 6",
    down: "M6 9l6 6 6-6",
    close: "M6 6l12 12 M18 6 6 18",
    save: "M4 3h13l3 3v15H4z M8 3v6h8V3 M8 21v-8h9v8",
    code: "M8 6 2 12l6 6 M16 6l6 6-6 6 M14 3l-4 18",
    eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12 M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6",
    menu: "M4 6h16 M4 12h16 M4 18h16",
    link: "M10 13a5 5 0 0 0 7 0l4-4a5 5 0 0 0-7-7l-3 3 M14 11a5 5 0 0 0-7 0l-4 4a5 5 0 0 0 7 7l3-3",
    check: "M5 12l4 4L20 5",
    alert: "M12 3 2 21h20z M12 9v5 M12 17v1",
    undo: "M8 4 3 9l5 5 M3 9h10a7 7 0 0 1 7 8",
    redo: "M16 4l5 5-5 5 M21 9H11a7 7 0 0 0-7 8",
};
function icon(name: string): SVGSVGElement {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.6");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    const path = document.createElementNS(svg.namespaceURI, "path");
    path.setAttribute("d", paths[name] ?? paths.file);
    svg.append(path);
    return svg;
}
function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text: UiText = ""): HTMLElementTagNameMap[K] {
    const element = document.createElement(tag);
    element.className = className;
    if (text)
        setUiText(element, text);
    return element;
}
function button(label: UiText, onClick: () => void | Promise<void>, className = "", iconName?: string): HTMLButtonElement {
    const result = el("button", className);
    result.type = "button";
    if (iconName)
        result.append(icon(iconName));
    if (label)
        result.append(uiTextNode(label));
    result.onclick = () => { void Promise.resolve().then(() => { libraryCloseActivity.assertAvailable(); return onClick(); }).catch(showError); };
    return result;
}
const basename = (path: string): string => path.replaceAll("\\", "/").split("/").filter(Boolean).at(-1) ?? path;
const normalize = (path: string): string => path.replaceAll("\\", "/").replace(/\/$/, "").toLowerCase();
const labelStatus: Record<string, UiText> = { ordinary: uiMessage("shell.fileStatusPlain"), unmanaged: uiMessage("shell.fileStatusUnmanaged"), unadmitted: uiMessage("shell.fileStatusRegistrationPending"), admitted: uiMessage("queryColumn.note"), duplicate: uiMessage("shell.fileStatusDuplicateIdentity"), invalid: uiMessage("shell.fileStatusInvalidIdentity"), unsupported: uiMessage("shell.fileStatusUnsupported"), missing: uiMessage("shell.fileStatusMainMissing") };
const modes: {
    id: ViewMode;
    title: UiText;
    hint: UiText;
}[] = [
    { id: "source", title: uiMessage("shell.viewSource"), hint: uiMessage("shell.viewSourceDescription") },
    { id: "styled", title: uiMessage("shell.viewStyledSource"), hint: uiMessage("shell.viewStyledSourceDescription") },
    { id: "focus", title: uiMessage("shell.viewSyntaxOnDemand"), hint: uiMessage("shell.viewSyntaxOnDemandDescription") },
    { id: "write", title: uiMessage("shell.viewVisualEditing"), hint: uiMessage("shell.viewVisualEditingDescription") },
    { id: "read", title: uiMessage("shell.viewReading"), hint: uiMessage("shell.viewReadingDescription") },
];
type DraftEvidence = "authorDraft" | "savedView";
type EditingViewMode = Exclude<ViewMode, "read">;
type VisualWritingGroups = ReturnType<typeof groupWritingRenderNodes>;
interface LiveDocument {
    navigationKey: string;
    adoptedCreationId?: string;
    retiringSessions?: Set<string>;
    session: DocumentSession;
    editor: SourceEditor;
    writing: WritingController;
    queries: EmbeddedQueryController;
    mode: ViewMode;
    lastEditingMode: EditingViewMode;
    renderTimer?: ReturnType<typeof setTimeout>;
    draftTimer?: ReturnType<typeof setTimeout>;
    draftChain: Promise<void>;
    draftFailure: UiText | null;
    controlledDraftWrite?: { revision: number; state: "pending" | DraftEvidence };
    rendering: number;
    renderGeneration: number;
    lastSave?: {
        source: string;
        sourcePath: string;
        baseId: string;
        operationId: string;
        sessionId: string;
        path?: string;
        receipt?: Receipt & OriginalFact;
        deliverySessionId?: string;
        deliveryEnded?: boolean;
        inputRevision?: number;
        inputId: string;
    };
    externalSource?: string;
    comparisonTarget?: OpenedDocument;
    saveAsChangedTarget?: string;
    pendingFragment?: { fragment: string; attempt: NavigationAttempt; sessionId: string; inputId: string; ready: boolean; scroll?: number };
    scroll: Partial<Record<ViewMode, number>>;
    sourceScroll?: number;
    readingReturn?: { anchor: ReadingReturnAnchor; sessionId: string; source: string; edited: boolean };
    layout: "continuous" | "paged";
    deferredProjection: DeferredPaint;
    sourceTrashed?: boolean;
    sourceRefreshing?: boolean;
    notesMount?: DocumentNotesMount;
    authoringAssets: AuthoringAssetsAdapter;
}
const outlineProjections = new WeakMap<RenderOutput, OutlineBasis>();
function sourceConsumersAvailable(doc: LiveDocument): boolean { return !doc.sourceRefreshing && !sourceConsumerNeedsComparison(doc.session.opened, doc.comparisonTarget); }
const app = document.querySelector<HTMLDivElement>("#app")!;
const shell = el("div", "shell");
const toastHost = el("div", "toast-host");
toastHost.setAttribute("aria-live", "polite");
const sidebar = el("section", "workspace-files-view");
setUiAttr(sidebar, "aria-label", uiMessage("shell.libraryNavigation"));
const nodesView = el("section", "workspace-nodes-view");
const dock = new WorkspaceDock({ notify: toast, onDrawerChange: syncDrawer, onActivate: id => queueMicrotask(() => refreshDockView(id)) });
dock.left.classList.add("sidebar");
dock.right.classList.add("workspace-inspector");
const workPanel = new WorkPanel({ notify: toast });
const workspace = el("main", "workspace");
const topbar = el("header", "topbar");
const ribbon = new WorkspaceRibbon();
const headerSidebarToggle = el("button", "icon-button header-sidebar-toggle");
headerSidebarToggle.type = "button";
headerSidebarToggle.append(icon("menu"));
const everydayBar = el("nav", "everyday-bar header-navigation");
setUiAttr(everydayBar, "aria-label", uiMessage("shell.everydayNavigation"));
const headerHome = button(uiMessage("home.title"), showHome, "text-button home-label", "book");
const headerActions = el("div", "top-actions");
const headerSaveState = el("span", "save-state");
const headerSave = button(uiMessage("common.save"), () => current ? saveDocument(current) : undefined, "button-primary compact", "save");
headerSave.dataset.command = "save";
headerActions.append(headerSaveState, headerSave);
let documentFileControls: { recognition: HTMLButtonElement; saveAs: HTMLButtonElement; timeline: HTMLButtonElement } | undefined;
const documentRibbonGroups: { tab: "home" | "insert" | "view"; id: string; nodes: HTMLElement[] }[] = [];
function setDocumentGroup(tab: "home" | "insert" | "view", id: string, label: UiText, nodes: HTMLElement[]): void {
    documentRibbonGroups.push({ tab, id, nodes });
    ribbon.setGroup(tab, id, label, nodes);
}
function clearDocumentGroups(): void {
    for (const group of documentRibbonGroups.splice(0)) {
        for (const node of group.nodes) disposeUiTree(node);
        ribbon.clearGroup(group.tab, group.id);
    }
}
const tabs = el("nav", "tabs");
setUiAttr(tabs, "aria-label", uiMessage("shell.openDocuments"));
const content = el("div", "content");
const workspaceBody = el("div", "workspace-body");
const statusbar = el("footer", "statusbar");
shell.append(dock.left, workspace);
topbar.append(headerSidebarToggle, everydayBar, headerHome, tabs, headerActions);
workspace.append(topbar, ribbon.element, workspaceBody, workPanel.element, statusbar);
workspaceBody.append(content, dock.right);
app.append(shell, toastHost);
let inventory: Inventory | null = null;
function setInventory(next: Inventory | null): void {
    if (inventory?.root !== next?.root || inventory?.workspaceId !== next?.workspaceId) {
        for (const item of document.querySelectorAll<HTMLElement>(".toast-with-details")) dismissToast(item);
    }
    inventory = next;
}
let documents: LiveDocument[] = [];
const libraryCloseActivity = new LibraryCloseActivity();
const modal = createLibraryModal({
    closeActivity: libraryCloseActivity,
    document,
    element: el,
    closeButton: close => button("", close, "icon-button", "close"),
});
const linuxControlledViewer = isLinuxControlledViewer();
const appleAuthor = applePrivateAuthor();
const linuxControlledAuthor = isLinuxControlledAuthor();
const boundedNativeAuthor = linuxControlledAuthor || !!appleAuthor;
let boundedNativeSave = false;
const nativeSurface = new NativeSurface("library");
let nativeStartupFinished = false;
window.addEventListener("error", () => { if (!nativeStartupFinished) nativeSurface.reportFailed(); });
window.addEventListener("unhandledrejection", () => { if (!nativeStartupFinished) nativeSurface.reportFailed(); });
const bodyCloseParticipant = new LocalBodyClose<LiveDocument>({
    documents: () => documents,
    persistDraft: (doc, baseId) => persistDraft(doc, undefined, baseId),
    closeBaseId: documentCloseBaseId,
    sourceDigest: appleAuthor?.sourceDigest ?? sourceDigest,
    prepareDocumentClose: (request, input) => boundedNativeAuthor
        ? nativeSurface.prepareDocumentClose(request, input)
        : api("/api/desktop/document-flush", input),
    editorReadOnly: doc => doc.mode === "read" || doc.mode === "write" || readOnlySource(doc),
    resumeRender: doc => scheduleRender(doc, 0),
});
const openedSessions = new LocalOpenedSessions({
    documents: () => documents,
    closeActivity: libraryCloseActivity,
    request: api,
    reportReleaseFailure: reason => {
        const item = el("div", "toast error", reason);
        item.setAttribute("role", "alert");
        const dismiss = button("", () => item.remove(), "icon-button", "close");
        setUiAttr(dismiss, "aria-label", uiMessage("common.close"));
        item.append(dismiss);
        toastHost.append(item);
    },
});
let current: LiveDocument | null = null;
let renderedDocument: LiveDocument | null = null;
let renderedMode: ViewMode | null = null;
const everydayNavigation = new EverydayNavigation();
const libraryResume = new LibraryResume(localStorage);
let rememberedVisit: string | null = null;
let navigatingHistory = false;
const localNavigation = new LocalNavigation<LiveDocument>({
    current: () => current,
    live: doc => documents.includes(doc),
    published: finishDocumentNavigation,
    owns: id => openedSessions.owns(id),
    release: id => openedSessions.release(id),
});
const navigationContexts = new Map<LiveDocument, SavedDocumentNavigation>();
let query = "";
let selectedFolder: string | null = null;
let nodeQuery = "";
let followDocument = true;
let nodeContext = "";
let renderedNodeInventory: Inventory | null = null;
let renderedNodeFolder = "";
let renderedNodeQuery = "";
let sidebarComposing = false;
let sidebarRefreshPending = false;
const contentSelections = new Set<string>();
let nodeContents: {
    dispose(): void;
} | undefined;
const folderViews = new Map<string, {
    query: string;
    scroll: number;
    selection: string[];
}>();
const collapsed = new Set<string>();
let previewVisible = localStorage.getItem("weftext-preview") !== "false";
let activeSourceOrigin: Origin | null = null;
let startupError: UiText | null = null;
let recoveries: RecoveryInfo[] = [];
let renderHost: HTMLElement | null = null;
let flowScroll: HTMLElement | null = null;
let flowProjection: RenderOutput | null = null;
let readingOutlineTracker: ReadingOutlineTracker | null = null;
let pendingCreation: {
    route: string;
    payload: Record<string, unknown>;
    receipt?: OriginalFact;
} | null = null;
let pagedPreview: PagedPreview | null = null;
function captureNavigation(): void {
    if (!current)
        return;
    navigationContexts.set(current, { inventory, query, collapsed: [...collapsed], scroll: sidebar.querySelector(".file-tree")?.scrollTop ?? 0 });
}
function restoreNavigation(doc: LiveDocument, keepQuery = false): void {
    const saved = navigationContexts.get(doc);
    if (!saved)
        return;
    workspaceTools.assertLibraryChange(saved.inventory);
    setInventory(saved.inventory);
    if (!keepQuery) query = saved.query;
    collapsed.clear();
    saved.collapsed.forEach(path => collapsed.add(path));
}
function everydayEntries(): EverydayEntry[] {
    const entries = new Map<string, EverydayEntry>();
    for (const doc of documents)
        entries.set(doc.navigationKey, { key: doc.navigationKey, title: basename(doc.session.path), fileName: basename(doc.session.path), detail: () => `${uiTextValue(doc.session.path)} · ${uiTextValue(saveState(doc))}`, open: () => activateDocument(doc) });
    for (const entry of inventory?.entries ?? []) {
        if (!entry.path.toLowerCase().endsWith(".typ") || entry.kind === "blocked")
            continue;
        const existing = documents.find(doc => normalize(doc.session.path) === normalize(entry.path));
        if (existing)
            continue;
        const root = inventory!.root, workspaceId = inventory!.workspaceId;
        entries.set(entry.path, { key: entry.path, title: entry.title || entry.name, fileName: entry.name, detail: () => `${uiTextValue(entry.relativePath)} · ${uiTextValue(labelStatus[entry.identityStatus] ?? entry.identityStatus)}`, unavailable: ["duplicate", "invalid", "missing"].includes(entry.identityStatus) ? uiMessage("shell.identityCannotOpenExactly") : undefined,
            open: async () => { await openInventoryEntry(entry, root, workspaceId); } });
    }
    return [...entries.values()];
}
function openInventoryEntry(entry: InventoryEntry, root: string, workspaceId?: string): Promise<boolean> {
    return entry.nodeId && workspaceId ? openAdmittedNote(entry.nodeId, root, workspaceId) : openDocument(entry.path, root);
}
async function openAdmittedNote(nodeId: string, root: string, workspaceId: string): Promise<boolean> {
    const outcome = await runLocalNavigation(async attempt => {
        await prepareSwitch(attempt);
        if (!attempt.isCurrent()) return;
        const opened = attempt.track(await api<OpenedDocument>("/api/data/open", { root, entityKey: `weftext-node://${workspaceId}/${nodeId}` }));
        if (!attempt.isCurrent()) return;
        if (opened.nodeId !== nodeId || opened.workspaceId !== workspaceId)
            throw new UiError(uiMessage("shell.returnTargetMismatch"));
        return resolveNavigation(attempt, opened);
    });
    return outcome.kind === "adopted";
}
async function withBackgroundNote<T>(root: string, entityKey: string, contextCurrent: () => boolean,
    action: (target: LiveDocument, available: () => boolean) => Promise<T>): Promise<T> {
    const opened = await api<OpenedDocument>("/api/data/open", { root, entityKey, lifecycle: "live" });
    let refreshed: OpenedDocument | undefined;
    try {
        if (!contextCurrent() || opened.kind !== "managed" || !opened.nodeId || !opened.workspaceId
            || opened.workspaceId !== inventory?.workspaceId || normalize(opened.root) !== normalize(root)
            || entityKey !== `weftext-node://${opened.workspaceId}/${opened.nodeId}`)
            throw new UiError(uiMessage("queryEdit.documentIdentityMismatch"));
        const existing = documents.find(item => !readOnlySource(item) && item.session.opened.nodeId === opened.nodeId && item.session.opened.workspaceId === opened.workspaceId);
        if (existing) {
            const session = existing.session, sessionId = session.opened.sessionId;
            if (session.baseSource !== opened.source || normalize(session.path) !== normalize(opened.path) || saveBusy(existing) || pendingSave(existing))
                throw new UiError(uiMessage("queryEdit.documentIdentityMismatch"));
            // Independent opens mint independent bases. Ask Core to recheck the
            // retained writer before using its draft, without adopting a replacement.
            refreshed = await api<OpenedDocument>("/api/open", { sessionId });
            if (!contextCurrent() || !documents.includes(existing) || session.opened.sessionId !== sessionId
                || refreshed.sessionId !== sessionId || refreshed.baseId !== session.baseId || refreshed.source !== opened.source
                || refreshed.nodeId !== opened.nodeId || refreshed.workspaceId !== opened.workspaceId || refreshed.kind !== "managed"
                || normalize(refreshed.path) !== normalize(opened.path) || refreshed.recoveredDraftConflict)
                throw new UiError(uiMessage("queryEdit.documentIdentityMismatch"));
        }
        const target = existing ?? addDocument(opened, false);
        const available = () => documents.includes(target) && contextCurrent() && !bodyCloseParticipant.frozen && target.session.opened.nodeId === opened.nodeId
            && target.session.opened.workspaceId === opened.workspaceId && !readOnlySource(target) && !target.sourceTrashed
            && !target.session.opened.recoveredDraftConflict && !target.comparisonTarget && !target.externalSource
            && !saveBusy(target) && !pendingSave(target) && sourceConsumersAvailable(target) && !target.writing.retainInput && !target.editor.composing;
        return await action(target, available);
    } finally {
        for (const id of new Set([opened.sessionId, refreshed?.sessionId]))
            if (id && !openedSessions.owns(id)) await openedSessions.release(id);
    }
}

function previewSavedSource(entityKey: string, options: {
    accepts: () => boolean;
    range: (source: string) => Promise<SourceSelection | undefined>;
    title: (name: string) => UiText;
    unavailable: UiText;
    locationUnavailable: UiText;
    trigger?: HTMLElement;
    releaseFocus?: () => void;
}): Promise<void> {
    return libraryCloseActivity.run(async () => {
        const library = inventory, origin = current, originSession = origin?.session.opened.sessionId, originInput = origin?.session.inputId;
        if (!library?.workspaceId || !entityKey.startsWith(`weftext-node://${library.workspaceId}/`))
            throw new UiError(uiMessage("shell.targetOutsideCurrentLibrary"));
        const available = () => current === origin && current?.session.opened.sessionId === originSession
            && current?.session.inputId === originInput && inventory && inventory.workspaceId === library.workspaceId
            && inventory.root === library.root && options.accepts() && !document.querySelector("dialog.source-side-preview[open]");
        if (!available()) return;
        const opened = await api<OpenedDocument>("/api/data/open", { root: library.root, entityKey, lifecycle: "live" });
        let range: SourceSelection | undefined;
        try {
            if (!available()) return;
            if (opened.kind !== "managed" || opened.workspaceId !== library.workspaceId || !opened.nodeId
                || entityKey !== `weftext-node://${opened.workspaceId}/${opened.nodeId}` || normalize(opened.root) !== normalize(library.root))
                throw new UiError(options.unavailable);
            range = await options.range(opened.source);
        } finally {
            if (!openedSessions.owns(opened.sessionId)) await openedSessions.release(opened.sessionId);
        }
        if (!available()) return;
        options.releaseFocus?.();
        await showSavedSourcePreview(options.title(basename(opened.path)), options.locationUnavailable, opened.source, range, options.trigger).result;
    });
}

async function appendMaterial(): Promise<void> {
    await libraryCloseActivity.run(async () => {
        const lib = inventory, origin = current;
        if (!lib?.workspaceId) throw new UiError(uiMessage("shell.openLibraryFirst"));
        const choices = captureNotes(lib);
        if (!choices.length) throw new UiError(uiMessage("sectionCapture.noNote"));
        const picked = await modal<InventoryEntry>(uiMessage("sectionCapture.title"), uiMessage("sectionCapture.chooseNote"), (form, close) => {
            const select = el("select", "text-input");
            setUiAttr(select, "aria-label", uiMessage("sectionCapture.chooseNote"));
            for (const entry of choices) {
                const option = el("option", "", entry.relativePath); option.value = entry.nodeId!;
                option.selected = entry.nodeId === origin?.session.opened.nodeId;
                select.append(option);
            }
            const next = el("button", "button-primary", uiMessage("common.open")); next.type = "submit";
            form.append(select, next);
            form.onsubmit = event => { event.preventDefault(); close(choices.find(entry => entry.nodeId === select.value) ?? null); };
        });
        if (!picked) return;
        const contextCurrent = () => current === origin && inventory?.workspaceId === lib.workspaceId && normalize(inventory!.root) === normalize(lib.root);
        if (!contextCurrent()) throw new UiError(uiMessage("shell.creationTargetChanged"));
        await withBackgroundNote(lib.root, `weftext-node://${lib.workspaceId}/${picked.nodeId}`, contextCurrent, async (target, available) => {
            if (!available() || target.mode === "read") throw new UiError(uiMessage("shell.oldEditCannotApply"));
            const { source, serial, inputId } = target.session;
            const sessionId = target.session.opened.sessionId;
            const exact = () => available() && target.mode !== "read" && target.session.source === source && target.session.serial === serial
                && target.session.inputId === inputId && target.session.opened.sessionId === sessionId;
            const response = await api<unknown>("/api/editor-map", { sessionId, source, serial });
            const sections = captureSections(source, decodeEditorMapResponse(response, serial));
            if (!exact() || !sections.length) throw new UiError(uiMessage("sectionCapture.noSection"));
            const applied = await modal<boolean>(uiMessage("sectionCapture.title"), picked.relativePath, (form, close) => {
                const select = el("select", "text-input");
                const label = el("label", "field-label", uiMessage("sectionCapture.where"));
                label.append(select);
                for (const [index, section] of sections.entries()) {
                    const option = el("option", "", section.heading === null ? uiMessage("sectionCapture.bodyEnd") : `${"· ".repeat(Math.min(section.level - 1, 5))}${section.heading}`);
                    option.value = String(index); select.append(option);
                }
                const text = el("textarea", "text-input");
                text.rows = 6; text.required = true;
                const textLabel = el("label", "field-label", uiMessage("sectionCapture.material")); textLabel.append(text);
                const submit = el("button", "button-primary", uiMessage("sectionCapture.apply")); submit.type = "submit";
                form.append(label, textLabel, submit);
                form.onsubmit = event => {
                    event.preventDefault();
                    try {
                        const section = sections[Number(select.value)];
                        if (!section || !exact()) throw new UiError(uiMessage("sectionCapture.changed"));
                        if (!text.value.trim()) return;
                        const insert = captureTextInsertion(source, section.at, text.value);
                        const old = target.editor.selection;
                        const shift = (position: number) => position <= section.at ? position : position + insert.length;
                        target.editor.applyPatches(source, [{ from: section.at, to: section.at, expected: "", insert }],
                            { from: shift(old.from), to: shift(old.to) }, "input.capture.append");
                        close(true);
                    } catch (error) { showError(error); }
                };
            });
            if (applied) {
                await persistDraft(target);
                renderTabs();
                toast(uiMessage("sectionCapture.done"));
            }
        });
    });
}
function showQuickOpen(): void {
    openEverydayPicker(uiMessage("shell.quickOpen"), everydayEntries(), toast, everydayNavigation.recent);
}
function everydayCommands(): EverydayCommand[] {
    const doc = current, selection = reviewCurrentSelection();
    return [
        { id: "quick-open", label: uiMessage("shell.quickOpen"), detail: uiMessage("shell.quickOpenShortcut"), run: showQuickOpen },
        { id: "library-search", label: uiMessage("librarySearch.title"), unavailable: !inventory?.workspaceId ? uiMessage("shell.openLibraryFirst") : undefined, run: () => workspaceTools.findInLibrary() },
        ...([-1, 1] as const).map(direction => ({
            id: direction === -1 ? "previous-library-hit" : "next-library-hit",
            label: uiMessage(direction === -1 ? "heading.previousMatch" : "heading.nextMatch"),
            unavailable: workspaceTools.canStepLibrarySearch(direction) ? undefined : uiMessage("common.unavailable"),
            run: () => workspaceTools.stepLibrarySearch(direction),
        })),
        { id: "recent", label: uiMessage("shell.recentVisits"), run: () => showRecent() },
        { id: "comment-selection", label: uiMessage("selectionReview.comment"), unavailable: !selection ? uiMessage("knowledge.currentExactSelection") : undefined, run: () => selection?.open("comment") },
        { id: "suggest-selection", label: uiMessage("selectionReview.suggest"), unavailable: !selection ? uiMessage("knowledge.currentExactSelection") : undefined, run: () => selection?.open("suggestion") },
        { id: "append-material", label: uiMessage("sectionCapture.title"), unavailable: !inventory?.workspaceId ? uiMessage("shell.openLibraryFirst") : undefined, run: appendMaterial },
        { id: "new-note", label: uiMessage("shell.newNote"), unavailable: !inventory?.workspaceId ? uiMessage("shell.openLibraryFirst") : undefined, run: createNote },
        { id: "open-file", label: uiMessage("shell.openOutsideTypst"), run: openOutsideFile },
        { id: "save", label: uiMessage("shell.saveCurrentNote"), unavailable: !doc ? uiMessage("shell.openNoteFirst") : undefined, run: () => saveDocument(doc!) },
        { id: "resources", label: uiMessage("shell.browseImportResources"), run: () => { dock.reveal("nodes"); } },
        { id: "relationship-graph", label: uiMessage("shell.openRelationshipGraph"), unavailable: !doc ? uiMessage("shell.openNoteFirst") : undefined, run: () => libraryCloseActivity.run(async () => { await workspaceTools.show("knowledge"); workspaceTools.selectKnowledgeTab("graph"); }) },
        { id: "extract-note", label: uiMessage("writing.extractNote"), unavailable: !doc || !inventory?.workspaceId || doc.mode === "read" || readOnlySource(doc) ? uiMessage("everydayWriting.writableSessionRequired") : undefined, run: async () => { if (doc) await libraryCloseActivity.run(() => extractNote(doc)); } },
        { id: "heading-structure", label: uiMessage("shell.openHeadingStructure"), unavailable: !doc ? uiMessage("shell.openNoteFirst") : undefined, run: () => libraryCloseActivity.run(async () => { await workspaceTools.show("outline"); }) },
        ...everydayWritingCommands(doc?.writing, !!doc && sourceConsumersAvailable(doc) && doc.mode !== "read" && !readOnlySource(doc) && !doc.writing.state.composing && !doc.editor.composing, insertEverydayQuery),
    ];
}
function showRecent(): void {
    const entries = everydayEntries();
    openEverydayPicker(uiMessage("shell.recentVisits"), everydayNavigation.recent.flatMap(key => entries.filter(entry => entry.key === key)), toast);
}
async function stepNavigation(direction: -1 | 1): Promise<void> {
    const finishNativeActivity = libraryCloseActivity.begin();
    try {
        const key = everydayNavigation.target(direction), target = documents.find(doc => doc.navigationKey === key);
        if (!key || !target)
            return;
        navigatingHistory = true;
        try {
            await runLocalNavigation(attempt => selectDocument(attempt, target), () => everydayNavigation.arrive(direction, key));
        }
        finally {
            navigatingHistory = false;
            renderEverydayBar();
        }
    } finally { finishNativeActivity(); }
}
function renderEverydayBar(): void {
    if (boundedNativeAuthor) return;
    if (current && !navigatingHistory) everydayNavigation.visit(current.navigationKey);
    const opened = current?.session.opened;
    const visit = opened && opened.kind === "managed" && opened.workspaceId && opened.nodeId ? [opened.workspaceId, opened.nodeId] as const : null;
    const key = visit ? JSON.stringify(visit) : null;
    if (visit && key !== rememberedVisit && current && !current.sourceTrashed && sourceConsumersAvailable(current))
        libraryResume.remember(visit[0], visit[1], "visited");
    rememberedVisit = key;
    everydayBar.replaceChildren();
    for (const [direction, label] of [[-1, uiMessage("shell.back")], [1, uiMessage("shell.forward")]] as const) {
        const control = button("", () => stepNavigation(direction), `icon-button navigation-direction ${direction < 0 ? "back" : "forward"}`, "arrow");
        setUiAttr(control, "aria-label", label);
        setUiAttr(control, "title", label);
        control.disabled = !everydayNavigation.target(direction);
        everydayBar.append(control);
    }
    const quick = button("", showQuickOpen, "icon-button", "search");
    setUiAttr(quick, "aria-label", uiMessage("shell.quickOpen"));
    setUiAttr(quick, "title", uiMessage("shell.quickOpenShortcut"));
    const commands = button(uiMessage("cli.commandsHeading"), () => openEverydayMenu(uiMessage("cli.commandsHeading"), everydayCommands(), toast), "text-button command-search");
    everydayBar.append(quick, commands);
}
async function insertEverydayQuery(): Promise<void> {
    const finishNativeActivity = libraryCloseActivity.begin();
    try {
        const doc = current;
        if (!doc?.session.opened.nodeId || !doc.session.opened.workspaceId)
            throw new UiError(uiMessage("shell.embeddedQueryRequirements"));
        await prepareSwitch();
        await doc.writing.prepareCommand();
        const at = doc.writing.insertionPoint();
        const basis = { sessionId: doc.session.opened.sessionId, source: doc.session.source, serial: doc.session.serial, inputId: doc.session.inputId, baseId: doc.session.baseId };
        const operation = operationId();
        await modal<void>(uiMessage("shell.insertEmbeddedQuery"), uiMessage("shell.embeddedQueryDescription"), (form, close) => {
            const label = el("input", "text-input");
            label.value = "笔记列表";
            label.required = true;
            const condition = el("input", "text-input");
            setUiAttr(condition, "placeholder", uiMessage("shell.queryEmptyScopePlaceholder"));
            const name = el("label", "field-label", uiMessage("shell.queryName"));
            name.append(label);
            const where = el("label", "field-label", uiMessage("shell.queryFilter"));
            where.append(condition);
            const kind = el("select", "text-input");
            setUiAttr(kind, "aria-label", uiMessage("shell.querySource"));
            for (const [value, text] of [["new", uiMessage("shell.queryNewDefinition")], ["call", uiMessage("shell.queryReuseSavedDefinition")]] as const) {
                const option = el("option", "", text);
                option.value = value;
                kind.append(option);
            }
            const shared = el("fieldset");
            shared.hidden = true;
            shared.append(el("legend", "", uiMessage("shell.querySelectDefinitionOwner")));
            const owners = el("select", "text-input");
            setUiAttr(owners, "aria-label", uiMessage("shell.queryDefinitionOwnerNote"));
            const definitions = el("select", "text-input");
            setUiAttr(definitions, "aria-label", uiMessage("shell.queryReusedDefinition"));
            const mode = el("select", "text-input");
            setUiAttr(mode, "aria-label", uiMessage("shell.queryReuseVersionMode"));
            for (const [value, text] of [["current", uiMessage("queryPanel.currentDefinition")], ["pinned", uiMessage("shell.queryPinExactVersion")]] as const) {
                const option = el("option", "", text);
                option.value = value;
                mode.append(option);
            }
            const revision = el("input", "text-input");
            setUiAttr(revision, "aria-label", uiMessage("shell.queryReusedExactVersion"));
            revision.disabled = true;
            mode.onchange = () => { revision.disabled = mode.value !== "pinned"; };
            if (inventory?.root === doc.session.opened.root)
                for (const entry of inventory.entries.filter(entry => entry.kind === "node" && entry.identityStatus === "admitted" && entry.nodeId)) {
                    const option = el("option", "", entry.title || entry.name);
                    option.value = `weftext-node://${doc.session.opened.workspaceId}/${entry.nodeId}`;
                    owners.append(option);
                }
            let loadedOwner = "";
            const load = button(uiMessage("shell.queryLoadOwnerDefinitions"), async () => libraryCloseActivity.run(async () => {

                const owner = owners.value;
                if (!owner)
                    throw new UiError(uiMessage("shell.querySelectActualOwnerFirst"));
                load.disabled = true;
                try {
                    const result = await api<{
                        ownerRevision: string | null;
                        definitions: {
                            key: string;
                            label: string;
                        }[];
                    }>("/api/query/definitions", { root: doc.session.opened.root, owner });
                    if (!form.isConnected || owners.value !== owner)
                        return;
                    definitions.replaceChildren();
                    for (const definition of result.definitions) {
                        const option = el("option", "", definition.label.replace(/^weftext-query-/, ""));
                        option.value = definition.key;
                        definitions.append(option);
                    }
                    revision.value = result.ownerRevision ?? "";
                    loadedOwner = owner;
                    if (!result.definitions.length) {
                        setUiText(error, uiMessage("shell.queryOwnerHasNoDefinition"));
                        error.hidden = false;
                    }
                }
                catch (failure) {
                    setUiText(error, failure instanceof Error ? errorUiText(failure) : String(failure));
                    error.hidden = false;
                }
                finally {
                    load.disabled = false;
                }

            }));
            owners.onchange = () => { definitions.replaceChildren(); loadedOwner = ""; };
            shared.append(owners, load, definitions, mode, revision, el("p", "field-help", uiMessage("shell.queryReuseDescription")));
            kind.onchange = () => { shared.hidden = kind.value !== "call"; where.hidden = kind.value === "call"; };
            const error = el("p", "writing-error");
            error.setAttribute("role", "alert");
            error.hidden = true;
            const submit = el("button", "button-primary", uiMessage("shell.insertQuery"));
            submit.type = "submit";
            form.append(name, kind, where, shared, error, button(uiMessage("common.cancel"), () => close(null)), submit);
            const selection = () => JSON.stringify([kind.value, owners.value, definitions.value, mode.value, revision.value]);
            const available = () => current === doc && doc.session.opened.sessionId === basis.sessionId && doc.session.baseId === basis.baseId && doc.session.source === basis.source && (doc.session.serial === basis.serial && (basis.inputId === undefined || doc.session.inputId === basis.inputId)) && sourceConsumersAvailable(doc) && !doc.sourceTrashed && !readOnlySource(doc) && doc.mode !== "read";
            form.onsubmit = event => {
                event.preventDefault();
                submit.disabled = true;
                error.hidden = true;
                void (async () => libraryCloseActivity.run(async () => {

                    if (!available())
                        throw new UiError(uiMessage("shell.querySourceChangedDuringConfirmation"));
                    const nameValue = label.value, conditionValue = condition.value, selected = selection();
                    const nativeName = nameValue.trim().replace(/\s+/g, "-");
                    if (!/^[\p{L}\p{N}_-]+$/u.test(nativeName))
                        throw new UiError(uiMessage("shell.queryNameCharacters"));
                    let plan: import("./query-plan").QueryPlan = { scope: { descendants: true, lifecycle: "live" }, types: [], ...(conditionValue ? { where: conditionValue } : {}), select: [{ name: "title", expr: "title" }], order: [], take: 100 };
                    if (kind.value === "call") {
                        if (loadedOwner !== owners.value || !definitions.value || mode.value === "pinned" && !revision.value)
                            throw new UiError(uiMessage("shell.querySelectExactDefinitionVersion"));
                        plan = { scope: { descendants: true, lifecycle: "live" }, types: [], select: [], order: [], advanced: { call: { owner: owners.value, selection: mode.value === "pinned" ? { mode: "pinned", key: definitions.value, revision: revision.value } : { mode: "current", key: definitions.value }, arguments: {} } } };
                    }
                    const result = await api<{
                        draftOnly: boolean;
                        source: string;
                        serial: number;
                        patchUnit: string;
                        patches: {
                            from: number;
                            to: number;
                            text: string;
                            expected: string;
                        }[];
                    }>("/api/query/definition/draft", { ...queryBasisWire(basis), at, baseId: basis.baseId, operationId: operation, label: `weftext-query-${nativeName}`, plan });
                    if (!available() || !form.isConnected || label.value !== nameValue || condition.value !== conditionValue || selection() !== selected || !result.draftOnly || result.serial !== basis.serial || result.patchUnit !== "utf16")
                        throw new UiError(uiMessage("shell.queryProposalOrInputChanged"));
                    const patches = result.patches.map(patch => ({ ...patch, insert: patch.text }));
                    if (applySourcePatches(basis.source, patches) !== result.source)
                        throw new UiError(uiMessage("shell.queryPatchMismatch"));
                    doc.editor.applyPatches(basis.source, patches, undefined, "input.query.insert");
                    close(undefined);
                    await persistDraft(doc);
                    scheduleRender(doc, 0);

                }))().catch(failure => {
                    if (!form.isConnected) {
                        showError(failure);
                        return;
                    }
                    setUiText(error, failure instanceof ApiError && failure.code === "schemaRevisionRequired" ? uiMessage("shell.queryInstallFieldsFirst") : failure instanceof Error ? errorUiText(failure) : String(failure));
                    error.hidden = false;
                    submit.disabled = false;
                });
            };
        });
    } finally { finishNativeActivity(); }
}
let projectionMappings: KnowledgeTextMapping[] = [];
let readingSelection: {
    sessionId: string;
    serial: number;
    selection: NonNullable<KnowledgeContext["selection"]>;
} | null = null;
const recognitionPanel = new LazyRecognitionPanel({
    request: (path, body) => api(`/api/recognition${path}`, body),
    identity: () => current ? current.session.opened.root : null,
    committed: root => workspaceTools.invalidateLibraryEnvironment(root),
    target: () => current ? { sessionId: current.session.opened.sessionId, parent: selectedFolder ?? current.session.opened.root, name: "资料导入" } : null,
    notify: toast,
    created: async (receipt, target) => libraryCloseActivity.run(async () => {

        const node = receipt.nodeRefs[0];
        if (!node) throw new UiError(uiMessage("shell.importCreatedNoteUnavailable"));
        await prepareSwitch();
        const opened = await api<OpenedDocument>("/api/recognition/open", { operationId: receipt.operationId, target, node });
        await acceptCreatedDocument(opened, receipt.operationId);

    }),
});
let recognitionSession = "";
function workspaceDocumentBasis(doc: LiveDocument | null) {
    if (!doc || doc.sourceTrashed || !sourceConsumersAvailable(doc)) return null;
    const { session } = doc;
    const { sessionId, root, nodeId, workspaceId } = session.opened;
    return { sessionId, source: session.source, serial: session.serial, inputId: session.inputId, baseId: session.baseId,
        path: session.path, root, nodeId, workspaceId, dirty: session.dirty, inputRevision: session.acknowledgedInputRevision ?? undefined };
}
const workspaceTools = new WorkspaceTools({
    extractSection: item => {
        const doc = current;
        const heading = doc?.writing.map?.structures.find(s => s.kind === "heading" && s.range.utf16From === item.range?.utf16From && s.range.utf16To === item.range.utf16To);
        if (!doc || !heading) return toast(uiMessage("heading.outlineBasisChanged"), true);
        void libraryCloseActivity.run(() => extractNote(doc, heading.range)).catch(showError);
    },
    moveSection: (item, direction, neighbor) => {
        const doc = current;
        if (!doc || doc.mode === "read" || readOnlySource(doc) || !sourceConsumersAvailable(doc) || !doc.session.projectionCurrent)
            return toast(uiMessage("everydayWriting.writableSessionRequired"), true);
        const heading = doc.writing.map?.structures.find(s => s.kind === "heading" && s.levelWritable && s.range.utf16From === item.range?.utf16From && s.range.utf16To === item.range.utf16To);
        const target = neighbor && doc.writing.map?.structures.find(s => s.kind === "heading" && s.levelWritable && s.range.utf16From === neighbor.range?.utf16From && s.range.utf16To === neighbor.range?.utf16To);
        if (!heading || (neighbor && !target)) return toast(uiMessage("heading.outlineBasisChanged"), true);
        void libraryCloseActivity.run(() => moveWritingSection(doc.writing, heading.range, direction, target?.range)).catch(showError);
    },
    getOutlineSnapshot: () => {
        const doc = current;
        if (!doc || !doc.session.projectionCurrent || !sourceConsumersAvailable(doc) || doc.editor.composing || doc.writing.state.pending || doc.writing.state.composing)
            return null;
        const projection = doc.session.projection!, basis = outlineProjections.get(projection);
        const currentBasis: OutlineBasis = { sessionId: doc.session.opened.sessionId, source: doc.session.source, serial: doc.session.serial, inputId: doc.session.inputId, path: doc.session.path, root: doc.session.opened.root };
        return basis && projection.headingStructure && sameOutlineBasis(basis, currentBasis) ? { basis, snapshot: projection.headingStructure } : null;
    },
    isReadingOutline: () => current?.mode === "read",
    revealHeading: heading => {
        const doc = current;
        if (!doc || !doc.session.projectionCurrent || !sourceConsumersAvailable(doc) || !renderHost || !renderHost.isConnected || !renderHost.getClientRects().length || !headingMatchesDisplay(doc.session.projection?.tree, heading))
            return false;
        const target = Array.from(renderHost.querySelectorAll<HTMLElement>("[data-document-node-key]")).find(node => node.dataset.documentNodeKey === heading.key);
        if (!target?.getClientRects().length || !dock.dismissDrawer())
            return false;
        if (!target.hasAttribute("tabindex"))
            target.tabIndex = -1;
        doc.readingReturn = undefined;
        target.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });
        target.focus({ preventScroll: true });
        return true;
    },
    embeddedQueries: () => current && sourceConsumersAvailable(current) ? current.queries.outputSelections() : [],
    getDocument: () => workspaceDocumentBasis(current),
    getLibrarySearchDraft: opened => {
        const matches = documents.filter(({ session }) => opened.kind === "managed" && !!opened.nodeId && !!opened.workspaceId &&
            session.opened.kind === "managed" && session.opened.nodeId === opened.nodeId && session.opened.workspaceId === opened.workspaceId &&
            normalize(session.opened.root) === normalize(opened.root) && normalize(session.path) === normalize(opened.path));
        return workspaceDocumentBasis(matches.length === 1 ? matches[0] : null) ?? undefined;
    },
    selection: () => {
        if (!current)
            return undefined;
        // A rendered selection must not override the range in an explicit source editor.
        if (current.mode !== "source" && current.mode !== "styled" && readingSelection?.sessionId === current.session.opened.sessionId && readingSelection.serial === current.session.serial)
            return readingSelection.selection;
        const range = current.editor.selection;
        return range.from === range.to ? undefined : range;
    },
    sourceInsertionRange: () => current && (current.mode === "source" || current.mode === "styled") ? current.editor.selection : undefined,
    beforeAction: prepareSwitch, notify: toast, openDocument: async (path, root) => { await openDocument(path, root); },
    openResolved: async (load, options) => {
        let opened: OpenedDocument | undefined;
        let receipt: ResolvedNavigationReceipt | undefined;
        await runLocalNavigation(async attempt => {
            opened = await loadNavigationDocument(attempt, load, options);
            if (opened) return resolveNavigation(attempt, opened, options?.current);
        }, doc => {
            if (!opened) return;
            const attempt = localNavigation.active;
            receipt = { opened, isCurrent: () => localNavigation.active === attempt && current === doc && documents.includes(doc) };
        });
        return receipt;
    },
    refreshLibrary: async (root) => libraryCloseActivity.run(async () => {

        if (inventory && normalize(inventory.root) === normalize(root))
            await refreshInventory();

    }),
    syncApplied: async (root) => libraryCloseActivity.run(async () => {

        workspaceTools.invalidateLibraryEnvironment(root);
        if (inventory && normalize(inventory.root) === normalize(root))
            await refreshInventory();
        for (const doc of documents.filter(d => normalize(d.session.opened.root) === normalize(root))) {
            const originalSession = doc.session.opened.sessionId;
            const stillOpen = (): boolean => documents.includes(doc) && doc.session.opened.sessionId === originalSession;
            doc.sourceRefreshing = true;
            doc.renderGeneration++;
            clearTimeout(doc.renderTimer);
            doc.queries.invalidate();
            doc.session.projection = null;
            doc.editor.clearTokens();
            if (doc === current) {
                pagedPreview?.invalidate(uiMessage("shell.syncCheckingDraftRetained"));
                workspaceTools.documentChanged();
            }
            let fresh: OpenedDocument | undefined;
            try {
                // A committed sync can arrive during later preedit. Settle/checkpoint
                // input before replacing any surface, retaining shared editor/Undo.
                await doc.writing.settleForSessionChange();
                if (!stillOpen())
                    continue;
                if (!readOnlySource(doc))
                    await persistDraft(doc);
                if (!stillOpen())
                    continue;
                let unavailable = false;
                try {
                    if (doc.session.opened.nodeId && doc.session.opened.workspaceId)
                        fresh = await api<OpenedDocument>("/api/data/open", { root, entityKey: `weftext-node://${doc.session.opened.workspaceId}/${doc.session.opened.nodeId}` });
                }
                catch {
                    unavailable = true;
                }
                await doc.writing.deferUntilCompositionEnds(() => {
                    if (!stillOpen())
                        return;
                    if (fresh && (fresh.source !== doc.session.baseSource || normalize(fresh.path) !== normalize(doc.session.path))) {
                        doc.externalSource = fresh.source;
                        openedSessions.setComparison(doc, fresh);
                        doc.session.error = uiMessage("shell.syncDiskChanged");
                    }
                    else if (unavailable)
                        doc.session.error = uiMessage("shell.syncNoteUnreadable");
                    // Equality cannot prove unchanged sidecars or compilation inputs.
                    // A moved writer waits for explicit comparison instead of compiling
                    // its old pathname or silently installing the fresh Save basis.
                    doc.renderGeneration++;
                    doc.queries.invalidate();
                    doc.session.projection = null;
                });
            }
            finally {
                openedSessions.retireUnowned(fresh?.sessionId);
                doc.sourceRefreshing = false;
                if (stillOpen())
                    scheduleRender(doc, 0);
            }
        }
        const displayed = current;
        if (displayed && normalize(displayed.session.opened.root) === normalize(root)) {
            await displayed.writing.deferUntilCompositionEnds(() => {
                if (current !== displayed)
                    return;
                pagedPreview?.invalidate();
                if (!displayed.writing.retainInput)
                    renderContent();
                else
                    refreshChrome();
            });
        }
        await workspaceTools.refreshAfterSync(root);
        renderSidebar();

    }),
    canEditSource: () => !bodyCloseParticipant.frozen && !!current && sourceConsumersAvailable(current) && current.mode !== "read" && !readOnlySource(current) && !current.writing.state.composing,
    savedDefinition: async (result, basis) => libraryCloseActivity.run(async () => {
        const receipt = result as OriginalFact & { document?: OpenedDocument; committedSource?: string; documentSourceMatchesCommit?: boolean };
        if (originalCommitted(receipt)) workspaceTools.invalidateLibraryEnvironment(basis.root);
        const returned = receipt.document;
        if (!returned || typeof returned.sessionId !== "string" || typeof returned.source !== "string") throw new UiError(uiMessage("shell.querySaveFileReceiptMissing"));
        let opened = returned;
        try {
            const doc = documents.find(item => item.session.opened.sessionId === basis.sessionId);
            if (!doc) throw new UiError(uiMessage("shell.querySavedReopen"));
            const comparison = (key: "shell.queryCommittedDiskChanged" | "shell.querySavedNewInputRetained"): never => {
                openedSessions.setComparison(doc, returned); doc.externalSource = returned.source;
                doc.session.error = uiMessage(key);
                if (doc === current) renderContent();
                throw new UiError(uiMessage(key));
            };
            if (receipt.documentSourceMatchesCommit !== true || receipt.committedSource !== returned.source) comparison("shell.queryCommittedDiskChanged");
            await doc.writing.settleForSessionChange();
            if (opened.sessionId !== basis.sessionId) opened = await api<OpenedDocument>("/api/open", { sessionId: basis.sessionId });
            if (!documents.includes(doc) || doc.session.opened.sessionId !== basis.sessionId || opened.sessionId !== basis.sessionId || opened.source !== receipt.committedSource || opened.recoveredDraftConflict || doc.session.source !== basis.source || (doc.session.serial !== basis.serial || (basis.inputId !== undefined && doc.session.inputId !== basis.inputId)) || doc.session.baseId !== basis.baseId)
                comparison("shell.querySavedNewInputRetained");
            doc.session.opened = opened; doc.editor.clearTokens();
            if (doc.editor.source !== opened.source) doc.editor.applyCommitted(opened.source);
            doc.session.acknowledgeSave(opened.source, opened.baseId, opened.path);
            doc.lastSave = undefined; doc.session.projection = null;
            await persistDraft(doc); scheduleRender(doc, 0); await refreshInventory(); refreshChrome();
        } finally { openedSessions.retireUnowned(returned.sessionId, opened.sessionId); }
    }),
    selectSource: (from, to) => {
        const blocked = current?.writing.sourceJumpBlocked;
        if (blocked) { toast(blocked); return; }
        if (current && Number.isSafeInteger(from) && Number.isSafeInteger(to)
            && from >= 0 && to >= from && to <= current.session.source.length && dock.dismissDrawer()) {
            current.mode = "source";
            current.editor.clearReveal();
            renderContent();
            // An explicit location supersedes the scroll position that the
            // source pane would otherwise restore on the next layout frame.
            current.sourceScroll = undefined;
            current.editor.select(from, to);
        }
    },
    revealLibrarySearchHit,
    applyPatch: async (patch, basis) => libraryCloseActivity.run(async () => {

        const doc = documents.find(item => item.session.opened.sessionId === basis.sessionId);
        if (!doc || doc.session.source !== basis.source || (doc.session.serial !== basis.serial || (basis.inputId !== undefined && doc.session.inputId !== basis.inputId)) || doc.session.baseId !== basis.baseId || doc.mode === "read" || readOnlySource(doc) || doc.writing.state.composing)
            throw new UiError(uiMessage("shell.oldEditCannotApply"));
        await doc.writing.flush();
        if (doc.session.source !== basis.source || (doc.session.serial !== basis.serial || (basis.inputId !== undefined && doc.session.inputId !== basis.inputId)))
            throw new UiError(uiMessage("shell.inputEnteredDraft"));
        doc.editor.apply(patch.from, patch.to, patch.text);
        await persistDraft(doc);
        scheduleRender(doc, 0);

    }),
    created: acceptCreatedDocument,
    navigate: async (target) => libraryCloseActivity.run(async () => {

        if (typeof target === "string")
            await navigateLink(target);
        else {
            if (!inventory?.workspaceId || target.workspaceId !== inventory.workspaceId)
                throw new UiError(uiMessage("shell.targetOutsideCurrentLibrary"));
            await openAdmittedNote(target.nodeId, inventory.root, target.workspaceId);
        }

    }),
    previewBacklink: (source, occurrence, sourceHash, trigger, accepts) => previewSavedSource(`weftext-node://${source.workspaceId}/${source.nodeId}`, {
        accepts, trigger,
        title: name => displayMessage("knowledge.backlinkSourceTitle", { p0: uiDisplayParameter(name) }),
        unavailable: uiMessage("knowledge.backlinkSourceUnavailable"),
        locationUnavailable: uiMessage("knowledge.backlinkSourceLocationUnavailable"),
        range: async text => {
            if (occurrence.raw && sourceHash && sourceHash === await sourceDigest(text))
                return savedOccurrenceRange(text, occurrence, occurrence.raw);
        },
    }),
    previewLibrarySearch: (hit, needle, releaseFocus, accepts) => previewSavedSource(hit.entityKey, {
        accepts, releaseFocus,
        title: name => displayMessage("librarySearch.previewSourceTitle", { p0: uiDisplayParameter(name) }),
        unavailable: uiMessage("queryHit.changed"),
        locationUnavailable: uiMessage(hit.annotation || hit.from === null ? "librarySearch.sourceLocationMissing" : "librarySearch.sourceLocationChanged"),
        range: async source => {
            if (hit.annotation || hit.from === null || hit.sourceHash !== await sourceDigest(source)) return;
            try {
                return librarySearchRange(hit, needle, source);
            } catch (error) {
                if (!(error instanceof UiError)) throw error;
            }
        },
    }),
    applyReceipt: async (receipt, context) => libraryCloseActivity.run(async () => {

        if (!originalCommitted(receipt)) throw new UiError(uiMessage("shell.originalCommittedReceiptRequired"));
        const opened = receipt.document as OpenedDocument | undefined;
        const returned = [opened, ...((receipt.affectedDocuments as { document?: OpenedDocument }[] | undefined) ?? []).map(effect => effect.document)];
        try {
        workspaceTools.invalidateLibraryEnvironment(context.root);
        const doc = documents.find(item => item.session.opened.sessionId === context.sessionId || Boolean(context.nodeId && context.workspaceId && item.session.opened.nodeId === context.nodeId && item.session.opened.workspaceId === context.workspaceId));
        let deliveryPending: UiText | null = receipt.documentError ? apiErrorUiText(receipt.documentError) : receipt.documentSourceMatchesCommit === false ? uiMessage("shell.committedBodyChanged") : null;
        if (doc)
            await doc.writing.settleForSessionChange();
        if (doc && (receipt.documentSourceMatchesCommit === false || receipt.documentError)) {
            doc.session.error = uiMessage("shell.committedContentReceiptMismatch");
            if (doc === current)
                renderContent();
        }
        else if (receipt.documentDisposition === "trashed" && doc) {
            doc.sourceTrashed = true;
            doc.editor.clearTokens();
            doc.session.error = uiMessage("shell.noteRecycledDraftRetained");
            await persistDraft(doc);
            if (current === doc)
                renderContent();
        }
        else if (opened && receipt.documentDisposition === "created") {
            const receiving = documents.find(item => item.session.opened.nodeId === opened.nodeId && item.session.opened.workspaceId === opened.workspaceId);
            if (current === doc || receiving === current) await acceptCreatedDocument(opened, receipt.operationId);
            else deliveryPending = displayMessage("shell.createdReturnForOriginalDelivery", { name: uiDisplayParameter(basename(opened.path)) });
        }
        else if (opened && doc && opened.sessionId === doc.session.opened.sessionId && opened.source === doc.session.baseSource) {
            // Namespace changes keep the same saved bytes. Preserve newer local input,
            // the shared editor and Undo while rebinding the real Core save session.
            doc.session.opened = opened;
            doc.editor.clearTokens();
            doc.session.acknowledgeSave(opened.source, opened.baseId, opened.path);
            doc.lastSave = undefined;
            doc.session.projection = null;
            await persistDraft(doc);
            scheduleRender(doc, 0);
            if (current === doc)
                renderContent();
        }
        else if (opened && doc && opened.sessionId === doc.session.opened.sessionId && doc.session.source === context.source && doc.session.serial === context.serial && doc.session.inputId === context.inputId && !doc.session.dirty) {
            doc.session.opened = opened;
            doc.editor.clearTokens();
            if (doc.editor.source !== opened.source)
                doc.editor.applyCommitted(opened.source);
            doc.session.acknowledgeSave(opened.source, opened.baseId, opened.path);
            doc.lastSave = undefined;
            doc.session.projection = null;
            await persistDraft(doc);
            scheduleRender(doc, 0);
            if (current === doc)
                renderContent();
        }
        else if (opened && doc) {
            doc.session.error = uiMessage("shell.fileOperationCompletedNewInputRetained");
            refreshChrome();
            openedSessions.setComparison(doc, opened);
            deliveryPending = doc.session.error;
        }
        if (receipt.documentDisposition === "created" && !opened) deliveryPending ||= uiMessage("shell.createdDocumentNotDelivered");
        const affected = receipt.affectedDocuments as {
            priorSessionId: string;
            document?: OpenedDocument;
            documentDisposition: string;
            documentError?: ApiErrorBody;
        }[] | undefined;
        for (const effect of affected ?? []) {
            const related = documents.find(item => item.session.opened.sessionId === effect.priorSessionId);
            if (!related)
                continue;
            await related.writing.settleForSessionChange();
            if (effect.documentDisposition === "trashed") {
                related.sourceTrashed = true;
                related.editor.clearTokens();
                related.session.error = uiMessage("shell.parentFolderRecycled");
                await persistDraft(related);
            }
            else if (effect.document && effect.document.sessionId === related.session.opened.sessionId && effect.document.source === related.session.baseSource) {
                related.session.opened = effect.document;
                related.editor.clearTokens();
                related.session.acknowledgeSave(effect.document.source, effect.document.baseId, effect.document.path);
                related.lastSave = undefined;
                related.session.projection = null;
                await persistDraft(related);
                scheduleRender(related, 0);
            }
            else {
                related.session.error = displayMessage("shell.folderOperationCompleted", { p0: uiDisplayParameter(effect.documentError ? apiErrorUiText(effect.documentError) : uiMessage("shell.childNoteChanged")) });
                if (effect.document) {
                    related.saveAsChangedTarget = effect.document.path;
                    openedSessions.setComparison(related, effect.document);
                }
                deliveryPending ||= related.session.error;
            }
            if (related === current)
                renderContent();
        }
        await refreshInventory();
        if (deliveryPending) throw new UiError(deliveryPending);
        } finally { openedSessions.retireUnowned(...returned.map(document => document?.sessionId)); }

    }),
    stylesChanged: async (root) => libraryCloseActivity.run(async () => {

        pagedPreview?.invalidate(uiMessage("shell.libraryStyleRecompiling"));
        for (const doc of documents.filter(item => normalize(item.session.opened.root) === normalize(root))) {
            doc.session.projection = null;
            doc.editor.clearTokens();
            scheduleRender(doc, 0);
        }
        if (current?.layout === "paged")
            await pagedPreview?.render();
        await refreshInventory();

    }),
});
let interfaceLocale = boundedNativeAuthor || linuxControlledViewer ? undefined
    : new InterfaceLocaleControl(localLocalePreferences(api), () => nativeSurface.confirmLocale());
document.documentElement.lang = locale.current;
locale.subscribe(value => { document.documentElement.lang = value; });
window.addEventListener("pagehide", event => { if (!event.persisted)
    interfaceLocale?.dispose(); });
const navigationLayout = installNavigationLayout({ shell, sidebar: dock.left, workspaceBody, inspector: dock.right, toolbar: ribbon.element, notify: toast });
function historyContext(doc: LiveDocument | null): HistoryContext | null {
  if (!doc) return null;
  const { session } = doc;
  const source = doc.writing.recoverySource() ?? session.source;
  return { ownerKey: doc.navigationKey, sessionId: session.opened.sessionId, source, serial: session.serial, inputId: session.inputId,
    baseId: session.baseId, baseSource: session.baseSource, path: session.path,
    inputRevision: source === session.source ? session.acknowledgedInputRevision ?? undefined : undefined,
    root: session.opened.root, nodeId: session.opened.nodeId, workspaceId: session.opened.workspaceId,
    dirty: source !== session.baseSource, readOnly: doc.mode === "read" || readOnlySource(doc) || doc.sourceTrashed,
    savePending: session.savePending, unresolvedSave: !!pendingSave(doc) || !!session.opened.recoveredDraftConflict };
}
const historyPanel = new HistoryPanel({
  getDocument: () => historyContext(current), request: api, prepareRestore: prepareSwitch, notify: toast,
  restorePending: () => { refreshChrome(); },
  restored: async (result, basis) => libraryCloseActivity.run(async () => {
        if (result.receipt.status === "saved") workspaceTools.invalidateLibraryEnvironment(basis.root);
        const doc = documents.find(item => item.navigationKey === basis.ownerKey && item.session.opened.nodeId === basis.nodeId && item.session.opened.workspaceId === basis.workspaceId);
        if (!doc) throw new UiError(uiMessage("shell.olderVersionSavedReopen"));
        await doc.writing.settleForSessionChange();
        const prior = doc.session.opened;
        const received = new Set<string>();
        try {
            const fact = await api<Receipt & OriginalFact & { committedSource?: string; document?: OpenedDocument; documentSourceMatchesCommit?: boolean }>("/api/operations/status", { operationId: result.receipt.operationId });
            const comparison = fact.document;
            if (comparison) received.add(comparison.sessionId);
            if (!documents.includes(doc) || doc.session.opened !== prior || fact.operationId !== result.receipt.operationId || fact.status !== "committed" || fact.baseId !== result.receipt.baseId || fact.path !== result.receipt.path || fact.committedSource !== result.source || !comparison || comparison.nodeId !== basis.nodeId || comparison.workspaceId !== basis.workspaceId || comparison.kind !== "managed" || comparison.source !== result.source || fact.documentSourceMatchesCommit !== true || fact.documentError) {
                if (comparison && documents.includes(doc) && comparison.nodeId === basis.nodeId && comparison.workspaceId === basis.workspaceId) { openedSessions.setComparison(doc, comparison); doc.externalSource = comparison.source; }
                throw new UiError(uiMessage("shell.restoreCommittedCurrentSessionChanged"));
            }
            comparison.recoveredDraftVariants = uniqueRetainedDrafts([...(prior.recoveredDraftVariants ?? []), ...(comparison.recoveredDraftVariants ?? []), ...result.protectedDrafts]);
            // A restore receipt proves X committed. It does not prove a later
            // Y was authored over X, or authorize an automatic reviewed merge.
            if (restoreBufferDisposition(basis, historyContext(doc)) !== "replaceClean") {
                openedSessions.setComparison(doc, comparison); doc.externalSource = comparison.source;
                throw new UiError(uiMessage("shell.restoreCommittedCurrentSessionChanged"));
            }
            const opened = await api<OpenedDocument>("/api/open", { sessionId: prior.sessionId });
            received.add(opened.sessionId);
            await doc.writing.settleForSessionChange();
            if (!documents.includes(doc) || doc.session.opened !== prior || restoreBufferDisposition(basis, historyContext(doc)) !== "replaceClean" || opened.sessionId !== prior.sessionId || opened.nodeId !== basis.nodeId || opened.workspaceId !== basis.workspaceId || opened.source !== result.source || opened.recoveredDraftConflict) {
                if (documents.includes(doc)) { openedSessions.setComparison(doc, comparison); doc.externalSource = comparison.source; }
                throw new UiError(uiMessage("shell.restoreCommittedCurrentSessionChanged"));
            }
            opened.recoveredDraftVariants = comparison.recoveredDraftVariants;
            if (doc.editor.source !== result.source) doc.editor.applyCommitted(result.source);
            doc.session.opened = opened;
            doc.session.acknowledgeSave(result.source, opened.baseId, opened.path);
            doc.lastSave = undefined; doc.session.projection = null; doc.editor.clearTokens(); doc.queries.invalidate();
            await persistDraft(doc); openedSessions.setComparison(doc, undefined); scheduleRender(doc, 0); await refreshInventory(); refreshChrome();
        } finally { openedSessions.retireUnowned(...received); }
    }),
  finishDelivery: async (operationId, basis) => libraryCloseActivity.run(async () => {

        const doc = documents.find(item => item.navigationKey === basis.ownerKey && item.session.opened.nodeId === basis.nodeId && item.session.opened.workspaceId === basis.workspaceId);
        if (!doc) throw new UiError(uiMessage("shell.compareOriginalBuffer"));
        const fact = await api<OriginalFact & { document?: OpenedDocument }>("/api/operations/status", { operationId });
        try {
        if (fact.operationId !== operationId || fact.status !== "committed" || !fact.document || fact.document.nodeId !== basis.nodeId || fact.document.workspaceId !== basis.workspaceId) throw new UiError(uiMessage("shell.originalCurrentObjectUnreadable"));
        openedSessions.setComparison(doc, fact.document); doc.externalSource = fact.document.source;
        const prior = doc.session.opened;
        await showDraftComparison(doc);
        return await (doc.session.opened !== prior && !doc.comparisonTarget);
        } finally { openedSessions.retireUnowned(fact.document?.sessionId); }

    }),
});
const timelineView = new TimelineView({ getDocument: () => historyContext(current), request: api, openHistory: () => historyPanel.open(), notify: toast });
const outlineView = el("section", "workspace-outline-view");
outlineView.append(button(uiMessage("shell.numberingControls"), () => current ? openLocalNumbering(current) : undefined, "text-button"), workspaceTools.views.outline);
dock.register({ id: "files", label: uiMessage("workspaceViews.files"), element: sidebar, group: "navigation" });
dock.register({ id: "nodes", label: uiMessage("workspaceViews.nodes"), element: nodesView, group: "navigation" });
dock.register({ id: "query", label: uiMessage("workspaceViews.search"), element: workspaceTools.views.query, group: "navigation" });
dock.register({ id: "timeline", label: uiMessage("workspaceViews.timeline"), element: timelineView.element, group: "navigation" });
dock.register({ id: "outline", label: uiMessage("workspaceViews.outline"), element: outlineView, group: "structure" });
dock.register({ id: "data", label: uiMessage("dataPanel.title"), element: workspaceTools.views.data, side: "right", hidden: true });
dock.register({ id: "knowledge", label: uiMessage("workspaceTools.linksAnnotations"), element: workspaceTools.views.knowledge, side: "right", hidden: true });
for (const id of ["calendar", "people"] as const) {
    const view = el("section", "workspace-extension-view");
    view.append(el("p", "", uiMessage("workspaceViews.extensionsPending")));
    dock.register({ id, label: uiMessage(`workspaceViews.${id}`), element: view, side: "right", hidden: true });
}
workspaceTools.attachDock({ reveal: kind => dock.reveal(kind, { activate: false }), hide: kind => dock.hide(kind), visible: kind => viewVisible(workspaceTools.views[kind]) });
setUiAttr(headerSidebarToggle, "aria-label", uiMessage("workspaceDock.leftSidebar"));
headerSidebarToggle.setAttribute("aria-controls", dock.left.id = "weftext-navigation-pane");
headerSidebarToggle.onclick = () => dock.toggleSide("left");
const drawerClose = {
    left: button(uiMessage("common.close"), closeDrawer, "text-button sidebar-overlay-close"),
    right: button(uiMessage("common.close"), closeDrawer, "text-button inspector-overlay-close"),
};
dock.left.append(drawerClose.left);
dock.right.append(drawerClose.right);
let drawerReturn: (() => HTMLElement | null) | undefined;
function syncDrawer(side: "left" | "right" | null, trigger: HTMLElement | null): void {
    // The navigation drawer covers the whole shell. The inspector only
    // overlays the document; tabs and ribbon commands remain reachable.
    workspace.inert = side === "left";
    content.inert = side === "right";
    if (!side) {
        drawerReturn = undefined;
        return;
    }
    drawerReturn = () => {
        if (trigger?.dataset.toggleSide) return dock.controls.querySelector<HTMLElement>(`[data-toggle-side="${side}"]`);
        if (trigger?.dataset.showView) return dock.controls.querySelector<HTMLElement>('[popovertarget="workspace-dock-view-list"]');
        return trigger;
    };
    const tab = dock[side].querySelector<HTMLElement>('.workspace-dock-group:not([hidden]) [data-dock-tab][aria-selected="true"]');
    (tab ?? drawerClose[side]).focus();
}
function closeDrawer(): void {
    const restore = drawerReturn;
    if (!restore || !dock.dismissDrawer()) return;
    const target = restore();
    if (target && target !== document.body && target.isConnected && !target.closest("[hidden],[inert],:disabled") && target.getClientRects().length)
        target.focus();
    else headerSidebarToggle.focus();
}
document.addEventListener("keydown", event => {
    if (!drawerReturn || event.key !== "Escape" || event.defaultPrevented || event.isComposing || event.keyCode === 229
        || document.querySelector("dialog[open], :popover-open")) return;
    event.preventDefault();
    closeDrawer();
});
const sidebarVisibility = new MutationObserver(() => headerSidebarToggle.setAttribute("aria-expanded", String(!dock.left.hidden)));
sidebarVisibility.observe(dock.left, { attributes: true, attributeFilter: ["hidden"] });
headerSidebarToggle.setAttribute("aria-expanded", String(!dock.left.hidden));
workActivity.subscribe(event => {
    if (event.kind === "task") workPanel.reportTask(event.task);
    else if (event.kind === "result") workPanel.addResult(event.result);
    else workPanel.removeResult(event.id);
}, { replay: true });
function viewVisible(element: HTMLElement): boolean {
    return element.isConnected && !element.closest("[hidden],[inert]") && element.getClientRects().length > 0;
}
function refreshDockView(id: string): void {
    if (id === "data" || id === "knowledge" || id === "query" || id === "outline")
        void workspaceTools.refreshView(id).catch(showError);
    else if (id === "timeline") void timelineView.documentChanged().catch(showError);
    else if (id === "nodes") renderNodeBrowser();
}
function saveBusy(doc: LiveDocument): boolean { return doc.session.savePending || historyPanel.hasPending(historyContext(doc)); }
function pendingSave(doc: LiveDocument): LiveDocument["lastSave"] { return doc.lastSave?.deliveryEnded ? undefined : doc.lastSave; }
function documentCloseBaseId(doc: LiveDocument): string | undefined {
    const attempt = doc.lastSave;
    if (!attempt) return doc.session.baseId;
    const receipt = attempt.receipt;
    // The validated receipt owns the effective Core Base even when delivery to
    // this editor failed. Never install that Base without qualified delivery.
    if (boundedNativeSave && attempt.path === undefined && attempt.sessionId === doc.session.opened.sessionId
        && receipt?.operationId === attempt.operationId && originalCommitted(receipt)) return receipt.baseId;
}

async function refreshInventory(): Promise<void> {
    const finishNativeActivity = libraryCloseActivity.begin();
    try {
        if (inventory) {
            const next = await api<Inventory>("/api/library/open", { path: inventory.root });
            workspaceTools.assertLibraryChange(next);
            setInventory(next);
        }
        renderSidebar();
    } finally { finishNativeActivity(); }
}
async function acceptCreatedDocument(opened: OpenedDocument, operationId: string | undefined, activate = true): Promise<void> {
    const finishNativeActivity = libraryCloseActivity.begin();
    try {
        if (!operationId) throw new UiError(uiMessage("shell.originalCommittedReceiptRequired"));
        if (!opened.nodeId || !opened.workspaceId || opened.kind !== "managed") throw new UiError(uiMessage("shell.createdNodeIdentityRequired"));
        workspaceTools.assertLibraryChange(inventory);
        workspaceTools.invalidateLibraryEnvironment(opened.root);
        const attempt = activate ? localNavigation.begin() : undefined;
        if (activate) await prepareSwitch(attempt);
        const restored = documents.find(item => item.session.opened.nodeId === opened.nodeId && item.session.opened.workspaceId === opened.workspaceId);
        // A delivered birth is not authority to replace an active writer.
        if (restored) {
            if (restored.adoptedCreationId === operationId) {
                await refreshInventory();
                return;
            }
            openedSessions.setComparison(restored, opened);
            restored.externalSource = opened.source;
            throw new UiError(uiMessage("shell.createdNodeAlreadyOpenPending"));
        }
        if (!inventory || inventory.workspaceId !== opened.workspaceId || normalize(inventory.root) !== normalize(opened.root))
            throw new UiError(uiMessage("shell.creationTargetChanged"));
        const foreground = attempt?.isCurrent() ?? false;
        const adopted = addDocument(opened, foreground);
        adopted.adoptedCreationId = operationId;
        if (foreground) finishDocumentNavigation(adopted);
        await refreshInventory();
    } finally { openedSessions.retireUnowned(opened.sessionId); finishNativeActivity(); }
}
let visualFocusRevision = 0;
for (const event of ["focusin", "beforeinput", "compositionstart"])
    document.addEventListener(event, () => { visualFocusRevision++; }, true);
function filterHasFocus(element: Element): boolean {
    return element instanceof HTMLInputElement && (element.type === "text" || element.type === "search");
}
function captureVisualFocus(): () => boolean {
    const revision = visualFocusRevision, navigation = localNavigation.active;
    const editingFilter = document.activeElement && filterHasFocus(document.activeElement);
    return () => !editingFilter && revision === visualFocusRevision && navigation === localNavigation.active
        && !sidebarComposing && !bodyCloseParticipant.frozen;
}
function restoreVisualCaret(doc: LiveDocument): void {
    // The tab is interactive before its refreshed projection binds a textarea.
    // A later focus or input must win even if the control has since disappeared.
    const canFocus = captureVisualFocus();
    doc.writing.restoreNavigationFocus(focus => requestAnimationFrame(() => {
        if (current === doc && doc.mode === "write" && canFocus() && !doc.writing.state.composing)
            focus();
    }));
}
function finishDocumentNavigation(doc: LiveDocument): void {
    if (sidebarComposing || (document.activeElement && filterHasFocus(document.activeElement)))
        return;
    // A composing drawer can still refuse dismissal. Keep its focus in that case.
    if (dock.dismissDrawer() && (doc.mode === "source" || doc.mode === "styled"))
        doc.editor.view.focus();
}
function switchInputGuard(owner: LiveDocument) {
    const { sessionId } = owner.session.opened;
    const { inputRevision } = owner.writing;
    let { inputId } = owner.session;
    return {
        unchanged: () => {
            const { composing, pending, busy } = owner.writing.state;
            return current === owner && owner.session.opened.sessionId === sessionId
                && owner.writing.inputRevision === inputRevision && owner.session.inputId === inputId
                && !composing && !pending && !busy;
        },
        settle: async () => {
            // Accept the initiating edit's own CodeMirror writeback. A new
            // user edit still changes inputRevision, even if later undone.
            await owner.writing.settleForCommand();
            inputId = owner.session.inputId;
        },
    };
}
function runLocalNavigation(
    navigate: (attempt: NavigationAttempt) => Promise<LiveDocument | undefined>,
    onAdopted?: (doc: LiveDocument) => void,
    received?: OpenedDocument,
): Promise<NavigationOutcome<LiveDocument>> {
    return libraryCloseActivity.run(() => localNavigation.run(async attempt => {
        // Even link resolution must wait for the initiating writer.
        if (current) {
            const guard = switchInputGuard(current);
            if (!guard.unchanged()) await guard.settle();
            attempt.guardInput(guard.unchanged);
            if (!attempt.isCurrent()) return;
        }
        return navigate(attempt);
    }, onAdopted, received));
}
function acceptResolvedDocument(opened: OpenedDocument): Promise<NavigationOutcome<LiveDocument>> {
    return runLocalNavigation(attempt => resolveNavigation(attempt, opened), undefined, opened);
}
function openResolvedDocument(load: () => Promise<OpenedDocument>): Promise<NavigationOutcome<LiveDocument>> {
    return runLocalNavigation(async attempt => resolveNavigation(attempt, await load()));
}
function resolveNavigation(attempt: NavigationAttempt, opened: OpenedDocument, contextCurrent?: () => boolean): Promise<LiveDocument | undefined> {
    return adoptResolvedDocument(attempt, opened, {
        assertAvailable: () => workspaceTools.assertLibraryChange(inventory),
        current: contextCurrent,
        prepare: () => prepareSwitch(attempt),
        documents: () => documents,
        readOnly: readOnlySource,
        pendingSave: doc => !!pendingSave(doc),
        add: addDocument,
        refresh: sessionId => api<OpenedDocument>("/api/open", { sessionId }),
        refreshFailed: (doc, error) => {
            doc.session.error = joinUiText([uiMessage("shell.originalFileSessionUnavailable"), error instanceof Error ? errorUiText(error) : String(error)]);
        },
        refreshWriter: async (doc, candidate) => {
            doc.session.opened = candidate;
            doc.editor.clearTokens();
            doc.sourceTrashed = false;
            doc.session.acknowledgeSave(candidate.source, candidate.baseId, candidate.path);
            doc.session.projection = null;
            await persistDraft(doc);
            if (attempt.isCurrent() && documents.includes(doc)) scheduleRender(doc, 0);
        },
        compare: (doc, candidate) => {
            doc.externalSource = candidate.source;
            openedSessions.setComparison(doc, candidate);
            doc.session.error = uiMessage("shell.openedTargetDiskChanged");
        },
        select: existing => {
            current = existing;
            if (existing.mode === "write")
                restoreVisualCaret(existing);
            activeSourceOrigin = null;
            renderContent();
            renderSidebar();
            void workspaceTools.selectedDocumentChanged().catch(showError);
        },
    });
}
function toast(message: UiText, error = false): void {
    const item = el("div", `toast ${error ? "error" : ""}`, message);
    toastHost.append(item);
    setTimeout(() => item.remove(), error ? 7000 : 3500);
}
function dismissToast(item: HTMLElement): void {
    disposeUiTree(item);
    item.remove();
}
function showError(error: unknown, fallback?: UiText): void {
    const { summary, details } = userErrorPresentation(error, fallback);
    if (!details) { toast(summary, true); return; }
    const modal = Array.from(document.querySelectorAll<HTMLDialogElement>("dialog:modal")).at(-1);
    let host = modal?.querySelector<HTMLElement>(":scope > .toast-host");
    if (modal && !host) {
        host = el("div", "toast-host");
        host.setAttribute("aria-live", "polite");
        modal.append(host);
    }
    const item = el("div", "toast error toast-with-details");
    const disclosure = el("details", "toast-error-details");
    const diagnostic = el("pre", "", details);
    diagnostic.tabIndex = 0;
    diagnostic.setAttribute("role", "region");
    setUiAttr(diagnostic, "aria-label", uiMessage("shell.viewErrorDetails"));
    disclosure.append(el("summary", "", uiMessage("shell.viewErrorDetails")), diagnostic);
    const dismiss = el("button", "icon-button");
    dismiss.type = "button";
    dismiss.append(icon("close"));
    setUiAttr(dismiss, "aria-label", uiMessage("common.close"));
    dismiss.onclick = () => dismissToast(item);
    item.append(el("span", "", summary), dismiss, disclosure);
    const container = host ?? toastHost;
    const previous = container.querySelector<HTMLElement>(":scope > .toast-with-details");
    const hadFocus = previous?.contains(document.activeElement);
    if (previous) dismissToast(previous);
    container.append(item);
    if (hadFocus) dismiss.focus({ preventScroll: true });
}
function setBusy(target: HTMLButtonElement, busy: boolean): void { target.disabled = busy; target.classList.toggle("busy", busy); }
async function pathDialog(kind: "openLibrary" | "createLibrary" | "file" | "saveAs"): Promise<string | null> {
    const finishNativeActivity = libraryCloseActivity.begin();
    try {
        const config = {
            openLibrary: [uiMessage("shell.openLibrary"), uiMessage("shell.openLibraryDescription"), uiMessage("shell.folderPath"), uiMessage("common.open")],
            createLibrary: [uiMessage("shell.createLibrary"), uiMessage("shell.createLibraryDescription"), uiMessage("shell.newFolderPath"), uiMessage("shell.createLibrary")],
            file: [uiMessage("shell.openTypstFile"), uiMessage("shell.openTypstFileDescription"), uiMessage("shell.filePath"), uiMessage("shell.openFile")],
            saveAs: [uiMessage("shell.saveAs"), uiMessage("shell.saveAsDescription"), uiMessage("shell.filePath"), uiMessage("shell.saveAs")],
        }[kind];
        return await (modal<string>(config[0], config[1], (form, close) => {
            const label = el("label", "field-label", config[2]);
            const input = el("input", "text-input");
            input.required = true;
            setUiAttr(input, "placeholder", kind.includes("Library") ? uiMessage("shell.libraryPathPlaceholder") : uiMessage("shell.filePathPlaceholder"));
            if (kind === "saveAs" && current)
                input.value = current.session.path;
            label.append(input);
            form.append(label);
            if (kind === "openLibrary" && inventory) {
                const recent = button(displayMessage("shell.currentPath", { p0: uiDisplayParameter(inventory.root) }), () => { input.value = inventory!.root; input.focus(); }, "recent-path");
                form.append(recent);
            }
            const actions = el("div", "modal-actions");
            actions.append(button(uiMessage("common.cancel"), () => close(null), "button-secondary"));
            const submit = el("button", "button-primary", config[3]);
            submit.type = "submit";
            actions.append(submit);
            form.append(actions);
            form.onsubmit = event => {
                event.preventDefault();
                if (input.value.trim())
                    close(input.value.trim());
            };
        }));
    } finally { finishNativeActivity(); }
}
function createLibrarySearch(list: HTMLElement): HTMLLabelElement {
    const search = el("label", "search-box");
    search.append(icon("search"));
    const input = el("input");
    input.id = "library-search";
    setUiAttr(input, "placeholder", uiMessage("shell.searchFilesPlaceholder"));
    setUiAttr(input, "aria-label", uiMessage("shell.searchFiles"));
    input.oninput = event => {
        query = input.value;
        // Filter only the list. Replacing the live search input loses native Undo.
        if (!(event as InputEvent).isComposing && !sidebarComposing)
            renderFileTree(list);
    };
    input.addEventListener("compositionstart", () => { sidebarComposing = true; });
    input.addEventListener("compositionend", () => {
        sidebarComposing = false;
        query = input.value;
        if (sidebarRefreshPending) renderSidebar();
        else renderFileTree(list);
    });
    input.onkeydown = event => {
        if (event.key === "Enter" && !event.isComposing && !sidebarComposing && inventory?.workspaceId) {
            event.preventDefault(); workspaceTools.findInLibrary(input.value);
        }
    };
    search.append(input);
    return search;
}
function renderSidebar(): void {
    if (boundedNativeAuthor) return;
    sidebarRefreshPending = sidebarComposing;
    if (sidebarRefreshPending) return;
    workspaceTools.assertLibraryChange(inventory);
    navigationLayout.captureSidebarState();
    navigationLayout.setContext(inventory ? { root: inventory.root, workspaceId: inventory.workspaceId } : null);
    const context = inventory ? JSON.stringify([inventory.workspaceId ?? "ordinary", normalize(inventory.root)]) : null;
    dock.setContext(context);
    workPanel.setContext(context);
    workspaceTools.setLibrary(inventory);
    // Keep the live filter mounted across a tab's inventory refresh so the
    // browser retains its selection, composing text and native Undo history.
    const liveSearch = sidebar.querySelector<HTMLLabelElement>(".search-box:focus-within");
    const list = liveSearch ? sidebar.querySelector<HTMLElement>(".file-tree")! : el("div", "file-tree");
    const search = liveSearch ?? createLibrarySearch(list);
    for (const child of [...sidebar.children])
        if (child !== search) child.remove();
    const header = document.createDocumentFragment();
    const brand = el("div", "brand");
    const mark = el("div", "brand-mark", "w");
    brand.append(mark, el("span", "brand-name", "Weftext"), el("span", "local-badge", uiMessage("shell.localDevice")));
    header.append(brand);
    const libraryButton = button(inventory ? basename(inventory.root) : uiMessage("shell.openLibrary"), chooseLibrary, "library-button", "book");
    libraryButton.append(icon("down"));
    if (inventory)
        setUiAttr(libraryButton, "title", inventory.root);
    header.append(libraryButton);
    if (inventory && !inventory.workspaceId)
        header.append(el("span", "library-kind", uiMessage("shell.ordinaryFolderEditable")));
    const quick = el("div", "sidebar-quick");
    quick.append(button(uiMessage("shell.newNote"), createNote, "new-note", "plus"), button("", openOutsideFile, "icon-button", "file"));
    setUiAttr(quick.lastElementChild!, "aria-label", uiMessage("shell.openOutsideTypst"));
    (quick.firstChild as HTMLButtonElement).disabled = !inventory?.workspaceId;
    if (inventory && !inventory.workspaceId)
        setUiAttr((quick.firstChild as HTMLButtonElement), "title", uiMessage("shell.ordinaryFolderCreateLibraryHint"));
    header.append(quick);
    sidebar.prepend(header);
    const input = search.querySelector("input")!;
    if (input.value !== query) input.value = query;
    input.disabled = !inventory;
    if (!liveSearch) sidebar.append(search);
    if (inventory) {
        const scope = el("div", "search-scope");
        if (inventory.workspaceId) scope.append(button(uiMessage("librarySearch.title"), () => workspaceTools.findInLibrary(query), "text-button"));
        scope.append(button(uiMessage("shell.bodyPropertyQuery"), () => workspaceTools.search(query, true), "text-button"), el("span", "", uiMessage("queryPanel.entireLibrary")));
        sidebar.append(scope);
    }
    renderFileTree(list);
    sidebar.append(list);
    if (inventory?.warnings.length) {
        const warnings = el("details", "library-warnings");
        warnings.append(el("summary", "", displayMessage("shell.libraryNoticeCount", { p0: inventory.warnings.length })));
        for (const message of inventory.warnings)
            warnings.append(el("p", "", coreDescriptionUiText(message)));
        sidebar.append(warnings);
    }
    const bottom = el("div", "sidebar-bottom");
    bottom.append(button(uiMessage("shell.createLibrary"), createLibrary, "text-button", "plus"), button(uiMessage("shell.recoveryRecords"), showRecovery, "text-button", "undo"));
    sidebar.append(bottom);
    navigationLayout.restoreSidebarState();
    renderNodeBrowser();
}
function renderFileTree(list: HTMLElement): void {
    const scroll = list.scrollTop;
    for (const child of list.children) disposeUiTree(child);
    list.replaceChildren();
    if (!inventory) {
        const empty = el("div", "sidebar-empty");
        empty.append(icon("folder"), el("p", "", uiMessage("shell.emptyLibraryTitle")), el("span", "", uiMessage("shell.emptyLibraryDescription")));
        list.append(empty);
    }
    else {
        const listedInventory = inventory;
        const heading = el("div", "section-label", query ? uiMessage("shell.searchResults") : uiMessage("shell.filesAndNotes"));
        if (!inventory.complete)
            heading.append(el("span", "partial-label", uiMessage("shell.scanIncomplete")));
        list.append(heading);
        const visible = fileTreeEntries(inventory.entries, null, query, collapsed);
        for (const entry of visible) {
            const directory = entry.kind === "directory";
            const row = button("", async () => {
                if (directory) browseFolder(entry.folderPath!);
                else if (entry.kind === "file" && !entry.path.toLowerCase().endsWith(".typ"))
                    await (await openInventoryResource(listedInventory.root, entry.parentPath, entry.path)).open();
                else await openInventoryEntry(entry, listedInventory.root, listedInventory.workspaceId);
            }, `tree-row ${current && normalize(current.session.path) === normalize(entry.path) ? "active" : ""}`, entry.folderPath ? "folder" : "file");
            const depth = Math.max(0, entry.relativePath.replaceAll("\\", "/").split("/").length - 1);
            row.style.paddingLeft = "0";
            const names = el("span", "tree-names");
            names.append(el("span", "tree-name", entry.title || entry.name));
            if (query)
                names.append(el("span", "tree-path", entry.relativePath));
            row.append(names);
            if (!["ordinary", "admitted"].includes(entry.identityStatus))
                row.append(el("span", "identity-badge", labelStatus[entry.identityStatus] ?? entry.identityStatus));
            setUiAttr(row, "title", () => `${uiTextValue(entry.path)}\n${uiTextValue(labelStatus[entry.identityStatus] ?? entry.identityStatus)}`);
            if (entry.kind === "blocked")
                row.disabled = true;
            const menu = () => nodeMenu([entry], entry.folderPath ?? undefined);
            row.oncontextmenu = event => { event.preventDefault(); row.focus(); menu(); };
            row.onkeydown = event => {
                if (!event.isComposing && (event.key === "ContextMenu" || event.shiftKey && event.key === "F10")) {
                    event.preventDefault();
                    menu();
                }
            };
            const wrapper = el("div", "tree-row-with-scope");
            wrapper.style.paddingInlineStart = `${12 + (query ? 0 : Math.min(depth, 5) * 14)}px`;
            if (entry.folderPath && entry.hasChildren) {
                const expand = button(entry.collapsed ? "›" : "⌄", () => toggleFolder(entry.folderPath!), "tree-scope-button tree-expand-button");
                expand.id = `tree-expand-${encodeURIComponent(normalize(entry.folderPath))}`;
                setUiAttr(expand, "aria-label", displayMessage("shell.toggleFolder", { p0: uiDisplayParameter(entry.name) }));
                expand.setAttribute("aria-expanded", String(!entry.collapsed));
                wrapper.append(expand);
            }
            else {
                const spacer = el("span", "tree-expand-placeholder");
                spacer.setAttribute("aria-hidden", "true");
                wrapper.append(spacer);
            }
            wrapper.append(row);
            if (entry.folderPath) {
                const scopeButton = button("", () => browseFolder(entry.folderPath), "tree-scope-button", "search");
                setUiAttr(scopeButton, "aria-label", displayMessage("shell.browseFolderOnly", { p0: uiDisplayParameter(entry.name) }));
                setUiAttr(scopeButton, "title", displayMessage("shell.setFolderBrowseScope", { p0: uiDisplayParameter(entry.name) }));
                wrapper.append(scopeButton);
            }
            const more = button("⋯", menu, "tree-scope-button");
            more.onkeydown = row.onkeydown;
            more.oncontextmenu = row.oncontextmenu;
            setUiAttr(more, "aria-label", displayMessage("shell.moreActionsForEntry", { p0: uiDisplayParameter(entry.name) }));
            wrapper.append(more);
            list.append(wrapper);
        }
        if (!visible.length)
            list.append(el("div", "search-empty", query ? displayMessage("shell.searchNoMatch", { p0: uiDisplayParameter(query) }) : uiMessage("shell.folderHasNoNotes")));
    }
    list.scrollTop = scroll;
}
function toggleFolder(path: string): void { const key = normalize(path); collapsed.has(key) ? collapsed.delete(key) : collapsed.add(key); renderSidebar(); }
function browseFolder(path: string | null): void {
    workspaceTools.assertLibraryChange(inventory);
    rememberNodeFolder();
    followDocument = false;
    selectedFolder = path;
    contentSelections.clear();
    const saved = folderViews.get(folderViewKey(path ?? inventory?.root ?? ""));
    nodeQuery = saved?.query ?? "";
    saved?.selection.forEach(value => contentSelections.add(value));
    persistNodeBrowse();
    renderNodeBrowser();
    dock.reveal("nodes");
}
let nodeReferenceCopy = 0;
function nodeMenu(entries: InventoryEntry[], folder?: string, contents?: { inventory: Inventory; selectionCurrent: () => boolean }): void {
    const selected = entries.filter(entry => entry.path.toLowerCase().endsWith(".typ")), root = inventory?.root, workspaceId = inventory?.workspaceId;
    const commands: EverydayCommand[] = [
        { id: "node-open", label: uiMessage("shell.openSelectedNote"), unavailable: !selected.length || !root ? uiMessage("shell.selectedItemMainFileUnavailable") : undefined, run: async () => libraryCloseActivity.run(async () => {

                for (const entry of selected)
                    if (!await openInventoryEntry(entry, root!, workspaceId)) break;

            }) },
        { id: "node-preview", label: uiMessage("shell.previewSelectedItem"), run: () => previewNodes(entries) },
        { id: "node-copy-path", label: uiMessage("shell.copySelectedFullPath"), run: () => navigator.clipboard.writeText(entries.map(entry => entry.path).join("\n")) },
        { id: "node-operations", label: uiMessage("shell.wholeNodeFileActions"), detail: uiMessage("shell.openExactNoteBeforeFileImpact"), unavailable: selected.length !== 1 || !root ? uiMessage("shell.oneExactNodePerOperation") : undefined, run: async () => libraryCloseActivity.run(async () => {
                if (!await openInventoryEntry(selected[0], root!, workspaceId)) return;
                await workspaceTools.show("knowledge");
                workspaceTools.selectKnowledgeTab("files");
            }) },
    ];
    if (contents) {
        const { inventory: originalInventory, selectionCurrent } = contents;
        const noteIds = selectedContentsNoteIds(originalInventory, entries, contentSelections);
        const owner = nodesView.ownerDocument.defaultView;
        commands.splice(2, 0, {
            id: "node-copy-reference", label: uiMessage("shell.copySelectedTypstReferences"),
            unavailable: noteIds.length ? undefined : uiMessage("shell.selectedTypstReferencesUnavailable"),
            run: () => libraryCloseActivity.run(async () => {
                if (!selectionCurrent())
                    return;
                const copy = ++nodeReferenceCopy;
                if (inventory !== originalInventory || !owner || owner.closed)
                    throw new UiError(uiMessage("knowledge.readBasisChanged"));
                const fresh = await api<Inventory>("/api/library/open", { path: originalInventory.root });
                if (copy !== nodeReferenceCopy || !selectionCurrent())
                    return;
                const references = contentsTypstReferences(originalInventory, fresh, noteIds);
                if (!references || inventory !== originalInventory || owner.closed)
                    throw new UiError(uiMessage("knowledge.readBasisChanged"));
                await owner.navigator.clipboard.writeText(references.join("\n"));
                if (copy === nodeReferenceCopy && inventory === originalInventory && selectionCurrent())
                    toast(displayMessage("shell.selectedTypstReferencesCopied", { p0: references.length }));
            }),
        });
    }
    if (folder)
        commands.unshift({ id: "node-browse", label: uiMessage("shell.browseNodeContents"), run: () => browseFolder(folder) });
    openEverydayMenu(entries.length === 1 ? displayMessage("shell.entryActions", { p0: uiDisplayParameter(entries[0].title || entries[0].name) }) : displayMessage("shell.selectedItemActions", { p0: entries.length }), commands, toast, false);
}
async function previewNodes(entries: InventoryEntry[]): Promise<void> {
    const finishNativeActivity = libraryCloseActivity.begin();
    try {
        const resource = entries.length === 1 ? entries[0] : null;
        if (inventory && resource?.kind === "file" && !resource.path.toLowerCase().endsWith(".typ")) {
            await (await openInventoryResource(inventory.root, resource.parentPath, resource.path)).open();
            return;
        }
        await modal(uiMessage("shell.itemPreview"), uiMessage("shell.itemPreviewDescription"), (form, close) => {
            for (const entry of entries)
                form.append(el("strong", "", entry.title || entry.name), el("pre", "", () => `${uiTextValue(entry.relativePath)}\n${uiTextValue(labelStatus[entry.identityStatus] ?? entry.identityStatus)}\n${uiTextValue(entry.excerpt ?? uiMessage("shell.itemSummaryUnavailable"))}`));
            form.append(button(uiMessage("common.close"), () => close(null)));
        });
    } finally { finishNativeActivity(); }
}
function folderViewKey(folder: string): string {
    return JSON.stringify([nodeContext, normalize(folder)]);
}
function rememberNodeFolder(): void {
    if (renderedNodeFolder)
        folderViews.set(folderViewKey(renderedNodeFolder), { query: nodeQuery, scroll: nodesView.querySelector(".node-contents")?.scrollTop ?? 0, selection: [...contentSelections] });
}
function persistNodeBrowse(): void {
    if (!nodeContext) return;
    try { localStorage.setItem(`weftext-node-browser:v1:${nodeContext}`, JSON.stringify({ follow: followDocument, folder: selectedFolder })); }
    catch { /* Browsing still works when presentation preferences cannot persist. */ }
}
function nodeFolderAvailable(path: unknown): path is string {
    return typeof path === "string" && !!inventory && (normalize(path) === normalize(inventory.root)
        || inventory.entries.some(entry => entry.kind === "directory" && normalize(entry.path) === normalize(path)));
}
function renderNodeBrowser(): void {
    // Keep both the visible rows and their folder owner until the IME commits.
    const existingFilter = nodesView.querySelector<HTMLInputElement>(".node-browser-filter:focus");
    if (existingFilter && sidebarComposing) return;
    const context = inventory ? JSON.stringify([inventory.workspaceId ?? "ordinary", normalize(inventory.root)]) : "";
    const keptFilter = context === nodeContext && inventory && existingFilter?.value === nodeQuery ? existingFilter : null;
    if (context !== nodeContext) {
        rememberNodeFolder();
        renderedNodeFolder = "";
        nodeContext = context;
        followDocument = true; selectedFolder = null; nodeQuery = ""; contentSelections.clear();
        if (context) try {
            const raw = localStorage.getItem(`weftext-node-browser:v1:${context}`);
            if (raw && raw.length < 8192) {
                const value = JSON.parse(raw);
                if (value && typeof value.follow === "boolean" && nodeFolderAvailable(value.folder)) {
                    followDocument = value.follow; selectedFolder = value.folder;
                }
            }
        } catch { /* Invalid display preferences never change authored content. */ }
    }
    if (followDocument && inventory) {
        const folder = current && normalize(current.session.opened.root) === normalize(inventory.root)
            ? current.session.path.replaceAll("\\", "/").split("/").slice(0, -1).join("/") : inventory.root;
        if (normalize(folder) !== normalize(selectedFolder ?? "")) {
            rememberNodeFolder();
            selectedFolder = nodeFolderAvailable(folder) ? folder : inventory.root;
            const saved = folderViews.get(folderViewKey(selectedFolder));
            nodeQuery = keptFilter?.value ?? saved?.query ?? "";
            contentSelections.clear(); saved?.selection.forEach(path => contentSelections.add(path));
        }
    }
    if (inventory && selectedFolder && !nodeFolderAvailable(selectedFolder)) {
        rememberNodeFolder();
        selectedFolder = inventory.root;
        const saved = folderViews.get(folderViewKey(selectedFolder));
        nodeQuery = keptFilter?.value ?? saved?.query ?? "";
        contentSelections.clear(); saved?.selection.forEach(path => contentSelections.add(path));
        persistNodeBrowse();
        toast(uiMessage("shell.oldDirectoryScopeUnavailable"));
    }
    const folder = selectedFolder ?? inventory?.root ?? "";
    if (renderedNodeInventory === inventory && renderedNodeFolder === folder && nodesView.dataset.follow === String(followDocument)) {
        if (renderedNodeQuery === nodeQuery) return;
        // A filter edit changes only the results. Detaching the input here
        // discards the browser's own composition and Undo history.
        const panel = nodesView.querySelector(".node-contents");
        if (panel && existingFilter?.value === nodeQuery) {
            const scroll = panel.scrollTop;
            nodeContents?.dispose();
            disposeUiTree(panel);
            panel.remove();
            renderedNodeQuery = nodeQuery;
            renderNodeContents(nodesView, folder, scroll);
            return;
        }
    }
    nodeContents?.dispose(); nodeContents = undefined;
    renderedNodeInventory = inventory; renderedNodeFolder = folder; renderedNodeQuery = nodeQuery;
    nodesView.dataset.follow = String(followDocument);
    for (const child of [...nodesView.children]) {
        if (child === keptFilter) continue;
        disposeUiTree(child);
        child.remove();
    }
    const toolbar = el("div", "node-browser-toolbar");
    const follow = button(followDocument ? uiMessage("workspaceViews.followDocument") : uiMessage("workspaceViews.pinnedFolder"), () => {
        rememberNodeFolder(); followDocument = !followDocument; persistNodeBrowse(); renderNodeBrowser();
    }, "text-button");
    follow.setAttribute("aria-pressed", String(followDocument));
    const graph = button(uiMessage("workspaceViews.currentDocumentGraph"), async () => { await workspaceTools.show("knowledge"); workspaceTools.selectKnowledgeTab("graph"); }, "text-button");
    graph.disabled = !current || !inventory || normalize(current.session.opened.root) !== normalize(inventory.root);
    if (current) setUiAttr(graph, "title", current.session.path);
    toolbar.append(follow, graph);
    nodesView.insertBefore(toolbar, keptFilter);
    if (!inventory) { nodesView.append(el("p", "sidebar-empty", uiMessage("workspaceViews.chooseNode"))); return; }
    const path = el("div", "node-browser-path");
    path.append(button(basename(inventory.root), () => browseFolder(inventory!.root), "text-button"));
    if (normalize(folder) !== normalize(inventory.root)) {
        const parent = folder.replaceAll("\\", "/").split("/").slice(0, -1).join("/");
        path.append(button("↑", () => browseFolder(parent), "text-button"), el("span", "", basename(folder)));
        setUiAttr(path.querySelectorAll("button")[1], "aria-label", uiMessage("workspaceViews.parentFolder"));
    }
    setUiAttr(path, "title", folder);
    if (keptFilter) {
        nodesView.insertBefore(path, keptFilter);
        renderNodeContents(nodesView, folder, folderViews.get(folderViewKey(folder))?.scroll ?? 0);
        return;
    }
    const filter = el("input", "node-browser-filter");
    setUiAttr(filter, "aria-label", uiMessage("workspaceViews.nodeSearch"));
    setUiAttr(filter, "placeholder", uiMessage("workspaceViews.nodeSearch"));
    filter.value = nodeQuery;
    filter.oninput = event => { nodeQuery = filter.value; if (!(event as InputEvent).isComposing && !sidebarComposing) renderNodeBrowser(); };
    filter.addEventListener("compositionstart", () => { sidebarComposing = true; });
    filter.addEventListener("compositionend", () => {
        sidebarComposing = false;
        nodeQuery = filter.value;
        if (sidebarRefreshPending) renderSidebar();
        else renderNodeBrowser();
    });
    nodesView.append(path, filter);
    renderNodeContents(nodesView, folder, folderViews.get(folderViewKey(folder))?.scroll ?? 0);
}
async function openInventoryResource(root: string, folder: string, path: string): Promise<{ descriptor: import("./media-viewer").MediaResource; read(): Promise<Blob>; open(): Promise<void> }> {
    const resource = await inventoryResource(root, folder, path);
    return { ...resource, open: async () => {
        libraryCloseActivity.assertAvailable();
        const end = libraryCloseActivity.begin();
        const dialog = el("dialog", "modal inventory-resource-dialog"), container = el("div");
        const descriptor = resource.descriptor;
        const controller = mountResourceViewer(container, {
            context: () => ({ viewerId: descriptor.resource }), list: async () => ({ resources: [descriptor], warnings: [] }),
            read: async (_session, reference, revision) => {
                if (reference !== descriptor.resource || revision !== descriptor.revision) throw new UiError(uiMessage("error.invalidResponse"));
                return resource.read();
            }, notify: toast,
        }, { resource: descriptor.resource, revision: descriptor.revision! }, { allowSaveCopy: true });
        const close = (): void => { controller.dispose(); disposeUiTree(dialog); dialog.close(); dialog.remove(); end(); };
        dialog.append(el("h2", "", descriptor.name), el("p", "", uiMessage("workspaceViews.resourceScope")), container, button(uiMessage("common.close"), close, "text-button"));
        dialog.oncancel = event => { event.preventDefault(); close(); };
        document.body.append(dialog); dialog.showModal();
    } };
}
function renderNodeContents(host: HTMLElement, folder: string, scroll: number): void {
    if (!inventory)
        return;
    const selected = inventory, panel = el("section", "node-contents");
    setUiAttr(panel, "aria-label", uiMessage("shell.nodeContents"));
    host.append(panel);
    nodeContents = mountNodeContents(panel, selected, folder, nodeQuery, contentSelections, {
        request: api, readBlob: apiBlob, browse: browseFolder, menu: (entries, path, selectionCurrent) => nodeMenu(entries, path, { inventory: selected, selectionCurrent }), preview: previewNodes, notify: toast,
        resource: entry => openInventoryResource(selected.root, folder, entry.path),
        open: async entry => {
            if (entry.kind === "directory") browseFolder(entry.path);
            else await openInventoryEntry(entry, selected.root, selected.workspaceId);
        },
        changed: async () => libraryCloseActivity.run(async () => {

            workspaceTools.invalidateLibraryEnvironment(selected.root);
            if (inventory === selected) {
                const next = await api<Inventory>("/api/library/open", { path: selected.root });
                workspaceTools.assertLibraryChange(next);
                setInventory(next);
                renderSidebar();
            }

        }),
    });
    panel.scrollTop = scroll;
}
function renderTopbar(): void {
    // These action nodes survive author blur/state acknowledgements. File paths
    // are tab tooltips, rather than a second permanent document identity row.
    headerHome.setAttribute("aria-current", current ? "false" : "page");
    headerSaveState.hidden = !current;
    headerSave.disabled = !current || saveBusy(current);
    if (current) {
        headerSaveState.className = `save-state ${current.session.dirty ? "dirty" : ""}`;
        const state = saveState(current);
        if (!boundedNativeAuthor || headerSaveState.textContent !== uiTextValue(state)) {
            setUiText(headerSaveState, state);
            setUiAttr(headerSaveState, "title", state);
        }
        setUiText(headerSave.lastChild!, saveBusy(current) ? uiMessage("shell.saveAwaitingConfirmationEllipsis")
            : boundedNativeSave && pendingSave(current) ? uiMessage("knowledge.checkOriginalOperation") : uiMessage("common.save"));
    }
    if (documentFileControls) {
        documentFileControls.recognition.disabled = !current;
        documentFileControls.saveAs.disabled = !current;
        documentFileControls.timeline.disabled = !current?.session.opened.nodeId || !current?.session.opened.workspaceId;
    }
}
function saveState(doc: LiveDocument): UiText {
    if (boundedNativeAuthor) {
        const write = doc.controlledDraftWrite;
        if (doc.writing.state.composing) return uiMessage("shell.textAwaitingConfirmation");
        if (boundedNativeSave) {
            if (doc.session.savePending) return uiMessage("shell.saving");
            if (pendingSave(doc)) return uiMessage(documentCloseBaseId(doc) === undefined ? "shell.saveResultAwaitingConfirmation" : "shell.committedDeliveryIncomplete");
            if (doc.session.opened.recoveredDraftConflict) return uiMessage("shell.recoveredDraftDiskConflict");
        }
        if (doc.draftTimer !== undefined || write?.state === "pending") return uiMessage("shell.controlledDraftSaving");
        if (doc.draftFailure) return uiMessage("shell.draftRecoveryWriteFailed");
        if (boundedNativeSave && !doc.session.dirty) return uiMessage("shell.saved");
        if (write?.state === "authorDraft" && doc.session.acknowledgedInputRevision === write.revision)
            return uiMessage("shell.controlledDraftSaved");
        return uiMessage(doc.session.recovered ? "shell.draftRecovered" : "shell.controlledDraftMode");
    }
    return doc.writing.state.pending ? uiMessage("shell.textAwaitingConfirmation") : doc.session.opened.recoveredDraftConflict ? uiMessage("shell.recoveredDraftDiskConflict") : historyPanel.hasPending(historyContext(doc)) ? uiMessage("shell.originalHistoryRestorePending") : doc.session.savePending ? uiMessage("shell.saving") : pendingSave(doc) ? uiMessage("shell.saveResultAwaitingConfirmation") : doc.draftFailure ? uiMessage("shell.draftRecoveryWriteFailed") : doc.session.recovered ? uiMessage("shell.draftRecovered") : doc.session.dirty ? uiMessage("shell.unsaved") : uiMessage("shell.saved");
}
function renderTabs(): void {
    const ids = JSON.stringify(documents.map(doc => doc.session.opened.sessionId));
    if (tabs.dataset.ids === ids) {
        tabs.querySelectorAll<HTMLElement>(".document-tab").forEach((tab, i) => {
            const doc = documents[i];
            tab.className = `document-tab ${doc === current ? "selected" : ""}`;
            tab.setAttribute("aria-current", doc === current ? "page" : "false");
            setUiText(tab.querySelector<HTMLElement>(".tab-name")!, basename(doc.session.path));
            setUiAttr(tab, "title", doc.session.path);
            const dirty = tab.querySelector(".tab-dirty");
            if (doc.session.dirty && !dirty)
                tab.append(el("span", "tab-dirty", "•"));
            else if (!doc.session.dirty)
                dirty?.remove();
        });
        return;
    }
    tabs.dataset.ids = ids;
    tabs.replaceChildren();
    tabs.hidden = !documents.length;
    for (const doc of documents) {
        const tabClass = `document-tab ${doc === current ? "selected" : ""}`;
        const tab = boundedNativeAuthor ? el("span", tabClass) : button("", () => activateDocument(doc), tabClass, "file");
        tab.setAttribute("aria-current", doc === current ? "page" : "false");
        setUiAttr(tab, "title", doc.session.path);
        tab.append(el("span", "tab-name", basename(doc.session.path)));
        if (doc.session.dirty)
            tab.append(el("span", "tab-dirty", "•"));
        tabs.append(tab);
    }
    if (documents.length && !boundedNativeAuthor) {
        const add = button("", openOutsideFile, "icon-button tab-add", "plus");
        setUiAttr(add, "aria-label", uiMessage("shell.openAnotherFile"));
        tabs.append(add);
    }
}
const statusLeft = el("div", "status-left");
const statusRight = el("div", "status-right");
const statusMode = button("", () => { ribbon.select("view", true); ribbon.setCollapsed(false); }, "status-mode");
setUiAttr(statusMode, "aria-label", uiMessage("shell.documentView"));
statusbar.append(statusLeft, statusMode, statusRight, workPanel.statusButton);
function previewStatus(text: UiText, className = ""): HTMLSpanElement {
    const label = el("span", className, text);
    if (linuxControlledAuthor) {
        // WebKit otherwise flattens the preview into the footer's character count and note type.
        label.setAttribute("role", "status");
        setUiAttr(label, "aria-label", text);
    }
    return label;
}
function renderStatus(): void {
    statusLeft.replaceChildren();
    statusRight.replaceChildren();
    statusMode.hidden = !current || boundedNativeAuthor;
    if (!current) {
        statusLeft.append(el("span", "", uiMessage("shell.filesOnYourDevice")));
        statusRight.append(el("span", "", uiMessage("shell.localPreviewEdition")));
        return;
    }
    const doc = current;
    const session = doc.session;
    const left = statusLeft;
    const activeMode = modes.find(mode => mode.id === doc.mode)!;
    setUiText(statusMode, activeMode.title);
    setUiAttr(statusMode, "title", activeMode.hint);
    const chars = doc.editor.source === session.source ? doc.editor.characterCount : countSourceCodePoints(session.source);
    left.append(el("span", "", displayMessage("shell.characterCount", { p0: uiDisplayParameter(chars.toLocaleString()) })), el("span", "status-kind", session.opened.nodeId ? uiMessage("shell.libraryNote") : uiMessage("shell.ordinaryTypstFile")));
    const right = statusRight;
    if (doc.writing.state.pending || doc.writing.state.busy)
        right.append(previewStatus(doc.writing.state.busy ? uiMessage("shell.textUpdating") : uiMessage("shell.textSyncingToDraft"), "pending-label"));
    else if (!sourceConsumersAvailable(doc))
        right.append(previewStatus(doc.sourceRefreshing ? uiMessage("shell.checkingSyncResult") : uiMessage("shell.previewAnnotationsAwaitComparison"), "pending-label"));
    else if (doc.rendering)
        right.append(previewStatus(uiMessage("shell.previewUpdating"), "pending-label"));
    else if (session.error && !session.projectionCurrent)
        right.append(previewStatus(session.error, "error-label"));
    else if (!session.projectionCurrent)
        right.append(previewStatus(uiMessage("shell.previewUpdating"), "pending-label"));
    else if (session.projection?.ok)
        right.append(icon("check"), previewStatus(uiMessage("shell.draftPreviewUpdated")));
    else
        right.append(icon("alert"), previewStatus(uiMessage("shell.previewErrorSourceRetained")));
    if (doc.draftFailure)
        right.append(el("span", "error-label", displayMessage("shell.recoveryDraftNotWritten", { p0: uiDisplayParameter(doc.draftFailure) })));
    else if (!boundedNativeAuthor && session.dirty && session.lastDraftSource === session.source)
        right.append(el("span", "", uiMessage("shell.recoveryDraftRetained")));
}
async function showHome(): Promise<void> {
    if (!current) return;
    await libraryCloseActivity.run(async () => {
        const attempt = localNavigation.begin();
        await prepareSwitch(attempt);
        if (!attempt.isCurrent()) return;
        current = null;
        workspaceTools.documentChanged();
        renderContent();
    });
}
function openHomeQueue(kind: "capture" | "reviews"): Promise<void> {
    const library = inventory;
    const sameLibrary = () => inventory?.root === library?.root && inventory?.workspaceId === library?.workspaceId;
    return libraryCloseActivity.run(() => showHomeInbox(kind, {
        request: api, current: sameLibrary,
        scope: library?.workspaceId ? {root: library.root, workspaceId: library.workspaceId} : null,
        deliver: async original => {
            const outcome = await openResolvedDocument(() => api<OpenedDocument>("/api/capture/draft/open-result", original));
            if (outcome.kind !== "adopted") throw new UiError(uiMessage("capture.pending"));
        },
        openReview: async (item: ReviewItem) => {
            if (!library?.workspaceId || !sameLibrary()) throw new UiError(uiMessage("queryHit.changed"));
            if (!await openAdmittedNote(item.nodeId, library.root, library.workspaceId)) throw new UiError(uiMessage("queryHit.changed"));
            await workspaceTools.revealReview(library.workspaceId, item.nodeId, item.id);
        },
    }));
}
function renderWelcome(): void {
    if (boundedNativeAuthor) {
        if (startupError) {
            const error = el("p", "startup-error", startupError);
            error.setAttribute("role", "alert");
            content.append(error);
        }
        return;
    }
    const welcome = el("section", "welcome");
    const eyebrow = el("div", "eyebrow", uiMessage("shell.yourWritingSpaceEyebrow"));
    welcome.append(eyebrow, el("h1", "", uiMessage("shell.welcomeHeadline")), el("p", "welcome-intro", uiMessage("shell.welcomeDescription")));
    const cards = el("div", "welcome-cards");
    for (const [label, description, action, iconName] of [
        [uiMessage("shell.openLibrary"), uiMessage("shell.openLibraryWelcomeHint"), chooseLibrary, "book"],
        [uiMessage("shell.createLibrary"), uiMessage("shell.createLibraryWelcomeHint"), createLibrary, "plus"],
        [uiMessage("shell.openDotTypFile"), uiMessage("shell.openDotTypFileWelcomeHint"), openOutsideFile, "file"],
    ] as const) {
        const card = button("", action, "welcome-card");
        const cardIcon = el("div", "welcome-card-icon");
        cardIcon.append(icon(iconName));
        const text = el("div", "welcome-card-text");
        text.append(el("strong", "", label), el("span", "", description));
        card.append(cardIcon, text, icon("arrow"));
        cards.append(card);
    }
    const inbox = el("div", "home-inbox-actions");
    inbox.append(button(uiMessage("home.captureInbox"), () => openHomeQueue("capture"), "button-secondary"));
    if (inventory?.workspaceId) inbox.append(button(uiMessage("home.reviews"), () => openHomeQueue("reviews"), "button-secondary"));
    welcome.append(cards, inbox);
    if (startupError) {
        const error = el("div", "startup-error");
        error.append(icon("alert"), el("p", "", startupError), button(uiMessage("shell.retryConnection"), bootstrap, "button-secondary"));
        welcome.append(error);
    }
    if (inventory) {
        const section = el("div", "welcome-library");
        section.append(el("h2", "", basename(inventory.root)), el("p", "", !inventory.workspaceId ? uiMessage("shell.ordinaryFolderOpened") : inventory.complete ? uiMessage("shell.libraryOpened") : uiMessage("shell.libraryPartialScan")), inventory.workspaceId ? button(uiMessage("shell.newNote"), createNote, "button-primary", "plus") : button(uiMessage("shell.createNewLibrary"), createLibrary, "button-secondary", "plus"));
        const home = inventory;
        for (const list of ["visited", "saved"] as const) {
            const entries = libraryResume.entries(home, list);
            if (!entries.length) continue;
            const group = el("section", "welcome-recent");
            group.append(el("h3", "", list === "visited" ? uiMessage("projectRow.resume") : uiMessage("projectRow.recentSaves")));
            for (const entry of entries) group.append(button(entry.title || entry.name, async () => { await openInventoryEntry(entry, home.root, home.workspaceId); }, "text-button"));
            section.append(group);
        }
        welcome.append(section);
    }
    const footnote = el("div", "welcome-footnote");
    footnote.append(el("span", "footnote-dot"), uiTextNode(uiMessage("shell.localCapabilities")));
    welcome.append(footnote);
    content.append(welcome);
}
function documentComparisonMessage(doc: LiveDocument): UiText | null {
    if (sourceConsumerNeedsComparison(doc.session.opened, doc.comparisonTarget))
        return sourceMoveComparisonMessage;
    return doc.comparisonTarget && doc.comparisonTarget.source !== doc.session.baseSource
        ? uiMessage("shell.diskChangedCompareBeforeSaving") : null;
}
const noteInputRecovery = new NoteInputRecovery({ getItem: key => sessionStorage.getItem(key), setItem: (key, value) => sessionStorage.setItem(key, value) });
function localPersonalAudience(): string {
    let user = localStorage.getItem("weftext-local-personal-id");
    if (!user) {
        user = crypto.randomUUID();
        localStorage.setItem("weftext-local-personal-id", user);
    }
    return `local:${user}`;
}
function localPersonalNumbering(doc: LiveDocument) {
    return personalNumberingKeys(localPersonalAudience(), doc.session.opened.workspaceId ?? normalize(doc.session.opened.root), doc.session.opened.nodeId ?? normalize(doc.session.path));
}
function localAuthoringEnvironment(doc: LiveDocument): AuthoringPanelsEnvironment {
    const readable = () => current === doc && sourceConsumersAvailable(doc) && !doc.sourceTrashed;
    return {
        controller: doc.writing, readable, editable: () => !bodyCloseParticipant.frozen && readable() && !readOnlySource(doc) && doc.mode !== "read" && !saveBusy(doc) && !pendingSave(doc),
        projection: () => readable() && doc.session.projectionCurrent ? doc.session.projection : null,
        selection: () => doc.editor.selection, requestEdit: request => api("/api/edit", request), previewProposal: request => api("/api/editor/preview", request),
        revealSource: range => revealWritingSource(doc, range), revealRendered: key => {
            if (!readable() || !renderHost || !renderHost.isConnected || renderHost.getClientRects().length === 0)
                return false;
            const target = Array.from(renderHost.querySelectorAll<HTMLElement>("[data-document-node-key]")).find(item => item.dataset.documentNodeKey === key);
            if (!target)
                return false;
            doc.readingReturn = undefined;
            target.scrollIntoView({ block: "center", inline: "nearest" });
            target.focus({ preventScroll: true });
            return true;
        },
        ensureEndnoteModule: async () => libraryCloseActivity.run(async () => {
            await doc.authoringAssets.install(); toast(uiMessage("shell.endnoteResourcesVerified"));
        }),
        recoverEndnoteModule: async () => libraryCloseActivity.run(async () => {
            const receipt = await doc.authoringAssets.recover(); toast(receipt ? displayMessage("shell.originalEndnoteModuleStatus", { p0: uiDisplayParameter(receipt.status) }) : uiMessage("shell.noPendingEndnoteModule"));
        }),
        retryEndnoteModule: async () => libraryCloseActivity.run(async () => {
            await doc.authoringAssets.retryOriginal(); toast(uiMessage("shell.endnoteModuleConfirmedBodyUnsaved"));
        }),
        restartEndnoteModule: async () => libraryCloseActivity.run(async () => {
            await doc.authoringAssets.restartAfterCancelled(); toast(uiMessage("shell.cancelledModuleReprepared"));
        }),
        settleEndnoteModule: async () => libraryCloseActivity.run(async () => {
            const receipt = await doc.authoringAssets.settleOriginal(); toast(displayMessage("shell.originalModuleStatus", { p0: uiDisplayParameter(receipt.status) }));
        }),
        pendingInput: value => { noteInputRecovery.add(localPersonalAudience(), value); toast(uiMessage("shell.unappliedNoteInputRetained")); }, onError: showError,
    };
}
async function openLocalNumbering(doc: LiveDocument): Promise<void> {
    const finishNativeActivity = libraryCloseActivity.begin();
    try {
        await doc.writing.deferUntilCompositionEnds(() => doc.writing.flush());
        if (current !== doc)
            throw new UiError(uiMessage("shell.noteSwitchedNumberingNotOpened"));
        const keys = localPersonalNumbering(doc);
        await openNumberingPanel(numberingHost(localAuthoringEnvironment(doc), {
            ...keys, display: enabled => {
                if (current === doc && renderHost)
                    displayPersonalHeadings(renderHost, enabled);
            }
        }));
    } finally { finishNativeActivity(); }
}
function renderDocument(visualGroups?: VisualWritingGroups): void {
    if (!current)
        return;
    const doc = current;
    const comparisonMessage = documentComparisonMessage(doc);
    if (comparisonMessage)
        doc.session.error = comparisonMessage;
    const controls = el("div", "document-controls");
    controls.dataset.documentOwner = doc.navigationKey;
    const viewSwitch = el("div", "view-switch");
    viewSwitch.setAttribute("role", "group");
    setUiAttr(viewSwitch, "aria-label", uiMessage("shell.documentView"));
    for (const mode of modes) {
        if (appleAuthor ? mode.id !== "source" : (linuxControlledViewer || boundedNativeAuthor) && mode.id !== "read" && mode.id !== "source") continue;
        const choice = button(mode.title, () => changeMode(mode.id), doc.mode === mode.id ? "view-choice active" : "view-choice");
        setUiAttr(choice, "title", mode.hint);
        choice.setAttribute("aria-pressed", String(doc.mode === mode.id));
        choice.dataset.documentControl = `mode:${mode.id}`;
        viewSwitch.append(choice);
    }
    controls.append(viewSwitch);
    if (!boundedNativeAuthor) {
        const layout = el("select", "layout-choice");
        layout.dataset.documentControl = "layout";
        setUiAttr(layout, "aria-label", uiMessage("shell.documentLayout"));
        for (const [value, label] of [["continuous", uiMessage("shell.continuousLayout")], ["paged", uiMessage("shell.pagedPreview")]] as const) {
            const option = el("option", "", label);
            option.value = value;
            layout.append(option);
        }
        layout.value = doc.layout;
        layout.onchange = () => { void doc.writing.deferUntilCompositionEnds(async () => libraryCloseActivity.run(async () => {
                await doc.writing.flush(); doc.readingReturn = undefined; doc.layout = layout.value as LiveDocument["layout"]; renderContent();
            })).catch(showError); };
        controls.append(layout);
    }
    if (doc.mode === "read" && doc.layout === "continuous") controls.append(readingAppearanceControls());
    if (doc.mode === "source") {
        const preview = button(previewVisible ? uiMessage("shell.collapsePreview") : uiMessage("shell.showPreview"), () => { previewVisible = !previewVisible; localStorage.setItem("weftext-preview", String(previewVisible)); renderContent(); }, "text-button preview-toggle", "eye");
        preview.dataset.documentControl = "preview";
        controls.append(preview);
    }
    if (boundedNativeAuthor) content.append(controls);
    else setDocumentGroup("view", "document-mode", uiMessage("shell.documentView"), [controls]);
    const caption = el("div", "view-caption");
    if (!linuxControlledViewer && (doc.mode === "read" || trashedSource(doc) || readOnlySource(doc))) {
        const label = trashedSource(doc) ? uiMessage("shell.recycledReadOnly")
            : readOnlySource(doc) ? uiMessage("shell.fileReadOnly") : uiMessage("shell.readOnlyCurrentDraft");
        caption.append(el("span", "readonly-label", label));
    }
    if (doc.layout === "continuous" && !readOnlySource(doc)) {
        const next = doc.mode === "read" ? doc.lastEditingMode : "read";
        const label = next === "read" ? "shell.viewReading" : boundedNativeAuthor ? "embeddedQuery.editSource" : "shell.switchToEditing";
        const shortcut = button(uiMessage(label), () => changeMode(next, true), "text-button read-edit-shortcut");
        // Preserve a live rendered-text selection until the click can map it.
        if (doc.mode === "read") shortcut.addEventListener("mousedown", event => { if (event.button === 0) event.preventDefault(); });
        caption.append(shortcut);
    }
    if (doc.session.recovered && !boundedNativeAuthor)
        caption.append(button(uiMessage("shell.recoveredPreviousDraftView"), showDraftComparison, "recovery-caption"));
    if (!boundedNativeAuthor && noteInputRecovery.count(localPersonalAudience()))
        caption.append(button(uiMessage("shell.retrieveUnappliedNoteInput"), showRecovery, "recovery-caption"));
    if (caption.childElementCount) content.append(caption);
    doc.notesMount?.dispose();
    if (!boundedNativeAuthor) {
        const authoring = el("section", "document-authoring-controls"), notes = el("div", "document-notes-summary");
        authoring.append(button(uiMessage("shell.numberingControls"), () => openLocalNumbering(doc), "text-button"), notes);
        setDocumentGroup("insert", "document-notes", uiMessage("documentNotes.title"), [authoring]);
        const outline = button(uiMessage("shell.outlineHeadingStructure"), async () => libraryCloseActivity.run(async () => {
            await workspaceTools.show("outline");
        }), "text-button");
        setDocumentGroup("view", "document-outline", uiMessage("localChrome.navigation"), [outline]);
        doc.notesMount = mountDocumentNotes(notes, documentNotesHost(localAuthoringEnvironment(doc)));
    }
    if (!boundedNativeAuthor && doc.mode !== "read" && !readOnlySource(doc)) {
        const history = el("div", "source-history-controls");
        for (const [redo, label] of [[false, uiMessage("hostedEditor.undo")], [true, uiMessage("hostedEditor.redo")]] as const) {
            const control = button(label, () => doc.writing.deferUntilCompositionEnds(() => redo ? doc.writing.redo() : doc.writing.undo()), "format-button", redo ? "redo" : "undo");
            control.addEventListener("mousedown", event => event.preventDefault());
            history.append(control);
        }
        setDocumentGroup("home", "document-history", uiMessage("localChrome.history"), [history]);
    }
    if (doc.session.opened.recoveredDraftConflict) {
        const conflict = el("div", "document-error document-conflict");
        conflict.append(icon("alert"), el("span", "", uiMessage("shell.recoveredDraftDiskDiffers")));
        if (!boundedNativeAuthor) conflict.append(button(uiMessage("shell.compareAndMerge"), showDraftComparison, "button-secondary compact"));
        content.append(conflict);
    }
    if (doc.session.error) {
        const error = el("div", "document-error session-error");
        error.append(icon("alert"), el("span", "", doc.session.error));
        if (!boundedNativeAuthor) error.append(doc.saveAsChangedTarget ? button(uiMessage("shell.openSaveAsTarget"), async () => { await openDocument(doc.saveAsChangedTarget!); }, "text-button") : button(uiMessage("shell.compareDiskContent"), showDraftComparison, "text-button"));
        content.append(error);
    }
    if (doc.lastSave?.path && doc.lastSave.receipt) {
        const record = doc.lastSave;
        const delivery = el("div", "document-error save-as-delivery");
        delivery.append(el("span", "", joinUiText([displayMessage("shell.originalSaveAsCommit", {operationId:uiDisplayParameter(record.operationId)}), record.deliveryEnded ? uiMessage("shell.saveAsDeliveryEndedState") : uiMessage("shell.saveAsDeliveryPendingState")])), button(uiMessage("shell.inspectOriginalSaveAs"), () => inspectSaveAsDelivery(record.operationId), "text-button"));
        if (!record.deliveryEnded && !doc.session.savePending) delivery.append(button(uiMessage("shell.endSaveAsDelivery"), () => endSaveAsDelivery(doc, record), "text-button"));
        content.append(delivery);
    }
    const body = el("div", `document-body mode-${doc.mode} ${previewVisible ? "with-preview" : ""}`);
    content.append(body);
    if (doc.layout === "paged") {
        if (["source", "styled"].includes(doc.mode)) {
            const sourcePane = el("section", "source-pane");
            if (!boundedNativeAuthor) setDocumentGroup("home", "document-format", uiMessage("localChrome.text"), [sourceToolbar(doc)]);
            const host = el("div", "source-host");
            sourcePane.append(host);
            doc.editor.mount(host);
            body.append(sourcePane);
        }
        const host = el("section", "paged-host");
        body.append(host);
        pagedPreview = new PagedPreview(host, { basis: () => current === doc && sourceConsumersAvailable(doc) ? { sessionId: doc.session.opened.sessionId, source: doc.session.source, serial: doc.session.serial } : null, request: basis => api("/api/paged", basis), fileName: () => basename(doc.session.path).replace(/\.typ$/i, ".pdf"), onError: showError });
        void pagedPreview.render();
        if (doc.queries.hasQueries) {
            const flow = el("section", "flow-pane paged-query-flow");
            flow.append(el("p", "embedded-query-help", uiMessage("shell.pagedPreviewQueryHint")));
            renderHost = el("div", "flow-document preview-document");
            setUiAttr(renderHost, "aria-label", uiMessage("shell.continuousDraftWithQueries"));
            flow.append(renderHost);
            body.append(flow);
            flowScroll = flow;
            renderProjection(doc);
        }
    }
    else if (["source", "styled"].includes(doc.mode)) {
        const sourcePane = el("section", "source-pane");
        setUiAttr(sourcePane, "aria-label", uiMessage("shell.sourceEditingArea"));
        if (!boundedNativeAuthor) setDocumentGroup("home", "document-format", uiMessage("localChrome.text"), [sourceToolbar(doc)]);
        const host = el("div", "source-host");
        sourcePane.append(host);
        doc.editor.mount(host);
        body.append(sourcePane);
        if (previewVisible || doc.mode === "styled") {
            const pane = el("section", "preview-pane");
            const header = el("div", "pane-heading");
            header.append(el("span", "", uiMessage("shell.draftPreview")), el("span", "", uiMessage("shell.continuousReading")));
            pane.append(header);
            renderHost = el("div", "flow-document preview-document");
            setUiAttr(renderHost, "aria-label", uiMessage("shell.streamingDraftPreview"));
            pane.append(renderHost);
            body.append(pane);
            flowScroll = pane;
            renderProjection(doc);
        }
    }
    else {
        const flow = el("section", "flow-pane");
        renderHost = el("div", doc.mode === "read" ? "flow-document reading-appearance" : "flow-document");
        setUiAttr(renderHost, "aria-label", doc.mode === "read" ? uiMessage("shell.readOnlyDraft") : uiMessage("shell.visualDraft"));
        flow.append(renderHost);
        body.append(flow);
        flowScroll = flow;
        if (doc.mode === "read") {
            const cancel = () => { if (current === doc && flowScroll === flow) doc.readingReturn = undefined; };
            for (const event of ["wheel", "touchstart", "pointerdown"])
                flow.addEventListener(event, cancel, { capture: true, passive: true });
            flow.addEventListener("keydown", event => {
                if (["ArrowDown", "ArrowUp", "PageDown", "PageUp", "Home", "End", " "].includes(event.key)) cancel();
            }, { capture: true });
        }
        renderProjection(doc, visualGroups);
        if (doc.mode === "write" && !readOnlySource(doc)) {
            const commands = createWritingCommandGroups(doc.writing, { onError: showError, insertLink, revealSource: range => revealWritingSource(doc, range) });
            setDocumentGroup("home", "document-format", uiMessage("localChrome.text"), [commands.format]);
            setDocumentGroup("insert", "document-writing", uiMessage("localChrome.content"), [commands.insert]);
            // Use the same history owner and handlers supplied by the writing adapter.
            const priorHistory = documentRibbonGroups.find(group => group.tab === "home" && group.id === "document-history");
            if (priorHistory) { for (const node of priorHistory.nodes) disposeUiTree(node); priorHistory.nodes = [commands.history]; }
            ribbon.setGroup("home", "document-history", uiMessage("localChrome.history"), [commands.history]);
        }
        if (doc.mode === "focus" && activeSourceOrigin) {
            const source = el("section", "focus-source");
            const heading = el("div", "pane-heading");
            heading.append(el("span", "", uiMessage("shell.currentConstructSyntax")), button(uiMessage("shell.collapseSyntax"), () => { doc.editor.clearReveal(); activeSourceOrigin = null; renderContent(); }, "text-button", "close"));
            source.append(heading);
            setDocumentGroup("home", "document-format", uiMessage("localChrome.text"), [sourceToolbar(doc)]);
            const host = el("div", "source-host");
            source.append(host);
            body.append(source);
            doc.editor.mount(host);
        }
    }
    if (doc.session.projectionCurrent && doc.session.projection!.diagnostics.length)
        renderDiagnostics(doc);
    if (doc.session.projectionCurrent && sourceConsumersAvailable(doc))
        doc.editor.tokens(doc.session.projection!.sourceInfo.syntaxTokens, doc.mode === "styled", doc.editor.syntaxBasis());
    else if (!sourceConsumersAvailable(doc) || doc.sourceTrashed)
        doc.editor.clearTokens();
    doc.editor.styleMode(doc.mode === "styled");
    doc.editor.readOnly(doc.mode === "read" || doc.mode === "write" || readOnlySource(doc));
    const scroller = flowScroll, mode = doc.mode, initialScroll = scroller?.scrollTop;
    requestAnimationFrame(() => {
        if (current !== doc || doc.mode !== mode)
            return;
        if (scroller && flowScroll === scroller && scroller.scrollTop === initialScroll && doc.scroll[mode] != null)
            scroller.scrollTop = doc.scroll[mode]!;
        if (["source", "styled"].includes(mode) && doc.sourceScroll != null)
            doc.editor.view.scrollDOM.scrollTop = doc.sourceScroll;
    });
}
function sourceToolbar(doc: LiveDocument): HTMLElement {
    const toolbar = el("div", "source-toolbar");
    toolbar.setAttribute("role", "toolbar");
    setUiAttr(toolbar, "aria-label", uiMessage("shell.sourceFormattingTools"));
    const actions: [
        string,
        UiText,
        string,
        string,
        string
    ][] = [["bold", uiMessage("shell.formatBold"), "*", "*", "文字"], ["italic", uiMessage("shell.formatItalic"), "_", "_", "文字"], ["strike", uiMessage("shell.formatStrike"), "#strike[", "]", "文字"], ["heading", uiMessage("shell.formatHeading"), "= ", "", "章节标题"], ["list", uiMessage("queryView.list"), "- ", "", "列表内容"], ["equation", uiMessage("shell.formatEquation"), "$ ", " $", "x + y"]];
    for (const [role, label, before, after, placeholder] of actions) {
        const control = button(label, () => {
            if (!readOnlySource(doc) && !doc.editor.view.composing)
                doc.editor.insert(before, after, placeholder);
        }, `format-button format-${role}`);
        control.disabled = readOnlySource(doc);
        control.addEventListener("mousedown", event => event.preventDefault());
        toolbar.append(control);
    }
    const link = button(uiMessage("shell.formatLink"), insertLink, "format-button", "link");
    link.disabled = readOnlySource(doc);
    link.addEventListener("mousedown", event => event.preventDefault());
    toolbar.append(link);
    return toolbar;
}
function stopReadingOutline(): void {
    if (!readingOutlineTracker) return;
    readingOutlineTracker.dispose();
    readingOutlineTracker = null;
    workspaceTools.setReadingHeading(null);
}
function renderContent(visualGroups?: VisualWritingGroups): void {
    stopReadingOutline();
    const focusDocument = current, focusGeneration = localNavigation.active;
    const focused = document.activeElement as HTMLElement | null, controlKey = focused?.dataset.documentControl;
    const ownedControl = focused?.closest<HTMLElement>("[data-document-owner]")?.dataset.documentOwner === focusDocument?.navigationKey;
    const recognitionCurrent = current?.session.opened.root ?? "";
    if (recognitionSession !== recognitionCurrent) {
        recognitionPanel.retireDisplay(true);
        recognitionSession = recognitionCurrent;
    }
    if (flowScroll && flowProjection && renderedDocument && renderedMode)
        renderedDocument.scroll[renderedMode] = flowScroll.scrollTop;
    if (renderedDocument && renderedMode && ["source", "styled"].includes(renderedMode))
        renderedDocument.sourceScroll = renderedDocument.editor.view.scrollDOM.scrollTop;
    if (renderedDocument && renderedDocument !== current) {
        renderedDocument.pendingFragment = undefined;
        renderedDocument.readingReturn = undefined;
        renderedDocument.writing.detachSettledInputs();
    }
    renderedDocument = current;
    renderedMode = current?.mode ?? null;
    flowProjection = null;
    pagedPreview?.dispose();
    pagedPreview = null;
    workspaceTools.attachSurface(null);
    projectionMappings = [];
    for (const doc of documents) {
        doc.queries.detach();
        doc.deferredProjection.clear();
    }
    renderHost = null;
    flowScroll = null;
    for (const document of documents) { document.notesMount?.dispose(); document.notesMount = undefined; }
    clearDocumentGroups();
    content.replaceChildren();
    current ? renderDocument(visualGroups) : renderWelcome();
    renderTopbar();
    renderTabs();
    renderStatus();
    renderEverydayBar();
    if (focusDocument && controlKey && ownedControl && current === focusDocument && localNavigation.active === focusGeneration
        && !bodyCloseParticipant.frozen && !focusDocument.editor.composing && !focusDocument.writing.state.composing
        && (document.activeElement === focused || document.activeElement === document.body)) {
        const target = (boundedNativeAuthor ? content : ribbon.element).querySelector<HTMLElement>(`[data-document-owner="${CSS.escape(focusDocument.navigationKey)}"] [data-document-control="${CSS.escape(controlKey)}"]`);
        if (target?.isConnected && !target.matches(":disabled") && !target.closest("[hidden],[inert]") && target.getClientRects().length)
            target.focus({ preventScroll: true });
    }
}
function refreshChrome(): void {
    workspaceTools.refreshOutline();
    workPanel.selectProblemScope(current?.navigationKey ?? null);
    if (current) renderDiagnostics(current);
    if (!boundedNativeAuthor) void timelineView.documentChanged().catch(showError);
    const comparisonMessage = current && documentComparisonMessage(current);
    if (current && comparisonMessage) {
        current.session.error = comparisonMessage;
        let notice = content.querySelector<HTMLElement>(".document-error.session-error");
        if (!notice) {
            notice = el("div", "document-error session-error");
            notice.append(icon("alert"), el("span", "", comparisonMessage));
            if (!boundedNativeAuthor) notice.append(button(uiMessage("shell.compareDiskContent"), showDraftComparison, "text-button"));
            content.querySelector(".document-body")?.before(notice);
        }
        else {
            const message = notice.querySelector("span");
            if (message)
                setUiText(message, comparisonMessage);
        }
    }
    renderTopbar();
    renderTabs();
    renderStatus();
    if (current)
        refreshProjectionNotice(current);
    if (current && !current.session.recovered)
        content.querySelector(".recovery-caption")?.remove();
    if (current && !current.session.error)
        content.querySelector(".document-error.session-error")?.remove();
    if (current && !current.session.opened.recoveredDraftConflict)
        content.querySelector(".document-conflict")?.remove();
}
function projectionStaleMessage(doc: LiveDocument): UiText {
    return doc.session.error
        ? displayMessage("shell.lastSuccessfulPreviewError", { p0: uiDisplayParameter(doc.session.error) }) : uiMessage("shell.lastPreviewUpdating");
}
function fillProjectionEmpty(host: HTMLElement, doc: LiveDocument): void {
    host.replaceChildren();
    if (doc.session.error)
        host.append(icon("alert"), el("h3", "", uiMessage("shell.draftPreviewUnavailable")), el("p", "projection-message", doc.session.error), button(uiMessage("shell.viewSourceAction"), () => changeMode("source"), "button-secondary", "code"));
    else
        host.append(el("div", "loading-ring"), el("p", "", uiMessage("shell.compilingDraft")));
}
// Update only the notice: retain the source editor, active input and scroll.
function refreshProjectionNotice(doc: LiveDocument): void {
    if (doc !== current || !renderHost || !sourceConsumersAvailable(doc) || doc.session.projectionCurrent)
        return;
    if (doc.session.projection) {
        let notice = renderHost.querySelector<HTMLElement>(":scope > .preview-stale");
        if (!notice) {
            notice = el("div", "preview-stale");
            renderHost.prepend(notice);
        }
        const message = projectionStaleMessage(doc);
        if (notice.textContent !== message)
            setUiText(notice, message);
    }
    else {
        const notice = renderHost.querySelector<HTMLElement>(":scope > .projection-empty");
        if (!notice)
            return;
        if (doc.session.error ? notice.querySelector(".projection-message")?.textContent !== doc.session.error : !notice.querySelector(".loading-ring"))
            fillProjectionEmpty(notice, doc);
    }
}
function projectionPresentation(doc: LiveDocument): readonly unknown[] { return [doc, doc.session.opened.sessionId, doc.session.source, doc.session.serial, doc.session.projection, doc.writing.map, doc.mode, doc.layout, renderHost, sourceConsumersAvailable(doc), readOnlySource(doc)]; }
function renderProjection(doc: LiveDocument, visualGroups?: VisualWritingGroups): void {
    if (doc !== current || !renderHost)
        return;
    if (doc.writing.retainInput || doc.editor.composing) {
        doc.deferredProjection.defer(projectionPresentation(doc));
        renderStatus();
        return;
    }
    doc.deferredProjection.clear();
    const restoreQuerySourceFocus = doc.mode === "focus" && !!doc.editor.revealed && doc.editor.view.hasFocus && !!doc.editor.view.dom.closest(".embedded-query-source-host");
    const preservedScroll = flowProjection ? flowScroll?.scrollTop : doc.scroll[doc.mode];
    const host = renderHost;
    stopReadingOutline();
    host.replaceChildren();
    flowProjection = null;
    if (!sourceConsumersAvailable(doc)) {
        const waiting = el("div", "projection-empty");
        waiting.append(el("p", "", doc.sourceRefreshing ? uiMessage("shell.syncCheckingCurrentDraftRetained") : uiMessage("shell.noteMovedCompareDisk")));
        host.append(waiting);
        return;
    }
    const projection = doc.session.projection;
    if (!projection) {
        const waiting = el("div", "projection-empty");
        fillProjectionEmpty(waiting, doc);
        host.append(waiting);
        return;
    }
    const projectionCurrent = doc.session.projectionCurrent;
    if (!projectionCurrent) {
        const stale = el("div", "preview-stale", projectionStaleMessage(doc));
        host.append(stale);
    }
    if (!projection.ok || !projection.tree) {
        if (projectionCurrent) doc.pendingFragment = undefined;
        const failed = el("div", "projection-empty");
        failed.append(icon("alert"), el("h3", "", uiMessage("shell.draftPreviewUnavailable")), el("p", "", uiMessage("shell.previewUnavailableInputRetained")), button(uiMessage("shell.viewSourceAction"), () => changeMode("source"), "button-secondary", "code"));
        host.append(failed);
        return;
    }
    let writableCount = 0, personalHeadingOrdinal = 0;
    const renderedTree = projection.tree, renderedSource = projection.source;
    projectionMappings = [];
    const writingMap = doc.mode === "write" && !readOnlySource(doc) && projectionCurrent ? doc.writing.map : null;
    const structures = writingStructureIndex(writingMap);
    const groups = writingMap ? visualGroups ?? groupWritingRenderNodes(projection.tree, writingMap, doc.session.source) : [];
    const grouped = new Map(groups.flatMap(group => group.memberKeys.map(key => [key, group] as const)));
    const emptySlots = new Map((writingMap ? groupWritingEmptySlots(projection.tree, writingMap, doc.session.source) : []).map(slot => [slot.nodeKey, slot.region]));
    doc.queries.beginProjection(projection.tree, { sessionId: doc.session.opened.sessionId, source: projection.source, serial: projection.serial, inputId: doc.session.inputId });
    function draw(node: RenderNode): Node {
        const query = doc.queries.forNode(node);
        if (query)
            return query;
        if (node.kind === "tag")
            return document.createDocumentFragment();
        if (node.kind === "text") {
            const text = node.text ?? "";
            const group = grouped.get(node.key);
            const region = group?.region;
            if (doc.mode === "write" && !readOnlySource(doc) && group && region) {
                if (group.firstKey !== node.key)
                    return document.createDocumentFragment();
                const input = el("textarea", "literal-input");
                input.rows = 1;
                setUiAttr(input, "aria-label", uiMessage("shell.editParagraphText"));
                input.dataset.nodeKey = node.key;
                input.spellcheck = false;
                doc.writing.bindLiteral(input, region);
                writableCount++;
                return input;
            }
            if (doc.mode === "focus" && node.origin?.isMain) {
                const span = el("span", "focus-text", text);
                span.tabIndex = 0;
                span.setAttribute("role", "button");
                setUiAttr(span, "aria-label", displayMessage("shell.expandSourceExcerpt", { p0: uiDisplayParameter(text.slice(0, 30)) }));
                setUiAttr(span, "title", uiMessage("shell.expandSourceHint"));
                const reveal = () => revealSource(node.origin!);
                span.onclick = reveal;
                span.onkeydown = event => {
                    if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        reveal();
                    }
                };
                projectionMappings.push({ nodeKey: node.key, node: span, text, origin: node.origin });
                return span;
            }
            const leaf = uiTextNode(text);
            projectionMappings.push({ nodeKey: node.key, node: leaf, text, origin: node.origin });
            return leaf;
        }
        if (node.kind === "frame") {
            const island = el("div", "layout-island");
            island.append(el("span", "", uiMessage("shell.layoutNeedsPagination")));
            if (doc.mode !== "read")
                island.append(button(uiMessage("shell.viewSourceAction"), () => node.origin ? revealSource(node.origin) : changeMode("source"), "text-button", "code"));
            return island;
        }
        const tag = node.tag?.toLowerCase() ?? "span";
        const element = nativeElement(node);
        element.setAttribute("data-document-node-key", node.key);
        const semanticRole = node.attrs["data-weftext-role"], noteId = node.attrs["data-weftext-note-id"], targetId = node.attrs["data-weftext-target-id"];
        if (semanticRole === "heading")
            markPersonalHeading(element, ++personalHeadingOrdinal);
        if (!boundedNativeAuthor && projectionCurrent && typeof noteId === "string" && ["footnote-reference", "endnote-reference"].includes(String(semanticRole))) {
            element.setAttribute("role", "button");
            element.setAttribute("tabindex", "0");
            setUiAttr(element, "aria-label", displayMessage("shell.viewNoteBodyMarkers", { p0: uiDisplayParameter(semanticRole === "endnote-reference" ? uiMessage("shell.endnote") : uiMessage("shell.footnote")) }));
            const open = () => openDocumentNotes(documentNotesHost(localAuthoringEnvironment(doc)), semanticRole === "endnote-reference" ? "endnote" : "footnote", noteId);
            element.addEventListener("click", event => { event.preventDefault(); event.stopPropagation(); void open().catch(showError); }, true);
            element.addEventListener("keydown", event => {
                if (event instanceof KeyboardEvent && !event.isComposing && !doc.writing.state.composing && ["Enter", " "].includes(event.key)) {
                    event.preventDefault();
                    event.stopPropagation();
                    void open().catch(showError);
                }
            });
        }
        for (const child of node.children ?? [])
            element.append(draw(child));
        if (node.text)
            element.append(uiTextNode(node.text));
        if (!boundedNativeAuthor && projectionCurrent && typeof targetId === "string" && ["figure", "equation"].includes(String(semanticRole))) {
            const actions = el("span", "document-notes-object-actions");
            actions.append(button(semanticRole === "equation" ? uiMessage("shell.equationNumberCaption") : uiMessage("shell.objectCaptionNumbering"), () => openDocumentNotes(documentNotesHost(localAuthoringEnvironment(doc)), "caption", targetId), "text-button"));
            element.append(actions);
        }
        if (!boundedNativeAuthor && projectionCurrent && typeof noteId === "string" && ["footnote-body", "endnote-body"].includes(String(semanticRole)))
            element.append(button(uiMessage("shell.viewBodyMarkersNotes"), () => openDocumentNotes(documentNotesHost(localAuthoringEnvironment(doc)), semanticRole === "endnote-body" ? "endnote" : "footnote", noteId), "text-button"));
        const empty = emptySlots.get(node.key);
        if (doc.mode === "write" && !readOnlySource(doc) && empty) {
            const input = el("textarea", "literal-input empty-slot-input");
            input.rows = 1;
            setUiAttr(input, "aria-label", uiMessage("shell.editEmptyContent"));
            doc.writing.bindLiteral(input, empty);
            element.append(input);
            writableCount++;
        }
        const target = node.attrs.href;
        if (!boundedNativeAuthor && tag === "a" && typeof target === "string") {
            // A native link may contain mapped writing fields or source
            // controls. Keep those controls outside any clickable anchor.
            if (element.querySelector("input,textarea,select,button,[contenteditable=true],[role=button]")) {
                const label = nativeElement({ ...node, tag: "span" });
                label.setAttribute("data-document-node-key", node.key);
                label.classList.add("editable-link");
                const open = button(uiMessage("common.open"), () => navigateLink(target), "text-button", "link");
                open.dataset.documentLink = "";
                setUiAttr(open, "title", target);
                setUiAttr(open, "aria-label", joinUiText([uiMessage("common.open"), target], " "));
                while (element.firstChild) label.append(element.firstChild);
                label.append(open);
                return label;
            }
            element.setAttribute("href", "#");
            setUiAttr(element, "title", target);
            element.addEventListener("click", event => { event.preventDefault(); void navigateLink(target).catch(showError); });
        }
        if (writingMap && node.origin?.isMain) {
            const structure = structures.get(`${node.origin.utf16From}:${node.origin.utf16To}`);
            if (structure) {
                const controls = createStructureControls(doc.writing, structure, { onError: showError, revealSource: slot => revealWritingSource(doc, slot), renderedTable: element });
                if (controls) {
                    const wrapper = el("div", "writing-structure");
                    if (controls.classList.contains("writing-table-surface"))
                        wrapper.append(controls);
                    else
                        wrapper.append(element, controls);
                    return wrapper;
                }
            }
        }
        if (doc.mode === "write" && node.origin?.isMain && !node.writable && ["pre", "table", "figure"].includes(tag)) {
            const wrapper = el("div", "readonly-construct");
            wrapper.append(element, button(uiMessage("shell.readOnlyPartViewSource"), () => revealSource(node.origin!), "source-entry", "code"));
            return wrapper;
        }
        if (tag === "math" && projectionCurrent) {
            const wrapper = el("div", "math-discussion-target");
            const isCurrent = (): boolean => doc === current && doc.session.projection === projection && doc.session.projectionCurrent && sourceConsumersAvailable(doc);
            wrapper.append(element, createMathSelectionControls({ math: node, tree: renderedTree, source: renderedSource,
                current: isCurrent, notify: message => toast(message, true), select: selection => {
                    if (!isCurrent())
                        return;
                    const structure = doc.writing.map?.structures.find(item => item.range.utf16From === selection.from && item.range.utf16To === selection.to || item.body?.utf16From === selection.from && item.body?.utf16To === selection.to);
                    readingSelection = { sessionId: doc.session.opened.sessionId, serial: doc.session.serial, selection: { from: selection.from, to: selection.to, visibleExcerpt: selection.visibleExcerpt, nodeKey: selection.nodeKey, elementRole: structure?.kind } };
                    doc.editor.select(selection.from, selection.to, false);
                    toast(uiMessage("shell.exactEquationSelected"));
                } }));
            return wrapper;
        }
        return element;
    }
    host.append(draw(projection.tree));
    displayPersonalHeadings(host, personalNumberingVisible(localPersonalNumbering(doc)));
    if (restoreQuerySourceFocus && doc.editor.view.dom.isConnected)
        doc.editor.view.focus();
    const readActions = (event: MouseEvent | KeyboardEvent) => {
        if (event.target instanceof Element && event.target.closest("button,a,input,textarea,dialog")) return;
        captureReadingSelection();
        if (doc.mode === "read") showReadingActions(doc);
    };
    host.onmouseup = readActions;
    host.onkeyup = readActions;
    if (!boundedNativeAuthor)
        void workspaceTools.projectionChanged(host, projectionMappings).catch(showError);
    if (doc.mode === "write" && !readOnlySource(doc)) {
        if (doc.session.projectionCurrent && doc.writing.map?.bodyInsertion?.writable) {
            const input = el("textarea", "literal-input append-input");
            input.rows = 1;
            setUiAttr(input, "placeholder", writableCount ? uiMessage("shell.continueWritingPlaceholder") : uiMessage("shell.startWritingPlaceholder"));
            setUiAttr(input, "aria-label", uiMessage("shell.newParagraphInput"));
            doc.writing.bindBodyInput(input);
            host.append(input);
        }
        if (!writableCount && !(projection.sourceInfo.bodyInsertion?.writable)) {
            const fallback = el("div", "rich-readonly");
            fallback.append(icon("code"), el("p", "", uiMessage("shell.noSafeEditableRegion")), button(uiMessage("embeddedQuery.editSource"), () => changeMode("source"), "button-secondary"));
            host.append(fallback);
        }
        else
            host.append(el("p", "rich-scope-note", uiMessage("shell.visualEditingBoundaryHint")));
    }
    flowProjection = projection;
    const scroller = flowScroll, mode = doc.mode;
    if (scroller && preservedScroll != null) {
        scroller.scrollTop = preservedScroll;
        const installed = scroller.scrollTop;
        requestAnimationFrame(() => {
            if (current !== doc || doc.mode !== mode || flowScroll !== scroller || renderHost !== host || flowProjection !== projection || scroller.scrollTop !== installed)
                return;
            scroller.scrollTop = preservedScroll;
            doc.scroll[mode] = scroller.scrollTop;
        });
    }
    scrollFragment(doc);
    if (scroller && mode === "read" && doc.layout === "continuous" && projectionCurrent) {
        restoreReadingReturn(doc, scroller, host, projection);
        const snapshot = projection.headingStructure;
        if (snapshot && !snapshot.truncated && snapshot.coverage === "complete") {
            const eligible = readingHeadingKeys(projection.tree, snapshot.items);
            if (eligible.size) readingOutlineTracker = new ReadingOutlineTracker(scroller, host, eligible,
                () => current === doc && doc.mode === "read" && doc.layout === "continuous" && flowScroll === scroller &&
                    renderHost === host && doc.session.projection === projection && doc.session.projectionCurrent && sourceConsumersAvailable(doc),
                key => workspaceTools.setReadingHeading(snapshot, key));
        }
    }
}
/** Read only the live selection in this document's accepted rendering. */
function readingTextSelection(doc: LiveDocument): (SourceSelection & { visibleExcerpt: string }) | null {
    const selection = window.getSelection();
    if (!doc.session.projectionCurrent || !renderHost || !selection || selection.isCollapsed || selection.rangeCount !== 1)
        return null;
    const range = selection.getRangeAt(0);
    if (!renderHost.contains(range.startContainer) || !renderHost.contains(range.endContainer))
        return null;
    // Only a direct character map can supply edit offsets. Never guess from
    // repeated or escaped appearances, generated content or included files.
    const source = doc.session.source;
    const endpoint = (node: Node, offset: number): number | null => {
        const matches = projectionMappings.filter(item => item.node === node || item.node.firstChild === node);
        if (matches.length !== 1)
            return null;
        const item = matches[0], origin = item.origin;
        if (!origin?.isMain || origin.raw !== item.text || source.slice(origin.utf16From, origin.utf16To) !== item.text || offset < 0 || offset > item.text.length)
            return null;
        if (!sourceBoundary(source, origin.utf16From + offset) || projectionMappings.filter(other => other.origin?.isMain && other.origin.utf16From === origin.utf16From && other.origin.utf16To === origin.utf16To).length !== 1)
            return null;
        return origin.utf16From + offset;
    };
    const from = endpoint(range.startContainer, range.startOffset), to = endpoint(range.endContainer, range.endOffset);
    return from == null || to == null || from >= to ? null : { from, to, visibleExcerpt: selection.toString() };
}
function captureReadingSelection(): void {
    if (!current) return;
    const selection = readingTextSelection(current);
    if (selection) readingSelection = { sessionId: current.session.opened.sessionId, serial: current.session.serial, selection: { ...selection, elementRole: "text" } };
}
function showReadingActions(doc: LiveDocument): boolean {
    const host = renderHost, scroller = flowScroll, projection = doc.session.projection;
    if (!host || !scroller || !projection || doc !== current || !doc.session.projectionCurrent || !sourceConsumersAvailable(doc)
        || doc.mode !== "read" || doc.layout !== "continuous" || readOnlySource(doc)) return false;
    host.querySelector(".reading-selection-tools")?.remove();
    const selection = window.getSelection();
    if (!selection || selection.rangeCount !== 1) return false;
    const range = selection.getRangeAt(0);
    if (!host.contains(range.startContainer) || range.startContainer.nodeType !== Node.TEXT_NODE) return false;
    const run = [...readingTextRuns(doc, host).values()].find(run => run && (run.node === range.startContainer || run.node.firstChild === range.startContainer));
    if (!run) return false;
    const from = run.from + range.startOffset;
    if (from > run.to || !sourceBoundary(doc.session.source, from)) return false;
    const selected = range.collapsed ? { from, to: from } : readingTextSelection(doc);
    if (!selected) return false;
    const { serial, inputId } = doc.session;
    const location = {from: selected.from, to: selected.to};
    const exact = range.collapsed || doc.session.source.slice(location.from, location.to) === selection.toString();
    if (!exact) location.to = location.from;
    const anchorRange = document.createRange();
    anchorRange.selectNodeContents(run.node);
    const rect = anchorRange.getBoundingClientRect();
    if (!rect.height) return false;
    const anchor: ReadingReturnAnchor = { from: run.from, to: run.to, text: run.text, top: rect.top - scroller.getBoundingClientRect().top, editing: true };
    const valid = () => doc === current && doc.mode === "read" && doc.layout === "continuous" && doc.session.serial === serial &&
        doc.session.inputId === inputId && projection === doc.session.projection && doc.session.projectionCurrent && sourceConsumersAvailable(doc) && !readOnlySource(doc);
    const tools = el("div", "reading-selection-tools");
    tools.setAttribute("role", "toolbar");
    const edit = button(uiMessage("writing.editHere"), async () => {
        if (valid()) await changeMode(boundedNativeAuthor ? "source" : "styled", true, { anchor, location, valid, visual: exact && !boundedNativeAuthor });
    }, "text-button");
    tools.append(edit);
    if (!boundedNativeAuthor && location.to > location.from) {
        const target = { ...location, visibleExcerpt: doc.session.source.slice(location.from, location.to), elementRole: "text" };
        for (const kind of ["comment","suggestion"] as const) {
            const label = kind === "comment" ? uiMessage("selectionReview.comment") : uiMessage("selectionReview.suggest");
            tools.append(button(label, async () => {
                if (valid()) await workspaceTools.beginSelectionReview(target, kind);
            }, "text-button"));
        }
    }
    tools.onmousedown = event => event.preventDefault();
    tools.onkeydown = event => { if (event.key === "Escape") { event.preventDefault(); tools.remove(); } };
    const rectTarget = range.getBoundingClientRect(), parent = host.getBoundingClientRect();
    tools.style.top = Math.max(0, rectTarget.bottom - parent.top) + "px";
    tools.style.left = Math.max(0, Math.min(rectTarget.left - parent.left, host.clientWidth - 160)) + "px";
    host.append(tools);
    return true;
}
function reviewCurrentSelection(range?: Range): SelectionReview | null {
    const doc = current;
    if (!doc || bodyCloseParticipant.frozen || !sourceConsumersAvailable(doc) || doc.sourceTrashed || !doc.session.opened.nodeId || readOnlySource(doc)) return null;
    const source = doc.session.source;
    let selected: KnowledgeContext["selection"] | null = null;
    const sourceSurface = doc.mode === "source" || doc.mode === "styled" || doc.mode === "focus" && !!doc.editor.revealed;
    if (sourceSurface && (!range || doc.editor.view.dom.contains(range.startContainer) && doc.editor.view.dom.contains(range.endContainer))) {
        const { from, to } = doc.editor.selection;
        if (from < to) selected = { from, to, visibleExcerpt: source.slice(from, to) };
    } else if (renderedDocument === doc) {
        selected = readingTextSelection(doc);
    }
    if (!selected || selected.visibleExcerpt !== source.slice(selected.from, selected.to)) return null;
    const target = selected, { serial, inputId, baseId } = doc.session;
    return { open: async kind => {
        if (current !== doc || doc.session.source !== source || doc.session.serial !== serial || doc.session.inputId !== inputId || doc.session.baseId !== baseId || !sourceConsumersAvailable(doc))
            throw new UiError(uiMessage("knowledge.selectionSourceVersionChanged"));
        await workspaceTools.beginSelectionReview(target, kind);
    } };
}
function readingEditLocation(doc: LiveDocument, anchor: ReadingReturnAnchor | null): SourceSelection | null {
    const projection = doc.session.projection;
    if (renderedDocument !== doc || renderedMode !== "read" || doc.layout !== "continuous" || !projection || !doc.session.projectionCurrent || !sourceConsumersAvailable(doc) || flowProjection !== projection || !renderHost || !flowScroll)
        return null;
    const selected = readingTextSelection(doc);
    const source = doc.session.source;
    if (selected) {
        // Cross-node selections may visually omit source syntax. In that
        // case go to the beginning rather than selecting hidden syntax.
        return source.slice(selected.from, selected.to) === selected.visibleExcerpt ? selected : { from: selected.from, to: selected.from };
    }
    const viewport = flowScroll.getBoundingClientRect();
    const referenceY = viewport.top + viewport.height / 3;
    let best = Infinity, result: SourceSelection | null = null;
    const consider = (rect: DOMRect, from: number, to: number): void => {
        if (rect.width <= 0 || rect.height <= 0 || rect.bottom <= viewport.top || rect.top >= viewport.bottom || !Number.isSafeInteger(from) || !Number.isSafeInteger(to) || to <= from || !sourceBoundary(source, from) || !sourceBoundary(source, to))
            return;
        const distance = Math.abs(rect.top - referenceY);
        if (distance < best) { best = distance; result = { from, to: from }; }
    };
    // An explicitly focused rendered heading (e.g. via the Outline) should
    // take precedence over the paragraph nearest the viewport's reading line.
    const focused = document.activeElement;
    if (focused instanceof HTMLElement && renderHost.contains(focused)) {
        const matching = projection.headingStructure?.items.filter(item => item.key === focused.dataset.documentNodeKey) ?? [];
        const item = matching.length === 1 ? matching[0] : null;
        if (item?.range && headingMatchesDisplay(projection.tree, item)) {
            consider(focused.getBoundingClientRect(), item.range.utf16From, item.range.utf16To);
            if (result) return result;
        }
    }
    return anchor ? { from: anchor.from, to: anchor.from } : null;
}
/** Only map exact, unique rendered main-source text, never generated or included text. */
function readingTextRuns(doc: LiveDocument, host: HTMLElement) {
    const runs = new Map<string, { node: Node; text: string; from: number; to: number; origin: Origin } | null>();
    const source = doc.session.source;
    for (const { node, text, origin } of projectionMappings) {
        if (!origin?.isMain) continue;
        const from = origin.utf16From, to = origin.utf16To;
        const key = `${from}:${to}`;
        const exact = Number.isSafeInteger(from) && Number.isSafeInteger(to) && to > from && text.trim() && origin.raw === text && sourceBoundary(source, from) && sourceBoundary(source, to) && source.slice(from, to) === text && host.contains(node);
        runs.set(key, !runs.has(key) && exact ? { node, text, from, to, origin } : null);
    }
    return runs;
}
function captureReadingReturn(doc: LiveDocument): ReadingReturnAnchor | null {
    if (renderedDocument !== doc || renderedMode !== "read" || doc.layout !== "continuous" || !doc.session.projectionCurrent || !sourceConsumersAvailable(doc) || flowProjection !== doc.session.projection || !renderHost || !flowScroll)
        return null;
    const viewport = flowScroll.getBoundingClientRect();
    const line = viewport.height / 3, range = document.createRange();
    let best = Infinity, anchor: ReadingReturnAnchor | null = null;
    for (const run of readingTextRuns(doc, renderHost).values()) {
        if (!run) continue;
        range.selectNodeContents(run.node);
        const rect = range.getBoundingClientRect(), top = rect.top - viewport.top;
        if (rect.width <= 0 || rect.height <= 0 || rect.bottom <= viewport.top || top >= viewport.height)
            continue;
        const distance = Math.abs(top - line);
        if (distance < best) {
            best = distance;
            anchor = { from: run.from, to: run.to, text: run.text, top };
        }
    }
    return anchor;
}
function restoreReadingReturn(doc: LiveDocument, scroller: HTMLElement, host: HTMLElement, projection: RenderOutput): void {
    const pending = doc.readingReturn;
    if (!pending) return;
    if (!pending.edited || pending.sessionId !== doc.session.opened.sessionId || pending.source !== doc.session.source) {
        doc.readingReturn = undefined;
        return;
    }
    requestAnimationFrame(() => {
        if (doc.readingReturn !== pending || current !== doc || doc.mode !== "read" || doc.layout !== "continuous" || flowScroll !== scroller || renderHost !== host || doc.session.projection !== projection || !doc.session.projectionCurrent || !sourceConsumersAvailable(doc))
            return;
        doc.readingReturn = undefined;
        const { from, to, text, top } = pending.anchor;
        const run = readingTextRuns(doc, host).get(`${from}:${to}`);
        if (run?.text !== text) return;
        const range = document.createRange();
        range.selectNodeContents(run.node);
        const rect = range.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;
        scroller.scrollTop += rect.top - scroller.getBoundingClientRect().top - top;
        doc.scroll.read = scroller.scrollTop;
    });
}
function renderDiagnostics(doc: LiveDocument): void {
    const projection = doc.session.projectionCurrent ? doc.session.projection : null;
    const serial = doc.session.serial, inputId = doc.session.inputId;
    workPanel.setProblems(doc.navigationKey, (projection?.diagnostics ?? []).map((diagnostic, index) => ({
        id: `${doc.navigationKey}:${index}`, severity: diagnostic.severity === "error" ? "error" : diagnostic.severity === "warning" ? "warning" : "info",
        title: engineDiagnosticUiText(diagnostic), detail: diagnostic.origin?.path,
        actions: [{ id: "source", label: uiMessage("shell.viewSource"), run: async () => {
            if (!documents.includes(doc) || doc.session.serial !== serial || doc.session.inputId !== inputId || !doc.session.projectionCurrent)
                throw new UiError(uiMessage("shell.closeBasisChanged"));
            if (current !== doc) {
                const outcome = await runLocalNavigation(attempt => selectDocument(attempt, doc));
                if (outcome.kind !== "adopted") throw new UiError(uiMessage("shell.closeBasisChanged"));
            }
            if (current !== doc) throw new UiError(uiMessage("shell.closeBasisChanged"));
            if (diagnostic.origin) await revealSource(diagnostic.origin); else await changeMode("source");
        } }],
    })));
}
async function changeMode(mode: ViewMode, shortcut = false, editHere?: { anchor: ReadingReturnAnchor; location: SourceSelection; valid(): boolean; visual: boolean }, rememberView = true): Promise<void> {
    const finishNativeActivity = libraryCloseActivity.begin();
    try {
        const doc = current;
        if (!doc || doc.editor.composing || editHere && !editHere.valid())
            return;
        const previous = doc.mode, generation = localNavigation.active;
        if (doc.writing.state.composing) {
            await doc.writing.deferUntilCompositionEnds(() => {
                if (current === doc && localNavigation.active === generation && doc.mode === previous)
                    return changeMode(mode, shortcut, editHere, rememberView);
            });
            return;
        }
        const projection = doc.session.projection, inputId = doc.session.inputId;
        const entersEditing = previous === "read" && mode !== "read";
        const anchor = entersEditing ? editHere?.anchor ?? captureReadingReturn(doc) : null;
        const location = entersEditing ? editHere?.location ?? readingEditLocation(doc, anchor) : null;
        if (mode !== "read")
            await doc.writing.settleForSessionChange();
        else
            await doc.writing.flush();
        if (current !== doc || localNavigation.active !== generation || doc.mode !== previous || doc.editor.composing || editHere && !editHere.valid())
            return;
        const contextCurrent = doc.session.projection === projection && doc.session.inputId === inputId && doc.session.projectionCurrent && sourceConsumersAvailable(doc);
        const target = contextCurrent && doc.editor.source === doc.session.source ? location : null;
        let visualGroups: VisualWritingGroups | undefined;
        let visualSelection = false;
        if (target && projection?.tree && (editHere?.visual || mode === "write")) {
            const map = doc.writing.map;
            if (map) {
                visualGroups = groupWritingRenderNodes(projection.tree, map, doc.session.source);
                const eligible = visualGroups.filter(({ region }) => {
                    const from = region.range.utf16From, to = region.range.utf16To;
                    return target.from >= from && target.to <= to &&
                        literalTextOffset(region.range.raw, region.text, target.from - from) !== null &&
                        literalTextOffset(region.range.raw, region.text, target.to - from) !== null;
                });
                visualSelection = eligible.length === 1;
                if (editHere?.visual && visualSelection)
                    mode = "write";
            }
        }
        if (entersEditing) {
            doc.readingReturn = anchor && contextCurrent
                ? { anchor, sessionId: doc.session.opened.sessionId, source: doc.session.source, edited: false } : undefined;
            if ((mode === "focus" || mode === "write") && flowScroll)
                doc.scroll[mode] = flowScroll.scrollTop;
        }
        if (mode === "read" && previous !== "read")
            doc.lastEditingMode = previous;
        doc.editor.clearReveal();
        doc.mode = mode;
        doc.queries.modeChanged();
        activeSourceOrigin = null;
        if (target && mode === "focus" && renderHost) {
            const runs = [...readingTextRuns(doc, renderHost).values()].filter(run => run && run.from <= target.from && target.to <= run.to);
            const run = runs.length === 1 ? runs[0] : null;
            if (run && doc.editor.reveal({ from: run.from, to: run.to, raw: run.text }, doc.session.source))
                activeSourceOrigin = run.origin;
        }
        if (target && mode === "write") {
            doc.editor.select(target.from, target.to, false);
            if (visualSelection)
                restoreVisualCaret(doc);
        }
        if (rememberView) localStorage.setItem("weftext-view", mode);
        renderContent(mode === "write" ? visualGroups : undefined);
        if (target && (mode === "focus" || mode === "source" || mode === "styled"))
            doc.editor.select(target.from, target.to, doc.editor.view.dom.isConnected);
        else if (shortcut && mode !== "read" && doc.editor.view.dom.isConnected)
            doc.editor.view.focus();
        else if (shortcut && mode === "read")
            content.querySelector<HTMLElement>(".read-edit-shortcut")?.focus({ preventScroll: true });
    } finally { finishNativeActivity(); }
}
async function revealLibrarySearchHit(range: LibrarySearchRange | undefined, mode: LibrarySearchRevealMode): Promise<void> {
    const doc = current;
    if (!doc) return;
    const { source, inputId } = doc.session, navigation = localNavigation.active;
    const stillCurrent = () => current === doc && localNavigation.active === navigation &&
        doc.session.inputId === inputId && doc.session.source === source && sourceConsumersAvailable(doc);
    const reading = mode === "read" || readOnlySource(doc) || (mode === "current" && doc.mode === "read");
    if (!reading) {
        if (!range) return;
        const editingMode = doc.mode === "styled" ? "styled" : "source";
        if (doc.mode !== editingMode) await changeMode(editingMode, false, undefined, mode === "edit");
        if (!stillCurrent() || doc.mode !== editingMode) throw new UiError(uiMessage("queryHit.changed"));
        doc.sourceScroll = undefined;
        doc.editor.select(range.from, range.to);
        return;
    }
    if (doc.mode !== "read") await changeMode("read", false, undefined, false);
    if (!range) return;
    if (stillCurrent() && doc.layout === "continuous" && !doc.session.projectionCurrent) await compile(doc);
    if (!stillCurrent() || doc.mode !== "read") throw new UiError(uiMessage("queryHit.changed"));
    const host = renderHost, scroller = flowScroll;
    const matches = doc.layout === "continuous" && doc.session.projectionCurrent && host?.isConnected && scroller
        ? [...readingTextRuns(doc, host).values()].filter(run => run && run.from <= range.from && range.to <= run.to)
        : [];
    const run = matches.length === 1 ? matches[0] : null;
    if (!run || !scroller) {
        toast(uiMessage("librarySearch.locationNotRendered"));
        return;
    }
    const selection = document.createRange();
    selection.setStart(run.node, range.from - run.from);
    selection.setEnd(run.node, range.to - run.from);
    window.getSelection()?.removeAllRanges();
    window.getSelection()?.addRange(selection);
    scroller.scrollTop += selection.getBoundingClientRect().top - scroller.getBoundingClientRect().top - scroller.clientHeight / 3;
    doc.scroll.read = scroller.scrollTop;
}
function revealSource(origin: Origin): void {
    if (!current || !origin.isMain || !current.session.projectionCurrent)
        return;
    const blocked = current.writing.sourceJumpBlocked;
    if (blocked) { toast(blocked); return; }
    current.queries.closeExpansion();
    if (current.mode !== "focus")
        current.mode = "source";
    else
        activeSourceOrigin = origin;
    if (current.mode === "focus") {
        const map = current.writing.map;
        const construct = map?.structures.filter(item => item.range.utf16From <= origin.utf16From && item.range.utf16To >= origin.utf16To).sort((a, b) => (a.range.to - a.range.from) - (b.range.to - b.range.from))[0]?.range;
        const slot = construct ?? { ...origin, writable: true };
        if (!current.editor.reveal({ from: slot.utf16From, to: slot.utf16To, raw: slot.raw }, current.session.source))
            return;
    }
    else
        current.editor.clearReveal();
    renderContent();
    current.editor.select(Math.min(origin.utf16From, current.session.source.length), Math.min(origin.utf16To, current.session.source.length));
}
function revealWritingSource(doc: LiveDocument, range: WritingRange): void {
    if (doc !== current)
        return;
    revealSource({ ...range, path: doc.session.path, syntaxKind: "structure", isMain: true });
}
function scheduleDraft(doc: LiveDocument): void { clearTimeout(doc.draftTimer); doc.draftTimer = setTimeout(() => { doc.draftTimer = undefined; void persistDraft(doc).catch(showError); }, 450); }
async function persistDraft(doc: LiveDocument, proposedSource?: string, baseId = doc.session.baseId): Promise<void> {
    const finishNativeActivity = libraryCloseActivity.begin();
    try {
        if (bodyCloseParticipant.frozen)
            throw new UiError(uiMessage("shell.closeRecoveryWriteFrozen"));
        clearTimeout(doc.draftTimer);
        doc.draftTimer = undefined;
        const source = proposedSource ?? doc.writing.recoverySource() ?? doc.session.source;
        const serial = doc.session.serial;
        const sessionId = doc.session.opened.sessionId;
        const inputRevision = doc.session.issueDraftRevision();
        const inputId = doc.session.inputId;
        const controlledWrite = boundedNativeAuthor ? { revision: inputRevision, state: "pending" as const } : undefined;
        if (controlledWrite) {
            doc.controlledDraftWrite = controlledWrite;
            if (doc === current) renderTopbar();
        }
        const request = doc.draftChain.catch(() => undefined).then(async () => libraryCloseActivity.run(async () => {

            const recovery = doc.session.recoveryContinuation;
            if (!doc.session.recoveryContinuationSettled && recovery?.sessionId === sessionId) {
                try { await api("/api/draft/resume", recovery); }
                catch (error) {
                    if (!(error instanceof ApiError) || !["draftChanged", "draftProducerActive", "draftProducerUnavailable"].includes(error.code)) throw error;
                }
                doc.session.recoveryContinuationSettled = true;
            }
            const ack = await api<{ ok: boolean; inputRevision: number; evidence: DraftEvidence }>("/api/draft", { sessionId, source, inputRevision, inputId, baseId });
            if (doc.session.opened.sessionId !== sessionId || !ack || ack.ok !== true || !["authorDraft","savedView"].includes(ack.evidence) || ack.inputRevision !== inputRevision) throw new UiError(uiMessage("shell.querySavedNewInputRetained"));
            doc.session.acknowledgeDraft(source, serial, inputRevision, inputId);
            await openedSessions.retireHandedOffWriters(doc);
            doc.draftFailure = null;
            if (controlledWrite && doc.controlledDraftWrite === controlledWrite)
                doc.controlledDraftWrite = { revision: inputRevision, state: ack.evidence };

        }));
        doc.draftChain = request;
        try {
            await request;
        }
        catch (error) {
            if (controlledWrite && doc.controlledDraftWrite === controlledWrite)
                doc.controlledDraftWrite = undefined;
            const failure = error instanceof ApiError && error.code === "tooLarge"
                ? new ApiError(error.code, uiMessage("shell.sourceSizeLimitExceeded"), error.diagnostics, error.details, error.causes)
                : error;
            doc.draftFailure = failure instanceof Error ? errorUiText(failure) : String(failure);
            throw failure;
        }
        finally {
            if (doc === current) {
                if (controlledWrite) renderTopbar();
                renderStatus();
            }
        }
    } finally { finishNativeActivity(); }
}
function scheduleRender(doc: LiveDocument, delay = 300): void {
    if (appleAuthor) return;
    doc.renderGeneration++;
    clearTimeout(doc.renderTimer);
    if (!sourceConsumersAvailable(doc)) {
        if (doc === current)
            refreshChrome();
        return;
    }
    doc.renderTimer = setTimeout(() => { doc.renderTimer = undefined; void compile(doc).catch(showError); }, delay);
}
async function compile(doc: LiveDocument): Promise<void> {
    const finishNativeActivity = libraryCloseActivity.begin();
    try {
        clearTimeout(doc.renderTimer);
        if (!sourceConsumersAvailable(doc))
            return;
        const source = doc.session.source;
        const serial = doc.session.serial;
        const generation = doc.renderGeneration;
        const sessionId = doc.session.opened.sessionId;
        const syntaxBasis = doc.editor.syntaxBasis();
        doc.rendering++;
        if (doc === current)
            renderStatus();
        if (doc === current && doc.layout === "paged")
            void pagedPreview?.render({ sessionId: doc.session.opened.sessionId, source, serial });
        try {
            const basis = { sessionId: doc.session.opened.sessionId, source, serial, inputId: doc.session.inputId };
            const outlineBasis: OutlineBasis = { ...basis, path: doc.session.path, root: doc.session.opened.root };
            const hadQueries = doc.queries.hasQueries;
            const [result, editorMap] = await Promise.all([
                api<RenderOutput>("/api/render", queryBasisWire(basis)),
                api<unknown>("/api/editor-map", queryBasisWire(basis)).then(value => decodeEditorMapResponse(value, basis.serial)),
                boundedNativeAuthor ? undefined : doc.queries.discover(basis),
            ]);
            if (!sourceConsumersAvailable(doc) || generation !== doc.renderGeneration || sessionId !== doc.session.opened.sessionId || doc.session.inputId !== basis.inputId)
                return;
            if (result.sourceInfo.notes?.sourceHash === editorMap.sourceHash)
                editorMap.notes = result.sourceInfo.notes;
            if (doc.session.acceptProjection(result)) {
                outlineProjections.set(result, outlineBasis);
                // Map observers consume the accepted projection as well as its source.
                // Publish it before notifying them so initial notes controls can enable.
                doc.writing.installMap(editorMap, source, serial);
                doc.editor.tokens(result.sourceInfo.syntaxTokens, doc.mode === "styled", syntaxBasis);
                if (doc === current) {
                    workspaceTools.refreshOutline();
                    if (doc.layout === "paged" && hadQueries !== doc.queries.hasQueries)
                        renderContent();
                    else
                        renderProjection(doc);
                    if (result.diagnostics.length)
                        renderDiagnostics(doc);
                    else
                        content.querySelector(".diagnostics")?.remove();
                }
            }
        }
        catch (error) {
            if (sourceConsumersAvailable(doc) && doc.session.serial === serial && generation === doc.renderGeneration && sessionId === doc.session.opened.sessionId) {
                doc.pendingFragment = undefined;
                doc.session.error = displayMessage("shell.previewFailed", { p0: uiDisplayParameter(error instanceof Error ? errorUiText(error) : String(error)) });
                if (doc === current)
                    toast(doc.session.error, true);
            }
        }
        finally {
            doc.rendering--;
            if (doc === current)
                refreshChrome();
        }
    } finally { finishNativeActivity(); }
}
async function flushLiteral(owner: LiveDocument | null = current): Promise<void> {
    const finishNativeActivity = libraryCloseActivity.begin();
    try {
        if (owner)
            await owner.writing.flush();
    } finally { finishNativeActivity(); }
}
async function chooseLibrary(): Promise<void> {
    const finishNativeActivity = libraryCloseActivity.begin();
    try {
        const path = await pathDialog("openLibrary");
        if (!path)
            return;
        const attempt = localNavigation.begin();
        if (current) {
            const guard = switchInputGuard(current);
            await guard.settle();
            attempt.guardInput(guard.unchanged);
        }
        if (!attempt.isCurrent()) return;
        let next: Inventory;
        try {
            next = await api<Inventory>("/api/library/open", { path });
        } catch (error) {
            if (attempt.isCurrent()) showError(error, uiMessage("shell.openLibraryFailed"));
            return;
        }
        if (!attempt.isCurrent()) return;
        workspaceTools.assertLibraryChange(next);
        setInventory(next);
        selectedFolder = null;
        collapsed.clear();
        query = "";
        renderSidebar();
        renderContent();
    } finally { finishNativeActivity(); }
}
async function creation<T extends OriginalFact>(route: string, payload: Record<string, unknown>, deliver: (receipt: T) => Promise<void>): Promise<T> {
    const finishNativeActivity = libraryCloseActivity.begin();
    try {
        if (pendingCreation && pendingCreation.route !== route) throw new UiError(uiMessage("shell.previousCreationUnconfirmedRetry"));
        const retry = pendingCreation !== null;
        const request = pendingCreation ?? { route, payload: { ...payload, operationId: operationId() }, receipt: undefined as OriginalFact | undefined };
        pendingCreation = request;
        try { const result = await submitOriginal<T>(api, request.route, request.payload, "newNode", retry); request.receipt = result; await deliver(result); pendingCreation = null; return await (result); }
        catch (error) { if (error instanceof TerminatedAttempt && !request.receipt) pendingCreation = null; else toast(uiMessage("shell.creationUnconfirmedRetrySameOperation"), true); throw error; }
    } finally { finishNativeActivity(); }
}
async function createLibrary(): Promise<void> {
    const finishNativeActivity = libraryCloseActivity.begin();
    try {
        if (pendingCreation) throw new UiError(uiMessage("shell.originalNoteCreationPending"));
        workspaceTools.assertLibraryDeparture();
        await openLibraryCreation({
            defaults: () => api("/api/library/create-defaults"), create: request => api("/api/library/create", request), delivery: operationId => api("/api/operations/status", { operationId }), deliver: async receipt => libraryCloseActivity.run(async () => {

                if (!receipt.library || receipt.library.workspaceId !== receipt.workspaceId || normalize(receipt.library.root) !== normalize(receipt.root) || receipt.rootNotePath && !receipt.rootDocument) throw new UiError(uiMessage("shell.libraryExactDeliveryPending"));
                workspaceTools.assertLibraryChange(receipt.library);
                workspaceTools.invalidateLibraryEnvironment(receipt.root);
                setInventory(receipt.library); query = ""; selectedFolder = null; renderSidebar(); renderContent();
                if (receipt.rootDocument) await acceptCreatedDocument(receipt.rootDocument, receipt.operationId);
                else await refreshInventory();
                toast(uiMessage("shell.libraryCreated"));

            }), inspect: operationId => api("/api/recovery/inspect", { operationId }), resolve: (operationId, action) => api("/api/recovery/resolve", { operationId, action }), cancel: request => api("/api/library/create-cancel", request)
        });
    } finally { finishNativeActivity(); }
}
async function openOutsideFile(): Promise<void> {
    const finishNativeActivity = libraryCloseActivity.begin();
    try {
        const path = await pathDialog("file");
        if (path)
            await openDocument(path);
    } finally { finishNativeActivity(); }
}
type Extraction = {
    doc: LiveDocument; snapshot: WritingSnapshot; range: WritingRange; section: boolean;
    workspaceId: string; root: string; parent: string; markup: string; name: string; applied: boolean;
};
let pendingExtraction: Extraction | undefined;
let extracting = false;
async function extractNote(doc: LiveDocument, heading?: WritingRange): Promise<void> {
    if (extracting) return;
    extracting = true;
    try {
        if (!pendingExtraction) {
            if (pendingCreation) throw new UiError(uiMessage("shell.originalNoteCreationPending"));
            const owner = inventory, workspaceId = owner?.workspaceId;
            const entry = owner?.entries.find(e => e.kind === "node" && e.identityStatus === "admitted" && e.nodeId === doc.session.opened.nodeId);
            if (current !== doc || !owner || !workspaceId || doc.session.opened.workspaceId !== workspaceId || !entry || !sourceConsumersAvailable(doc) || doc.mode === "read" || readOnlySource(doc))
                throw new UiError(uiMessage("everydayWriting.writableSessionRequired"));
            await doc.writing.prepareCommand();
            const snapshot = doc.writing.snapshot;
            const section = heading ?? (doc.editor.selection.from === doc.editor.selection.to ? doc.writing.structure("heading")?.range : undefined);
            const range = section ?? doc.writing.selectionRange();
            const preview = await doc.writing.previewIntent({ kind: "extractReference", range, section: !!section, target: "weftext-node://preview/preview", title: "…" });
            if (preview.patches.length !== 1 || !doc.writing.isSnapshotCurrent(snapshot)) throw new UiError(uiMessage("everydayWriting.menuBodyBasisChanged"));
            const markup = preview.patches[0].expected;
            const name = await modal<string>(uiMessage("writing.extractNote"), uiMessage("writing.extractHelp"), (form, close) => {
                const label = el("label", "field-label", uiMessage("shell.noteName")), input = el("input", "text-input");
                input.required = true; input.value = (section ? section.raw.replace(/^=+\s*/u, "") : "").trim();
                label.append(input); form.append(label, el("pre", "section-move-preview", markup));
                const controls = el("div", "modal-actions"), submit = el("button", "button-primary", uiMessage("writing.extractNote"));
                submit.type = "submit";
                controls.append(button(uiMessage("common.cancel"), () => close(null), "button-secondary"), submit); form.append(controls);
                form.onsubmit = event => { event.preventDefault(); if (input.value.trim()) close(input.value.trim()); };
            });
            if (!name) return;
            if (current !== doc || inventory?.workspaceId !== workspaceId || pendingCreation || !doc.writing.isSnapshotCurrent(snapshot))
                throw new UiError(uiMessage("everydayWriting.menuBodyBasisChanged"));
            pendingExtraction = { doc, snapshot, range, section: !!section, workspaceId, root: owner.root, parent: owner.entries.find(e => e.kind === "directory" && normalize(e.path) === normalize(entry.parentPath))?.parentPath ?? owner.root, markup, name, applied: false };
        }
        const job = pendingExtraction;
        await creation<OriginalFact & { document?: OpenedDocument }>("/api/note/create", { root: job.root, parent: job.parent, name: job.name, extractedMarkup: job.markup }, async receipt => {
            const opened = receipt.document;
            if (receipt.status !== "committed" || receipt.documentError || !opened?.nodeId || opened.workspaceId !== job.workspaceId)
                throw new UiError(uiMessage("shell.noteOriginalDeliveryPending"));
            try {
                workspaceTools.invalidateLibraryEnvironment(job.root);
                if (!job.applied) {
                    if (current === job.doc && !readOnlySource(job.doc) && job.doc.mode !== "read" && sourceConsumersAvailable(job.doc) && job.doc.writing.isSnapshotCurrent(job.snapshot) && opened.source.endsWith(job.markup + "\n")) {
                        await job.doc.writing.execute(() => {
                            if (current !== job.doc || !job.doc.writing.isSnapshotCurrent(job.snapshot)) throw new UiError(uiMessage("everydayWriting.menuBodyBasisChanged"));
                            return { kind: "extractReference", range: job.range, section: job.section, title: job.name, target: "weftext-node://" + opened.workspaceId + "/" + opened.nodeId };
                        });
                        job.applied = true; toast(uiMessage("writing.extractionComplete"));
                    } else toast(uiMessage("writing.extractionSourceChanged"), true);
                }
                if (inventory?.root === job.root) await refreshInventory();
            } finally { if (!openedSessions.owns(opened.sessionId)) await openedSessions.release(opened.sessionId); }
        });
        pendingExtraction = undefined;
    } catch (error) {
        if (!pendingCreation) pendingExtraction = undefined;
        throw error;
    } finally { extracting = false; }
}
async function createNote(): Promise<void> {
    if (pendingExtraction) return extractNote(pendingExtraction.doc);
    const finishNativeActivity = libraryCloseActivity.begin();
    try {
        if (!inventory) {
            await chooseLibrary();
            return;
        }
        if (!inventory.workspaceId) {
            toast(uiMessage("shell.ordinaryFolderCannotCreateNote"), true);
            return;
        }
        const owner = inventory, parent = selectedFolder ?? owner.root;
        const name = pendingCreation?.route === "/api/note/create" ? String(pendingCreation.payload.name) : await modal<string>(uiMessage("shell.newNote"), displayMessage("shell.saveToFolder", { p0: uiDisplayParameter(selectedFolder ?? inventory.root) }), (form, close) => {
            const label = el("label", "field-label", uiMessage("shell.noteName"));
            const input = el("input", "text-input");
            setUiAttr(input, "placeholder", uiMessage("shell.untitledNotePlaceholder"));
            input.required = true;
            label.append(input);
            form.append(label);
            form.append(el("p", "field-help", uiMessage("shell.noteNameDescription")));
            const actions = el("div", "modal-actions");
            actions.append(button(uiMessage("common.cancel"), () => close(null), "button-secondary"));
            const submit = el("button", "button-primary", uiMessage("shell.createAndOpen"));
            submit.type = "submit";
            actions.append(submit);
            form.append(actions);
            form.onsubmit = event => {
                event.preventDefault();
                if (input.value.trim())
                    close(input.value.trim());
            };
        });
        if (!name)
            return;
        if (pendingExtraction) throw new UiError(uiMessage("shell.originalNoteCreationPending"));
        if (!pendingCreation && (!inventory || inventory.workspaceId !== owner.workspaceId || inventory.root !== owner.root || (selectedFolder ?? inventory.root) !== parent))
            throw new UiError(uiMessage("shell.creationTargetChanged"));
        await prepareSwitch();
        if (!pendingCreation && (!inventory || inventory.workspaceId !== owner.workspaceId || inventory.root !== owner.root || (selectedFolder ?? inventory.root) !== parent))
            throw new UiError(uiMessage("shell.creationTargetChanged"));
        if (pendingExtraction) throw new UiError(uiMessage("shell.originalNoteCreationPending"));
        await creation<OriginalFact & { document?: OpenedDocument; documentError?: ApiErrorBody }>("/api/note/create", { root: owner.root, parent, name }, async receipt => libraryCloseActivity.run(async () => {

            if (receipt.status === "committed") workspaceTools.invalidateLibraryEnvironment(owner.root);
            if (receipt.status !== "committed" || !receipt.document || receipt.documentError) throw new UiError(joinUiText([uiMessage("shell.noteOriginalDeliveryPending"), receipt.documentError ? apiErrorUiText(receipt.documentError) : uiMessage("shell.checkOriginalOperationSentence")]));
            await acceptCreatedDocument(receipt.document, receipt.operationId);

        }));
    } finally { finishNativeActivity(); }
}
async function prepareSwitch(attempt?: NavigationAttempt): Promise<void> {
    const finishNativeActivity = libraryCloseActivity.begin();
    try {
        if (bodyCloseParticipant.frozen)
            throw new UiError(uiMessage("shell.closeDocumentSwitchFrozen"));
        captureNavigation();
        const owner = current;
        if (!owner) return;
        const guard = switchInputGuard(owner);
        await guard.settle();
        attempt?.guardInput(guard.unchanged);
        if (attempt && !attempt.isCurrent()) return;
        if (!guard.unchanged()) throw new UiError(uiMessage("editor.draftChangedOldProposal"));
        await persistDraft(owner);
        if (!attempt && !guard.unchanged()) throw new UiError(uiMessage("editor.draftChangedOldProposal"));
    } finally { finishNativeActivity(); }
}
async function openDocument(path: string, root?: string): Promise<boolean> {
    const outcome = await runLocalNavigation(attempt => navigatePath(attempt, path, root));
    return outcome.kind === "adopted";
}
async function navigatePath(attempt: NavigationAttempt, path: string, root?: string): Promise<LiveDocument | undefined> {
    if (!attempt.isCurrent()) return;
    const existing = documents.find(doc => normalize(doc.session.path) === normalize(path));
    if (existing && !existing.sourceTrashed) return selectDocument(attempt, existing);
    await prepareSwitch(attempt);
    if (!attempt.isCurrent()) return;
    const opened = attempt.track(await api<OpenedDocument>("/api/open", { path, root }));
    if (!attempt.isCurrent()) return;
    if (opened.kind === "managed" && documents.some(doc => doc.session.opened.nodeId === opened.nodeId && doc.session.opened.workspaceId === opened.workspaceId))
        return resolveNavigation(attempt, opened);
    return addDocument(opened);
}
function trashedSource(doc: LiveDocument): boolean { return doc.sourceTrashed || doc.session.opened.kind === "trash" || doc.session.opened.kind === "managedTrash"; }
function readOnlySource(doc: LiveDocument): boolean { return linuxControlledViewer || doc.session.opened.readOnly === true || doc.session.opened.kind === "trash" || doc.session.opened.kind === "managedTrash"; }
function addDocument(opened: OpenedDocument, activate = true): LiveDocument {
    if (bodyCloseParticipant.frozen)
        throw new UiError(uiMessage("shell.closeLateOpenFrozen"));
    workspaceTools.assertLibraryChange(inventory);
    const session = new DocumentSession(opened);
    let doc!: LiveDocument;
    const editor = new SourceEditor(session.source, (source, inputId, changes, previous) => {
        const pending = doc.readingReturn;
        if (pending) {
            const anchor = pending.sessionId === session.opened.sessionId && pending.source === session.source && pending.source === previous.toString() && doc.mode !== "read"
                ? mapReadingReturnAnchor(pending.anchor, changes, source) : null;
            doc.readingReturn = anchor ? { ...pending, anchor, source, edited: true } : undefined;
        }
        workspaceTools.observeLibrarySearchDraft(session.opened.sessionId, session.inputId, inputId, changes, source);
        session.edit(source, inputId);
        doc.queries.invalidate();
        readingSelection = null;
        workspaceTools.documentChanged();
        if (current === doc)
            pagedPreview?.invalidate();
        scheduleDraft(doc);
        scheduleRender(doc);
        if (current === doc)
            refreshChrome();
    }, () => {
        const save = boundedNativeAuthor && !boundedNativeSave
            ? doc.writing.deferUntilCompositionEnds(() => persistDraft(doc)) : saveDocument(doc);
        void save.catch(showError);
    }, undefined, session.inputId);
    editor.observe(event => {
        if (event.kind === "reveal" && !editor.revealed && doc?.mode === "focus") {
            activeSourceOrigin = null;
            doc.mode = "source";
            doc.queries.modeChanged();
            queueMicrotask(() => {
                if (current === doc)
                    renderContent();
            });
        }
        if (event.kind === "composition" && !event.composing && doc?.mode === "focus" && current === doc)
            queueMicrotask(() => {
                if (current === doc)
                    renderProjection(doc);
            });
    });
    const preference = localStorage.getItem("weftext-view");
    const mode = boundedNativeAuthor ? "source" : linuxControlledViewer ? "read" : modes.some(m => m.id === preference) ? preference as ViewMode : "styled";
    const writing = new WritingController({
        captureFocus: captureVisualFocus,
        actionAvailable: () => !bodyCloseParticipant.frozen && current === doc,
        refreshMap: basis => api<unknown>("/api/editor-map", basis).then(value => decodeEditorMapResponse(value, basis.serial)),
        editor, basis: () => ({ sessionId: session.opened.sessionId, source: session.source, serial: session.serial }),
        // A temporary consumer pause cannot revoke pending literal settlement.
        // Only the reviewed placement conflict blocks new native visual actions.
        editable: () => !bodyCloseParticipant.frozen && !sourceConsumerNeedsComparison(doc.session.opened, doc.comparisonTarget) && doc.mode !== "read" && !readOnlySource(doc),
        request: async request => {
            // A preceding edit can return the next map before the renderer has
            // registered that draft. Register the exact input before submitting
            // a follow-up command, without retrying the edit.
            if (!session.projectionCurrent) {
                const { sessionId, source, serial, sourceHash } = request;
                const generation = editor.generation;
                const map = decodeEditorMapResponse(await api("/api/editor-map", { sessionId, source, serial, sourceHash }), serial);
                if (!documents.includes(doc) || session.opened.sessionId !== sessionId || session.source !== source || session.serial !== serial
                    || editor.generation !== generation || map.sourceHash !== sourceHash || doc.mode === "read" || doc.sourceTrashed || readOnlySource(doc)
                    || bodyCloseParticipant.frozen || sourceConsumerNeedsComparison(session.opened, doc.comparisonTarget))
                    throw new UiError(uiMessage("editor.draftChangedOldProposal"));
            }
            return api("/api/edit", request);
        },
        onState: () => {
            if (!doc)
                return;
            doc.deferredProjection.flush(() => current === doc && renderHost ? projectionPresentation(doc) : undefined, () => doc.writing.retainInput || doc.editor.composing, () => renderProjection(doc));
            if (current === doc)
                refreshChrome();
        }, onError: showError,
        onPendingSource: source => { session.inputId = editor.markAuthorInput(); clearTimeout(doc.draftTimer); doc.draftTimer = setTimeout(() => { doc.draftTimer = undefined; void persistDraft(doc, source).catch(showError); }, 220); },
        onApplied: () => { scheduleDraft(doc); scheduleRender(doc, 100); },
    });
    const queries = new EmbeddedQueryController({
        queryResultScope: "local",
        preferenceIdentity: () => session.opened.nodeId && session.opened.workspaceId ? `weftext-node://${session.opened.workspaceId}/${session.opened.nodeId}` : null,
        catalog: async () => libraryCloseActivity.run(async () => {
            return await ((await api<{
                schema: import("./data-panel").DataSchema;
            }>("/api/data/schema", { root: session.opened.root })).schema);
        }),
        openDefinition: async (owner) => libraryCloseActivity.run(async () => {
            await openResolvedDocument(() => api<OpenedDocument>("/api/data/open", { root: session.opened.root, entityKey: owner, lifecycle: "live" }));
        }),
        basis: () => ({ sessionId: session.opened.sessionId, source: session.source, serial: session.serial, inputId: session.inputId }), mode: () => doc.mode,
        editable: () => !bodyCloseParticipant.frozen && sourceConsumersAvailable(doc) && current === doc && doc.mode !== "read" && !readOnlySource(doc) && !doc.sourceTrashed && !writing.state.composing,
        request: (path, basis) => {
            if (!sourceConsumersAvailable(doc))
                return Promise.reject(new UiError(uiMessage("shell.queryNoteLocationNeedsComparison")));
            return api(path, basis);
        }, runQuery: (path, basis, signal) => {
            if (!sourceConsumersAvailable(doc))
                return Promise.reject(new UiError(uiMessage("shell.queryNoteLocationNeedsComparison")));
            return queryApi(path, basis, signal);
        }, prepareEdit: () => writing.flush(), notify: toast, output: query => workspaceTools.openQueryOutput(query),
        apply: async (patches, basis, event) => libraryCloseActivity.run(async () => {

            if (current !== doc || doc.mode === "read" || readOnlySource(doc) || writing.state.composing || session.opened.sessionId !== basis.sessionId || session.serial !== basis.serial || session.source !== basis.source)
                throw new UiError(uiMessage("shell.queryProposalBasisChanged"));
            editor.applyPatches(basis.source, patches, undefined, event);
            scheduleDraft(doc);
            scheduleRender(doc, 0);

        }),
        reveal: (occurrence, host) => {
            if (current !== doc || doc.mode !== "focus" || readOnlySource(doc))
                return false;
            activeSourceOrigin = null;
            const range = occurrence.range;
            const revealed = editor.revealed;
            if (!(revealed?.from === range.utf16From && revealed.to === range.utf16To && revealed.raw === range.raw) && !editor.reveal({ from: range.utf16From, to: range.utf16To, raw: range.raw }, session.source))
                return false;
            editor.readOnly(false);
            editor.mount(host);
            return true;
        },
        closeReveal: () => editor.clearReveal(),
        openOwner: async (origin) => libraryCloseActivity.run(async () => {

            if (origin.isMain)
                return;
            await openDocument(origin.path, session.opened.root);

        }),
        newBoardTask: (status, valid) => libraryCloseActivity.run(async () => {
            const lib = inventory;
            if (!valid() || current !== doc || !lib?.workspaceId || lib.workspaceId !== session.opened.workspaceId)
                throw new UiError(uiMessage("queryEdit.documentIdentityMismatch"));
            const parent = lib.entries.find(entry => entry.kind === "node" && entry.identityStatus === "admitted" && entry.nodeId === session.opened.nodeId)?.parentPath;
            if (!parent) throw new UiError(uiMessage("queryEdit.documentIdentityMismatch"));
            await workspaceTools.showBoardCapture(lib.root, parent, status, async (created, operation) => {
                const note = created as OpenedDocument;
                if (note.workspaceId !== lib.workspaceId || normalize(note.root) !== normalize(lib.root))
                    throw new UiError(uiMessage("shell.creationTargetChanged"));
                await acceptCreatedDocument(note, operation, false);
                doc.queries.runInputsChanged();
            });
        }),
        peekRow: (row, plan, result, valid, field, navigation) => libraryCloseActivity.run(async () => {
            const root = session.opened.root;
            if (!valid() || current !== doc || !row.entityKey || !inventory || normalize(inventory.root) !== normalize(root))
                throw new UiError(uiMessage("queryEdit.documentIdentityMismatch"));
            return await withBackgroundNote(root, row.entityKey, () => current === doc && valid(), async (target, available) => {
                const schema = await api<SchemaRead>("/api/data/schema", { root });
                if (!valid() || !available()) throw new UiError(uiMessage("queryEdit.documentIdentityMismatch"));
                const editable = () => doc.mode !== "read" && !readOnlySource(doc) && !doc.sourceTrashed;
                return await showProjectRow(row, plan, result, schema, {
                    request: api, available, writable: editable,
                    basis: () => ({ sessionId: target.session.opened.sessionId, source: target.session.source, serial: target.session.serial,
                        inputId: target.session.inputId, baseId: target.session.baseId }),
                    apply: async patch => {
                        if (!available() || !editable()) throw new UiError(uiMessage("shell.oldEditCannotApply"));
                        target.editor.apply(patch.from, patch.to, patch.text);
                        await persistDraft(target);
                        renderTabs();
                    },
                    save: () => saveDocument(target), dirty: () => target.session.dirty, open: () => activateDocument(target),
                }, valid, field, navigation);
            });
        }),
        openRow: async (row, plan) => libraryCloseActivity.run(async () => {

            const lifecycle = row.lifecycle ?? (plan?.advanced?.call || plan?.advanced?.related || plan?.advanced?.unionAll || plan?.advanced?.from ? null : plan?.scope.lifecycle);
            if (!lifecycle || !row.path)
                throw new UiError(uiMessage("shell.queryRowExactNavigationMissing"));
            if (row.entityKey)
                await openResolvedDocument(() => api<OpenedDocument>("/api/data/open", { root: session.opened.root, entityKey: row.entityKey, lifecycle, ...(lifecycle === "trash" ? { revision: row.revision } : {}) }));
            else if (lifecycle === "live")
                await openDocument(row.path, session.opened.root);
            else
                throw new UiError(uiMessage("shell.recycleResultIdentityMissing"));

        }),
    });
    const authoringAssets = new AuthoringAssetsAdapter({ request: api, prefix: "/api/editor/endnotes-module", context: () => doc && current === doc && sourceConsumersAvailable(doc) && !readOnlySource(doc) && !doc.sourceTrashed && doc.mode !== "read" ? { sessionId: doc.session.opened.sessionId, audience: localPersonalAudience(), root: doc.session.opened.root } : null, committed: context => {
            if (context.root)
                workspaceTools.invalidateLibraryEnvironment(context.root);
        }, changed: async () => libraryCloseActivity.run(async () => {
            doc.session.projection = null; doc.renderGeneration++; doc.queries.invalidate(); await compile(doc);
        }) });
    doc = { navigationKey: opened.sessionId, session, editor, writing, queries, mode, lastEditingMode: mode === "read" ? "source" : mode, authoringAssets, draftChain: Promise.resolve(), draftFailure: null, rendering: 0, renderGeneration: 0, scroll: {}, layout: "continuous", deferredProjection: new DeferredPaint() };
    if (!boundedNativeAuthor)
        installWritingContext(editor, writing, () => current === doc && !bodyCloseParticipant.frozen && !readOnlySource(doc) && sourceConsumersAvailable(doc) && doc.mode !== "read",
            text => toast(text, true), insertEverydayQuery, async () => workspaceTools.annotateSelection(), () => libraryCloseActivity.run(() => extractNote(doc)));

    workspaceTools.assertLibraryChange(inventory);
    documents.push(doc);
    if (activate) {
        current = doc;
        activeSourceOrigin = null;
        renderSidebar();
        renderContent();
        if (!boundedNativeAuthor) void workspaceTools.selectedDocumentChanged().catch(showError);
        scheduleRender(doc, 0);
        if (session.recovered) toast(uiMessage("shell.lastUnsavedDraftRecovered"));
    } else renderTabs();
    return doc;
}
async function activateDocument(doc: LiveDocument): Promise<void> {
    await runLocalNavigation(attempt => selectDocument(attempt, doc));
}
function selectDocument(attempt: NavigationAttempt, doc: LiveDocument): Promise<LiveDocument | undefined> {
    const initialQuery = query;
    return selectLocalDocument(attempt, doc, {
        alive: target => documents.includes(target),
        current: () => current,
        inventory: () => inventory,
        saved: target => navigationContexts.get(target),
        assertLibraryChange: next => workspaceTools.assertLibraryChange(next),
        prepare: () => prepareSwitch(attempt),
        request: api,
        readOnly: readOnlySource,
        resolveNavigation,
        setComparison: (target, opened) => openedSessions.setComparison(target, opened),
        persistDraft,
        publish: (target, saved) => {
            if (flowScroll && flowProjection && current)
                current.scroll[current.mode] = flowScroll.scrollTop;
            if (saved) navigationContexts.set(target, saved);
            current = target;
            restoreNavigation(target, query !== initialQuery || document.activeElement?.id === "library-search");
            if (target.mode === "write")
                restoreVisualCaret(target);
            activeSourceOrigin = null;
            renderSidebar();
            renderContent();
            void workspaceTools.selectedDocumentChanged().catch(showError);
            if (saved) {
                const tree = sidebar.querySelector(".file-tree");
                if (tree) tree.scrollTop = saved.scroll;
            }
            if (!target.session.projectionCurrent)
                scheduleRender(target, 0);
        },
    });
}
async function saveDocument(doc: LiveDocument, path?: string): Promise<void> {
    if (boundedNativeAuthor && (!boundedNativeSave || doc !== current || path !== undefined)) return;
    const finishNativeActivity = libraryCloseActivity.begin();
    try {
        if (bodyCloseParticipant.frozen)
            throw new UiError(uiMessage("shell.closeSaveFrozen"));
        if (historyPanel.hasPending(historyContext(doc))) { toast(uiMessage("shell.historyRestoreBeforeSave"), true); return; }
        if (doc.session.savePending)
            return;
        if ((trashedSource(doc) || readOnlySource(doc)) && !path) {
            toast(trashedSource(doc) ? uiMessage("shell.noteRecycledRestoreOrSaveAs") : uiMessage("shell.fileReadOnlyCannotOverwrite"), true);
            return;
        }
        if (doc.writing.state.composing) {
            await doc.writing.deferUntilCompositionEnds(() => saveDocument(doc, path));
            return;
        }
        doc.session.savePending = true;
        refreshChrome();
        try {
            if (!pendingSave(doc)) {
                await flushLiteral(doc);
                await persistDraft(doc);
            }
        }
        catch (error) {
            doc.session.savePending = false;
            refreshChrome();
            throw error;
        }
        if (doc.session.opened.recoveredDraftConflict && !path) {
            doc.session.savePending = false;
            refreshChrome();
            if (boundedNativeAuthor) throw new ApiError("draftConflict", uiMessage("shell.recoveredDraftDiskConflict"));
            await showDraftComparison(doc);
            return;
        }
        let reservedOperation: string | null = null;
        let querySaveNotice = false;
        if (!pendingSave(doc) && !path && doc.session.opened.nodeId && doc.session.source.includes('"weftext.query"')) {
            const source = doc.session.source, serial = doc.session.serial;
            try {
                const pending = await api<{
                    operationId: string | null;
                    queryState?: string;
                }>("/api/query/definition/pending", { sessionId: doc.session.opened.sessionId, source, serial });
                reservedOperation = pending.operationId;
                querySaveNotice = ["unparsed", "unadmitted", "multiplePending"].includes(pending.queryState ?? "");
            }
            catch (error) {
                doc.session.savePending = false;
                refreshChrome();
                throw error;
            }
            if (doc.session.source !== source || doc.session.serial !== serial) {
                doc.session.savePending = false;
                if (boundedNativeAuthor) refreshChrome();
                throw new UiError(uiMessage("shell.saveQueryReservationInputChanged"));
            }
        }
        const retry = pendingSave(doc) !== undefined;
        // Freeze an ACKed source/revision together. Newer Y gets another cut.
        if (!retry && doc.session.acknowledgedInputRevision === null) {
            doc.session.savePending = false;
            refreshChrome();
            throw new UiError(uiMessage("shell.saveQueryReservationInputChanged"));
        }
        const request: NonNullable<LiveDocument["lastSave"]> = pendingSave(doc) ?? { source: doc.session.source, sourcePath: doc.session.path, baseId: doc.session.baseId, operationId: reservedOperation ?? appleAuthor?.operationId ?? operationId(), sessionId: doc.session.opened.sessionId, path, inputRevision: doc.session.acknowledgedInputRevision!, inputId: doc.session.inputId };
        doc.lastSave = request;
        doc.session.savePending = true;
        refreshChrome();
        let receiptReceived = false;
        const unadopted = new Set<string>();
        try {
            const payload = request.path
                ? { sessionId: request.sessionId, path: request.path, source: request.source, operationId: request.operationId, inputRevision: request.inputRevision }
                : { sessionId: request.sessionId, baseId: request.baseId, source: request.source, operationId: request.operationId, inputRevision: request.inputRevision };
            const receipt = fileSaveReceipt(await submitOriginal(api, request.path ? "/api/save-as" : "/api/save", payload, request.path ? "saveAs" : "save", retry), request);
            if (!originalCommitted(receipt)) throw new ApiError(receipt.status, uiMessage("shell.saveUnconfirmedDraftRetained"));
            receiptReceived = true;
            request.receipt = receipt;
            if (receipt.document && !boundedNativeAuthor) unadopted.add(receipt.document.sessionId);
            if (doc.lastSave !== request || doc.session.opened.sessionId !== (request.deliverySessionId ?? request.sessionId)) {
                doc.lastSave = request;
                throw new ApiError("committedDeliveryPending", uiMessage("shell.commitSessionChangedAwaitOriginalResult"));
            }
            if (receipt.recoveryIssue)
                toast(uiMessage("shell.savedRecoveryUpdateUnavailable"), true);
            if (boundedNativeAuthor) {
                if (receipt.documentError) throw new UiError(apiErrorUiText(receipt.documentError));
            } else if (request.path) {
                workspaceTools.invalidateLibraryEnvironment(doc.session.opened.root);
            } else {
                workspaceTools.noteSaved(doc.session.opened.root, { sessionId: request.sessionId, source: request.source });
            }
            let delivered = receipt.document;
            // Status can supply an independent comparison. A known adopted
            // writer must be freshly qualified under its original Session.
            if (!boundedNativeAuthor && (!request.path || request.deliverySessionId) && delivered?.sessionId !== doc.session.opened.sessionId) {
                const prior = doc.session.opened;
                try {
                    const original = await api<OpenedDocument>("/api/open", { sessionId: prior.sessionId });
                    unadopted.add(original.sessionId);
                    if (doc.session.opened !== prior || !documents.includes(doc) || original.sessionId !== prior.sessionId || original.source !== request.source || original.recoveredDraftConflict)
                        throw new UiError(uiMessage("shell.savedBasisChangedCheckDisk"));
                    delivered = original;
                } catch (error) {
                    if (delivered) { openedSessions.setComparison(doc, delivered); doc.externalSource = delivered.source; }
                    throw error;
                }
            }
            if (request.path) {
                // The original physical creation must deliver its actual fresh Core Session.
                const opened = delivered;
                if (!opened || receipt.documentError || receipt.documentSourceMatchesCommit !== true || opened.path !== receipt.path || !canRebindSaveAs(request.source, opened)) {
                    if (opened) { openedSessions.setComparison(doc, opened); doc.externalSource = opened.source; }
                    throw new UiError(uiMessage("shell.saveAsOriginalPhysicalDeliveryPending"));
                }
                await doc.writing.settleForSessionChange();
                if (doc.session.opened.sessionId !== (request.deliverySessionId ?? request.sessionId)) throw new UiError(uiMessage("shell.saveAsDeliverySessionChanged"));
                const installView = doc.session.opened.sessionId !== opened.sessionId && doc.session.inputId === request.inputId && doc.session.source === request.source && opened.recoveredDraft == null;
                if (doc.session.opened.sessionId !== opened.sessionId) (doc.retiringSessions ??= new Set()).add(doc.session.opened.sessionId);
                doc.session.opened = opened;
                if (installView && opened.viewInputId) { doc.session.inputId = opened.viewInputId; doc.editor.authorInputId = opened.viewInputId; }
                request.deliverySessionId = opened.sessionId;
                doc.editor.clearTokens();
                doc.session.acknowledgeSave(request.source, opened.baseId, opened.path);
                doc.session.projection = null;
                scheduleRender(doc, 0);
            }
            else {
                if (delivered) await doc.writing.settleForSessionChange();
                if (!delivered || receipt.documentError || receipt.documentSourceMatchesCommit !== true || !rebindCommittedSave(doc.session, { ...request, sessionId: request.deliverySessionId ?? request.sessionId }, delivered)) {
                    if (delivered && !boundedNativeAuthor) {
                        doc.externalSource = delivered.source;
                        openedSessions.setComparison(doc, delivered);
                    }
                    throw new ApiError("committedDeliveryPending", uiMessage("shell.savedBasisChangedCheckDisk"));
                }
                request.deliverySessionId = delivered.sessionId;
                doc.editor.clearTokens();
                doc.session.projection = null;
                scheduleRender(doc, 0);
            }
            await persistDraft(doc);
            await openedSessions.retireHandedOffWriters(doc);
            if (!boundedNativeAuthor && inventory) {
                const next = await api<Inventory>("/api/library/open", { path: inventory.root });
                workspaceTools.assertLibraryChange(next);
                setInventory(next);
                renderSidebar();
            }
            if (doc.lastSave !== request || doc.session.opened.sessionId !== (request.deliverySessionId ?? request.sessionId)) {
                doc.lastSave = request;
                throw new UiError(uiMessage("shell.laterDeliverySessionChanged"));
            }
            doc.saveAsChangedTarget = undefined;
            doc.lastSave = undefined;
            // The new target's input is durable and owns this editor now.
            // Retire the old handle while retaining its original Draft/facts.
            await openedSessions.retireHandedOffWriters(doc);
            if (doc === current) { renderSidebar(); refreshChrome(); }
            if (!boundedNativeAuthor && doc.session.opened.kind === "managed" && doc.session.opened.workspaceId && doc.session.opened.nodeId)
                libraryResume.remember(doc.session.opened.workspaceId, doc.session.opened.nodeId, "saved");
            toast(doc.session.dirty ? uiMessage("shell.savedLaterInputInDraft") : uiMessage("shell.savedSentence"), false);
            if (querySaveNotice) toast(uiMessage("shell.savedQueriesNotRunnable"), true);
        }
        catch (error) {
            const failure = fileSaveFailure(error, receiptReceived, !!doc.lastSave);
            if (failure.clearAttempt)
                doc.lastSave = undefined;
            const deliveryError = boundedNativeAuthor && doc.lastSave?.receipt?.documentError;
            doc.session.error = deliveryError ? apiErrorUiText(deliveryError) : failure.error;
            if (error instanceof ApiError && error.currentSource != null)
                doc.externalSource = error.currentSource;
            if (doc === current)
                renderContent();
            throw error;
        }
        finally {
            openedSessions.retireUnowned(...unadopted);
            doc.session.savePending = false;
            if (doc === current) { if (request.path || retry) renderContent(); else refreshChrome(); }
        }
    } finally { finishNativeActivity(); }
}
async function saveAs(): Promise<void> {
    const finishNativeActivity = libraryCloseActivity.begin();
    try {
        const owner = current;
        if (!owner) return;
        const originalSession = owner.session.opened.sessionId;
        let selected: { owner: LiveDocument; path: string } | null;
        try {
            selected = await originalSaveAsSelection(owner, originalSession,
                () => pathDialog("saveAs"),
                () => ({ owner: current, session: owner.session.opened.sessionId, active: documents.includes(owner) }));
        } catch {
            throw new UiError(uiMessage("shell.saveAsDeliverySessionChanged"));
        }
        if (selected) await saveDocument(selected.owner, selected.path);
    } finally { finishNativeActivity(); }
}
async function inspectSaveAsDelivery(operationId: string): Promise<void> {
    const finishNativeActivity = libraryCloseActivity.begin();
    try {
        const fact = await api<Receipt & OriginalFact>("/api/operations/status", { operationId });
        if (fact.operationId !== operationId || fact.status !== "committed") throw new UiError(uiMessage("shell.originalCommitReadUnavailable"));
        await modal<void>(uiMessage("shell.originalSaveAsFactTitle"), uiMessage("shell.originalSaveAsFactHelp"), (form, close) => {
            form.append(el("pre", "", JSON.stringify({ operationId: fact.operationId, status: fact.status, path: fact.path, baseId: fact.baseId, documentError: fact.documentError }, null, 2)), button(uiMessage("common.close"), () => close(), "button-primary"));
        });
    } finally { finishNativeActivity(); }
}
async function endSaveAsDelivery(doc: LiveDocument, request: NonNullable<LiveDocument["lastSave"]>): Promise<void> {
    const finishNativeActivity = libraryCloseActivity.begin();
    try {
        if (doc.session.savePending || doc.lastSave !== request || !request.path || !request.receipt || !["saved", "committed"].includes(request.receipt.status)) throw new UiError(uiMessage("shell.confirmedSaveAsRequiredToEnd"));
        await doc.writing.settleForSessionChange(); await persistDraft(doc);
        if (doc.lastSave !== request || doc.session.savePending) throw new UiError(uiMessage("shell.saveStateChangedOriginalRetained"));
        request.deliveryEnded = true; doc.session.error = null; openedSessions.setComparison(doc, undefined); doc.externalSource = undefined;
        if (doc === current) renderContent();
        toast(uiMessage("shell.saveAsDeliveryEndedNotice"));
    } finally { finishNativeActivity(); }
}

async function showDraftComparison(doc = current): Promise<void> {
    const finishNativeActivity = libraryCloseActivity.begin();
    let received: OpenedDocument | undefined;
    try {
        if (!doc)
            return;
        await doc.writing.settleForSessionChange();
        await persistDraft(doc);
        scheduleRender(doc, 0);
        const target = doc.comparisonTarget ?? doc.session.opened;
        const fresh = target.nodeId && target.workspaceId && target.kind === "managed"
            ? await api<OpenedDocument>("/api/data/open", { root: target.root, entityKey: `weftext-node://${target.workspaceId}/${target.nodeId}` })
            : await api<OpenedDocument>("/api/open", { path: target.path, root: target.root });
        received = fresh;
        await doc.writing.settleForSessionChange();
        const initialMergeSource = doc.session.source;
        const confirmed = { sessionId: doc.session.opened.sessionId, source: doc.session.source, serial: doc.session.serial, inputId: doc.session.inputId, generation: doc.editor.generation };
        const result = await modal<{
            action: "discardRecovered" | "mergeRecovered";
            source: string;
        }>(uiMessage("shell.compareDraftAndDisk"), uiMessage("shell.compareDraftAndDiskDescription"), (form, close) => {
            const columns = el("div", "comparison");
            for (const [label, source] of [[uiMessage("shell.draftOriginalVersion"), doc.session.opened.recoveredDraftBaseSource ?? doc.session.baseSource], [uiMessage("shell.currentDiskContent"), fresh.source]] as const) {
                const pane = el("label", "field-label", label);
                const text = el("textarea", "text-input comparison-source");
                text.readOnly = true;
                text.value = source;
                text.rows = 10;
                pane.append(text);
                columns.append(pane);
            }
            const fullSources = el("details", "recovery-member");
            fullSources.append(el("summary", "", uiMessage("reviewChange.sources")), columns);
            form.append(fullSources);
            const variants = [...(doc.session.opened.recoveredDraftVariants ?? []), ...(fresh.recoveredDraftVariants ?? [])];
            for (const candidate of [doc.session.opened, fresh]) {
                if (candidate.recoveredDraft != null && candidate.recoveredDraft !== initialMergeSource)
                    variants.push({ path: candidate.path, baseSource: candidate.recoveredDraftBaseSource ?? candidate.source, source: candidate.recoveredDraft, baseKnown: candidate.recoveredDraftBaseSource != null });
            }
            for (const variant of uniqueRetainedDrafts(variants)) {
                const details = el("details", "recovery-member");
                details.open = true;
                details.append(el("summary", "", displayMessage("shell.anotherRetainedDraft", { p0: uiDisplayParameter(variant.path) })));
                const draft = el("textarea", "text-input comparison-source");
                draft.readOnly = true;
                draft.rows = 8;
                draft.value = variant.source;
                setUiAttr(draft, "aria-label", displayMessage("shell.retainedDraft", { p0: uiDisplayParameter(variant.path) }));
                details.append(draft);
                if (variant.baseKnown) {
                    const base = el("textarea", "text-input comparison-source");
                    base.readOnly = true;
                    base.rows = 5;
                    base.value = variant.baseSource;
                    setUiAttr(base, "aria-label", displayMessage("shell.draftOriginalVersionPath", { p0: uiDisplayParameter(variant.path) }));
                    details.append(el("p", "field-help", uiMessage("shell.thisDraftOriginalVersion")), base);
                }
                else
                    details.append(el("p", "field-help", uiMessage("shell.draftOriginalVersionUnconfirmed")));
                form.append(details);
            }
            const mergeLabel = el("label", "field-label", uiMessage("shell.mergedDraftEditable"));
            const merged = el("textarea", "text-input comparison-source");
            merged.value = initialMergeSource;
            merged.rows = 10;
            let chosenSource = initialMergeSource;
            const manual = el("p", "field-help", uiMessage("reviewChange.manual"));
            manual.hidden = true;
            const comparison = compareSourceChanges(initialMergeSource, fresh.source, uiMessage("history.currentDraftChoice"), uiMessage("shell.currentDiskContent"), source => {
                chosenSource = source;
                merged.value = source;
            });
            merged.addEventListener("input", () => {
                const same = textareaSourceDraft(chosenSource, merged.value) === chosenSource;
                comparison.setEditable(same);
                manual.hidden = same;
            });
            form.prepend(comparison.element);
            mergeLabel.append(manual);
            mergeLabel.append(merged);
            form.append(mergeLabel);
            const actions = el("div", "modal-actions");
            actions.append(button(uiMessage("shell.closeKeepDraft"), () => close(null), "button-secondary"), button(uiMessage("shell.useDiskVersion"), () => close({ action: "discardRecovered", source: fresh.source }), "button-secondary"), button(uiMessage("shell.applyMergedDraft"), () => close({ action: "mergeRecovered", source: textareaSourceDraft(chosenSource, merged.value) }), "button-primary"));
            form.append(actions);
        });
        if (!result) {
            if (doc === current)
                renderContent();
            return;
        }
        await api("/api/draft/resolve", { sessionId: fresh.sessionId, action: result.action, source: result.action === "mergeRecovered" ? result.source : undefined });
        await doc.writing.settleForSessionChange();
        if (doc.session.opened.sessionId !== confirmed.sessionId || doc.session.source !== confirmed.source || doc.session.serial !== confirmed.serial || doc.session.inputId !== confirmed.inputId || doc.editor.generation !== confirmed.generation) {
            doc.session.opened.recoveredDraftVariants = [...(doc.session.opened.recoveredDraftVariants ?? []), { path: fresh.path, baseSource: fresh.source, source: result.source, baseKnown: true }];
            openedSessions.setComparison(doc, fresh);
            await persistDraft(doc);
            doc.session.error = uiMessage("shell.mergeConfirmationNewInput");
            if (doc === current)
                renderContent();
            return;
        }
        fresh.recoveredDraftConflict = false;
        fresh.recoveredDraft = null;
        const installDiskView = result.action === "discardRecovered" && doc.session.opened.sessionId !== fresh.sessionId;
        if (doc.session.opened.sessionId !== fresh.sessionId) (doc.retiringSessions ??= new Set()).add(doc.session.opened.sessionId);
        doc.session.opened = fresh;
        doc.editor.clearTokens();
        doc.sourceTrashed = fresh.kind === "managedTrash";
        doc.session.acknowledgeSave(fresh.source, fresh.baseId, fresh.path);
        doc.session.projection = null;
        doc.externalSource = undefined;
        doc.lastSave = undefined;
        doc.editor.apply(0, doc.editor.source.length, result.source);
        if (installDiskView && fresh.viewInputId) { doc.session.inputId = fresh.viewInputId; doc.editor.authorInputId = fresh.viewInputId; }
        await persistDraft(doc);
        await openedSessions.retireHandedOffWriters(doc);
        openedSessions.setComparison(doc, undefined);
        workspaceTools.documentChanged();
        scheduleRender(doc, 0);
        renderContent();
        toast(result.action === "discardRecovered" ? uiMessage("shell.diskVersionAppliedRecoveryKept") : uiMessage("shell.explicitMergeApplied"));
    } finally { openedSessions.retireUnowned(received?.sessionId); finishNativeActivity(); }
}
function recoveryStateText(state: string): UiText {
    const labels: Record<string, UiText> = {
        before: uiMessage("shell.recoveryCompleteBefore"),
        knownBefore: uiMessage("shell.recoveryCompleteBefore"),
        after: uiMessage("shell.recoveryCompletePlanned"),
        knownAfter: uiMessage("shell.recoveryCompletePlanned"),
        knownIntermediate: uiMessage("shell.recoveryConfirmedIntermediate"),
        mixedKnown: uiMessage("shell.recoveryPartialAllFilesConfirmed"),
        thirdState: uiMessage("shell.recoveryOtherChanges"),
        unavailable: uiMessage("shell.recoveryUnreadable"),
        prepared: uiMessage("shell.recoveryStatusPrepared"),
        committed: uiMessage("shell.recoveryStatusCommitted"),
        resolved: uiMessage("shell.recoveryStatusResolved"),
        pending: uiMessage("shell.recoveryStatusReview"),
    };
    return Object.hasOwn(labels, state) ? labels[state] : uiMessage("shell.recoveryStatusReview");
}
function appendRecoveryDescription(container: HTMLElement, description: RecoveryInfo["description"]): void {
    container.append(el("p", "field-help", description.explanation));
    if (!description.diagnostics.length && !description.causes.length && !description.details)
        return;
    const details = el("details", "recovery-member");
    details.append(el("summary", "", uiMessage("common.originalDiagnostic")),
        el("p", "field-help", coreDescriptionUiText(description)));
    container.append(details);
}
async function showRecovery(): Promise<void> {
    const finishNativeActivity = libraryCloseActivity.begin();
    try {
        const result = await api<RecoveryInfo[] | {
            recoveries: RecoveryInfo[];
        }>("/api/recovery");
        recoveries = Array.isArray(result) ? result : result.recoveries;
        await modal<void>(uiMessage("shell.recoveryRecords"), uiMessage("shell.recoveryRecordsDescription"), (form, close) => {
            const notes = el("section");
            noteInputRecovery.render(notes, localPersonalAudience());
            form.append(notes);
            if (!recoveries.length)
                form.append(el("p", "recovery-empty", uiMessage("shell.noPendingFileOperations")));
            for (const record of recoveries) {
                const item = el("div", "recovery-item");
                item.append(el("strong", "", record.path));
                appendRecoveryDescription(item, record.description);
                item.append(el("span", "", recoveryStateText(record.status)));
                const inspect = button(uiMessage("shell.compareAndResolve"), async () => libraryCloseActivity.run(async () => {
                    await inspectRecovery(record.operationId); setUiText(inspect, uiMessage("shell.viewAgain"));
                }), "button-secondary compact");
                item.append(inspect);
                form.append(item);
            }
            form.append(button(uiMessage("common.close"), () => close(null), "button-primary"));
        });
    } finally { finishNativeActivity(); }
}
async function inspectRecovery(id: string): Promise<void> {
    const finishNativeActivity = libraryCloseActivity.begin();
    try {
        const record = await api<RecoveryInfo>("/api/recovery/inspect", { operationId: id });
        const decision = await modal<string>(uiMessage("shell.inspectFileRecovery"), uiMessage("shell.inspectFileRecoveryDescription"), (form, close) => {
            form.append(el("p", "field-help", record.path));
            appendRecoveryDescription(form, record.description);
            if (record.coherence)
                form.append(el("p", "field-help", recoveryStateText(record.coherence)));
            if (record.members?.length) {
                for (const member of record.members) {
                    const details = el("details", "recovery-member");
                    details.open = true;
                    details.append(el("summary", "", () => `${uiTextValue(member.path)}${uiTextValue(member.targetPath ? ` → ${member.targetPath}` : "")} · ${uiTextValue(recoveryStateText(member.state))}`));
                    const columns = el("div", "comparison recovery-comparison");
                    for (const [label, image] of [[uiMessage("shell.preOperationContent"), member.before], [uiMessage("shell.plannedContent"), member.after], [uiMessage("shell.currentContent"), member.current]] as const) {
                        const pane = el("div", "field-label");
                        pane.append(el("strong", "", label));
                        if (!image?.present)
                            pane.append(el("p", "field-help", uiMessage("shell.fileMissingOrUnreadable")));
                        else if (image.source !== undefined) {
                            const field = el("textarea", "text-input comparison-source");
                            field.readOnly = true;
                            field.rows = 8;
                            field.value = image.source;
                            setUiAttr(field, "aria-label", () => `${uiTextValue(label)}：${uiTextValue(member.path)}`);
                            pane.append(field);
                        }
                        else {
                            pane.append(el("p", "field-help", displayMessage("shell.binaryFileSize", { p0: uiDisplayParameter(image.byteLength.toLocaleString()) })));
                            if (image.base64)
                                pane.append(button(uiMessage("shell.downloadVersionToCompare"), () => {
                                    const bytes = Uint8Array.from(atob(image.base64!), value => value.charCodeAt(0));
                                    const url = URL.createObjectURL(new Blob([bytes]));
                                    const link = el("a");
                                    link.href = url;
                                    link.download = `${uiTextValue(label)}-${uiTextValue(basename(member.path))}`;
                                    link.click();
                                    setTimeout(() => URL.revokeObjectURL(url), 1000);
                                }, "button-secondary compact"));
                        }
                        columns.append(pane);
                    }
                    details.append(columns);
                    form.append(details);
                }
            }
            else {
                const columns = el("div", "comparison recovery-comparison");
                for (const [label, source] of [[uiMessage("shell.preOperationContent"), record.beforeSource], [uiMessage("shell.proposedContent"), record.afterSource], [uiMessage("shell.currentDiskContent"), record.currentSource]] as const) {
                    const pane = el("label", "field-label", label!);
                    const text = el("textarea", "text-input comparison-source");
                    text.readOnly = true;
                    text.rows = 10;
                    text.value = source ?? "";
                    if (source === undefined)
                        setUiAttr(text, "placeholder", uiMessage("shell.noReadableFileContent"));
                    pane.append(text);
                    columns.append(pane);
                }
                form.append(columns);
            }
            const actions = el("div", "modal-actions");
            actions.append(button(uiMessage("common.close"), () => close(null), "button-secondary"));
            const allowed = record.allowedActions ?? (!record.members?.length && !["resolved", "committed"].includes(record.status) ? ["keepCurrent"] : []);
            const labels: Record<string, UiText> = { keepCurrent: uiMessage("shell.keepOriginalStateUnblock"), adoptAfterImages: uiMessage("shell.acceptAllPlannedContent"), resumeOriginalPlan: uiMessage("shell.continueRemainingOriginalFiles") };
            for (const action of allowed)
                if (labels[action])
                    actions.append(button(labels[action], () => close(action), "button-primary"));
            form.append(actions);
        });
        if (decision) {
            await api("/api/recovery/resolve", { operationId: id, action: decision });
            workspaceTools.invalidateLibraryEnvironment();
            toast(uiMessage("shell.recoveryResolutionConfirmed"));
            await refreshInventory();
        }
    } finally { finishNativeActivity(); }
}
function visualLinkText(writing: WritingController, selection: WritingRange): string {
    if (selection.from === selection.to) return "";
    const regions = writing.map?.literalRegions.filter(({ range }) => range.writable
        && range.utf16From <= selection.utf16From && range.utf16To >= selection.utf16To);
    if (regions?.length === 1) {
        const { range, text } = regions[0];
        const from = literalTextOffset(range.raw, text, selection.utf16From - range.utf16From);
        const to = literalTextOffset(range.raw, text, selection.utf16To - range.utf16From);
        if (from !== null && to !== null)
            return text.slice(from, to);
    }
    throw new UiError(uiMessage("writingState.selectionSourceUnproven"));
}
async function insertLink(): Promise<void> {
    const finishNativeActivity = libraryCloseActivity.begin();
    try {
        if (!current || readOnlySource(current) || current.mode === "read")
            return;
        const doc = current;
        const mode = doc.mode;
        if (mode === "write")
            await doc.writing.prepareCommand();
        const snapshot = doc.writing.snapshot, inputId = doc.session.inputId;
        const selection = doc.editor.selection;
        const range = mode === "write" ? doc.writing.selectionRange({ allowCaret: true }) : null;
        const append = range !== null && doc.writing.isBodyInsertionSelection(range);
        // Source mode treats the selection as literal input. Visual mode shows
        // the decoded label and delegates unchanged text to the native writer.
        const selectedText = range ? visualLinkText(doc.writing, range) : snapshot.source.slice(selection.from, selection.to);
        const checkBasis = () => {
            // Restoring focus to a visual input can renew inputId without editing.
            const visual = mode === "write" ? doc.writing.state : null;
            const staleInput = visual ? visual.pending || visual.composing || visual.busy || !sourceConsumersAvailable(doc) : doc.session.inputId !== inputId;
            if (current !== doc || doc.mode !== mode || !doc.writing.isSnapshotCurrent(snapshot) || staleInput || doc.sourceTrashed || readOnlySource(doc))
                throw new UiError(uiMessage("editor.draftChangedOldProposal"));
        };
        checkBasis();
        const target = await modal<{
            target: string;
            label: string;
        }>(uiMessage("shell.insertLink"), uiMessage("shell.insertLinkDescription"), (form, close) => {
            const targetLabel = el("label", "field-label", uiMessage("shell.linkTargetAddress"));
            const input = el("input", "text-input");
            input.required = true;
            setUiAttr(input, "placeholder", uiMessage("shell.linkTargetPlaceholder"));
            targetLabel.append(input);
            form.append(targetLabel);
            if (inventory) {
                const options = el("select", "text-input link-targets");
                const empty = el("option", "", uiMessage("shell.chooseFromLibrary"));
                empty.value = "";
                options.append(empty);
                for (const entry of inventory.entries.filter(e => e.path.endsWith(".typ"))) {
                    const option = el("option", "", entry.title || entry.relativePath);
                    option.value = entry.path;
                    options.append(option);
                }
                options.onchange = () => {
                    if (options.value)
                        input.value = relativeFileTarget(doc.session.path, options.value);
                };
                form.append(options);
            }
            const textLabel = el("label", "field-label", uiMessage("shell.linkDisplayText"));
            const label = el("textarea", "text-input");
            label.rows = 3;
            setUiAttr(label, "placeholder", uiMessage("shell.linkTextPlaceholder"));
            label.value = selectedText;
            // Textareas normalize CRLF to LF. Preserve the selected bytes if the label is unchanged.
            const initialLabel = label.value;
            textLabel.append(label);
            form.append(textLabel);
            const actions = el("div", "modal-actions");
            actions.append(button(uiMessage("common.cancel"), () => close(null), "button-secondary"));
            const submit = el("button", "button-primary", uiMessage("shell.insert"));
            submit.type = "submit";
            actions.append(submit);
            form.append(actions);
            form.onsubmit = event => {
                event.preventDefault();
                if (input.value.trim()) {
                    const text = label.value === initialLabel ? selectedText : label.value;
                    close({ target: absoluteFileTarget(input.value.trim()), label: text || input.value.trim() });
                }
            };
        });
        if (!target)
            return;
        checkBasis();
        if (range) {
            await doc.writing.execute(() => {
                checkBasis();
                if (append)
                    return { kind: "insertBlock", at: range.from, block: { kind: "link", target: target.target, text: target.label } };
                return { kind: "setLink", range, target: target.target,
                    ...(range.from === range.to || target.label !== selectedText ? { text: target.label } : {}) };
            });
            return;
        }
        const link = `#link(${quoteTypstString(target.target)})[${encodeLiteral(target.label)}]`;
        doc.editor.apply(selection.from, selection.to, separateLinkFromSuffix(link, snapshot.source, selection.to));
        doc.editor.view.focus();
    } finally { finishNativeActivity(); }
}
// The destination is interactive while its render or a spare session release
// is still pending. Do not override a later search, edit or scrolling gesture.
for (const event of ["pointerdown", "wheel", "touchstart", "keydown", "beforeinput", "compositionstart", "focusin"])
    document.addEventListener(event, e => {
        if (!current?.pendingFragment) return;
        if (e.type === "focusin" && e.target instanceof Node && content.contains(e.target)) return;
        current.pendingFragment = undefined;
    }, { capture: true, passive: true });
async function navigateLink(target: string): Promise<void> {
    const originatingDocument = current;
    if (!originatingDocument) return;
    await runLocalNavigation(async attempt => {
        const stillCurrent = () => current === originatingDocument && attempt.isCurrent();
        if (target.startsWith("#")) {
            const anchor = renderHost && previewAnchor(renderHost, decodeRawFragment(target.slice(1)));
            if (anchor) {
                originatingDocument.readingReturn = undefined;
                anchor.scrollIntoView({ block: "center", behavior: "smooth" });
                return;
            }
            throw new UiError(uiMessage("shell.previewAnchorMissing"));
        }
        const result = await api<{
            path?: string;
            root?: string;
            fragment?: string;
            externalUrl?: string;
            entityKey?: string;
            resourceRef?: string;
            ownerEntityKey?: string;
            revision?: string;
            resourceFragment?: {
                status: string;
                pageIndex?: number;
                rectangle?: import("./media-selection").MediaRectangle;
                textRange?: {from: number; to: number};
            };
        }>("/api/link/resolve", { sessionId: originatingDocument.session.opened.sessionId, target });
        if (!stillCurrent()) return;
        // Managed addresses return a decoded label. Ordinary files, like
        // same-page hrefs, still carry the original URI component.
        const fragment = result.entityKey || !result.fragment ? result.fragment : decodeRawFragment(result.fragment);
        if (fragment) attempt.onPublished = () => {
            if (!current) return;
            if (!renderHost) {
                toast(uiMessage("shell.openedWithoutPreviewLocation"), true);
                return;
            }
            current.pendingFragment = { fragment, attempt, sessionId: current.session.opened.sessionId, inputId: current.session.inputId, ready: false };
            scrollFragment(current);
        };
        if (result.externalUrl) {
            await modal<void>(uiMessage("shell.openExternalLink"), result.externalUrl, (form, close) => { const link = el("a", "button-primary", uiMessage("shell.openInBrowser")); link.href = result.externalUrl!; link.target = "_blank"; link.rel = "noopener noreferrer"; form.append(link, button(uiMessage("common.cancel"), () => close(null), "button-secondary")); });
        }
        else if (result.resourceRef) {
            if (!result.root || !result.ownerEntityKey || !result.revision)
                throw new UiError(uiMessage("shell.resourceLinkExactIdentityMissing"));
            if (result.fragment && result.resourceFragment?.status !== "found")
                throw new UiError(uiMessage("mediaSelection.exactPdfPageUnavailable"));
            const owner = attempt.track(await api<OpenedDocument>("/api/data/open", { root: result.root, entityKey: result.ownerEntityKey }));
            if (!stillCurrent()) return;
            workspaceTools.openResource(owner, { resource: result.resourceRef, revision: result.revision, ...(result.resourceFragment?.status === "found" ? {pageIndex: result.resourceFragment.pageIndex, rectangle: result.resourceFragment.rectangle, textRange: result.resourceFragment.textRange} : {}) }, () => openedSessions.retireUnowned(owner.sessionId));
            attempt.transfer(owner);
        }
        else if (result.entityKey) {
            const opened = attempt.track(await api<OpenedDocument>("/api/data/open", { root: result.root, entityKey: result.entityKey }));
            if (!stillCurrent()) return;
            return resolveNavigation(attempt, opened);
        }
        else if (result.path) {
            return navigatePath(attempt, result.path, result.root);
        }
    }, doc => {
        if (!doc.pendingFragment || doc.pendingFragment.attempt !== localNavigation.active) return;
        doc.pendingFragment.ready = true;
        scrollFragment(doc);
    });
}
function decodeRawFragment(fragment: string): string {
    try { return decodeURIComponent(fragment); }
    catch { return fragment; }
}
function previewAnchor(host: HTMLElement, fragment: string): Element | null {
    return host.querySelector(`#${CSS.escape(`native-${fragment}`)}`);
}
function scrollFragment(doc: LiveDocument): void {
    const pending = doc.pendingFragment;
    if (!pending) return;
    if (doc !== current || pending.attempt !== localNavigation.active || pending.sessionId !== doc.session.opened.sessionId ||
        pending.inputId !== doc.session.inputId || (doc.session.projectionCurrent && !doc.session.projection?.ok) ||
        !renderHost || !flowScroll || !sourceConsumersAvailable(doc)) {
        doc.pendingFragment = undefined;
        return;
    }
    // Accepting a compiler result does not mean it has reached the DOM.
    if (!doc.session.projectionCurrent || flowProjection !== doc.session.projection) return;
    if (!pending.ready) {
        pending.scroll ??= flowScroll.scrollTop;
        return;
    }
    doc.pendingFragment = undefined;
    if (pending.scroll !== undefined && pending.scroll !== flowScroll.scrollTop) return;
    const target = previewAnchor(renderHost, pending.fragment);
    if (target) {
        doc.readingReturn = undefined;
        target.scrollIntoView({ block: "center" });
        doc.scroll[doc.mode] = flowScroll.scrollTop;
    }
    else toast(uiMessage("shell.previewAnchorMissing"), true);
}
async function bootstrap(): Promise<void> {
    const finishNativeActivity = libraryCloseActivity.begin();
    try {
        try {
            if (boundedNativeAuthor && !nativeSurface.isNative) throw new UiError(uiMessage("error.nativeLocalUnavailable"));
            const result = await api<{
                library?: Inventory | null;
                inventory?: Inventory | null;
                initialDocument?: OpenedDocument | null;
                initialDocumentError?: ApiErrorBody | null;
                recoveries?: RecoveryInfo[];
                recentLibraries?: string[];
            }>("/api/bootstrap");
            const next = result.inventory ?? result.library ?? inventory;
            workspaceTools.assertLibraryChange(next);
            setInventory(next);
            recoveries = result.recoveries ?? [];
            startupError = result.initialDocumentError ? apiErrorUiText(result.initialDocumentError) : null;
            if (result.initialDocument && !documents.length) {
                if (boundedNativeAuthor) {
                    const initial = result.initialDocument;
                    const qualified = appleAuthor
                        ? initial.kind === "ordinary" && !initial.workspaceId && !initial.nodeId
                        : initial.kind === "managed" && !!initial.workspaceId && !!initial.nodeId;
                    if (!qualified || initial.readOnly) throw new UiError(uiMessage("error.invalidResponse"));
                    const saveRoutes = [
                        { path: "/api/save", kind: "save", method: "post" },
                        { path: "/api/operations/status", kind: "operationStatus", method: "post" },
                    ] as const;
                    boundedNativeSave = await nativeLocalTransport()?.offers(appleAuthor ? saveRoutes : [
                        ...saveRoutes,
                        { path: "/api/operations/settle", kind: "operationSettle", method: "post" },
                        { path: "/api/query/definition/pending", kind: "queryDefinitionPending", method: "post" },
                    ]) ?? false;
                    if (boundedNativeSave) headerActions.append(headerSave);
                }
                addDocument(result.initialDocument);
                if (linuxControlledAuthor && !startupError && current && await nativeLocalTransport()?.offers([
                    { path: "/api/client-preferences/read", kind: "clientPreferencesRead", method: "post" },
                    { path: "/api/client-preferences/update", kind: "clientPreferencesUpdate", method: "post" },
                ])) {
                    // This native surface owns the only writer lease for the profile.
                    interfaceLocale = new InterfaceLocaleControl(localLocalePreferences(api, { refreshWhileVisible: false }), () => nativeSurface.confirmLocale());
                    headerActions.prepend(interfaceLocale.element);
                }
                if (!boundedNativeAuthor) try {
                    const initialInventory = await api<Inventory>("/api/library/open", { path: result.initialDocument.root });
                    workspaceTools.assertLibraryChange(initialInventory);
                    setInventory(initialInventory);
                }
                catch { /* The file session remains usable without an inventory. */ }
            }
        }
        catch (error) {
            startupError = error instanceof Error ? errorUiText(error) : uiMessage("shell.localServiceUnavailable");
        }
        renderSidebar();
        renderContent();
        if (!startupError && !boundedNativeAuthor)
            void ensureOfflineFonts().catch(error => toast(displayMessage("shell.offlineFontsIncomplete", { p0: uiDisplayParameter(error instanceof Error ? errorUiText(error) : String(error)) }), true));
    } finally { finishNativeActivity(); }
}
window.addEventListener("beforeunload", event => {
    if (boundedNativeAuthor && bodyCloseParticipant.frozen) return;
    if (documents.some(doc => doc.session.dirty || pendingSave(doc) || doc.draftFailure || doc.writing.state.pending)) {
        event.preventDefault();
        event.returnValue = "";
    }
});
content.addEventListener("contextmenu", event => {
    if (boundedNativeAuthor) return;
    if (!(event.target instanceof Element) || !event.target.closest(".flow-document") || event.target.closest("input,textarea,a,button,[contenteditable=true]"))
        return;
    if (current?.mode === "read") {
        if (showReadingActions(current)) {
            event.preventDefault();
            renderHost?.querySelector<HTMLElement>(".reading-selection-tools button")?.focus({ preventScroll: true });
        }
        return;
    }
    event.preventDefault();
    openEverydayMenu(uiMessage("shell.currentBodyActions"), everydayWritingCommands(current?.writing, !!current && sourceConsumersAvailable(current) && !readOnlySource(current) && !current.editor.composing, insertEverydayQuery), toast, false);
});
document.addEventListener("keydown", event => {
    if (boundedNativeAuthor || event.defaultPrevented || event.isComposing || event.keyCode === 229 ||
        current?.editor.composing || current?.writing.state.composing || (event.target instanceof Element && event.target.closest("dialog")))
        return;
    if (!(event.ctrlKey || event.metaKey) || event.altKey || !event.shiftKey || event.key.toLowerCase() !== "f")
        return;
    // Reserve the library command before CodeMirror can consume its local search shortcut.
    event.preventDefault();
    event.stopPropagation();
    if (!inventory?.workspaceId) {
        toast(uiMessage("shell.openLibraryFirst"));
        return;
    }
    try { workspaceTools.findInLibrary(); }
    catch (error) { showError(error); }
}, { capture: true });
document.addEventListener("keydown", event => {
    if (event.isComposing || event.keyCode === 229 || current?.editor.composing || current?.writing.state.composing)
        return;
    if (event.target instanceof Element && event.target.closest("dialog"))
        return;
    if (boundedNativeAuthor) {
        if (boundedNativeSave && current && !event.defaultPrevented && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
            event.preventDefault();
            void saveDocument(current).catch(showError);
        }
        return;
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "p") {
        event.preventDefault();
        if (event.shiftKey)
            openEverydayMenu(uiMessage("cli.commandsHeading"), everydayCommands(), toast);
        else
            showQuickOpen();
        return;
    }
    if (event.altKey && ["ArrowLeft", "ArrowRight"].includes(event.key)) {
        event.preventDefault();
        void stepNavigation(event.key === "ArrowLeft" ? -1 : 1).catch(showError);
        return;
    }
    if (event.target instanceof Element && event.target.closest('.embedded-query-dialog, .embedded-query-builder, .embedded-query-parameters, .document-notes-dialog, .numbering-dialog'))
        return;
    if (event.defaultPrevented)
        return;
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        if (current)
            void saveDocument(current).catch(showError);
    }
    if ((event.ctrlKey || event.metaKey) && ["z", "y"].includes(event.key.toLowerCase()) && current?.mode === "write" && !event.isComposing && !(event.target instanceof Element && event.target.closest("input,textarea,[contenteditable=true]"))) {
        // Only implicit history shortcuts require an interactive document.
        // Explicit ribbon commands and each drawer's native inputs own their actions.
        if (content.closest("[inert]")) return;
        event.preventDefault();
        const doc = current;
        const redo = event.shiftKey || event.key.toLowerCase() === "y";
        void flushLiteral().then(() => {
            if (current !== doc || doc.mode !== "write" || content.closest("[inert]")) return;
            if (redo) doc.editor.redo();
            else doc.editor.undo();
        }).catch(showError);
    }
});
function assertLibraryProposalsCloseReady(): void {
    libraryCloseActivity.checkpoint();
    if (!nativeApiIdle() || pendingCreation || !appleAuthor && noteInputRecovery.count(localPersonalAudience()))
        throw new UiError(uiMessage("shell.closeAuthorInputPending"));
    workspaceTools.assertCloseReady();
    recognitionPanel.assertCloseReady();
    historyPanel.assertCloseReady();
    assertNativeProposalOwnersCloseReady();
}
let preparedLibraryClose: { request: string; activity: number } | undefined;
function thawLibraryClose(): void {
    preparedLibraryClose = undefined;
    libraryCloseActivity.thaw();
    thawNativeApi();
    bodyCloseParticipant.thaw();
    workspaceTools.thawAfterClose();
    recognitionPanel.thawAfterClose();
    historyPanel.thawAfterClose();
    thawNativeProposalOwnersAfterClose();
}
nativeSurface.register("library-author-owners", {
    // A controlled editor's debounced Draft can be inside the activity gate
    // when Close arrives. Join that write before checking the full gate.
    pendingDraft: () => boundedNativeAuthor && current && !current.session.savePending
        && current.controlledDraftWrite?.state === "pending" ? current.draftChain : undefined,
    async prepare(request: CloseRequest) {
        preparedLibraryClose = undefined;
        assertLibraryProposalsCloseReady();
        const proofs = await bodyCloseParticipant.prepare(request);
        assertLibraryProposalsCloseReady();
        preparedLibraryClose = { request: JSON.stringify(request), activity: libraryCloseActivity.checkpoint() };
        return proofs;
    },
    freeze(request: CloseRequest): boolean {
        const prepared = preparedLibraryClose;
        if (!prepared || prepared.request !== JSON.stringify(request)) return false;
        try {
            assertLibraryProposalsCloseReady();
            if (!libraryCloseActivity.freeze(prepared.activity) || !freezeNativeApi() || !workspaceTools.freezeForClose() || !recognitionPanel.freezeForClose() || !historyPanel.freezeForClose() || !freezeNativeProposalOwnersForClose() || !bodyCloseParticipant.freeze(request)) {
                thawLibraryClose();
                return false;
            }
            return true;
        } catch { thawLibraryClose(); return false; }
    },
    thaw: thawLibraryClose,
});
nativeSurface.listen(message => {
    if (boundedNativeAuthor) {
        if (message.type === "close-cancelled") {
            const committedDelivery = current && pendingSave(current) && documentCloseBaseId(current) !== undefined;
            showError(new UiError(uiMessage(committedDelivery ? "shell.closeRecoveryUnconfirmed" : "native.closeBlocked")));
        }
        return;
    }
    if (message.type === "reminder-activation") {
        const actionId = typeof message.actionId === "string" ? message.actionId : undefined;
        void libraryCloseActivity.run(async () => {
            let accepted = false;
            try {
                if (typeof message.activationKey !== "string" || !actionId) throw new UiError(uiMessage("error.invalidResponse"));
                const origin = localNavigation.active;
                await workspaceTools.activateReminder(message.activationKey, () => localNavigation.active === origin);
                accepted = true;
            } catch (error) { showError(error); }
            finally { if (actionId) nativeSurface.post({ type: "action-delivered", actionId, accepted }); }
        }).catch(error => {
            showError(error);
            if (actionId) nativeSurface.post({ type: "action-delivered", actionId, accepted: false });
        });
        return;
    }
    if (message.type === "open-reminders") {
        void Promise.resolve().then(() => { libraryCloseActivity.assertAvailable(); return workspaceTools.openReminders(); }).catch(showError);
        return;
    }
    if (message.type !== "open-document") return;
    const opened = message.document as OpenedDocument | undefined;
    const deliveryId = typeof message.deliveryId === "string" ? message.deliveryId : undefined;
    void (async () => {
        let accepted = false;
        try {
            if (!opened || [opened.sessionId, opened.source, opened.baseId, opened.path, opened.root].some(value => typeof value !== "string"))
                throw new UiError(uiMessage("error.invalidResponse"));
            const outcome = await acceptResolvedDocument(opened);
            accepted = outcome.kind === "adopted" && openedSessions.owns(opened.sessionId);
            if (!accepted) throw new UiError(uiMessage("shell.closeBasisChanged"));
        } catch (error) { showError(error); }
        finally { if (deliveryId) nativeSurface.post({ type: "document-delivered", deliveryId, accepted }); }
    })().catch(showError);
});
function mountWorkspaceRibbon(): void {
    workspaceTools.mountRibbon(ribbon);
    ribbon.setGroup("file", "open", uiMessage("localChrome.files"), [
        button(uiMessage("shell.openLibrary"), chooseLibrary, "text-button", "book"),
        button(uiMessage("shell.createLibrary"), createLibrary, "text-button", "plus"),
        button(uiMessage("shell.openOutsideTypst"), openOutsideFile, "text-button", "file"),
        button(uiMessage("shell.recentVisits"), showRecent, "text-button"),
        button(uiMessage("sectionCapture.title"), appendMaterial, "text-button"),
    ]);
    documentFileControls = {
        recognition: button(uiMessage("shell.importRecognition"), () => recognitionPanel.open(), "text-button"),
        saveAs: button(uiMessage("shell.saveAs"), saveAs, "text-button"),
        timeline: button(uiMessage("shell.timeline"), () => historyPanel.open(), "text-button"),
    };
    ribbon.setGroup("file", "document", uiMessage("localChrome.document"), [documentFileControls.saveAs, documentFileControls.recognition, documentFileControls.timeline, button(uiMessage("shell.recoveryRecords"), showRecovery, "text-button", "undo")]);
    if (interfaceLocale) ribbon.setGroup("file", "preferences", uiMessage("localChrome.preferences"), [interfaceLocale.element]);
    ribbon.setGroup("view", "layouts", uiMessage("projectRow.layouts"), [
        button(uiMessage("projectRow.writingLayout"), () => dock.applyLayout("writing"), "text-button"),
        button(uiMessage("projectRow.researchLayout"), () => dock.applyLayout("research"), "text-button"),
    ]);
    ribbon.setGroup("view", "panes", uiMessage("localChrome.panes"), [dock.controls, navigationLayout.controls, button(uiMessage("workPanel.label"), () => workPanel.setCollapsed(!workPanel.collapsed), "text-button")]);
    ribbon.setGroup("insert", "blocks", uiMessage("localChrome.blocks"), [
        button(uiMessage("shell.insertBlockActions"), () => openEverydayMenu(uiMessage("shell.insertBlockActions"), everydayCommands().filter(item => /^(insert-|convert-|move-|resources)/.test(item.id)), toast), "text-button"),
        button(uiMessage("shell.insertEmbeddedQuery"), insertEverydayQuery, "text-button"),
    ]);
}
if (boundedNativeAuthor) {
    headerSaveState.setAttribute("role", "status");
    shell.style.gridTemplateColumns = "minmax(0, 1fr)";
    for (const element of [dock.left, dock.right, headerSidebarToggle, everydayBar, headerHome, headerSave, ribbon.element, workPanel.element, workPanel.statusButton])
        element.remove();
} else {
    mountWorkspaceRibbon();
    installSelectionReview(range => current?.mode === "read" && current.layout === "continuous" ? null : reviewCurrentSelection(range), showError);
}
renderSidebar();
renderContent();
void bootstrap().then(() => {
    if (boundedNativeAuthor && (startupError || documents.length !== 1))
        throw new UiError(startupError ?? uiMessage("error.nativeLocalUnavailable"));
    nativeSurface.markReady();
    nativeStartupFinished = true;
}).catch(error => { showError(error); nativeSurface.reportFailed(); });
import { coreDescriptionUiText, engineDiagnosticUiText } from "./ui-diagnostics";
