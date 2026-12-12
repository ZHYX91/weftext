import { isOriginalBundleEntry } from "./native-entry";

/** The native surface close protocol. Participants provide actual Core evidence;
 * this module never turns a browser/sessionStorage acknowledgement into a permit. */
export type SurfaceKind = "library" | "capture";
export type CloseRequest = Readonly<{ surfaceId: string; surfaceEpoch: string; closeAttemptId: string }>;
export type DocumentCloseProof = Readonly<{
  kind: "document"; ownerId: string; ownerGeneration: string; sessionId: string;
  baseId: string; sourceDigest: string; inputId: string; evidence: "authorDraft" | "savedView"; recordDigest: string; pendingOperationId?: string;
}>;
export type CaptureCloseProof = Readonly<{
  kind: "capture"; ownerId: string; ownerGeneration: string; draftId: string;
  recordRevision: number; inputRevision: number; lastMutationId: string;
  recordDigest: string; pendingOperationId?: string;
}>;
export type CloseProof = DocumentCloseProof | CaptureCloseProof;
export type ClosePrepared = Readonly<{ surfaceEditRevision: number; proofs: readonly CloseProof[] }>;
export type DocumentCloseInput = Pick<DocumentCloseProof, "sessionId" | "baseId" | "sourceDigest" | "inputId">;
export type DocumentCloseReceipt = Pick<DocumentCloseProof, "sessionId" | "baseId" | "sourceDigest" | "evidence" | "recordDigest">;
export type CloseParticipant = Readonly<{
  /** Join only an already dispatched draft. It never replaces fresh close proof. */
  pendingDraft?(): Promise<void> | undefined;
  /** The owner must flush its live producer/queue before returning proof. */
  prepare(request: CloseRequest): Promise<readonly CloseProof[]>;
  /** Called synchronously before commit acknowledgement. No pending producer may
   * change the prepared input after this returns; failure keeps the surface. */
  freeze(request: CloseRequest): boolean;
  thaw(): void;
}>;

type WebView = {
  postMessage(value: unknown): void;
  addEventListener(type: "message", listener: (event: MessageEvent<unknown>) => void): void;
};
type DocumentClosePort = WebView & {
  prepareDocumentClose(request: CloseRequest & DocumentCloseInput): Promise<DocumentCloseReceipt>;
  sourceDigest?(source: string): Promise<string>;
};
type BundleView = Window & { weftextNative?: { viewerRole?: string; closePort?: DocumentClosePort; saveOperationId?: string } };

export function applePrivateAuthor(view: Window = window): Readonly<{ operationId: string; sourceDigest(source: string): Promise<string> }> | undefined {
  if (!isOriginalBundleEntry(view)) return;
  const port = (view as BundleView).weftextNative;
  if (port?.viewerRole !== "applePrivateAuthor" || typeof port.saveOperationId !== "string"
    || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(port.saveOperationId)
    || typeof port.closePort?.sourceDigest !== "function") return;
  return { operationId: port.saveOperationId, sourceDigest: port.closePort.sourceDigest.bind(port.closePort) };
}
declare global { interface Window { chrome?: { webview?: WebView } } }

export function isLinuxControlledAuthor(view: Window = window): boolean {
  return isOriginalBundleEntry(view)
    && (view as BundleView).weftextNative?.viewerRole === "linuxControlledAuthor";
}

function authorClosePort(view: Window): DocumentClosePort | undefined {
  if (!isLinuxControlledAuthor(view) && !applePrivateAuthor(view)) return;
  const port = (view as BundleView).weftextNative?.closePort;
  if (typeof port?.postMessage === "function" && typeof port.addEventListener === "function"
    && typeof port.prepareDocumentClose === "function") return port;
}
function isRequest(value: unknown): value is CloseRequest {
  if (!value || typeof value !== "object") return false;
  const request = value as Partial<CloseRequest>;
  const keys = Object.keys(value);
  return keys.length === 4 && keys.every(key => ["type", "surfaceId", "surfaceEpoch", "closeAttemptId"].includes(key))
    && [request.surfaceId, request.surfaceEpoch, request.closeAttemptId].every(item => typeof item === "string" && item.length > 0 && item.length <= 128);
}

/** One instance for the real library or Capture controller, installed before
 * the host exposes the WebView. Register every producer; never register an empty
 * success adapter for a participant whose persistence is not implemented. */
