import { RecoveryTextCache, type StoragePort } from "./recovery-text-cache";
import { hasPersonalInput, inputTexts, personalInputId, type InputOrigin, type InputPiece, type PendingInputCheckpoint, type PersonalText } from "./source-input-origin";
import type { AuthorInputOwner, AuthorProducerCheckpoint, ValuePath } from "./author-input";
import { IndexedDBPersonalInputBackend, PersonalInputStoreConflict, type PersonalInputBackend, type PersonalInputBundle } from "./personal-input-storage";
import type { CaptureRawProvenance, CaptureTextSlot } from "./capture-draft-state";
import { message, UiError } from "./ui-locale";

export const PERSONAL_COPY_ONLY_SLOT = "personal-copy-only";
declare const PERSONAL_COPY_SEED: unique symbol;
export interface PersonalCopySeed { readonly [PERSONAL_COPY_SEED]: true }
interface PersonalCopySeedProof {
  audience: string; owner: PersonalInputRecord["owner"]; id: string;
  sequence: number; revision: number; text: string; current(): boolean;
}
const personalCopySeeds = new WeakMap<object, PersonalCopySeedProof>();
export function isPersonalCopy(record: Pick<PersonalInputRecord, "slot">): boolean { return record.slot === PERSONAL_COPY_ONLY_SLOT; }
/** Verification only: a raw string or lookalike object cannot mint a seed. */
export function readPersonalCopySeed(seed: PersonalCopySeed, basis: {
  audience: string; owner: AuthorInputOwner; slot: string; path: readonly ValuePath[]; value: string;
}): Readonly<{ id: string; revision: number; text: string }> {
  const proof = seed && typeof seed === "object" ? personalCopySeeds.get(seed) : undefined;
  if (!proof || proof.audience !== basis.audience || !equal(proof.owner, basis.owner)
    || basis.slot !== PERSONAL_COPY_ONLY_SLOT || basis.path.length !== 0
    || basis.value !== proof.text || !proof.current()) throw invalid();
  return Object.freeze({ id: proof.id, revision: proof.revision, text: proof.text });
}

