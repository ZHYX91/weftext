import type { LibraryCloseActivity } from "./library-native-close";
import { displayMessage, disposeUiTree, setUiAttr, uiDisplayParameter, type UiText } from "./ui-locale";

interface LibraryDialogHost {
    document: Pick<Document, "activeElement" | "body">;
    element<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: UiText): HTMLElementTagNameMap[K];
    closeButton(onClose: () => void): HTMLButtonElement;
}

export function showLibraryDialog<T>(host: LibraryDialogHost, title: UiText, description: UiText,
    build: (form: HTMLFormElement, close: (value: T | null) => void) => void, side?: { trigger?: HTMLElement },
): { result: Promise<T | null>; retire: () => void } {
    const trigger = side?.trigger ?? host.document.activeElement as HTMLElement | null;
    const dialog = host.element("dialog", side ? "modal source-side-preview" : "modal");
    setUiAttr(dialog, "aria-label", title);
    const closeButton = host.closeButton(() => close(null));
    setUiAttr(closeButton, "aria-label", displayMessage("shell.closeDocument", { p0: uiDisplayParameter(title) }));
    const heading = host.element("div", "modal-heading");
    heading.append(host.element("h2", "", title), closeButton);
    dialog.append(heading);
    if (description !== "") dialog.append(host.element("p", "modal-description", description));
    const form = host.element("form", "modal-form");
    dialog.append(form);
    host.document.body.append(dialog);
    let resolve!: (value: T | null) => void;
    let finished = false;
    const result = new Promise<T | null>(done => { resolve = done; });
    function close(value: T | null, restoreFocus = true): void {
        if (finished) return;
        finished = true;
        dialog.close();
        disposeUiTree(dialog);
        if (!restoreFocus) {
            dialog.removeAttribute("aria-label");
            dialog.replaceChildren();
        }
        dialog.remove();
        if (restoreFocus && trigger?.isConnected) trigger.focus({ preventScroll: true });
        resolve(value);
    }
    dialog.addEventListener("cancel", event => { event.preventDefault(); close(null); });
    build(form, close);
    dialog.showModal();
    // Move off the heading's close button immediately. A delayed focus change
    // could interrupt typing or a selection in another field.
    if (host.document.activeElement === closeButton || host.document.activeElement === dialog)
        form.querySelector<HTMLElement>("input,textarea,button")?.focus();
    return { result, retire: () => close(null, false) };
}

export function createLibraryModal(host: LibraryDialogHost & { closeActivity: LibraryCloseActivity }) {
    return <T>(title: UiText, description: UiText, build: (form: HTMLFormElement, close: (value: T | null) => void) => void): Promise<T | null> =>
        host.closeActivity.run(() => showLibraryDialog(host, title, description, build).result);
}
