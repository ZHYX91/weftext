import { spawnServe, serveReady, stopServe, stringifyServeJson } from './_cli_serve.mjs';
import { createdDocument } from './_creation_result.mjs';
import { workspaceTab, workspaceCommand, workspaceMode } from './_workspace_browser.mjs';
// Real owned browser tasks; no desktop input, real OS IME or reference-host claim.

import assert from 'node:assert/strict';

import { execFileSync } from 'node:child_process';

import { mkdir, readFile, writeFile, access } from 'node:fs/promises';

import { createHash, randomUUID, randomBytes } from 'node:crypto';

import { createRequire } from 'node:module';

import { pathToFileURL } from 'node:url';

import path from 'node:path';

const require = createRequire(import.meta.url), { chromium } = require(process.env.WEFTEXT_PLAYWRIGHT_MODULE || 'playwright');

const exe = path.resolve(process.argv[2]), out = path.resolve(process.argv[3]); await mkdir(out, { recursive: false });

const sha = bytes => createHash('sha256').update(bytes).digest('hex'), pause = ms => new Promise(resolve => setTimeout(resolve, ms));

const result = { exe, sha256: sha(await readFile(exe)), version: execFileSync(exe, ['--version'], { windowsHide: true }).toString().trim(), frontend: process.env.WEFTEXT_DEV_FRONTEND ? 'current Vite sources' : 'embedded candidate', cases: [], pageErrors: [], httpErrors: [], completed: false, limits: ['Owned headless Chrome. No OS IME, full AT, touch or external product task comparison.'] };

const data = path.join(out, 'state'), root = path.join(out, 'UIRoot'), tokens = Object.fromEntries(['alice','reader','admin'].map(actor => [actor, randomBytes(32).toString('hex')]));

let server, base, token, browser, page, vite, stderr = '', phase = 'local';

async function until(test) { let last; for (let i = 0; i < 450; i++) { try { if (await test()) return; } catch (error) { last = error; } await pause(100); } throw last ?? Error('Condition timed out'); }

async function start(args = [], hosted = false) { server = spawnServe(exe, ['--data-dir', data, ...args], { windowsHide: true, stdio: ['ignore','pipe','pipe'] }); let stdout = ''; server.stdout.on('data', bytes => stdout += bytes); server.stderr.on('data', bytes => stderr += bytes); await until(() => { const match = serveReady(server); if (match) { base = match.base; token = match.token; return true; } if (server.exitCode !== null) throw Error(stderr); return false; }); }

async function stop() { await stopServe(server); server = undefined; }

async function api(route, body, actor, expected = 200) { const response = await fetch(base + route, { method: body === undefined ? 'GET' : 'POST', headers: { 'Content-Type': 'application/json', ...(actor ? { Authorization: 'Bearer ' + tokens[actor] } : { 'X-Weftext-Token': token }) }, body: body === undefined ? undefined : JSON.stringify(body) }); const value = await response.json(); assert.equal(response.status, expected, JSON.stringify(value)); return value; }

async function frontend(hosted = false) { if (!process.env.WEFTEXT_DEV_FRONTEND) return base; await vite?.close(); const app = path.resolve(import.meta.dirname, '../app'); const { createServer } = await import(pathToFileURL(path.join(app, 'node_modules/vite/dist/node/index.js')).href); const proxy = { target: base, changeOrigin: true, configure(instance) { instance.on('proxyReq', (request, incoming) => { if (incoming.headers.origin) request.setHeader('Origin', base); }); } }; vite = await createServer({ root: app, configFile: false, cacheDir: path.join(out, 'vite-cache'), server: { host: '127.0.0.1', port: 0, hmr: false, watch: { ignored: ['**/*'] }, proxy: { '/api': proxy, '/fonts': proxy } } }); await vite.listen(); return 'http://127.0.0.1:' + vite.httpServer.address().port + (hosted ? '/hosted.html' : ''); }

const pendingObservations = new Set();
const runWire = new Map();

async function observe(target) {
  // Keep only references to the actual retained CodeMirror views. Reading an
  // off-screen view must not switch mode, edit source or create a new request.
  await target.addInitScript(() => {
    const views = new Map();
    const notices = new Set();
    new MutationObserver(() => {
      for (const toast of document.querySelectorAll('.toast-host [role="alert"], .toast-host [role="status"], .toast-host > *')) {
        const text = toast.textContent?.trim();
        if (text) notices.add(text);
      }
    }).observe(document, { childList: true, subtree: true });
    window.weftextAcceptanceNotices = () => [...notices];
    const remember = () => {
      const sessionId = document.querySelector('.workspace-ribbon .document-controls[data-document-owner]')?.dataset.documentOwner;
      const content = document.querySelector('.source-host .cm-content');
      const view = content?.cmTile?.root?.view;
      if (sessionId && view?.contentDOM === content) views.set(sessionId, view);
    };
    new MutationObserver(remember).observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-document-owner'] });
    window.weftextAcceptanceEditor = () => {
      remember();
      const sessionId = document.querySelector('.workspace-ribbon .document-controls[data-document-owner]')?.dataset.documentOwner ?? null;
      const view = views.get(sessionId);
      const active = document.activeElement;
      return { sessionId, source: view?.state.doc.toString() ?? null,
        viewMode: document.querySelector('.view-switch button[aria-pressed=true]')?.textContent ?? null,
        focusedInput: active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement ? { label: active.getAttribute('aria-label'), value: active.value, selectionStart: active.selectionStart, selectionEnd: active.selectionEnd } : null };
    };
  });
  const requests = new WeakMap(), basisRequests = [];
  let sequence = 0;
  target.on('request', request => {
    const item = { sequence: ++sequence, phase, route: new URL(request.url()).pathname };
    try {
      const body = request.postDataJSON();
      const embeddedRun = /^\/api\/(?:hosted\/)?query\/embedded\/run$/.test(item.route);
      const cancellation = /^\/api\/(?:hosted\/)?query\/cancel$/.test(item.route);
      if (embeddedRun || cancellation) {
        const ticket = embeddedRun ? request.headers()['x-weftext-query-run'] : body?.runId;
        if (typeof ticket === 'string') {
          item.queryTicket = ticket;
          const trace = runWire.get(ticket) ?? [];
          trace.push(item);
          runWire.set(ticket, trace);
        }
      }
      if (typeof body?.sessionId === 'string' && typeof body.source === 'string' && Number.isSafeInteger(body.serial)) {
        item.basis = { sessionId: body.sessionId, serial: body.serial, sourceHash: sha(body.source), sourceBytes: Buffer.byteLength(body.source) };
        basisRequests.push(item);
        if (item.route === '/api/data/project') item.requestBody = body;
      }
    } catch {}
    requests.set(request, item);
  });
  target.on('pageerror', error => result.pageErrors.push(String(error)));
  target.on('response', response => {
    const original = requests.get(response.request());
    if (original?.queryTicket) {
      original.status = response.status();
      if (response.ok()) {
        const outcome = response.json().then(value => {
          original.outcome = original.route.endsWith('/cancel')
            ? value?.status === 'cancelled' ? 'cancelled' : 'invalid'
            : Array.isArray(value?.result?.rows) && typeof value?.occurrenceId === 'string' ? 'frozenResult' : 'invalid';
        }).catch(() => { original.outcome = 'invalid'; });
        pendingObservations.add(outcome);
        void outcome.finally(() => pendingObservations.delete(outcome));
      }
    }
    if (!response.url().includes('/api/') || response.status() < 400) return;
    const captured = phase, responseSequence = ++sequence;
    // A later basis must already have been sent when this response arrives.
    // An edit made afterwards cannot excuse a still-current refusal.
    const later = basisRequests.filter(item => item.sequence > (original?.sequence ?? Infinity) && item.sequence < responseSequence);
    const observation = (async () => {
      try {
        const route = new URL(response.url()).pathname;
        const error = { phase: captured, requestPhase: original?.phase, route, status: response.status(), body: await response.text(), queryTicket: original?.queryTicket };
        if (original?.queryTicket && route === '/api/hosted/query/embedded/run' && response.status() === 429) {
          const value = JSON.parse(error.body);
          if (value?.error?.code === 'busy' && !value.result) original.outcome = 'busyRefusal';
        }
        if (route === '/api/data/project') {
          error.requestBody = original?.requestBody;
          error.requestBasis = original?.basis;
          error.requestSequence = original?.sequence;
          error.responseSequence = responseSequence;
          const editor = await target.evaluate(() => window.weftextAcceptanceEditor?.() ?? null);
          error.editorAtResponse = editor && { ...editor, source: undefined, sourceHash: editor.source === null ? null : sha(editor.source) };
          const newer = later.filter(item => item.basis?.sessionId === original?.basis?.sessionId && item.basis.serial > original.basis.serial && item.basis.sourceHash === error.editorAtResponse?.sourceHash).at(-1);
          error.supersededBasis = !!newer && editor?.sessionId === original?.basis?.sessionId ? newer : null;
        }
        result.httpErrors.push(error);
      } catch (error) { if (!target.isClosed()) (result.observerErrors ??= []).push(String(error)); }
    })();
    pendingObservations.add(observation);
    void observation.finally(() => pendingObservations.delete(observation));
  });
}

