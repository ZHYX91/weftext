import test from "node:test";
import assert from "node:assert/strict";
import { contentsPreferenceKey, contentsSection, contentsTypstReferences, directContentsEntries, decodeContentsPreference, decodePendingOrder, defaultContentsPreference, insertedSibling, movedSibling, selectedContentsNoteIds } from "./node-contents-state";
import type { Inventory, InventoryEntry } from "./types";
test("author reordering is explicit and preserves exact stable identities", () => {
  const refs = ["same-name:first", "same-name:second", "other"];
  assert.deepEqual(movedSibling(refs, refs[1], -1), [refs[1], refs[0], refs[2]]);
  assert.deepEqual(movedSibling(refs, refs[0], -1), refs);
  assert.deepEqual(movedSibling(refs, "same-name", 1), refs);
  assert.deepEqual(insertedSibling(refs, refs[0], refs[2], true), [refs[1], refs[2], refs[0]]);
  assert.deepEqual(refs, ["same-name:first", "same-name:second", "other"]);
  assert.equal(decodeContentsPreference({ sort: "path", thumbnails: true }).sort, "path");
  assert.equal(decodeContentsPreference({ sort: "manual" }).sort, "name");
});
test("folder sections distinguish media, notes, directories and blocked identities without granting reads", () => {
  assert.equal(contentsSection({ kind: "directory", path: "D:/library/photo.png" }), "nodes");
  assert.equal(contentsSection({ kind: "node", path: "D:/library/A.typ" }), "nodes");
  assert.equal(contentsSection({ kind: "file", path: "D:/library/Legacy.TYP" }), "files");
  assert.equal(contentsSection({ kind: "file", path: "D:/library/A.PNG" }), "album");
  assert.equal(contentsSection({ kind: "file", path: "D:/library/A.pdf" }), "album");
  assert.equal(contentsSection({ kind: "file", path: "D:/library/A.mp4" }), "files");
  assert.equal(contentsSection({ kind: "blocked", path: "D:/library/A.png" }), "files");
});
test("node contents excludes its own canonical note and merges only an actual child node's display title", () => {
  const entry = (path: string, parentPath: string, kind: "directory" | "node" | "file", title?: string) => ({ path, parentPath, kind, title, name: path.split("/").at(-1)!, relativePath: path.slice(11), identityStatus: kind === "node" ? "admitted" : "ordinary" });
  const own = entry("D:/library/A/A.typ", "D:/library/A", "node", "Own title");
  const child = entry("D:/library/A/B", "D:/library/A", "directory");
  const canonical = entry("D:/library/A/B/B.typ", "D:/library/A/B", "node", "Child title");
  const ordinary = entry("D:/library/A/Loose.typ", "D:/library/A", "file");
  const rows = directContentsEntries([own, child, canonical, ordinary], "D:\\library\\A\\");
  assert.deepEqual(rows.map(row => [row.path, row.title]), [[child.path, "Child title"], [ordinary.path, undefined]]);
  assert.equal(rows[0].kind, "directory");
  assert.equal(rows[1], ordinary);
  assert.equal(child.title, undefined);
});
test("externally moved and conflicting known nodes stay visible and cannot supply a folder's canonical title", () => {
  const entry = (path: string, parentPath: string, kind: "directory" | "node" | "file", title?: string, identityStatus = "ordinary") => ({ path, parentPath, kind, title, identityStatus, name: path.split("/").at(-1)!, relativePath: path.slice(11) });
  const own = entry("D:/library/A/A.typ", "D:/library/A", "node", "Own title", "admitted");
  const moved = entry("D:/library/A/Moved.typ", "D:/library/A", "node", "Moved title", "bindingConflict");
  const child = entry("D:/library/A/B", "D:/library/A", "directory");
  const wrong = entry("D:/library/A/B/Moved.typ", "D:/library/A/B", "node", "Wrong canonical title", "bindingConflict");
  const conflictingCanonical = entry("D:/library/A/B/B.typ", "D:/library/A/B", "node", "Conflicting title", "bindingConflict");
  const looseCanonical = entry("D:/library/A/A.typ", "D:/library/A", "file", "Ordinary same coordinate");
  const rows = directContentsEntries([own, moved, child, wrong, conflictingCanonical, looseCanonical], "D:/library/A");
  assert.deepEqual(rows, [moved, child, looseCanonical]);
  assert.equal(rows[0].identityStatus, "bindingConflict");
  assert.equal(rows[1].title, undefined);
});

