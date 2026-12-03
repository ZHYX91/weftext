import assert from "node:assert/strict";
import test from "node:test";
import { ChangeSet } from "@codemirror/state";
import { LibrarySearchResults, decodeSearchPage, librarySearchRange, searchReference, type LibraryHit } from "./library-search";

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

test("library search retains the chosen hit and page cursor for consecutive navigation", () => {
    const result = new LibrarySearchResults("词");
    result.addPage({hits:[hit],complete:true,next:"cursor-1"});
    assert.equal(result.canStep(1),false);
    result.selected = 0;
    result.scrollTop = 190;
    assert.equal(result.canStep(-1),false);
    assert.equal(result.canStep(1),true);
    assert.throws(() => result.addPage({hits:[],complete:true,next:"cursor-1"},"cursor-1"));
    assert.deepEqual(result.hits,[hit]);
    result.addPage({hits:[{...hit,entityKey:"weftext-node://workspace/other"}],complete:false},"cursor-1");
    result.selected = 1;
    assert.equal(result.canStep(-1),true);
    assert.equal(result.canStep(1),false);
    assert.equal(result.needle,"词");
    assert.equal(result.scrollTop,190);
    assert.equal(result.partial,true);
});

test("an unchanged hit maps across known edits in the same Draft without searching for identical text", () => {
    const original = "😀 词。第二个词。";
    const next = {...hit,from:8,to:9};
    const first = ChangeSet.of({from:3,to:4,insert:"较长改写"},original.length), edited = "😀 较长改写。第二个词。";
    assert.deepEqual(librarySearchRange(next,"词",original,edited,first.desc),{from:11,to:12});
    assert.throws(() => librarySearchRange(hit,"词",original,edited,first.desc));
    assert.throws(() => librarySearchRange(next,"词",original,edited));
    const later = ChangeSet.of({from:0,insert:"甲"},edited.length), latest = "甲" + edited;
    assert.deepEqual(librarySearchRange(next,"词",original,latest,first.desc.composeDesc(later.desc)),{from:12,to:13});
    const sameBytes = ChangeSet.of({from:3,to:4,insert:"词"},original.length);
    assert.throws(() => librarySearchRange(hit,"词",original,original,sameBytes.desc));
    assert.deepEqual(librarySearchRange(next,"词",original,original,sameBytes.desc),{from:8,to:9});
    assert.throws(() => librarySearchRange({...hit,from:1,to:2},original[1],original));
    assert.throws(() => librarySearchRange(next,"词",original,"完全不同的内容，也有一个词。",first.desc));
});

test("saving discards snippets and cursors, and consecutive navigation resumes on fresh matches", () => {
    const matches = new LibrarySearchResults("词");
    const next = {...hit,from:8,to:9};
    matches.addPage({hits:[hit,next],complete:true,next:"before-save"});
    matches.select(0);
    const changes = ChangeSet.of({from:3,to:4,insert:"较长改写"},10).desc;
    const renewed = matches.afterSave(changes);
    assert.equal(renewed.awaitingAnchor,true);
    assert.equal(renewed.canStep(1),true);
    assert.deepEqual(renewed.hits,[]);
    assert.equal(renewed.next,null);
    renewed.addPage({hits:[],complete:true,next:"fresh-cursor"});
    assert.equal(renewed.awaitingAnchor,true);
    renewed.addPage({hits:[{...next,from:11,to:12,sourceHash:"2".repeat(64)}],complete:true},"fresh-cursor");
    assert.equal(renewed.awaitingAnchor,false);
    assert.equal(renewed.selected,-1);
    assert.equal(renewed.canStep(-1),false);
    assert.equal(renewed.stepIndex(1),0);
    assert.equal(renewed.afterFor(0),"fresh-cursor");
    const retained = matches.afterSave();
    retained.addPage({hits:[{...hit,sourceHash:"3".repeat(64)},next],complete:true});
    assert.equal(retained.selected,0);
    assert.equal(retained.stepIndex(1),1);
});

test("reopening retains position and depth, with no cached excerpt or page cursor", () => {
    const results = new LibrarySearchResults("词");
    assert.equal(results.afterReopen(),results);
    results.addPage({hits:[hit],complete:true,next:"page-1"});
    const later = {...hit,from:13,to:14,prefix:"stale excerpt"};
    results.addPage({hits:[later],complete:true,next:"page-2"},"page-1");
    results.select(1);
    results.scrollTop = 120;
    const reopened = results.afterReopen();
    assert.equal(reopened.hits.length,0);
    assert.equal(reopened.next,null);
    assert.equal(reopened.scrollTop,120);
    assert.equal(reopened.reopenPages,2);
    assert.equal(reopened.awaitingAnchor,true);
    reopened.addPage({hits:[hit],complete:true,next:"authorized-page"});
    reopened.addPage({hits:[{...later,prefix:"current excerpt"}],complete:true},"authorized-page");
    assert.equal(reopened.selected,1);
    assert.equal(reopened.hits[1].prefix,"current excerpt");
});