async function finishObservations() { await until(()=>pendingObservations.size===0); }

function settledEmbeddedCancellation(error, code, explanation) {
  if (error.status !== 409 || !error.queryTicket) return false;
  const trace = runWire.get(error.queryTicket) ?? [];
  const root = error.route.startsWith('/api/hosted/') ? '/api/hosted/query' : '/api/query';
  const run = trace.find(item => item.route === root + '/embedded/run');
  const cancel = trace.find(item => item.route === root + '/cancel');
  if (!run || !cancel) return false;
  if (error.route === run.route && code === 'queryCancelled' && explanation === 'error.api.data.queryCancelled')
    return run.status === 409 && cancel.status === 200 && cancel.outcome === 'cancelled';
  if (error.route === cancel.route && code === 'queryRunUnavailable' && explanation === 'error.api.data.queryRunUnavailable')
    return cancel.status === 409 && ['frozenResult', 'busyRefusal'].includes(run.outcome);
  return false;
}

function classifyHttpError(error) {
  let wire;
  try { wire = JSON.parse(error.body).error; } catch {}
  const code = wire?.code;
  const explanation = wire?.explanation?.key;
  const { route, status, phase, requestPhase } = error;
  const hostedPreview = ['/api/hosted/query/embedded/run', '/api/hosted/editor/render'].includes(route);
  const staleDraftRoutes = [
    '/api/render', '/api/knowledge/read', '/api/query/embedded/run',
    '/api/hosted/editor/render', '/api/hosted/query/embedded/run',
  ];
  const retiredHostedEditorMap =
    route === '/api/hosted/editor/map' && status === 409 && code === 'stale_draft'
    && explanation === 'error.api.writing.editorBasisExpired'
    && requestPhase === 'hosted' && phase === 'revoked';
  const hostedAfterRevocation =
    phase === 'revoked' && (
      (status === 401 && code === 'authentication' && hostedPreview)
      || ([404, 410].includes(status) && ['sessionExpired', 'unavailable'].includes(code))
    );
  const hostedBusy =
    ['hosted', 'revoked'].includes(phase) && status === 429 && code === 'busy' && hostedPreview;
  const localSharingConflict =
    route === '/api/query/embedded/run' && status === 409 && code === 'busy'
    && wire?.details?.code === 'busy' && wire?.message?.endsWith('(os error 32)');
  const staleKnowledge =
    route === '/api/knowledge/read' && status === 409
    && (code === 'staleBase' || (phase === 'fixture-seed' && code === 'citationCutChanged'));
  const rejectedProperty =
    (requestPhase === 'property-refusal' || phase === 'property-refusal')
    && route === '/api/data/edit' && status === 400 && code === 'invalid_data';
  const expected =
    settledEmbeddedCancellation(error, code, explanation)
    || supersededProjection(error, code)
    || retiredHostedEditorMap
    || hostedAfterRevocation
    || hostedBusy
    || localSharingConflict
    || staleKnowledge
    || rejectedProperty
    || (status === 409 && code === 'stale_draft' && staleDraftRoutes.includes(route))
    || (route === '/api/hosted/office/legacy-capabilities' && status === 404 && code === 'unavailable');
  return { code, expected };
}

function supersededProjection(error, code) {
  const original = error.requestBasis, newer = error.supersededBasis, editor = error.editorAtResponse;
  return error.route === '/api/data/project' && error.status === 409 && code === 'stale_draft'
    && typeof original?.sessionId === 'string' && Number.isSafeInteger(original.serial)
    && newer?.sequence > error.requestSequence && newer.sequence < error.responseSequence
    && ['/api/render', '/api/editor-map', '/api/paged', '/api/knowledge/read', '/api/data/project', '/api/query/embedded/discover', '/api/query/embedded/run'].includes(newer.route)
    && newer.basis.sessionId === original.sessionId && newer.basis.serial > original.serial
    && editor?.sessionId === original.sessionId && typeof editor.sourceHash === 'string' && newer.basis.sourceHash === editor.sourceHash;
}

const click = (name, host = page) => host.getByRole('button', { name, exact: true }).click();

async function source(hosted = false) {

  const locator = page.locator(hosted ? '#source .cm-content' : '.source-host .cm-content'); let restore;

  if (!await locator.count()) { const view = await workspaceTab(page, 'view'); restore = hosted ? await view.getByRole('button',{name:/^V0[1-5] /}).evaluateAll(buttons=>buttons.find(button=>button.getAttribute('aria-pressed')==='true')?.textContent) : await view.locator('.view-switch button[aria-pressed=true]').textContent(); await workspaceMode(page, hosted ? 'V01 源码' : '源码'); }

  const value = await locator.evaluate(element => { const view = element.cmTile?.root?.view; if (view?.contentDOM !== element) throw Error('Actual CodeMirror editor unavailable'); return view.state.doc.toString(); });

  if (restore) { await workspaceMode(page, restore); await until(async()=>await page.getByRole('button',{name:restore,exact:true}).getAttribute('aria-pressed')==='true'); } return value;

}

const expectSource = async (value, hosted = false) => until(async () => { assert.equal(await source(hosted), value); return true; });

const query = label => page.locator(`.embedded-query[data-query-label=${JSON.stringify(label)}]`);

