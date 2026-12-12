import { parseStrictJson } from "./strict-json";
import { uiDisplayParameter } from "./ui-locale";
import { message as uiMessage, displayMessage, setUiText, setUiAttr, setUiValidity, uiTextNode, uiTextValue, errorUiText, UiError, type UiText } from "./ui-locale";
import { hostedCachePrefix, type HostedDraft } from "./hosted-state";
import type { HostedIdentity } from "./hosted-request-lifecycle";
import { RecoveryTextCache, type StoragePort } from "./recovery-text-cache";
export class HostedDraftCache extends RecoveryTextCache<HostedDraft> {
    constructor(storage: StoragePort, audiencePrefix: () => string) {
        super(storage, () => {
            const prefix = audiencePrefix();
            if (!prefix.startsWith("weftext-hosted-draft:"))
                throw invalid();
            return prefix;
        }, mapDraftTexts, prefix => prefix.replace(/^weftext-hosted-draft:/, "weftext-hosted-draft-text:"));
    }
}
const invalid = () => new UiError(uiMessage("hostedDraftCache.recoveryUnreadable"));
/** An alias can put the same operation under another cache key. Check only
 * this actor generation's manifests, without reading any text snapshots. */
export function assertDraftSaveResource(storage: Pick<Storage, "length" | "key" | "getItem">, identity: HostedIdentity,
    active: HostedDraft | undefined, operationId: string, resource: string): void {
    const check = (pending: HostedDraft["pending"]) => {
        if (!pending || pending.operationId !== operationId && pending.request?.operationId !== operationId) return;
        if (pending.operationId !== operationId || pending.resource !== resource ||
            pending.request !== undefined && pending.request?.operationId !== operationId)
            throw new UiError(uiMessage("hostedShell.saveReceiptBasisMismatch"));
    };
    check(active?.pending);
    const prefix = hostedCachePrefix("draft", identity.deployment, identity.actor, identity.generation);
    for (let index = 0; index < storage.length; index++) {
        const key = storage.key(index);
        if (!key?.startsWith(prefix)) continue;
        const metadata = storage.getItem(key);
        if (metadata === null) throw invalid();
        let draft: HostedDraft;
        try {
            draft = parseStrictJson(metadata) as HostedDraft;
        } catch {
            // Keep damaged drafts untouched. A duplicate member can hide an
            // original operation, including an escaped spelling of its ID.
            for (const [, key, value] of metadata.matchAll(/("(?:[^"\\]|\\.)*")\s*:\s*("(?:[^"\\]|\\.)*")/g)) {
                let related: boolean;
                try { related = JSON.parse(key) === "operationId" && JSON.parse(value) === operationId; }
                catch { continue; }
                if (related) throw invalid();
            }
            continue;
        }
        check(draft?.pending);
    }
}

function mapDraftTexts(value: unknown, convert: (text: unknown, field: string) => unknown): unknown {
    if (!value || typeof value !== "object" || Array.isArray(value))
        throw invalid();
    const draft = value as HostedDraft;
    const identity = (id: unknown) => typeof id === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id);
    if (draft.inputId !== undefined && !identity(draft.inputId) || draft.viewInputId !== undefined && !identity(draft.viewInputId)
        || draft.basis !== undefined && (!draft.basis || !identity(draft.basis.sessionId) || !identity(draft.basis.baseId))) throw invalid();
    const mapped = { ...draft, source: convert(draft.source, "source"), baseSource: convert(draft.baseSource, "baseSource") };
    if (draft.pending === undefined)
        return mapped;
    if (!draft.pending || typeof draft.pending !== "object" || typeof draft.pending.operationId !== "string" || typeof draft.pending.resource !== "string" || !draft.pending.resource)
        throw invalid();
    const pending = { ...draft.pending, source: convert(draft.pending.source, "pending") };
    if (draft.pending.request)
        pending.request = { ...draft.pending.request, source: convert(draft.pending.request.source, "request") } as typeof draft.pending.request;
    return { ...mapped, pending };
}
