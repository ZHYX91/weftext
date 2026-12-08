import { action, ui } from "./native-value-form";
import { message, setUiAttr, setUiText, errorUiText, UiError } from "./ui-locale";
import { encodeLiteral } from "./session";
import { sourceBoundary } from "./editor";
import type { ChangeDesc } from "@codemirror/state";

const kinds = ["title", "heading", "body", "field", "annotation"] as const;
type HitKind = typeof kinds[number];
export interface LibraryHit {
    kind: HitKind;
    title: string;
    entityKey: string;
    sourceHash: string;
    prefix: string;
    suffix: string;
    from: number | null;
    to: number | null;
    annotation: string | null;
}
export interface SearchPage { hits: LibraryHit[]; complete: boolean; next?: string | null }
export function decodeSearchPage(page: SearchPage): SearchPage {
    if (!page || typeof page.complete !== "boolean" || (page.next != null && (typeof page.next !== "string" || !page.next || page.next.length > 128)) || !Array.isArray(page.hits) || page.hits.length > 80 ||
        page.hits.some(hit => !hit || !kinds.includes(hit.kind) || typeof hit.title !== "string" ||
            typeof hit.entityKey !== "string" || !/^weftext-node:\/\/[^/#?]+\/[^/#?]+$/.test(hit.entityKey) ||
            !/^[a-f0-9]{64}$/.test(hit.sourceHash) || typeof hit.prefix !== "string" || typeof hit.suffix !== "string" ||
            (hit.kind === "annotation" ? typeof hit.annotation !== "string" || !hit.annotation : hit.annotation !== null) ||
            (hit.from === null ? hit.to !== null : !Number.isSafeInteger(hit.from) || hit.from < 0 || !Number.isSafeInteger(hit.to) || hit.to! < hit.from)))
        throw new UiError(message("error.invalidResponse"));
    return page;
}
export function searchReference(hit: LibraryHit, needle: string, quote: boolean): string {
    const link = "#link(" + JSON.stringify(hit.entityKey) + ")[" + encodeLiteral(hit.title) + "]";
    return quote ? "#quote[" + encodeLiteral(hit.prefix + needle + hit.suffix) + "] " + link : link;
}

export type LibrarySearchRevealMode = "read" | "edit" | "current";
export interface LibrarySearchRange { from: number; to: number }
type LibrarySearchAnchor = Pick<LibraryHit, "entityKey" | "kind" | "from" | "to" | "annotation">;
function sameLocation(first: LibrarySearchAnchor, second: LibrarySearchAnchor): boolean {
    return first.entityKey === second.entityKey && first.kind === second.kind && first.from === second.from &&
        first.to === second.to && first.annotation === second.annotation;
}
function sameHit(first: LibraryHit, second: LibraryHit): boolean {
    return sameLocation(first, second) && first.sourceHash === second.sourceHash && first.title === second.title &&
        first.prefix === second.prefix && first.suffix === second.suffix;
}

/** Single, volatile result sequence for the currently authorized library. */
export class LibrarySearchResults {
    hits: LibraryHit[] = [];
    next: string | null = null;
    selected = -1;
    scrollTop = 0;
    partial = false;
    loaded = false;
    reopenPages = 1;
    private loadedPages = 0;
    private gap: number | null = null;
    private readonly pageStarts: {index: number; after?: string}[] = [];
    constructor(readonly needle: string, private anchor?: LibrarySearchAnchor) {}
    get awaitingAnchor(): boolean { return this.anchor !== undefined && this.gap === null; }
    afterReopen(): LibrarySearchResults {
        if (!this.hits.length) return this;
        const refresh = this.afterSave();
        refresh.scrollTop = this.scrollTop;
        refresh.reopenPages = Math.max(this.loadedPages, this.reopenPages);
        return refresh;
    }
    afterFor(index: number): string | undefined {
        for (let page = this.pageStarts.length - 1; page >= 0; page--) {
            if (this.pageStarts[page].index <= index) return this.pageStarts[page].after;
        }
        return undefined;
    }
    afterSave(changes?: ChangeDesc): LibrarySearchResults {
        const hit = this.hits[this.selected];
        if (!hit) return new LibrarySearchResults(this.needle, this.anchor);
        const map = (offset: number | null, association: -1 | 1): number | null =>
            offset !== null && changes && offset <= changes.length ? changes.mapPos(offset, association) : offset;
        const {entityKey, kind, annotation} = hit;
        return new LibrarySearchResults(this.needle, {entityKey,kind,annotation,from:map(hit.from,1),to:map(hit.to,-1)});
    }
    addPage(raw: SearchPage, after?: string): void {
        const page = decodeSearchPage(raw);
        if (after !== undefined && (after !== this.next || page.next && page.next <= after))
            throw new UiError(message("error.invalidResponse"));
        if (page.hits.length) this.pageStarts.push({index:this.hits.length,after});
        this.hits.push(...page.hits);
        this.partial ||= !page.complete;
        this.next = page.next ?? null;
        this.loaded = true;
        this.loadedPages++;
        if (!this.anchor || !this.awaitingAnchor) return;
        const anchor = this.anchor;
        const selected = this.hits.findIndex(hit => sameLocation(hit, anchor));
        if (selected !== -1) this.select(selected);
        else {
            // Results are ordered by note id, then by source match. If the
            // saved correction removed a hit, keep its slot for either direction.
            const following = this.hits.findIndex(hit => hit.entityKey > anchor.entityKey ||
                hit.entityKey === anchor.entityKey && hit.annotation === null && hit.from !== null &&
                anchor.annotation === null && anchor.from !== null && hit.from >= anchor.from);
            if (following !== -1 || !this.next) {
                this.gap = following === -1 ? this.hits.length : following;
            }
        }
    }
    select(index: number): void { this.selected = index; this.gap = null; this.anchor = undefined; }
    stepIndex(direction: -1 | 1): number {
        return this.gap !== null ? this.gap + (direction === -1 ? -1 : 0) : this.selected === -1 ? -1 : this.selected + direction;
    }
    canStep(direction: -1 | 1): boolean {
        const target = this.stepIndex(direction);
        return this.awaitingAnchor || target >= 0 && (target < this.hits.length || direction === 1 && !!this.next);
    }
}

/** Use only the original range or a recorded edit transform. Equal text elsewhere is not a match. */
export function librarySearchRange(hit: LibraryHit, needle: string, original: string, current = original, changes?: ChangeDesc): LibrarySearchRange | undefined {
    if (hit.from === null || hit.to === null) return undefined;
    const {from, to} = hit;
    function exact(source: string, start: number, end: number): boolean {
        return Number.isSafeInteger(start) && Number.isSafeInteger(end) && start >= 0 && end > start && end <= source.length
            && sourceBoundary(source, start) && sourceBoundary(source, end) && source.slice(start, end) === needle;
    }
    if (!exact(original, from, to)) throw new UiError(message("queryHit.changed"));
    if (!changes && current === original) return {from, to};
    if (!changes || changes.length !== original.length || changes.newLength !== current.length)
        throw new UiError(message("queryHit.changed"));
    let touched = false;
    changes.iterChangedRanges((start, end) => {
        if (start === end ? from < start && start < to : start < to && from < end) touched = true;
    }, true);
    const mappedFrom = changes.mapPos(from, 1), mappedTo = changes.mapPos(to, -1);
    if (touched || !exact(current, mappedFrom, mappedTo)) throw new UiError(message("queryHit.changed"));
    return {from: mappedFrom, to: mappedTo};
}

interface SearchHost {
    load(needle: string, after?: string): Promise<SearchPage>;
    open(hit: LibraryHit, needle: string, edit: boolean, dismiss: () => void): Promise<boolean>;
    preview?(hit: LibraryHit, needle: string, releaseFocus: () => void, accepts: () => boolean): Promise<void>;
    insert?(source: string): Promise<void>;
    remember(state: LibrarySearchResults): void;
    notifyFailure(error: unknown): void;
    end(): void;
}
export function openLibrarySearch(initial: LibrarySearchResults, host: SearchHost): () => void {
    const trigger = document.activeElement;
    const dialog = ui("dialog","modal library-search");
    setUiAttr(dialog,"aria-label",message("librarySearch.title"));
    const title = ui("h2","",message("librarySearch.title")), form = ui("form"), input = ui("input","text-input"), submit = ui("button","data-button",message("librarySearch.run"));
    input.type = "search"; input.value = initial.needle; input.required = true; input.maxLength = 512;
    setUiAttr(input,"aria-label",message("librarySearch.query"));
    const status = ui("p","data-help"), results = ui("div","library-search-results");
    status.setAttribute("aria-live","polite");
    let generation = 0, actionPending = false, composing = false, releasedFocus = false, state = initial;
    function retainScroll(): void {
        if (dialog.open && results.childElementCount && input.value.trim() === state.needle) state.scrollTop = results.scrollTop;
    }
    function releaseFocus(): void {
        retainScroll();
        dialog.close();
        releasedFocus = true;
    }
    function close(restoreFocus = true) {
        if (!dialog.isConnected) return;
        retainScroll();
        generation++; dialog.close(); dialog.remove(); host.end();
        if (restoreFocus && trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
    }
    const closeButton = action(message("common.close"), () => {if (!actionPending) close();});
    async function runAction(operation: () => Promise<boolean | void>, restore: boolean, returnTo?: HTMLElement) {
        if (actionPending) return;
        const focused = returnTo ?? document.activeElement;
        actionPending = true; form.inert = true; results.inert = true;
        try { if (await operation() !== false) close(restore); }
        catch (error) {
            if (dialog.isConnected) setUiText(status, error instanceof Error ? errorUiText(error) : message("error.invalidResponse"));
            else host.notifyFailure(error);
        }
        finally {
            actionPending = false; form.inert = false; results.inert = false;
            if (releasedFocus && dialog.isConnected) {
                releasedFocus = false;
                dialog.showModal();
                results.scrollTop = state.scrollTop;
                if (focused instanceof HTMLElement && focused.isConnected) focused.focus({preventScroll:true});
            }
        }
    }
    function appendResults(from: number): void {
        const presented = state, needle = presented.needle, preview = host.preview;
        setUiText(status, state.partial ? message("librarySearch.partial") : (state.hits.length || state.next) ? "" : message("queryHit.empty"));
        for (const [offset, hit] of state.hits.slice(from).entries()) {
            const index = from + offset;
            const card = ui("article","knowledge-card");
            const heading = ui("header"), excerpt = ui("p","knowledge-excerpt");
            heading.append(ui("span","knowledge-badge",(hit.kind === "title" ? message("librarySearch.noteTitle") : message(`librarySearch.${hit.kind}`))),ui("strong","",hit.title));
            excerpt.append(hit.prefix,ui("mark","",needle),hit.suffix);
            const open = (edit: boolean) => runAction(async () => {
                if (!await host.open(hit, needle, edit, releaseFocus)) return false;
                state.select(index);
                return true;
            }, false);
            if (index === state.selected) card.setAttribute("aria-current","true");
            card.append(heading,excerpt,action(message("common.open"),()=>open(false)));
            if (preview) {
                const view = action(message("common.previewSourceAtSide"), () => runAction(async () => {
                    const accepts = () => dialog.isConnected && view.isConnected && state === presented && input.value.trim() === needle;
                    await preview(hit, needle, releaseFocus, accepts);
                    return false;
                }, false, view));
                card.append(view);
            }
            if (hit.kind === "body" && hit.from !== null && hit.to !== null)
                card.append(action(message("writing.editHere"), () => open(true)));
            if (host.insert) for (const quote of [false,true])
                card.append(action(quote ? message("librarySearch.quote") : message("librarySearch.link"),
                    () => runAction(async () => {
                        const page = decodeSearchPage(await host.load(needle, state.afterFor(index)));
                        if (!dialog.isConnected || !page.hits.some(fresh => sameHit(hit, fresh)))
                            throw new UiError(message("queryHit.changed"));
                        await host.insert!(searchReference(hit,needle,quote));
                    },true)));
            results.append(card);
        }
        if (state.next) {
            const cursor = state.next;
            const more = action(message("librarySearch.more"), () => search(cursor));
            more.dataset.searchMore = ""; results.append(more);
        }
    }
    async function search(after?: string, refreshRetained = false) {
        const needle = input.value.trim(), ticket = ++generation;
        if (!after) {
            if (!refreshRetained) state = new LibrarySearchResults(needle);
            results.replaceChildren();
        }
        const moreButton = results.querySelector<HTMLButtonElement>("[data-search-more]");
        if (moreButton) moreButton.disabled = true;
        status.textContent = "";
        if (!needle) return;
        host.remember(state); setUiText(status,message("librarySearch.searching"));
        try {
            const previousLength = state.hits.length;
            let cursor = after;
            const pages = refreshRetained ? state.reopenPages : 1;
            for (let pageIndex = 0; pageIndex < pages; pageIndex++) {
                const page = await host.load(needle, cursor);
                if (generation !== ticket || !dialog.isConnected) return;
                state.addPage(page, cursor);
                if (!state.next) break;
                cursor = state.next;
            }
            moreButton?.remove();
            appendResults(previousLength);
            if (refreshRetained) {
                results.scrollTop = state.scrollTop;
                if (document.activeElement === input && !composing)
                    results.querySelector<HTMLButtonElement>('[aria-current="true"] button')?.focus({preventScroll: true});
            }
        } catch(error) {
            if (ticket === generation && dialog.isConnected) {
                if (moreButton) moreButton.disabled = false;
                setUiText(status, error instanceof Error ? errorUiText(error) : message("error.invalidResponse"));
            }
        }
    }
    const changed = () => { generation++; results.replaceChildren(); status.textContent = ""; };
    form.onsubmit = event => {event.preventDefault(); if (!composing) void search();};
    input.addEventListener("compositionstart", () => { composing = true; });
    input.addEventListener("compositionend", () => { composing = false; changed(); });
    input.oninput = event => { if (!composing && !(event as InputEvent).isComposing) changed(); };
    form.append(input,submit); dialog.append(title,form,status,results,closeButton);
    dialog.oncancel = event => {event.preventDefault(); if (!actionPending && !composing) close();};
    document.body.append(dialog); dialog.showModal();
    if (initial.loaded) {
        appendResults(0);
        results.scrollTop = initial.scrollTop;
        const selected = results.querySelector<HTMLButtonElement>('[aria-current="true"] button');
        if (selected) selected.focus({preventScroll: true});
        else { input.focus(); input.select(); }
    } else {
        input.focus(); input.select();
        if (initial.needle.trim()) void search(undefined, true);
    }
    return () => close(false);
}
