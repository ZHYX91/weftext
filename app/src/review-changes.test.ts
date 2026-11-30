import assert from "node:assert/strict";
import test from "node:test";
import { composeReview, reviewParts } from "./review-changes";

test("selecting independent edits preserves Unicode and original mixed line endings", () => {
    const before = "\uFEFF稿件\r\n草稿一\r\n中间\n草稿二\n留着\r\n";
    const after = "\uFEFF稿件\r\n定稿一\n中间\n定稿二\r\n留着\r\n附录";
    const parts = reviewParts(before, after);
    const changed = parts.flatMap((part, index) => part.kind === "change" ? [index] : []);
    assert.equal(changed.length, 3);
    assert.equal(composeReview(parts, new Set()), before);
    assert.equal(composeReview(parts, new Set(changed)), after);
    assert.equal(composeReview(parts, new Set([changed[1]])), "\uFEFF稿件\r\n草稿一\r\n中间\n定稿二\r\n留着\r\n");
});

test("identical documents have no decisions, and insertions and deletions may be empty on one side", () => {
    assert.deepEqual(reviewParts("甲", "甲"), [{kind:"context", text:"甲"}]);
    assert.equal(composeReview(reviewParts("", "乙"), new Set([0])), "乙");
    assert.equal(composeReview(reviewParts("甲", ""), new Set([0])), "");
});
