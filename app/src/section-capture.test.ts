import assert from "node:assert/strict";
import test from "node:test";
import { captureSections, captureTextInsertion } from "./section-capture";
import { writingRange, type WritingMap } from "./writing";
const source = "= Project\n\n材料🙂\n\n== Child\n\ntext\n\n= Meeting\n\ntext\n";
const blocks = ["= Project", "== Child", "= Meeting"].map(raw => {
    const at = source.indexOf(raw);
    return { kind: "heading", range: writingRange(source, at, at + raw.length), body: writingRange(source, at + raw.indexOf(" ") + 1, at + raw.length) };
});
const map = { syntaxValid: true, bodyInsertion: writingRange(source, source.length, source.length), bodyBlocks: blocks,
    structures: blocks.map(block => ({ ...block, level: block.range.raw.startsWith("==") ? 2 : 1 })) } as WritingMap;
test("section end includes descendants and stops at the next qualified sibling", () => {
    const at = source.indexOf("= Meeting");
    assert.deepEqual(captureSections(source, map).map(section => [section.heading, section.at]), [[null,source.length],["Project",at],["Child",at],["Meeting",source.length]]);
    assert.equal(captureTextInsertion(source, at, "1. #panic()\r\n//text"), "1\\. \\#panic()\n\\/\\/text\n\n");
});
test("unprovable boundaries withhold affected sections and a stale source cannot reuse the native offsets", () => {
    assert.deepEqual(captureSections(source,{ ...map, bodyBlocks: [blocks[0],blocks[2]] }).map(section => section.heading), [null,"Meeting"]);
    assert.deepEqual(captureSections(source + "x", { ...map, bodyInsertion: null }), []);
    assert.deepEqual(captureSections("🙂" + source, map), []);
});
