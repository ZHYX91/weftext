import test from "node:test";
import assert from "node:assert/strict";
import { LibraryResume } from "./library-resume";
import type { Inventory, InventoryEntry } from "./types";

const entry = (id: string, name: string): InventoryEntry => ({nodeId:id, name, path:name, relativePath:name, parentPath:"/", identityStatus:"admitted", kind:"node"});
test("recent visits and authored saves survive restart and resolve only the current library's unique notes", () => {
    const map = new Map<string,string>();
    const storage = {getItem:(key:string)=>map.get(key) ?? null, setItem:(key:string,value:string)=>{map.set(key,value);}};
    const old = new LibraryResume(storage);
    old.remember("L","a","saved"); old.remember("L","b","visited"); old.remember("L","a","visited"); old.remember("X","b","saved");
    const reopened = new LibraryResume(storage);
    const inventory:Inventory = {root:"/a",workspaceId:"L",complete:true,status:"ready",warnings:[],entries:[entry("a","renamed.typ"), entry("b","another.typ")]};
    assert.deepEqual(reopened.entries(inventory,"visited").map(item=>item.name), ["renamed.typ","another.typ"]);
    assert.deepEqual(reopened.entries(inventory,"saved").map(item=>item.nodeId),["a"]);
    inventory.entries.push(entry("a","duplicate"));
    assert.deepEqual(reopened.entries(inventory,"saved"),[]);
    assert.deepEqual(reopened.entries({...inventory,workspaceId:"Y"},"visited"),[]);
});
