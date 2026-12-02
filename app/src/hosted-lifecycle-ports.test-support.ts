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