function referenceFixture() {
    const root = "D:/library";
    const entry = (relativePath: string, kind: InventoryEntry["kind"], identityStatus: string, nodeId?: string): InventoryEntry => {
        const path = `${root}/${relativePath}`;
        return { path, parentPath: path.slice(0, path.lastIndexOf("/")), name: path.split("/").at(-1)!, relativePath, kind, identityStatus, nodeId };
    };
    const a = { ...entry("A/A.typ", "node", "admitted", "a"), title: "A [c] #link" };
    const b = { ...entry("B/B.typ", "node", "admitted", "b"), title: "B: 引用\n标题" };
    const folder = entry("A", "directory", "unmanaged");
    const ordinary = entry("report.png", "file", "ordinary");
    const eligibleButNotOffered = entry("N/N.typ", "node", "admitted", "n");
    const invalid = entry("C/C.typ", "node", "bindingConflict", "c");
    const inventory: Inventory = { root, workspaceId: "w", status: "localMvp", complete: true, warnings: [],
        entries: [a, b, folder, ordinary, eligibleButNotOffered, invalid] };
    return { inventory, a, b, folder, ordinary, eligibleButNotOffered, invalid };
}

test("Typst reference selection keeps the initiating order and exact offered admitted note identities", () => {
    const { inventory, a, b, folder, ordinary, eligibleButNotOffered, invalid } = referenceFixture();
    const offered = [a, folder, b, ordinary, invalid];
    const selected = new Set([ordinary.path, b.path, eligibleButNotOffered.path, folder.path, invalid.path, a.path]);
    assert.deepEqual(selectedContentsNoteIds(inventory, offered, selected), ["b", "a"]);
    assert.deepEqual(selectedContentsNoteIds({ ...inventory, complete: false }, offered, selected), []);
    assert.deepEqual(contentsTypstReferences(inventory, inventory, ["b", "a"]), [
        '#link("weftext-node://w/b")[B\\: 引用 标题]',
        '#link("weftext-node://w/a")[A \\[c\\] \\#link]',
    ]);
});

test("a reference copy keeps the stable identity after a move and rejects partial, replaced or foreign targets", () => {
    const { inventory, a, b } = referenceFixture();
    const moved = { ...b, path: inventory.root + "/Moved/Moved.typ", name: "Moved.typ", title: "Moved title" };
    assert.deepEqual(contentsTypstReferences(inventory, { ...inventory, entries: [moved, a] }, ["b"]), [
        '#link("weftext-node://w/b")[Moved title]',
    ]);
    for (const fresh of [
        { ...inventory, complete: false },
        { ...inventory, workspaceId: "other" },
        { ...inventory, root: "D:/other" },
        { ...inventory, entries: [a, { ...b, nodeId: "replacement" }] },
        { ...inventory, entries: [a, b, { ...moved, identityStatus: "bindingConflict" }] },
    ]) {
        assert.equal(contentsTypstReferences(inventory, fresh, ["b", "a"]), null);
    }
});
test("each folder retains independent section positions and ignores invalid persisted geometry", () => {
  const value = decodeContentsPreference({ sections: {
    nodes: { collapsed: true, limit: 48, scroll: 122 },
    album: { collapsed: false, limit: Infinity, scroll: -1 },
    files: { collapsed: "yes", limit: 0, scroll: NaN },
  } });
  assert.deepEqual(value.sections.nodes, { collapsed: true, limit: 48, scroll: 122 });
  assert.deepEqual(value.sections.album, { collapsed: false, limit: 24, scroll: 0 });
  assert.deepEqual(value.sections.files, { collapsed: false, limit: 24, scroll: 0 });
  const fresh = defaultContentsPreference();
  fresh.sections.nodes.collapsed = true;
  assert.equal(defaultContentsPreference().sections.nodes.collapsed, false);
  assert.equal(contentsPreferenceKey("D:\\Library\\", undefined, "D:\\Library\\A"), contentsPreferenceKey("d:/library", undefined, "d:/library/a/"));
  assert.notEqual(contentsPreferenceKey("D:/library", "workspace-a", "D:/library/A"), contentsPreferenceKey("D:/library", "workspace-b", "D:/library/A"));
  assert.notEqual(contentsPreferenceKey("D:/library", undefined, "D:/library/A"), contentsPreferenceKey("D:/library", undefined, "D:/library/B"));
});
test("order recovery binds original parent, whole request and original plan", () => {
  const pending = { request: { root: "root", parentRef: "parent", baseId: "basis", operationId: "once", children: ["weftext-node://w/a", "weftext-node://w/b"] }, beforeRefs:["weftext-node://w/b", "weftext-node://w/a"], status: "prepared", plan: { operationId: "once", planId: "plan", status: "prepared" } };
  assert.deepEqual(decodePendingOrder(JSON.stringify(pending), "root", "parent"), pending);
  assert.throws(() => decodePendingOrder(JSON.stringify(pending), "root", "same-name-new-parent"));
  assert.throws(() => decodePendingOrder(JSON.stringify({ ...pending, plan: { ...pending.plan, operationId: "another" } }), "root", "parent"));
  assert.throws(() => decodePendingOrder(JSON.stringify({ ...pending, request: { ...pending.request, children: ["weftext-node://w/a", "weftext-node://w/a"] } }), "root", "parent"));
});