const authorQueryMenu = '.embedded-query-heading > .embedded-query-more';
async function more(label) { const details = query(label).locator(authorQueryMenu); if (!await details.evaluate(element => element.open)) await details.locator('summary').click(); }

const pass = text => { result.cases.push(text); console.log('PASS', text); };

async function readOwned(file) { for (let i=0; i<20; i++) { try { return await readFile(file, 'utf8'); } catch (error) { if (!['EBUSY','EACCES'].includes(error.code) || i === 19) throw error; (result.fileReadRetries ??= []).push({ file, i, code:error.code }); await pause(100); } } }

async function saveAuthor(expected) {
  const responseWait=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/save'&&response.request().postDataJSON()?.source===expected);
  await page.keyboard.press('Control+s'); const response=await responseWait;
  assert.equal(response.status(),200,await response.text());
  // Observe disk only after the actual Save reply, so the test's read handle
  // cannot compete with the product's Windows commit protection.
  await until(async()=>await readOwned(rootPathForSave)===expected);
}
let rootPathForSave;
async function command(label) { await page.keyboard.press('Control+Shift+p'); const dialog = page.getByRole('dialog', { name: '命令', exact: true }); await dialog.getByRole('searchbox').fill(label); await dialog.getByRole('searchbox').press('Enter'); }

async function undo(expected, hosted = false) { await page.keyboard.press('Control+z'); await expectSource(expected, hosted); }

