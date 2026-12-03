import assert from "node:assert/strict";
import test from "node:test";
import { LazyRecognitionPanel } from "./lazy-recognition-panel";

test("recognition load failures belong only to the opening audience", async () => {
    let identity = "library-A";
    const failure = new Error("Recognition asset unavailable");
    let rejectLoad!: (reason: Error) => void;
    const panel = new LazyRecognitionPanel({
        request: async () => { throw new Error("The panel cannot request data before loading"); },
        identity: () => identity,
        target: () => null,
    }, () => new Promise((_resolve, reject) => { rejectLoad = reject; }));

    const stale = panel.open();
    assert.equal(panel.freezeForClose(), false);
    identity = "library-B";
    panel.revoke();
    rejectLoad(failure);
    await stale;

    const current = panel.open();
    rejectLoad(failure);
    await assert.rejects(current, error => error === failure);
    assert.equal(panel.freezeForClose(), true);
});
