import { action, ui } from "./native-value-form";
import { displayMessage, disposeUiTree, errorUiText, message, replaceUiChildren, setUiAttr, setUiText, UiError } from "./ui-locale";
import type { CaptureResultIdentity } from "./capture-local";
import type { CaptureTransport } from "./capture-draft-state";
import type { CaptureRecoveryPreview, MountedLocalCapture } from "./capture-mount";

interface InboxDraft { id: string; label: string | null; target: string | null; pending: boolean }
interface ReviewMaterial { resource: string; revision: string; pageIndex: number; name: string }
export interface ReviewItem { id: string; nodeId: string; note: string; excerpt: string; kind: "suggestion" | "discussion"; material?: ReviewMaterial }
interface ReviewCursor { nodeId: string; annotationId: string | null }
interface ReviewPage { items: ReviewItem[]; complete: boolean; materialsComplete: boolean; next: ReviewCursor | null }
interface HomePort {
    request: CaptureTransport;
    scope: {root: string; workspaceId: string} | null;
    current(): boolean;
    deliver(original: CaptureResultIdentity): Promise<void>;
    openReview(item: ReviewItem): Promise<void>;
}

const draftIdentity = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
function object(value: unknown): value is Record<string, unknown> {
    return value !== null && typeof value === "object" && !Array.isArray(value);
}
function identity(value: unknown): value is string { return typeof value === "string" && value.length > 0; }
function badPage(): never { throw new UiError(message("queryHit.changed")); }
function reviewMaterial(value: unknown): ReviewMaterial | undefined {
    if (!object(value) || typeof value.resource !== "string" || !/^weftext-resource:\/\/[^/#?]+\/[^/#?]+$/.test(value.resource)
        || !identity(value.revision) || !identity(value.name) || typeof value.pageIndex !== "number"
        || !Number.isInteger(value.pageIndex) || value.pageIndex < 0 || value.pageIndex > 0xffff_ffff)
        return undefined;
    return { resource: value.resource, revision: value.revision, pageIndex: value.pageIndex, name: value.name };
}
const materialKey = (material: ReviewMaterial): string => JSON.stringify([material.resource, material.revision, material.pageIndex]);
function captureRows(value: unknown): InboxDraft[] {
    if (!Array.isArray(value) || value.length > 128) return badPage();
    const seen = new Set<string>();
    return value.map(row => {
        if (!object(row) || !identity(row.id) || !draftIdentity.test(row.id) || seen.has(row.id) ||
            row.label !== null && typeof row.label !== "string" || row.target !== null && !identity(row.target) ||
            typeof row.pending !== "boolean") return badPage();
        seen.add(row.id);
        return { id: row.id, label: row.label, target: row.target, pending: row.pending };
    });
}
function reviewPage(value: unknown): ReviewPage {
    if (!object(value) || !Array.isArray(value.items) || value.items.length > 40 || typeof value.complete !== "boolean") return badPage();
    let next: ReviewCursor | null = null;
    if (value.next !== null) {
        if (!object(value.next) || !identity(value.next.nodeId) || value.next.annotationId !== null && !identity(value.next.annotationId)) return badPage();
        next = {nodeId: value.next.nodeId, annotationId: value.next.annotationId};
    }
    let materialsComplete = value.materialsComplete === true;
    const items = value.items.map((row): ReviewItem => {
        if (!object(row) || !identity(row.id) || !identity(row.nodeId) || typeof row.note !== "string" ||
            typeof row.excerpt !== "string" || row.kind !== "suggestion" && row.kind !== "discussion") return badPage();
        const material = reviewMaterial(row.material);
        materialsComplete &&= row.material === undefined || material !== undefined;
        return {id: row.id, nodeId: row.nodeId, note: row.note, excerpt: row.excerpt, kind: row.kind, material};
    });
    return {items, complete: value.complete, materialsComplete, next};
}

/** Both lists are explicit reads. The welcome screen does no full-library scanning on startup. */
export async function showHomeInbox(kind: "capture" | "reviews", port: HomePort): Promise<void> {
    const dialog = ui("dialog", "home-inbox");
    const label = kind === "capture" ? message("home.captureInbox") : message("home.reviews");
    setUiAttr(dialog, "aria-label", label);
    const status = ui("p", "data-help"), list = ui("ul", "home-inbox-items");
    status.setAttribute("role", "status");
    let cursor: ReviewCursor | null = null, partial = false, busy = false, openingReview = false;
    let includePdfMaterials = false, materialsPartial = false;
    const materialRows: { element: HTMLElement; material?: ReviewMaterial }[] = [];
    const filter = ui("select", "text-input"), filterStatus = ui("p", "data-help"), materialNotice = ui("p", "data-help");
    setUiAttr(filter, "aria-label", message("home.filterReviewMaterial"));
    filterStatus.setAttribute("role", "status");
    materialNotice.setAttribute("role", "status");
    filter.hidden = true;
    filterStatus.hidden = true;
    materialNotice.hidden = true;
    function applyMaterialFilter(): void {
        let count = 0;
        for (const { element, material } of materialRows) {
            element.hidden = !!filter.value && (!material || materialKey(material) !== filter.value);
            if (!element.hidden) count++;
        }
        setUiText(filterStatus, filter.value ? displayMessage("queryView.loadedFilterCount", {p0:count,p1:materialRows.length}) : "");
        filterStatus.hidden = !filter.value;
    }
    function updateMaterialOptions(): void {
        const originalSelection = filter.value;
        const materials = new Map<string, ReviewMaterial>();
        for (const { material } of materialRows)
            if (material) materials.set(materialKey(material), material);
        const labels = new Map<string, ReviewMaterial[]>();
        for (const material of materials.values()) {
            const label = JSON.stringify([material.name, material.pageIndex]);
            const matches = labels.get(label) ?? [];
            matches.push(material);
            labels.set(label, matches);
        }
        const shortIdentity = (material: ReviewMaterial) => [material.resource.split("/").at(-1)!.slice(0, 8),
            material.revision.split(":").at(-1)!.slice(0, 8)].join(" / ");
        const all = ui("option", "", message("selectionReview.all"));
        all.value = "";
        replaceUiChildren(filter, all);
        for (const [key, material] of materials) {
            const matches = labels.get(JSON.stringify([material.name, material.pageIndex]))!;
            let name = material.name;
            if (matches.length > 1) {
                const abbreviated = shortIdentity(material);
                const ambiguous = matches.some(other => other !== material && shortIdentity(other) === abbreviated);
                name += " · " + (ambiguous ? [material.resource, material.revision].join(" / ") : abbreviated);
            }
            const option = ui("option", "", displayMessage("pdfEvidence.label", {name,page:material.pageIndex+1}));
            option.value = key; filter.append(option);
        }
        filter.hidden = !materials.size;
        filter.value = materials.has(originalSelection) ? originalSelection : "";
        applyMaterialFilter();
        materialNotice.hidden = !materialsPartial && materials.size > 0;
        setUiText(materialNotice, materialsPartial ? message("home.reviewMaterialsPartial") : message("home.noReviewMaterials"));
    }
    filter.onchange = applyMaterialFilter;
    const seen = new Set<string>();
    const run = async (op: () => Promise<void>) => {
        if (busy) return;
        busy = true;
        try { await op(); }
        catch (error) { if (dialog.open) setUiText(status, errorUiText(error)); }
        finally { busy = false; }
    };
    const load = async (append: boolean) => {
        if (!append) {
            cursor = null; partial = false; seen.clear(); replaceUiChildren(list); more.hidden = true;
            materialsPartial = false; materialNotice.hidden = true;
            materialRows.length = 0; filter.value = ""; filter.hidden = true; filterStatus.hidden = true;
        }
        setUiText(status, message("home.loading"));
        if (!port.current()) throw new UiError(message("queryHit.changed"));
        if (kind === "capture") {
            const drafts = captureRows(await port.request("/api/capture/inbox", {}));
            if (!dialog.open) return;
            if (!port.current()) throw new UiError(message("queryHit.changed"));
            for (const draft of drafts) {
                const row = ui("li"), name = draft.label || draft.id.slice(0, 8);
                row.append(action(name, () => run(async () => {
                    if (!port.current()) throw new UiError(message("queryHit.changed"));
                    await resumeCapture(draft.id, port, dialog);
                    if (dialog.open && port.current()) await load(false);
                })), ui("span", "", draft.target || message("capture.unselectedTarget")));
                if (draft.pending) row.append(ui("span", "knowledge-badge", message("capture.confirmOriginal")));
                list.append(row);
            }
        } else {
            if (!port.scope) throw new UiError(message("workspaceTools.openLibraryFirst"));
            const page = reviewPage(await port.request("/api/knowledge/review-queue", {
                ...port.scope, after: cursor, ...(includePdfMaterials ? {includePdfMaterials:true} : {}),
            }));
            if (!dialog.open) return;
            if (!port.current()) throw new UiError(message("queryHit.changed"));
            partial ||= !page.complete;
            for (const item of page.items) {
                const key = JSON.stringify([item.nodeId, item.id]);
                if (seen.has(key)) continue;
                seen.add(key);
                const row = ui("li");
                row.append(ui("span", "knowledge-badge", item.kind === "suggestion" ? message("selectionReview.pending") : message("hostedReview.discussionUnresolved")),
                    action(item.excerpt || item.id, () => run(async () => {
                        if (!port.current()) throw new UiError(message("queryHit.changed"));
                        // Keep the close participant until the original open has
                        // finished; a dismissed queue must not navigate later.
                        openingReview = true; closeButton.disabled = true; filter.disabled = true; list.inert = true;
                        try {
                            await port.openReview(item);
                            if (dialog.open) dialog.close();
                        } finally { openingReview = false; closeButton.disabled = false; filter.disabled = false; list.inert = false; }
                    })), ui("span", "", item.note));
                if (includePdfMaterials) materialRows.push({element:row,material:item.material});
                list.append(row);
            }
            cursor = page.next; more.hidden = !cursor;
            if (includePdfMaterials) {
                materialsPartial ||= !page.materialsComplete;
                updateMaterialOptions();
            }
        }
        setUiText(status, partial ? message("home.reviewPartial") : list.childElementCount || cursor ? "" :
            kind === "capture" ? message("home.emptyInbox") : message("home.emptyReviews"));
    };
    const more = action(message("home.more"), () => run(() => load(true)));
    const closeButton = action(message("common.close"), () => { if (!openingReview) dialog.close(); });
    const readMaterials = action(message("home.readReviewMaterials"), () => run(async () => {
        includePdfMaterials = true;
        readMaterials.hidden = true;
        await load(false);
    }));
    more.hidden = true;
    dialog.addEventListener("cancel", event => { if (openingReview) event.preventDefault(); });
    dialog.append(ui("h2", "", label), closeButton,
        action(message("home.refresh"), () => run(() => load(false))));
    if (kind === "reviews") dialog.append(readMaterials, filter, filterStatus, materialNotice);
    dialog.append(status, list, more);
    document.body.append(dialog);
    try {
        const closed = new Promise<void>(resolve => dialog.addEventListener("close", () => resolve(), {once: true}));
        dialog.showModal();
        void run(() => load(false));
        await closed;
    } finally { disposeUiTree(dialog); dialog.remove(); }
}

async function resumeCapture(draftId: string, port: HomePort, parent: HTMLDialogElement): Promise<void> {
    const { mountLocalCapture } = await import("./capture-mount");
    if (!parent.open) return;
    if (!port.current()) throw new UiError(message("queryHit.changed"));
    const dialog = ui("dialog", "home-inbox"), host = ui("section"), status = ui("p", "data-warning");
    setUiAttr(dialog, "aria-label", message("capture.retainedDraft"));
    let mounted: MountedLocalCapture | CaptureRecoveryPreview | undefined, closing = false;
    host.inert = true;
    const close = async () => {
        if (!mounted || "readOnly" in mounted) { dialog.close(); return; }
        if (closing) return;
        closing = true;
        try {
            mounted.assertCloseReady();
            const proof = await mounted.guard.prepare();
            if (!mounted.guard.freeze(proof)) throw new UiError(message("desktop.unsavedClose"));
            dialog.close();
        } catch (error) { setUiText(status, errorUiText(error)); }
        finally { closing = false; }
    };
    status.setAttribute("role", "status");
    setUiText(status, message("home.loading"));
    dialog.append(action(message("common.close"), close), host, status); document.body.append(dialog);
    dialog.addEventListener("cancel", event => { event.preventDefault(); void close(); });
    try {
        const closed = new Promise<void>(resolve => dialog.addEventListener("close", () => resolve(), {once: true}));
        dialog.showModal();
        void mountLocalCapture(host, {request: port.request, options: {draftId}, deliverCommitted: port.deliver,
            // The initiating form action releases its busy flag after its callback resolves.
            requestClose: async () => { setTimeout(() => { void close(); }, 0); }
        }, "previewCheckpoint").then(result => {
            if (!dialog.open) { result.dispose(); return; }
            mounted = result; host.inert = false; setUiText(status, "");
        }).catch(error => { if (dialog.open) setUiText(status, errorUiText(error)); });
        await closed;
    } finally { mounted?.dispose(); disposeUiTree(dialog); dialog.remove(); }
}
