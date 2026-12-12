import assert from "node:assert/strict";
import test from "node:test";
import { PersonalInputRecovery, personalInputText, type CaptureTransportRecord, type PersonalInputRecord } from "./personal-input-recovery";
import { PersonalInputStoreConflict, type PersonalInputBackend, type PersonalInputBundle } from "./personal-input-storage";
import { renderPersonalInputs } from "./personal-input-panel";
import { TestDocument } from "./dom.test-support";
import { message, UiError, uiTextValue } from "./ui-locale";
class Backend implements PersonalInputBackend {
  data = new Map<string, PersonalInputBundle>(); fail = false; newLargeTexts = 0;
  async read(audience: string) { return this.data.has(audience) ? structuredClone(this.data.get(audience)!) : undefined; }
  async compareAndWrite(audience: string, expectedCommit: number, metadata: string, texts: ReadonlyMap<string, string>) {
    if (this.fail) throw new Error("quota"); const old = this.data.get(audience);
    if ((old?.commitId ?? 0) !== expectedCommit) throw new PersonalInputStoreConflict();
    for (const [id, text] of texts) if (!old?.texts.has(id) && text.length > 65536) this.newLargeTexts++;
    this.data.set(audience, { commitId: expectedCommit + 1, metadata, texts: new Map(texts) }); return expectedCommit + 1;
  }
}
const audience = JSON.stringify(["deployment", "alice"]), other = JSON.stringify(["deployment", "bob"]);
function record(text = "OWN"): Omit<PersonalInputRecord, "sequence" | "kind"> { return { id: "test-id", owner: { kind: "body", resource: "Shared", reference: "weftext-node://w/n" }, baseHash: "a".repeat(64), origin: { baseLength: 999, pieces: [{ base: 0, length: 500 }, { text }, { base: 500, length: 499 }], detached: [], revision: 1 } }; }
async function open(backend: Backend, selected = audience) { const recovery = new PersonalInputRecovery(backend); await recovery.open(selected); return recovery; }
test("one actor's pure text survives a new recovery instance without Base, token or another actor", async () => {
  const backend = new Backend(), recovery = await open(backend); await recovery.update(audience, [record()]);
  const reader = await open(backend); await reader.open(other);
  assert.equal(personalInputText(reader.list(audience)[0]), "OWN"); assert.deepEqual(reader.list(other), []);
  assert.ok(!backend.data.get(audience)!.metadata.includes("PRIVATE_BASE"));
});
test("large immutable UTF16 input is anchored once while later small edits use the existing codec", async () => {
  const backend = new Backend(), recovery = await open(backend), large = "本人😀\ud800".repeat(30000);
  await recovery.update(audience, [record(large)]);
  for (let i = 0; i < 30; i++) await recovery.update(audience, [record(large + String(i))]);
  assert.equal(backend.newLargeTexts, 1); assert.equal(personalInputText((await open(backend)).list(audience)[0]), large + "29");
});
test("quota failure preserves latest exact RAM input and previous committed bundle", async () => {
  const backend = new Backend(), recovery = await open(backend); await recovery.update(audience, [record("first")]); const previous = structuredClone(backend.data);
  backend.fail = true; await assert.rejects(recovery.update(audience, [record("second\ud800")]), /quota/);
  assert.equal(personalInputText(recovery.list(audience)[0]), "second\ud800"); assert.deepEqual(backend.data, previous);
});
test("corrupt/old format remains unchanged and newer live text is retained only in memory", async () => {
  const backend = new Backend(); backend.data.set(audience, { commitId: 1, metadata: "corrupt original", texts: new Map() });
  const recovery = new PersonalInputRecovery(backend); await assert.rejects(recovery.open(audience));
  await assert.rejects(recovery.update(audience, [record()])); assert.equal(backend.data.get(audience)!.metadata, "corrupt original"); assert.equal(personalInputText(recovery.list(audience)[0]), "OWN");
});
test("duplicate recovery members cannot erase an earlier record or redirect its original request", async () => {
  const backend = new Backend(), owner = await open(backend);
  await owner.update(audience, [{ ...record(), pending: { operationId: "save-a", resource: "Shared", status: "unresolved" } }]);
  const valid = backend.data.get(audience)!;
  for (const metadata of [
    valid.metadata.slice(0, -1) + ',"records":[]}',
    valid.metadata.replace('"resource":"Shared","status"', '"resource":"Other","resource":"Shared","status"'),
  ]) {
    assert.notEqual(metadata, valid.metadata);
    backend.data.set(audience, { ...valid, metadata });
    const recovery = new PersonalInputRecovery(backend);
    await assert.rejects(recovery.open(audience));
    await assert.rejects(recovery.update(audience, [record("later")]));
    assert.equal(backend.data.get(audience)!.metadata, metadata);
    assert.equal(personalInputText(recovery.list(audience)[0]), "later");
  }
});
test("same-text ABA invalidates recovery actions and keeps the original operation ID", async () => {
  const recovery = await open(new Backend()); await recovery.update(audience, [{ ...record(), pending: { operationId: "original-op", resource: "Shared", status: "unresolved" } }]); const first = recovery.list(audience)[0];
  await recovery.update(audience, [record("changed")]); await recovery.update(audience, [record()]); assert.throws(() => recovery.current(audience, first), new UiError(message("personalInput.inputChanged")));
  assert.equal(recovery.list(audience)[0].pending?.operationId, "original-op"); await recovery.settle(audience, recovery.list(audience)[0], "committed"); assert.equal(recovery.list(audience)[0].pending?.status, "committed");
});