export type PersonalPendingOperation = {
  operationId: string; resource: string; status: "unresolved" | "committed" | "cancelled" | "resolved";
};
function conflictingSave(a: PersonalPendingOperation, b: PersonalPendingOperation): boolean {
  return a.operationId === b.operationId && (a.resource !== b.resource ||
    a.status !== "unresolved" && b.status !== "unresolved" && a.status !== b.status);
}
export interface PersonalInputRecord {
  kind: "text";
  id: string; owner: Exclude<AuthorInputOwner, { kind: "capture" }>; slot?: string; path?: readonly ValuePath[];
  producer?: AuthorProducerCheckpoint;
  baseHash?: string; origin: InputOrigin; candidate?: PendingInputCheckpoint;
  pending?: PersonalPendingOperation;
  sequence: number;
}
// Resource aliases cannot exclude a pending save without two distinct stable references.
export function pendingSaveMayTarget(record: PersonalInputRecord, resource: string, reference?: string): boolean {
  return record.pending?.status === "unresolved" && (record.owner.kind !== "body" ||
    !record.owner.reference || !reference || record.owner.reference === reference ||
    record.owner.resource === resource || record.pending.resource === resource);
}
type PersonalInputUpdate = Omit<PersonalInputRecord, "sequence" | "kind">;
export interface CaptureTransportRaw { fieldId: string; valuePath: readonly ValuePath[]; controlRole: string; text: string; provenance: CaptureRawProvenance }
export interface CaptureTransportInput {
  texts: Record<CaptureTextSlot,{text:string;provenance:CaptureRawProvenance}[]>; bodyMode: "text" | "markup" | null;
  rawInputs: CaptureTransportRaw[];
  detachedRawInputs: { retirementId: string; reason: "structure" | "schema" | "producer"; input: CaptureTransportRaw }[];
}
export interface CaptureTransportRecord {
  kind: "captureTransport"; id: string; owner: { kind: "capture"; draftId: string };
  producerId: string; producerRevision: number; baseRevision: number; sequence: number;
  pending: { producerRevision: number; command: { kind: "fullInput" | "authorInput"; expectedRevision: number; mutationId: string; fingerprint: string }; input: CaptureTransportInput } | null;
  input: CaptureTransportInput;
}
export type CaptureTransportCurrent = Omit<CaptureTransportRecord, "sequence" | "pending">;
type ProposalRecord = PersonalInputRecord | CaptureTransportRecord;
interface Records { version: 4; records: ProposalRecord[] }
const invalid = () => new UiError(message("personalInput.invalidRecord"));
const integer = (value: unknown) => Number.isSafeInteger(value) && (value as number) >= 0;
const uuid = (value: unknown): value is string => typeof value === "string" && /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(value);
function exact(value: unknown, required: string[], optional: string[] = []): void {
  if (!value || typeof value !== "object" || Array.isArray(value) || required.some(key => !Object.hasOwn(value, key))
    || Object.keys(value).some(key => !required.includes(key) && !optional.includes(key))) throw invalid();
}
function captureTransport(record: CaptureTransportRecord, convert: (value: unknown, key: string) => unknown): CaptureTransportRecord {
  exact(record, ["kind", "id", "owner", "producerId", "producerRevision", "baseRevision", "sequence", "pending", "input"]);
  if (!record.owner || record.owner.kind !== "capture" || !uuid(record.owner.draftId) || !uuid(record.producerId) || !integer(record.producerRevision) || !integer(record.baseRevision) || record.baseRevision < 1) throw invalid();
  exact(record.owner, ["kind", "draftId"]);
  const pending = record.pending;
  if (pending) {
    exact(pending, ["producerRevision", "command", "input"]);
    const command = pending.command;
    if (!integer(pending.producerRevision) || pending.producerRevision > record.producerRevision || !command || !["fullInput", "authorInput"].includes(command.kind) || !integer(command.expectedRevision) || command.expectedRevision < 1 || !uuid(command.mutationId) || !/^[a-f0-9]{64}$/.test(command.fingerprint)) throw invalid();
    exact(command, ["kind", "expectedRevision", "mutationId", "fingerprint"]);
  } else if (pending !== null) throw invalid();
  const mapInput = (input: CaptureTransportInput, scope: string): CaptureTransportInput => {
  if (!input || input.bodyMode!==null && !["text", "markup"].includes(input.bodyMode) || !Array.isArray(input.rawInputs) || !Array.isArray(input.detachedRawInputs) || input.rawInputs.length + input.detachedRawInputs.length > 1024) throw invalid();
  exact(input, ["texts", "bodyMode", "rawInputs", "detachedRawInputs"]);
  const text = (value: unknown, key: string): string => {
    if (typeof value === "string" && value.length > 2 * 1024 * 1024) throw invalid();
    const mapped = convert(value, `${record.id}/${scope}/${key}`);
    if (typeof mapped === "string" && mapped.length > 2 * 1024 * 1024) throw invalid();
    return mapped as string;
  };
  const token = (value: unknown): string => { if (typeof value !== "string" || !value || value.length > 512) throw invalid(); return value; };
  const provenance = (value:CaptureRawProvenance): CaptureRawProvenance => {
    if(!value || !uuid(value.producerId) || !/^[a-f0-9]{32}$/.test(value.inputId) || !integer(value.revision)) throw invalid();
    exact(value,["producerId","inputId","revision"]);return {...value};
  };
  if(!input.texts) throw invalid();
  const slots:CaptureTextSlot[]=["name","title","body","rootInput","parentInput","parametersText"];
  exact(input.texts,slots);
  let proofCount=0;
  const texts=Object.fromEntries(slots.map(slot=>{
    const values=input.texts[slot];if(!Array.isArray(values)|| (proofCount+=values.length)>1024)throw invalid();
    const ids=new Set<string>();
    return[slot,values.map(own=>{if(!own)throw invalid();exact(own,["text","provenance"]);const proof=provenance(own.provenance),id=JSON.stringify([proof.producerId,proof.inputId]);if(ids.has(id))throw invalid();ids.add(id);return{text:text(own.text,`${slot}/${id}`),provenance:proof};})];
  })) as CaptureTransportInput["texts"];
  const raw = (value: CaptureTransportRaw, key: string): CaptureTransportRaw => {
    if (!value || !Array.isArray(value.valuePath) || value.valuePath.length > 32) throw invalid();
    exact(value, ["fieldId", "valuePath", "controlRole", "text", "provenance"]);
    if (!value.provenance || !uuid(value.provenance.producerId) || !/^[a-f0-9]{32}$/.test(value.provenance.inputId) || !integer(value.provenance.revision)) throw invalid();
    exact(value.provenance, ["producerId", "inputId", "revision"]);
    return { fieldId: token(value.fieldId), controlRole: token(value.controlRole), valuePath: value.valuePath.map(part => {
      if (part.kind === "member") { exact(part, ["kind", "key"]); return { kind: "member", key: token(part.key) }; }
      if (part.kind === "index" && integer(part.index)) { exact(part, ["kind", "index"]); return { kind: "index", index: part.index }; }
      throw invalid();
    }), text: text(value.text, key), provenance: { ...value.provenance } };
  };
  const retirements = new Set<string>();
  return {
    texts, bodyMode: input.bodyMode,
    rawInputs: input.rawInputs.map((value, index) => raw(value, `raw/${index}`)),
    detachedRawInputs: input.detachedRawInputs.map(value => {
      if (!value || !uuid(value.retirementId) || !["structure", "schema", "producer"].includes(value.reason)) throw invalid();
      exact(value, ["retirementId", "reason", "input"]);
      if (retirements.has(value.retirementId)) throw invalid();
      retirements.add(value.retirementId);
      return { retirementId: value.retirementId, reason: value.reason, input: raw(value.input, `retired/${value.retirementId}`) };
    }),
  };
  };
  return { kind: "captureTransport", id: record.id, owner: { kind: "capture", draftId: record.owner.draftId }, producerId: record.producerId, producerRevision: record.producerRevision, baseRevision: record.baseRevision, sequence: record.sequence,
    input: mapInput(record.input, "current"), pending: pending ? { producerRevision: pending.producerRevision, command: { ...pending.command }, input: mapInput(pending.input, "pending") } : null,
  };
}
function mapTexts(value: unknown, convert: (value: unknown, key: string) => unknown): Records {
  exact(value, ["version", "records"]);
  const data = value as Records;
  if (!data || data.version !== 4 || !Array.isArray(data.records) || data.records.length > 128) throw invalid();
  const ids = new Set<string>(), operationRoutes = new Map<string, PersonalPendingOperation>();
  return { version: 4, records: data.records.map((record): ProposalRecord => {
    if (!record || typeof record.id !== "string" || !/^[a-zA-Z0-9:-]{1,128}$/.test(record.id) || ids.has(record.id) || !integer(record.sequence)) throw invalid();
    ids.add(record.id);
    if (record.kind === "captureTransport") return captureTransport(record, convert);
    if (record.kind !== "text") throw invalid();
    exact(record, ["kind", "id", "owner", "origin", "sequence"], ["slot", "path", "producer", "baseHash", "candidate", "pending"]);
    const string = (value: unknown, max = 4096): string => { if (typeof value !== "string" || !value || value.length > max) throw invalid(); return value; };
    const rawOwner = record.owner; let owner: PersonalInputRecord["owner"];
    if (!rawOwner || typeof rawOwner !== "object") throw invalid();
    switch (rawOwner.kind) {
      case "body": exact(rawOwner, ["kind", "resource"], ["reference"]); owner = { kind: "body", resource: string(rawOwner.resource), ...(rawOwner.reference !== undefined ? { reference: string(rawOwner.reference) } : {}) }; if (owner.reference && !owner.reference.startsWith("weftext-node://")) throw invalid(); break;
      case "field": exact(rawOwner, ["kind", "resource", "fieldId"]); owner = { kind: "field", resource: string(rawOwner.resource), fieldId: string(rawOwner.fieldId) }; break;
      case "review": exact(rawOwner, ["kind", "resource"], ["annotationId", "asset", "revision"]); owner = { kind: "review", resource: string(rawOwner.resource), ...(rawOwner.annotationId !== undefined ? { annotationId: string(rawOwner.annotationId) } : {}), ...(rawOwner.asset !== undefined ? { asset: string(rawOwner.asset) } : {}), ...(rawOwner.revision !== undefined ? { revision: string(rawOwner.revision) } : {}) }; break;
      case "library": exact(rawOwner, ["kind", "role"]); owner = { kind: "library", role: string(rawOwner.role, 128) }; break;
      case "registry": exact(rawOwner, ["kind", "target"]); owner = { kind: "registry", target: string(rawOwner.target) }; break;
      default: throw invalid();
    }
    if (record.slot !== undefined && (typeof record.slot !== "string" || record.slot.length > 4096) || record.path !== undefined && (!Array.isArray(record.path) || record.path.length > 32)) throw invalid();
    const path = record.path?.map(part => { if (part.kind === "member") { exact(part, ["kind", "key"]); return { kind: "member" as const, key: string(part.key) }; } if (part.kind === "index" && integer(part.index)) { exact(part, ["kind", "index"]); return { kind: "index" as const, index: part.index }; } throw invalid(); });
    if (record.baseHash !== undefined && (typeof record.baseHash !== "string" || !/^[a-f0-9]{64}$/.test(record.baseHash))) throw invalid();
    const producer = record.producer;
    if (producer !== undefined) { exact(producer, ["producerId", "revision"]); if (!uuid(producer.producerId) || !integer(producer.revision)) throw invalid(); }
    const readOrigin = (origin: InputOrigin, scope: string): InputOrigin => {
    exact(origin, ["baseLength", "pieces", "detached", "revision"], ["copyOnly"]);
    if (!origin || !integer(origin.baseLength) || !integer(origin.revision) || !Array.isArray(origin.pieces) || !Array.isArray(origin.detached) || origin.pieces.length > 100000 || origin.detached.length > 10000) throw invalid();
    const pieces = origin.pieces.map((piece, index): InputPiece => {
      if (!piece || typeof piece !== "object") throw invalid();
      exact(piece, "text" in piece ? ["text"] : "base" in piece ? ["base", "length"] : ["opaque"]);
      if ("text" in piece) return { text: convert(piece.text, `${record.id}/${scope}/piece/${index}`) as string };
      if ("base" in piece && integer(piece.base) && integer(piece.length) && piece.base + piece.length <= origin.baseLength) return { base: piece.base, length: piece.length };
      if ("opaque" in piece && integer(piece.opaque)) return { opaque: piece.opaque };
      throw invalid();
    });
    const texts = (entries: PersonalText[] | undefined, name: string): PersonalText[] => {
      if (entries === undefined) return []; if (!Array.isArray(entries) || entries.length > 10000) throw invalid();
      const ids = new Set<string>();
      return entries.map(entry => {
        exact(entry, ["id", "revision", "text"]);
        if (typeof entry.id !== "string" || !/^[a-zA-Z0-9:-]{1,128}$/.test(entry.id) || ids.has(entry.id) || !integer(entry.revision)) throw invalid();
        ids.add(entry.id);
        return { id: entry.id, revision: entry.revision, text: convert(entry.text, `${record.id}/${scope}/${name}/${entry.id}`) as string };
      });
    };
    return { baseLength: origin.baseLength, revision: origin.revision, pieces, detached: texts(origin.detached, "detached"), copyOnly: texts(origin.copyOnly, "copy") };
    };
    const pending = record.pending;
    if (pending !== undefined) {
      if (!pending || typeof pending !== "object" || Array.isArray(pending)) throw invalid();
      exact(pending, ["operationId", "resource", "status"]);
      if (owner.kind !== "body") throw invalid();
      string(pending.operationId);
      string(pending.resource);
      if (!["unresolved", "committed", "cancelled", "resolved"].includes(pending.status)) throw invalid();
      const previousRoute = operationRoutes.get(pending.operationId);
      if (previousRoute && conflictingSave(previousRoute, pending)) throw invalid();
      if (!previousRoute || previousRoute.status === "unresolved") operationRoutes.set(pending.operationId, pending);
    }
    const candidate = record.candidate;
    if (candidate !== undefined) exact(candidate, ["operationId", "origin"], ["baseHash"]);
    if (candidate && (owner.kind !== "body" || !pending || candidate.operationId !== pending.operationId || candidate.baseHash !== undefined && (typeof candidate.baseHash !== "string" || !/^[a-f0-9]{64}$/.test(candidate.baseHash)))) throw invalid();
    const origin = readOrigin(record.origin, "confirmed");
    if (record.slot === PERSONAL_COPY_ONLY_SLOT && (record.baseHash !== undefined
      || candidate !== undefined || pending !== undefined || record.path?.length
      || origin.baseLength !== 0 || origin.pieces.length !== 0 || origin.detached.length !== 0
      || origin.copyOnly?.length !== 1 || origin.copyOnly[0].id !== record.id
      || origin.copyOnly[0].revision !== origin.revision)) throw invalid();
    return { kind: "text", id: record.id, owner, ...(record.slot !== undefined ? { slot: record.slot } : {}), ...(path ? { path } : {}), ...(record.baseHash ? { baseHash: record.baseHash } : {}), ...(producer ? { producer: { ...producer } } : {}), sequence: record.sequence, origin, ...(candidate ? { candidate: { operationId: candidate.operationId, baseHash: candidate.baseHash, origin: readOrigin(candidate.origin, "candidate") } } : {}), ...(pending ? { pending: { ...pending } } : {}) };
  }) };
}

