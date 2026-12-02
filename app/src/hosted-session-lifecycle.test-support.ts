import { HostedError } from "./hosted-request-lifecycle";
import { ApiError } from "./api-error";
import { TestDocument } from "./dom.test-support";
import { UiError, message as uiMessage, locale, uiTextValue, setUiText, setUiAttr, parseUiMessage, errorUiText, displayMessage, uiDisplayParameter } from "./ui-locale";
import { decodeRawDiagnostics, decodeErrorCauses, descriptionUiText } from "./ui-diagnostics";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import { HostedDraftCache } from "./hosted-draft-cache";
import { PersonalInputRecovery } from "./personal-input-recovery";
import type { PersonalInputBackend, PersonalInputBundle } from "./personal-input-storage";
import { OrderedDraft } from "./ordered-draft";
import { applySaveResult, bindHostedDraftReference, draftDisposition, freezeHostedSave, hostedOpenedDraft, hostedDocumentDraft, qualifyHostedDraft } from "./hosted-state";
import { freezeOriginalAttempt } from "./original-operation";
import { currentHostedHistoryResult, hostedHistoryStatus, unavailableCommittedHistory } from "./hosted-history-state";
import { restoreBufferDisposition } from "./history-state";

// Execute the production lifecycle functions and their actual logout/pagehide
// registrations. DOM/editor panels and HTTP are the only substituted boundaries.
const sourceFile = ts.createSourceFile("hosted.ts", readFileSync(new URL("./hosted.ts", import.meta.url), "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
const names = new Set(["sessionAudience", "sessionAudienceCurrent", "previewCurrentDocument", "closeOwnedSession", "confirmHostedRetirementCuts", "confirmDraftBasis", "rereadDraftComparison", "releaseViewSessions", "retryHostedRetirements", "capturedDraftAck", "queueHostedWriterRetirement", "retireHostedWriters", "hostedInput", "draftOrder", "bindHostedTransmission", "issueHostedInput", "persistHostedDraft", "hostedHistoryBasis", "acknowledgeHistory", "finishUnavailableHistory", "save", "refreshOpenSession", "clearDisplay", "retirePersonalCopy", "controls", "retain", "personalAudience", "unresolvedPersonalSave", "observePersonalWrite", "persistPersonalInputs", "open", "checkedSaveStatus", "readDocumentReference", "publishDocumentReference", "installDocument", "verifyPersonalIdentity", "recoverPersonalOperation", "qualifyPersonalOriginalRoute", "finishPersonalOperation"]);
const statements = sourceFile.statements.filter(node =>
  ts.isFunctionDeclaration(node) && !!node.name && names.has(node.name.text)
  || ts.isExpressionStatement(node) && (node.getText(sourceFile).startsWith('el("logout").onclick') || node.getText(sourceFile).startsWith('window.addEventListener("pagehide"')));
assert.equal(statements.filter(ts.isFunctionDeclaration).length, names.size, "The selected production lifecycle functions must exist");
const compiled = ts.transpileModule(statements.map(node => node.getText(sourceFile)).join("\n"), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None } }).outputText;
export async function hostedSessionFixture() {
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
    hostedWriterRetirements: new Map(), orderedDrafts:new WeakMap(), OrderedDraft, hostedDocumentDraft, hostedOpenedDraft, qualifyHostedDraft,
    applySaveResult, bindHostedDraftReference, draftDisposition, freezeHostedSave, freezeOriginalAttempt, currentHostedHistoryResult, hostedHistoryStatus, unavailableCommittedHistory, restoreBufferDisposition, crypto,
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
    requestEpoch: 0, authorizationEpoch: 0, cachePrefix: "weftext-hosted-draft:space:alice:0:",
    hostedCapture: undefined, captureVersion: 0, capturePanel: testDocument.createElement("section"),
    doc: { sessionId: "alice-original", resource: "Shared", rights: { read: true, write: true } },
    draft: { source: "unsaved draft", baseSource: "saved source" },
    identity: { actor: "alice", deployment: "space", generation: 0 }, token: "alice-credential",
    verifiedPersonalAudience: JSON.stringify(["space", "alice"]),
    stableReference: undefined, retiredStructureSessions: new Set<string>(), retiredStructureSources: new Set<string>(),
    structureDocuments: [], compareRequired: false, comparisonRereadRequired: new WeakSet(), busy: false, expiredSessionId: undefined, draftTimer: undefined,
    clearNodeNavigation() {}, clearTimeout, AbortSignal,
    status(message: unknown) { context.lastStatus = uiTextValue(message); },
    sessionStorage: { getItem(key: string) { return storage.get(key) ?? null; }, setItem(key: string, value: string) { storage.set(key, value); }, removeItem(key: string) { storage.delete(key); } },
    fetch: async (url: string, options: RequestInit) => { calls.push({ url, options }); return {ok:true,status:200,json:async()=>url.endsWith("/draft")?{status:"inputAcknowledged",evidence:"authorDraft",inputRevision:JSON.parse(options.body as string).inputRevision}:{closed:true},arrayBuffer: async () => new ArrayBuffer(0) }; },
    requestJson: async () => ({ active: true }),
  };
  for (const name of ["latexAuthoring", "diagramAuthoring", "recognitionPanel", "source", "knowledgeLinks", "citations", "navigationRegistry", "contentImport", "ownerBackup", "fields", "review", "queries", "office", "history", "library", "media", "structures"]) {
    context[name] = { value: "unsaved draft", viewMode: "source", pausedSession: false, clear() { cleared.push(name); }, revoke() { cleared.push(name); }, hasPending() { return false; } };
  }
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
  context.source.personalInputReference = (resource: string, reference: string) => { context.personalReferences ??= new Map(); context.personalReferences.set(resource, reference); };
  vm.createContext(context); vm.runInContext(compiled, context);
  return { context, nodes, listeners, calls, storage, cleared, proposals, proposalBackend };
}