export class NativeSurface {
  private editRevision = 0;
  private composing = false;
  private binding?: { surfaceId: string; surfaceEpoch: string };
  private pending?: CloseRequest & ClosePrepared;
  private preparing?: CloseRequest;
  private activeAttempt?: CloseRequest;
  private frozen = false;
  private readonly participants = new Map<string, CloseParticipant>();
  private ready = false;
  private retired = false;
  private localeConfirmed = false;
  private readonly listeners = new Set<(message: Record<string, unknown>) => void>();
  private readonly bridge: WebView | undefined;
  private readonly authorPort: DocumentClosePort | undefined;

  constructor(readonly kind: SurfaceKind) {
    this.authorPort = kind === "library" ? authorClosePort(window) : undefined;
    this.bridge = isLinuxControlledAuthor() || applePrivateAuthor() ? this.authorPort : window.chrome?.webview;
    const changed = (): void => {
      ++this.editRevision;
      this.pending = undefined;
      this.preparing = undefined;
      this.send({ type: "surface-edited", surfaceEditRevision: this.editRevision });
    };
    document.addEventListener("beforeinput", changed, true);
    document.addEventListener("input", changed, true);
    document.addEventListener("compositionstart", () => { this.composing = true; changed(); }, true);
    document.addEventListener("compositionend", () => { this.composing = false; changed(); }, true);
    this.bridge?.addEventListener("message", event => { void this.receive(event.data); });
    window.addEventListener?.("pagehide", event => { if (!event.persisted) { this.retired = true; this.localeConfirmed = false; } });
  }

  /** Only a confirmed personal preference cut may notify the original owner.
   * Before binding retain the signal on this surface instance, never globally. */
  confirmLocale(): void {
    if (this.retired || !this.bridge) return;
    this.localeConfirmed = true;
    if (this.binding) { this.send({ type: "locale-changed" }); this.localeConfirmed = false; }
  }

  get isNative(): boolean { return this.bridge !== undefined; }
  reportFailed(): void { this.bridge?.postMessage({ type: "surface-failed", kind: this.kind }); }

  async prepareDocumentClose(request: CloseRequest, input: DocumentCloseInput): Promise<DocumentCloseReceipt> {
    if (!this.authorPort || this.retired || this.preparing !== request)
      throw new Error("The original native document close is unavailable");
    return this.authorPort.prepareDocumentClose({ ...request, ...input });
  }
  /** Fixed product messages still pass the host's typed protocol and original
   * surface checks. Callers cannot supply or replace an incarnation binding. */
  post(value: Record<string, unknown>): void {
    if (!this.binding || !this.bridge) throw new Error("The original native surface is not bound");
    this.send(value);
  }
  listen(listener: (message: Record<string, unknown>) => void): () => void {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }

  register(owner: string, participant: CloseParticipant): () => void {
    if (this.ready || this.participants.has(owner)) throw new Error("Native close participant ownership is already frozen");
    this.participants.set(owner, participant);
    return () => {
      this.participants.delete(owner); this.pending = undefined; this.preparing = undefined;
      this.ready = false;
      this.send({ type: "surface-unready" });
    };
  }

  /** Call only after every actual author producer has registered its barrier. */
  markReady(): void {
    if (!this.participants.size) throw new Error("A native author surface needs its actual persistence participant");
    this.ready = true;
    this.bridge?.postMessage({ type: "surface-ready", kind: this.kind });
  }

  private send(value: Record<string, unknown>): void {
    if (this.binding) this.bridge?.postMessage({ ...value, ...this.binding });
  }

  private thaw(): void {
    this.frozen = false;
    document.documentElement.inert = false;
    for (const participant of this.participants.values()) participant.thaw();
  }

