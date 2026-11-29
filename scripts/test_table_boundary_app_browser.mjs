// Verify the actual workspace places author links around a live table surface.
// Core's render tree and source map are fixtures, not compiler evidence.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { createServer } from "../app/node_modules/vite/dist/node/index.js";
import { workspaceMode } from "./_workspace_browser.mjs";

const { chromium } = createRequire(import.meta.url)(process.env.WEFTEXT_PLAYWRIGHT_MODULE || "playwright");
const root = fileURLToPath(new URL("../app/", import.meta.url));
const vite = await createServer({ root, configFile: false, server: { host: "127.0.0.1", port: 0, hmr: false } });
await vite.listen();
const browser = await chromium.launch({ executablePath: process.env.WEFTEXT_BROWSER_EXECUTABLE, headless: true });
try {
  const page = await browser.newPage({ locale: "zh-CN", viewport: { width: 960, height: 760 } });
  page.setDefaultTimeout(12000);
  const errors = [], mutations = [];
  page.on("pageerror", error => errors.push(error.message));
  const nativeTable = "#table(columns: 2, [甲], [乙])";
  const source = '#link("https://example.test/before")[前一链接]\n\n' + nativeTable +
      '\n\n#link("https://example.test/after")[后一链接]\n';
  const sourceHash = createHash("sha256").update(source).digest("hex");
  const doc = { sessionId: "table-fixture", viewInputId: "first-input", path: "/tmp/fixture/table.typ", root: "/tmp/fixture",
    workspaceId: "synthetic-workspace", nodeId: "synthetic-node", kind: "managed", source, baseId: sourceHash };
  const inventory = { root: doc.root, status: "ready", workspaceId: doc.workspaceId, entries: [], warnings: [], complete: true };
  const range = raw => {
    const utf16From = source.indexOf(raw), utf16To = utf16From + raw.length;
    assert.ok(utf16From >= 0 && source.lastIndexOf(raw) === utf16From);
    return { from: Buffer.byteLength(source.slice(0, utf16From)), to: Buffer.byteLength(source.slice(0, utf16To)),
      utf16From, utf16To, raw, writable: true };
  };
  const literalRegions = ["甲", "乙"].map(text => ({ range: range(text), text, role: "tableCell", paragraphBreaks: [] }));
  const cells = literalRegions.map(item => item.range);
  const tableRange = range(nativeTable);
  const structures = [{ kind: "table", range: tableRange, body: null, level: null, levelWritable: false, levelReason: null,
    label: null, language: null, runIn: false, table: { columns: 2, rows: 1, cells, gridWritable: true, topologyWritable: true,
      logicalCells: cells.map((body, column) => ({ row: 0, column, rowspan: 1, colspan: 1, body, range: body, header: false })),
      unavailableReason: null, headerRows: 0, headerColumns: 0 } }];
  const element = (key, tag, children, attrs = {}, origin = null) =>
    ({ key, kind: "element", tag, text: null, children, attrs, origin, writable: false });
  const text = (key, value) => ({ key, kind: "text", tag: null, text: value, children: [], attrs: {}, writable: false, origin: null });
  const link = (id, name) => element(id + "-paragraph", "p", [
    element(id, "a", [text(id + "-text", name)], { href: "https://example.test/" + id }),
  ]);
  const tree = element("document", "div", [
    link("before", "前一链接"),
    element("fixture-table", "table", [element("row", "tr", [
      element("first-cell", "td", [text("first-value", "甲")]), element("last-cell", "td", [text("last-value", "乙")]),
    ])], {}, { ...tableRange, path: doc.path, syntaxKind: "FuncCall", isMain: true }),
    link("after", "后一链接"),
  ]);
  const absent = { status: "absent", text: null, range: null, construct: null, encoding: null };
  const map = { sourceHash, syntaxValid: true, structures, literalRegions, title: absent, subtitle: absent,
    bodyInsertion: null, unavailableReason: null, notes: { sourceHash, syntaxValid: true, entries: [] },
    headingNumbering: { sourceHash, settings: null, editable: true, frozenEndnotesRequired: false, reason: null }, bodyBlocks: [] };
  await page.route("**/api/**", async route => {
    const path = new URL(route.request().url()).pathname, body = route.request().postDataJSON() ?? {};
    if (path === "/api/save" || path === "/api/edit" || path === "/api/draft" && body.source !== undefined && body.source !== source)
      mutations.push(path);
    const fixtures = {
      "/api/bootstrap": { inventory, initialDocument: doc, recoveries: [] },
      "/api/library/open": inventory,
      "/api/render": { ok: true, html: "", tree, diagnostics: [], dependencies: [], fontFamilies: [], compilerVersion: "fixture",
        serial: body.serial, source: body.source, sourceInfo: { syntaxValid: true, identityStatus: "accepted", types: [], headings: [], links: [], syntaxTokens: [] } },
      "/api/editor-map": { ...map, serial: body.serial },
      "/api/query/embedded/discover": { serial: body.serial, source: body.source, sourceHash, syntaxValid: true, occurrences: [] },
      "/api/knowledge/read": { annotations: [], annotationStatus: "valid", warnings: [], errors: [] },
      "/api/draft": { ok: true, inputRevision: body.inputRevision, evidence: "savedView" },
    };
    return route.fulfill(path in fixtures ? { json: fixtures[path] } : { status: 404, json: {} });
  });
  await page.goto("http://127.0.0.1:" + vite.httpServer.address().port);
  await workspaceMode(page, "可视编辑");
  const grid = page.getByRole("grid").first(), ready = () => page.locator(".writing-table-tools[aria-busy=false]").first().waitFor();
  const after = page.getByRole("link", { name: "后一链接", exact: true });
  const before = page.getByRole("link", { name: "前一链接", exact: true });
  await grid.waitFor();
  await before.waitFor();
  await after.waitFor();
  await grid.focus();
  await page.keyboard.press("Tab");
  await ready();
  assert.equal(await grid.getByRole("gridcell").last().getAttribute("aria-selected"), "true");
  await page.keyboard.press("Tab");
  await ready();
  assert.equal(await after.evaluate(el => el === document.activeElement), true);
  await grid.focus();
  await page.keyboard.press("Shift+Tab");
  await ready();
  await page.keyboard.press("Enter");
  await ready();
  const firstInput = page.getByRole("textbox", { name: "第 1 行第 1 列文字", exact: true });
  assert.equal(await firstInput.evaluate(el => el === document.activeElement), true);
  await page.keyboard.press("Shift+Tab");
  await ready();
  assert.equal(await before.evaluate(el => el === document.activeElement), true);
  assert.deepEqual(mutations, []);
  assert.deepEqual(errors, []);
  console.log("Mounted visual editing: Tab and Shift+Tab landed on the adjacent document links.");
} finally {
  await browser.close();
  await vite.close();
}
