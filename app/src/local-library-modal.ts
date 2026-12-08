import type { LibraryCloseActivity } from "./library-native-close";
import { displayMessage, setUiAttr, uiDisplayParameter, type UiText } from "./ui-locale";

export function createLibraryModal(host: {
    closeActivity: LibraryCloseActivity;
    document: Pick<Document, "activeElement" | "body">;
    element<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: UiText): HTMLElementTagNameMap[K];
    closeButton(onClose: () => void): HTMLButtonElement;
}) {
    return function showLibraryModal<T>(
        title: UiText,
        description: UiText,
        build: (form: HTMLFormElement, close: (value: T | null) => void) => void,
        side?: { trigger?: HTMLElement },
    ): Promise<T | null> {
        return host.closeActivity.run(async () => {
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
            const result = new Promise<T | null>(done => { resolve = done; });
            function close(value: T | null): void {
                dialog.close();
                dialog.remove();
                if (trigger?.isConnected) trigger.focus({ preventScroll: true });
                resolve(value);
            }
            dialog.addEventListener("cancel", event => { event.preventDefault(); close(null); });
            build(form, close);
            dialog.showModal();
            setTimeout(() => form.querySelector<HTMLElement>("input,textarea,button")?.focus(), 20);
            return await result;
        });
    };
}