  private async receive(value: unknown): Promise<void> {
    if (this.retired) return;
    if (!value || typeof value !== "object") return;
    const message = value as Record<string, unknown>;
    if (message.type === "surface-bound") {
      if (![message.surfaceId, message.surfaceEpoch].every(item => typeof item === "string" && item.length > 0 && item.length <= 128)) return;
      const binding = { surfaceId: message.surfaceId as string, surfaceEpoch: message.surfaceEpoch as string };
      if (this.binding) {
        if (this.binding.surfaceId !== binding.surfaceId || this.binding.surfaceEpoch !== binding.surfaceEpoch) this.reportFailed();
        return;
      }
      try { if (!this.authorPort) bindNativeDraftSurface(binding); }
      catch { this.reportFailed(); return; }
      this.binding = binding;
      if (this.localeConfirmed) this.confirmLocale();
      this.send({ type: "surface-edited", surfaceEditRevision: this.editRevision });
      return;
    }
    if (message.type === "close-cancelled") {
      if (!isRequest(value) || !this.binding || value.surfaceId !== this.binding.surfaceId || value.surfaceEpoch !== this.binding.surfaceEpoch
        || this.activeAttempt?.closeAttemptId !== value.closeAttemptId) return;
      this.pending = undefined; this.preparing = undefined; this.activeAttempt = undefined; this.thaw();
      if (this.authorPort) for (const listener of this.listeners) listener(message);
      return;
    }
    if (message.type !== "prepare-close" && message.type !== "commit-close") {
      if (this.binding && message.surfaceId === this.binding.surfaceId && message.surfaceEpoch === this.binding.surfaceEpoch)
        for (const listener of this.listeners) listener(message);
      return;
    }
    if (!isRequest(value) || !this.binding || value.surfaceId !== this.binding.surfaceId || value.surfaceEpoch !== this.binding.surfaceEpoch) return;
    // The prepare and commit envelopes have different message types. Owners
    // freeze the same close identity, never an action-specific wire envelope.
    // Validate the complete envelope before selecting its identity fields.
    const request: CloseRequest = { surfaceId: value.surfaceId, surfaceEpoch: value.surfaceEpoch, closeAttemptId: value.closeAttemptId };
    if (message.type === "prepare-close") {
      // Repeated control messages do not restart the original asynchronous
      // owner or replace the identity needed to thaw an already frozen cut.
      if (this.activeAttempt?.closeAttemptId === request.closeAttemptId) return;
      if (this.frozen) {
        this.send({ type: "close-blocked", closeAttemptId: request.closeAttemptId, reason: "The original close is still frozen" });
        return;
      }
      this.pending = undefined;
      this.preparing = request;
      this.activeAttempt = request;
      const serial = this.editRevision;
      try {
        if (!this.ready || this.composing || this.frozen) throw new Error("Author input has not settled");
        const proofs: CloseProof[] = [];
        const assertCurrent = () => {
          if (this.retired || !this.ready || this.composing || serial !== this.editRevision || this.preparing !== request)
            throw new Error("Author input or close ownership changed while preparing close");
        };
        for (const participant of this.participants.values()) {
          // Cancellation or supersession may arrive at any await. Do not
          // start another producer on behalf of a retired close attempt.
          const draft = participant.pendingDraft?.();
          if (draft) {
            await draft;
            assertCurrent();
          }
          proofs.push(...await participant.prepare(request));
          assertCurrent();
        }
        this.pending = { ...request, surfaceEditRevision: serial, proofs };
        this.send({ type: "close-prepared", closeAttemptId: request.closeAttemptId, surfaceEditRevision: serial, proofs });
      } catch (error) {
        this.send({ type: "close-blocked", closeAttemptId: request.closeAttemptId, reason: error instanceof Error ? error.message : "Persistence is unconfirmed" });
      } finally { if (this.preparing === request) this.preparing = undefined; }
    } else if (message.type === "commit-close") {
      const pending = this.pending;
      if (!pending || pending.closeAttemptId !== request.closeAttemptId || pending.surfaceEditRevision !== this.editRevision || this.composing) {
        this.send({ type: "close-blocked", closeAttemptId: request.closeAttemptId, reason: "Prepared author input is no longer current" });
        return;
      }
      if (this.frozen) return;
      this.frozen = true;
      document.documentElement.inert = true;
      try {
        for (const participant of this.participants.values()) if (!participant.freeze(request)) throw new Error("A live producer could not freeze");
        this.send({ type: "close-frozen", closeAttemptId: request.closeAttemptId, surfaceEditRevision: this.editRevision });
      } catch (error) {
        this.pending = undefined;
        this.thaw();
        this.send({ type: "close-blocked", closeAttemptId: request.closeAttemptId, reason: error instanceof Error ? error.message : "Author input could not freeze" });
      }
    }
  }
}
import { bindNativeDraftSurface } from "./native-draft";
