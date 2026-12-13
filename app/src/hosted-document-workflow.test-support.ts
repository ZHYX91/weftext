import assert from "node:assert/strict";
import { installHostedDocumentWorkflowFixture, installHostedHistoryDeliveryFixture, installHostedSaveRecoveryFixture, installHostedSessionFixture } from "./hosted-lifecycle-ports.test-support";
import { HostedError } from "./hosted-request-lifecycle";
import { ApiError } from "./api-error";
import { TestDocument } from "./dom.test-support";
import { UiError, message as uiMessage, locale, uiTextValue, setUiText, setUiAttr, parseUiMessage, errorUiText, displayMessage, uiDisplayParameter } from "./ui-locale";
import { decodeRawDiagnostics, decodeErrorCauses, descriptionUiText } from "./ui-diagnostics";
import { HostedDraftCache } from "./hosted-draft-cache";
import { PersonalInputRecovery } from "./personal-input-recovery";
import type { PersonalInputBackend, PersonalInputBundle } from "./personal-input-storage";
import { bindHostedDraftReference } from "./hosted-state";

export async function hostedDocumentWorkflowFixture() {
  const testDocument = new TestDocument();
  const nodes = new Map<string, any>(), listeners = new Map<string, (event: any) => void>();
  const calls: { url: string; options: RequestInit }[] = [];
  const storage = new Map<string, string>();
  const cleared: string[] = [];
  const el = (id: string) => {
    if (!nodes.has(id)) nodes.set(id, testDocument.createElement("div"));
    return nodes.get(id);
  };
  const context: any = {
    bindHostedDraftReference, crypto,
    HostedError, ApiError, UiError, uiMessage, locale, uiTextValue, setUiText, setUiAttr, parseUiMessage, decodeRawDiagnostics, decodeErrorCauses, descriptionUiText, errorUiText, displayMessage, uiDisplayParameter, localeDisposals: 0, interfaceLocale: { dispose() { context.localeDisposals++; } }, mountInterfaceLocale() {},
    el, window: { addEventListener(name: string, listener: (event: any) => void) { const prior = listeners.get(name); listeners.set(name, event => { prior?.(event); listener(event); }); } },
    document: { querySelectorAll() { return []; } },
    everydayNavigation: { clear() {} }, everydayBar: { replaceChildren() {} },
    personalControls: { clear() {} },
    personalCopyVersion: 0, personalCopyEditor: undefined, personalCopyMount: testDocument.createElement("section"), personalInputList: testDocument.createElement("div"),
    // Chrome remains a presentation port in this lifecycle harness. Its title
    // stores and tab DOM are real so actual logout must clear them as well.
    openDocumentTitles: new Map(), openDocumentButtons: new Map(), documentTabs: testDocument.createElement("nav"), closeHostedInspector() {},
    renderEverydayBar() {}, renderHostedDocumentTabs() {}, syncHostedPanels() {}, noteInputAudience() { return null; }, noteInputRecovery: { count() { return 0; } },
    authoringEditable() { return false; }, actionVersion: 0,
    requestEpoch: 0, authorizationEpoch: 0, cachePrefix: "weftext-hosted-draft:space:alice:g0:",
    hostedCapture: undefined, captureVersion: 0, capturePanel: testDocument.createElement("section"),
    doc: { sessionId: "alice-original", resource: "Shared", rights: { read: true, write: true } },
    draft: { source: "unsaved draft", baseSource: "saved source" },
    identity: { actor: "alice", deployment: "space", generation: 0 }, token: "alice-credential",
    verifiedPersonalAudience: JSON.stringify(["space", "alice"]),
    structureRecovery: { definitions: true, restores: true },
    stableReference: undefined, retiredStructureSessions: new Set<string>(), retiredStructureSources: new Set<string>(),
    structureDocuments: [], compareRequired: false, comparisonRereadRequired: new WeakSet(), busy: false, expiredSessionId: undefined, draftTimer: undefined,
    recoveryContinuations: new WeakMap(), installingDocument: false, navigationVersion: 0,
    navigationIntent: 0,
    clearNodeNavigation() { context.navigationVersion++; context.navigationIntent++; }, clearTimeout, AbortSignal,
    nodeAudience: () => ({ ...context.sessionAudience(), epoch: context.requestEpoch, sessionId: context.doc?.sessionId,
      source: context.source.value, serial: context.source.serial, navigation: context.navigationVersion }),
    list: async () => {},
    authorizationsChanged: () => assert.fail("unexpected authorization change"),
    scheduleCurrentDraft() {}, controls() {}, knowledgeAuthorChanged() {},
    status(message: unknown) { context.lastStatus = uiTextValue(message); },
    sessionStorage: { get length() { return storage.size; }, key(index: number) { return [...storage.keys()][index] ?? null; }, getItem(key: string) { return storage.get(key) ?? null; }, setItem(key: string, value: string) { storage.set(key, value); }, removeItem(key: string) { storage.delete(key); } },
    fetch: async (url: string, options: RequestInit) => { calls.push({ url, options }); return {ok:true,status:200,json:async()=>url.endsWith("/draft")?{status:"inputAcknowledged",evidence:"authorDraft",inputRevision:JSON.parse(options.body as string).inputRevision}:{closed:true},arrayBuffer: async () => new ArrayBuffer(0) }; },
    requestJson: async () => ({ active: true }),
  };
  for (const name of ["latexAuthoring", "diagramAuthoring", "recognitionPanel", "source", "knowledgeLinks", "citations", "navigationRegistry", "contentImport", "ownerBackup", "fields", "review", "queries", "office", "history", "library", "media", "structures"]) {
    context[name] = { value: "unsaved draft", viewMode: "source", pausedSession: false, clear() { cleared.push(name); }, revoke() { cleared.push(name); }, hasPending() { return false; } };
  }
  context.history.documentChanged = () => {};
  context.queries.authorChanged = () => {};
  context.queries.refreshCatalog = async () => {};
  context.draftCache = new HostedDraftCache(context.sessionStorage, () => context.cachePrefix);
  const proposals = new Map<string, PersonalInputBundle>();
  const proposalBackend: PersonalInputBackend = {
    async read(audience) { return structuredClone(proposals.get(audience)); },
    async compareAndWrite(audience, expectedCommit, metadata, texts) {
      assert.equal(proposals.get(audience)?.commitId ?? 0, expectedCommit);
      proposals.set(audience, { commitId: expectedCommit + 1, metadata, texts: new Map(texts) });
      return expectedCommit + 1;
    },
  };
  context.personalInputs = new PersonalInputRecovery(proposalBackend);
  await context.personalInputs.open(context.verifiedPersonalAudience);
  context.source.personalInputRecords = () => [];
  context.source.pausedAlias = () => undefined;
  context.source.pauseSession = () => {};
  context.source.personalInputReference = (resource: string, reference: string, beforeBind?: () => void) => { beforeBind?.(); context.personalReferences ??= new Map(); context.personalReferences.set(resource, reference); };
  const session = installHostedSessionFixture(context);
  const recovery = installHostedSaveRecoveryFixture(context);
  installHostedHistoryDeliveryFixture(context, session);
  installHostedDocumentWorkflowFixture(context, session, recovery);
  return { context, nodes, listeners, calls, storage, cleared, proposals, proposalBackend, session, el };
}