test("an aliased input keeps its original owner while a new operation retains the actual alias route", async () => {
  const backend = new Backend(), recovery = await open(backend), original = record("before alias");
  await recovery.update(audience, [{ ...original, pending: { operationId: "save-A", resource: "Shared", status: "unresolved" } }]);
  await recovery.settle(audience, recovery.list(audience)[0], "committed");
  await recovery.update(audience, [{ ...original, origin: record("after alias 😀").origin, pending: { operationId: "save-B", resource: "Alias-B", status: "unresolved" } }]);
  const reopened = await open(backend), retained = reopened.list(audience)[0];
  assert.equal(retained.id, original.id); assert.deepEqual(retained.owner, original.owner); assert.equal(personalInputText(retained), "after alias 😀");
  assert.deepEqual(retained.pending, { operationId: "save-B", resource: "Alias-B", status: "unresolved" });
  assert.equal(JSON.parse(backend.data.get(audience)!.metadata).version, 4);
  const durable = structuredClone(backend.data), ram = reopened.list(audience);
  assert.throws(() => reopened.update(audience, [{ ...original, pending: { operationId: "save-B", resource: "Shared", status: "unresolved" } }]), /原件保留/);
  assert.deepEqual(reopened.list(audience), ram); assert.deepEqual(backend.data, durable);
  assert.throws(() => reopened.update(audience, [{ ...original, owner: { kind: "body", resource: "Alias-B", reference: "weftext-node://w/n" } }]), /原件保留/);
  assert.deepEqual(reopened.list(audience), ram); assert.deepEqual(backend.data, durable);
});
test("settlement and later retains preserve the same original operation resource and terminal fact", async () => {
  for (const terminal of ["committed", "cancelled", "resolved"] as const) {
    const backend = new Backend(), recovery = await open(backend), original = record();
    const proposal = { ...original, pending: { operationId: "original-op", resource: "Alias-original", status: "unresolved" as const } };
    await recovery.update(audience, [proposal]); await recovery.settle(audience, recovery.list(audience)[0], terminal);
    await recovery.update(audience, [record("later input")]);
    await recovery.update(audience, [{ ...proposal, origin: record("latest input").origin }]);
    const restored = (await open(backend)).list(audience)[0];
    assert.deepEqual(restored.pending, { operationId: "original-op", resource: "Alias-original", status: terminal });
    assert.equal(personalInputText(restored), "latest input");
    const durable = structuredClone(backend.data);
    assert.throws(() => recovery.update(audience, [{ ...proposal, pending: { ...proposal.pending, resource: "another-alias" } }]), /原件保留/);
    assert.deepEqual(backend.data, durable); const pending = recovery.list(audience)[0].pending; assert.ok(pending); assert.equal(pending.resource, "Alias-original");
  }
});
test("pending operations require an explicit bounded original resource before changing RAM or durable metadata", async () => {
  for (const resource of [undefined, "", 7, "x".repeat(4097)]) {
    const backend = new Backend(), recovery = await open(backend); await recovery.update(audience, [record("retained")]);
    const durable = structuredClone(backend.data), ram = recovery.list(audience);
    assert.throws(() => recovery.update(audience, [{ ...record("rejected"), pending: { operationId: "one", resource, status: "unresolved" } } as any]), /原件保留/);
    assert.deepEqual(recovery.list(audience), ram); assert.deepEqual(backend.data, durable);
  }
});
test("unrecognized formats and invalid operations leave all durable bytes intact and new input only in RAM", async () => {
  const corruptions: ((value: any) => void)[] = [
    value => { value.version = 3; }, value => { value.version = 5; },
    value => { value.unknown = true; }, value => { value.records[0].unknown = true; },
    value => { value.records[0].pending.unknown = true; }, value => { value.records[0].pending.status = "notCommitted"; },
    value => { delete value.records[0].pending.resource; }, value => { value.records[0].pending.resource = ""; },
    value => { value.records[0].owner = { kind: "field", resource: "Shared", fieldId: "field" }; },
    value => { value.records[0].origin.pieces[1].text.snapshot = "b".repeat(32); },
    value => { value.records[0].origin.pieces[1].text.unknown = true; },
    value => { value.records[0].origin.pieces[1].text = "unreferenced original snapshot"; },
  ];
  for (const corrupt of corruptions) {
    const backend = new Backend(), snapshot = "a".repeat(32), own = "本人😀\ud800\0\udc00".repeat(15000);
    const value: any = { version: 4, records: [{ ...record(), kind: "text", sequence: 1, pending: { operationId: "original-op", resource: "Alias", status: "unresolved" } }] };
    value.records[0].origin.pieces[1].text = { snapshot, from: 0, to: 0, insert: "" };
    corrupt(value);
    backend.data.set(audience, { commitId: 9, metadata: JSON.stringify(value), texts: new Map([[snapshot, own]]) });
    const original = structuredClone(backend.data), recovery = new PersonalInputRecovery(backend);
    await assert.rejects(recovery.open(audience));
    assert.equal(recovery.notice(audience)?.kind, "read"); assert.equal(recovery.pending(), true);
    await assert.rejects(recovery.update(audience, [record("new input")]));
    assert.equal(personalInputText(recovery.list(audience)[0]), "new input");
    assert.deepEqual(backend.data, original);
  }
});

