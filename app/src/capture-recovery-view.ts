import { captureTextSlots, type CaptureTextSlot } from "./capture-draft-state";
import type { CaptureTransportInput, CaptureTransportRaw, CaptureTransportRecord } from "./personal-input-recovery";
import { ui } from "./native-value-form";
import { displayMessage, message, type UiText } from "./ui-locale";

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
export function recoveryFieldLabel(raw: Pick<CaptureTransportRaw, "fieldId" | "valuePath" | "controlRole">): UiText {
  return displayMessage("capture.recoveryFieldAddress", { p0: raw.fieldId, p1: JSON.stringify(raw.valuePath), p2: raw.controlRole });
}
export function appendRecoveryInput(container: HTMLElement, input: CaptureTransportInput): void {
  for (const slot of captureTextSlots) for (const proof of input.texts[slot]) appendRecoveryText(container, slots[slot], proof.text);
  for (const raw of [...input.rawInputs, ...input.detachedRawInputs.map(entry => entry.input)]) appendRecoveryText(container, recoveryFieldLabel(raw), raw.text);
  if (input.bodyMode) appendRecoveryText(container, message("capture.bodyMode"), input.bodyMode);
}
/** Pending and later current cuts are distinct evidence even if text matches. */
export function appendRecoveryProposal(container: HTMLElement, proposal: CaptureTransportRecord): void {
  if (proposal.pending) {
    const pending = ui("section", "capture-recovery-cut");
    pending.append(ui("h3", "", message("capture.recoveryPending")), ui("code", "", proposal.pending.command.mutationId));
    appendRecoveryInput(pending, proposal.pending.input); container.append(pending);
  }
  const current = ui("section", "capture-recovery-cut");
  current.append(ui("h3", "", message("capture.recoveryCurrent")));
  appendRecoveryInput(current, proposal.input); container.append(current);
}
