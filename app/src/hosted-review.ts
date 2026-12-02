import type { HostedJsonRequest } from "./hosted-request-lifecycle";
import { replaceUiChildren } from "./ui-locale";
import { decodeErrorDescription, descriptionUiText, type ErrorDescription } from "./ui-diagnostics";
import { decodeReviewPreview, decodeReviewReceipt, type ReviewPreview as Preview, type ReviewReceipt as Receipt } from "./hosted-review-wire";
import { uiDisplayParameter } from "./ui-locale";
import { message as uiMessage, displayMessage, setUiText, setUiAttr, setUiValidity, uiTextNode, uiTextValue, errorUiText, UiError, type UiText } from "./ui-locale";
import { AuthorInputScopes, type AuthorInputFactory } from "./author-input";
import { reviewInputOwner } from "./review-input-owner";
import { action, ui } from "./data-panel";
import { ProofreadingPanel, type ProofreadResult, type ProcessingDefaultsSuggestion } from "./proofreading-panel";
import type { KnowledgeAnnotation, KnowledgeContext, KnowledgeIntent } from "./knowledge-panel";
import { canApplySuggestion } from "./knowledge-state";
import { hostedCachePrefix } from "./hosted-state";
import { mediaIntentTarget, mediaAnnotationSelection, type HostedMediaSelection, type HostedMediaDescriptor } from "./hosted-media-state";
import type { MediaRegionInput } from "./knowledge-state";
type Rights = {
    read: boolean;
    write: boolean;
    target: boolean;
    accept: boolean;
    proofread: boolean;
    sourceRead: boolean;
    sourceWrite: boolean;
};
type Catalog = {
    resource: string;
    rights: Rights;
};
type Profile = Catalog & {
    warning?: ErrorDescription;
    basis: string | null;
    sourceHash?: string;
    annotations: KnowledgeAnnotation[];
    media?: HostedMediaDescriptor;
};
type Pending = {
    operationId: string;
    sourceHash?: string;
    planId?: string;
    preview?: Preview;
    status?: string;
    commitAllowed?: boolean;
    intent: KnowledgeIntent;
};
type Draft = {
    body: string;
    replacement: string;
    purpose: string;
    target: string;
    replies: Record<string, string>;
    media?: {
        asset: string;
        resource: string;
        revision: string;
        target: MediaRegionInput | null;
    };
    pending?: Pending;
};
type SourceContext = KnowledgeContext & {
    resource: string;
    pending: boolean;
};
const newDraft = (): Draft => ({ body: "", replacement: "", purpose: "comment", target: "selection", replies: {} });
const needsSource = (kind: string) => ["annotationCreate", "annotationReattach", "annotationReconfirm", "annotationAccept", "annotationProofread"].includes(kind);
const pendingOperationLabel = (intent: KnowledgeIntent): UiText => {
    switch (intent.kind) {
        case "annotationCreate": return uiMessage("hostedReview.createAnnotationOperation");
        case "annotationReply": return uiMessage("hostedReview.replyOperation");
        case "annotationResolve": return uiMessage("hostedReview.resolveOperation");
        case "annotationReject": return uiMessage("hostedReview.rejectOperation");
        case "annotationAccept": return uiMessage("hostedReview.acceptOperation");
        case "annotationReconfirm": return uiMessage("hostedReview.reconfirmOperation");
        case "annotationReattach": return uiMessage("hostedReview.reattachOperation");
        case "annotationProofread": return uiMessage(intent.ignore ? "proofreading.ignoreOperation" : "proofreading.annotateOperation");
        default: return uiMessage("hostedReview.inspectOriginalHeading");
    }
};
const mediaKinds = new Set(["image_region", "pdf_region", "media_interval", "whole_resource"]);
interface MediaHost {
    context(): HostedMediaSelection | null;
    open(asset: string, revision?: string, initial?: MediaRegionInput): Promise<void>;
}
/** Discussion drafts and original transactions are independent from source saves. */
export class HostedReview {
    private epoch = 0;
    private inputScopes: AuthorInputScopes;
    private replyScopes = new Map<string, object>();
    private authorSession(draft: Draft, thread?: KnowledgeAnnotation) {
        const resource = this.resource, epoch = this.epoch;
        if (!resource)
            return;
        let key: object = draft;
        if (thread) {
            key = this.replyScopes.get(thread.id) ?? {};
            this.replyScopes.set(thread.id, key);
        }
        const owner = reviewInputOwner(resource, draft.target, draft.media, thread), identity = JSON.stringify(owner);
        return this.inputScopes.get(key, owner, () => {
            const currentThread = thread ? this.profile?.annotations.find(item => item.id === thread.id) : undefined;
            return this.epoch === epoch && this.draft === draft && this.resource === resource && (!thread || !!currentThread) && JSON.stringify(reviewInputOwner(resource, draft.target, draft.media, currentThread)) === identity;
        });
    }
    private prefix = "";
    private catalog: Catalog[] = [];
    private resource?: string;
    private profile?: Profile;
    private draft?: Draft;
    private unreadable?: string;
    private busy = false;
    private panel?: ProofreadingPanel;
    private picker = ui("select");
    private editor = ui("section");
    private proofread = ui("section");
    private message = ui("p", "hint");
    constructor(private host: HTMLElement, private request: HostedJsonRequest, private context: () => SourceContext | null, private flush: () => Promise<void>, private select: (from: number, to: number) => void, private changed: (resource: string, sourceChanged: boolean) => void, private media?: MediaHost, private processingDefaults?: () => Promise<ProcessingDefaultsSuggestion>, authorInputs?: AuthorInputFactory) { this.inputScopes = new AuthorInputScopes(authorInputs); this.clear(false); }
    mediaChanged(context: HostedMediaSelection | null) {
        if (!this.draft)
            return;
        if (context && context.descriptor.revision !== null && context.descriptor.owner === this.resource && ["media", "mediaWhole"].includes(this.draft.target)) {
            this.draft.media = { asset: context.descriptor.asset, resource: context.descriptor.resource, revision: context.descriptor.revision, target: context.target && { ...context.target } };
            this.keepInput();
        }
        this.render();
    }
    async openMedia(context: HostedMediaSelection) {
        if (!this.catalog.some(item => item.resource === context.descriptor.owner && item.rights.read))
            throw new UiError(uiMessage("hostedReview.mediaReadUnauthorized"));
        await this.run(() => this.open(context.descriptor.owner, context.descriptor.asset));
    }
    clear(remove = true) {
        this.inputScopes.clear();
        this.replyScopes.clear();
        this.epoch++;
        this.panel?.dispose();
        this.panel = undefined;
        this.catalog = [];
        this.resource = undefined;
        this.profile = undefined;
        this.draft = undefined;
        this.unreadable = undefined;
        this.busy = false;
        replaceUiChildren(this.host, );
        this.host.hidden = true;
        replaceUiChildren(this.editor, );
        replaceUiChildren(this.proofread, );
        setUiText(this.message, "");
        this.prefix = "";
        if (remove)
            for (const key of Object.keys(sessionStorage))
                if (key.startsWith("weftext-hosted-review:"))
                    sessionStorage.removeItem(key);
    }
    async connect(deployment: string, actor: string, generation: number) {
        this.clear(false);
        const epoch = this.epoch;
        const result = await this.request<{
            resources: Catalog[];
        }>("review", undefined, { policy: "scoped" });
        if (epoch !== this.epoch)
            return;
        this.prefix = hostedCachePrefix("review", deployment, actor, generation);
        this.catalog = result.resources;
        this.host.hidden = !this.catalog.length;
        setUiAttr(this.picker, "aria-label", uiMessage("hostedReview.pickerLabel"));
        replaceUiChildren(this.picker, ...this.catalog.map(item => { const option = ui("option", "", item.resource); option.value = item.resource; return option; }));
        replaceUiChildren(this.host, ui("h2", "", uiMessage("hostedReview.title")), ui("p", "hint", uiMessage("hostedReview.saveScopeHelp")), this.picker, action(uiMessage("hostedReview.readAnnotations"), () => this.run(() => this.open(this.picker.value))), this.message, this.editor, this.proofread);
    }
    private key(resource = this.resource!) { return this.prefix + encodeURIComponent(resource); }
    private retain() {
        if (this.resource && this.draft)
            sessionStorage.setItem(this.key(), JSON.stringify(this.draft));
    }
    private async run(work: () => Promise<void>) {
        if (this.busy)
            return;
        this.busy = true;
        const epoch = this.epoch;
        this.render();
        try {
            await work();
        }
        catch (error) {
            if (epoch === this.epoch)
                setUiText(this.message, error instanceof Error ? errorUiText(error) : uiMessage("hostedReview.operationIncomplete"));
        }
        finally {
            if (epoch === this.epoch) {
                this.busy = false;
                this.render();
            }
        }
    }
    private async open(resource: string, asset?: string) {
        if (!resource)
            return;
        this.retain();
        this.inputScopes.clear();
        this.replyScopes.clear();
        this.panel?.dispose();
        this.panel = undefined;
        replaceUiChildren(this.proofread, );
        this.resource = resource;
        this.profile = undefined;
        this.draft = undefined;
        this.unreadable = undefined;
        const raw = sessionStorage.getItem(this.key());
        try {
            const draft = raw ? JSON.parse(raw) as Draft : newDraft();
            if (!draft || typeof draft.body !== "string" || !draft.replies)
                throw new Error();
            if (draft.pending?.preview) draft.pending.preview = decodeReviewPreview(draft.pending.preview);
            this.draft = draft;
        }
        catch {
            this.unreadable = raw ?? "";
            throw new UiError(uiMessage("hostedReview.unreadableRecovery"));
        }
        this.render();
        const epoch = this.epoch;
        const currentMedia = this.media?.context();
        const requestedAsset = asset ?? (currentMedia?.descriptor.owner === resource ? currentMedia.descriptor.asset : undefined);
        const profile = await this.request<Profile>("review/read", { resource, ...(requestedAsset ? { asset: requestedAsset } : {}) }, { policy: "scoped" });
        if (epoch !== this.epoch)
            return;
        if (Object.hasOwn(profile, "warning")) profile.warning = decodeErrorDescription(profile.warning) ?? (() => { throw new UiError(uiMessage("error.invalidResponse")); })();
        this.profile = profile;
        setUiText(this.message, this.draft.pending ? uiMessage("hostedReview.originalPending") : uiMessage("hostedReview.annotationsRead"));
        this.installProofreading();
    }
    private sourceContext() { const context = this.context(); return context && context.resource === this.resource ? context : null; }
    private async requireSource(expected = this.profile?.sourceHash) {
        await this.flush();
        const context = this.sourceContext();
        if (!context || context.dirty || context.pending || !expected)
            throw new UiError(uiMessage("hostedReview.savedBodyRequired"));
        const hash = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(context.source)))].map(n => n.toString(16).padStart(2, "0")).join("");
        if (hash !== expected || this.sourceContext()?.source !== context.source)
            throw new UiError(uiMessage("hostedReview.sourceBasisMismatch"));
        return context;
    }
    private target() {
        if (["media", "mediaWhole"].includes(this.draft?.target ?? "")) {
            const current = this.media?.context();
            if (!current || current.descriptor.owner !== this.resource)
                throw new UiError(uiMessage("hostedReview.exactMediaRequired"));
            if (!this.profile?.media || this.profile.media.asset !== current.descriptor.asset || this.profile.media.revision !== current.descriptor.revision)
                throw new UiError(uiMessage("hostedReview.mediaBasisChanged"));
            return mediaIntentTarget(current, this.draft!.target === "mediaWhole");
        }
        const context = this.sourceContext();
        if (!context)
            throw new UiError(uiMessage("hostedReview.sameBodyRequired"));
        if (this.draft?.target === "whole")
            return { kind: "whole_node" };
        const selection = context.selection;
        if (!selection)
            throw new UiError(uiMessage("hostedReview.selectionRequired"));
        return { kind: selection.from === selection.to ? "source_point" : "source_range", from: selection.from, to: selection.to, visibleExcerpt: context.source.slice(selection.from, selection.to) };
    }
    private async prepare(intent: KnowledgeIntent): Promise<void> {
        const profile = this.profile, draft = this.draft;
        if (!profile?.basis || !draft || draft.pending)
            return;
        const epoch = this.epoch;
        const mediaTarget = intent.target && typeof intent.target === "object" && mediaKinds.has(String((intent.target as {
            kind?: string;
        }).kind));
        if (mediaTarget && (intent.purpose === "suggestion" || intent.kind === "annotationReconfirm"))
            throw new UiError(uiMessage("hostedReview.mediaSuggestionUnsupported"));
        if (needsSource(intent.kind) && !mediaTarget)
            await this.requireSource();
        if (epoch !== this.epoch || profile !== this.profile)
            return;
        const pending: Pending = { operationId: crypto.randomUUID(), intent: structuredClone(intent), sourceHash: needsSource(intent.kind) && !mediaTarget ? profile.sourceHash : undefined };
        draft.pending = pending;
        this.retain();
        const result = await this.request<Receipt>("review/prepare", { resource: profile.resource, basis: profile.basis, operationId: pending.operationId, intent }, { policy: "scoped" });
        if (epoch !== this.epoch)
            return;
        this.receipt(result);
    }
    private receipt(raw: unknown) {
        const pending = this.draft?.pending;
        if (!pending || !this.resource)
            return;
        const result = decodeReviewReceipt(raw, this.resource, pending.operationId);
        if (pending.planId && result.planId && pending.planId !== result.planId) throw new UiError(uiMessage("error.invalidResponse"));
        if (["committed", "cancelled", "resolved"].includes(result.status)) {
            const sourceChanged = pending.intent.kind === "annotationAccept";
            delete this.draft!.pending;
            this.profile = undefined;
            this.panel?.dispose();
            this.panel = undefined;
            replaceUiChildren(this.proofread, );
            this.retain();
            setUiText(this.message, result.status === "committed" ? uiMessage("hostedReview.originalCommitted") : uiMessage("hostedReview.originalEndedWithoutSave"));
            if (result.status === "committed")
                this.changed(this.resource!, sourceChanged);
        }
        else {
            pending.status = result.status;
            pending.planId = result.planId ?? undefined;
            pending.commitAllowed = result.commitAllowed;
            pending.preview = result.preview;
            this.retain();
            setUiText(this.message, result.status === "prepared" ? uiMessage("hostedReview.prepared") : uiMessage("hostedReview.originalUnknown"));
        }
    }
    private async recover() {
        const pending = this.draft?.pending;
        if (!pending)
            return;
        const epoch = this.epoch;
        const request = { resource: this.resource, operationId: pending.operationId };
        const raw = await this.request<unknown>("review/operation", request, { policy: "scoped" });
        if (epoch !== this.epoch || this.draft?.pending !== pending) return;
        let result = decodeReviewReceipt(raw, request.resource!, pending.operationId);
        if (epoch !== this.epoch)
            return;
        if (["notRegistered", "notCommitted"].includes(result.status))
            result = decodeReviewReceipt(await this.request<unknown>("review/settle", request, { policy: "scoped" }), request.resource!, pending.operationId);
        if (epoch === this.epoch)
            this.receipt(result);
    }
    private installProofreading() {
        if (!this.profile?.basis || !this.profile.rights.proofread)
            return;
        const epoch = this.epoch;
        this.panel = new ProofreadingPanel({ resultScope: "hosted", context: () => epoch === this.epoch ? this.sourceContext() : null,
            processingDefaults: this.processingDefaults,
            beforeAction: () => this.requireSource().then(() => { }),
            scan: async (_, options) => {
                await this.requireSource();
                if (!this.profile)
                    throw new UiError(uiMessage("hostedReview.rereadRequired"));
                return this.request<ProofreadResult>("review/proofread", { resource: this.resource, basis: this.profile.basis, options }, { policy: "scoped" });
            },
            perform: async (_label, intent) => { await this.run(() => this.prepare(intent)); return false; },
            selectSource: this.select, notify: message => { setUiText(this.message, message); }, }, { storageKey: null, title: uiMessage("hostedReview.proofreadingTitle") });
        this.panel.render(this.proofread);
    }
    private render() {
        replaceUiChildren(this.editor, );
        if (this.profile?.warning) this.editor.append(ui("p", "data-warning", descriptionUiText(this.profile.warning)));
        const draft = this.draft, profile = this.profile;
        if (this.unreadable !== undefined) {
            this.editor.append(ui("pre", "", this.unreadable), action(uiMessage("hostedReview.discardDamagedRecovery"), () => { sessionStorage.removeItem(this.key()); this.unreadable = undefined; return this.run(() => this.open(this.resource!)); }));
            return;
        }
        if (!draft || !this.resource)
            return;
        const disabled = this.busy || !!draft.pending;
        const form = ui("fieldset");
        form.disabled = disabled || !profile?.rights.write || !profile.basis;
        const body = ui("textarea");
        body.value = draft.body;
        body.rows = 3;
        this.authorSession(draft)?.bind(body, "body");
        setUiAttr(body, "aria-label", uiMessage("hostedReview.bodyLabel"));
        body.oninput = () => { draft.body = body.value; this.keepInput(); };
        const purpose = ui("select");
        setUiAttr(purpose, "aria-label", uiMessage("hostedReview.purposeLabel"));
        for (const [value, label] of [["comment", uiMessage("hostedReview.commentPurpose")], ["mark", uiMessage("hostedReview.markPurpose")], ["suggestion", uiMessage("hostedReview.suggestionPurpose")]] as [
            string,
            UiText
        ][]) {
            const o = ui("option", "", label);
            o.value = value;
            purpose.append(o);
        }
        purpose.value = draft.purpose;
        purpose.onchange = () => { draft.purpose = purpose.value; this.keepInput(); };
        const target = ui("select");
        setUiAttr(target, "aria-label", uiMessage("hostedReview.targetLabel"));
        for (const [value, label] of [["selection", uiMessage("hostedReview.selectionTarget")], ["whole", uiMessage("hostedReview.wholeNoteTarget")], ["media", uiMessage("hostedReview.mediaRegionTarget")], ["mediaWhole", uiMessage("hostedReview.wholeMediaTarget")]] as [
            string,
            UiText
        ][]) {
            const o = ui("option", "", label);
            o.value = value;
            target.append(o);
        }
        target.value = draft.target;
        target.onchange = () => {
            draft.target = target.value;
            const current = this.media?.context();
            if (current && current.descriptor.revision !== null && current.descriptor.owner === this.resource && ["media", "mediaWhole"].includes(draft.target))
                draft.media = { asset: current.descriptor.asset, resource: current.descriptor.resource, revision: current.descriptor.revision, target: current.target };
            this.keepInput();
            this.render();
        };
        const replacement = ui("textarea");
        replacement.rows = 2;
        replacement.value = draft.replacement;
        this.authorSession(draft)?.bind(replacement, "replacement");
        setUiAttr(replacement, "aria-label", uiMessage("hostedReview.replacementLabel"));
        replacement.oninput = () => { draft.replacement = replacement.value; this.keepInput(); };
        const create = action(uiMessage("hostedReview.prepareAnnotation"), () => this.run(() => this.prepare({ kind: "annotationCreate", body: draft.body, purpose: draft.purpose, replacement: draft.replacement, target: this.target() })));
        const mediaTarget = ["media", "mediaWhole"].includes(draft.target), mediaContext = this.media?.context();
        create.disabled = !profile?.rights.target || (mediaTarget ? !mediaContext || mediaContext.descriptor.owner !== this.resource || profile.media?.asset !== mediaContext.descriptor.asset || profile.media.revision !== mediaContext.descriptor.revision || mediaContext.descriptor.lifecycle !== "live" || !(draft.target === "mediaWhole" ? mediaContext.descriptor.wholeAnnotationReady : mediaContext.descriptor.annotationReady && !!mediaContext.target) : !profile?.rights.sourceRead);
        form.append(purpose, target, body, ui("p", "hint", uiMessage("hostedReview.emptyReplacementHelp")), replacement, create);
        this.editor.append(form);
        if (draft.media) {
            this.editor.append(ui("p", "hint", displayMessage("hostedReview.originalMediaSummary", { p0: uiDisplayParameter(draft.media.asset), p1: uiDisplayParameter(draft.media.revision) })));
            const reopen = action(uiMessage("hostedReview.viewOriginalMedia"), () => this.run(async () => { await this.media?.open(draft.media!.asset, draft.media!.revision, draft.media!.target ?? undefined); }));
            reopen.disabled = this.busy;
            this.editor.append(reopen);
        }
        const reread = action(uiMessage("hostedReview.rereadAnnotations"), () => this.run(() => this.open(this.resource!)));
        reread.disabled = this.busy || !!draft.pending;
        this.editor.append(reread);
        if (draft.pending) {
            const pending = draft.pending, card = ui("section", "review-pending");
            card.append(ui("h3", "", uiMessage("hostedReview.inspectOriginalHeading")), ui("p", "", pending.preview?.summary ?? pendingOperationLabel(pending.intent)));
            if (pending.preview?.count !== undefined)
                card.append(ui("p", "", displayMessage("hostedReview.previewChangeCount", { p0: pending.preview.count })));
            for (const [label, content] of [[uiMessage("hostedReview.annotationHeading"), pending.preview?.body ?? pending.intent.body], [uiMessage("hostedReview.suggestionHeading"), pending.preview?.replacement ?? pending.intent.replacement]] as const)
                if (typeof content === "string")
                    card.append(ui("p", "", label), ui("pre", "", content));
            if (pending.preview?.source)
                card.append(ui("p", "", uiMessage("hostedReview.beforeSourceHeading")), ui("pre", "", pending.preview.source.before), ui("p", "", uiMessage("hostedReview.afterSourceHeading")), ui("pre", "", pending.preview.source.after));
            if (pending.intent.target && mediaKinds.has(String((pending.intent.target as {
                kind?: string;
            }).kind)))
                card.append(ui("p", "hint", uiMessage("hostedReview.frozenMediaHelp")), ui("pre", "", JSON.stringify(pending.intent.target, null, 2)));
            const commit = action(uiMessage("hostedReview.commitOriginal"), () => this.run(async () => {
                const epoch = this.epoch;
                if (pending.sourceHash)
                    await this.requireSource(pending.sourceHash);
                if (epoch !== this.epoch)
                    return;
                const result = await this.request<Receipt>("review/commit", { resource: this.resource, operationId: pending.operationId, planId: pending.planId }, { policy: "scoped" });
                if (epoch === this.epoch)
                    this.receipt(result);
            }));
            commit.disabled = this.busy || pending.status !== "prepared" || !pending.planId || pending.commitAllowed !== true;
            const recover = action(uiMessage("hostedReview.inspectOriginal"), () => this.run(() => this.recover()));
            recover.disabled = this.busy;
            const cancel = action(uiMessage("hostedReview.settleOriginal"), () => this.run(async () => {
                const epoch = this.epoch;
                const result = await this.request<Receipt>("review/settle", { resource: this.resource, operationId: pending.operationId }, { policy: "scoped" });
                if (epoch === this.epoch)
                    this.receipt(result);
            }));
            cancel.disabled = this.busy;
            card.append(commit, recover, cancel);
            this.editor.append(card);
        }
        for (const annotation of profile?.annotations ?? []) {
            const card = ui("article", "knowledge-card");
            card.setAttribute("data-annotation-id", annotation.id);
            const suggestionState = annotation.suggestionState ? ({ pending: uiMessage("hostedReview.suggestionPending"), accepted: uiMessage("hostedReview.suggestionAccepted"), rejected: uiMessage("hostedReview.suggestionRejected") })[annotation.suggestionState] : "";
            card.append(ui("h3", "", annotation.purpose === "suggestion" ? uiMessage("hostedReview.suggestionPurpose") : uiMessage("hostedReview.annotationHeading")), ui("p", "", () => `${uiTextValue(annotation.author ?? "")} · ${uiTextValue(annotation.reviewState === "resolved" ? uiMessage("hostedReview.discussionResolved") : uiMessage("hostedReview.discussionUnresolved"))}${uiTextValue(suggestionState ? () => ` · ${uiTextValue(suggestionState)}` : "")}`), ui("p", "", annotation.body));
            if (annotation.visibleExcerpt)
                card.append(ui("blockquote", "", typeof annotation.visibleExcerpt === "string" ? annotation.visibleExcerpt : annotation.visibleExcerpt.text));
            if (annotation.replacement !== undefined)
                card.append(ui("p", "", displayMessage("hostedReview.suggestionSummary", { p0: uiDisplayParameter(annotation.replacement) })));
            if (annotation.targetResolution)
                card.append(ui("p", "hint", displayMessage("hostedReview.targetSummary", { p0: uiDisplayParameter(({ exact: uiMessage("hostedReview.exactTarget"), mapped: uiMessage("hostedReview.mappedTarget"), stale: uiMessage("hostedReview.changedTarget"), ambiguous: uiMessage("hostedReview.ambiguousTarget"), orphaned: uiMessage("hostedReview.orphanedTarget"), unavailable: uiMessage("hostedReview.unavailableTarget") })[annotation.targetResolution]) })));
            if (annotation.sourceLocation && this.sourceContext())
                card.append(action(uiMessage("hostedReview.locateTarget"), () => this.run(async () => {
                    const epoch = this.epoch;
                    await this.requireSource();
                    if (epoch === this.epoch && profile === this.profile)
                        this.select(annotation.sourceLocation!.from, annotation.sourceLocation!.to);
                })));
            const location = annotation.resourceLocation as (KnowledgeAnnotation["resourceLocation"] & {
                asset?: string;
            }) | undefined;
            if (location?.asset && this.media)
                card.append(ui("p", "hint", displayMessage("hostedReview.mediaTargetSummary", { p0: uiDisplayParameter(location.asset), p1: uiDisplayParameter(location.revision) })), action(uiMessage("hostedReview.viewMediaTarget"), () => this.run(async () => { await this.media!.open(location.asset!, location.revision, mediaAnnotationSelection(location.target) ?? undefined); })));
            for (const reply of annotation.replies ?? [])
                card.append(ui("p", "", `${reply.author ?? ""}：${reply.body}`));
            if (profile?.rights.write) {
                const controls = ui("fieldset");
                controls.disabled = disabled || !profile.basis;
                const reply = ui("textarea");
                reply.rows = 2;
                setUiAttr(reply, "aria-label", displayMessage("hostedReview.replyLabel", { p0: uiDisplayParameter(annotation.id) }));
                reply.value = draft.replies[annotation.id] ?? "";
                this.authorSession(draft, annotation)?.bind(reply, `reply:${annotation.id}`);
                reply.oninput = () => { draft.replies[annotation.id] = reply.value; this.keepInput(); };
                controls.append(reply, action(uiMessage("hostedReview.prepareReply"), () => this.run(() => this.prepare({ kind: "annotationReply", annotationId: annotation.id, body: draft.replies[annotation.id] ?? "" }))), action(annotation.reviewState === "resolved" ? uiMessage("hostedReview.prepareReopen") : uiMessage("hostedReview.prepareResolve"), () => this.run(() => this.prepare({ kind: "annotationResolve", annotationId: annotation.id, resolved: annotation.reviewState !== "resolved" }))));
                if (annotation.suggestionState === "pending") {
                    controls.append(action(uiMessage("hostedReview.prepareReject"), () => this.run(() => this.prepare({ kind: "annotationReject", annotationId: annotation.id }))));
                    if (profile.rights.accept && canApplySuggestion(annotation))
                        controls.append(action(uiMessage("hostedReview.prepareAccept"), () => this.run(() => this.prepare({ kind: "annotationAccept", annotationId: annotation.id }))));
                }
                if (profile.rights.target && (profile.rights.sourceRead || mediaTarget && mediaContext?.descriptor.owner === this.resource && mediaContext.descriptor.lifecycle === "live")) {
                    if (annotation.purpose === "suggestion" && annotation.suggestionState === "pending") {
                        if (profile.rights.sourceRead && !mediaTarget)
                            controls.append(action(uiMessage("hostedReview.prepareReconfirm"), () => this.run(() => this.prepare({ kind: "annotationReconfirm", annotationId: annotation.id, target: this.target(), replacement: draft.replacement }))));
                    }
                    else
                        controls.append(action(uiMessage("hostedReview.prepareReattach"), () => this.run(() => this.prepare({ kind: "annotationReattach", annotationId: annotation.id, target: this.target() }))));
                }
                card.append(controls);
            }
            this.editor.append(card);
        }
    }
    private keepInput() {
        try {
            this.retain();
            setUiText(this.message, uiMessage("hostedReview.inputRetained"));
        }
        catch {
            setUiText(this.message, uiMessage("hostedReview.recoveryPersistenceFailed"));
        }
    }
}