test("a CAS conflict with an unreadable remote cut keeps the remote original and local changes", async () => {
  const backend = new Backend(), recovery = await open(backend);
  backend.data.set(audience, { commitId: 8, metadata: JSON.stringify({ version: 99, records: [] }), texts: new Map() });
  const original = structuredClone(backend.data);
  await assert.rejects(recovery.update(audience, [record("new local input")]));
  assert.deepEqual(backend.data, original); assert.equal(personalInputText(recovery.list(audience)[0]), "new local input");
  assert.equal(recovery.pending(), true);
});

test("the panel retries only failed writes, including an empty cut, without losing later input", async () => {
  const backend = new Backend(), recovery = await open(backend), document = new TestDocument(), host = document.createElement("section");
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", { configurable: true, value: document });
  try {
    let changed = 0;
    const render = () => renderPersonalInputs(host as unknown as HTMLElement, recovery, audience, {
      retry: async () => { await recovery.retry(audience); }, changed() { changed++; },
      restore: async () => {}, operation: async () => {}, editCopy: async () => {}, editingCopy: () => false,
      producers: () => [], discardProducer: async () => {},
    });
    backend.fail = true;
    await assert.rejects(recovery.update(audience, []));
    render();
    const button = host.find("button", uiTextValue(message("common.retry")));
    await button.onclick!();
    assert.equal(changed, 0); assert.equal(button.disabled, false);
    await assert.rejects(recovery.update(audience, [record("new input")]));
    backend.fail = false;
    await button.onclick!();
    assert.equal(changed, 1);
    assert.equal(recovery.notice(audience), undefined);
    assert.equal(personalInputText((await open(backend)).list(audience)[0]), "new input");
    render();
    assert.throws(() => host.find("button", uiTextValue(message("common.retry"))));
  } finally { if (descriptor) Object.defineProperty(globalThis, "document", descriptor); else Reflect.deleteProperty(globalThis, "document"); }
});

