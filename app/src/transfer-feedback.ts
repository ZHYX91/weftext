import { userErrorPresentation } from "./api-error";
import { disposeUiTree, message as uiMessage, replaceUiChildren, setUiText, type UiText } from "./ui-locale";

export function transferDetails(text: UiText): HTMLDetailsElement {
    const details = document.createElement("details");
    const summary = document.createElement("summary"), body = document.createElement("pre");
    setUiText(summary, uiMessage("transfer.technicalDetails"));
    setUiText(body, text);
    details.append(summary, body);
    return details;
}

export function showTransferErrorDetails(host: HTMLElement, details?: UiText): void {
    replaceUiChildren(host, ...(details === undefined ? [] : [transferDetails(details)]));
}

export function setTransferPrompt(target: HTMLElement, prompt: UiText, details?: UiText): void {
    const previous = target.nextElementSibling;
    if (previous?.matches("details.transfer-prompt-details")) {
        disposeUiTree(previous);
        previous.remove();
    }
    setUiText(target, prompt);
    if (details) {
        const disclosure = transferDetails(details);
        disclosure.classList.add("transfer-prompt-details");
        target.after(disclosure);
    }
}

export function setTransferError(target: HTMLElement, error: unknown): void {
    const { summary, details } = userErrorPresentation(error);
    setTransferPrompt(target, summary, details);
}

export function unconfirmedImportStatus(status?: string): UiText {
    switch (status) {
        case "notRegistered": return uiMessage("transfer.importNotRegistered");
        case "notCommitted": return uiMessage("transfer.importNotCommitted");
        case "recoveryPending": return uiMessage("transfer.importRecovering");
        default: return uiMessage("transfer.importCheckOriginal");
    }
}
