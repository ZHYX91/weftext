import { test } from "node:test";
import assert from "node:assert/strict";
import { EverydayNavigation, matchEveryday, prepareQuickOpen, rankQuickOpen } from "./everyday-navigation";

test("successful back/forward, failed target and new branch preserve actual visits",()=>{
  const nav=new EverydayNavigation();nav.visit("a");nav.visit("b");nav.visit("c");
  assert.equal(nav.target(-1),"b");assert.equal(nav.current,"c");
  nav.arrive(-1,"b");assert.equal(nav.target(1),"c");
  assert.throws(()=>nav.arrive(1,"unavailable"));assert.equal(nav.current,"b");
  nav.visit("d");assert.equal(nav.target(1),undefined);assert.deepEqual(nav.recent,["d","b","c","a"]);
  nav.clear();assert.equal(nav.current,undefined);assert.deepEqual(nav.recent,[]);
});
test("same titles retain separate identities and path search disambiguates",()=>{
  const items=[{title:"同名",detail:"甲/笔记.typ"},{title:"同名",detail:"乙/笔记.typ"}];
  assert.deepEqual(matchEveryday(items,"同名 乙"),[items[1]]);assert.equal(matchEveryday(items,"同名").length,2);
});

test("Quick Open ranks exact Chinese title and filename above incidental folder matches", () => {
  const folder = { key: "first", title: "例题.typ", fileName: "例题.typ", detail: "总复习/例题.typ" };
  const appendix = { key: "second", title: "总复习附录", fileName: "附录.typ", detail: "甲/附录.typ" };
  const exact = { key: "third", title: "总复习", fileName: "第一册.typ", detail: "甲/第一册.typ" };
  const exactFile = { key: "fourth", title: "复习资料", fileName: "总复习.typ", detail: "乙/总复习.typ" };
  const items = [folder, appendix, exact, exactFile];
  assert.deepEqual(rankQuickOpen(items, " 总复习 ", [folder.key]), [exact, exactFile, appendix, folder]);
  assert.deepEqual(rankQuickOpen(items, "总复习.TYP", []), [exactFile]);
  assert.deepEqual(matchEveryday(items, "总复习"), items);
});

test("Quick Open prioritizes known recent visits when empty, but keeps duplicate titles and path narrowing", () => {
  const a = { key: "a", title: "同名", fileName: "笔记.typ", detail: "甲/笔记.typ" };
  const b = { key: "b", title: "同名", fileName: "笔记.typ", detail: "乙/笔记.typ" };
  const c = { key: "c", title: "余下项", fileName: "其他.typ", detail: "丙/其他.typ" };
  const items = [a, b, c];
  assert.deepEqual(rankQuickOpen(items, "  ", ["closed", c.key, b.key]), [c, b, a]);
  assert.deepEqual(rankQuickOpen(items, "同名", [b.key]), [a, b]);
  assert.deepEqual(rankQuickOpen(items, "同名 乙", []), [b]);
  assert.deepEqual(rankQuickOpen(items, "不存在", []), []);
  assert.deepEqual(items, [a, b, c]);
});

test("Quick Open ignores Latin accents and separators only when ranking a match", () => {
  const path = { key: "path", title: "Appendix", detail: "Café/Files/Appendix.typ" };
  const inner = { key: "inner", title: "Archived café reference files", detail: "Archive.typ" };
  const folded = { key: "folded", title: "Cafe\u0301—Files", fileName: "Café—Files.typ", detail: "Café—Files.typ" };
  const exact = { key: "exact", title: "Cafe Files", detail: "Cafe Files" };
  const items = [path, inner, folded, exact];
  assert.deepEqual(rankQuickOpen(items, "cafe files", []), [exact, folded, inner, path]);
  assert.deepEqual(rankQuickOpen(items, "CAFÉ—FILES", []), [folded, exact, inner, path]);
  assert.deepEqual(rankQuickOpen([exact, folded], "CAFÉ—FILES", []), [folded, exact]);
  assert.deepEqual(rankQuickOpen(items, "cafe files.TYP", []), [folded]);
  assert.deepEqual(matchEveryday([{ title: "Café—Files", detail: "Notes" }], "cafe"), []);
  assert.equal(folded.title, "Cafe\u0301—Files");
});

test("Quick Open prioritizes successive word starts and accepts Unicode compatibility ligatures", () => {
  const incidental = { key: "incidental", title: "Staging", detail: "Archive/Staging" };
  const spaced = { key: "spaced", title: "Tag—Index", detail: "Tag—Index" };
  const ligature = { key: "ligature", title: "Oﬃce notes", detail: "Oﬃce notes" };
  const indic = { key: "indic", title: "किताब", detail: "किताब" };
  const items = [incidental, spaced, ligature, indic];
  assert.deepEqual(rankQuickOpen(items, "tag in", []), [spaced, incidental]);
  assert.deepEqual(rankQuickOpen(items, "office", []), [ligature]);
  assert.deepEqual(rankQuickOpen(items, "कताब", []), []);
  assert.deepEqual(rankQuickOpen(items, "?", []), []);
  assert.deepEqual(rankQuickOpen(items, "  ", [ligature.key]), [ligature, incidental, spaced, indic]);
});

test("Quick Open reuses the dialog index and rereads changing details only for fallback", () => {
  let detail = "Archive/Old scope.typ";
  let reads = 0;
  const note = { key: "note", title: "Réunion", detail: () => { reads++; return detail; } };
  const preferred = { key: "preferred", title: "Preferred", detail: "" };
  const rank = prepareQuickOpen([note, preferred], [preferred.key]);
  assert.deepEqual(rank(""), [preferred, note]);
  assert.deepEqual(rank("reunion"), [note]);
  assert.equal(reads, 0);
  assert.deepEqual(rank("old scope"), [note]);
  detail = "Archive/New scope.typ";
  assert.deepEqual(rank("old scope"), []);
  assert.deepEqual(rank("new scope"), [note]);
  assert.equal(reads, 3);
});
