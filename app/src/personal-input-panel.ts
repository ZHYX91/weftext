import { message as uiMessage, displayMessage, replaceUiChildren, setUiText, setUiAttr, type UiText } from "./ui-locale";
import { userErrorPresentation } from "./api-error";
import { PersonalInputRecovery, isPersonalCopy, personalInputText, type PersonalInputRecord } from "./personal-input-recovery";
import type { AuthorProducerState } from "./author-input";

function appendDetails(host: HTMLElement, content: UiText): void {
    const details = document.createElement("details"), label = document.createElement("summary"), body = document.createElement("pre");
    setUiText(label, uiMessage("common.originalDiagnostic"));
    setUiText(body, content);
    details.append(label, body);
    host.append(details);
}

function showActionError(status: HTMLElement, details: HTMLElement, error: unknown): void {
    const presentation = userErrorPresentation(error);
    const summary = typeof presentation.summary === "object" && presentation.summary.key === "error.unconfirmedAction"
        ? uiMessage("personalInput.actionFailed") : presentation.summary;
    setUiText(status, summary);
    replaceUiChildren(details);
    if (presentation.details) appendDetails(details, presentation.details);
}

export function renderPersonalInputs(host: HTMLElement, recovery: PersonalInputRecovery, audience: string, actions: {
    retry(): Promise<void>;
    restore(record: PersonalInputRecord): Promise<void>;
    editCopy(record: PersonalInputRecord): Promise<void>;
    editingCopy(record: PersonalInputRecord): boolean;
    operation(record: PersonalInputRecord): Promise<void>;
    producers(): AuthorProducerState[];
    discardProducer(producer: AuthorProducerState): Promise<void>;
    changed(): void;
}): void {
    replaceUiChildren(host);
    const title = document.createElement("h2");
    setUiText(title, uiMessage("personalInput.title"));
    host.append(title);
    const help = document.createElement("p");
    setUiText(help, uiMessage("personalInput.help"));
    host.append(help);
    const notice = recovery.notice(audience);
    if (notice) {
        const warning = document.createElement("p");
        setUiText(warning, uiMessage(notice.kind === "read" ? "personalInput.readFailed" : "personalInput.keepFailed"));
        warning.setAttribute("role", "alert");
        host.append(warning);
        appendDetails(host, () => notice.error.message);
        if (notice.kind === "write") {
            const retry = document.createElement("button"), details = document.createElement("div");
            retry.type = "button";
            setUiText(retry, uiMessage("common.retry"));
            retry.onclick = async () => {
                retry.disabled = true;
                try {
                    await actions.retry();
                    actions.changed();
                } catch (error) {
                    showActionError(warning, details, error);
                } finally {
                    retry.disabled = false;
                }
            };
            host.append(retry, details);
        }
    }
    for (const record of recovery.list(audience)) {
        const row = document.createElement("section"), input = document.createElement("textarea"), status = document.createElement("p"), details = document.createElement("div");
        input.value = personalInputText(record);
        input.readOnly = true;
        input.rows = 5;
        setUiAttr(input, "aria-label", uiMessage("personalInput.textLabel"));
        status.setAttribute("role", "status");
        const action = (label: UiText, work: () => void | Promise<void>, refresh = true) => {
            const button = document.createElement("button");
            button.type = "button";
            setUiText(button, label);
            button.onclick = () => {
                button.disabled = true;
                replaceUiChildren(details);
                Promise.resolve().then(work).then(() => { if (refresh) actions.changed(); })
                    .catch(error => showActionError(status, details, error)).finally(() => { button.disabled = false; });
            };
            return button;
        };
        row.append(input, action(uiMessage("personalInput.copyText"), async () => {
            input.focus();
            input.select();
            try {
                if (navigator.clipboard?.writeText) {
                    await navigator.clipboard.writeText(input.value);
                    setUiText(status, uiMessage("personalInput.textRetrieved"));
                    return;
                }
            } catch { /* Keep the text selected when the platform denies direct copying. */ }
            setUiText(status, uiMessage("personalInput.textSelected"));
        }, false));
        row.append(action(uiMessage("personalInput.editCopy"), () => actions.editCopy(record)));
        if (record.pending) {
            const operation = document.createElement("p");
            const { operationId, status: saveStatus } = record.pending;
            setUiText(operation, uiMessage(saveStatus === "unresolved" ? "personalInput.operationUnconfirmed" : saveStatus === "committed" ? "personalInput.operationCommitted" : "personalInput.operationEnded"));
            row.append(operation);
            appendDetails(row, displayMessage("personalInput.originalSaveSummary", { p0: operationId, p1: saveStatus }));
        }
        if (record.pending?.status === "unresolved")
            row.append(action(uiMessage("personalInput.resolveOriginalSave"), () => actions.operation(record)));
        if (record.owner.kind === "body" && !isPersonalCopy(record))
            row.append(action(uiMessage("personalInput.restoreDraft"), () => actions.restore(record)));
        const remove = action(uiMessage("personalInput.removeRetrieved"), async () => { await recovery.remove(audience, record); row.remove(); });
        remove.disabled = record.pending?.status === "unresolved" || actions.editingCopy(record);
        row.append(remove, status, details);
        host.append(row);
    }
    for (const producer of actions.producers().filter(item => item.retired && (item.unapplied || item.nativePending))) {
        const row = document.createElement("section"), status = document.createElement("p"), description = document.createElement("p"), discard = document.createElement("button"), details = document.createElement("div");
        setUiText(description, uiMessage("personalInput.previousFormPending"));
        discard.type = "button";
        setUiText(discard, uiMessage("personalInput.discardPreviousForm"));
        discard.disabled = recovery.list(audience).some(record => record.producer?.producerId === producer.producerId && (record.pending?.status === "unresolved" || actions.editingCopy(record)));
        discard.onclick = () => { discard.disabled = true; void actions.discardProducer(producer).then(actions.changed).catch(error => { showActionError(status, details, error); discard.disabled = false; }); };
        status.setAttribute("role", "status");
        row.append(description, discard, status);
        appendDetails(row, `${producer.owner.kind}\n${producer.producerId}`);
        row.append(details);
        host.append(row);
    }
}
