import { UiError, message } from "./ui-locale";
import { CaptureController, type CaptureControllerState } from "./capture-controller";
import { CapturePersistence, captureFieldCandidate, captureInputForPersistence, captureUtf8Ready, emptyCaptureInput, type CaptureDraftRecord, type CaptureInput, type CaptureTargetSelection, type CaptureTransport } from "./capture-draft-state";
import { LocalCapturePersistence } from "./capture-local-persistence";
import { PersonalInputRecovery, type CaptureTransportRecord } from "./personal-input-recovery";
import { fenceCaptureProposal } from "./capture-private-disposition";
import type { OriginalFact } from "./original-operation";

export interface CaptureCreationFact extends OriginalFact {}
export interface CaptureResultIdentity { readonly draftId: string; readonly operationId: string }
interface PointerStorage { getItem(key: string): string | null; setItem(key: string, value: string): void }
export interface LocalCaptureOptions {
  draftId?: string;
  target?: CaptureTargetSelection;
  pointerStorage?: PointerStorage;
  recovery?: PersonalInputRecovery;
  transportFailure?(error: unknown): void;
  changed?(state: CaptureControllerState): void;
}
export const captureDraftPointerKey = "weftext:capture:active-draft";
const committed = (fact: CaptureCreationFact) => fact.status === "committed";

/** All author effects are dispatched from Core's durable frozen request. The
 * browser preference retains only a draft locator, never author input/wire. */