try {

  await start(); browser = await chromium.launch({ headless: true, ...(process.env.WEFTEXT_BROWSER_EXECUTABLE ? { executablePath: process.env.WEFTEXT_BROWSER_EXECUTABLE } : { channel: 'chrome' }) }); result.browser = browser.version(); page = await browser.newPage({ viewport: { width:1440, height:1100 } }); await observe(page); await page.goto((await frontend()) + '/#token=' + token);

  await workspaceCommand(page, 'file', '创建资料库'); let dialog = page.getByRole('dialog', { name:'创建资料库', exact:true });

  async function previewRootNote(dialog) {
    await dialog.getByLabel('新资料库完整路径').fill(root);
    await dialog.getByLabel('首页笔记内容').selectOption('queries');
    await dialog.getByLabel('首页笔记标题（可留空）').fill('我的普通首页😀');
    await dialog.getByLabel('初始查询：任务', {exact:true}).check();
    await dialog.getByLabel('初始查询：事件', {exact:true}).check();
    await click('预览创建', dialog);
  }
  await previewRootNote(dialog);

  assert.match(await dialog.innerText(), /\.weftext-schema\.json/); await assert.rejects(access(root)); await click('关闭', dialog); await assert.rejects(access(root)); pass('Preset selection and actual scope/schema preview cancel without any author files or sample records.');

  const creations = []; let lose = true;

  await page.route('**/api/library/create', async route => { creations.push(route.request().postDataJSON()); if (lose) { lose=false; const reply=await route.fetch(); result.lostCreation=await reply.json(); await route.abort('failed'); } else await route.continue(); });

  await workspaceCommand(page, 'file', '创建资料库');
  dialog = page.getByRole('dialog', {name:'创建资料库', exact:true});
  assert.equal(await dialog.getByLabel('新资料库完整路径').inputValue(),'');
  assert.equal(await dialog.getByLabel('首页笔记内容').inputValue(),'none');
  await previewRootNote(dialog);
  await click('创建资料库',dialog);
  await until(()=>dialog.getByRole('button',{name:'继续处理上一次创建',exact:true}).isEnabled());
  assert.equal(await dialog.getByLabel('首页笔记内容').isDisabled(),true);
  await click('关闭',dialog);

  await workspaceCommand(page, 'file', '创建资料库'); dialog=page.getByRole('dialog',{name:'创建资料库',exact:true}); await click('继续处理上一次创建',dialog); await until(()=>creations.length===2); await page.unroute('**/api/library/create'); assert.equal(creations.length,2); assert.deepEqual(creations[0],creations[1]);

  const rootPath=result.lostCreation.rootNotePath, rootDoc=await api('/api/open',{path:rootPath,root}), original=rootDoc.source; rootPathForSave=rootPath; await expectSource(original); await until(()=>page.locator('.embedded-query').count().then(count=>count===2)); pass('A lost creation reply reuses the exact original operation/options, opens the ordinary root note and creates each Query key once.');

  const taskDocs=[]; phase='fixture-seed';

  for (const [name,status,due] of [['任务甲','open','2026-10-19'],['任务乙','open','2026-10-20'],['任务丙','done',null]]) { const doc=createdDocument(await api('/api/note/create',{root,parent:root,name,operationId:randomUUID()})), date=due ? `, due: datetime(year: ${due.slice(0,4)}, month: ${Number(due.slice(5,7))}, day: ${Number(due.slice(8,10))})` : ''; const native=`#metadata((id: "${doc.nodeId}", types: ("task",), status: "${status}"${date})) <weftext>\n#set document(title: "${name}")\n#title()\n\n正文保留😀\n`; await api('/api/save',{sessionId:doc.sessionId,baseId:doc.baseId,source:native,operationId:randomUUID()}); taskDocs.push({...doc,name,source:native}); }

  const discovered=await api('/api/query/embedded/discover',{sessionId:rootDoc.sessionId,source:original,serial:0}), tasks=discovered.occurrences.find(item=>item.plan.types.includes('task')), events=discovered.occurrences.find(item=>item.plan.types.includes('event'));

  await click('刷新结果',query(tasks.label)); await until(()=>query(tasks.label).locator('tbody tr').count().then(count=>count===3));
  await query(events.label).getByText('已纳管冻结快照范围内的完整空结果；当前性未持续确认。',{exact:true}).waitFor();

  phase='local';
  const taskRows = query(tasks.label).locator('tbody tr .project-query-row-actions > button:first-child');
  const [firstTitle, secondTitle] = await taskRows.allTextContents();
  const preview = page.locator('dialog.project-query-peek');
  const opens = result.previewOpenRequests = [];
  const trackPreviewOpen = response => {
    if (new URL(response.url()).pathname !== '/api/data/open') return;
    opens.push({ target: response.request().postDataJSON()?.entityKey, status: response.status() });
  };
  page.on('response',trackPreviewOpen);
  await taskRows.first().press('Enter');
  await preview.getByRole('heading',{name:firstTitle,exact:true}).waitFor();
  assert.equal(await preview.getByRole('button',{name:'上一条结果',exact:true}).isDisabled(),true);
  await click('下一条结果',preview);
  await preview.getByRole('heading',{name:secondTitle,exact:true}).waitFor();
  await preview.getByText('笔记源码',{exact:true}).click();
  assert.equal(await preview.locator('pre').textContent(),taskDocs.find(doc=>doc.name===secondTitle).source);
  await click('上一条结果',preview);
  await preview.getByRole('heading',{name:firstTitle,exact:true}).waitFor();
  await page.keyboard.press('Escape'); await preview.waitFor({state:'detached'});
  page.off('response',trackPreviewOpen);
  assert.deepEqual(opens,[firstTitle,secondTitle,firstTitle].map(name=>{
    const note=taskDocs.find(doc=>doc.name===name);
    return { target:`weftext-node://${note.workspaceId}/${note.nodeId}`,status:200 };
  }));
  assert.equal(await taskRows.first().evaluate(button=>document.activeElement===button),true);
  await expectSource(original); assert.equal(await readOwned(rootPath),original);
  pass('Continuous embedded Query preview reopens each exact Core note and returns focus to the original result without changing the author draft.');

  phase='local'; const personal=query(tasks.label).locator('.embedded-query-view'); await personal.locator('summary').click(); await personal.getByLabel('此查询的个人视图').selectOption('board'); await until(()=>query(tasks.label).locator('.embedded-query-card').count().then(count=>count===3)); assert.equal(await query(tasks.label).locator('.embedded-query-lane').count(),2);

  await query(tasks.label).getByLabel('此查询的个人视图').selectOption('calendar'); await until(()=>query(tasks.label).locator('.embedded-query-lane').count().then(count=>count===3)); assert.equal(await query(tasks.label).locator('.embedded-query-card').count(),3); await expectSource(original); assert.equal(await readOwned(rootPath),original); pass('Independent Query results and personal board/calendar preserve all dated and undated rows, without changing source, data or the other Query.');

  await workspaceMode(page, '可视编辑'); await click('查询构建器',query(tasks.label)); let builder=query(tasks.label).locator('.embedded-query-builder'); await builder.getByLabel('筛选属性',{exact:true}).selectOption({label:'状态'}); await builder.getByLabel('筛选值',{exact:true}).selectOption('open'); await click('添加筛选条件',builder); await expectSource(original); await click('应用查询修改',builder);

  await until(async()=>{const value=await source(); return value!==original&&value.includes('open');}); const filtered=await source(); assert.ok(filtered.includes(events.range.raw)); assert.equal(await readOwned(rootPath),original); await until(()=>query(tasks.label).locator('.embedded-query-card').count().then(count=>count===2)); await undo(original); pass('Typed visible filtering is a single native Draft edit with exact one-step Undo and no implicit Save.');

  await click('查询构建器',query(tasks.label)); builder=query(tasks.label).locator('.embedded-query-builder'); await builder.getByText('分组与汇总（作者查询）',{exact:true}).click(); await builder.getByLabel('汇总分组属性').selectOption({label:'状态'}); await click('添加分组和指标',builder); await click('应用查询修改',builder); await until(async()=> (await source()).includes('aggregates')); await until(()=>query(tasks.label).innerText().then(text=>text.includes('count'))); await undo(original); pass('Author grouping/count uses the same Query executor and Draft Undo; aggregate presentation never becomes a field writer.');

  const first=discovered.occurrences[0], last=discovered.occurrences[1], separator=original.slice(first.range.utf16To,last.range.utf16From), swapped=original.slice(0,first.range.utf16From)+last.range.raw+separator+first.range.raw+original.slice(last.range.utf16To);

  await more(first.label); await click('下移此查询',query(first.label)); await until(()=>page.evaluate(label=>document.activeElement?.closest('.embedded-query')?.getAttribute('data-query-label')===label,first.label)); await expectSource(swapped); await undo(original);

  await more(first.label); await click('移除此处 Query',query(first.label)); dialog=page.getByRole('dialog',{name:'移除此处 Query',exact:true}); await click('取消',dialog); await expectSource(original); await more(first.label); await click('移除此处 Query',query(first.label)); dialog=page.getByRole('dialog',{name:'移除此处 Query',exact:true}); await click('确认移除此处',dialog); const removed=original.slice(0,first.range.utf16From)+original.slice(first.range.utf16To); await expectSource(removed); await undo(original); pass('Keyboard-equivalent reorder and confirmed removal preserve exact neighbouring source, cancel safely and each use one Undo.');

  await until(()=>query(tasks.label).getByRole('button',{name:'任务甲',exact:true}).count().then(count=>count===1)); await click('任务甲',query(tasks.label));
  // source() switches views when CodeMirror is detached. That invalidates
  // the clicked Query row while its background note is still opening.
  const taskTab = page.locator('.document-tab.selected').filter({hasText:path.basename(taskDocs[0].path)});
  await until(async()=>await preview.isVisible() || await taskTab.isVisible());
  if (await preview.isVisible()) {
    await preview.getByRole('heading',{name:taskDocs[0].name,exact:true}).waitFor();
    await click('在标签页中打开笔记',preview);
  }
  await taskTab.waitFor();
  await expectSource(taskDocs[0].source); await page.waitForFunction(()=>document.querySelector('.status-right')?.textContent.includes('草稿预览已更新')); await workspaceMode(page, '可视编辑'); await until(async()=>await page.getByRole('button',{name:'可视编辑',exact:true}).getAttribute('aria-pressed')==='true'); await page.waitForFunction(()=>document.querySelector('.status-right')?.textContent.includes('草稿预览已更新')); await workspaceCommand(page, 'knowledge', '属性'); const properties=page.getByRole('complementary',{name:'笔记属性',exact:true}), due=properties.locator('.data-property').filter({has:page.getByRole('heading',{name:'截止日期',exact:true})});

  await due.getByLabel('截止日期',{exact:true}).fill('2026-'); phase='property-refusal'; await click('应用到草稿',due); await expectSource(taskDocs[0].source); await click('刷新',properties.locator('.data-panel-heading')); await until(()=>due.getByLabel('截止日期',{exact:true}).inputValue().then(value=>value==='2026-')); assert.equal(await readOwned(taskDocs[0].path),taskDocs[0].source);

  phase='local';
  let releaseOldProjection, oldBasis;
  const projectionResume = new Promise(resolve => releaseOldProjection = resolve);
  const holdProjection = async route => {
    const body = route.request().postDataJSON();
    if (!oldBasis && body.source === taskDocs[0].source) { oldBasis = body; await projectionResume; }
    await route.continue();
  };
  await page.route('**/api/data/project', holdProjection);
  try {
    await click('刷新',properties.locator('.data-panel-heading')); await until(()=>!!oldBasis);
    assert.equal(await due.getByLabel('截止日期',{exact:true}).inputValue(),'2026-');
    const newerProjection = page.waitForResponse(response => {
      if (new URL(response.url()).pathname !== '/api/render' || response.status() !== 200) return false;
      const body = response.request().postDataJSON();
      return body?.sessionId === oldBasis.sessionId && body.serial > oldBasis.serial && body.source !== oldBasis.source;
    }, { timeout:45000 }).then(response=>({response}),error=>({error}));
    await due.getByLabel('截止日期',{exact:true}).fill('2026-10-21'); await click('应用到草稿',due); await until(async()=> (await source())!==taskDocs[0].source);
    const corrected = await source(), newer = await newerProjection; if(newer.error) throw newer.error;
    const oldReply = page.waitForResponse(response => new URL(response.url()).pathname === '/api/data/project' && response.request().postDataJSON()?.sessionId === oldBasis.sessionId && response.request().postDataJSON()?.serial === oldBasis.serial, { timeout:45000 });
    releaseOldProjection(); const refusal = await oldReply; assert.equal(refusal.status(),409); assert.equal((await refusal.json()).error.code,'stale_draft');
    await finishObservations(); await expectSource(corrected);
    await until(async()=>await due.getByLabel('截止日期',{exact:true}).inputValue()==='2026-10-21');
    const superseded = result.httpErrors.find(error => error.requestBasis?.sessionId === oldBasis.sessionId && error.requestBasis.serial === oldBasis.serial && supersededProjection(error,'stale_draft'));
    assert.ok(superseded);
    assert.equal(supersededProjection({...superseded,supersededBasis:null},'stale_draft'),false);
    assert.equal(supersededProjection({...superseded,editorAtResponse:{...superseded.editorAtResponse,sourceHash:superseded.requestBasis.sourceHash}},'stale_draft'),false);
    assert.equal(supersededProjection({...superseded,supersededBasis:{...superseded.supersededBasis,basis:{...superseded.supersededBasis.basis,serial:oldBasis.serial}}},'stale_draft'),false);
  } finally { releaseOldProjection(); await page.unroute('**/api/data/project', holdProjection); }
  assert.equal(await readOwned(taskDocs[0].path),taskDocs[0].source); await undo(taskDocs[0].source); await click('返回',page.getByRole('navigation',{name:'日常导航与命令'})); await until(()=>page.locator('.embedded-query').count().then(count=>count===2)); await expectSource(original); pass('Typed property rejection and explicit refresh retain unfinished input; a corrected property shares the actual note Draft/Undo, survives an exact superseded projection refusal and leaves disk and other notes unchanged.');

  await workspaceCommand(page, 'knowledge', '查询与视图'); const advanced=page.locator('.query-panel'), card=advanced.locator('.query-card').filter({has:page.getByRole('button',{name:'任务甲',exact:true})}); await until(()=>card.count().then(n=>n===1)); await card.getByText('在结果里编辑笔记属性',{exact:true}).click(); const statusField=card.locator('.query-inline-fields section').filter({has:page.getByLabel('结果属性：状态',{exact:true})}); await statusField.getByLabel('结果属性：状态',{exact:true}).selectOption('done'); await click('把这个属性的修改应用到草稿',statusField); dialog=page.locator('dialog.data-confirm-dialog'); await click('取消',dialog); await expectSource(taskDocs[0].source); assert.equal(await readOwned(taskDocs[0].path),taskDocs[0].source);

  await click('把这个属性的修改应用到草稿',statusField); dialog=page.locator('dialog.data-confirm-dialog'); await click('应用到草稿',dialog); await until(async()=> (await source()).includes('status: "done"')); assert.equal(await readOwned(taskDocs[0].path),taskDocs[0].source); await undo(taskDocs[0].source); await click('返回',page.getByRole('navigation',{name:'日常导航与命令'})); await until(()=>page.locator('.embedded-query').count().then(n=>n===2)); await expectSource(original); await workspaceCommand(page, 'knowledge', '查询与视图'); pass('A typed direct result-field edit reopens its exact real owner, confirms independently, retains input on cancel and changes only that owner Draft with one Undo.');

  phase='call-edits';
  await workspaceMode(page,'源码');
  await page.locator('.source-host .cm-content[contenteditable=true]').press('ControlOrMeta+End');
  await command('插入内嵌 Query');
  dialog=page.getByRole('dialog',{name:'插入内嵌 Query',exact:true});
  await dialog.getByLabel('查询名称',{exact:true}).fill('共享UI');
  await dialog.getByLabel('查询来源').selectOption('call');
  await dialog.getByLabel('定义归属笔记').selectOption(`weftext-node://${rootDoc.workspaceId}/${rootDoc.nodeId}`);
  await click('读取所选笔记的保存定义',dialog);
  await until(()=>dialog.getByLabel('复用的保存定义').locator('option').count().then(n=>n===2));
  await dialog.getByLabel('复用的保存定义').selectOption(tasks.key);
  await dialog.getByLabel('复用定义版本方式').selectOption('pinned');
  const pinnedRevision=await dialog.getByLabel('复用定义准确固定版本').inputValue();
  assert.ok(pinnedRevision);
  await click('插入查询',dialog);
  await until(async()=> (await source()).includes('weftext-query-共享UI'));
  const withCall=await source();
  assert.ok(withCall.includes(tasks.range.raw)&&withCall.includes(events.range.raw));
  assert.equal(await readOwned(rootPath),original);
  await saveAuthor(withCall);
  await workspaceMode(page,'可视编辑');
  const callQuery=query('weftext-query-共享UI');
  await click('刷新结果',callQuery);
  await until(()=>callQuery.locator('tbody tr').count().then(n=>n===3));
  await click('查询构建器',callQuery);
  builder=callQuery.locator('.embedded-query-builder');
  await builder.getByLabel('调用定义版本方式').selectOption('current');
  await click('应用查询修改',builder);
  await until(async()=> (await source())!==withCall);
  assert.equal(await readOwned(rootPath),withCall);
  await undo(withCall);
  await undo(original);
  await saveAuthor(original);
  pass('Actual shared-definition insertion selects the exact owner/key and pinned revision, normal Save admits the call, current/pinned editing affects only that call, and Undo restores both exact author definitions.');

  await workspaceMode(page, '阅读'); assert.equal(await page.locator(authorQueryMenu).count(),0); assert.equal(await page.locator('.embedded-query-builder').count(),0); await expectSource(original); await page.screenshot({path:path.join(out,'local-queries.png'),fullPage:true});

  phase = 'saved-title-filter-local';
  await workspaceCommand(page, 'knowledge', '查询与视图');
  const savedPanel = page.locator('.query-panel');
  await savedPanel.getByText('保存的查询和历史版本', {exact:true}).click();
  await click('读取当前笔记的保存定义', savedPanel);
  const taskDefinition = savedPanel.locator('.saved-query-row').filter({has: page.getByRole('heading', {name:tasks.label.replace(/^weftext-query-/, ''),exact:true})});
  const localFilter = savedPanel.getByRole('searchbox', {name:'按标题筛选本次已加载结果',exact:true});
  await taskDefinition.waitFor();
  const [savedReply] = await Promise.all([
    page.waitForResponse(response => new URL(response.url()).pathname === '/api/query/definition/run'
      && response.request().postDataJSON()?.selection?.key === tasks.key),
    click('打开并查询', taskDefinition),
  ]);
  assert.equal(savedReply.status(), 200);
  const loadedCount = (await savedReply.json()).result.rows.length;
  assert.ok(loadedCount >= taskDocs.length);
  await localFilter.waitFor();
  await savedPanel.locator('.embedded-query-result-filter').getByText('当前定义（每次读取当前数据）', {exact:true}).waitFor();
  await localFilter.fill('任务乙');
  await savedPanel.getByText('本次已加载的 '+loadedCount+' 条结果中，有 1 条符合条件。', {exact:true}).waitFor();
  const localRows = savedPanel.locator('.query-results');
  assert.equal(await localRows.getByRole('button', {name:'任务甲',exact:true}).count(), 0);
  await localRows.getByRole('button', {name:'任务乙',exact:true}).waitFor();
  await click('清除本次筛选', localRows);
  await localRows.getByRole('button', {name:'任务甲',exact:true}).waitFor();
  await taskDefinition.getByRole('combobox').selectOption('pinned');
  await localFilter.fill('任务丙');
  await click('打开并查询', taskDefinition);
  await savedPanel.locator('.embedded-query-result-filter').getByText(/^固定定义 /).waitFor();
  assert.equal(await localFilter.inputValue(), '');
  assert.equal(await readOwned(rootPath), original);
  pass('Local saved current and exact pinned results offer an isolated, clearable title filter and preserve author bytes.');
  await page.close(); await vite?.close(); vite=undefined; await stop();
  await start(['--open',rootPath,'--root',root]);
  page=await browser.newPage({viewport:{width:1440,height:1100}});
  await observe(page);
  await page.goto((await frontend()) + '/#token=' + token);
  await expectSource(original);

  phase = 'create-from-view';
  await workspaceCommand(page, 'knowledge', '查询与视图');
  const queryPanel = page.locator('.query-panel');
  await queryPanel.locator('.query-builder > summary').click();
  await queryPanel.getByLabel('类型', { exact: true }).selectOption('tasks/task');
  const fromView = queryPanel.getByRole('button', { name: '从此视图新建', exact: true });
  await fromView.click();
  const capture = page.locator('.capture-dialog[open]');
  async function closeReadyCapture() {
    await capture.locator('.quick-capture[aria-busy="false"]').waitFor();
    await until(() => capture.getByRole('button', { name:'创建并打开', exact:true }).isEnabled());
    const original = await capture.elementHandle();
    await click('关闭并保留草稿', capture);
    await page.waitForFunction(dialog => !dialog.isConnected, original);
  }
  await capture.getByLabel('笔记类型', { exact: true }).waitFor();
  assert.equal(await capture.getByLabel('笔记类型', { exact: true }).inputValue(), 'tasks/task');
  assert.equal(path.resolve(await capture.getByLabel('保存位置', { exact: true }).inputValue()), root);
  await click('关闭并保留草稿', capture);
  assert.equal(await capture.count(), 0);
  await assert.rejects(access(path.join(root, '从视图新任务')));
  await fromView.click();
  await capture.getByLabel('名称 *', { exact: true }).fill('从视图新任务');
  const captureStatus = capture.locator('.capture-property').filter({ hasText: /^状态/ });
  const fillField = captureStatus.getByRole('button', { name: '填写', exact: true });
  if (await fillField.count()) await fillField.click();
  await captureStatus.getByLabel('状态', { exact: true }).selectOption('done');
  const created = page.waitForResponse(response => new URL(response.url()).pathname === '/api/data/capture');
  await click('创建并打开', capture);
  const typed = await created;
  const typedBody = typed.request().postDataJSON();
  assert.deepEqual(typedBody.types, ['tasks/task']);
  assert.deepEqual(typedBody.fields['tasks/status'], { kind: 'text', value: 'done' });
  assert.match(typedBody.formBasis.semanticDigest, /^[a-f0-9]{64}$/);
  assert.equal(typed.status(), 200, await typed.text());
  const typedDoc = createdDocument(await typed.json());
  assert.match(await readOwned(typedDoc.path), /"status": "done"/);
  await capture.getByText('已创建并打开。可继续记录下一条。', { exact: true }).waitFor();
  await closeReadyCapture();
  await click('刷新', queryPanel.locator('.query-heading'));
  await fromView.click();
  await capture.getByLabel('笔记类型', { exact: true }).selectOption('');
  await capture.getByLabel('名称 *', { exact: true }).fill('从视图普通笔记');
  const ordinaryCreated = page.waitForResponse(response => new URL(response.url()).pathname === '/api/data/capture');
  await click('创建并打开', capture);
  const ordinary = await ordinaryCreated;
  assert.deepEqual(ordinary.request().postDataJSON().types, []);
  assert.equal(ordinary.status(), 200, await ordinary.text());
  const ordinaryDoc = createdDocument(await ordinary.json());
  const ordinarySource = await readOwned(ordinaryDoc.path);
  assert.doesNotMatch(ordinarySource, /types: \("(?:tasks\/)?task"/);
  await capture.getByText('已创建并打开。可继续记录下一条。', { exact: true }).waitFor();
  await closeReadyCapture();
  await queryPanel.getByRole('button', {name: '查询', exact: true}).click();
  await until(() => fromView.isVisible());
  assert.doesNotMatch(await queryPanel.locator('.query-results').innerText(), /从视图普通笔记/);
  pass('Capture from a live single-type view allows cancellation and changing the prefill, submits stable field and schema identities, and preserves the original filter when a note falls outside it.');

  phase = 'create-from-project-view';
  const project = async name => {
    const created = createdDocument(await api('/api/note/create', {root, parent:root, name, operationId:randomUUID()}));
    return `weftext-node://${created.workspaceId}/${created.nodeId}`;
  };
  const firstProject = await project('视图项目甲'), secondProject = await project('视图项目乙');
  await api('/api/data/capture', {
    root, parent:root, name:'现有项目任务', types:['tasks/task'], formBasis:typedBody.formBasis,
    fields:{ 'tasks/status':{kind:'text',value:'open'}, 'tasks/project':{kind:'text',value:firstProject} },
    body:'', operationId:randomUUID(),
  });
  await click('刷新', queryPanel.locator('.query-heading'));
  async function selectProjectView(button, withStatus) {
    const accepted = page.waitForResponse(response => {
      if (new URL(response.url()).pathname !== '/api/query/run' || response.status() !== 200) return false;
      const where = response.request().postDataJSON()?.plan?.where ?? '';
      return where.includes(firstProject) && where.includes('"tasks/status"') === withStatus;
    });
    await button.click();
    await accepted;
    await queryPanel.locator('.query-results[aria-busy="false"]').waitFor();
    await fromView.waitFor();
  }
  const projectFacet = queryPanel.getByRole('button', {name:`项目：${firstProject} · 1`, exact:true});
  await selectProjectView(projectFacet, false);
  const removeProjectFilter = queryPanel.getByRole('button', {name:`项目：${firstProject} ×`, exact:true});
  await removeProjectFilter.waitFor();
  const openFacet = queryPanel.getByRole('button', {name:'状态：open · 1', exact:true});
  await selectProjectView(openFacet, true);
  const property = () => capture.locator('.capture-property').filter({has:page.getByText('项目', {exact:true})});
  const value = () => property().getByLabel('项目', {exact:true});
  const picker = () => property().getByLabel('项目 · 选择实际笔记', {exact:true});
  await fromView.click();
  await capture.getByLabel('笔记类型', {exact:true}).waitFor();
  assert.equal(await capture.getByLabel('笔记类型', {exact:true}).inputValue(), 'tasks/task');
  assert.equal(await value().count(), 0, 'A combined filter does not become a field suggestion');
  await closeReadyCapture();
  await selectProjectView(queryPanel.getByRole('button', {name:'状态：open ×', exact:true}), false);
  await fromView.click();
  await picker().waitFor();
  assert.equal(await value().inputValue(), firstProject);
  assert.equal(await picker().inputValue(), firstProject);
  await closeReadyCapture();
  assert.equal(await capture.count(), 0);

  await fromView.click();
  await picker().selectOption(secondProject);
  assert.equal(await value().inputValue(), secondProject);
  await click('从表单移除', property());
  assert.equal(await value().count(), 0);
  assert.equal(await property().getByRole('button', {name:'填写', exact:true}).evaluate(button => document.activeElement === button), true);
  await click('放弃表单修改', capture);
  await value().waitFor();
  assert.equal(await value().inputValue(), firstProject);
  await capture.getByLabel('名称 *', {exact:true}).fill('从项目视图新任务');
  const projectSubmit = page.waitForResponse(response => new URL(response.url()).pathname === '/api/data/capture');
  await click('创建并打开', capture);
  const projectReceipt = await projectSubmit;
  assert.equal(projectReceipt.status(), 200, await projectReceipt.text());
  const projectBody = projectReceipt.request().postDataJSON();
  assert.deepEqual(projectBody.types, ['tasks/task']);
  assert.deepEqual(projectBody.fields['tasks/project'], {kind:'text',value:firstProject});
  assert.deepEqual(projectBody.formBasis, typedBody.formBasis);
  const projectSource = await readOwned(createdDocument(await projectReceipt.json()).path);
  assert.ok(projectSource.includes(`"project": "${firstProject}"`));
  await capture.getByText('已创建并打开。可继续记录下一条。', {exact:true}).waitFor();
  await closeReadyCapture();
  await removeProjectFilter.waitFor();
  pass('An explicit verified Task project facet prefills the exact selectable project, can be changed or removed, and writes the stable field and reference through Core. A combined filter adds no project default.');

  phase = 'create-from-tag-view';
  const makeTag = async parentRef => {
    const registry = await api('/api/navigation/tags', {root});
    const prepared = await api('/api/navigation/create-tag', {root, parentRef, displayName:'视图标签', baseId:registry.baseId, operationId:randomUUID()});
    const receipt = await api('/api/operations/commit', {operationId:prepared.preview.operationId, planId:prepared.preview.planId});
    assert.equal(receipt.status, 'committed');
    return prepared.targetRef;
  };
  const exactTag = await makeTag(null), childTag = await makeTag(exactTag);
  const tagValue = ref => ({kind:'array',value:[{kind:'record',value:[{key:'ref',value:{kind:'text',value:ref}}]}]});
  await api('/api/data/capture', {
    root, parent:root, name:'仅子级标签任务', title:'仅子级标签任务', types:['tasks/task'], formBasis:typedBody.formBasis,
    fields:{'tasks/status':{kind:'text',value:'open'},'core/tags':tagValue(childTag)}, body:'', operationId:randomUUID(),
  });
  await removeProjectFilter.click();
  await queryPanel.getByText('登记标签与目录入口', {exact:true}).click();
  await click('读取登记标签', queryPanel);
  async function selectTagView(button, subtree) {
    const run = page.waitForResponse(response => {
      if (new URL(response.url()).pathname !== '/api/query/run' || response.status() !== 200) return false;
      const where = response.request().postDataJSON()?.plan?.where ?? '';
      return where.includes(exactTag) && where.includes('tagInSubtree') === subtree;
    });
    await button.click();
    await run;
    await queryPanel.locator('.query-results[aria-busy="false"]').waitFor();
    await fromView.waitFor();
  }
  const tagProperty = capture.locator('.capture-property').filter({has:page.getByText('标签', {exact:true})});
  const tagPicker = tagProperty.locator('select[data-control-role="tag-selection"]');
  const tagDefaultHint = tagProperty.getByText('已带入此视图选定的精确标签。可以修改或移除。', {exact:true});
  await selectTagView(queryPanel.getByRole('button', {name:/视图标签.*此标签及子级$/}), true);
  await queryPanel.locator('.query-results').getByRole('button', {name:'仅子级标签任务', exact:true}).waitFor();
  await fromView.click();
  await capture.getByLabel('笔记类型', {exact:true}).waitFor();
  assert.equal(await tagDefaultHint.count(), 0, 'Subtree membership does not imply direct assignment');
  assert.equal(await tagPicker.count(), 0);
  await closeReadyCapture();

  await selectTagView(queryPanel.getByRole('button', {name:'改为仅此标签', exact:true}), false);
  assert.equal(await queryPanel.locator('.query-results').getByRole('button', {name:'仅子级标签任务', exact:true}).count(), 0);
  await fromView.click();
  await tagDefaultHint.waitFor();
  assert.equal(await tagPicker.inputValue(), exactTag, 'The exact registry ref wins over a same-name descendant');
  await closeReadyCapture();
  await fromView.click();
  await tagPicker.selectOption(childTag);
  assert.equal(await tagPicker.inputValue(), childTag);
  await click('从表单移除', tagProperty);
  assert.equal(await tagPicker.count(), 0);
  assert.equal(await tagProperty.getByRole('button', {name:'填写', exact:true}).evaluate(button => document.activeElement === button), true);
  await click('放弃表单修改', capture);
  await tagPicker.waitFor();
  assert.equal(await tagPicker.inputValue(), exactTag);
  await capture.getByLabel('名称 *', {exact:true}).fill('从精确标签视图新任务');
  await capture.getByLabel('作者标题（可选）', {exact:true}).fill('从精确标签视图新任务');
  const taggedSubmit = page.waitForResponse(response => new URL(response.url()).pathname === '/api/data/capture');
  await click('创建并打开', capture);
  const tagReceipt = await taggedSubmit;
  assert.equal(tagReceipt.status(), 200, await tagReceipt.text());
  const tagBody = tagReceipt.request().postDataJSON();
  assert.deepEqual(tagBody.fields['core/tags'], tagValue(exactTag));
  assert.deepEqual(tagBody.formBasis, typedBody.formBasis);
  const taggedSource = await readOwned(createdDocument(await tagReceipt.json()).path);
  assert.match(taggedSource, /"tags"\s*:\s*\(\s*\(\s*"ref"\s*:/);
  assert.ok(taggedSource.includes(exactTag));
  assert.ok(!taggedSource.includes(childTag));
  await capture.getByText('已创建并打开。可继续记录下一条。', {exact:true}).waitFor();
  await closeReadyCapture();
  await selectTagView(queryPanel.locator('.query-heading').getByRole('button', {name:'刷新', exact:true}), false);
  await queryPanel.locator('.query-results').getByRole('button', {name:'从精确标签视图新任务', exact:true}).waitFor();
  pass('A single explicit exact registered tag prefills its original stable reference, even for an empty view. A same-name descendant appears only in the subtree filter; the default is editable and removable, and frozen Core saves the exact native tag record.');

  await page.close(); await vite?.close(); vite=undefined; await stop();

  const files={Home:{path:path.basename(rootPath),title:'普通首页',editable:true},...Object.fromEntries(taskDocs.map((doc,i)=>['Task'+i,{path:path.relative(root,doc.path).replaceAll('\\','/'),title:'任务'+i,editable:true}]))};

  const grants=Object.fromEntries(Object.keys(files).map(resource=>[resource,{read:true,write:true,history:true,fields:{'tasks/status':{read:true,write:true},'tasks/due':{read:true,write:true}},query:{definitions:true,definitionHistory:true,products:{title:true,types:true}}}]));

  const readers=Object.fromEntries(Object.entries(grants).map(([resource,rights])=>[resource,{...rights,write:false,fields:{'tasks/status':{read:true,write:false},'tasks/due':{read:true,write:false}}}]));

  const config={deployment:'query-organization-owned',bind:'127.0.0.1:0',root,adminTokenSha256:sha(Buffer.from(tokens.admin)),files,users:{alice:{enabled:true,tokenSha256:sha(Buffer.from(tokens.alice)),library:{styleUse:true},grants},reader:{enabled:true,tokenSha256:sha(Buffer.from(tokens.reader)),library:{styleUse:true},grants:readers}}}; const configPath=path.join(out,'server.json'); await writeFile(configPath,JSON.stringify(config,null,2)); phase='hosted'; await start(['--server-config',configPath],true); page=await browser.newPage({viewport:{width:1440,height:1100}}); await observe(page); await page.goto(await frontend(true)); await page.getByLabel('访问凭据',{exact:true}).fill(tokens.alice); await click('连接'); await click('普通首页'); await until(()=>page.locator('.embedded-query').count().then(count=>count===2)); await workspaceMode(page, 'V04 可视写作');

  await more(first.label); await click('下移此查询',query(first.label)); await expectSource(swapped,true); assert.equal(await readOwned(rootPath),original); await undo(original,true); pass('Hosted organization uses the same retained editor, exact author Draft and Undo under current independent body authorization.');

  const policy=await api('/api/hosted/admin/policy',undefined,'admin'), users=structuredClone(policy.users); users.alice.grants={}; phase='revoked'; await api('/api/hosted/admin/policy',{expectedGeneration:policy.generation,users},'admin');
  // Revocation polling may already have retired the authenticated workspace.
  // Wait for the original clearing facts instead of clicking its hidden toolbar.
  await until(()=>page.locator('#source .cm-content').count().then(count=>count===0)); assert.equal(await page.locator(authorQueryMenu).count(),0);
  if (await page.getByLabel('访问凭据',{exact:true}).isVisible()) { assert.equal(await page.locator('#workspace').isHidden(),true); result.revocationExitObserved=true; }
  else await workspaceCommand(page, 'file', '退出并清除本页缓存');

  await page.getByLabel('访问凭据',{exact:true}).fill(tokens.reader); await click('连接'); await click('普通首页'); await until(()=>page.locator('.embedded-query').count().then(count=>count===2)); await workspaceMode(page, 'V05 阅读'); await page.keyboard.press('Control+z'); await expectSource(original,true);
  const readerTaskQuery = query(tasks.label);
  const readerTask = readerTaskQuery.getByRole('button',{name:'任务甲',exact:true});
  // Opening the note can start both embedded previews alongside the reading render.
  // If the actual UI reports a busy preview, retry through its ordinary Run control.
  for (let attempt = 0; attempt < 5 && !await readerTask.isVisible(); attempt++) {
    const status = await readerTaskQuery.innerText();
    if (status.includes('请稍后再试'))
      await readerTaskQuery.getByRole('button',{name:/^(刷新结果|运行草稿查询)$/}).click();
    await readerTask.waitFor({state:'visible',timeout:2000}).catch(error=>{
      if (error.name !== 'TimeoutError') throw error;
    });
  }
  await readerTask.waitFor({state:'visible'});
  await workspaceCommand(page, 'knowledge', '查询'); const readerQuery=page.getByRole('region',{name:'托管高级查询',exact:true}); await readerQuery.waitFor({state:'visible'}); await readerQuery.getByRole('heading',{name:'托管高级 Query',exact:true}).waitFor({state:'visible'}); await readerQuery.getByLabel('查询对象 Task0',{exact:true}).waitFor({state:'visible'});
  await click('运行托管高级查询',readerQuery); const readerResult=readerQuery.getByRole('table',{name:'托管高级查询冻结结果',exact:true}); await readerResult.waitFor({state:'visible'}); await readerResult.getByRole('row').nth(1).waitFor({state:'visible'});
  const hostedFilter = readerQuery.getByRole('searchbox', {name:'按标题筛选本次已加载结果',exact:true});
  assert.equal(await hostedFilter.count(), 0);
  await readerQuery.getByText('保存定义 · current / pinned / 调用', {exact:true}).click();
  await readerQuery.getByLabel('保存查询定义对象', {exact:true}).selectOption('Home');
  await readerQuery.getByLabel('保存查询定义', {exact:true}).selectOption(tasks.key);
  await readerQuery.getByLabel('保存定义读取方式', {exact:true}).selectOption('pinned');
  await click('以此保存定义创建临时调用', readerQuery);
  for (const resource of ['Task0', 'Task1', 'Task2'])
    await readerQuery.getByLabel('查询对象 '+resource, {exact:true}).check();
  for (const product of ['title', 'types'])
    await readerQuery.getByLabel('获权语义产品 '+product, {exact:true}).check();
  await click('运行托管高级查询', readerQuery);
  await hostedFilter.waitFor();
  await readerQuery.locator('.embedded-query-result-filter').getByText(/^固定定义 /).waitFor();
  await hostedFilter.fill('任务乙');
  await readerQuery.getByText('本次已加载的 3 条结果中，有 1 条符合条件。', {exact:true}).waitFor();
  assert.equal(await readerResult.getByRole('row').count(), 2);
  await click('清除本次筛选', readerQuery);
  assert.equal(await readerResult.getByRole('row').count(), 4);
  await hostedFilter.fill('任务甲');
  await readerQuery.getByLabel('保存定义读取方式', {exact:true}).selectOption('current');
  await click('以此保存定义创建临时调用', readerQuery);
  await click('运行托管高级查询', readerQuery);
  await readerQuery.locator('.embedded-query-result-filter').getByText('当前定义（每次读取当前数据）', {exact:true}).waitFor();
  assert.equal(await hostedFilter.inputValue(), '');
  assert.equal(await readOwned(rootPath), original);
  pass('Hosted exact pinned and current results narrow only loaded authorized title rows; clearing or rerunning restores the view.');
  assert.equal(await page.locator(authorQueryMenu).count(),0); assert.equal(await page.locator('.embedded-query-builder').count(),0); assert.equal(await page.getByRole('button',{name:/独立字段权限/}).count(),0); await page.screenshot({path:path.join(out,'hosted-reader.png'),fullPage:true}); pass('Revocation clears retained query editors/data, and a reader gains neither source arrangement nor independent result-field writers.');

  await finishObservations(); result.queryCancellationWire=Object.fromEntries(runWire); result.expectedHttpErrors=[]; result.unexpectedHttpErrors=[];

  for (const error of result.httpErrors) {
    const { code, expected } = classifyHttpError(error);
    const observations = expected ? result.expectedHttpErrors : result.unexpectedHttpErrors;
    observations.push({ ...error, code });
  }

  assert.deepEqual(result.pageErrors,[]); assert.deepEqual(result.observerErrors??[],[]); assert.deepEqual(result.unexpectedHttpErrors,[]); result.completed=true;

} catch(error) { result.failure=String(error.stack??error); if(page&&!page.isClosed()) result.failureToasts=await page.evaluate(()=>window.weftextAcceptanceNotices?.()??[]).catch(()=>[]); if(page&&!page.isClosed()){await page.screenshot({path:path.join(out,'failure.png'),fullPage:true}).catch(()=>{});await writeFile(path.join(out,'failure.html'),await page.content().catch(()=>''));} throw error; }

finally { await browser?.close(); await vite?.close(); await stop(); await writeFile(path.join(out,'results.json'),stringifyServeJson(result, 2)); await writeFile(path.join(out,'server.stderr.log'),stderr); console.log(JSON.stringify({out,completed:result.completed,cases:result.cases.length,failure:result.failure})); }
