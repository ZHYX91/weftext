import { parseStrictJson } from "./strict-json";
import { uiDisplayParameter } from "./ui-locale";
import { message as uiMessage, displayMessage, setUiText, setUiAttr, setUiValidity, uiTextNode, uiTextValue, errorUiText, UiError, type UiText } from "./ui-locale";
import { hostedCachePrefix, type HostedDraft } from "./hosted-state";
import type { HostedIdentity } from "./hosted-request-lifecycle";
import { RecoveryTextCache, type StoragePort } from "./recovery-text-cache";
interface DraftMove { from: string; to: string; operationId: string }
export class HostedDraftCache extends RecoveryTextCache<HostedDraft> {
    constructor(private readonly routes: StoragePort, private readonly owner: () => string) {
        super(routes, () => {
            const prefix = owner();
            if (!prefix.startsWith("weftext-hosted-draft:"))
                throw invalid();
            return prefix;
        }, mapDraftTexts, prefix => prefix.replace(/^weftext-hosted-draft:/, "weftext-hosted-draft-text:"));
    }
    private moveKey(reference: string): string {
        const prefix = this.owner();
        if (!prefix.startsWith("weftext-hosted-draft:") || !prefix.endsWith(":") || !reference.startsWith("weftext-node://")) throw invalid();
        return prefix.replace(/^weftext-hosted-draft:/, "weftext-hosted-move:") + encodeURIComponent(reference);
    }
    private move(reference: string): DraftMove | undefined {
        const raw = this.routes.getItem(this.moveKey(reference));
        if (raw === null) return;
        const move = parseStrictJson(raw) as DraftMove;
        if (!move || ![move.from, move.to, move.operationId].every(value => typeof value === "string" && value)) throw invalid();
        return move;
    }
    // Only a committed structural change creates an edge. Keep a pointer,
    // not a snapshot: a paused writer may still add text before departure.
    rememberMove(reference: string, from: string, to: string, operationId: string): void {
        if (from === to) return;
        const previous = this.move(reference);
        if (previous?.operationId === operationId) return;
        const local = this.read(from);
        if (previous?.to === from && (!local || local.reference === reference && !local.pending && !local.definitionReservations?.length
            && local.viewInputId && local.inputId === local.viewInputId && local.adoptedMove?.operationId !== previous.operationId))
            from = previous.from;
        else if (local?.reference !== reference) return;
        this.routes.setItem(this.moveKey(reference), JSON.stringify({ from, to, operationId }));
    }
    moveTo(reference: string, resource: string): DraftMove | undefined {
        const move = this.move(reference);
        return move?.to === resource && move.from !== resource ? move : undefined;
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
        || draft.adoptedMove !== undefined && (!draft.adoptedMove || typeof draft.adoptedMove.operationId !== "string"
            || typeof draft.adoptedMove.from !== "string" || draft.adoptedMove.inputId !== undefined && !identity(draft.adoptedMove.inputId))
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