test("an unresolved save cannot be replaced or removed and retains an explicit recovery action", async () => {
  const backend = new Backend(), recovery = await open(backend), document = new TestDocument(), host = document.createElement("section");
  await recovery.update(audience, [{ ...record("original input"), pending: { operationId: "original", resource: "Alias", status: "unresolved" } }]);
  const original = structuredClone(backend.data);
  assert.throws(() => recovery.update(audience, [{ ...record(), pending: { operationId: "new", resource: "Alias", status: "unresolved" } }]));
  assert.throws(() => recovery.remove(audience, recovery.list(audience)[0]));
  assert.throws(() => recovery.update(audience, [
    { ...record("other input"), id: "other" },
    { ...record("bad route"), pending: { operationId: "original", resource: "Other", status: "unresolved" } },
  ]));
  assert.equal(recovery.list(audience).length, 1);
  assert.deepEqual(backend.data, original);
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "document"); Object.defineProperty(globalThis, "document", { configurable: true, value: document });
  try {
    renderPersonalInputs(host as unknown as HTMLElement, recovery, audience, { retry: async () => { throw new Error("unexpected retry"); }, restore: async () => { throw new Error("unexpected restore"); }, operation: async () => { throw new Error("unexpected operation"); }, editCopy: async () => { throw new Error("unexpected copy editing"); }, editingCopy: () => false, producers: () => [], discardProducer: async () => {}, changed() {} });
    assert.equal(host.find("textarea").value, "original input");
    assert.equal(host.find("button", uiTextValue(message("personalInput.copyText"))).disabled, false);
    assert.equal(host.find("button", uiTextValue(message("personalInput.resolveOriginalSave"))).disabled, false);
    assert.equal(host.find("button", uiTextValue(message("personalInput.removeRetrieved"))).disabled, true);
  } finally { if (descriptor) Object.defineProperty(globalThis, "document", descriptor); else Reflect.deleteProperty(globalThis, "document"); }
});

