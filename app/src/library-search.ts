import { action, ui } from "./native-value-form";
import { message, setUiAttr, setUiText, errorUiText, UiError } from "./ui-locale";
import { encodeLiteral } from "./session";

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
interface SearchHost {
    load(needle: string, after?: string): Promise<SearchPage>;
    open(hit: LibraryHit, needle: string, dismiss: () => void): Promise<void>;
    insert?(source: string): Promise<void>;
    remember(needle: string): void;
    notifyFailure(error: unknown): void;
    end(): void;
}
export function openLibrarySearch(initial: string, host: SearchHost): void {
    const trigger = document.activeElement;
    const dialog = ui("dialog","modal library-search");
    setUiAttr(dialog,"aria-label",message("librarySearch.title"));
    const title = ui("h2","",message("librarySearch.title")), form = ui("form"), input = ui("input","text-input"), submit = ui("button","data-button",message("librarySearch.run"));
    input.type = "search"; input.value = initial; input.required = true; input.maxLength = 512;
    setUiAttr(input,"aria-label",message("librarySearch.query"));
    const status = ui("p","data-help"), results = ui("div","library-search-results");
    status.setAttribute("aria-live","polite");
    let generation = 0, actionPending = false;
    function close(restoreFocus = true) {
        if (!dialog.isConnected) return;
        generation++; dialog.close(); dialog.remove(); host.end();
        if (restoreFocus && trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
    }
    const closeButton = action(message("common.close"), () => {if (!actionPending) close();});
    async function runAction(operation: () => Promise<void>, restore: boolean) {
        if (actionPending) return;
        actionPending = true; form.inert = true; results.inert = true;
        try { await operation(); close(restore); }
        catch (error) {
            if (dialog.isConnected) setUiText(status, error instanceof Error ? errorUiText(error) : message("error.invalidResponse"));
            else host.notifyFailure(error);
        }
        finally {actionPending = false; form.inert = false; results.inert = false;}
    }
    let partial = false;
    async function search(after?: string) {
        const needle = input.value.trim(), ticket = ++generation;
        if (!after) { results.replaceChildren(); partial = false; }
        const moreButton = results.querySelector<HTMLButtonElement>("[data-search-more]");
        if (moreButton) moreButton.disabled = true;
        status.textContent = "";
        if (!needle) return;
        host.remember(needle); setUiText(status,message("librarySearch.searching"));
        try {
            const page = decodeSearchPage(await host.load(needle, after));
            if (generation !== ticket || !dialog.isConnected) return;
            partial ||= !page.complete;
            if (page.next && after && page.next <= after) throw new UiError(message("error.invalidResponse"));
            moreButton?.remove();
            setUiText(status, partial ? message("librarySearch.partial") : (page.hits.length || results.childElementCount || page.next) ? "" : message("queryHit.empty"));
            for (const hit of page.hits) {
                const card = ui("article","knowledge-card");
                const heading = ui("header"), excerpt = ui("p","knowledge-excerpt");
                heading.append(ui("span","knowledge-badge",(hit.kind === "title" ? message("librarySearch.noteTitle") : message(`librarySearch.${hit.kind}`))),ui("strong","",hit.title));
                excerpt.append(hit.prefix,ui("mark","",needle),hit.suffix);
                card.append(heading,excerpt,action(message("common.open"),()=>runAction(()=>host.open(hit,needle,()=>close(false)),false)));
                if (host.insert) for (const quote of [false,true])
                    card.append(action(quote ? message("librarySearch.quote") : message("librarySearch.link"),
                        () => runAction(()=>host.insert!(searchReference(hit,needle,quote)),true)));
                results.append(card);
            }
            if (page.next) {
                const cursor = page.next;
                const more = action(message("librarySearch.more"), () => search(cursor));
                more.dataset.searchMore = ""; results.append(more);
            }
        } catch(error) {
            if (ticket === generation && dialog.isConnected) {
                if (moreButton) moreButton.disabled = false;
                setUiText(status, error instanceof Error ? errorUiText(error) : message("error.invalidResponse"));
            }
        }
    }
    form.onsubmit = event => {event.preventDefault(); void search();};
    input.oninput = () => {generation++; results.replaceChildren(); status.textContent = "";};
    form.append(input,submit); dialog.append(title,form,status,results,closeButton);
    dialog.oncancel = event => {event.preventDefault(); if (!actionPending) close();};
    document.body.append(dialog); dialog.showModal(); input.focus(); input.select();
    if (initial.trim()) void search();
}
