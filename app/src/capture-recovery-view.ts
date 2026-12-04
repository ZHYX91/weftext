import { CaptureTargetRejected, captureTextSlots, type CaptureTextSlot } from "./capture-draft-state";
import { userErrorPresentation } from "./api-error";
import type { CaptureTransportInput, CaptureTransportRaw, CaptureTransportRecord } from "./personal-input-recovery";
import { ui } from "./native-value-form";
import { displayMessage, message, replaceUiChildren, setUiText, type UiText } from "./ui-locale";

const slots: Record<CaptureTextSlot, UiText> = {
  name: message("capture.name"), title: message("capture.authorTitle"), body: message("capture.body"),
  rootInput: message("capture.target"), parentInput: message("capture.parent"), parametersText: message("queryAdvanced.parametersLabel"),
};

/** A copyable value remains associated with its original address, never with a
 * replacement schema or current writer. The label updates with the UI locale. */
export function appendRecoveryText(container: HTMLElement, label: UiText, value: string): void {
  const field = ui("label", "capture-recovery-item", label), copy = ui("textarea", "data-input");
  copy.readOnly = true; copy.value = value; field.append(copy); container.append(field);
}
export function appendCaptureDetails(container: HTMLElement, content: UiText): void {
  const details = ui("details", "capture-recovery-details");
  details.append(ui("summary", "", message("common.originalDiagnostic")), ui("pre", "", content));
  container.append(details);
}
export function showCaptureError(summaryNode: HTMLElement, detailsNode: HTMLElement, error: unknown): void {
  const { summary, details } = userErrorPresentation(error instanceof CaptureTargetRejected ? error.original : error);
  setUiText(summaryNode, summary);
  replaceUiChildren(detailsNode);
  if (details) appendCaptureDetails(detailsNode, details);
}
export function appendCaptureWarning(container: HTMLElement, error: unknown): void {
  const summary = ui("p", "data-warning"), details = ui("div");
  summary.setAttribute("role", "status");
  showCaptureError(summary, details, error);
  container.append(summary, details);
}
export function appendRecoveryField(container: HTMLElement, raw: Pick<CaptureTransportRaw, "fieldId" | "valuePath" | "controlRole">, text: string): void {
  appendRecoveryText(container, message("capture.fieldText"), text);
  appendCaptureDetails(container, displayMessage("capture.recoveryFieldAddress", { p0: raw.fieldId, p1: JSON.stringify(raw.valuePath), p2: raw.controlRole }));
}
export function showCaptureSaveFact(container: HTMLElement, fact: { status: string; operationId?: string } | null): void {
  const label = !fact ? message("capture.noPreviousSave")
    : fact.status === "committed" ? message("capture.saved")
      : fact.status === "resolved" || fact.status === "cancelled" ? message("capture.saveEnded")
        : fact.status === "prepared" ? message("capture.prepared") : message("capture.pending");
  replaceUiChildren(container, ui("p", "", label));
  if (fact?.operationId) appendCaptureDetails(container, `${fact.operationId}\n${fact.status}`);
}
export function appendRecoveryInput(container: HTMLElement, input: CaptureTransportInput): void {
  for (const slot of captureTextSlots) for (const proof of input.texts[slot]) appendRecoveryText(container, slots[slot], proof.text);
  for (const raw of [...input.rawInputs, ...input.detachedRawInputs.map(entry => entry.input)]) appendRecoveryField(container, raw, raw.text);
  if (input.bodyMode) container.append(ui("p", "", message(input.bodyMode === "markup" ? "capture.markup" : "capture.plain")));
}
/** Pending and later current cuts are distinct evidence even if text matches. */
export function appendRecoveryProposal(container: HTMLElement, proposal: CaptureTransportRecord): void {
  if (proposal.pending) {
    const pending = ui("section", "capture-recovery-cut");
    pending.append(ui("h3", "", message("capture.recoveryPending")));
    appendCaptureDetails(pending, proposal.pending.command.mutationId);
    appendRecoveryInput(pending, proposal.pending.input); container.append(pending);
  }
  const current = ui("section", "capture-recovery-cut");
  current.append(ui("h3", "", message("capture.recoveryCurrent")));
  appendRecoveryInput(current, proposal.input); container.append(current);
}