test("explicit reduction can bring an over-budget proposal set back within bounds", async () => {
  const backend = new Backend(), recovery = await open(backend);
  await assert.rejects(recovery.update(audience, Array.from({ length: 130 }, (_, index) => ({ ...record(String(index)), id: `id:${index}` }))), /预算/);
  await assert.rejects(recovery.remove(audience, recovery.list(audience)[0]), /预算/); assert.equal(recovery.list(audience).length, 129);
  await recovery.remove(audience, recovery.list(audience)[0]); assert.equal(recovery.list(audience).length, 128); assert.equal((await open(backend)).list(audience).length, 128);
});
test("original committed candidate promotes S and a later unresolved retain cannot downgrade it", async () => {
  const backend = new Backend(), recovery = await open(backend), update = { ...record("X"), pending: { operationId: "one", resource: "Shared", status: "unresolved" as const }, candidate: { operationId: "one", baseHash: "b".repeat(64), origin: { baseLength: 1000, pieces: [{ base: 0, length: 1000 }, { text: "Y" }], detached: [], revision: 2 } } };
  await recovery.update(audience, [update]); await recovery.settle(audience, recovery.list(audience)[0], "committed"); await recovery.update(audience, [update]);
  const restored = (await open(backend)).list(audience)[0]; assert.equal(restored.pending?.status, "committed"); assert.equal(restored.baseHash, "b".repeat(64)); assert.equal(personalInputText(restored), "Y"); assert.equal(restored.candidate, undefined);
});
test("independent producers merge by record identity after a real CAS conflict; same-record disagreement preserves both", async () => {
  const backend = new Backend(), a = await open(backend), b = await open(backend);
  await a.update(audience, [record("A")]); await b.update(audience, [{ ...record("B"), id: "B" }]);
  assert.deepEqual((await open(backend)).list(audience).map(record => record.id).sort(), ["B", "test-id"]);
  const c = await open(backend), d = await open(backend); await c.update(audience, [record("C")]); const durable = structuredClone(backend.data);
  await assert.rejects(d.update(audience, [record("D")]), PersonalInputStoreConflict); assert.equal(personalInputText(d.list(audience).find(record => record.id === "test-id")!), "D"); assert.deepEqual(backend.data, durable);
});
test("a CAS merge cannot give the same original operation different routes through independent record IDs", async () => {
  const backend = new Backend(), first = await open(backend), second = await open(backend);
  await first.update(audience, [{ ...record("first own input"), id: "input-A", pending: { operationId: "same-original", resource: "Alias-A", status: "unresolved" } }]);
  const original = structuredClone(backend.data);
  await assert.rejects(second.update(audience, [{ ...record("second own input"), id: "input-B", pending: { operationId: "same-original", resource: "Alias-B", status: "unresolved" } }]), /原件保留/);
  assert.deepEqual(backend.data, original); assert.equal(personalInputText(second.list(audience)[0]), "second own input"); assert.equal(second.pending(audience), true);
  const durable = (await open(backend)).list(audience); assert.equal(durable.length, 1); assert.equal(durable[0].id, "input-A");
});
test("one operation can have only one terminal result across local batches, reload and CAS merges", async () => {
  const fact = (id: string, status: "committed" | "cancelled" | "unresolved") =>
    ({ ...record(id), id, pending: { operationId: "same-original", resource: "Alias-A", status } });
  const a = fact("A", "committed"), b = fact("B", "cancelled"), waiting = fact("C", "unresolved");
  const backend = new Backend(), first = await open(backend), second = await open(backend);
  assert.throws(() => first.update(audience, [a, waiting, b]));
  assert.deepEqual(first.list(audience), []);
  await first.update(audience, [a, waiting]);
  assert.throws(() => first.update(audience, [fact("A", "cancelled")]));
  const original = structuredClone(backend.data);
  await assert.rejects(second.update(audience, [b]));
  assert.deepEqual(backend.data, original);
  assert.equal(second.notice(audience)?.kind, "write");
  const bundle = backend.data.get(audience)!, value = JSON.parse(bundle.metadata);
  value.records.push({ ...b, kind: "text", sequence: 1 });
  bundle.metadata = JSON.stringify(value);
  const damaged = structuredClone(backend.data);
  await assert.rejects(open(backend));
  assert.deepEqual(backend.data, damaged);
});
test("direct v4 reads refuse contradictory routes for the same operation without changing originals", async () => {
  for (const pending of [{ operationId: "same-original", resource: "Alias-B", status: "unresolved" }, { operationId: "same-original", status: "unresolved" }]) {
    const backend = new Backend(); backend.data.set(audience, { commitId: 4, metadata: JSON.stringify({ version: 4, records: [
      { ...record("first own input"), id: "input-A", kind: "text", sequence: 1, pending: { operationId: "same-original", resource: "Alias-A", status: "unresolved" } },
      { ...record("second own input"), id: "input-B", kind: "text", sequence: 1, pending },
    ] }), texts: new Map() });
    const original = structuredClone(backend.data), recovery = new PersonalInputRecovery(backend); await assert.rejects(recovery.open(audience), /原件保留/); assert.deepEqual(backend.data, original);
  }
});
test("detached and copy-only text IDs must be unique per list before replacing large snapshots or reading them", async () => {
  for (const field of ["detached", "copyOnly"] as const) {
    const backend = new Backend(), recovery = await open(backend);
    const entries = [{ id: "first", revision: 1, text: "A".repeat(70000) }, { id: "second", revision: 2, text: "B".repeat(70000) }];
    const valid = record();
    valid.origin[field] = entries;
    await recovery.update(audience, [valid]);
    const durable = structuredClone(backend.data), current = recovery.list(audience);
    assert.deepEqual((await open(backend)).list(audience)[0].origin[field], entries);
    const duplicate = structuredClone(valid);
    duplicate.origin[field]![1].id = "first";
    assert.throws(() => recovery.update(audience, [duplicate]));
    assert.deepEqual(recovery.list(audience), current); assert.deepEqual(backend.data, durable);
    assert.deepEqual((await open(backend)).list(audience), current);
    const bundle = backend.data.get(audience)!, value = JSON.parse(bundle.metadata);
    value.records[0].origin[field][1].id = "first";
    bundle.metadata = JSON.stringify(value);
    const original = structuredClone(backend.data);
    await assert.rejects(open(backend)); assert.deepEqual(backend.data, original);
  }
});