interface AudienceState {
  records: Records; base: Records; storage: MapStorage; cache: RecoveryTextCache<Records>; prefix: string;
  commitId: number; version: number; durableVersion: number; dirty: Set<string>; loaded: boolean;
  loading?: Promise<void>; running?: Promise<BrowserProposalAck>; failure?: Error; readFailure?: Error;
}
class MapStorage implements StoragePort {
  readonly values = new Map<string, string>();
  getItem(key: string): string | null { return this.values.get(key) ?? null; }
  setItem(key: string, value: string): void { this.values.set(key, value); }
  removeItem(key: string): void { this.values.delete(key); }
}
export interface BrowserProposalAck { kind: "browserProposal"; audience: string; commitId: number; version: number }
const empty = (): Records => ({ version: 4, records: [] });
// Codec reconstruction can reorder closed object members. Equality compares
// their meaning while preserving array order, revisions and exact UTF16 text.
const equal = (left: unknown, right: unknown) => {
  const ordered=(value:unknown):unknown=>Array.isArray(value)?value.map(ordered):value && typeof value==="object"?Object.fromEntries(Object.entries(value).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([key,child])=>[key,ordered(child)])):value;
  return JSON.stringify(ordered(left))===JSON.stringify(ordered(right));
};
/** One pure-input proposal namespace. Version 4 freezes each pending operation resource independently of its input owner.
 * IndexedDB ACKs only prove browser
 * recovery transport; they never become Core/native close acknowledgements. */
