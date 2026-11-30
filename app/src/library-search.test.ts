import assert from "node:assert/strict";
import test from "node:test";
import { decodeSearchPage, searchReference, type LibraryHit } from "./library-search";

const hit: LibraryHit = {kind:"body",title:"原文",entityKey:"weftext-node://workspace/node",sourceHash:"1".repeat(64),
    prefix:"😀 ",suffix:"。",from:3,to:4,annotation:null};

test("library search requires a strong note, source digest and complete UTF-16 range pair", () => {
    assert.equal(decodeSearchPage({hits:[hit],complete:true}).hits[0],hit);
    for (const patch of [{entityKey:"file:///outside"},{sourceHash:"short"},{from:null},{from:-1},{kind:"annotation"}])
        assert.throws(()=>decodeSearchPage({hits:[{...hit,...patch} as LibraryHit],complete:true}));
    assert.doesNotThrow(()=>decodeSearchPage({hits:[{...hit,kind:"annotation",annotation:"discussion",from:null,to:null}],complete:false}));
});
test("citing search results freezes author text and uses the stable note address", () => {
    assert.equal(searchReference(hit,"词",true),'#quote[😀 词。] #link("weftext-node://workspace/node")[原文]');
    assert.equal(searchReference(hit,"词",false),'#link("weftext-node://workspace/node")[原文]');
    assert.ok(!searchReference({...hit,suffix:"#eval(1)"},"词",true).includes("词#eval"));
});
