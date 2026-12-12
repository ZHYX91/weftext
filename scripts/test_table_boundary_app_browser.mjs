// Verify table focus and composition through the actual local workspace.
// Core's render tree and source map are fixtures, not compiler evidence.
import { chromium } from "./_browser_runtime.mjs";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { createServer } from "../app/node_modules/vite/dist/node/index.js";
import { workspaceMode } from "./_workspace_browser.mjs";

const root = fileURLToPath(new URL("../app/", import.meta.url));
const vite = await createServer({ root, configFile: false, server: { host: "127.0.0.1", port: 0, hmr: false } });
await vite.listen();
const browser = await chromium.launch({ executablePath: process.env.WEFTEXT_BROWSER_EXECUTABLE, headless: true });
try {
  const page = await browser.newPage({ locale: "zh-CN", viewport: { width: 960, height: 760 } });
  page.setDefaultTimeout(12000);
  const errors = [], mutations = [], edits = [];
  page.on("pageerror", error => errors.push(error.message));
  const nativeTable = "#table(columns: 3, [甲], table.cell(colspan: 2)[乙])";
  const editableTarget = "https://example.test/editable", plainTarget = "https://example.test/plain";
  const links = `#link("${editableTarget}")[可写标签] #link("${plainTarget}")[普通链接]`;
  const linkTable = `#table(columns: 1, [${links}])`;
  const source = '#link("https://example.test/before")[前一链接]\n\n' + nativeTable +
      '\n\n#link("https://example.test/after")[后一链接]\n\n' + linkTable + '\n';
  const committedText = "乙合成", committedSource = source.replace("[乙]", "[" + committedText + "]");
  const hash = source => createHash("sha256").update(source).digest("hex");
  const sourceHash = hash(source);
  const doc = { sessionId: "table-fixture", viewInputId: "first-input", path: "/tmp/fixture/table.typ", root: "/tmp/fixture",
    workspaceId: "synthetic-workspace", nodeId: "synthetic-node", kind: "managed", source, baseId: sourceHash };
  const inventory = { root: doc.root, status: "ready", workspaceId: doc.workspaceId, entries: [], warnings: [], complete: true };
  const range = (currentSource, raw) => {
    const utf16From = currentSource.indexOf(raw), utf16To = utf16From + raw.length;
    assert.ok(utf16From >= 0 && currentSource.lastIndexOf(raw) === utf16From);
    return { from: Buffer.byteLength(currentSource.slice(0, utf16From)), to: Buffer.byteLength(currentSource.slice(0, utf16To)),
      utf16From, utf16To, raw, writable: true };
  };
  const element = (key, tag, children, attrs = {}, origin = null) =>
    ({ key, kind: "element", tag, text: null, children, attrs, origin, writable: false });
  const text = (key, value) => ({ key, kind: "text", tag: null, text: value, children: [], attrs: {}, writable: false, origin: null });
  const link = (id, name) => element(id + "-paragraph", "p", [
    element(id, "a", [text(id + "-text", name)], { href: "https://example.test/" + id }),
  ]);
  const absent = { status: "absent", text: null, range: null, construct: null, encoding: null };
  function projection(currentSource) {
    const mergedText = currentSource === committedSource ? committedText : "乙";
    const sourceHash = hash(currentSource), tableRange = range(currentSource, nativeTable.replace("[乙]", "[" + mergedText + "]"));
    const literalRegions = ["甲", mergedText].map(text => ({ range: range(currentSource, text), text, role: "tableCell", paragraphBreaks: [] }));
    const cells = literalRegions.map(item => item.range);
    const structures = [{ kind: "table", range: tableRange, body: null, level: null, levelWritable: false, levelReason: null,
      label: null, language: null, runIn: false, table: { columns: 3, rows: 1, cells, gridWritable: true, topologyWritable: true,
        logicalCells: cells.map((body, column) => ({ row: 0, column, rowspan: 1, colspan: column + 1, body, range: body, header: false })),
        unavailableReason: null, headerRows: 0, headerColumns: 0 } }];
    const label = range(currentSource, "可写标签"), body = range(currentSource, links);
    const tableOrigin = { ...range(currentSource, linkTable), path: doc.path, syntaxKind: "FuncCall", isMain: true };
    literalRegions.push({ range: label, text: label.raw, role: "body", paragraphBreaks: [] });
    structures.push({ ...structures[0], range: range(currentSource, linkTable),
      table: { ...structures[0].table, columns: 1, cells: [body],
        logicalCells: [{ row: 0, column: 0, rowspan: 1, colspan: 1, body, range: body, header: false }] } });
    const tree = element("document", "div", [
      link("before", "前一链接"),
      element("fixture-table", "table", [element("row", "tr", [
        element("first-cell", "td", [text("first-value", "甲")]),
        element("last-cell", "td", [text("last-value", mergedText)], { colspan: "2" }),
      ])], {}, { ...tableRange, path: doc.path, syntaxKind: "FuncCall", isMain: true }),
      link("after", "后一链接"),
      // One native row may carry exactly the same table origin as its parent.
      element("link-table", "table", [element("link-row", "tr", [
        element("link-cell", "td", [
          element("editable", "a", [{ ...text("editable-text", label.raw), writable: true,
            origin: { ...label, path: doc.path, syntaxKind: "Text", isMain: true } }], { href: editableTarget }),
          element("plain", "a", [text("plain-text", "普通链接")], { href: plainTarget }),
        ]),
      ], {}, tableOrigin)], {}, tableOrigin),
    ]);
    const map = { sourceHash, syntaxValid: true, structures, literalRegions, title: absent, subtitle: absent,
      bodyInsertion: null, unavailableReason: null, notes: { sourceHash, syntaxValid: true, entries: [] },
      headingNumbering: { sourceHash, settings: null, editable: true, frozenEndnotesRequired: false, reason: null }, bodyBlocks: [] };
    return { map, tree };
  }
  const editGate = Promise.withResolvers(), resolved = [];
  await page.route("**/api/**", async route => {
    const path = new URL(route.request().url()).pathname, body = route.request().postDataJSON() ?? {};
    if (path === "/api/link/resolve") {
      resolved.push(body.target);
      return route.fulfill({ json: { externalUrl: body.target } });
    }
    if (path === "/api/save" || path === "/api/edit" || path === "/api/draft" && body.source !== undefined && body.source !== source)
      mutations.push(path);
    if (path === "/api/edit") {
      edits.push(body);
      await editGate.promise;
      const { from, to, utf16From, utf16To, raw } = range(source, "乙");
      const { map } = projection(committedSource), caret = utf16From + committedText.length;
      return route.fulfill({ json: { source: committedSource, sourceHash: map.sourceHash, map,
        patches: [{ from, to, utf16From, utf16To, expected: raw, insert: committedText }], selection: { from: caret, to: caret } } });
    }
    const { map, tree } = projection(body.source === committedSource ? committedSource : source);
    const fixtures = {
      "/api/bootstrap": { inventory, initialDocument: doc, recoveries: [] },
      "/api/library/open": inventory,
      "/api/render": { ok: true, html: "", tree, diagnostics: [], dependencies: [], fontFamilies: [], compilerVersion: "fixture",
        serial: body.serial, source: body.source, sourceInfo: { syntaxValid: true, identityStatus: "accepted", types: [], headings: [], links: [], syntaxTokens: [] } },
      "/api/editor-map": { ...map, serial: body.serial },
      "/api/query/embedded/discover": { serial: body.serial, source: body.source, sourceHash: map.sourceHash, syntaxValid: true, occurrences: [] },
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
  const linkCell = page.getByRole("grid").nth(1).getByRole("gridcell");
  const opener = linkCell.getByRole("button", { name: "打开 " + editableTarget, exact: true });
  const plain = linkCell.getByRole("link", { name: "普通链接", exact: true });
  await opener.waitFor();
  assert.equal(await linkCell.locator("textarea").count(), 0);
  assert.ok((await linkCell.textContent()).includes("可写标签"));
  const prompt = page.locator("dialog[open]");
  for (const [control, target] of [[opener, editableTarget], [plain, plainTarget]]) {
    await control.press("Enter");
    assert.equal(await prompt.locator("a").getAttribute("href"), target);
    await prompt.getByRole("button", { name: "取消", exact: true }).click();
  }
  assert.deepEqual(resolved, [editableTarget, plainTarget]);
  const oldOpener = await opener.elementHandle();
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

  const cdp = await page.context().newCDPSession(page);
  const editor = page.locator(".source-host .cm-content");
  const editorSource = () => editor.evaluate(content => content.cmTile.root.view.state.doc.toString());
  const merged = grid.locator('[role="gridcell"][colspan="2"]');
  async function preedit() {
    await merged.locator(".table-cell-display").click();
    const input = merged.getByRole("textbox");
    await input.press("End");
    // CDP changes Chromium's real input value through its editing engine.
    await cdp.send("Input.imeSetComposition", { text: "he", selectionStart: 2, selectionEnd: 2 });
    assert.equal(await input.inputValue(), "乙he");
    return input;
  }
  await preedit();
  await oldOpener.evaluate(node => node.click());
  assert.equal(await prompt.count(), 0, "an active preedit cannot navigate from the grid");
  const request = page.waitForRequest(request => new URL(request.url()).pathname === "/api/edit");
  try {
    await cdp.send("Input.insertText", { text: "合成" });
    const body = (await request).postDataJSON();
    assert.equal(body.source, source);
    assert.deepEqual(body.intent, { kind: "replaceLiteral", range: range(source, "乙"), text: committedText });
    await workspaceMode(page, "源码");
    assert.equal(await grid.isVisible(), true, "visual editor must survive an outstanding native edit");
    assert.equal(await editor.count(), 0, "source mode may mount only after edit settlement");
  } finally {
    editGate.resolve();
  }
  assert.equal(await editorSource(), committedSource);
  await oldOpener.evaluate(node => node.click());
  await editor.press("ControlOrMeta+z");
  assert.equal(await editorSource(), source);

  await workspaceMode(page, "可视编辑");
  const cancelled = await preedit();
  await cdp.send("Input.imeSetComposition", { text: "", selectionStart: 0, selectionEnd: 0 });
  assert.equal(await cancelled.inputValue(), "乙");
  await workspaceMode(page, "源码");
  assert.equal(await editorSource(), source);
  assert.equal(edits.length, 1, "cancelled preedit must create no native edit request");
  await editor.press("ControlOrMeta+Shift+KeyZ");
  assert.equal(await editorSource(), committedSource, "cancelled preedit must preserve the previous redo");
  assert.deepEqual(resolved, [editableTarget, plainTarget], "busy or retired grid links must not navigate");

  assert.deepEqual(errors, []);
  console.log("Mounted visual editing: adjacent link focus and merged-cell composition settlement passed in Chromium.");
} finally {
  await browser.close();
  await vite.close();
}
