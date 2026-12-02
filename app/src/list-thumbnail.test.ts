import { uiTextValue } from "./ui-locale";
import test from "node:test";
import assert from "node:assert/strict";
import { thumbnailStatus } from "./list-thumbnail";

test("thumbnail status distinguishes absence, unavailable previews, and decoding failures", () => {
  assert.notEqual(thumbnailStatus({ state: "absent" }), thumbnailStatus({ state: "unavailable" }));
  assert.notEqual(thumbnailStatus({ state: "building" }), thumbnailStatus({ state: "unsupported" }));
  assert.match(uiTextValue(thumbnailStatus({ state: "failed", message: "无法解码" })), /生成失败：无法解码/);
  assert.throws(() => thumbnailStatus({ state: "unknown" as never }));
});