test("capture retirement IDs must be unique in current and pending cuts before changing memory or storage", async () => {
  const backend = new Backend(), recovery = await open(backend), draftId = crypto.randomUUID(), producerId = crypto.randomUUID();
  const retired = (text: string) => ({ retirementId: crypto.randomUUID(), reason: "structure" as const,
    input: { fieldId: "name", valuePath: [], controlRole: "text", text, provenance: { producerId, inputId: "a".repeat(32), revision: 1 } } });
  const input = { texts: { name: [], title: [], body: [], rootInput: [], parentInput: [], parametersText: [] }, bodyMode: "text" as const,
    rawInputs: [], detachedRawInputs: [retired("A".repeat(70000)), retired("B".repeat(70000))] };
  const proposal = { kind: "captureTransport" as const, id: "capture", owner: { kind: "capture" as const, draftId }, producerId, producerRevision: 1, baseRevision: 1, input };
  const command = { kind: "fullInput" as const, expectedRevision: 1, mutationId: crypto.randomUUID(), fingerprint: "b".repeat(64) };
  await recovery.stageCaptureCurrent(audience, proposal);
  const duplicate = structuredClone(input);
  duplicate.detachedRawInputs[1].retirementId = duplicate.detachedRawInputs[0].retirementId;
  const durable = structuredClone(backend.data), current = recovery.captureTransports(audience);
  assert.throws(() => recovery.stageCaptureCurrent(audience, { ...proposal, producerRevision: 2, input: duplicate }));
  assert.throws(() => recovery.freezeCaptureMutation(audience, proposal.id, { producerRevision: 1, command, input: duplicate }));
  assert.deepEqual(recovery.captureTransports(audience), current); assert.deepEqual(backend.data, durable);
  await recovery.freezeCaptureMutation(audience, proposal.id, { producerRevision: 1, command, input });
  const restored = (await open(backend)).captureTransports(audience)[0];
  assert.deepEqual(restored.input, input); assert.deepEqual(restored.pending!.input, input);
  const bundle = backend.data.get(audience)!, value = JSON.parse(bundle.metadata);
  const entries = value.records[0].pending.input.detachedRawInputs;
  entries[1].retirementId = entries[0].retirementId;
  bundle.metadata = JSON.stringify(value);
  const original = structuredClone(backend.data);
  await assert.rejects(open(backend)); assert.deepEqual(backend.data, original);
});

test("capture transport shares v4 storage, retains exact U16, rejects protected extras and needs exact Core mutation proof to retire", async () => {
  const backend = new Backend(), recovery = await open(backend), draftId = crypto.randomUUID(), producerId = crypto.randomUUID();
  const proposal = { kind: "captureTransport" as const, id: `capture:${draftId}:${producerId}`, owner: { kind: "capture" as const, draftId }, producerId, producerRevision: 7, baseRevision: 4, input: { texts:{name:[],title:[],body:[{text:"OWN\ud800\0\udc00",provenance:{producerId,inputId:"a".repeat(32),revision:1}}],rootInput:[],parentInput:[],parametersText:[]}, bodyMode: "text" as const, rawInputs: [], detachedRawInputs: [] } };
  const command = { kind:"fullInput" as const, expectedRevision: 4, mutationId: crypto.randomUUID(), fingerprint: "b".repeat(64) };
  await recovery.stageCaptureCurrent(audience, proposal); await recovery.freezeCaptureMutation(audience, proposal.id, { producerRevision: 7, command, input: proposal.input }); assert.deepEqual(recovery.list(audience), []);
  const read = await open(backend), restored = read.captureTransports(audience, draftId)[0]; assert.deepEqual(restored.input.texts.body, proposal.input.texts.body);
  const stored = structuredClone(backend.data); assert.throws(() => read.stageCaptureCurrent(audience, { ...proposal, input: { ...proposal.input, fields: ["PROTECTED"] } } as unknown as typeof proposal)); assert.deepEqual(backend.data, stored);
  assert.throws(() => read.acknowledgeCapture(audience, restored, { draftId, mutationId: crypto.randomUUID(), fingerprint: command.fingerprint, recordRevision: 5 }));
  await read.acknowledgeCapture(audience, restored, { draftId, mutationId: command.mutationId, fingerprint: command.fingerprint, recordRevision: 5 }); assert.deepEqual((await open(backend)).captureTransports(audience), []);
});
test("retired audience IO remains a whole-surface pending barrier after another actor opens",async()=>{
 let release!:()=>void;const gate=new Promise<void>(resolve=>{release=resolve;});let block=true;
 const backend=new Backend(),base=backend.compareAndWrite.bind(backend);
 backend.compareAndWrite=async(...args)=>{if(block)await gate;return base(...args);};
 const recovery=new PersonalInputRecovery(backend),old=JSON.stringify(["deployment","old-owner"]),next=JSON.stringify(["deployment","new-owner"]);
 await recovery.open(old);const pending=recovery.update(old,[record("old pending own")]);
 await recovery.open(next);assert.equal(recovery.pending(next),false);assert.equal(recovery.pending(),true);
 release();block=false;await pending;assert.equal(recovery.pending(),false);assert.deepEqual(recovery.list(next),[]);
});
