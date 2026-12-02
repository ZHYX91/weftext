import test from "node:test";
import assert from "node:assert/strict";
import { LibraryCloseActivity } from "./library-native-close";
import { TestDocument } from "./dom.test-support";
import { createLibraryModal } from "./local-library-modal";

test("Library close tracks the entire caller after its transport has resolved", async () => {
  const activity = new LibraryCloseActivity();
  const release = activity.begin();
  await Promise.resolve();
  assert.throws(() => activity.checkpoint());
  release();
  const checkpoint = activity.checkpoint();
  assert.equal(activity.freeze(checkpoint), true);
  assert.throws(() => activity.begin());
  activity.thaw();
  const next = activity.begin(); next();
  assert.equal(activity.freeze(activity.checkpoint()), true);
});

test("completed intervening work invalidates a prepared Library close", () => {
  const activity = new LibraryCloseActivity();
  const prepared = activity.checkpoint();
  const outer = activity.begin(), inner = activity.begin();
  outer(); outer();
  assert.throws(() => activity.checkpoint());
  inner();
  assert.equal(activity.freeze(prepared), false);
  assert.equal(activity.freeze(activity.checkpoint()), true);
});

test("Library callback ownership includes delayed delivery and releases on rejection", async () => {
  const activity = new LibraryCloseActivity();
  let reject!: (error: Error) => void;
  const held = new Promise<void>((_resolve, no) => { reject = no; });
  const running = activity.run(() => held);
  assert.throws(() => activity.checkpoint());
  reject(new Error("delivery failed"));
  await assert.rejects(running, /delivery failed/);
  assert.equal(activity.freeze(activity.checkpoint()), true);
  let invoked = false;
  await assert.rejects(activity.run(async () => { invoked = true; }));
  assert.equal(invoked, false);
});

test("the actual Library modal retains its activity until the user closes it", async () => {
  const activity = new LibraryCloseActivity();
  const document = new TestDocument();
  const modal = createLibraryModal({
    closeActivity: activity,
    document: { activeElement: null, body: document.body as unknown as HTMLElement },
    element: <K extends keyof HTMLElementTagNameMap>(tag: K) =>
      Object.assign(document.createElement(tag), { querySelector: () => null }) as unknown as HTMLElementTagNameMap[K],
    closeButton: close => Object.assign(document.createElement("button"), { onclick: close }) as unknown as HTMLButtonElement,
  });
  let dismiss!: (value: string | null) => void;
  const result = modal<string>("title", "description", (_form, close) => { dismiss = close; });
  assert.equal(document.body.find("dialog").open, true);
  assert.throws(() => activity.checkpoint());
  dismiss("accepted");
  assert.equal(await result, "accepted");
  assert.equal(document.body.children.length, 0);
  assert.equal(activity.freeze(activity.checkpoint()), true);
});
