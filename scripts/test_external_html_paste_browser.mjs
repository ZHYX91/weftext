import { workspaceCommand, workspaceMode } from './_workspace_browser.mjs';
import { spawnServe, serveReady, stopServe, stringifyServeJson } from './_cli_serve.mjs';
import { createdDocument } from './_creation_result.mjs';
// External browser HTML producer: native copy and trusted default paste, without
// manufactured ClipboardEvent/DataTransfer or replaying HTML into the clipboard.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const dev = process.argv.includes('--dev'), hosted = process.argv.includes('--hosted');
assert.equal(process.argv.length, 4 + Number(dev) + Number(hosted), 'Usage: node scripts/test_external_html_paste_browser.mjs EXE NEW_OUTPUT [--dev] [--hosted]');
const exe = path.resolve(process.argv[2]), out = path.resolve(process.argv[3]);
await mkdir(out, { recursive: false });
const { chromium } = createRequire(import.meta.url)(process.env.WEFTEXT_PLAYWRIGHT_MODULE || 'playwright');
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const result = { exe, sha256: sha(await readFile(exe)), version: execFileSync(exe, ['--version'], { windowsHide: true }).toString().trim(), frontend: dev ? 'current Vite frontend with stated backend' : 'embedded candidate', cases: [], pageErrors: [], completed: false, limits: ['A separate HTML page in real headless Chrome is the external producer; this does not establish Word/Excel clipboard producers, OS IME or full AT.'] };
const root = path.join(out, 'library'), data = path.join(out, 'state');
const hostedToken = randomUUID(), adminToken = randomUUID();
result.client = hosted ? 'controlled hosted writer' : 'local owner';
let child, browser, page, vite, base, token, stderr = '';
async function start(args = [], server = false) {
  child = spawnServe(exe, ['--data-dir', data, ...args], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  let stdout = ''; child.stdout.on('data', bytes => stdout += bytes); child.stderr.on('data', bytes => stderr += bytes);
  const deadline = Date.now() + 30000;
  while (Date.now() < deadline) {
    const match = serveReady(child);
    if (match) { base = match.base; token = match.token; return; }
    if (child.exitCode !== null) throw new Error(stderr);
    await new Promise(resolve => setTimeout(resolve, 80));
  }
  throw new Error('Owned server startup timeout');
}
async function stop() { await stopServe(child); }
async function api(route, body) { const reply = await fetch(base + route, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Weftext-Token': token }, body: JSON.stringify(body) }), value = await reply.json(); assert.equal(reply.status, 200, route + ': ' + JSON.stringify(value)); return value; }
const click = label => page.getByRole('button', { name: label, exact: true }).click();
const mode = label => workspaceMode(page, hosted ? label === '源码' ? 'V01 源码' : 'V04 可视写作' : label);
const sourceSelector = hosted ? '#source .cm-content' : '.source-host .cm-content';
const surface = () => page.locator('.writing-table-surface').first();
async function source() { return page.locator(sourceSelector).evaluate(element => { const view = element.cmTile?.root?.view; if (view?.contentDOM !== element) throw new Error('Actual source editor unavailable'); return view.state.doc.toString(); }); }
async function verifySource(expected) { await mode('源码'); await page.waitForFunction(({ expected, selector }) => { const element = document.querySelector(selector), view = element?.cmTile?.root?.view; return view?.contentDOM === element && view.state.doc.toString() === expected; }, { expected, selector: sourceSelector }); }
async function target() {
  await mode('可视编辑'); await surface().locator('.writing-table-tools[aria-busy="false"]').waitFor();
  await surface().locator('[data-cell-row="1"][data-cell-column="0"] .table-cell-display').click();
  await surface().getByLabel('第 2 行第 1 列文字', { exact: true }).press('Escape');
  await surface().getByRole('grid').focus();
}
try {
  await start(); await api('/api/library/create', { path: root, operationId: randomUUID() });
  const doc = createdDocument(await api('/api/note/create', { root, parent: root, name: 'External Paste', operationId: randomUUID() }));
  const initial = doc.source + '\n表前保留。\n\n#table(columns: 3, [头甲], [头乙], [头丙], [旧甲], [旧乙], [右边保留], [旧丙], [旧丁], [末格保留])\n\n表后保留。\n';
  await api('/api/save', { sessionId: doc.sessionId, baseId: doc.baseId, source: initial, operationId: randomUUID() }); await stop();
  if (hosted) {
    const config = { deployment: 'external-paste', bind: '127.0.0.1:0', root, adminTokenSha256: sha(adminToken), files: { table: { path: path.relative(root, doc.path).replaceAll('\\', '/'), title: '外部粘贴文档', editable: true } }, users: { writer: { enabled: true, tokenSha256: sha(hostedToken), grants: { table: { read: true, write: true } } } } };
    const configPath = path.join(out, 'server.json'); await writeFile(configPath, JSON.stringify(config)); await start(['--server-config', configPath], true);
  } else await start(['--open', doc.path, '--root', root]);
  let frontend = base;
  if (dev) {
    const app = path.resolve(import.meta.dirname, '../app'), { createServer } = await import(pathToFileURL(path.join(app, 'node_modules/vite/dist/node/index.js')).href);
    const proxy = { target: base, changeOrigin: true, configure(instance) { instance.on('proxyReq', (request, incoming) => { if (incoming.headers.origin) request.setHeader('Origin', base); }); } };
    vite = await createServer({ root: app, configFile: false, server: { host: '127.0.0.1', port: 0, hmr: false, watch: { ignored: ['**/*'] }, proxy: { '/api': proxy, '/fonts': proxy } } });
    await vite.listen(); frontend = 'http://127.0.0.1:' + vite.httpServer.address().port;
  }
  browser = await chromium.launch({ channel: 'chrome', headless: true }); result.browser = browser.version();
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, permissions: ['clipboard-read', 'clipboard-write'] });
  page = await context.newPage(); page.setDefaultTimeout(30000); page.on('pageerror', error => result.pageErrors.push(String(error)));
  await page.goto(frontend + (hosted ? '/hosted.html' : '/#token=' + token));
  if (hosted) { await page.getByLabel('访问凭据', { exact: true }).fill(hostedToken); await click('连接'); await page.getByRole('button', { name: '外部粘贴文档', exact: true }).waitFor(); await page.waitForLoadState('networkidle'); await click('外部粘贴文档'); await page.locator('#source .cm-content[contenteditable=true]').waitFor(); }
  await verifySource(initial);
  if (dev) {
    const envelope = await page.evaluate(async () => {
      const { parseHTMLTable } = await import('/src/table-clipboard.ts');
      const table = '<table><tr><td>甲<br>乙</td></tr></table>';
      const text = html => { const parsed = parseHTMLTable(html); return { text: parsed.cells[0].text, losses: parsed.losses.length }; };
      const accepted = [
        text(table),
        text(' <!--StartFragment--><div><span>' + table + '</span></div><!--EndFragment--> '),
        text(table + '<br class="Apple-interchange-newline">'),
        text('<html><head><meta name="Generator" content="Microsoft Excel"><style>td {color: red}</style></head><body><!--StartFragment-->' + table + '<!--EndFragment--></body></html>'),
        text('<div class="WordSection1" style="page: WordSection1">' + table + '</div>'),
      ];
      const mixed = [
        '<br>' + table + '<hr>',
        '<br class="Apple-interchange-newline">' + table,
        table + '<br class="Apple-interchange-newline" id="extra">',
        '<ol><li></li></ol>' + table,
        '&nbsp;' + table,
        '<div><div>' + table + '</div><meter value="0.5"></meter></div>',
        '<blockquote>' + table + '</blockquote>',
        '<div role="note">' + table + '</div>',
        '<div style="display: list-item">' + table + '</div>',
        '<div style="content: \'extra\'">' + table + '</div>',
      ];
      return { accepted, refused: mixed.map(html => {
        try { parseHTMLTable(html); return ''; }
        catch (error) { return error.message; }
      }) };
    });
    assert.deepEqual(envelope.accepted, [0, 0, 0, 1, 1].map(losses => ({ text: '甲\n乙', losses })));
    for (const reason of envelope.refused) assert.match(reason, /请只复制表格范围/);
    result.cases.push('The inert parser preserves solitary tables, formatting notices and line breaks without accepting visible siblings or semantic wrappers.');
    const headers = await page.evaluate(async () => {
      const { parseHTMLTable } = await import('/src/table-clipboard.ts');
      const parse = contents => parseHTMLTable('<table>' + contents + '</table>');
      const cells = contents => parse(contents).cells.map(({ row, header, rowspan, colspan }) => [row, header, rowspan, colspan]);
      const body = '<tbody><tr><td>甲</td><td>乙</td></tr></tbody>';
      const header = '<tr><th scope="COL">行属</th><th>值</th></tr>';
      const admit = [
        cells(body),
        cells('<thead>' + header + '</thead>' + body),
        cells('<tbody>' + header + '<tr><td>甲</td><td>乙</td></tr></tbody>'),
        cells('<thead><tr><th colspan="2">小计</th></tr>' + header + '</thead>' + body),
        cells('<thead><tr><td colspan="2">说明</td></tr></thead>' + body),
      ];
      const refuse = [
        '<tr><th scope="row">成因</th><td>甲</td></tr>',
        '<thead><tr><th>成因</th><td>值</td></tr></thead>' + body,
        '<thead>' + header + '<tr><td>组内数据</td><td>值</td></tr></thead>' + body,
        body + '<tbody>' + header + '</tbody>',
        '<tbody>' + header + '</tbody><tbody>' + header + '</tbody>' + body,
        '<colgroup span="2"></colgroup><thead><tr><th scope="colgroup" colspan="2">组</th></tr>' + header + '</thead>' + body,
        '<thead>' + header + '</thead><tbody><tr><td headers="id">关联</td><td>值</td></tr></tbody>',
        '<thead><tr><th abbr="短名" colspan="2">完整名称</th></tr></thead>' + body,
      ];
      const reason = html => { try { parse(html); return ''; } catch (error) { return error.message; } };
      return {
        admit, refuse:refuse.map(reason),
        crossed:reason('<thead><tr><th rowspan="2">跨行组</th></tr></thead><tbody><tr><td>数据</td></tr></tbody>'),
        dataOnlyHeadLoss:parse('<thead><tr><td colspan="2">说明</td></tr></thead>' + body).losses.length,
      };
    });
    const ordinary = [0, false, 1, 1], head = [0, true, 1, 1], value = [1, false, 1, 1];
    assert.deepEqual(headers.admit, [
      [ordinary, ordinary], [head, head, value, value], [head, head, value, value],
      [[0, true, 1, 2], [1, true, 1, 1], [1, true, 1, 1], [2, false, 1, 1], [2, false, 1, 1]],
      [[0, false, 1, 2], value, value],
    ]);
    for (const reason of headers.refuse) assert.match(reason, /表头无法按原结构/);
    assert.match(headers.crossed, /跨格范围无效/);
    assert.equal(headers.dataOnlyHeadLoss, 1);
    result.cases.push('The parser preserves complete leading column headings and ordinary data, and refuses mixed, later, cross-group or explicitly related headers.');
  }
  await page.evaluate(() => { window.__externalPasteEvents = []; document.addEventListener('paste', event => window.__externalPasteEvents.push({ trusted: event.isTrusted, types: [...event.clipboardData.types], html: event.clipboardData.getData('text/html'), text: event.clipboardData.getData('text/plain') }), true); });
  const producer = await context.newPage();
  await producer.goto('data:text/html;charset=utf-8,' + encodeURIComponent('<!doctype html><meta charset="utf-8"><title>Owned external HTML table</title><div id="mixed"><br><table id="external"><tr><td colspan="2">外部甲<br>外部乙</td></tr><tr><td>重复</td><td></td></tr></table><hr></div>'));
  await producer.evaluate(() => { const range = document.createRange(); range.selectNode(document.querySelector('table')); const selection = getSelection(); selection.removeAllRanges(); selection.addRange(range); window.__copyEvents = []; document.addEventListener('copy', event => window.__copyEvents.push({ trusted: event.isTrusted }), true); });
  await producer.keyboard.press('Control+c');
  result.producer = { url: producer.url(), copyEvents: await producer.evaluate(() => window.__copyEvents) };
  assert.equal(result.producer.copyEvents.length, 1); assert.equal(result.producer.copyEvents[0].trusted, true);
  await page.bringToFront(); await target(); await surface().getByRole('grid').press('Control+v');
  let dialog = page.getByRole('dialog', { name: '粘贴表格范围', exact: true }); await dialog.waitFor();
  await dialog.getByRole('button', { name: '取消', exact: true }).click(); await verifySource(initial); assert.equal(await readFile(doc.path, 'utf8'), initial);
  result.cases.push('Native external HTML copy and trusted paste preview can be canceled without changing Draft or disk.');
  await target(); await surface().getByRole('grid').press('Control+v'); dialog = page.getByRole('dialog', { name: '粘贴表格范围', exact: true }); await dialog.waitFor();
  await dialog.getByRole('button', { name: '粘贴', exact: true }).click();
  await surface().locator('[data-cell-row="1"][data-cell-column="0"][colspan="2"]').waitFor();
  result.pastedCells = await surface().locator('[data-cell-row][data-cell-column]').evaluateAll(cells => cells.map(cell => ({ row: Number(cell.dataset.cellRow), column: Number(cell.dataset.cellColumn), rowspan: cell.rowSpan, colspan: cell.colSpan, text: cell.querySelector('textarea')?.value })));
  assert.deepEqual(result.pastedCells, [
    { row: 0, column: 0, rowspan: 1, colspan: 1, text: '头甲' }, { row: 0, column: 1, rowspan: 1, colspan: 1, text: '头乙' }, { row: 0, column: 2, rowspan: 1, colspan: 1, text: '头丙' },
    { row: 1, column: 0, rowspan: 1, colspan: 2, text: '外部甲\n外部乙' }, { row: 1, column: 2, rowspan: 1, colspan: 1, text: '右边保留' },
    { row: 2, column: 0, rowspan: 1, colspan: 1, text: '重复' }, { row: 2, column: 1, rowspan: 1, colspan: 1, text: '' }, { row: 2, column: 2, rowspan: 1, colspan: 1, text: '末格保留' },
  ]);
  await mode('源码'); const pasted = await source();
  for (const text of ['外部甲', '外部乙', '重复', '右边保留', '末格保留', '表前保留', '表后保留']) assert.ok(pasted.includes(text), text);
  for (const text of ['旧甲', '旧乙', '旧丙', '旧丁']) assert.ok(!pasted.includes(text), text);
  assert.equal(await readFile(doc.path, 'utf8'), initial);
  await page.locator(sourceSelector).press('Control+z'); await verifySource(initial);
  await page.locator(sourceSelector).press('Control+Shift+Z'); await verifySource(pasted);
  result.cases.push('One native paste preserves merged cells, line breaks, empty values and untouched cells; one Undo/Redo restores the exact Draft.');
  await producer.bringToFront();
  await producer.evaluate(() => { const range = document.createRange(); range.selectNode(document.querySelector('#mixed')); const selection = getSelection(); selection.removeAllRanges(); selection.addRange(range); });
  await producer.keyboard.press('Control+c');
  await page.bringToFront(); await target(); await surface().getByRole('grid').press('Control+v');
  await surface().getByRole('alert').filter({ hasText: '请只复制表格范围' }).waitFor();
  assert.equal(await page.getByRole('dialog', { name: '粘贴表格范围', exact: true }).count(), 0);
  await verifySource(pasted);
  await page.locator(sourceSelector).press('Control+End');
  await mode('可视编辑');
  await workspaceCommand(page, 'insert', '插入剪贴板表格');
  const insert = page.getByRole('dialog', { name: '插入剪贴板表格', exact: true });
  const input = insert.getByLabel('待插入的表格输入', { exact: true });
  await input.press('Control+v');
  await insert.getByText('请只复制表格范围', { exact: false }).waitFor();
  const captured = await input.inputValue();
  assert.match(captured, /<br[\s/>]/i); assert.match(captured, /<hr[\s/>]/i);
  await insert.getByRole('button', { name: '插入表格', exact: true }).click();
  await insert.getByText('请先修正表格输入', { exact: false }).waitFor();
  assert.equal(await input.inputValue(), captured);
  await insert.getByRole('button', { name: '取消', exact: true }).click();
  await verifySource(pasted);
  await page.locator(sourceSelector).press('Control+z'); await verifySource(initial);
  result.cases.push('Both table entry points refuse the same real mixed clipboard; the insertion dialog retains the entire original HTML and the Draft and its Undo remain unchanged.');
  result.pasteEvents = await page.evaluate(() => window.__externalPasteEvents);
  assert.equal(result.pasteEvents.length, 4);
  for (const event of result.pasteEvents) { assert.equal(event.trusted, true); assert.ok(event.types.includes('text/html')); assert.match(event.html, /colspan="2"/); assert.match(event.html, /外部甲/); }
  for (const event of result.pasteEvents.slice(2)) assert.match(event.html, /<hr[\s/>]/i);

  async function copyTable(html) {
    await producer.bringToFront();
    await producer.goto('data:text/html;charset=utf-8,' + encodeURIComponent('<!doctype html><meta charset="utf-8">' + html));
    await producer.evaluate(() => {
      const range = document.createRange(), selection = getSelection();
      range.selectNode(document.querySelector('table')); selection.removeAllRanges(); selection.addRange(range);
    });
    await producer.keyboard.press('Control+c');
    await page.bringToFront();
  }
  async function pasteIntoBody() {
    await page.locator(sourceSelector).press('Control+End');
    await mode('可视编辑');
    await surface().locator('.writing-table-tools[aria-busy="false"]').waitFor();
    await workspaceCommand(page, 'insert', '插入剪贴板表格');
    await input.press('Control+v');
  }
  await copyTable('<table><thead><tr><th scope="col">验列甲</th><th scope="col">验列乙</th></tr></thead><tbody><tr><td>数甲</td><td>数乙</td></tr></tbody></table>');
  await target(); await surface().getByRole('grid').press('Control+v');
  await dialog.waitFor();
  assert.deepEqual(await dialog.locator('table th').allTextContents(), ['验列甲', '验列乙']);
  assert.deepEqual(await dialog.locator('table td').allTextContents(), ['数甲', '数乙']);
  await dialog.getByRole('button', { name: '粘贴', exact: true }).click();
  const refusal = hosted ? '当前原生构造不能安全执行此编辑' : '剪贴板表头与目标不兼容';
  await surface().getByRole('alert').filter({ hasText: refusal }).waitFor();
  await verifySource(initial);
  await pasteIntoBody();
  await insert.getByText('2 行 × 2 列', { exact:false }).waitFor();
  const acceptLoss = insert.getByRole('checkbox', { name:'接受以上明确列出的文字化损失' });
  if (await acceptLoss.isVisible()) await acceptLoss.check();
  await insert.getByRole('button', { name: '插入表格', exact: true }).click();
  await insert.waitFor({ state:'detached' });
  const importedTable = page.locator('.writing-table-surface').filter({ hasText:'验列甲' });
  await importedTable.locator('th[data-cell-row="0"][data-cell-column="0"]').getByText('验列甲').waitFor();
  await importedTable.locator('td[data-cell-row="1"][data-cell-column="0"]').getByText('数甲').waitFor();
  await mode('源码');
  const withHeader = await source(), insertedHeader = '#table(columns: 2, table.header([验列甲], [验列乙]), [数甲], [数乙])';
  assert.ok(withHeader.includes(insertedHeader), withHeader);
  await page.locator(sourceSelector).press('Control+z'); await verifySource(initial);
  result.headerSource = insertedHeader;
  result.cases.push('Trusted HTML column headings become native table.header in the body, leave data cells ordinary, refuse an incompatible grid target, and Undo restores the full Draft.');

  await copyTable('<table><colgroup span="2"></colgroup><thead><tr><th scope="colgroup" colspan="2">验组</th></tr><tr><th>验一</th><th>验二</th></tr></thead><tbody><tr><td>值一</td><td>值二</td></tr></tbody></table>');
  await pasteIntoBody();
  await insert.getByText('表头无法按原结构', { exact:false }).waitFor();
  const complex = await input.inputValue();
  assert.match(complex, /scope="colgroup"/);
  await insert.getByRole('button', { name: '插入表格', exact: true }).click();
  await insert.getByText('请先修正表格输入', { exact:false }).waitFor();
  assert.equal(await input.inputValue(), complex);
  await insert.getByRole('button', { name: '取消', exact: true }).click();
  await verifySource(initial);
  result.headerPasteEvents = await page.evaluate(() => window.__externalPasteEvents.slice(4));
  assert.equal(result.headerPasteEvents.length, 3);
  assert.ok(result.headerPasteEvents.every(event => event.trusted && event.types.includes('text/html')));
  for (const event of result.headerPasteEvents.slice(0, 2)) assert.match(event.html, /scope="col"/);
  assert.match(result.headerPasteEvents[2].html, /scope="colgroup"/);
  result.cases.push('A real multi-level column-group header paste retains raw HTML and author bytes and does not guess replacement associations.');
  assert.equal(await readFile(doc.path, 'utf8'), initial); assert.deepEqual(result.pageErrors, []);
  result.completed = true;
} catch (error) { result.failure = String(error.stack ?? error); if (page) { await page.screenshot({ path: path.join(out, 'failure.png'), fullPage: true }).catch(() => {}); await writeFile(path.join(out, 'failure-ui.txt'), await page.locator('body').innerText().catch(() => 'unavailable')); } throw error;
} finally { await browser?.close(); await vite?.close(); await stop(); result.ownedProcessesClosed = (!child || child.exitCode !== null || child.signalCode !== null) && (!browser || !browser.isConnected()); await writeFile(path.join(out, 'result.json'), stringifyServeJson(result, 2)); await writeFile(path.join(out, 'server.stderr.log'), stderr); }
console.log(JSON.stringify({ out, completed: result.completed, cases: result.cases.length, ownedProcessesClosed: result.ownedProcessesClosed }));
