import { ui } from "./data-panel";
import type { QueryResult, QueryRow } from "./query-panel";
import { displayMessage, message, setUiText, uiDisplayParameter } from "./ui-locale";

export interface LoadedTitleFilter {
    value: string;
}
export interface SavedQueryTitleFilter extends LoadedTitleFilter {
    result: QueryResult;
    mode: "current" | "pinned";
    revision?: string;
}

/** Match only the text titles that this result supplied, never fallback paths or body fields. */
export function loadedTitleFilter(rows: QueryRow[], state: LoadedTitleFilter, current: () => boolean, render: (matches: QueryRow[]) => void): HTMLElement | null {
    const normalized = (value: string) => value.normalize("NFC").toLowerCase();
    const titles = rows.flatMap(row => {
        const title = row.cells.title;
        return title?.state === "value" && title.value.kind === "text" ? [{ row, text: normalized(title.value.value) }] : [];
    });
    if (!titles.length)
        return null;
    const control = ui("section", "embedded-query-result-filter"), label = ui("label", "embedded-query-field", message("queryView.filterLoadedTitles"));
    const input = ui("input", "embedded-query-input"), clear = ui("button", "embedded-query-button", message("queryView.clearLoadedFilter"));
    const status = ui("span", "embedded-query-help");
    status.setAttribute("role", "status");
    input.type = "search";
    input.dataset.controlKey = "embedded-query-filter";
    input.value = state.value;
    clear.type = "button";
    label.append(input);
    control.append(label, clear, status);
    let term: string | undefined;
    const paint = () => {
        clear.disabled = !input.value;
        const query = normalized(input.value.trim());
        if (query === term)
            return;
        term = query;
        const matches = query ? titles.filter(title => title.text.includes(query)).map(title => title.row) : rows;
        render(matches);
        setUiText(status, query ? displayMessage("queryView.loadedFilterCount", { p0: matches.length, p1: rows.length }) : "");
    };
    const update = () => {
        if (!control.isConnected || !current())
            return;
        state.value = input.value;
        paint();
    };
    let composing = false;
    input.addEventListener("compositionstart", () => { composing = true; });
    input.addEventListener("input", event => { if (!composing && !(event as InputEvent).isComposing) update(); });
    input.addEventListener("compositionend", () => { composing = false; update(); });
    clear.onclick = () => { input.value = ""; input.focus(); update(); };
    paint();
    return control;
}

export function savedQueryTitleFilter(state: SavedQueryTitleFilter, current: () => boolean, render: (matches: QueryRow[]) => void): HTMLElement | null {
    const { rows } = state.result;
    if (!rows.every(row => {
        const title = row.cells.title;
        return !!row.entityKey && title?.state === "value" && title.value.kind === "text";
    }))
        return null;
    const control = loadedTitleFilter(rows, state, current, render);
    if (control) {
        const mode = state.mode === "pinned" && state.revision
            ? displayMessage("embeddedQuery.pinnedCallDefinition", { p0: uiDisplayParameter(state.revision) })
            : message("hostedQuery.currentDefinitionChoice");
        control.prepend(ui("p", "embedded-query-help", mode));
        if (state.mode === "current" && state.revision)
            control.append(ui("p", "embedded-query-help", displayMessage("queryDefinition.ownerRevision", { p0: uiDisplayParameter(state.revision) })));
    }
    return control;
}
