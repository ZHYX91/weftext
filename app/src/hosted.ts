import "./ui-locale-default";
import { createHostedRequestLifecycle, HostedError, type HostedIdentity as Me } from "./hosted-request-lifecycle";
import { bindHostedSessionDeparture, createHostedSessionLifecycle } from "./hosted-session-lifecycle";
import { WorkspaceRibbon, type RibbonTab } from "./workspace-chrome";
import "./workspace-chrome.css";
import { parseUiMessage, disposeUiTree, replaceUiChildren } from "./ui-locale";
import { decodeRawDiagnostics, decodeErrorCauses, descriptionUiText } from "./ui-diagnostics";
import { joinUiText } from "./ui-locale";
import { InterfaceLocaleControl, hostedLocalePreferences, publicLocalePreferences } from "./ui-locale-settings";
import { locale } from "./ui-locale";
import "./ui-locale.css";
import { bindDeclaredUi } from "./ui-locale";
import { uiDisplayParameter } from "./ui-locale";
import { message as uiMessage, displayMessage, setUiAttr, setUiValidity, uiTextNode, uiTextValue, errorUiText, UiError } from "./ui-locale";
import { setUiText, type UiText } from "./ui-locale";
import "./hosted.css";
import { HostedDraftCache } from "./hosted-draft-cache";
import { connectHostedPanels } from "./hosted-panel-connection";
import { EverydayNavigation, type EverydayCommand } from "./everyday-navigation";
import { openEverydayMenu, openEverydayPicker } from "./everyday-ui";
import { showSavedSourcePreview } from "./source-side-preview";
import { HostedFields } from "./hosted-fields";
import { HostedReview } from "./hosted-review";
import { HostedOffice } from "./hosted-office";
import { HostedEditor } from "./hosted-editor";
import { HostedQuery } from "./hosted-query";
import { HostedHistory } from "./hosted-history";
import { createHostedHistoryDelivery } from "./hosted-history-delivery";
import { createHostedDocumentWorkflow } from "./hosted-document-workflow";
import { createHostedSaveRecovery, type HostedStableReference } from "./hosted-save-recovery";
import { PersonalInputRecovery, PERSONAL_COPY_ONLY_SLOT, isPersonalCopy, personalInputText, type BrowserProposalAck, type PersonalInputRecord } from "./personal-input-recovery";
import { renderPersonalInputs } from "./personal-input-panel";
import { replayPersonalInput } from "./source-input-origin";
import { PersonalControlInput } from "./personal-control-input";
import type { AuthorInputFactory, AuthorInputSession, AuthorProducerState } from "./author-input";
import { HostedLibrary } from "./hosted-library";
import { HostedMedia } from "./hosted-media";
import { HostedStructure } from "./hosted-structure";
import { mountHostedCapture, type MountedHostedCapture } from "./capture-hosted-mount";
import { decodeStructureCatalog, type StructureCatalog } from "./hosted-structure-state";
import { action as captureAction, ui as captureUi } from "./native-value-form";
import "./capture.css";
import { HostedKnowledgeLinks, type HostedLinkNavigation } from "./hosted-knowledge-links";
import { HostedCitations } from "./hosted-citations";
import { HostedNavigationRegistry } from "./hosted-navigation-registry";
import { HostedContentImport } from "./hosted-content-import";
import { HostedOwnerBackup } from "./hosted-owner-backup";
import { LatexInsertionPanel } from "./latex-insertion";
import { DiagramPanel } from "./diagram-ui";
import "./diagram.css";
import { createHostedAuthoringHost } from "./hosted-authoring-host";
import { decodeProcessingDocument } from "./processing-settings-panel";
import type { StructureReceipt, StructureRequest } from "./hosted-structure-state";
import { nodeFragmentOrigin, nodeReferenceParts, nodeSourceHash, nodeTargetDraft, sameHostedNodeAudience, type HostedNodeAudience, type HostedNodeBasis, type HostedNodeFragmentResult, type HostedNodeResolution } from "./hosted-navigation-state";
import type { HostedQueryRow } from "./hosted-query-state";
import type { HostedLinksNode } from "./hosted-knowledge-links-state";
import { LazyRecognitionPanel } from "./lazy-recognition-panel";
import { bindHostedDraftReference, hostedDocumentDraft, qualifyHostedDraft, mergeDefinitionReservations, hostedCachePrefix, type HostedDraft, type HostedDocument as Doc } from "./hosted-state";
// Only an actual install establishes adoption of the reviewed recovery primary.
const recoveryContinuations = new WeakMap<Doc, Promise<void> | null>();
const { requestJson, requestBytes, runQuery: runHostedQuery } = createHostedRequestLifecycle({
    audience: () => ({ requestEpoch, epoch: authorizationEpoch, credential: token, actor: identity?.actor,
        deployment: identity?.deployment, generation: identity?.generation, sessionId: doc?.sessionId, queryVersion: queries.version }),
    clearDisplay,
    confirmIdentity,
    refuseQuery: reason => queries.refuseResult(reason),
    fetch: (path, init) => fetch(path, init),
    isRetired: target => {
        const { sessionId, resource } = (target ?? {}) as { sessionId?: string; resource?: string };
        return typeof sessionId === "string" && retiredStructureSessions.has(sessionId)
            || typeof resource === "string" && retiredStructureSources.has(resource);
    },
    resumeDraftInput: target => {
        const installed = doc;
        if (!installed || installed.sessionId !== (target as { sessionId?: string } | undefined)?.sessionId || !recoveryContinuations.has(installed))
            return;
        let pending = recoveryContinuations.get(installed);
        if (!pending) {
            pending = requestJson("draft/resume", { sessionId: installed.sessionId, recordWitness: installed.recoveredDraftWitness, recoveredSource: installed.recoveredDraft }, { policy: "currentDocument" }).then(() => undefined).catch(error => {
                if (!(error instanceof HostedError) || !["draftChanged", "draftProducerActive", "draftProducerUnavailable"].includes(error.code))
                    throw error;
            });
            recoveryContinuations.set(installed, pending);
        }
        return pending.then(() => { recoveryContinuations.delete(installed); }, error => {
            recoveryContinuations.set(installed, null);
            throw error;
        });
    },
});

const root = document.querySelector<HTMLElement>("#hosted")!;
root.classList.add("hosted-shell");
root.innerHTML = `<header><span class="brand">Weftext</span><span data-ui-message="hostedShell.remoteWriting"></span><button id="logout" hidden><span data-ui-message="hostedShell.logoutClearCache"></span></button></header>
<form id="login"><h1><span data-ui-message="hostedShell.connectSpace"></span></h1><p><span data-ui-message="hostedShell.credentialsDescription"></span></p><label><span data-ui-message="hostedShell.accessCredentials"></span><input id="token" type="password" autocomplete="off" required minlength="32"></label><button><span data-ui-message="hostedShell.connect"></span></button></form>
<p id="status" role="status" aria-live="polite"><span data-ui-message="hostedShell.notConnected"></span></p>
<section id="workspace" hidden><aside>
<header><h2><span data-ui-message="hostedShell.accessibleDocuments"></span></h2><button type="button" id="close-navigation" hidden><span data-ui-message="common.close"></span></button></header>
<form id="search"><input id="term" data-ui-aria-label="hostedShell.searchAuthorizedDocuments" aria-label="" data-ui-placeholder="hostedShell.searchDocumentsPlaceholder" placeholder=""><button><span data-ui-message="hostedShell.search"></span></button></form><button id="refresh"><span data-ui-message="hostedShell.allDocuments"></span></button><nav id="documents" data-ui-aria-label="hostedShell.documents" aria-label=""></nav></aside>
<article><h1 id="title"><span data-ui-message="hostedShell.selectDocument"></span></h1><p class="hint"><span data-ui-message="hostedShell.sharedDraftUndoHint"></span></p>
<div class="actions"><button id="save" disabled><span data-ui-message="common.save"></span></button><button id="preview" disabled><span data-ui-message="hostedShell.preview"></span></button><button id="download" disabled><span data-ui-message="hostedShell.downloadSavedSource"></span></button><button id="history" disabled><span data-ui-message="hostedShell.saveHistory"></span></button><button id="personal-input-recovery" hidden><span data-ui-message="hostedShell.retrievePersonalUnuploadedInput"></span></button><button id="reopen" disabled><span data-ui-message="hostedShell.rereadAndCheck"></span></button><button id="latex" disabled><span data-ui-message="hostedShell.latexEquation"></span></button><button id="diagram" disabled><span data-ui-message="hostedShell.mermaidDiagram"></span></button></div>
<p id="stable-link" hidden><label><span data-ui-message="hostedShell.authorizedStableNoteLink"></span><input id="node-reference" data-ui-aria-label="hostedShell.authorizedStableNoteLink" aria-label="" readonly></label><button id="copy-reference" disabled><span data-ui-message="hostedShell.copyStableNoteLink"></span></button></p>
<section id="node-navigation" data-ui-aria-label="hostedShell.stableFragmentNavigation" aria-label="" hidden></section>
<section id="source" data-ui-aria-label="hostedShell.hostedDocumentEditor" aria-label=""></section>
<details id="moved-draft" hidden><summary><span data-ui-message="hostedShell.compareKeepBothDrafts"></span></summary><div id="moved-source"></div></details>
<section id="comparison" hidden><h2><span data-ui-message="hostedShell.compareKeepBothDrafts"></span></h2><p><span data-ui-message="hostedShell.comparisonDescription"></span></p><pre id="current"></pre><button id="rebase"><span data-ui-message="hostedShell.confirmCurrentSaveBasis"></span></button><button id="comparison-reread" hidden><span data-ui-message="hostedShell.rereadAndCheck"></span></button></section>
<section id="history-list" data-ui-aria-label="hostedShell.hostedNoteTimeline" aria-label="" hidden></section>

<section id="personal-inputs" data-ui-aria-label="hostedShell.personalUnuploadedInputOperations" aria-label="" hidden></section>
<section id="library" data-ui-aria-label="hostedShell.hostedLibraryConfigurationStyles" aria-label="" hidden></section>
<section id="structure" data-ui-aria-label="hostedShell.hostedStructureOperations" aria-label="" hidden></section>
<section id="fields" data-ui-aria-label="hostedShell.authorizedFieldsQueries" aria-label="" hidden></section>
<section id="query" data-ui-aria-label="hostedShell.hostedAdvancedQuery" aria-label="" hidden></section>
<section id="knowledge-links" data-ui-aria-label="hostedShell.hostedKnowledgeLinksMentions" aria-label="" hidden></section>
<section id="citations" data-ui-aria-label="hostedShell.hostedFormalCitations" aria-label="" hidden></section>
<section id="navigation-registry" data-ui-aria-label="hostedShell.hostedContentsTagsNavigation" aria-label="" hidden></section>
<section id="review" data-ui-aria-label="hostedShell.hostedAnnotationsProofreading" aria-label="" hidden></section>
<section id="media" data-ui-aria-label="hostedShell.hostedAuthorizedMediaResources" aria-label="" hidden></section>
<section id="office" data-ui-aria-label="hostedShell.officeImportOutput" aria-label="" hidden></section>
<section id="content-import" data-ui-aria-label="hostedShell.hostedNativeContentLiteratureImport" aria-label="" hidden></section>
<section id="owner-backup" data-ui-aria-label="hostedShell.hostedFullRecoveryBackup" aria-label="" hidden></section>
<iframe id="render" data-ui-title="hostedShell.authorizedContentPreview" title="" sandbox="" hidden></iframe></article></section>`;
bindDeclaredUi(root);
const interfaceLocaleHost = document.createElement("div");
interfaceLocaleHost.className = "interface-locale-host";
root.querySelector("header")!.classList.add("hosted-app-header");
root.querySelector("header")!.append(interfaceLocaleHost);
let interfaceLocale: InterfaceLocaleControl | undefined;
function mountInterfaceLocale(audience?: {
    deployment: string;
    actor: string;
}): void {
    interfaceLocale?.dispose();
    interfaceLocale = new InterfaceLocaleControl(audience ? hostedLocalePreferences(localStorage, audience.deployment, audience.actor) : publicLocalePreferences(localStorage, location.origin));
    interfaceLocaleHost.replaceChildren(interfaceLocale.element);
}
mountInterfaceLocale();
document.documentElement.lang = locale.current;
locale.subscribe(value => { document.documentElement.lang = value; });
const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const everydayNavigation = new EverydayNavigation();
let navigatingHistory = false;
const everydayBar = document.createElement("nav");
everydayBar.className = "everyday-bar";
setUiAttr(everydayBar, "aria-label", uiMessage("shell.everydayNavigation"));
const ribbon = new WorkspaceRibbon();
const documentTabs = document.createElement("nav");
documentTabs.className = "hosted-document-tabs";
documentTabs.setAttribute("role", "tablist");
setUiAttr(documentTabs, "aria-label", uiMessage("shell.openDocuments"));
const openDocumentTitles = new Map<string, string>();
const openDocumentButtons = new Map<string, HTMLButtonElement>();
const toggleNavigation = document.createElement("button");
const canvas = document.createElement("div");
// A late result must not take focus back after the user has moved elsewhere.
let focusRevision = 0;
for (const event of ["focusin", "beforeinput", "compositionstart"])
    document.addEventListener(event, () => { focusRevision++; }, true);
