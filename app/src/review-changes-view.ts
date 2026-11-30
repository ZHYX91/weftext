import { reviewParts, composeReview } from "./review-changes";
import { action, ui } from "./native-value-form";
import { displayMessage, message, setUiAttr, setUiText, type UiText } from "./ui-locale";

export function compareSourceChanges(before: string, after: string, leftLabel: UiText, rightLabel: UiText,
    onCompose?: (source: string) => void) {
    const parts = reviewParts(before, after);
    const changes = parts.flatMap((part, index) => part.kind === "change" ? [index] : []);
    const selected = new Set<number>();
    const root = ui("section", "source-changes");
    const toolbar = ui("div", "history-actions");
    const status = ui("span", "history-help");
    status.setAttribute("role", "status");
    const columns = ui("div", "history-comparison");
    const lane = (label: UiText) => {
        const block = ui("section", "history-source-pane"), text = ui("pre", "history-source");
        text.tabIndex = 0;
        setUiAttr(text, "aria-label", label);
        block.append(ui("h3", "", label), text);
        columns.append(block);
        return text;
    };
    const left = lane(leftLabel), right = lane(rightLabel);
    const anchors: [HTMLElement, HTMLElement][] = [];
    for (const part of parts) {
        if (part.kind === "context") {
            left.append(document.createTextNode(part.text));
            right.append(document.createTextNode(part.text));
        } else {
            const removed = ui("del", "history-removed", part.before);
            const added = ui("ins", "history-added", part.after);
            anchors.push([removed, added]);
            left.append(removed);
            right.append(added);
        }
    }
    let current = 0, editable = !!onCompose;
    const previous = action(message("reviewChange.previous"), () => navigate(current - 1), "history-button");
    const next = action(message("reviewChange.next"), () => navigate(current + 1), "history-button");
    const keep = action(message("reviewChange.draft"), () => choose(false), "history-button");
    const use = action(message("reviewChange.disk"), () => choose(true), "history-button");
    function update(): void {
        previous.disabled = current === 0;
        next.disabled = current + 1 >= changes.length;
        keep.disabled = use.disabled = !editable;
        const disk = selected.has(changes[current]);
        keep.setAttribute("aria-pressed", String(!disk));
        use.setAttribute("aria-pressed", String(disk));
        setUiText(status, displayMessage("reviewChange.position", {index: current + 1, count: changes.length}));
    }
    function navigate(index: number): void {
        if (index < 0 || index >= changes.length) return;
        for (const mark of anchors[current]) mark.classList.remove("review-current");
        current = index;
        for (const mark of anchors[current]) {
            mark.classList.add("review-current");
            // Scroll the text lanes only. Keep keyboard focus and the change toolbar in view.
            const pane = mark.parentElement!;
            pane.scrollTop += mark.getBoundingClientRect().top - pane.getBoundingClientRect().top - pane.clientHeight / 3;
        }
        update();
    }
    function choose(disk: boolean): void {
        if (!editable || !onCompose) return;
        if (disk) selected.add(changes[current]);
        else selected.delete(changes[current]);
        onCompose(composeReview(parts, selected));
        update();
    }
    if (changes.length) {
        toolbar.append(previous, status, next);
        if (onCompose) toolbar.append(keep, use);
        root.append(toolbar);
        for (const mark of anchors[0]) mark.classList.add("review-current");
        update();
    }
    root.append(columns);
    return {element: root, setEditable(value: boolean) { editable = !!onCompose && value; if (changes.length) update(); }};
}
