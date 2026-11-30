import { message, setUiAttr, setUiText, type UiText } from "./ui-locale";

export type SelectionReviewKind = "comment" | "suggestion";
export interface SelectionReview {
    open(kind: SelectionReviewKind): Promise<void>;
}

/** Selection, geometry and ownership are read together, before moving focus to Review. */
export function installSelectionReview(read: (range: Range) => SelectionReview | null, report: (error: unknown) => void): void {
    const bar = document.createElement("div");
    bar.className = "selection-review-actions";
    bar.setAttribute("role", "toolbar");
    setUiAttr(bar, "aria-label", message("localChrome.review"));
    let owner: SelectionReview | null = null;
    const hide = () => { bar.hidden = true; owner = null; };
    function action(label: UiText, kind: SelectionReviewKind): void {
        const button = document.createElement("button");
        button.type = "button";
        setUiText(button, label);
        button.addEventListener("pointerdown", event => event.preventDefault());
        button.addEventListener("click", () => {
            const selected = owner;
            hide();
            if (selected) void selected.open(kind).catch(report);
        });
        bar.append(button);
    }
    action(message("selectionReview.comment"), "comment"); action(message("selectionReview.suggest"), "suggestion");
    bar.addEventListener("keydown", event => { if (event.key === "Escape") hide(); });
    hide(); document.body.append(bar);
    let frame = 0;
    const refresh = () => {
        frame = 0;
        if (bar.contains(document.activeElement)) return;
        const selection = window.getSelection();
        if (!selection || selection.isCollapsed || selection.rangeCount !== 1 || document.querySelector("dialog[open]")) return hide();
        const range = selection.getRangeAt(0), next = read(range);
        if (!next) return hide();
        const box = range.getBoundingClientRect();
        if (!box.height || box.bottom < 0 || box.top > window.innerHeight) return hide();
        owner = next;
        bar.hidden = false;
        bar.style.left = Math.max(6, Math.min(box.left, window.innerWidth - bar.offsetWidth - 6)) + "px";
        bar.style.top = Math.max(6, box.top >= bar.offsetHeight + 8 ? box.top - bar.offsetHeight - 6 : Math.min(box.bottom + 6, window.innerHeight - bar.offsetHeight - 6)) + "px";
    };
    const changed = () => { if (!frame) frame = requestAnimationFrame(refresh); };
    document.addEventListener("selectionchange", changed);
    document.addEventListener("pointerup", changed);
    document.addEventListener("scroll", () => { if (owner) changed(); }, true);
    window.addEventListener("resize", () => { if (owner) changed(); });
}