export class PersonalInputRecovery {
  private audiences = new Map<string, AudienceState>();
  constructor(private readonly backend: PersonalInputBackend = new IndexedDBPersonalInputBackend()) {}
  private make(audience: string, bundle?: PersonalInputBundle): AudienceState {
    if (!audience || audience.length > 4096) throw invalid();
    const prefix = `weftext-personal-input:${encodeURIComponent(audience)}:`, storage = new MapStorage();
    if (bundle) { storage.setItem(`${prefix}state`, bundle.metadata); for (const [id, text] of bundle.texts) storage.setItem(`${prefix}text:state:${id}`, text); }
    const referenced = new Set<string>();
    const cache = new RecoveryTextCache<Records>(storage, () => prefix, (value, convert) => mapTexts(value, (text, key) => {
      if (typeof text !== "string") {
        exact(text, ["snapshot", "from", "to", "insert"]);
        referenced.add((text as { snapshot: string }).snapshot);
      }
      return convert(text, key);
    }), value => `${value}text:`);
    const records = bundle ? cache.read("state") : empty();
    if (!records || bundle && referenced.size !== bundle.texts.size) throw invalid();
    return { records, base: structuredClone(records), storage, cache, prefix, commitId: bundle?.commitId ?? 0, version: 0, durableVersion: 0, dirty: new Set(), loaded: !!bundle };
  }
  private async load(audience: string): Promise<AudienceState> {
    return this.make(audience, await this.backend.read(audience));
  }
  async open(audience: string): Promise<void> {
    let state = this.audiences.get(audience);
    if (!state) { state = this.make(audience); this.audiences.set(audience, state); }
    if (state.loading) return state.loading;
    if (state.loaded) { if (state.readFailure) throw state.readFailure; return; }
    const selected = state;
    selected.loading = this.load(audience).then(loaded => {
      loaded.loaded = true; loaded.loading = selected.loading; this.audiences.set(audience, loaded);
    }).catch(error => { selected.loaded = true; selected.readFailure = error instanceof Error ? error : invalid(); throw selected.readFailure; });
    return selected.loading;
  }
  private state(audience: string): AudienceState {
    const state = this.audiences.get(audience);
    if (!state?.loaded) throw new Error("本人恢复域尚未完成持久读取，输入未借用另一份旧状态。");
    return state;
  }
  list(audience: string): PersonalInputRecord[] { return structuredClone(this.state(audience).records.records.filter((record): record is PersonalInputRecord => record.kind === "text")); }
  /** A second tab may have recorded a terminal fact while a status lookup was in flight.
   * Read the committed cut without replacing this page's live input or its CAS basis. */
  private async storedSelection(audience: string, selected?: PersonalInputRecord, operationId?: string): Promise<PersonalInputRecord[]> {
    const state = this.state(audience);
    const bundle = await this.backend.read(audience);
    if ((bundle?.commitId ?? 0) < state.commitId) throw invalid();
    const committed = bundle ? this.make(audience, bundle).records : empty();
    if (selected) {
      this.currentSaveSelection(audience, selected);
      // The live selection can include unflushed edits. Its last acknowledged
      // row must still be the same row in storage, not merely the same route.
      const base = state.base.records.find(record => record.id === selected.id);
      const latest = committed.records.find(record => record.id === selected.id);
      if (!equal(base, latest)) {
        if (operationId && latest?.kind === "text" && latest.pending?.operationId === operationId &&
            (latest.pending.resource !== selected.pending?.resource || latest.pending.status !== "unresolved"))
          throw new UiError(message("hostedShell.saveReceiptBasisMismatch"));
        throw new UiError(message("personalInput.inputChanged"));
      }
    }
    return committed.records.filter((record): record is PersonalInputRecord => record.kind === "text");
  }
  async checkBodyRestore(audience: string, selected: PersonalInputRecord, resource: string): Promise<void> {
    const owner = selected.owner;
    if (owner.kind !== "body") throw invalid();
    const stored = await this.storedSelection(audience, selected);
    const unresolved = (record: PersonalInputRecord) => pendingSaveMayTarget(record, resource, owner.reference) ||
      pendingSaveMayTarget(record, owner.resource, owner.reference);
    if (stored.some(unresolved) || this.list(audience).some(unresolved))
      throw new UiError(message("hostedShell.originalSaveCheckSameId"));
  }
  async storedSaveEvidence(audience: string, operationId: string, selected?: PersonalInputRecord): Promise<PersonalPendingOperation[]> {
    const committed = await this.storedSelection(audience, selected, operationId);
    return committed.flatMap(record => record.pending?.operationId === operationId
      ? [{ ...record.pending }] : []);
  }
  async storedSaveMayTarget(audience: string, resource: string, reference?: string): Promise<boolean> {
    const stored = await this.storedSelection(audience);
    return stored.some(record => pendingSaveMayTarget(record, resource, reference));
  }
  captureTransports(audience: string, draftId?: string): CaptureTransportRecord[] { return structuredClone(this.state(audience).records.records.filter((record): record is CaptureTransportRecord => record.kind === "captureTransport" && (!draftId || record.owner.draftId === draftId))); }
  notice(audience: string): { kind: "read" | "write"; error: Error } | undefined {
    const state = this.state(audience);
    if (state.readFailure) return { kind: "read", error: state.readFailure };
    if (state.failure) return { kind: "write", error: state.failure };
    return undefined;
  }
  pending(audience?: string): boolean {
    const pending=(state:AudienceState)=>!!state.readFailure || !!state.failure || !!state.loading && !state.loaded || state.version>state.durableVersion;
    return audience===undefined?[...this.audiences.values()].some(pending):pending(this.state(audience));
  }
  update(audience: string, updates: PersonalInputUpdate[]): Promise<BrowserProposalAck> {
    // A conflicting operation later in a batch must not leave a partially
    // updated in-memory record that another flush could commit.
    const state = this.state(audience), records = state.records.records.slice();
    for (const update of updates) {
      const index = records.findIndex(record => record.id === update.id), old = records[index];
      if (update.slot === PERSONAL_COPY_ONLY_SLOT && !old) throw invalid();
      if (old?.kind === "text" && isPersonalCopy(old) !== (update.slot === PERSONAL_COPY_ONLY_SLOT)) throw invalid();
      if (old && (old.kind !== "text" || !equal(old.owner, update.owner))) throw invalid();
      let next: PersonalInputRecord = { ...structuredClone(update), kind: "text", ...(!update.pending && old?.kind === "text" && old.pending ? { pending: old.pending } : {}), sequence: (old?.sequence ?? 0) + 1 };
      if (old?.kind === "text" && old.pending?.status === "unresolved" && next.pending?.operationId !== old.pending.operationId) throw invalid();
      if (next.pending && records.some(record => record.kind === "text" && record.pending && conflictingSave(record.pending, next.pending!))) throw invalid();
      if (old?.kind === "text" && old.pending?.operationId === next.pending?.operationId && old.pending && old.pending.status !== "unresolved") next = settledRecord(next, old.pending.status);
      next = mapTexts({ version: 4, records: [next] }, value => { if (typeof value !== "string") throw invalid(); return value; }).records[0] as PersonalInputRecord;
      if (!hasPersonalInput(next.origin) && !next.pending) { if (index >= 0) records.splice(index, 1); }
      else if (index < 0) records.push(next); else records[index] = next;
    }
    state.records.records = records;
    for (const update of updates) state.dirty.add(update.id);
    state.version++; return this.flush(audience);
  }
  stageCaptureCurrent(audience: string, proposal: CaptureTransportCurrent): Promise<BrowserProposalAck> {
    const state = this.state(audience), index = state.records.records.findIndex(record => record.id === proposal.id), old = state.records.records[index];
    if (old && (old.kind !== "captureTransport" || old.owner.draftId !== proposal.owner.draftId || old.producerId !== proposal.producerId || proposal.producerRevision < old.producerRevision)) throw invalid();
    if (old?.kind === "captureTransport" && proposal.producerRevision === old.producerRevision && !equal(old.input, proposal.input)) throw invalid();
    const next = captureTransport({ ...structuredClone(proposal), baseRevision: Math.max(proposal.baseRevision, old?.kind === "captureTransport" ? old.baseRevision : 0), pending: old?.kind === "captureTransport" ? old.pending : null, sequence: (old?.sequence ?? 0) + 1 }, value => { if (typeof value !== "string") throw invalid(); return value; });
    if (index < 0) state.records.records.push(next); else state.records.records[index] = next;
    state.dirty.add(next.id); state.version++; return this.flush(audience);
  }
  freezeCaptureMutation(audience: string, id: string, pending: NonNullable<CaptureTransportRecord["pending"]>): Promise<BrowserProposalAck> {
    const state = this.state(audience), index = state.records.records.findIndex(record => record.id === id), current = state.records.records[index];
    if (current?.kind !== "captureTransport" || current.pending && !equal(current.pending, pending)) throw new Error("另一原 input mutation 尚未核定，未覆盖其冻结 cut。");
    const next = captureTransport({ ...structuredClone(current), pending: structuredClone(pending), sequence: current.sequence + 1 }, value => { if (typeof value !== "string") throw invalid(); return value; });
    state.records.records[index] = next; state.dirty.add(id); state.version++; return this.flush(audience);
  }
  /** Fork only proved personal text; the original and its operation do not change. */
  async createPersonalCopy(audience: string, original: PersonalInputRecord): Promise<PersonalInputRecord> {
    const selected = this.current(audience, original), state = this.state(audience);
    const id = personalInputId(), text = personalInputText(selected);
    if (state.records.records.some(record => record.id === id)) throw invalid();
    const copy: PersonalInputRecord = {
      kind: "text", id, owner: structuredClone(selected.owner), slot: PERSONAL_COPY_ONLY_SLOT,
      origin: { baseLength: 0, pieces: [], detached: [], copyOnly: [{ id, revision: 0, text }], revision: 0 }, sequence: 1,
    };
    const checked = mapTexts({ version: 4, records: [copy] }, value => { if (typeof value !== "string") throw invalid(); return value; }).records[0] as PersonalInputRecord;
    state.records.records.push(checked); state.dirty.add(id); state.version++;
    await this.flush(audience);
    return this.current(audience, checked);
  }
  /** A seed requires this exact pure-copy sequence to be Browser-ACKed already. */
  personalCopySeed(audience: string, record: PersonalInputRecord): PersonalCopySeed {
    const selected = this.current(audience, record), state = this.state(audience);
    if (!isPersonalCopy(selected) || !equal(state.base.records.find(record => record.id === selected.id), selected)) throw invalid();
    const token = Object.freeze({}) as PersonalCopySeed;
    personalCopySeeds.set(token, {
      audience, owner: structuredClone(selected.owner), id: selected.id,
      sequence: selected.sequence, revision: selected.origin.revision, text: personalInputText(selected),
      current: () => {
        try {
          const now = this.current(audience, selected);
          return isPersonalCopy(now) && equal(now, selected)
            && equal(this.state(audience).base.records.find(record => record.id === selected.id), selected);
        } catch { return false; }
      },
    });
    return token;
  }
  current(audience: string, record: PersonalInputRecord): PersonalInputRecord {
    const current = this.state(audience).records.records.find(entry => entry.id === record.id);
    if (current?.kind !== "text" || current.sequence !== record.sequence) throw new UiError(message("personalInput.inputChanged"));
    return structuredClone(current);
  }
  currentSaveSelection(audience: string, record: PersonalInputRecord): PersonalInputRecord {
    const current = this.current(audience, record);
    if (!equal(current, record)) throw new UiError(message("personalInput.inputChanged"));
    return current;
  }
  settle(audience: string, record: PersonalInputRecord, status: "committed" | "cancelled" | "resolved"): Promise<BrowserProposalAck> {
    const current = this.current(audience, record); if (!current.pending) throw invalid(); return this.update(audience, [settledRecord(current, status)]);
  }
  remove(audience: string, record: PersonalInputRecord): Promise<BrowserProposalAck> {
    const current = this.current(audience, record); if (current.pending?.status === "unresolved") throw new UiError(message("personalInput.checkSaveFirst"));
    return this.removeRecord(audience, current.id);
  }
  acknowledgeCapture(audience: string, proposal: CaptureTransportRecord, proof: { draftId: string; mutationId: string; fingerprint: string; recordRevision: number }): Promise<BrowserProposalAck> {
    const current = this.state(audience).records.records.find(record => record.id === proposal.id);
    if (current?.kind !== "captureTransport" || !current.pending || !proposal.pending || !equal(current.pending, proposal.pending) || current.owner.draftId !== proof.draftId || current.pending.command.mutationId !== proof.mutationId || current.pending.command.fingerprint !== proof.fingerprint || current.pending.command.expectedRevision + 1 !== proof.recordRevision) throw new Error("Core 回执不对应原 transport cut，未移除未确认本人输入。");
    if (current.producerRevision === current.pending.producerRevision) return this.removeRecord(audience, current.id);
    current.pending = null; current.baseRevision = Math.max(current.baseRevision, proof.recordRevision); current.sequence++;
    const state = this.state(audience); state.dirty.add(current.id); state.version++; return this.flush(audience);
  }
  /** An explicit whole-proposal discard, not an inferred Core acknowledgement.
   * This never removes or settles the draft's separate pending author effect. */
  discardCapture(audience: string, proposal: CaptureTransportRecord): Promise<BrowserProposalAck> {
    const current = this.state(audience).records.records.find(record => record.id === proposal.id);
    if (current?.kind !== "captureTransport" || current.sequence !== proposal.sequence || !equal(current.owner, proposal.owner) || !equal(current.pending, proposal.pending)) throw new Error("待确认输入已变化，未放弃另一份 proposal。");
    return this.removeRecord(audience, current.id);
  }
  private removeRecord(audience: string, id: string): Promise<BrowserProposalAck> {
    const state = this.state(audience); state.records.records = state.records.records.filter(record => record.id !== id); state.dirty.add(id); state.version++; state.failure = undefined; return this.flush(audience);
  }
  flush(audience: string): Promise<BrowserProposalAck> {
    const state = this.state(audience);
    if (state.readFailure) return Promise.reject(state.readFailure);
    if (state.failure) return Promise.reject(state.failure);
    const version = state.version;
    state.running ??= Promise.resolve().then(() => this.pump(audience, state)).catch(error => { state.failure = error instanceof Error ? error : invalid(); throw state.failure; }).finally(() => { state.running = undefined; });
    return state.running.then(ack => state.durableVersion >= version ? ack : this.flush(audience));
  }
  retry(audience: string): Promise<BrowserProposalAck> { const state = this.state(audience); state.failure = undefined; return this.flush(audience); }
  private async pump(audience: string, state: AudienceState): Promise<BrowserProposalAck> {
    let conflicts = 0;
    while (state.version > state.durableVersion) {
      if (state.records.records.length > 128) throw new Error("本人输入恢复记录已达预算；最新输入仍在内存，旧记录未覆盖。");
      const version = state.version, cut = structuredClone(state.records);
      state.cache.write("state", cut);
      const metadata = state.storage.getItem(`${state.prefix}state`); if (metadata === null) throw invalid();
      const textPrefix = `${state.prefix}text:state:`, texts = new Map([...state.storage.values].filter(([key]) => key.startsWith(textPrefix)).map(([key, value]) => [key.slice(textPrefix.length), value]));
      try { state.commitId = await this.backend.compareAndWrite(audience, state.commitId, metadata, texts); }
      catch (error) {
        if (!(error instanceof PersonalInputStoreConflict) || conflicts++ >= 3) throw error;
        const bundle = await this.backend.read(audience); if (!bundle) throw error;
        const remote = this.make(audience, bundle), merged = structuredClone(remote.records);
        for (const id of state.dirty) {
          const before = state.base.records.find(record => record.id === id), latest = remote.records.records.find(record => record.id === id), local = state.records.records.find(record => record.id === id);
          if (!equal(before, latest) && !equal(local, latest)) throw new PersonalInputStoreConflict();
          merged.records = merged.records.filter(record => record.id !== id); if (local) merged.records.push(structuredClone(local));
        }
        const checked = mapTexts(merged, value => { if (typeof value !== "string") throw invalid(); return value; });
        state.records = checked; state.base = remote.base; state.storage = remote.storage; state.cache = remote.cache; state.commitId = remote.commitId;
        continue;
      }
      state.base = cut; state.durableVersion = version;
      for (const id of state.dirty) if (equal(state.records.records.find(record => record.id === id), cut.records.find(record => record.id === id))) state.dirty.delete(id);
    }
    return { kind: "browserProposal", audience, commitId: state.commitId, version: state.durableVersion };
  }
}
export function personalInputText(record: PersonalInputRecord): string { return inputTexts(record.origin).join("\n"); }
function settledRecord<T extends Omit<PersonalInputRecord, "sequence">>(record: T, status: "committed" | "cancelled" | "resolved"): T {
  if (!record.pending) throw invalid();
  const { candidate, ...retained } = record;
  return { ...retained, ...(status === "committed" && candidate ? { baseHash: candidate.baseHash, origin: candidate.origin } : {}), pending: { ...record.pending, status } } as T;
}