function hostedFilterFocused(): boolean {
    const active = document.activeElement;
    return active instanceof HTMLInputElement && (active.type === "text" || active.type === "search");
}
const inspector = document.createElement("aside");
inspector.className = "hosted-inspector";
inspector.hidden = true;
setUiAttr(inspector, "aria-label", uiMessage("hostedChrome.inspector"));
const inspectorHeader = document.createElement("header");
inspectorHeader.className = "hosted-inspector-header";
const inspectorTitle = document.createElement("strong");
const inspectorBody = document.createElement("div");
inspectorBody.className = "hosted-inspector-body";
const inspectorClose = document.createElement("button");
inspectorClose.type = "button";
setUiText(inspectorClose, uiMessage("common.close"));
inspectorClose.onclick = () => closeHostedInspector();
inspectorHeader.append(inspectorTitle, inspectorClose);
inspector.append(inspectorHeader, inspectorBody);
type HostedPanel = { host: HTMLElement; slot: HTMLElement; button: HTMLButtonElement; trigger: HTMLButtonElement; triggerTab: RibbonTab; tab: RibbonTab; title: UiText; wide: boolean };
const hostedPanels = new Map<string, HostedPanel>();
// Presentation lifetime only. Do not abort an in-flight open: its temporary
// session must still be closed under the original authority.
let panelActivation = new AbortController();
function capturePanelHandoff(): () => boolean {
    const activation = panelActivation.signal, focus = focusRevision;
    return () => !activation.aborted && focus === focusRevision;
}
function retirePanelActivation(): void {
    panelActivation.abort();
    panelActivation = new AbortController();
}
let selectedHostedPanel: string | null = null;
const inspectorBreakpoint = matchMedia("(max-width: 1200px)");
let overlayInspector = false;
let wideHostedPanel: string | null = null;
const panelObservers: MutationObserver[] = [];
function closeHostedInspector(restoreTrigger = true): void {
    retirePanelActivation();
    const previous = selectedHostedPanel ? hostedPanels.get(selectedHostedPanel) : undefined;
    const hadFocus = inspector.contains(document.activeElement);
    selectedHostedPanel = null;
    for (const panel of hostedPanels.values()) {
        panel.slot.hidden = true;
        panel.button.setAttribute("aria-pressed", "false");
    }
    inspector.hidden = true;
    canvas.inert = false;
    if (previous && restoreTrigger) {
        ribbon.select(previous.triggerTab, true);
        ribbon.setCollapsed(false);
        if (previous.trigger.isConnected && !previous.trigger.disabled && !previous.trigger.hidden) previous.trigger.focus();
        if (hadFocus && document.activeElement !== previous.trigger) toggleNavigation.focus();
    } else if (hadFocus) {
        toggleNavigation.focus();
    }
}
function revealHostedCanvas(): void {
    if (overlayInspector && !inspector.hidden) closeHostedInspector(false);
}
function focusCanvasResult(target: HTMLElement): void {
    revealHostedCanvas();
    target.scrollIntoView({ block: "start", inline: "nearest", behavior: "instant" });
    target.focus({ preventScroll: true });
}
function selectHostedPanel(id: string, origin?: { button: HTMLButtonElement; tab: RibbonTab }): boolean {
    const selected = hostedPanels.get(id);
    // The original controller, not layout selection, owns authorization/availability.
    if (!selected || selected.host.hidden) return false;
    retirePanelActivation();
    if (origin) { selected.trigger = origin.button; selected.triggerTab = origin.tab; }
    selectedHostedPanel = id;
    for (const [key, panel] of hostedPanels) {
        panel.slot.hidden = key !== id;
        panel.button.setAttribute("aria-pressed", String(key === id));
    }
    setUiText(inspectorTitle, selected.title);
    inspector.classList.toggle("wide", selected.wide);
    inspector.hidden = false;
    canvas.inert = overlayInspector;
    if (canvas.inert && !inspector.contains(document.activeElement)) inspectorClose.focus({ preventScroll: true });
    return true;
}
function syncHostedPanels(): void {
    for (const panel of hostedPanels.values()) panel.button.disabled = busy || panel.host.hidden;
    if (wideHostedPanel && hostedPanels.get(wideHostedPanel)?.host.hidden) wideHostedPanel = null;
    if (selectedHostedPanel && hostedPanels.get(selectedHostedPanel)?.host.hidden) closeHostedInspector();
}
function syncInspectorLayout(): void {
    if (overlayInspector === inspectorBreakpoint.matches) return;
    overlayInspector = inspectorBreakpoint.matches;
    inspector.classList.toggle("is-overlay", overlayInspector);
    // The overlay can show a different panel without replacing the wide selection.
    if (overlayInspector) {
        wideHostedPanel = selectedHostedPanel;
        closeHostedInspector(false);
    } else {
        if (selectedHostedPanel !== wideHostedPanel) closeHostedInspector(false);
        if (wideHostedPanel) selectHostedPanel(wideHostedPanel);
        wideHostedPanel = null;
    }
}
function renderHostedDocumentTabs(): void {
    const retained = new Set(source.openResources);
    for (const resource of openDocumentTitles.keys()) {
        if (retained.has(resource)) continue;
        openDocumentTitles.delete(resource);
        const button = openDocumentButtons.get(resource);
        if (button) { disposeUiTree(button); button.remove(); }
        openDocumentButtons.delete(resource);
    }
    if (doc && retained.has(doc.resource)) openDocumentTitles.set(doc.resource, doc.title);
    for (const [resource, title] of openDocumentTitles) {
        let button = openDocumentButtons.get(resource);
        if (!button) {
            button = document.createElement("button");
            button.type = "button";
            button.setAttribute("role", "tab");
            button.setAttribute("aria-controls", "source");
            button.onclick = () => { void run(() => open(resource)); };
            openDocumentButtons.set(resource, button);
            documentTabs.append(button);
        }
        if (button.textContent !== title) setUiText(button, title);
        button.disabled = busy;
        button.tabIndex = doc?.resource === resource ? 0 : -1;
        button.setAttribute("aria-selected", String(doc?.resource === resource));
    }
}
documentTabs.addEventListener("keydown", event => {
    if (event.defaultPrevented || event.isComposing || event.keyCode === 229 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    const buttons = [...openDocumentButtons.values()].filter(button => !button.disabled);
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (index < 0 || !buttons.length) return;
    event.preventDefault();
    const next = event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1 : (index + (event.key === "ArrowRight" ? 1 : -1) + buttons.length) % buttons.length;
    buttons[next].focus();
});
function everydayEntries() { return structureDocuments.map(item => ({ key: item.resource, title: item.title, detail: item.resource, open: () => run(() => open(item.resource)) })); }
function everydayCommands(): EverydayCommand[] {
    return [
        { id: "quick-open", label: uiMessage("shell.quickOpen"), run: () => openEverydayPicker(uiMessage("shell.quickOpen"), everydayEntries(), status, everydayNavigation.recent) },
        { id: "relationship-graph", label: uiMessage("shell.openRelationshipGraph"), run: () => showHostedStructure("graph") },
        { id: "heading-structure", label: uiMessage("shell.openHeadingStructure"), run: () => showHostedStructure("headings") },
        { id: "recent", label: uiMessage("shell.recentVisits"), run: showRecent },
        { id: "save", label: uiMessage("shell.saveCurrentNote"), unavailable: !authoringEditable() ? uiMessage("hostedShell.bodyCannotSave") : undefined, run: () => run(save) },
        ...source.commands(async () => { el("query").hidden = false; selectHostedPanel("query"); el("query").scrollIntoView(); el("query").querySelector<HTMLInputElement>('input[data-control-role="definition-label"]')?.focus(); status(uiMessage("hostedShell.queryPromotePlanHint")); }),
    ];
}
function showRecent() { const entries = everydayEntries(); openEverydayPicker(uiMessage("shell.recentVisits"), everydayNavigation.recent.flatMap(key => entries.filter(item => item.key === key)), status); }
async function stepNavigation(direction: -1 | 1) {
    const target = everydayNavigation.target(direction);
    if (!target)
        return;
    navigatingHistory = true;
    try {
        await open(target);
        if (doc?.resource === target)
            everydayNavigation.arrive(direction, target);
    }
    finally {
        navigatingHistory = false;
        renderEverydayBar();
    }
}
function hostedChromeIcon(name: string): SVGSVGElement {
    const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    icon.setAttribute("viewBox", "0 0 24 24");
    icon.setAttribute("fill", "none");
    icon.setAttribute("stroke", "currentColor");
    icon.setAttribute("stroke-width", "1.6");
    icon.setAttribute("stroke-linecap", "round");
    icon.setAttribute("stroke-linejoin", "round");
    icon.setAttribute("aria-hidden", "true");
    icon.setAttribute("focusable", "false");
    const shapes: Record<string, string> = { back: "M14 5l-7 7 7 7", forward: "M10 5l7 7-7 7", "quick-open": "M21 21l-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0", commands: "M4 6h16M4 12h16M4 18h16", recent: "M3 11a9 9 0 1 1 3 8M3 4v7h7", insert: "M12 4v16M4 12h16", navigation: "M3 4h18v16H3zM9 4v16" };
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", shapes[name] ?? shapes.commands);
    icon.append(path);
    return icon;
}
const everydayControls = new Map<string, HTMLButtonElement>();
function renderEverydayBar() {
    if (doc && !navigatingHistory) everydayNavigation.visit(doc.resource);
    const add = (id: string, label: UiText, action: () => void | Promise<void>, disabled = false) => {
        let button = everydayControls.get(id);
        if (!button) {
            button = document.createElement("button");
            button.type = "button";
            button.dataset.command = id;
            setUiAttr(button, "aria-label", label);
            setUiAttr(button, "title", label);
            const caption = document.createElement("span");
            caption.className = "hosted-command-label";
            setUiText(caption, label);
            button.append(hostedChromeIcon(id), caption);
            button.onclick = () => { void Promise.resolve().then(action).catch(error => status(errorUiText(error))); };
            everydayControls.set(id, button);
        }
        button.disabled = disabled;
        if (["back", "forward", "quick-open", "commands"].includes(id) && button.parentElement !== everydayBar) everydayBar.append(button);
    };
    add("back", uiMessage("shell.back"), () => run(() => stepNavigation(-1)), !everydayNavigation.target(-1) || busy);
    add("forward", uiMessage("shell.forward"), () => run(() => stepNavigation(1)), !everydayNavigation.target(1) || busy);
    add("quick-open", uiMessage("shell.quickOpen"), () => openEverydayPicker(uiMessage("shell.quickOpen"), everydayEntries(), status, everydayNavigation.recent), busy);
    add("recent", uiMessage("shell.recentVisits"), showRecent, busy);
    add("commands", uiMessage("cli.commandsHeading"), () => openEverydayMenu(uiMessage("cli.commandsHeading"), everydayCommands(), status), busy);
    add("insert", uiMessage("shell.insertBlockActions"), () => openEverydayMenu(uiMessage("shell.insertBlockActions"), source.commands(), status), busy || !doc);
}
const personalInputs = new PersonalInputRecovery();
const personalControls = new PersonalControlInput(document, context => context.audience === personalAudience() && context.epoch === authorizationEpoch, ({ context, id, revision, text, producerId, producerRevision }) => {
    if (context.owner.kind === "capture")
        throw new UiError(uiMessage("hostedShell.captureBodyRecoveryRejected"));
    try {
        observePersonalWrite(personalInputs.update(context.audience, [{ id, owner: context.owner, slot: context.slot, path: context.path, producer: { producerId, revision: producerRevision }, origin: { baseLength: 0, pieces: [], detached: text ? [{ id, revision, text }] : [], revision } }]), context.audience);
        controls();
    }
    catch (error) {
        status(error instanceof Error ? errorUiText(error) : uiMessage("hostedShell.personalFormInputMemoryOnly"));
    }
});
const authorInputs: AuthorInputFactory = (owner, current, sink, leaseRevision) => { const audience = personalAudience(); return audience ? personalControls.session(audience, authorizationEpoch, owner, current, sink, leaseRevision) : undefined; };
const personalInputList = document.createElement("div"), personalCopyMount = document.createElement("section");
personalCopyMount.className = "personal-copy-editor";
interface HostedPersonalCopy {
    audience: string;
    epoch: number;
    credential: string;
    version: number;
    originalId: string;
    record: PersonalInputRecord;
    session: AuthorInputSession;
    textarea: HTMLTextAreaElement;
    status: HTMLElement;
    finish: HTMLButtonElement;
    finishing: boolean;
    retentionFailure?: boolean;
    lastWrite?: Promise<BrowserProposalAck>;
}
let personalCopyVersion = 0, personalCopyEditor: HostedPersonalCopy | undefined;
let hostedCapture: MountedHostedCapture | undefined;
let captureVersion = 0;
const capturePanel = document.createElement("section");
capturePanel.id = "capture-panel";
capturePanel.hidden = true;
el("structure").before(capturePanel);
const captureButton = document.createElement("button");
captureButton.type = "button";
setUiText(captureButton, uiMessage("capture.title"));
el("refresh").after(captureButton);
captureButton.onclick = () => void showCapturePicker().catch(error => status(errorUiText(error)));
function captureAudienceCurrent(captured: {
    actor: string;
    deployment: string;
    generation: number;
    epoch: number;
    credential: string;
}): boolean { return authorizationEpoch === captured.epoch && token === captured.credential && identity?.actor === captured.actor && identity.deployment === captured.deployment && identity.generation === captured.generation; }
async function showCapturePicker(): Promise<void> {
    if (!identity || !personalAudience())
        throw new UiError(uiMessage("hostedShell.reauthenticateOriginalAccount"));
    capturePanel.hidden = false;
    selectHostedPanel("capture-panel");
    if (hostedCapture) {
        capturePanel.scrollIntoView();
        return;
    }
    const captured = { actor: identity.actor, deployment: identity.deployment, generation: identity.generation, epoch: authorizationEpoch, credential: token }, version = ++captureVersion;
    const current = () => version === captureVersion && captureAudienceCurrent(captured);
    const [catalog, views] = await Promise.all([requestJson<StructureCatalog>("structure", undefined, { policy: "scoped" }).then(decodeStructureCatalog), requestJson<{
            recovery: {
                draftId: string;
            };
        }[]>("capture/draft/list", {}, { policy: "scoped" })]);
    if (!current())
        return;
    const existing = captureUi("select", "data-input"), slots = captureUi("select", "data-input"), diagnostic = captureUi("p", "data-warning");
    for (const view of views) {
        const id = view.recovery?.draftId;
        if (!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(id))
            throw new UiError(uiMessage("capture.rawRetained"));
        const option = captureUi("option", "", id);
        option.value = id;
        existing.append(option);
    }
    for (const slot of catalog.slots.filter(slot => slot.create && slot.status === "ready")) {
        const option = captureUi("option", "", slot.title);
        option.value = slot.resource;
        slots.append(option);
    }
    const activate = async (choice: {
        draftId?: string;
        slot?: string;
    }) => {
        if (!current())
            return;
        const canScroll = capturePanelHandoff();
        const mounted = await mountHostedCapture(capturePanel, { request: requestJson, inputs: personalControls, authorInputs, catalog,
            options: { deployment: captured.deployment, actor: captured.actor, ...choice, recovery: personalInputs, current },
            deliverCommitted: async (resource, expectedReference) => {
                if (!current())
                    throw new UiError(uiMessage("capture.rawRetained"));
                const navigation = await prepareHostedNavigation();
                let installed = false;
                if (navigation && current())
                    await open(resource, { current: () => current() && navigation.current(), expectedReference, opened: () => { installed = true; } });
                if (!installed || !current() || doc?.resource !== resource || stableReference?.reference !== expectedReference
                    || stableReference.sessionId !== doc.sessionId || source.pausedSession)
                    throw new UiError(uiMessage("capture.pending"));
            },
            requestClose: async () => {
                if (!current() || !hostedCapture)
                    throw new UiError(uiMessage("desktop.unsavedClose"));
                const closing = hostedCapture;
                hostedCapture = undefined;
                closing.dispose();
                capturePanel.replaceChildren();
                capturePanel.hidden = true;
            },
        });
        if (!current()) {
            mounted.retireAuthorization();
            mounted.dispose();
            return;
        }
        hostedCapture = mounted;
        if (canScroll()) capturePanel.scrollIntoView();
    };
    const run = (work: () => Promise<void>) => async () => {
        try {
            await work();
        }
        catch (error) {
            if (current())
                setUiText(diagnostic, errorUiText(error));
        }
    };
    const restore = captureAction(uiMessage("capture.restoreDraft"), run(() => activate({ draftId: existing.value })));
    restore.disabled = existing.options.length === 0;
    const create = captureAction(uiMessage("capture.newDraft"), run(() => activate({ slot: slots.value })));
    create.disabled = slots.options.length === 0;
    capturePanel.replaceChildren(captureUi("h2", "", uiMessage("capture.title")), captureUi("p", "", uiMessage("capture.restoreDraft")), existing, restore, captureUi("p", "", uiMessage("capture.target")), slots, create, diagnostic);
}
const fields = new HostedFields(el("fields"), requestJson, capturePanelHandoff, showOfficeQuery, () => queries.environmentChanged(uiMessage("hostedShell.fieldsChangedQueryMustRerun")), authorInputs);
const queryFieldActions = {
    canEdit: (resource: string, fieldId: string) => fields.canEdit(resource, fieldId),
    open: async (resource: string, fieldId: string) => {
        if (selectHostedPanel("fields")) await fields.openGranted(resource, fieldId);
    },
};
const source: HostedEditor = new HostedEditor(el("source"), { request: requestJson, runQuery: runHostedQuery }, sourceChanged, () => { void run(save); }, error => status(errorUiText(error)), {
    rowFieldActions: queryFieldActions,
    canOpenRow: row => (row as HostedQueryRow).canOpen === true && !!(row as HostedQueryRow).resource,
    openRow: row => {
        const target = row as HostedQueryRow;
        if (target.canOpen !== true || !target.resource)
            return Promise.reject(new UiError(uiMessage("hostedShell.queryRowNoBodyReadRight")));
        return openQueryResource(target.resource);
    },
    openOwner: async () => { throw new UiError(uiMessage("hostedShell.querySourceNoAuthorizedNavigation")); },
    output: (query, result) => showOfficeQuery(query.queryId, { columns: result.columns ?? [], rowCount: result.rows.length, coverage: result.coverage }),
    modeChanged: () => { queries.authorChanged(); knowledgeAuthorChanged(); },
    beforeLocation: revealHostedCanvas,
    focusRevision: () => focusRevision,
    filterFocused: hostedFilterFocused,
    showHeadingStructure: () => showHostedStructure("headings"),
    navigateReference,
    navigateResource,
    dependencies: () => queries.dependencies(),
    personalInputChanged: () => {
        try {
            persistPersonalInputs();
            controls();
        }
        catch (error) {
            status(error instanceof Error ? errorUiText(error) : uiMessage("hostedShell.personalInputNotDurable"));
        }
    },
    authorInputs,
});
const review: HostedReview = new HostedReview(el("review"), requestJson, () => doc ? {
    resource: doc.resource, sessionId: doc.sessionId, path: doc.resource, root: "", source: source.value,
    serial: source.serial, inputId: source.authorInputId, baseId: doc.baseId, dirty: source.value !== doc.source || compareRequired,
    pending: !!draft?.pending, selection: source.selection,
} : null, () => source.flush(), (from, to) => source.selectSourceRange(from, to), (resource, changed) => {
    if (changed && doc?.resource === resource) {
        compareRequired = true;
        knowledgeAuthorChanged();
        controls();
        status(uiMessage("hostedShell.suggestionCommittedReopenBody"));
    }
}, { context: () => media.context(), open: (asset, revision, initial) => media.openAsset(asset, revision, initial) }, readSharedProcessingDefaults, authorInputs);
let token = sessionStorage.getItem("weftext-hosted-token") ?? "";
let identity: Me | undefined;
let structureRecovery = { definitions: false, restores: false };
let verifiedPersonalAudience = "";
let doc: Doc | undefined;
let draft: HostedDraft | undefined;
let cachePrefix = "";
const draftCache = new HostedDraftCache(sessionStorage, () => cachePrefix);
let busy = false;
let actionVersion = 0;
let requestEpoch = 0;
let authorizationEpoch = 0;
let compareRequired = false;
// A comparison from an independent Session cannot rebase the initiating writer.
const comparisonRereadRequired = new WeakSet<Doc>();
let installingDocument = false;
let draftTimer: ReturnType<typeof setTimeout> | undefined;
let expiredSessionId: string | undefined;
const authoringEditable = (): boolean => !!doc?.rights.write && !busy && !source.pausedSession && source.viewMode !== "read" && !compareRequired && !draft?.pending && !history.hasPending(doc.resource);
const authoringHost = createHostedAuthoringHost({
    document: () => doc,
    authenticated: () => !!identity,
    draftReference: () => draft?.reference,
    editor: source,
    editable: authoringEditable,
    authorInputs,
    request: requestJson,
    retain: () => retain(),
    notify: message => status(message),
});
const latexAuthoring = new LatexInsertionPanel({ ...authoringHost, selection: () => source.selection, editable: authoringEditable });
const diagramAuthoring = new DiagramPanel(authoringHost, authoringEditable);
el<HTMLButtonElement>("latex").onclick = () => { void latexAuthoring.open().catch(error => status(error instanceof Error ? errorUiText(error) : String(error))); };
el<HTMLButtonElement>("diagram").onclick = () => { void diagramAuthoring.open().catch(error => status(error instanceof Error ? errorUiText(error) : String(error))); };
const retiredStructureSessions = new Set<string>();
const retiredStructureSources = new Set<string>();
const hostedSessions = createHostedSessionLifecycle({
    audience: () => ({ authorization: authorizationEpoch, credential: token, actor: identity?.actor, generation: identity?.generation, deployment: identity?.deployment }),
    document: () => doc,
    draft: () => draft,
    input: () => source,
    retiredSessions: () => retiredStructureSessions,
    request: requestJson,
    fetch: (path, init) => fetch(path, init),
});
const {
    sessionAudience, sessionAudienceCurrent, closeOwnedSession, releaseViewSessions, retryHostedRetirements,
    queueHostedWriterRetirement, acknowledgedHostedInput, persistHostedDraft,
} = hostedSessions;
const saveRecovery = createHostedSaveRecovery({
    state: {
        get identity() { return identity; },
        get verifiedPersonalAudience() { return verifiedPersonalAudience; },
        get draft() { return draft; },
        get token() { return token; },
        get authorizationEpoch() { return authorizationEpoch; },
        get stableReference() { return stableReference; },
    },
    editor: () => source,
    personalInputs: () => personalInputs,
    sessionStorage,
    requestJson,
    authorizationsChanged,
    status: text => status(text),
    controls,
});
const { personalAudience, unresolvedPersonalSave, observePersonalWrite, persistPersonalInputs, verifyPersonalIdentity, recoverPersonalOperation } = saveRecovery;
const { readDocumentReference, acknowledgeHistory, finishUnavailableHistory } = createHostedHistoryDelivery({
    request: requestJson,
    session: hostedSessions,
    editor: source,
    document: () => doc,
    draft: () => draft,
    requestEpoch: () => requestEpoch,
    personalAudience,
    verifyPersonalIdentity,
    installStatus: (record, incoming) => history.installStatus(record, incoming),
    retain: () => retain(),
    requireComparisonReread: selected => { comparisonRereadRequired.add(selected); },
    selectDocument: target => { doc = target; },
    showDraft: (next, replaceClean, fresh) => {
        draft = next;
        compareRequired = !replaceClean;
        el("comparison").hidden = replaceClean;
        setUiText(el("current"), replaceClean ? "" : fresh.source);
        setUiText(el("title"), fresh.title);
    },
    publishRestore: (target, reference) => {
        history.documentChanged();
        controls();
        queries.authorChanged(true);
        knowledgeAuthorChanged();
        void queries.refreshCatalog();
        publishDocumentReference(target, reference);
    },
});
const { open, verifyOpenAuthority, draftForOpen, installDocument, retain, save, hostedHistoryBasis, publishDocumentReference, checkStructureSource, verifyStructureSource } = createHostedDocumentWorkflow({
    state: {
        get structureRecovery() { return structureRecovery; },
        get doc() { return doc; }, set doc(value) { doc = value; },
        get draft() { return draft; }, set draft(value) { draft = value; },
        get identity() { return identity; },
        get stableReference() { return stableReference; }, set stableReference(value) { stableReference = value; },
        get requestEpoch() { return requestEpoch; }, set requestEpoch(value) { requestEpoch = value; },
        get compareRequired() { return compareRequired; }, set compareRequired(value) { compareRequired = value; },
        comparisonRereadRequired,
        get installingDocument() { return installingDocument; }, set installingDocument(value) { installingDocument = value; },
        recoveryContinuations,
    },
    editor: () => source,
    session: hostedSessions,
    recovery: saveRecovery,
    requestJson,
    draftCache,
    readDocumentReference,
    nodeAudience,
    ensureMove: (resource, reference) => structures.ensureMove(resource, reference),
    captureDirectSwitch: () => {
        const intent = navigationIntent, current = source.captureNavigationInput();
        return () => intent === navigationIntent && current();
    },
    clearNodeNavigation,
    authorizationsChanged,
    list,
    scheduleCurrentDraft,
    historyPending: resource => history.hasPending(resource),
    definitionPending: (resource, ids) => queries.hasPendingDefinition(resource, ids),
    status: text => status(text),
    controls,
    showStableReference: reference => {
        el<HTMLInputElement>("node-reference").value = reference;
        el("stable-link").hidden = false;
    },
    showTitle: title => setUiText(el("title"), title),
    showComparison: (required, current, alternatives) => {
        el("moved-draft").hidden = !alternatives.length;
        el<HTMLDetailsElement>("moved-draft").open = false;
        el("moved-source").replaceChildren(...alternatives.map(text => {
            const pre = document.createElement("pre");
            pre.textContent = text;
            return pre;
        }));
        el("comparison").hidden = !required;
        setUiText(el("current"), required ? current : "");
    },
    documentChanged: () => {
        retireHostedSearchPreview();
        if (!hostedFilterFocused()) {
            revealHostedCanvas();
            closeNavigationDrawer();
        }
        history.documentChanged();
    },
    hidePreview: () => {
        el<HTMLIFrameElement>("render").srcdoc = "";
        el("render").hidden = true;
    },
    authorChanged: settled => {
        queries.authorChanged(settled);
        knowledgeAuthorChanged();
    },
    refreshCatalog: () => { void queries.refreshCatalog(); },
});
async function refreshOpenSession() {
    const selected = doc, captured = sessionAudience();
    if (!selected || !identity || selected.sessionId === expiredSessionId || retiredStructureSessions.has(selected.sessionId))
        return;
    try {
        await requestJson("session/keepalive", { sessionId: selected.sessionId }, { policy: "currentDocument", signal: AbortSignal.timeout(10000) });
    }
    catch (error) {
        const current = sessionAudience();
        if (doc !== selected || (["authorization", "credential", "actor", "generation", "deployment"] as const).some(key => captured[key] !== current[key]))
            return;
        if (error instanceof HostedError && error.http === 410 && error.code === "sessionExpired") {
            expiredSessionId = selected.sessionId;
            compareRequired = true;
            knowledgeAuthorChanged();
            clearTimeout(draftTimer);
            try {
                retain();
                status(uiMessage("hostedShell.sessionExpiredDraftUndoRetained"));
            }
            catch {
                status(uiMessage("hostedShell.sessionExpiredRecoveryUnavailable"));
            }
            controls();
        }
    }
}
let statusRevision = 0;
const status = (text: UiText) => { statusRevision++; setUiText(el("status"), text); };
const office: HostedOffice = new HostedOffice(el("office"), requestJson, () => doc ? {
    resource: doc.resource, source: source.value, sessionId: doc.sessionId, baseId: doc.baseId, serial: source.serial, paused: source.pausedSession, dirty: source.value !== doc.source || compareRequired, pending: !!draft?.pending || history.hasPending(doc.resource),
} : null, () => source.flush(), () => { void list().catch(e => status(e instanceof Error ? errorUiText(e) : uiMessage("hostedShell.refreshDocumentListFailed"))); }, {
    identity: hostedIdentity, basis: () => source.historyBasis(true), embeddedQueries: () => source.outputSelections(), authorizationChanged: authorizationsChanged,
});
const queries = new HostedQuery(el("query"), { request: requestJson, runQuery: runHostedQuery }, openQueryResource, (id, metadata) => showOfficeQuery(id, metadata), {
    context: () => doc ? { resource: doc.resource, sessionId: doc.sessionId, baseId: doc.baseId, source: source.value, serial: source.serial, inputId: source.authorInputId, writable: doc.rights.write && source.viewMode !== "read", pending: !!draft?.pending, compare: compareRequired, definitionReservations: draft?.definitionReservations } : null,
    prepareBasis: () => source.prepareQueryBasis(),
    apply: (patches, basis) => source.applyQueryPatches(patches, basis, "input.query.definition.proposal"),
    authorInputs,
    reservations: (resource, receipts, includeReserved = false) => {
        if (!doc || !draft || resource !== doc.resource) {
            // Explicit cancellation or admission can be verified in the
            // query panel while another document owns the visible editor.
            if (receipts.some(receipt => receipt.status === "admitted" || receipt.status === "cancelled")) {
                const cached = draftCache.read(resource);
                if (cached?.definitionReservations?.length) {
                    const remaining = mergeDefinitionReservations(cached.definitionReservations, receipts);
                    if (remaining.length !== cached.definitionReservations.length)
                        draftCache.write(resource, { ...cached, definitionReservations: remaining });
                }
            }
            return;
        }
        draft.definitionReservations = mergeDefinitionReservations(draft.definitionReservations ?? [], receipts, includeReserved);
        retain();
    },
}, () => source.queryInputsChanged(), navigateResource, queryFieldActions);
async function showHostedStructure(kind: "graph" | "headings"): Promise<void> {
    if (selectHostedPanel("knowledge-links")) await knowledgeLinks.showStructure(kind);
}
const knowledgeLinks = new HostedKnowledgeLinks(el("knowledge-links"), requestJson, {
    capturePanelHandoff,
    activation: () => panelActivation.signal,
    captureNavigationInput: () => source.captureNavigationInput(),
    notify: status,
    captureLocation: () => {
        const action = actionVersion, notice = statusRevision;
        const current = source.captureLocation();
        return () => actionVersion === action && statusRevision === notice && !hostedFilterFocused() && current();
    },
    identity: hostedIdentity,
    context: () => doc && identity && !source.pausedSession ? { actor: identity.actor, deployment: identity.deployment, generation: identity.generation, credential: token, epoch: requestEpoch, authorization: authorizationEpoch, resource: doc.resource, sessionId: doc.sessionId, source: source.value, serial: source.serial, inputId: source.authorInputId, writable: doc.rights.write && source.viewMode !== "read", pending: !!draft?.pending || history.hasPending(doc.resource), compare: compareRequired } : null,
    flush: async () => { await source.historyBasis(true); },
    apply: async (patches, basis, event) => { retain(); await source.applyQueryPatches(patches, basis, event); },
    navigate: (reference, navigation) => reference.startsWith("weftext-resource://") ? navigateResource(reference, navigation) : navigateReference(reference, navigation),
    readBacklinkSource: readHostedBacklinkSource,
    select: (from, to) => source.selectSourceRange(from, to),
    revealRendered: heading => source.revealRendered(heading.key, heading),
    authorizationChanged: (message, current) => { clearDisplay(message); void confirmIdentity({ ...identity!, ...current }).catch(error => status(errorUiText(error))); },
});
function hostedIdentity() { return identity ? { actor: identity.actor, deployment: identity.deployment, generation: identity.generation, credential: token, authorization: authorizationEpoch } : null; }
async function readSharedProcessingDefaults() {
    const original = sessionAudience();
    const profile = await requestJson<{
        source: string;
        basis: string;
    }>("library/read", { role: "settings" }, { policy: "scoped" });
    const current = sessionAudience();
    if ((["authorization", "credential", "actor", "generation", "deployment"] as const).some(key => original[key] !== current[key]))
        throw new UiError(uiMessage("hostedShell.sharedSettingsReadPermissionChanged"));
    const settings = JSON.parse(profile.source) as {
        version?: unknown;
        processing?: unknown;
    };
    if (settings.version !== 1)
        throw new UiError(uiMessage("hostedShell.sharedSettingsVersionUnknown"));
    return { processing: settings.processing == null ? null : decodeProcessingDocument(settings.processing), source: uiMessage("hostedShell.sharedProcessingDefaults"), baseId: profile.basis };
}
function authorizationsChanged(message: UiText, current: {
    actor: string;
    deployment: string;
    generation: number;
}) {
    clearDisplay(message);
    if (identity)
        void confirmIdentity({ ...identity, ...current }).catch(error => status(errorUiText(error)));
}
const citations = new HostedCitations(el("citations"), requestJson, {
    identity: hostedIdentity,
    context: () => doc && identity && !source.pausedSession ? { actor: identity.actor, deployment: identity.deployment, generation: identity.generation, credential: token, epoch: requestEpoch, authorization: authorizationEpoch, resource: doc.resource, sessionId: doc.sessionId, source: source.value, serial: source.serial, inputId: source.authorInputId, writable: doc.rights.write && source.viewMode !== "read", pending: !!draft?.pending || history.hasPending(doc.resource), compare: compareRequired } : null,
    basis: () => source.historyBasis(true), apply: async (patches, basis) => { retain(); await source.applyQueryPatches(patches, basis, "input.citation.proposal"); },
    authorInputs, selection: () => source.selection, select: (from, to) => source.selectSourceRange(from, to), navigate: navigateReference, authorizationChanged: authorizationsChanged,
});
function knowledgeAuthorChanged() { knowledgeLinks.documentChanged(); citations.documentChanged(); }
const navigationRegistry = new HostedNavigationRegistry(el("navigation-registry"), requestJson, { authorInputs, identity: hostedIdentity, authorizationChanged: authorizationsChanged, registryChanged: () => queries.environmentChanged(uiMessage("hostedShell.tagStructureChangedQueryMustRerun")) });
const contentImport = new HostedContentImport(el("content-import"), requestJson, { identity: hostedIdentity, authorizationChanged: authorizationsChanged, open: openQueryResource });
const recognitionPanel = new LazyRecognitionPanel({
    request: (path, body) => requestJson(`recognition${path}`, body, { policy: "scoped" }),
    identity: () => identity ? JSON.stringify([identity.deployment, identity.actor, identity.generation]) : null,
    target: () => null,
    notify: message => status(message),
    created: async (receipt) => {
        const ref = receipt.nodeRefs[0];
        if (!ref)
            throw new UiError(uiMessage("hostedShell.newNoteNoIndependentRead"));
        await navigateReference(`weftext-node://${ref.workspaceId}/${ref.nodeId}`);
    },
});
const recognitionButton = document.createElement("button");
recognitionButton.type = "button";
setUiText(recognitionButton, uiMessage("shell.importRecognition"));
recognitionButton.onclick = () => { void recognitionPanel.open().catch(error => status(error instanceof Error ? errorUiText(error) : uiMessage("hostedShell.recognitionUnavailable"))); };
el("workspace").querySelector("article > .actions")!.append(recognitionButton);
const ownerBackup = new HostedOwnerBackup(el("owner-backup"), requestJson, { identity: hostedIdentity, authorizationChanged: authorizationsChanged });
const history = new HostedHistory(el("history-list"), requestJson, {
    capturePanelHandoff,
    context: () => doc && draft ? { resource: doc.resource, sessionId: doc.sessionId, path: `resource:${doc.resource}`, root: "", baseId: doc.baseId, baseSource: doc.source, source: source.value, serial: source.serial, inputId: source.authorInputId, inputRevision: acknowledgedHostedInput(doc), dirty: source.value !== doc.source, readOnly: !doc.rights.write || source.viewMode === "read", savePending: !!draft.pending, unresolvedSave: compareRequired } : null,
    basis: hostedHistoryBasis, pendingChanged: scope => {
        controls();
        if (scope === "readOnly")
            return;
        queries.authorChanged();
        knowledgeAuthorChanged();
        scheduleCurrentDraft();
    }, restored: acknowledgeHistory, finishUnavailable: finishUnavailableHistory,
});
const library = new HostedLibrary(el("library"), requestJson, async (role) => {
    const epoch = requestEpoch;
    await source.flush();
    if (epoch !== requestEpoch)
        return;
    source.refreshEnvironment();
    queries.environmentChanged();
    knowledgeLinks.environmentChanged();
    el<HTMLIFrameElement>("render").srcdoc = "";
    el("render").hidden = true;
    if (role === "schema" || role === "rules")
        await queries.refreshCatalog();
    if (epoch === requestEpoch)
        status(uiMessage("hostedShell.libraryConfigurationCommitted"));
}, authorInputs);
const media: HostedMedia = new HostedMedia(el("media"), requestJson, context => review.mediaChanged(context), context => review.openMedia(context));
let structureDocuments: {
    resource: string;
    title: string;
}[] = [];
function structureInputCurrent() {
    const selected = doc, epoch = requestEpoch, audience = sessionAudience(), baseId = selected?.baseId;
    const text = source.value, serial = source.serial, inputId = source.authorInputId, paused = source.pausedSession;
    return () => doc === selected && requestEpoch === epoch && sessionAudienceCurrent(audience)
        && selected?.baseId === baseId && source.pausedSession === paused && !source.composing
        && source.serial === serial && source.authorInputId === inputId && source.value === text;
}
function retireStructureWriter(selected: Doc) {
    retiredStructureSessions.add(selected.sessionId);
    retiredStructureSources.add(selected.resource);
    clearTimeout(draftTimer);
    clearNodeNavigation();
    compareRequired = true;
    knowledgeAuthorChanged();
    controls();
}
function rememberStructureMove(receipt: StructureReceipt, intent: StructureRequest) {
    const node = receipt.result?.nodeRef;
    if (receipt.status === "committed" && intent.source && node && receipt.result && ["rename", "move", "restore"].includes(intent.kind))
        draftCache.rememberMove(`weftext-node://${node.workspaceId}/${node.nodeId}`, intent.source, receipt.result.resource, receipt.operationId);
}
const structures = new HostedStructure(el("structure"), requestJson, {
    checkSource: checkStructureSource,
    rememberMove: rememberStructureMove,
    protect: async (intent, phase) => {
        const epoch = requestEpoch, selected = doc;
        await source.flush();
        if (epoch !== requestEpoch || doc !== selected)
            throw new UiError(uiMessage("hostedShell.structureProtectionBodyOrUserChanged"));
        retain();
        const verify = checkStructureSource(intent) && phase === "commit";
        if (selected && draft && intent.source === selected.resource) {
            if (draft.pending || history.hasPending(selected.resource))
                throw new UiError(uiMessage("hostedShell.originalSaveRestoreUnverified"));
            if (source.pausedSession) {
                if (verify) return verifyStructureSource(intent);
                if (phase === "commit" || intent.kind === "restore")
                    return;
                throw new UiError(uiMessage("hostedShell.structureSessionPaused"));
            }
            // flush() keeps visual writers mounted. Both remote waits must
            // still belong to this exact input, even after an edit and undo.
            const current = structureInputCurrent(), before = draft;
            const reference = await readDocumentReference(selected);
            if (!current() || draft !== before || draft.pending || history.hasPending(selected.resource))
                throw new UiError(uiMessage("hostedShell.bodySessionChangedDuringCheck"));
            const protectedDraft = draft = bindHostedDraftReference(draft, reference);
            retain();
            const revision = await persistHostedDraft(selected);
            if (verify && current()) await verifyStructureSource(intent);
            if (!current() || draft !== protectedDraft || draft.pending || history.hasPending(selected.resource)
                || acknowledgedHostedInput(selected) !== revision)
                throw new UiError(uiMessage("hostedShell.draftProtectionUserOrObjectChanged"));
            checkStructureSource(intent);
            retain();
            if (phase === "commit" && ["rename", "move", "trash", "restore"].includes(intent.kind)) {
                source.pauseSession();
                retireStructureWriter(selected);
            }
        } else if (verify) await verifyStructureSource(intent);
    },
    changed: async (receipt, intent) => {
        const epoch = requestEpoch;
        const node = receipt.result?.nodeRef;
        if (intent.source && node && ["rename", "move", "trash", "restore"].includes(intent.kind)) {
            source.pauseRetainedAlias(intent.source, `weftext-node://${node.workspaceId}/${node.nodeId}`);
        }
        if (doc && draft && !source.pausedSession && intent.source === doc.resource && ["rename", "move", "trash", "restore"].includes(intent.kind)) {
            // The server has already committed (e.g. an original-operation
            // lookup). Fence old I/O even if the visual writer cannot detach.
            const selected = doc;
            retireStructureWriter(selected);
            try { source.pauseSession(selected.sessionId); }
            finally {
                // The old writer must stop even if storing the draft fails.
                // Keep the local proposal when IME has delayed detachment.
                controls();
                try { retain(); }
                finally { rememberStructureMove(receipt, intent); }
            }
        } else rememberStructureMove(receipt, intent);
        await list();
        if (epoch !== requestEpoch)
            return;
        await queries.refreshCatalog();
        if (epoch !== requestEpoch)
            return;
        await media.refresh();
        if (epoch === requestEpoch)
            status(uiMessage("hostedShell.structureCommittedDraftRetained"));
    },
    open: openStructureResult,
});
async function openStructureResult(result: NonNullable<StructureReceipt["result"]>, intent: StructureRequest): Promise<void> {
    if (!result.canOpen || !result.nodeRef)
        throw new UiError(uiMessage("hostedShell.structureResultNoBodyRead"));
    const relocated = ["rename", "move", "restore"].includes(intent.kind);
    // Finishing a committed rename may detach the old session now that IME
    // has settled. Capture the navigation owner after that local handoff.
    if (relocated && source.pausedSession) source.pauseSession();
    const navigation = await prepareHostedNavigation();
    if (!navigation?.current()) return;
    const inputCurrent = structureInputCurrent();
    const current = () => navigation.current() && inputCurrent();
    const expected = `weftext-node://${result.nodeRef.workspaceId}/${result.nodeRef.nodeId}`;
    await open(result.resource, { current, expectedReference: expected, relocatedFrom: relocated ? intent.source : undefined });
}
let stableReference: HostedStableReference | undefined;
let nodeNavigationVersion = 0, navigationIntent = 0;
// Installation rebuilds document-bound panels, unlike the independent
// navigation search. A newer edit there owns the current document.
for (const event of ["focusin", "beforeinput", "compositionstart", "input"])
    inspector.addEventListener(event, e => {
        if (e.target instanceof Element && e.target.closest("input,textarea,select,[contenteditable=true]"))
            navigationIntent++;
    }, true);
function clearNodeNavigation() { navigationIntent++; invalidateNodeResults(); }
function invalidateNodeResults() { nodeNavigationVersion++; el("node-navigation").replaceChildren(); el("node-navigation").hidden = true; }
function nodeAudience(): HostedNodeAudience { return { epoch: requestEpoch, authorization: authorizationEpoch, credential: token, actor: identity?.actor, deployment: identity?.deployment, generation: identity?.generation, sessionId: doc?.sessionId, source: source.value, serial: source.serial, navigation: nodeNavigationVersion }; }
function nodeNavigationMessage(reference: string, message: UiText, onlyOpen = false) {
    const host = el("node-navigation");
    host.hidden = false;
    host.replaceChildren();
    const original = document.createElement("input");
    original.readOnly = true;
    original.value = reference;
    setUiAttr(original, "aria-label", uiMessage("hostedShell.originalStableFragmentLink"));
    const text = document.createElement("p");
    setUiText(text, message);
    text.setAttribute("role", "status");
    setUiAttr(text, "aria-label", uiMessage("hostedShell.stableFragmentLocationResult"));
    host.append(original, text);
    if (onlyOpen) {
        const base = reference.split("#", 1)[0], button = document.createElement("button");
        setUiText(button, uiMessage("hostedShell.openNoteWithoutFragment"));
        button.type = "button";
        button.onclick = () => { void navigateReference(base).catch(error => status(error instanceof Error ? errorUiText(error) : uiMessage("hostedShell.targetUnavailable"))); };
        host.append(button);
    }
    return text;
}
async function navigateResource(reference: string, navigation?: HostedLinkNavigation) {
    const epoch = authorizationEpoch, current = capturePanelHandoff(), original = doc;
    if (doc) {
        const inputCurrent = source.captureNavigationInput();
        await source.flush();
        if (!inputCurrent() || epoch !== authorizationEpoch || original !== doc || !current() || navigation && !navigation.current())
            return;
        retain();
    }
    if (!selectHostedPanel("media")) throw new UiError(uiMessage("hostedMedia.resourceUnavailable"));
    inspectorBody.scrollTop = 0;
    await media.openReference(reference);
}
async function prepareHostedNavigation(navigation?: HostedLinkNavigation) {
    if (busy)
        throw new UiError(uiMessage("hostedShell.operationCheckingKeepLinkDraft"));
    const epoch = requestEpoch, action = actionVersion, activation = panelActivation.signal;
    const inputCurrent = source.captureNavigationInput();
    const active = () => inputCurrent() && !activation.aborted && epoch === requestEpoch && action === actionVersion && !busy
        && (!navigation || navigation.current());
    try { await source.flush(); }
    catch (error) { if (active()) throw error; return; }
    if (!active())
        return;
    retain();
    clearNodeNavigation();
    const captured = nodeAudience();
    const current = () => active() && sameHostedNodeAudience(captured, nodeAudience());
    return { captured, current, activation };
}
async function navigateReference(reference: string, navigation?: HostedLinkNavigation) {
    const locationCurrent = source.captureLocation();
    const intent = await prepareHostedNavigation(navigation);
    if (!intent?.current()) return;
    const { captured, current, activation } = intent;
    // Installing a different document can remove the focused filter. Check the
    // original interaction before installation, not just before selecting text.
    const canInstall = () => current() && locationCurrent();
    const failed = (message: UiText, onlyOpen = false) => {
        if (navigation) navigation.failed(message, onlyOpen);
        else nodeNavigationMessage(reference, message, onlyOpen);
    };
    let staged: Doc | undefined, adopted = false, adoptedAudience: ReturnType<typeof nodeAudience> | undefined;
    const pending = !navigation && nodeNavigationMessage(reference, uiMessage("hostedShell.resolvingAuthorizedLink"));
    const retire = () => { if (pending && pending.isConnected) clearNodeNavigation(); };
    activation.addEventListener("abort", retire, { once: true });
    try {
        const parts = nodeReferenceParts(reference), resolved = await requestJson<HostedNodeResolution>("navigation/resolve", { reference }, { policy: "scoped" });
        if (!current())
            return;
        if (!resolved.resource || resolved.reference !== reference)
            throw new UiError(uiMessage("hostedShell.stableLinkReceiptMismatch"));
        if (parts.fragment === undefined) {
            if (resolved.canOpen !== true)
                throw new UiError(uiMessage("hostedShell.stableLinkTargetUnavailable"));
            await open(resolved.resource, { current: canInstall, opened: navigation?.opened, expectedReference: parts.base });
            return;
        }
        // The saved label result cannot qualify an actor's recovered or local Draft.
        const currentTarget = doc?.resource === resolved.resource;
        if (currentTarget && draft?.pending)
            throw new UiError(uiMessage("hostedShell.targetSaveUnverified"));
        const prior = doc;
        let target: Doc, targetDraft: HostedDraft, targetReference: string | undefined, retainedAlias: string | undefined, alternatives: string[] = [];
        if (currentTarget) {
            target = doc!;
            targetDraft = draft!;
        }
        else {
            if (!canInstall()) return;
            staged = await requestJson<Doc>("open", { resource: resolved.resource }, { policy: "scoped" });
            target = staged;
            if (!canInstall())
                return;
            if (target.resource !== resolved.resource)
                throw new UiError(uiMessage("hostedShell.stagedTargetAuthorizedMismatch"));
            targetReference = await readDocumentReference(target);
            if (!canInstall())
                return;
            if (targetReference !== parts.base)
                throw new UiError(uiMessage("hostedShell.stagedTargetAuthorizedMismatch"));
            let local: HostedDraft | undefined;
            try {
                local = cached(target.resource);
            }
            catch {
                throw new UiError(uiMessage("hostedShell.targetRecoveryUnparseable"));
            }
            const choice = draftForOpen(target, parts.base, local);
            retainedAlias = choice.alias;
            alternatives = choice.alternatives;
            const retained = choice.draft;
            targetDraft = retained === undefined && target.recoveredDraft == null ? hostedDocumentDraft(target) : nodeTargetDraft(target.source, target.recoveredDraft, target.recoveredDraftBaseSource, retained);
        }
        if (!currentTarget) {
            targetDraft = bindHostedDraftReference(qualifyHostedDraft(target, targetDraft), targetReference!);
            targetDraft.inputId ??= retainedAlias && retainedAlias === prior?.resource ? source.authorInputId : crypto.randomUUID();
        }
        const inputId = currentTarget ? source.authorInputId : targetDraft.inputId!;
        const basis: HostedNodeBasis = { sessionId: target.sessionId, source: currentTarget ? source.value : targetDraft.source, serial: currentTarget ? source.serial : source.retainedSourceSerial(retainedAlias ?? target.resource, targetDraft.source), sourceHash: await nodeSourceHash(currentTarget ? source.value : targetDraft.source) };
        if (!current())
            return;
        await requestJson("editor/map", basis, { policy: currentTarget ? "currentDocument" : "scoped" });
        if (!current())
            return;
        const lookup = { ...basis, reference };
        let result: HostedNodeFragmentResult;
        for (let retries = 0; ; retries++) {
            try {
                result = await requestJson<HostedNodeFragmentResult>("navigation/fragment", lookup, { policy: "scoped" });
                break;
            } catch (error) {
                if (!(error instanceof HostedError) || error.http !== 429 || error.code !== "busy" || retries >= 5)
                    throw error;
                if (!current()) return;
                await new Promise(resolve => setTimeout(resolve, 500));
                if (!current()) return;
            }
        }
        if (!canInstall())
            return;
        const origin = nodeFragmentOrigin(result, target.resource, reference, basis);
        if (!origin) {
            const reason = { missing: uiMessage("hostedShell.fragmentLabelMissingInDraft"), ambiguous: uiMessage("hostedShell.fragmentLabelAmbiguousInDraft"), unavailable: uiMessage("hostedShell.fragmentLabelNotExactlyLocatable"), found: uiMessage("hostedShell.fragmentLabelExactRangeMissing") }[result.fragment.status];
            failed(displayMessage("hostedShell.fragmentFailureBodyUndoRetained", { p0: uiDisplayParameter(reason) }), true);
            return;
        }
        if (!currentTarget) {
            await retain();
            if (!canInstall() || !await verifyOpenAuthority(captured) || !canInstall())
                return;
            installDocument(target, targetDraft, targetReference!, false, retainedAlias, alternatives);
            adopted = true;
            if (prior)
                void closeOwnedSession(prior.sessionId, captured).catch(() => {});
            scheduleCurrentDraft();
        }
        adoptedAudience = nodeAudience();
        navigation?.opened();
        if (hostedFilterFocused()) return;
        source.locateNodeFragment(origin, { sessionId: target.sessionId, source: basis.source, serial: basis.serial, inputId });
        nodeNavigationMessage(reference, displayMessage("hostedShell.fragmentExactlyLocatedInDraft", { p0: uiDisplayParameter(result.fragment.label) }));
        status(uiMessage("hostedShell.fragmentLocatedBodyUnsaved"));
    }
    catch (error) {
        if (adoptedAudience ? sameHostedNodeAudience(adoptedAudience, nodeAudience()) : canInstall()) {
            const message = displayMessage("hostedShell.fragmentFailureCurrentBodyRetained", { p0: uiDisplayParameter(error instanceof Error ? errorUiText(error) : uiMessage("hostedShell.fragmentLocationIncomplete")) });
            failed(message, reference.includes("#"));
            status(message);
        }
    }
    finally {
        activation.removeEventListener("abort", retire);
        retire();
        // Never send an old actor's temporary session to the newly connected actor.
        if (staged && !adopted) {
            try { await closeOwnedSession(staged.sessionId, captured); }
            catch (error) { if (canInstall()) throw error; }
        }
    }
}
async function readHostedBacklinkSource(target: HostedLinksNode, accepts: () => boolean): Promise<{ title: string; source: string } | undefined> {
    const captured = sessionAudience(), originSession = doc?.sessionId;
    const current = () => doc?.sessionId === originSession && sessionAudienceCurrent(captured) && accepts();
    const unavailable = () => new UiError(uiMessage("knowledge.backlinkSourceUnavailable"));
    if (!current()) return;
    const { workspaceId, nodeId } = target.nodeRef;
    if (!target.canOpen || !target.resource || !workspaceId || !nodeId || target.reference !== `weftext-node://${workspaceId}/${nodeId}`)
        throw unavailable();
    const resolved = await requestJson<HostedNodeResolution & { readOnly: boolean; nodeRef: HostedLinksNode["nodeRef"] }>(
        "navigation/resolve", { reference: target.reference }, { policy: "scoped" },
    );
    if (!current()) return;
    if (!resolved || resolved.readOnly !== true || resolved.canOpen !== true || resolved.resource !== target.resource
        || resolved.reference !== target.reference || resolved.nodeRef?.workspaceId !== workspaceId || resolved.nodeRef?.nodeId !== nodeId)
        throw unavailable();
    return readHostedSavedSource(resolved.resource, current, target.reference);
}

/** A source preview may never adopt its temporary session as the author document. */
async function readHostedSavedSource(resource: string, accepts: () => boolean, expectedReference?: string): Promise<{ title: string; source: string } | undefined> {
    const captured = sessionAudience(), originSession = doc?.sessionId;
    const current = () => doc?.sessionId === originSession && sessionAudienceCurrent(captured) && accepts();
    const unavailable = () => new UiError(uiMessage(expectedReference ? "knowledge.backlinkSourceUnavailable" : "hostedShell.targetUnavailable"));
    if (!current()) return;
    const staged = await requestJson<Doc>("open", { resource }, { policy: "scoped" });
    try {
        if (!current()) return;
        if (typeof staged?.sessionId !== "string" || !staged.sessionId || staged.sessionId === originSession
            || staged.resource !== resource || staged.rights?.read !== true
            || typeof staged.source !== "string" || typeof staged.title !== "string")
            throw unavailable();
        if (expectedReference) {
            const reference = await readDocumentReference(staged);
            if (!current()) return;
            if (reference !== expectedReference) throw unavailable();
        }
        return { title: staged.title, source: staged.source };
    } finally {
        if (typeof staged?.sessionId === "string" && staged.sessionId && staged.sessionId !== originSession && staged.sessionId !== doc?.sessionId)
            await closeOwnedSession(staged.sessionId, captured).catch(error => { if (current()) throw error; });
    }
}

interface HostedSearchPreview { trigger: HTMLButtonElement; retire?: () => void }
let hostedSearchPreview: HostedSearchPreview | undefined;

function retireHostedSearchPreview(): void {
    const preview = hostedSearchPreview;
    hostedSearchPreview = undefined;
    preview?.trigger.removeAttribute("aria-busy");
    preview?.retire?.();
}

async function previewHostedSearchSource(resource: string, trigger: HTMLButtonElement): Promise<void> {
    if (busy || hostedSearchPreview || !identity) return;
    const captured = sessionAudience(), epoch = requestEpoch, canShow = capturePanelHandoff();
    const preview: HostedSearchPreview = { trigger };
    hostedSearchPreview = preview;
    trigger.setAttribute("aria-busy", "true");
    const accepts = () => hostedSearchPreview === preview && canShow() && epoch === requestEpoch && sessionAudienceCurrent(captured)
        && trigger.isConnected && !trigger.closest("[hidden],[inert]");
    try {
        const opened = await readHostedSavedSource(resource, accepts);
        if (!opened || !accepts()) return;
        const latest = await requestJson<Me>("me", undefined, { policy: "identity" });
        if (!accepts()) return;
        if (latest.actor !== captured.actor || latest.deployment !== captured.deployment || latest.generation !== captured.generation) {
            clearDisplay(uiMessage("hostedShell.authorizationChangedRefreshDocuments"));
            await confirmIdentity(latest);
            return;
        }
        const title = displayMessage("librarySearch.previewSourceTitle", { p0: uiDisplayParameter(opened.title) });
        const dialog = showSavedSourcePreview(title, uiMessage("librarySearch.sourceLocationMissing"), opened.source, undefined, trigger);
        preview.retire = dialog.retire;
        await dialog.result;
    } catch (error) {
        if (accepts()) status(error instanceof Error ? errorUiText(error) : uiMessage("hostedShell.targetUnavailable"));
    } finally {
        if (hostedSearchPreview === preview) retireHostedSearchPreview();
    }
}

async function openQueryResource(resource: string) {
    const intent = await prepareHostedNavigation();
    if (!intent?.current()) return;
    try { await open(resource, intent); }
    catch (error) { if (intent.current()) throw error; }
}
function clearDisplay(message: UiText, clearToken = false) {
    structureRecovery = { definitions: false, restores: false };
    closeNavigationDrawer();
    retireHostedSearchPreview();
    let captureFailure: unknown;
    try {
        hostedCapture?.retireAuthorization();
    }
    catch (error) {
        captureFailure = error;
    }
    try {
        hostedCapture?.dispose();
    }
    catch (error) {
        captureFailure ??= error;
    }
    hostedCapture = undefined;
    captureVersion++;
    capturePanel.replaceChildren();
    capturePanel.hidden = true;
    interfaceLocale?.dispose();
    interfaceLocale = undefined;
    let personalFailure = false;
    try {
        persistPersonalInputs();
    }
    catch {
        personalFailure = true;
    }
    verifiedPersonalAudience = "";
    retirePersonalCopy();
    personalInputList.replaceChildren();
    el("personal-inputs").replaceChildren();
    el("personal-inputs").hidden = true;
    personalControls.clear();
    releaseViewSessions();
    clearTimeout(draftTimer);
    expiredSessionId = undefined;
    everydayNavigation.clear();
    everydayBar.replaceChildren();
    openDocumentTitles.clear();
    openDocumentButtons.clear();
    documentTabs.replaceChildren();
    wideHostedPanel = null;
    closeHostedInspector();
    resetLayoutComposition();
    document.querySelectorAll<HTMLDialogElement>(".everyday-dialog").forEach(dialog => { dialog.close(); dialog.remove(); });
    // Logout retires its pending action. A new login may start immediately;
    // the former action's catch/finally cannot change the new account's UI.
    if (clearToken) {
        actionVersion++;
        busy = false;
    }
    retiredStructureSessions.clear();
    retiredStructureSources.clear();
    structureDocuments = [];
    clearNodeNavigation();
    requestEpoch++;
    authorizationEpoch++;
    doc = undefined;
    draft = undefined;
    compareRequired = false;
    cachePrefix = "";
    stableReference = undefined;
    draftCache.clearMemory();
    const clearErrors: unknown[] = captureFailure ? [captureFailure] : [];
    // A blocked storage provider must never stop the remaining protected views
    // from disposing their in-memory capabilities and visible content.
    for (const clear of [() => latexAuthoring.clear(), () => diagramAuthoring.clear(), () => source.clear(), () => knowledgeLinks.clear(), () => citations.clear(), () => navigationRegistry.clear(), () => contentImport.clear(), () => recognitionPanel.revoke(), () => ownerBackup.clear(), () => fields.clear(), () => review.clear(), () => queries.clear(), () => office.clear(), () => history.clear(), () => library.clear(), () => media.clear(), () => structures.clear()]) {
        try {
            clear();
        }
        catch (error) {
            clearErrors.push(error);
        }
    }
    replaceUiChildren(el("documents"));
    setUiText(el("title"), uiMessage("hostedShell.selectDocument"));
    setUiText(el("current"), "");
    el("stable-link").hidden = true;
    el<HTMLInputElement>("node-reference").value = "";
    el<HTMLIFrameElement>("render").srcdoc = "";
    el("render").hidden = true;
    el("moved-draft").hidden = true;
    el("moved-source").replaceChildren();
    el("comparison").hidden = true;
    el("history-list").hidden = true;
    const remove = (key: string) => {
        try {
            sessionStorage.removeItem(key);
        }
        catch (error) {
            clearErrors.push(error);
        }
    };
    try {
        for (const key of Object.keys(sessionStorage))
            if (key.startsWith("weftext-hosted-draft:") || key.startsWith("weftext-hosted-draft-text:") || key.startsWith("weftext-hosted-move:"))
                remove(key);
    }
    catch (error) {
        clearErrors.push(error);
    }
    if (clearToken) {
        token = "";
        identity = undefined;
        remove("weftext-hosted-token");
        remove("weftext-hosted-identity");
        el("workspace").hidden = true;
        el("login").hidden = false;
        el("logout").hidden = true;
    }
    controls();
    locale.set("zh-CN");
    mountInterfaceLocale();
    status(() => uiTextValue(clearErrors.length ? displayMessage("hostedShell.protectedDisplayClearStorageFailure", { p0: uiDisplayParameter(message) }) : message) + uiTextValue(personalFailure ? uiMessage("hostedShell.personalInputMemoryAfterClearSuffix") : ""));
}
function syncPersonalInputRecovery() {
    try {
        const audience = personalAudience();
        el("personal-input-recovery").hidden = !audience || (!personalInputs.list(audience).length && !personalInputs.notice(audience));
    }
    catch {
        el("personal-input-recovery").hidden = !personalAudience();
    }
}
function controls() {
    renderEverydayBar();
    renderHostedDocumentTabs();
    syncHostedPanels();
    for (const button of el("documents").querySelectorAll<HTMLButtonElement>("button"))
        button.disabled = busy;
    syncPersonalInputRecovery();
    for (const id of ["latex", "diagram"])
        el<HTMLButtonElement>(id).disabled = !authoringEditable();
    el<HTMLButtonElement>("save").disabled = busy || !doc?.rights.write || source.pausedSession || compareRequired || !!draft?.pending || !!doc && (history.hasPending(doc.resource) || unresolvedPersonalSave(doc));
    for (const id of ["preview", "reopen"])
        el<HTMLButtonElement>(id).disabled = busy || !doc || source.pausedSession && id === "preview";
    el<HTMLButtonElement>("download").disabled = busy || !doc?.rights.download || source.pausedSession;
    el<HTMLButtonElement>("history").disabled = busy || !doc?.rights.history || source.pausedSession;
    const rereadComparison = compareRequired && !!doc && comparisonRereadRequired.has(doc);
    el<HTMLButtonElement>("rebase").disabled = busy || !doc?.rights.write || source.pausedSession || !!draft?.pending || !compareRequired || rereadComparison;
    const reread = el<HTMLButtonElement>("comparison-reread");
    reread.hidden = !rereadComparison;
    reread.disabled = busy || !rereadComparison;
    el<HTMLButtonElement>("copy-reference").disabled = busy || !stableReference || stableReference.sessionId !== doc?.sessionId;
}
async function confirmIdentity(next: Me): Promise<void> {
    structureRecovery = { definitions: false, restores: false };
    identity = next;
    verifiedPersonalAudience = "";
    const epoch = authorizationEpoch, credential = token, audience = JSON.stringify([next.deployment, next.actor]);
    try {
        await personalInputs.open(audience);
    }
    catch (error) {
        if (identity === next && epoch === authorizationEpoch && credential === token)
            status(errorUiText(error));
    }
    if (identity !== next || epoch !== authorizationEpoch || credential !== token)
        return;
    verifiedPersonalAudience = audience;
    sessionStorage.setItem("weftext-hosted-identity", JSON.stringify(next));
    controls();
}
function showPersonalInputs(): void {
    const audience = personalAudience();
    if (!audience)
        throw new UiError(uiMessage("hostedShell.reauthenticateOriginalAccount"));
    const panel = el("personal-inputs");
    panel.hidden = false;
    if (personalInputList.parentElement !== panel)
        panel.replaceChildren(personalInputList, personalCopyMount);
    const epoch = authorizationEpoch, credential = token;
    const current = () => personalAudience() === audience && authorizationEpoch === epoch && token === credential;
    renderPersonalInputs(personalInputList, personalInputs, audience, {
        retry: async () => {
            if (!current()) throw new UiError(uiMessage("hostedShell.recoveryAccountOrAuthorizationChanged"));
            await observePersonalWrite(personalInputs.retry(audience), audience);
        },
        restore: record => restorePersonalInput(record, audience), operation: record => recoverPersonalOperation(record, audience),
        editCopy: record => editPersonalCopy(record, audience),
        editingCopy: record => personalCopyEditor?.audience === audience && personalCopyEditor.record.id === record.id,
        producers: () => personalControls.inspect().producers.filter(producer => producer.audience === audience),
        discardProducer: producer => discardRetiredPersonalProducer(producer, audience),
        changed: () => {
            if (current()) {
                controls();
                showPersonalInputs();
            }
        },
    });
}
function personalCopyCurrent(editor: HostedPersonalCopy | undefined): editor is HostedPersonalCopy {
    return !!editor && personalCopyEditor === editor && editor.version === personalCopyVersion
        && editor.audience === personalAudience() && editor.epoch === authorizationEpoch && editor.credential === token;
}
function retirePersonalCopy(): void {
    personalCopyVersion++;
    const editor = personalCopyEditor;
    personalCopyEditor = undefined;
    editor?.session.retire();
    personalCopyMount.replaceChildren();
}
async function editPersonalCopy(record: PersonalInputRecord, audience: string): Promise<void> {
    if (personalCopyEditor) {
        if (personalCopyCurrent(personalCopyEditor) && (personalCopyEditor.record.id === record.id || personalCopyEditor.originalId === record.id)) {
            personalCopyEditor.textarea.focus();
            return;
        }
        throw new UiError(uiMessage("personalInput.copyActiveFinishFirst"));
    }
    record = personalInputs.current(audience, record);
    const epoch = authorizationEpoch, credential = token, version = ++personalCopyVersion, originalId = record.id;
    const focus = focusRevision;
    const current = () => version === personalCopyVersion && epoch === authorizationEpoch && credential === token && personalAudience() === audience && !personalCopyEditor;
    await verifyPersonalIdentity(audience, epoch);
    if (!current())
        throw new UiError(uiMessage("hostedShell.recoveryAccountOrAuthorizationChanged"));
    record = personalInputs.current(audience, record);
    let copy: PersonalInputRecord;
    if (isPersonalCopy(record)) {
        // Reopening this personal target is also an explicit retry of its own
        // RAM cut after a refused browser write; seeding still requires ACK.
        await observePersonalWrite(personalInputs.retry(audience), audience);
        copy = personalInputs.current(audience, record);
    }
    else
        copy = await personalInputs.createPersonalCopy(audience, record);
    if (!current())
        throw new UiError(uiMessage("hostedShell.recoveryAccountOrAuthorizationChanged"));
    const seed = personalInputs.personalCopySeed(audience, copy);
    const title = document.createElement("h3"), textarea = document.createElement("textarea"), diagnostic = document.createElement("p"), finish = document.createElement("button");
    setUiText(title, uiMessage("personalInput.copyEditorTitle"));
    textarea.value = personalInputText(copy);
    textarea.rows = 5;
    setUiAttr(textarea, "aria-label", uiMessage("personalInput.copyEditorLabel"));
    diagnostic.setAttribute("role", "status");
    finish.type = "button";
    setUiText(finish, uiMessage("personalInput.finishCopy"));
    let editor: HostedPersonalCopy;
    const session = personalControls.session(audience, epoch, copy.owner, () => personalCopyCurrent(editor), input => {
        if (!personalCopyCurrent(editor))
            return;
        if (input.kind !== "text" || input.id !== editor.record.id || input.context.slot !== PERSONAL_COPY_ONLY_SLOT || input.context.path.length !== 0 || JSON.stringify(input.context.owner) !== JSON.stringify(editor.record.owner))
            throw new UiError(uiMessage("personalInput.copyChanged"));
        try {
            const previous = personalInputs.current(audience, editor.record);
            const write = personalInputs.update(audience, [{ id: previous.id, owner: previous.owner, slot: PERSONAL_COPY_ONLY_SLOT,
                producer: { producerId: input.producerId, revision: input.producerRevision },
                origin: { baseLength: 0, pieces: [], detached: [], copyOnly: [{ id: input.id, revision: input.revision, text: input.text }], revision: input.revision } }]);
            editor.record = personalInputs.current(audience, { ...previous, sequence: previous.sequence + 1 });
            editor.retentionFailure = false;
            editor.lastWrite = observePersonalWrite(write, audience);
            void write.catch(error => { if (personalCopyCurrent(editor)) setUiText(editor.status, errorUiText(error)); });
            controls();
        }
        catch (error) {
            editor.retentionFailure = true;
            setUiText(editor.status, errorUiText(error));
        }
    }, () => editor.record.sequence);
    editor = { audience, epoch, credential, version, originalId, record: copy, session, textarea, status: diagnostic, finish, finishing: false };
    personalCopyEditor = editor;
    personalCopyMount.replaceChildren(title, textarea, finish, diagnostic);
    try {
        session.bind(textarea, PERSONAL_COPY_ONLY_SLOT, [], { personalCopy: seed });
    }
    catch (error) {
        retirePersonalCopy();
        throw error;
    }
    finish.onclick = () => { void finishPersonalCopy(editor).catch(error => { if (personalCopyCurrent(editor)) setUiText(editor.status, errorUiText(error)); }); };
    if (focus === focusRevision) textarea.focus();
}
async function finishPersonalCopy(editor: HostedPersonalCopy): Promise<void> {
    if (!personalCopyCurrent(editor) || editor.finishing)
        throw new UiError(uiMessage("personalInput.copyChanged"));
    await verifyPersonalIdentity(editor.audience, editor.epoch);
    if (!personalCopyCurrent(editor))
        throw new UiError(uiMessage("hostedShell.recoveryAccountOrAuthorizationChanged"));
    const record = personalInputs.current(editor.audience, editor.record), checkpoint = editor.session.inspect();
    if (!isPersonalCopy(record) || editor.retentionFailure || !editor.session.freeze(checkpoint))
        throw new UiError(uiMessage("personalInput.copyChanged"));
    editor.finishing = true;
    editor.finish.disabled = true;
    try {
        // Finish explicitly accepts this whole personal-copy cut. A transport
        // ACK on ordinary input never acknowledges this or the original owner.
        await observePersonalWrite(personalInputs.retry(editor.audience), editor.audience);
        if (!personalCopyCurrent(editor) || editor.session.inspect().revision !== checkpoint.revision || JSON.stringify(personalInputs.current(editor.audience, record)) !== JSON.stringify(record))
            throw new UiError(uiMessage("personalInput.copyChanged"));
        if (!editor.session.acknowledge(checkpoint, "applied"))
            throw new UiError(uiMessage("personalInput.copyChanged"));
        retirePersonalCopy();
        showPersonalInputs();
        status(uiMessage("personalInput.copyFinished"));
    }
    catch (error) {
        if (personalCopyCurrent(editor)) {
            editor.session.thaw();
            editor.finishing = false;
            editor.finish.disabled = false;
        }
        throw error;
    }
}
async function discardRetiredPersonalProducer(producer: AuthorProducerState, audience: string): Promise<void> {
    const epoch = authorizationEpoch;
    await verifyPersonalIdentity(audience, epoch);
    const current = () => personalControls.inspect().producers.find(item => item.producerId === producer.producerId);
    if (producer.audience !== audience || !producer.retired || JSON.stringify(current()) !== JSON.stringify(producer))
        throw new Error("作者表单已变化，未放弃另一代输入。");
    const records = personalInputs.list(audience).filter(record => record.producer?.producerId === producer.producerId);
    if (records.some(record => record.pending?.status === "unresolved"))
        throw new Error("原保存结果尚未核定，先查询同一编号；未放弃其输入。");
    if (personalCopyEditor?.audience === audience && records.some(record => record.id === personalCopyEditor!.record.id))
        throw new UiError(uiMessage("personalInput.copyActiveFinishFirst"));
    await Promise.all(records.map(record => observePersonalWrite(personalInputs.remove(audience, record), audience)));
    if (authorizationEpoch !== epoch || personalAudience() !== audience || JSON.stringify(current()) !== JSON.stringify(producer))
        throw new Error("处置期间作者身份已变化，未放弃新的输入。");
    if (!personalControls.acknowledge(producer, "discarded"))
        throw new Error("原退休表单已变化，未采用较早的处置。");
}
async function restorePersonalInput(record: PersonalInputRecord, audience: string): Promise<void> {
    record = personalInputs.currentSaveSelection(audience, record);
    if (isPersonalCopy(record))
        throw new UiError(uiMessage("personalInput.copyOnlyCannotRestore"));
    const selected = doc, epoch = authorizationEpoch;
    if (!selected || !draft || !selected.rights.write || compareRequired || draft.pending)
        throw new UiError(uiMessage("hostedShell.openOriginalCheckDraftAndOperation"));
    await source.flush();
    await verifyPersonalIdentity(audience, epoch);
    record = personalInputs.currentSaveSelection(audience, record);
    if (isPersonalCopy(record))
        throw new UiError(uiMessage("personalInput.copyOnlyCannotRestore"));
    if (record.owner.kind !== "body")
        throw new UiError(uiMessage("hostedShell.formCopyOnly"));
    const owner = record.owner;
    if (doc !== selected || !draft || source.value !== selected.source || draft.source !== selected.source)
        throw new UiError(uiMessage("hostedShell.existingDraftInputNotOverwritten"));
    const retained = draft;
    const basis = { sessionId: selected.sessionId, source: source.value, serial: source.serial, inputId: source.authorInputId };
    const reference = await requestJson<{
        resource: string;
        reference: string;
    }>("navigation/ref", { sessionId: selected.sessionId }, { policy: "scoped" });
    const hash = await nodeSourceHash(basis.source);
    await personalInputs.checkBodyRestore(audience, record, selected.resource);
    if (draft !== retained || retained.pending || retained.source !== selected.source || compareRequired || !selected.rights.write ||
        authorizationEpoch !== epoch || personalAudience() !== audience || doc !== selected || source.value !== basis.source || source.serial !== basis.serial || source.authorInputId !== basis.inputId)
        throw new UiError(uiMessage("hostedShell.recoveryCheckNewInputOrObjectChanged"));
    personalInputs.currentSaveSelection(audience, record);
    if (!owner.reference || reference.reference !== owner.reference || reference.resource !== selected.resource || !record.baseHash || hash !== record.baseHash)
        throw new UiError(uiMessage("hostedShell.recoveryTargetOrBaselineMismatch"));
    const restored = replayPersonalInput(record.origin, basis.source);
    source.restorePersonalInput(restored, record.origin, record.baseHash, basis);
    await retain();
    status(uiMessage("hostedShell.personalInputRestoredAsUnsavedDraft"));
}
function cached(resource: string): HostedDraft | undefined {
    return draftCache.read(resource);
}
async function connect() {
    const epoch = requestEpoch, credential = token;
    const previous = identity ?? JSON.parse(sessionStorage.getItem("weftext-hosted-identity") ?? "null") as Me | undefined;
    const next = await requestJson<Me>("me", undefined, { policy: "identity" });
    if (epoch !== requestEpoch || credential !== token)
        return;
    if (previous && (next.actor !== previous.actor || next.deployment !== previous.deployment || next.generation !== previous.generation))
        clearDisplay(uiMessage("hostedShell.authorizationUpdatedReopen"));
    await confirmIdentity(next);
    if (identity !== next || credential !== token || !personalAudience())
        return;
    mountInterfaceLocale(next);
    cachePrefix = hostedCachePrefix("draft", next.deployment, next.actor, next.generation);
    sessionStorage.setItem("weftext-hosted-identity", JSON.stringify(next));
    sessionStorage.setItem("weftext-hosted-token", token);
    el("login").hidden = true;
    el("workspace").hidden = false;
    el("logout").hidden = false;
    controls();
    status(displayMessage("hostedShell.connectedIdentity", { p0: uiDisplayParameter(next.actor), p1: uiDisplayParameter(next.version) }));
    await connectPanels(next, requestEpoch, credential);
}
async function connectPanels(selected: Me, epoch: number, credential: string): Promise<void> {
    const current = () => requestEpoch === epoch && token === credential && identity === selected;
    // Each connection owns a fresh pair. A late old panel cannot release
    // the structure guard for a newer refresh or another actor.
    const recovery = structureRecovery;
    const failures = await connectHostedPanels(current, [
        { label: uiMessage("hostedShell.panelDocumentDirectory"), connect: () => list() },
        { label: uiMessage("hostedShell.panelProperties"), connect: () => fields.connect(selected.deployment, selected.actor, selected.generation) },
        { label: uiMessage("hostedShell.panelAnnotations"), connect: () => review.connect(selected.deployment, selected.actor, selected.generation) },
        { label: uiMessage("hostedShell.panelQueries"), connect: async () => {
            recovery.definitions = !!await queries.connect(selected.deployment, selected.actor, selected.generation);
        } },
        { label: uiMessage("hostedShell.panelOfficeImportOutput"), connect: () => office.connect(selected.deployment, selected.actor, selected.generation) },
        { label: uiMessage("shell.timeline"), connect: async () => {
            recovery.restores = !!await history.connect(selected.deployment, selected.actor, selected.generation);
        } },
        { label: uiMessage("hostedShell.panelLibraryConfiguration"), connect: () => library.connect(selected.deployment, selected.actor, selected.generation) },
        { label: uiMessage("hostedShell.panelMedia"), connect: () => media.connect(selected.deployment, selected.actor, selected.generation) },
        { label: uiMessage("hostedShell.panelStructure"), connect: () => structures.connect(selected.deployment, selected.actor, selected.generation) },
        { label: uiMessage("hostedShell.panelKnowledgeLinks"), connect: () => { structures.setDocuments(structureDocuments); knowledgeLinks.connect(); } },
        { label: uiMessage("hostedShell.panelCitations"), connect: () => citations.connect(selected.deployment, selected.actor, selected.generation) },
        { label: uiMessage("hostedShell.panelTags"), connect: () => navigationRegistry.connect(selected.deployment, selected.actor, selected.generation) },
        { label: uiMessage("shell.contentImport"), connect: () => contentImport.connect(selected.deployment, selected.actor, selected.generation) },
        { label: uiMessage("hostedShell.panelRecoveryMaterials"), connect: () => ownerBackup.connect(selected.deployment, selected.actor, selected.generation) },
    ]);
    if (failures && current())
        status(failures.length
            ? displayMessage("hostedShell.panelsNotReadyRetry", { p0: uiDisplayParameter(joinUiText(failures.map(item => displayMessage("hostedShell.panelNotReady", { p0: uiDisplayParameter(item.label), p1: uiDisplayParameter(item.message) })), "；")) }) : displayMessage("hostedShell.connectedIdentity", { p0: uiDisplayParameter(selected.actor), p1: uiDisplayParameter(selected.version) }));
}
async function list(term?: string) {
    retireHostedSearchPreview();
    const epoch = requestEpoch;
    const rows = term ? (await requestJson<{
        rows: {
            resource: string;
            title: string;
        }[];
        complete: boolean;
    }>("search", { text: term }, { policy: "scoped" })) : undefined;
    const items = rows?.rows ?? (await requestJson<{
        documents: {
            resource: string;
            title: string;
        }[];
    }>("documents", undefined, { policy: "identity" })).documents;
    if (epoch !== requestEpoch)
        return;
    structureDocuments = items;
    structures.setDocuments(items);
    replaceUiChildren(el("documents"), ...items.map(item => {
        const button = document.createElement("button");
        button.type = "button";
        setUiText(button, item.title);
        button.disabled = busy;
        button.onclick = () => run(() => open(item.resource));
        const menu = () => openEverydayMenu(displayMessage("shell.entryActions", { p0: uiDisplayParameter(item.title) }), [{ id: "node-open", label: uiMessage("graph.openNote"), run: () => run(() => open(item.resource)) }], status, false);
        button.oncontextmenu = event => { event.preventDefault(); button.focus(); menu(); };
        button.onkeydown = event => {
            if (!event.isComposing && (event.key === "ContextMenu" || event.shiftKey && event.key === "F10")) {
                event.preventDefault();
                menu();
            }
        };
        if (!rows) return button;
        const row = document.createElement("div"), preview = document.createElement("button");
        row.className = "hosted-search-result";
        row.setAttribute("role", "group");
        setUiAttr(row, "aria-label", item.title);
        preview.className = "hosted-search-source";
        preview.type = "button";
        preview.disabled = busy;
        setUiText(preview, uiMessage("common.previewSourceAtSide"));
        preview.onclick = () => { void previewHostedSearchSource(item.resource, preview); };
        row.append(button, preview);
        return row;
    }));
    if (rows)
        status(rows.complete ? displayMessage("hostedShell.accessibleSearchCount", { p0: items.length }) : displayMessage("hostedShell.searchIncompleteCount", { p0: items.length }));
}
document.addEventListener("keydown", event => {
    if (event.defaultPrevented || event.isComposing || event.keyCode === 229 || source.composing || !identity || busy || event.target instanceof Element && event.target.closest("dialog"))
        return;
    if (event.key === "Escape" && overlayInspector && !inspector.hidden && !inspector.closest("[inert]")) {
        event.preventDefault();
        closeHostedInspector();
    }
    else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "p") {
        event.preventDefault();
        if (event.shiftKey)
            openEverydayMenu(uiMessage("cli.commandsHeading"), everydayCommands(), status);
        else
            openEverydayPicker(uiMessage("shell.quickOpen"), everydayEntries(), status, everydayNavigation.recent);
    }
    else if (event.altKey && ["ArrowLeft", "ArrowRight"].includes(event.key)) {
        event.preventDefault();
        void run(() => stepNavigation(event.key === "ArrowLeft" ? -1 : 1));
    }
});
async function run(action: () => Promise<void>) {
    if (busy)
        return;
    const version = ++actionVersion;
    busy = true;
    controls();
    try {
        await action();
    }
    catch (e) {
        if (version === actionVersion)
            status(e instanceof Error ? errorUiText(e) : uiMessage("hostedShell.requestIncompleteDraftRetained"));
    }
    finally {
        if (version === actionVersion) {
            busy = false;
            source.disabled = !doc?.rights.write;
            controls();
        }
    }
}
function sourceChanged() {
    if (installingDocument)
        return;
    invalidateNodeResults();
    el<HTMLIFrameElement>("render").srcdoc = "";
    el("render").hidden = true;
    try {
        retain();
        if (el("personal-input-recovery").hidden) syncPersonalInputRecovery();
        status(navigator.onLine ? uiMessage("hostedShell.personalDraftBodyUnsaved") : uiMessage("hostedShell.connectionLostDraftRetained"));
    }
    catch {
        status(uiMessage("hostedShell.browserRecoveryUnavailableCopyInput"));
    }
    queries.authorChanged();
    knowledgeAuthorChanged();
    scheduleCurrentDraft();
}
function scheduleCurrentDraft() {
    clearTimeout(draftTimer);
    const captured = doc;
    const epoch = requestEpoch;
    draftTimer = setTimeout(() => {
        if (!captured || doc !== captured || epoch !== requestEpoch || source.pausedSession || !captured.rights.write || compareRequired || draft?.pending || busy || history.hasPending(captured.resource))
            return;
        // History review has already registered its exact input. Reissuing it
        // while the confirmation is open would invalidate its inputRevision.
        if (acknowledgedHostedInput(captured) !== undefined) {
            void retryHostedRetirements();
            return;
        }
        void persistHostedDraft(captured).catch(() => { });
    }, 800);
}
el<HTMLFormElement>("login").onsubmit = e => { e.preventDefault(); token = el<HTMLInputElement>("token").value.trim(); void run(connect); };
bindHostedSessionDeparture({
    logout: el<HTMLButtonElement>("logout"), credential: el<HTMLInputElement>("token"), page: window,
    clearDisplay, disposeInterfaceLocale: () => interfaceLocale?.dispose(), retain, releaseViewSessions,
});
window.addEventListener("pagehide", retireHostedSearchPreview);
el("refresh").onclick = () => void run(async () => {
    const epoch = requestEpoch, current = await requestJson<Me>("me", undefined, { policy: "identity" });
    if (epoch !== requestEpoch)
        return;
    if (!identity || current.generation !== identity.generation || current.actor !== identity.actor || current.deployment !== identity.deployment)
        clearDisplay(uiMessage("hostedShell.authorizationUpdatedViewsCacheCleared"));
    await confirmIdentity(current);
    if (identity !== current || !personalAudience())
        return;
    cachePrefix = hostedCachePrefix("draft", current.deployment, current.actor, current.generation);
    sessionStorage.setItem("weftext-hosted-identity", JSON.stringify(current));
    await connectPanels(current, requestEpoch, token);
});
el<HTMLFormElement>("search").onsubmit = e => { e.preventDefault(); void run(() => list(el<HTMLInputElement>("term").value.trim())); };
el<HTMLInputElement>("term").oninput = retireHostedSearchPreview;
el("save").onclick = () => void run(save);
el("reopen").onclick = () => void run(() => open(doc!.resource));
el("comparison-reread").onclick = () => void run(rereadDraftComparison);
el("rebase").onclick = () => void run(confirmDraftBasis);
async function rereadDraftComparison(): Promise<void> {
    if (doc && compareRequired && comparisonRereadRequired.has(doc))
        await open(doc.resource);
}
async function confirmDraftBasis(): Promise<void> {
    if (!doc || !draft || !compareRequired)
        return;
    const selected = doc, retained = draft, epoch = requestEpoch, audience = sessionAudience();
    if (comparisonRereadRequired.has(selected))
        throw new UiError(uiMessage("hostedShell.rereadAndCheck"));
    const current = () => doc === selected && draft === retained && requestEpoch === epoch && sessionAudienceCurrent(audience)
        && compareRequired && !comparisonRereadRequired.has(selected);
    await source.flush();
    if (!current())
        throw new UiError(uiMessage("hostedEditor.draftOrSessionChanged"));
    const basis = { sessionId: selected.sessionId, baseId: selected.baseId, source: source.value, inputId: source.authorInputId };
    const resolved = await requestJson<{ status: string }>("draft/resolve", { sessionId: basis.sessionId, source: basis.source }, { policy: "currentDocument" });
    if (resolved.status !== "draftRebased" || !current() || selected.baseId !== basis.baseId || source.value !== basis.source || source.authorInputId !== basis.inputId)
        throw new UiError(uiMessage("hostedEditor.draftOrSessionChanged"));
    retained.baseSource = selected.source;
    retained.basis = { sessionId: basis.sessionId, baseId: basis.baseId };
    compareRequired = false;
    knowledgeAuthorChanged();
    retain();
    el("comparison").hidden = true;
    status(uiMessage("hostedShell.mergeBasisConfirmedSaveToCommit"));
}
async function previewCurrentDocument() {
    const selected = doc, epoch = requestEpoch, audience = sessionAudience();
    const focus = focusRevision;
    if (!selected)
        return;
    const current = () => doc === selected && requestEpoch === epoch && sessionAudienceCurrent(audience)
        && focus === focusRevision;
    await source.flush();
    if (!current())
        return;
    const renderedSource = source.value, serial = source.serial, inputId = source.authorInputId;
    const rendered = await requestJson<{
        ok: boolean;
        html: string | null;
        explanation: unknown;
        diagnostics: unknown;
        causes: unknown;
    }>("preview", { sessionId: selected.sessionId, source: renderedSource }, { policy: "preview" });
    if (!current())
        return;
    if (source.value !== renderedSource || source.serial !== serial || source.authorInputId !== inputId) {
        status(uiMessage("hostedShell.draftChangedRegeneratePreview"));
        return;
    }
    const explanation = rendered.explanation === null ? null : parseUiMessage(rendered.explanation), diagnostics = decodeRawDiagnostics(rendered.diagnostics), causes = decodeErrorCauses(rendered.causes);
    if (typeof rendered.ok !== "boolean" || !diagnostics || !causes || (rendered.ok ? explanation !== null || typeof rendered.html !== "string" : !explanation))
        throw new UiError(uiMessage("error.invalidResponse"));
    if (!rendered.ok) {
        status(descriptionUiText({ explanation: explanation!, diagnostics, causes }));
        return;
    }
    // A fresh browsing context avoids reusing a hidden empty srcdoc document,
    // which some Chromium builds retain with a zero-sized layout after reload.
    const frame = document.createElement("iframe");
    frame.id = "render";
    setUiAttr(frame, "title", uiMessage("hostedShell.authorizedContentPreview"));
    frame.setAttribute("sandbox", "");
    frame.srcdoc = `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:;"><style>body{padding:24px;line-height:1.8;font-family:serif}img,svg{max-width:100%}</style>${rendered.html}`;
    el("render").replaceWith(frame);
    focusCanvasResult(frame);
    status(uiMessage("hostedShell.previewAuthorizedDependenciesOnly"));
}
el("preview").onclick = () => void run(previewCurrentDocument);
el("download").onclick = () => void run(async () => {
    const epoch = requestEpoch, selected = doc!, captured = sessionAudience();
    const resource = selected.resource;
    const current = () => epoch === requestEpoch && doc === selected && sessionAudienceCurrent(captured);
    const prepared = await requestJson<{
        ticket: string;
        length: number;
        sha256: string;
        chunkSize: number;
    }>("download/prepare", { resource }, { policy: "scoped" });
    if (!current())
        return;
    const chunks: ArrayBuffer[] = [];
    for (let offset = 0; offset < prepared.length; offset += prepared.chunkSize) {
        chunks.push(await requestBytes("download/chunk", { ticket: prepared.ticket, offset }, { policy: "scoped" }));
        if (!current())
            return;
    }
    const blob = new Blob(chunks, { type: "text/plain;charset=utf-8" });
    const hash = [...new Uint8Array(await crypto.subtle.digest("SHA-256", await blob.arrayBuffer()))].map(b => b.toString(16).padStart(2, "0")).join("");
    if (!current())
        return;
    if (hash !== prepared.sha256)
        throw new UiError(uiMessage("hostedShell.downloadIncompleteNoDelivery"));
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${resource}.typ`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    status(uiMessage("hostedShell.savedSourceDownloaded"));
});
el("history").onclick = () => {
    const current = capturePanelHandoff();
    void history.open().then(() => {
        if (current()) selectHostedPanel("history-list", { button: el<HTMLButtonElement>("history"), tab: "review" });
    }).catch(error => status(errorUiText(error)));
};
el("personal-input-recovery").onclick = () => {
    try {
        showPersonalInputs();
        const panel = el("personal-inputs");
        panel.tabIndex = -1;
        focusCanvasResult(panel);
    }
    catch (error) {
        status(error instanceof Error ? errorUiText(error) : String(error));
    }
};
el("copy-reference").onclick = () => void run(async () => {
    const selected = stableReference, epoch = requestEpoch;
    if (!selected || selected.sessionId !== doc?.sessionId)
        return;
    const latest = await requestJson<{
        resource: string;
        reference: string;
    }>("navigation/ref", { sessionId: selected.sessionId }, { policy: "scoped" });
    if (epoch !== requestEpoch || stableReference !== selected || latest.resource !== selected.resource || latest.reference !== selected.reference)
        return;
    await navigator.clipboard.writeText(latest.reference);
    if (epoch === requestEpoch)
        status(uiMessage("hostedShell.authorizedStableNoteLinkCopied"));
});
window.addEventListener("offline", () => status(uiMessage("hostedShell.connectionLostNoAutomaticCommit")));
window.addEventListener("beforeunload", e => {
    if (personalInputs.pending() || personalControls.inspect().producers.some(producer => producer.unapplied || producer.nativePending || producer.pendingDeliveries) || structures.hasPending || media.hasPending || library.hasPending || history.hasPending() || draft && (draft.pending || draft.source !== draft.baseSource)) {
        e.preventDefault();
    }
});
setInterval(() => {
    if (!identity || busy)
        return;
    const old = identity, epoch = requestEpoch, credential = token;
    void requestJson<Me>("me", undefined, { policy: "identity" }).then(async (next) => {
        if (epoch !== requestEpoch || credential !== token || identity !== old)
            return;
        if (next.generation !== old.generation || next.actor !== old.actor || next.deployment !== old.deployment) {
            clearDisplay(uiMessage("hostedShell.authorizationChangedRefreshDocuments"));
            await confirmIdentity(next);
        }
        else
            void refreshOpenSession();
    }).catch(() => { });
}, 5000);

function showOfficeQuery(id: Parameters<HostedOffice["setQuery"]>[0], metadata: Parameters<HostedOffice["setQuery"]>[1]): void {
    office.setQuery(id, metadata);
    selectHostedPanel("office");
}
/** Reparent known presentation surfaces once; original controllers keep every
 * authorization flag, pending proposal and original-operation owner. */
function installHostedLayout() {
    const workspace = el("workspace"), article = workspace.querySelector("article")!, navigation = workspace.querySelector("aside")!;
    workspace.classList.add("hosted-workspace");
    article.classList.add("hosted-document");
    navigation.classList.add("hosted-navigation");
    const documentBar = document.createElement("div");
    documentBar.className = "hosted-document-bar";
    toggleNavigation.type = "button";
    toggleNavigation.className = "hosted-navigation-toggle";
    toggleNavigation.append(hostedChromeIcon("navigation"));
    setUiAttr(toggleNavigation, "aria-label", uiMessage("hostedChrome.navigation"));
    setUiAttr(toggleNavigation, "title", uiMessage("hostedChrome.navigation"));
    toggleNavigation.setAttribute("aria-controls", "hosted-navigation");
    navigation.id = "hosted-navigation";
    const closeNavigation = el<HTMLButtonElement>("close-navigation");
    const navigationBreakpoint = matchMedia("(max-width: 760px)");
    let narrowNavigation = navigationBreakpoint.matches;
    const syncNavigation = () => {
        workspace.classList.toggle("is-navigation-narrow", narrowNavigation);
        if (!narrowNavigation) workspace.classList.remove("is-navigation-open");
        const expanded = narrowNavigation ? workspace.classList.contains("is-navigation-open") : !workspace.classList.contains("is-navigation-collapsed");
        if (!expanded) retireHostedSearchPreview();
        const covered = narrowNavigation && expanded;
        if (covered !== article.inert) retirePanelActivation();
        article.inert = covered;
        if ((!expanded && navigation.contains(document.activeElement)) || (!narrowNavigation && document.activeElement === closeNavigation))
            toggleNavigation.focus();
        closeNavigation.hidden = !narrowNavigation;
        toggleNavigation.setAttribute("aria-expanded", String(expanded));
        navigation.setAttribute("aria-hidden", String(!expanded));
        navigation.inert = !expanded;
    };
    const closeDrawer = () => {
        if (!workspace.classList.contains("is-navigation-open")) return;
        workspace.classList.remove("is-navigation-open");
        syncNavigation();
        toggleNavigation.focus();
    };
    closeNavigation.onclick = closeDrawer;
    navigation.addEventListener("keydown", event => {
        if (event.key === "Escape" && narrowNavigation && !event.defaultPrevented && !event.isComposing && event.keyCode !== 229) {
            event.preventDefault();
            closeDrawer();
        }
    });
    toggleNavigation.onclick = () => {
        workspace.classList.toggle(narrowNavigation ? "is-navigation-open" : "is-navigation-collapsed");
        syncNavigation();
        if (narrowNavigation) closeNavigation.focus({ preventScroll: true });
    };
    // Only passive breakpoint changes wait for the native input owner.
    // Keep it through the final input event and sample both breakpoints afresh.
    let composing: Element | null = null;
    let frame = 0;
    const syncViewport = () => {
        if (composing) return;
        syncInspectorLayout();
        if (narrowNavigation !== navigationBreakpoint.matches) {
            narrowNavigation = navigationBreakpoint.matches;
            syncNavigation();
        }
    };
    const resetLayoutComposition = () => {
        cancelAnimationFrame(frame);
        composing = null;
        compositionObserver.disconnect();
        syncViewport();
    };
    const compositionObserver = new MutationObserver(() => {
        if (composing && (!workspace.contains(composing) || composing.closest("[hidden],[inert]")))
            resetLayoutComposition();
    });
    workspace.addEventListener("compositionstart", event => {
        if (!(event.target instanceof Element)) return;
        cancelAnimationFrame(frame);
        composing = event.target;
        compositionObserver.observe(workspace, { childList: true, subtree: true, attributeFilter: ["hidden", "inert"] });
    }, true);
    const finishComposition = (event: Event) => {
        if (event.target !== composing) return;
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(resetLayoutComposition);
    };
    workspace.addEventListener("compositionend", finishComposition, true);
    workspace.addEventListener("focusout", finishComposition, true);
    navigationBreakpoint.addEventListener("change", syncViewport);
    inspectorBreakpoint.addEventListener("change", syncViewport);
    syncInspectorLayout();
    syncNavigation();
    el("title").classList.add("hosted-title-label");
    documentBar.append(toggleNavigation, everydayBar, documentTabs, el("title"), el("save"));
    const ribbonHost = document.createElement("div");
    ribbonHost.className = "hosted-ribbon-host";
    ribbonHost.append(ribbon.element);
    const body = document.createElement("div");
    body.className = "hosted-workspace-body";
    canvas.className = "hosted-canvas";
    el("source").setAttribute("role", "tabpanel");
    for (const id of ["node-navigation", "source", "moved-draft", "comparison", "personal-inputs", "render"]) canvas.append(el(id));
    body.append(canvas, inspector);
    const addPanel = (id: string, title: UiText, wide = false, tab: RibbonTab = "knowledge"): HTMLButtonElement => {
        const host = el(id), slot = document.createElement("div"), button = document.createElement("button");
        slot.className = "hosted-panel-slot";
        slot.hidden = true;
        slot.append(host);
        button.type = "button";
        setUiText(button, title);
        button.setAttribute("aria-pressed", "false");
        button.setAttribute("aria-controls", id);
        button.onclick = () => selectHostedPanel(id, { button, tab });
        hostedPanels.set(id, { host, slot, button, trigger: button, triggerTab: tab, tab, title, wide });
        inspectorBody.append(slot);
        const observer = new MutationObserver(syncHostedPanels);
        observer.observe(host, { attributes: true, attributeFilter: ["hidden"] });
        panelObservers.push(observer);
        return button;
    };
    const panelButtons = {
        fields: addPanel("fields", uiMessage("hostedShell.panelProperties"), false, "home"),
        query: addPanel("query", uiMessage("hostedShell.panelQueries"), true),
        links: addPanel("knowledge-links", uiMessage("hostedShell.panelKnowledgeLinks"), true),
        citations: addPanel("citations", uiMessage("hostedShell.panelCitations")),
        tags: addPanel("navigation-registry", uiMessage("hostedShell.panelTags")),
        review: addPanel("review", uiMessage("hostedShell.panelAnnotations"), true, "review"),
        media: addPanel("media", uiMessage("hostedShell.panelMedia"), true),
        office: addPanel("office", uiMessage("hostedShell.panelOfficeImportOutput"), true, "file"),
        contentImport: addPanel("content-import", uiMessage("shell.contentImport"), true, "file"),
        library: addPanel("library", uiMessage("hostedShell.panelLibraryConfiguration"), false, "file"),
        structure: addPanel("structure", uiMessage("hostedShell.panelStructure"), false, "file"),
        backup: addPanel("owner-backup", uiMessage("hostedShell.panelRecoveryMaterials"), false, "file"),
        capture: addPanel("capture-panel", uiMessage("capture.title"), false, "file"),
    };
    const historyRecovery = addPanel("history-list", uiMessage("shell.timeline"), true, "file");
    hostedPanels.get("capture-panel")!.trigger = captureButton;
    hostedPanels.get("knowledge-links")!.slot.prepend(el("stable-link"));
    renderEverydayBar();
    ribbon.setGroup("file", "hosted-file", uiMessage("hostedChrome.files"), [el("download"), el("reopen"), everydayControls.get("recent")!]);
    ribbon.setGroup("file", "hosted-delivery", uiMessage("hostedShell.panelOfficeImportOutput"), [panelButtons.office, panelButtons.contentImport, recognitionButton]);
    ribbon.setGroup("file", "hosted-library", uiMessage("hostedChrome.library"), [captureButton, panelButtons.library, panelButtons.structure]);
    ribbon.setGroup("file", "hosted-recovery", uiMessage("hostedShell.panelRecoveryMaterials"), [historyRecovery, panelButtons.backup]);
    ribbon.setGroup("file", "hosted-settings", uiMessage("hostedChrome.settings"), [interfaceLocaleHost, el("logout")]);
    ribbon.setGroup("home", "hosted-note", uiMessage("hostedChrome.note"), [panelButtons.fields, el("personal-input-recovery")]);
    ribbon.setGroup("insert", "hosted-insert", uiMessage("hostedChrome.content"), [everydayControls.get("insert")!, el("latex"), el("diagram")]);
    ribbon.setGroup("knowledge", "hosted-knowledge", uiMessage("hostedChrome.knowledge"), [panelButtons.query, panelButtons.links, panelButtons.citations, panelButtons.tags, panelButtons.media]);
    ribbon.setGroup("review", "hosted-review", uiMessage("hostedChrome.review"), [panelButtons.review, el("history")]);
    ribbon.setGroup("view", "hosted-preview", uiMessage("hostedChrome.preview"), [el("preview")]);
    source.attachRibbon(ribbon);
    source.attachScrollHost(canvas);
    for (const stale of article.children) disposeUiTree(stale);
    article.replaceChildren(documentBar, ribbonHost, body);
    root.append(el("status"));
    syncHostedPanels();
    window.addEventListener("pagehide", event => { if (!event.persisted) panelObservers.forEach(observer => observer.disconnect()); });
    return { closeNavigationDrawer: closeDrawer, resetLayoutComposition };
}
const { closeNavigationDrawer, resetLayoutComposition } = installHostedLayout();

if (token)
    void run(connect);
