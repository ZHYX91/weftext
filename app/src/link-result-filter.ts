import { displayMessage, message, setUiAttr, setUiText, uiTextNode } from "./ui-locale";

export interface VisibleLinkRow {
    element: HTMLElement;
    values: readonly string[];
    groups?: readonly HTMLElement[];
}

function normalized(value: string): string {
    return value.normalize("NFC").replaceAll("\\", "/").toLowerCase();
}

/** Operate on the ordinary link rows already rendered by the authorized view. */
export function linkResultFilter(rows: readonly VisibleLinkRow[], query: string, onQuery: (value: string) => void): HTMLElement {
    const groups = new Set<HTMLElement>();
    const fields = rows.map(({ element, values, groups: rowGroups = [] }) => {
        element.classList.add("knowledge-filterable-link");
        for (const group of rowGroups)
            groups.add(group);
        return { element, values: values.map(normalized), rowGroups };
    });
    const control = document.createElement("div");
    control.className = "knowledge-link-filter";
    const label = document.createElement("label");
    label.className = "knowledge-field";
    const input = document.createElement("input");
    input.type = "search";
    input.className = "knowledge-input";
    input.dataset.knowledgeFocus = "link-result-filter";
    input.value = query;
    setUiAttr(input, "aria-label", message("knowledge.filterOrdinaryLinks"));
    label.append(uiTextNode(message("knowledge.filterOrdinaryLinks")), input);
    const clear = document.createElement("button");
    clear.className = "knowledge-button";
    clear.type = "button";
    setUiText(clear, message("knowledge.clearLinkFilter"));
    const status = document.createElement("span");
    status.setAttribute("role", "status");

    function apply(): void {
        const term = normalized(input.value.trim());
        const visibleGroups = new Set<HTMLElement>();
        let count = 0;
        for (const { element, values, rowGroups } of fields) {
            const matches = !term || values.some(value => value.includes(term));
            element.hidden = !matches;
            if (matches) {
                count++;
                for (const group of rowGroups)
                    visibleGroups.add(group);
            }
        }
        for (const group of groups)
            group.hidden = !visibleGroups.has(group);
        clear.disabled = !input.value;
        setUiText(status, !term ? "" : count
            ? displayMessage("knowledge.filteredOrdinaryLinkCount", { p0: count, p1: fields.length })
            : message("knowledge.noMatchingOrdinaryLinks"));
    }

    function update(): void {
        if (!control.isConnected)
            return;
        onQuery(input.value);
        apply();
    }
    let composing = false;
    input.addEventListener("compositionstart", () => { composing = true; });
    input.addEventListener("input", event => {
        if (!composing && !(event as InputEvent).isComposing)
            update();
    });
    input.addEventListener("compositionend", () => { composing = false; update(); });
    clear.onclick = () => { input.focus(); input.value = ""; update(); };
    const actions = document.createElement("div");
    actions.className = "knowledge-actions";
    actions.append(clear, status);
    control.append(label, actions);
    apply();
    return control;
}
