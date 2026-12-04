import { ui } from "./data-panel";
import { displayMessage, uiDisplayParameter, type UiText } from "./ui-locale";

/** Board displays own this session-only state. It is never part of a Query or saved view. */
export class QueryGroupDisclosure {
    private context: string | undefined;
    private collapsed = new Set<string>();

    bind(context: string): void {
        if (context === this.context) return;
        this.context = context;
        this.clear();
    }

    clear(): void { this.collapsed = new Set(); }

    render(className: string, field: string, group: string, label: UiText, count: number): HTMLDetailsElement {
        const key = JSON.stringify(["query-result-group", field, group]);
        const summary = ui("summary", "query-group-summary", displayMessage("queryView.groupResultCount", { p0: uiDisplayParameter(label), p1: count }));
        summary.dataset.controlKey = key;
        const lane = ui("details", className), collapsed = this.collapsed;
        lane.open = !collapsed.has(key);
        lane.ontoggle = () => {
            if (!lane.isConnected || this.collapsed !== collapsed) return;
            if (lane.open) collapsed.delete(key);
            else collapsed.add(key);
        };
        lane.append(summary);
        return lane;
    }
}