export class LocalCaptureSession {
  readonly controller: CaptureController;
  private retained: CaptureTransportRecord[] = [];
  private constructor(private readonly request: CaptureTransport, record: CaptureDraftRecord, private readonly recovery: PersonalInputRecovery, private readonly audience: string, private readonly persistence: LocalCapturePersistence, producerId: string, changed?: LocalCaptureOptions["changed"]) {
    this.controller = new CaptureController(persistence, record, changed, producerId);
  }
  static async open(request: CaptureTransport, options: LocalCaptureOptions = {}): Promise<LocalCaptureSession> {
    const persistence = new CapturePersistence(request);
    let record: CaptureDraftRecord;
    if (options.draftId) record = await persistence.read(options.draftId);
    else {
      // A failed enumeration must not be mistaken for no previous draft.
      const records = await request<CaptureDraftRecord[]>("/api/capture/draft/list", {});
      let preferred: string | null = null;
      try { preferred = options.pointerStorage?.getItem(captureDraftPointerKey) ?? null; } catch { /* Locator preference is not author durability. */ }
      const selected = records.find(record => record.draftId === preferred && (!options.target || record.target?.rootHint === options.target.root))
        ?? (records.length === 1 && (!options.target || records[0].target?.rootHint === options.target.root) ? records[0] : undefined);
      if (selected) record = await persistence.read(selected.draftId);
      else {
        const input = emptyCaptureInput(); input.bodyMode = "text";
        record = await persistence.mutate("create", { draftId: crypto.randomUUID(), mutationId: crypto.randomUUID(), input, target: options.target });
      }
    }
    try { options.pointerStorage?.setItem(captureDraftPointerKey, record.draftId); } catch { /* Core owns every actual input cut. */ }
    return this.install(request, record, options);
  }
  private static async install(request: CaptureTransport, record: CaptureDraftRecord, options: LocalCaptureOptions): Promise<LocalCaptureSession> {
    const device = await request<{ id: string; isCurrent: boolean }>("/api/capture/identity", {});
    if (!device?.isCurrent || !/^[a-f0-9-]{36}$/.test(device.id)) throw new UiError(message("capture.identityUnavailable"));
    const audience = JSON.stringify(["local-device", device.id]), recovery = options.recovery ?? new PersonalInputRecovery();
    try { await recovery.open(audience); } catch (error) { options.transportFailure?.(error); }
    const producerId = crypto.randomUUID(), persistence = new LocalCapturePersistence(request, recovery, audience, producerId, options.transportFailure);
    const retained=await persistence.recover(record.draftId);
    record=await persistence.read(record.draftId);
    // No full durable cut exists after an author-only checkpoint. Keep exact
    // own fragments copy-only, rather than prefill the former private form.
    if(record.inputCut==="authorOnly") {
      const privateInput=record.currentInput;
      const own=(raw:typeof privateInput.rawInputs[number])=>raw.author?[{...structuredClone(raw),text:structuredClone(raw.author.text),binding:"copyOnly" as const}]:[];
      record.currentInput={...emptyCaptureInput(),authorTexts:structuredClone(privateInput.authorTexts),authorBodyMode:privateInput.authorBodyMode,rawInputs:privateInput.rawInputs.flatMap(own),detachedRawInputs:privateInput.detachedRawInputs.flatMap(entry=>own(entry.input).map(input=>({...entry,input})))};
    }
    const session = new LocalCaptureSession(request, record, recovery, audience, persistence, producerId, options.changed);
    session.retained = retained;
    return session;
  }
  get unconfirmed(): CaptureTransportRecord[] { return structuredClone(this.retained); }
  async discardUnconfirmed(proposal: CaptureTransportRecord): Promise<void> {
    // Read-only original lookup precedes any private CAS fence. Never infer
    // non-application from a request/transport error or a superseded marker.
    await fenceCaptureProposal(proposal, { query: async () => this.persistence.queryOriginal(proposal), read: () => this.persistence.read(proposal.owner.draftId), currentRevision: () => this.controller.state.draft.revision, checkpoint: () => this.controller.checkpoint() });
    await this.recovery.discardCapture(this.audience, proposal);
    this.retained = this.retained.filter(entry => entry.id !== proposal.id || entry.sequence !== proposal.sequence);
  }
  assertRecovered(): void { if (this.retained.length) throw new UiError(message("capture.otherDraftRecovery")); }
  /** A handoff may retire this producer only after its queued full mutations,
   * pure-input staging and original outbox proofs have all settled. */
  async settleForHandoff(): Promise<void> {
    if (this.controller.composing) throw new UiError(message("capture.finishComposition"));
    if (this.controller.state.draft.pending) throw new UiError(message("capture.pending"));
    await this.controller.drain();
    await this.persistence.settleStaging();
    this.retained = await this.persistence.recover(this.controller.state.draft.draftId);
    this.assertRecovered();
    if (this.controller.composing) throw new UiError(message("capture.finishComposition"));
    if (this.controller.state.draft.pending) throw new UiError(message("capture.pending"));
  }
  async selectTarget(target: CaptureTargetSelection): Promise<void> {
    const current = this.controller.state.draft;
    if (current.pending) throw new UiError(message("capture.checkBeforeChangingTarget"));
    if (current.target && current.target.rootHint !== target.root) throw new UiError(message("capture.useAnotherDraft"));
    await this.controller.selectTarget(target);
  }
  /** Returns the original fact. No open/render failure releases its operationId. */
  async confirmOriginal(): Promise<CaptureCreationFact | null> {
    const pending = this.controller.state.draft.pending;
    if (!pending) return null;
    let fact = await this.request<CaptureCreationFact>("/api/operations/status", { operationId: pending.operationId });
    this.exact(fact, pending.operationId);
    if (fact.status === "unknown") {
      fact = await this.request<CaptureCreationFact>("/api/operations/settle", { operationId: pending.operationId, requestKind: pending.requestKind, wireDigest: pending.wireDigest });
      this.exact(fact, pending.operationId);
    }
    return fact;
  }
  private exact(fact: CaptureCreationFact, operationId: string): void {
    if (!fact || fact.operationId !== operationId || typeof fact.status !== "string") throw new UiError(message("capture.pending"));
  }
  /** Freeze author input and JSON synchronously before the first await. */
  submit(): Promise<CaptureCreationFact> {
    this.assertRecovered();
    const state = this.controller.state;
    if (state.draft.pending) return this.resumeOriginal();
    if (state.draft.inputCut !== "full") throw new UiError(message("capture.recoveryOnly"));
    const target = state.draft.target;
    if (!target) throw new UiError(message("capture.targetRequired"));
    const cut = state.input;
    if (cut.rawInputs.some(raw => raw.binding !== "exact")) throw new UiError(message("capture.fieldsNeedReview"));
    const ready = captureInputForPersistence(cut);
    for (const raw of ready.rawInputs) captureUtf8Ready(raw.text);
    if (ready.fields.some(field => field.valueState.kind !== "valid")) throw new UiError(message("capture.unfinishedFields"));
    const payload = {
      operationId: crypto.randomUUID(), root: target.rootHint,
      parent: target.parent.kind === "libraryRoot" ? target.rootHint : target.parent.pathHint,
      name: captureUtf8Ready(cut.name), title: captureUtf8Ready(cut.title) || null,
      types: [...cut.typeIds], fields: Object.fromEntries(ready.fields.map(field => [field.fieldId, captureFieldCandidate(field)])),
      body: captureUtf8Ready(cut.body), bodyMode: cut.bodyMode, formBasis: cut.formBasis,
    };
    const pending = this.controller.freezeSubmission(payload, "capture");
    return pending.then(async original => {
      try {
        const fact = await this.request<CaptureCreationFact>("/api/capture/draft/submit", { draftId: state.draft.draftId });
        this.exact(fact, original.operationId);
        return fact;
      } catch (error) {
        const fact = await this.confirmOriginal();
        if (fact && committed(fact)) return fact;
        if (fact?.status === "resolved") await this.controller.advance(original.operationId, false);
        throw error;
      }
    });
  }
  private async resumeOriginal(): Promise<CaptureCreationFact> {
    const pending = this.controller.state.draft.pending!;
    const fact = await this.confirmOriginal();
    if (!fact) throw new UiError(message("capture.pending"));
    if (fact.status === "resolved") {
      await this.controller.advance(pending.operationId, false);
      throw new UiError(message("capture.saveEnded"));
    }
    if (fact.status === "prepared") {
      const retried = await this.request<CaptureCreationFact>("/api/capture/draft/submit", { draftId: this.controller.state.draft.draftId });
      this.exact(retried, pending.operationId);
      return retried;
    }
    return fact;
  }
  async save(mode: "next" | "close" | "open", deliver: (original: CaptureResultIdentity) => Promise<void>, close: () => Promise<void>): Promise<CaptureCreationFact> {
    const fact = await this.submit();
    if (!committed(fact)) throw new UiError(message("capture.saveUnavailable"));
    if (mode === "open") {
      // Delivery reads only an already-committed original. It cannot prepare or
      // execute a creation, and the draft retains pending until UI acceptance.
      const original = this.controller.state.draft.pending;
      if (!original || original.operationId !== fact.operationId) throw new UiError(message("capture.deliveryUnavailable"));
      await deliver(Object.freeze({draftId:this.controller.state.draft.draftId,operationId:original.operationId}));
      await this.controller.advance(fact.operationId!, true);
    } else if (mode === "next") await this.controller.advance(fact.operationId!, true);
    else await close();
    return fact;
  }
}
