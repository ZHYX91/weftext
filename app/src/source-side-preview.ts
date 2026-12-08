import { sourceBoundary, type SourceSelection } from "./editor";
import { showLibraryDialog } from "./local-library-modal";
import { action, ui } from "./native-value-form";
import type { UiText } from "./ui-locale";

export function savedOccurrenceRange(source: string, occurrence: { utf16From: number; utf16To: number; kind: string }, raw?: string): SourceSelection | undefined {
    const { utf16From: from, utf16To: to } = occurrence;
    if (!raw || !Number.isSafeInteger(from) || !Number.isSafeInteger(to) || from >= to
        || !sourceBoundary(source, from) || !sourceBoundary(source, to)) return;
    const matched = source.slice(from, to);
    if (raw === matched) return { from, to };
    if ((occurrence.kind === "native" || occurrence.kind === "nativeLabel") && from > 0 && source[from - 1] === "#" && raw === `#${matched}`)
        return { from: from - 1, to };
}

export function showSavedSourcePreview(title: UiText, locationUnavailable: UiText, source: string, range?: SourceSelection, trigger?: HTMLElement) {
    return showLibraryDialog<void>({
        document,
        element: ui,
        closeButton: close => action("×", close, "icon-button"),
    }, title, range ? "" : locationUnavailable, form => {
        const pre = ui("pre");
        if (range) {
            const { from, to } = range;
            const match = ui("mark", "", source.slice(from, to));
            pre.append(source.slice(0, from), match, source.slice(to));
            requestAnimationFrame(() => {
                const dialog = match.closest("dialog");
                if (dialog?.open) dialog.scrollTop += match.getBoundingClientRect().top - dialog.getBoundingClientRect().top - dialog.clientHeight / 3;
            });
        } else pre.textContent = source;
        form.append(pre);
    }, { trigger });
}
