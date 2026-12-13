import { createHostedDocumentWorkflow } from "./hosted-document-workflow";
import { createHostedSaveRecovery } from "./hosted-save-recovery";
import { createHostedHistoryDelivery } from "./hosted-history-delivery";
import { createHostedSessionLifecycle } from "./hosted-session-lifecycle";

export function installHostedSessionFixture(context: any) {
  const sessions = createHostedSessionLifecycle({
    audience: () => ({ authorization: context.authorizationEpoch, credential: context.token, actor: context.identity?.actor,
      deployment: context.identity?.deployment, generation: context.identity?.generation }),
    document: () => context.doc,
    draft: () => context.draft,
    input: () => context.source,
    retiredSessions: () => context.retiredStructureSessions,
    request: (path, body, options) => context.requestJson(path, body, options),
    fetch: (path, init) => context.fetch(path, init),
  });
  Object.assign(context, sessions);
  return sessions;
}

export function installHostedHistoryDeliveryFixture(context: any, session: ReturnType<typeof createHostedSessionLifecycle>) {
  Object.assign(context, createHostedHistoryDelivery({
    request: (path, body, options) => context.requestJson(path, body, options),
    session,
    editor: context.source,
    document: () => context.doc,
    draft: () => context.draft,
    requestEpoch: () => context.requestEpoch,
    personalAudience: () => context.personalAudience(),
    verifyPersonalIdentity: (audience, authorization) => context.verifyPersonalIdentity(audience, authorization),
    installStatus: (record, incoming) => context.history.installStatus(record, incoming),
    retain: () => context.retain(),
    requireComparisonReread: selected => { context.comparisonRereadRequired.add(selected); },
    selectDocument: target => { context.doc = target; },
    showDraft: (draft, replaceClean, fresh) => {
      context.draft = draft;
      context.compareRequired = !replaceClean;
      context.el("comparison").hidden = replaceClean;
      context.setUiText(context.el("current"), replaceClean ? "" : fresh.source);
      context.setUiText(context.el("title"), fresh.title);
    },
    publishRestore: (target, reference) => {
      context.history.documentChanged();
      context.controls();
      context.queries.authorChanged(true);
      context.knowledgeAuthorChanged();
      void context.queries.refreshCatalog();
      context.publishDocumentReference(target, reference);
    },
  }));
}

export function installHostedSaveRecoveryFixture(context: any) {
  const recovery = createHostedSaveRecovery({
    state: context,
    editor: () => context.source,
    personalInputs: () => context.personalInputs,
    sessionStorage: context.sessionStorage,
    requestJson: (path, body, options) => context.requestJson(path, body, options),
    authorizationsChanged: (reason, identity) => context.authorizationsChanged(reason, identity),
    status: text => context.status(text),
    controls: () => context.controls(),
  });
  Object.assign(context, recovery);
  return recovery;
}

export function installHostedDocumentWorkflowFixture(
    context: any,
    session: ReturnType<typeof createHostedSessionLifecycle>,
    recovery: ReturnType<typeof createHostedSaveRecovery>,
) {
  const workflow = createHostedDocumentWorkflow({
    state: context,
    editor: () => context.source,
    session,
    recovery,
    requestJson: (path, body, options) => context.requestJson(path, body, options),
    draftCache: {
      read: resource => context.draftCache.read(resource),
      write: (resource, draft) => context.draftCache.write(resource, draft),
      moveTo: (reference, resource) => context.draftCache.moveTo(reference, resource),
    },
    readDocumentReference: selected => context.readDocumentReference(selected),
    nodeAudience: () => context.nodeAudience(),
    ensureMove: (resource, reference) => context.ensureMove?.(resource, reference),
    captureDirectSwitch: () => {
      const intent = context.navigationIntent, input = context.source.inputRevision;
      return () => intent === context.navigationIntent && input === context.source.inputRevision;
    },
    authorizationsChanged: (reason, identity) => context.authorizationsChanged(reason, identity),
    list: () => context.list(),
    clearNodeNavigation: () => context.clearNodeNavigation(),
    scheduleCurrentDraft: () => context.scheduleCurrentDraft(),
    historyPending: resource => context.history.hasPending(resource),
    definitionPending: (resource, ids) => context.queries.hasPendingDefinition(resource, ids),
    status: text => context.status(text),
    controls: () => context.controls(),
    showStableReference: reference => {
      context.el("node-reference").value = reference;
      context.el("stable-link").hidden = false;
    },
    showTitle: title => context.setUiText(context.el("title"), title),
    showComparison: (required, current, alternatives) => {
      context.alternatives = alternatives;
      context.el("comparison").hidden = !required;
      context.setUiText(context.el("current"), required ? current : "");
    },
    documentChanged: () => context.history.documentChanged(),
    hidePreview: () => {
      context.el("render").srcdoc = "";
      context.el("render").hidden = true;
    },
    authorChanged: settled => {
      context.queries.authorChanged(settled);
      context.knowledgeAuthorChanged();
    },
    refreshCatalog: () => { void context.queries.refreshCatalog(); },
  });
  Object.assign(context, workflow);
  return workflow;
}
