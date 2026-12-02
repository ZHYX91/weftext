import { workspaceTab, workspaceCommand, workspaceMode } from './_workspace_browser.mjs';
import { spawnServe, serveReady, stopServe, stringifyServeJson } from './_cli_serve.mjs';
import { createdDocument } from './_creation_result.mjs';
// Real hosted history/navigation consumer checks. Every process, library,
// browser context and evidence path is owned by this run; no ambient server.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createHash, randomUUID, randomBytes } from 'node:crypto';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url), { chromium } = require(process.env.WEFTEXT_PLAYWRIGHT_MODULE || 'playwright');
const exe = path.resolve(process.argv[2]), out = path.resolve(process.argv[3]);
await mkdir(out, { recursive: false });
const sha = bytes => createHash('sha256').update(bytes).digest('hex'), pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const result = { exe, sha256: sha(await readFile(exe)), version: execFileSync(exe, ['--version'], { windowsHide: true }).toString().trim(), cases: [], pageErrors: [], consoleErrors: [], completed: false };
const token = Object.fromEntries(['alice', 'bob', 'carol', 'admin'].map(actor => [actor, randomBytes(32).toString('hex')]));
let local, server, browser, page, base, localToken, stderr = '', localConsumerCalls = 0, config, configPath, data;
const routeErrors = [], heldRoutes = [], networkRecent = [], pendingNetwork = new Map();
async function start(args, hosted = false) {
  const child = spawnServe(exe, args, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }); let stdout = '';
  child.stdout.on('data', bytes => stdout += bytes); child.stderr.on('data', bytes => stderr += bytes);
  for (let i = 0; i < 300; i++) { const match = serveReady(child); if (match) { base = match.base; localToken = match.token; return child; } if (child.exitCode !== null) throw new Error(stderr); await pause(100); }
  await stopServe(child); throw new Error('startup timeout');
}
async function stop(child) { await stopServe(child); }
async function api(route, body, actor = 'alice', expected = 200) { const response = await fetch(base + route, { method: body === undefined ? 'GET' : 'POST', headers: { 'Content-Type': 'application/json', ...(actor ? { Authorization: 'Bearer ' + token[actor] } : { 'X-Weftext-Token': localToken }) }, body: body === undefined ? undefined : JSON.stringify(body) }); const value = await response.json(); assert.equal(response.status, expected, JSON.stringify(value)); return value; }
async function click(name, target = page) { await target.getByRole('button', { name, exact: true }).click(); }
async function inspector(id, tab, label, target = page) { const panel = target.locator('#' + id); if (!(await panel.isVisible())) await workspaceCommand(target, tab, label); await panel.waitFor({ state: 'visible' }); return panel; }
async function ready(target = page) { await inspector('office', 'file', '办公输出与导入', target); await target.getByLabel('Office 输出格式', { exact: true }).waitFor(); await target.waitForLoadState('networkidle'); }
async function connected(target, actor) { await target.goto(base); await target.getByLabel('访问凭据', { exact: true }).fill(token[actor]); await click('连接', target); await ready(target); }
async function author(resource = 'shared', target = page) { await ready(target); const opened = target.waitForResponse(response => response.url().endsWith('/api/hosted/open') && response.request().postDataJSON()?.resource === resource); await click(resource === 'shared' ? '共同正文' : '独立正文', target); assert.equal((await opened).status(), 200); await workspaceMode(target, 'V01 源码'); await target.locator('#source .cm-content').waitFor(); await target.waitForFunction(title => document.querySelector('#title').textContent === title && !document.querySelector('#reopen').disabled, resource === 'shared' ? '共同正文' : '独立正文'); }
async function draft(resource = 'shared', target = page) { return target.evaluate(resource => { const keys = Object.keys(sessionStorage).filter(key => key.startsWith('weftext-hosted-draft:') && key.endsWith(':' + resource)); return keys.length ? JSON.parse(sessionStorage[keys.at(-1)]) : null; }, resource); }
async function records() { return page.evaluate(() => { const keys = Object.keys(sessionStorage).filter(key => key.startsWith('weftext-hosted-history:') && key.endsWith(':restores')); return keys.length ? JSON.parse(sessionStorage[keys.at(-1)]) : []; }); }
async function waitSource(source, resource = 'shared') { await page.waitForFunction(({ source, resource }) => Object.keys(sessionStorage).filter(key => key.startsWith('weftext-hosted-draft:') && key.endsWith(':' + resource)).some(key => JSON.parse(sessionStorage[key]).source === source), { source, resource }); }
async function append(text) { const before = (await draft()).source; const editor = page.locator('#source .cm-content'); await editor.press('ControlOrMeta+End'); await editor.press('End'); await editor.press('Enter'); await editor.pressSequentially(text); const after = (await draft()).source; assert.ok(after.includes(text)); assert.ok(after.startsWith(before)); return after; }
async function replaceSource(source) { const editor = page.locator('#source .cm-content'); await editor.press('ControlOrMeta+a'); await editor.insertText(source); await waitSource(source); }
async function saved() { const received = page.waitForResponse(response => response.url().endsWith('/api/hosted/save')); await click('保存'); const response = await received; assert.equal(response.status(), 200); const value = await response.json(); assert.equal(value.status, 'committed'); await page.locator('#status').filter({ hasText: '已保存' }).waitFor(); return value; }
async function timeline() { const response = page.waitForResponse(response => response.url().endsWith('/api/hosted/history/list')); await workspaceCommand(page, 'review', '保存历史'); const value = await (await response).json(); await page.locator('#history-list [data-version-id]').first().waitFor(); return value; }
async function selectVersion(id) { const response = page.waitForResponse(response => response.url().endsWith('/api/hosted/history/read') && response.request().postDataJSON()?.versionId === id); await page.locator(`#history-list [data-version-id="${id}"]`).click(); const value = await (await response).json(); await page.getByRole('button', { name: '恢复这个历史版本', exact: true }).waitFor(); return value; }
async function prepare(id) { await timeline(); await selectVersion(id); await click('恢复这个历史版本'); await page.getByRole('dialog', { name: '托管历史恢复确认', exact: true }).waitFor(); await page.getByLabel('保护当前草稿并恢复历史', { exact: true }).check(); }
async function restored(id) { await prepare(id); const response = page.waitForResponse(response => response.url().endsWith('/api/hosted/history/restore')); await click('确认历史恢复并新保存'); const value = await (await response).json(); assert.equal(value.status, 'committed'); await page.waitForFunction(id => Object.keys(sessionStorage).filter(key => key.startsWith('weftext-hosted-history:')).some(key => JSON.parse(sessionStorage[key]).some(record => record.request.operationId === id && record.acknowledged)), value.operationId); return value; }
async function original(id) { return api('/api/hosted/history/status', { resource: 'shared', operationId: id }); }
async function closeDocument(doc, actor = 'alice') { await api('/api/hosted/close', { sessionId: doc.sessionId }, actor); }
async function current() { const doc = await api('/api/hosted/open', { resource: 'shared' }); await closeDocument(doc); return doc; }
async function coreDraft(source) { for (let i = 0; i < 50; i++) { const doc = await current(); if (doc.recoveredDraft === source) return doc; await pause(100); } throw new Error('latest buffer never reached the actor Draft'); }
async function comparisonBasis(originalSessionId, observed) {
  const reread = page.locator('#comparison-reread'), rebase = page.locator('#rebase');
  if (observed.sessionId === originalSessionId) {
    assert.equal(await reread.isHidden(), true);
    assert.equal(await rebase.isEnabled(), true);
    return observed;
  }
  await reread.waitFor();
  assert.equal(await rebase.isDisabled(), true);
  const openedResponse = page.waitForResponse(reply => reply.url().endsWith('/api/hosted/open')
    && reply.request().postDataJSON()?.resource === 'shared' && !reply.request().postDataJSON()?.sessionId);
  await reread.click();
  const reply = await openedResponse;
  assert.equal(reply.status(), 200);
  const opened = await reply.json();
  assert.notEqual(opened.sessionId, originalSessionId);
  assert.notEqual(opened.sessionId, observed.sessionId);
  assert.equal(opened.source, observed.source);
  await reread.waitFor({ state: 'hidden' });
  await page.waitForFunction(() => !document.querySelector('#rebase').disabled);
  assert.equal(await page.locator('#current').textContent(), opened.source);
  return opened;
}
async function confirmComparison(sessionId, source) {
  const response = page.waitForResponse(reply => reply.url().endsWith('/api/hosted/draft/resolve'));
  await page.locator('#rebase').click();
  const reply = await response;
  assert.equal(reply.status(), 200);
  assert.equal((await reply.json()).status, 'draftRebased');
  assert.deepEqual(reply.request().postDataJSON(), { sessionId, source });
  await page.locator('#comparison').waitFor({ state: 'hidden' });
}
async function policy(edit) { const current = await api('/api/hosted/admin/policy', undefined, 'admin'); edit(current.users); return api('/api/hosted/admin/policy', { expectedGeneration: current.generation, users: current.users }, 'admin'); }
function heldRoute(pattern, match = () => true) {
  let release, report; const observed = new Promise(resolve => report = resolve), resumed = new Promise(resolve => release = resolve);
  const handler = async route => { if (!match(route.request().postDataJSON())) return route.continue(); try { const response = await route.fetch(), body = await response.json(); assert.equal(response.status(), 200, JSON.stringify(body)); report({ body, request: route.request().postDataJSON() }); await resumed; await route.fulfill({ response }); } catch (error) { routeErrors.push(String(error)); report({ error }); await route.abort('failed').catch(() => {}); } };
  const held = { pattern, handler, observed, release: () => release() }; heldRoutes.push(held); return held;
}
async function restart(change = () => {}) { const previous = base; config.bind = new URL(base).host; change(config); await writeFile(configPath, JSON.stringify(config, null, 2)); await stop(server); server = null; server = await start(['--data-dir', data, '--server-config', configPath], true); assert.equal(base, previous); }
async function lostRestore(id) { await prepare(id); let captured; const done = new Promise(resolve => page.route('**/api/hosted/history/restore', async route => { try { const response = await route.fetch(); assert.equal(response.status(), 200); captured = { body: await response.json(), request: route.request().postDataJSON() }; await route.abort('failed'); } catch (error) { routeErrors.push(String(error)); } finally { resolve(); } })); await click('确认历史恢复并新保存'); await done; await page.unroute('**/api/hosted/history/restore'); assert.ok(captured); await page.waitForFunction(() => document.querySelector('.history-status')?.textContent.includes('fetch')); return captured; }
try {
  data = path.join(out, 'state'); const root = path.join(out, 'library'); local = await start(['--data-dir', data]); await api('/api/library/create', { path: root, operationId: randomUUID() }, null);
  const shared = createdDocument(await api('/api/note/create', { root, parent: root, name: 'Shared', operationId: randomUUID() }, null)), other = createdDocument(await api('/api/note/create', { root, parent: root, name: 'Other', operationId: randomUUID() }, null)), hidden = createdDocument(await api('/api/note/create', { root, parent: root, name: 'Hidden', operationId: randomUUID() }, null));
  const inventory = await api('/api/library/open', { path: root }, null), sharedRef = `weftext-node://${inventory.workspaceId}/${shared.nodeId}`, otherRef = `weftext-node://${inventory.workspaceId}/${other.nodeId}`, hiddenRef = `weftext-node://${inventory.workspaceId}/${hidden.nodeId}`;
  const sources = Object.fromEntries(['A', 'B', 'C'].map(letter => [letter, `#metadata((id: "${shared.nodeId}", types: ("note",))) <weftext>\r\n\r\n= 版本 ${letter}🌿\r\n准确正文 ${letter} 中文😀。\r\n\r\n#link("${otherRef}")[跳转获权目标]\r\n#link("${hiddenRef}")[跳转隐藏目标]\r\n#link("https://example.com/")[外部网页]\r\n`]));
  let basis = shared.baseId; for (const source of Object.values(sources)) { const receipt = await api('/api/save', { sessionId: shared.sessionId, baseId: basis, source, operationId: randomUUID() }, null); basis = receipt.baseId; }
  const otherSource = `#metadata((id: "${other.nodeId}", types: ("note",))) <weftext>\r\n独立目标中文🌿\r\n`, hiddenSource = `#metadata((id: "${hidden.nodeId}", types: ("note",))) <weftext>\r\nHIDDEN_BODY_UNAUTHORIZED_637\r\n`;
  await api('/api/save', { sessionId: other.sessionId, baseId: other.baseId, source: otherSource, operationId: randomUUID() }, null); await api('/api/save', { sessionId: hidden.sessionId, baseId: hidden.baseId, source: hiddenSource, operationId: randomUUID() }, null); await stop(local); local = null;
  config = { deployment: 'history-browser', bind: '127.0.0.1:0', root, adminTokenSha256: sha(token.admin), files: { shared: { path: 'Shared/Shared.typ', title: '共同正文', editable: true }, other: { path: 'Other/Other.typ', title: '独立正文', editable: true }, hidden: { path: 'Hidden/Hidden.typ', title: '隐藏正文', editable: true } }, users: {
    alice: { enabled: true, tokenSha256: sha(token.alice), grants: { shared: { read: true, write: true, history: true }, other: { read: true, write: true, history: true } } },
    bob: { enabled: true, tokenSha256: sha(token.bob), grants: { shared: { read: true, history: true } } },
    carol: { enabled: true, tokenSha256: sha(token.carol), grants: { shared: { read: true } } },
  } }; configPath = path.join(out, 'server.json'); await writeFile(configPath, JSON.stringify(config, null, 2)); server = await start(['--data-dir', data, '--server-config', configPath], true);
  const initialDoc = await api('/api/hosted/open', { resource: 'shared' }), initialTimeline = await api('/api/hosted/history/list', { sessionId: initialDoc.sessionId }), version = {};
  for (const row of initialTimeline.versions.filter(row => row.status === 'available')) { const read = await api('/api/hosted/history/read', { sessionId: initialDoc.sessionId, versionId: row.versionId }); for (const letter of ['A', 'B', 'C']) if (read.source === sources[letter]) version[letter] = row.versionId; }
  assert.deepEqual(Object.keys(version).sort(), ['A', 'B', 'C']); await closeDocument(initialDoc);
  browser = await chromium.launch({ channel: 'chrome', headless: true }); result.browser = browser.version(); const context = await browser.newContext({ viewport: { width: 1440, height: 1100 } }), bobContext = await browser.newContext({ viewport: { width: 1280, height: 1050 } }), carolContext = await browser.newContext({ viewport: { width: 1280, height: 1050 } }); page = await context.newPage(); const bob = await bobContext.newPage(), carol = await carolContext.newPage();
  for (const target of [page, bob, carol]) {
    target.on('request', req => { const pathname = new URL(req.url()).pathname; if (pathname.startsWith('/api/hosted/')) { pendingNetwork.set(req, { path: pathname, started: Date.now() }); networkRecent.push({ event: 'request', path: pathname, at: Date.now() }); } });
    target.on('requestfinished', req => { pendingNetwork.delete(req); }); target.on('requestfailed', req => { pendingNetwork.delete(req); });
    target.on('response', reply => { const pathname = new URL(reply.url()).pathname; if (pathname.startsWith('/api/hosted/')) networkRecent.push({ event: 'response', path: pathname, status: reply.status(), at: Date.now() }); });
  }
  for (const target of [page, bob, carol]) { target.setDefaultTimeout(15000); target.on('pageerror', error => result.pageErrors.push(String(error))); target.on('console', message => { if (message.type() === 'error') result.consoleErrors.push(message.text()); }); target.on('dialog', dialog => dialog.accept()); target.on('request', request => { const pathname = new URL(request.url()).pathname; if (pathname.startsWith('/api/') && !pathname.startsWith('/api/hosted/')) localConsumerCalls++; }); }
  await connected(bob, 'bob'); await author('shared', bob); await workspaceCommand(bob, 'review', '保存历史'); await bob.locator(`#history-list [data-version-id="${version.A}"]`).click(); await bob.getByRole('button', { name: '恢复这个历史版本', exact: true }).waitFor(); assert.equal(await bob.getByRole('button', { name: '恢复这个历史版本', exact: true }).isDisabled(), true); assert.equal(await bob.locator('#save').isDisabled(), true);
  await connected(carol, 'carol'); await author('shared', carol); assert.equal(await carol.locator('#history').isDisabled(), true); assert.equal(await carol.locator('#save').isDisabled(), true);
  await connected(page, 'alice'); await author(); await inspector('knowledge-links', 'knowledge', '知识链接'); await page.getByLabel('当前获权稳定笔记链接', { exact: true }).waitFor(); assert.equal(await page.getByLabel('当前获权稳定笔记链接', { exact: true }).inputValue(), sharedRef); assert.ok(!(await page.locator('body').innerText()).includes('HIDDEN_BODY_UNAUTHORIZED_637'));
  await timeline(); assert.equal((await selectVersion(version.A)).source, sources.A); await page.getByLabel('历史比较对象', { exact: true }).selectOption('saved'); await click('比较所选历史版本'); await page.getByText('固定当前已保存版本', { exact: true }).waitFor(); assert.equal(await page.locator('.history-comparison > section').nth(1).locator('pre').textContent(), sources.C);
  const fixedDraft = await append('固定比较个人草稿 D'); await page.getByLabel('历史比较对象', { exact: true }).selectOption('draft'); const compared = page.waitForResponse(response => response.url().endsWith('/api/hosted/history/compare-draft')); await click('比较所选历史版本'); const comparison = await (await compared).json(); assert.equal(comparison.current.source, fixedDraft); assert.equal(comparison.current.sourceHash, sha(fixedDraft)); await page.getByText(/固定个人草稿快照/).waitFor(); const newer = await append('比较后输入 E'); assert.equal(await page.locator('.history-comparison > section').nth(1).locator('pre').textContent(), fixedDraft); assert.equal((await current()).source, sources.C); await page.locator('#source .cm-content').press('ControlOrMeta+z'); await waitSource(fixedDraft); await page.locator('#source .cm-content').press('ControlOrMeta+z'); await waitSource(sources.C); assert.notEqual(newer, fixedDraft);
  result.cases.push('history requires independent read rights; read-only users compare but cannot restore; exact saved and registered Draft comparisons remain frozen through later input and preserve original Undo');

  const clean = await restored(version.A); await waitSource(sources.A); assert.equal(clean.resultBasis, 'current'); await page.locator('#source .cm-content').press('ControlOrMeta+z'); await waitSource(sources.C); await saved(); assert.equal((await current()).source, sources.C); for (const [letter, id] of Object.entries(version)) { const doc = await api('/api/hosted/open', { resource: 'shared' }); assert.equal((await api('/api/hosted/history/read', { sessionId: doc.sessionId, versionId: id })).source, sources[letter]); await closeDocument(doc); }
  result.cases.push('clean restore is one new save and one shared-buffer Undo; Undo creates a personal Draft and explicit Save preserves all A/B/C later history');

  const dirty = await append('恢复前个人 D'); await prepare(version.A); const held = heldRoute('**/api/hosted/history/restore'); await page.route(held.pattern, held.handler); await click('确认历史恢复并新保存'); const committed = await held.observed; assert.ok(!committed.error); assert.equal(committed.request.source, dirty); const lateE = await append('恢复在途新输入 E'); assert.equal(await page.locator('#save').isDisabled(), true);
  const draftHeld = heldRoute('**/api/hosted/draft', body => body.source === lateE);
  await page.route(draftHeld.pattern, draftHeld.handler);
  const dirtyObservedResponse = page.waitForResponse(reply => reply.url().endsWith('/api/hosted/open')
    && reply.request().postDataJSON()?.sessionId === committed.request.sessionId);
  held.release();
  const persistedE = await draftHeld.observed;
  assert.ok(!persistedE.error);
  assert.equal(persistedE.request.sessionId, committed.request.sessionId);
  const lateF = await append('新会话草稿请求期间 F');
  await pause(1050);
  draftHeld.release();
  await page.unroute(held.pattern);
  await page.unroute(draftHeld.pattern);
  await page.waitForFunction(id => Object.keys(sessionStorage).filter(key => key.startsWith('weftext-hosted-history:')).some(key => JSON.parse(sessionStorage[key]).some(record => record.request.operationId === id && record.acknowledged)), committed.body.operationId);

  await page.locator('#comparison').waitFor();
  assert.equal(await page.locator('#current').textContent(), sources.A);
  assert.equal(await page.locator('#save').isDisabled(), true);
  const retainedF = await draft();
  assert.equal(retainedF.source, lateF);
  assert.equal(retainedF.baseSource, sources.C);
  const beforeComparison = await coreDraft(lateE);
  assert.equal(beforeComparison.source, sources.A);
  assert.equal(beforeComparison.recoveredDraft, lateE);
  const dirtyRecord = (await records()).find(record => record.request.operationId === committed.body.operationId);
  assert.equal(dirtyRecord.request.source, dirty);
  assert.ok(dirtyRecord.status.result.protectedDrafts.some(item => item.source === dirty));
  assert.equal(dirtyRecord.basis.baseSource, sources.C);

  const dirtyObservedReply = await dirtyObservedResponse;
  assert.equal(dirtyObservedReply.status(), 200);
  const dirtyBasis = await comparisonBasis(committed.request.sessionId, await dirtyObservedReply.json());
  assert.equal((await draft()).source, lateF);
  await confirmComparison(dirtyBasis.sessionId, lateF);
  const confirmedF = await coreDraft(lateF);
  assert.equal(confirmedF.source, sources.A);
  assert.equal((await draft()).baseSource, sources.A);
  await saved();
  assert.equal((await current()).source, lateF);
  await click('清除本标签页已核对的恢复记录'); assert.deepEqual(await records(), []);
  result.cases.push('dirty restore protects original C/D and persists E; later F stays in the shared buffer on base C with Save blocked until exact explicit comparison; confirmation records F as the actor Draft on A before a separate Save commits F');

  const lost = await lostRestore(version.B); assert.equal(lost.body.status, 'committed'); const oldId = lost.request.operationId; await restart(); await page.reload(); await ready(); await workspaceCommand(page, 'file', '时间线'); await page.getByLabel('原历史恢复操作', { exact: true }).selectOption(oldId); await click('查询原历史恢复'); assert.equal((await original(oldId)).status, 'committed'); assert.equal(await page.locator('#source .cm-content').count(), 0); await author(); await inspector('history-list', 'review', '保存历史'); await click('核对并应用原恢复回执'); await page.waitForFunction(id => Object.keys(sessionStorage).filter(key => key.startsWith('weftext-hosted-history:')).some(key => JSON.parse(sessionStorage[key]).some(record => record.request.operationId === id && record.acknowledged)), oldId); await waitSource(sources.B); assert.equal((await original(oldId)).status, 'committed'); const lostRecord = (await records()).find(record => record.request.operationId === oldId); assert.deepEqual(lostRecord.request, lost.request); assert.equal(await page.getByRole('button', { name: '按原编号重试历史恢复', exact: true }).isDisabled(), true); await page.screenshot({ path: path.join(out, 'success-ui.png'), fullPage: true });
  result.cases.push('lost committed restore survives page and server restart under its exact original ID/request; independent status works before source open and explicit current receipt adoption never resaves the version');

  const supersededDraft = await append('保留的 superseded 个人草稿');
  await prepare(version.A);
  const old = heldRoute('**/api/hosted/history/restore');
  await page.route(old.pattern, old.handler);
  await click('确认历史恢复并新保存');
  const oldResult = await old.observed;
  assert.ok(!oldResult.error);
  const externalDoc = await api('/api/hosted/open', { resource: 'shared' });
  const externalSource = sources.C + '\r\n后来已保存 F';
  await api('/api/hosted/save', { sessionId: externalDoc.sessionId, baseId: externalDoc.baseId, source: externalSource, operationId: randomUUID() });
  await closeDocument(externalDoc);
  const freshOpen = page.waitForResponse(reply => reply.url().endsWith('/api/hosted/open')
    && reply.request().postDataJSON()?.sessionId === oldResult.request.sessionId);
  old.release();
  const freshReply = await freshOpen;
  assert.equal(freshReply.status(), 200);
  const reopened = await freshReply.json();
  assert.notEqual(reopened.sessionId, oldResult.request.sessionId);
  assert.equal(reopened.source, externalSource);
  await page.locator('#comparison').waitFor();
  await page.unroute(old.pattern);
  await page.waitForFunction(id => Object.keys(sessionStorage).filter(key => key.startsWith('weftext-hosted-history:')).some(key => JSON.parse(sessionStorage[key]).some(record => record.request.operationId === id && record.acknowledged)), oldResult.request.operationId);
  assert.equal(await page.locator('#current').textContent(), externalSource);
  assert.equal((await draft()).source, supersededDraft);
  assert.equal((await draft()).baseSource, sources.B);
  assert.equal((await original(oldResult.request.operationId)).resultBasis, 'superseded');
  assert.equal(await page.locator('#save').isDisabled(), true);
  const currentBasis = await comparisonBasis(oldResult.request.sessionId, reopened);
  assert.equal((await draft()).source, supersededDraft);
  assert.equal((await draft()).baseSource, sources.B);
  assert.equal(await page.locator('#save').isDisabled(), true);
  await confirmComparison(currentBasis.sessionId, supersededDraft);
  assert.equal((await coreDraft(supersededDraft)).source, externalSource);
  const nextSave = page.waitForRequest(request => request.url().endsWith('/api/hosted/save'));
  await saved();
  const nextSaveRequest = (await nextSave).postDataJSON();
  assert.equal(nextSaveRequest.sessionId, currentBasis.sessionId);
  assert.equal(nextSaveRequest.baseId, currentBasis.baseId);
  assert.equal((await current()).source, supersededDraft);
  result.cases.push('a later saved F makes the original restore superseded: keep B and the author Draft until an explicit reread installs the current writer; comparison and Save use its exact session and Base');

  let restoreRequests = 0; const counted = request => { if (request.url().endsWith('/api/hosted/history/restore')) restoreRequests++; }; page.on('request', counted); await prepare(version.A); const untouched = (await draft()).source; await page.evaluate(() => { window.historySet = Storage.prototype.setItem; Storage.prototype.setItem = function(key, value) { if (key.startsWith('weftext-hosted-history:')) throw new DOMException('injected retention failure', 'QuotaExceededError'); return window.historySet.call(this, key, value); }; }); await click('确认历史恢复并新保存'); await page.locator('.history-status').filter({ hasText: '尚未发送恢复' }).waitFor(); assert.equal(restoreRequests, 0); assert.equal((await draft()).source, untouched); assert.equal((await current()).source, untouched); await page.evaluate(() => { Storage.prototype.setItem = window.historySet; delete window.historySet; }); await click('取消历史恢复'); page.off('request', counted);
  result.cases.push('cache quota failure refuses history restore before any effect or unknown operation; author buffer and saved source remain intact');

  const navigationDraft = await append('导航前保留 Draft'); await workspaceMode(page, 'V05 阅读'); await page.locator('#source a[title="' + otherRef + '"]').waitFor(); const resolved = page.waitForResponse(response => response.url().endsWith('/api/hosted/navigation/resolve')); await page.locator('#source a[title="' + otherRef + '"]').click(); assert.equal((await resolved).status(), 200); await page.locator('#title').filter({ hasText: '独立正文' }).waitFor(); assert.equal((await draft('shared')).source, navigationDraft); assert.equal((await current()).source, untouched); await author(); await waitSource(navigationDraft); await workspaceMode(page, 'V05 阅读'); const denied = page.waitForResponse(response => response.url().endsWith('/api/hosted/navigation/resolve')); await page.locator('#source a[title="' + hiddenRef + '"]').click(); assert.equal((await denied).status(), 404); assert.equal(await page.locator('#title').textContent(), '共同正文'); assert.equal((await draft()).source, navigationDraft); assert.equal(await page.locator('#source a[href="https://example.com/"]').count(), 1); assert.equal(await page.getByLabel('当前获权稳定笔记链接', { exact: true }).inputValue(), sharedRef); await workspaceMode(page, 'V01 源码'); await saved();
  result.cases.push('rendered stable Node Ref and native rich links resolve then open only currently authorized configured targets; navigation preserves original Draft, hidden target denial preserves source, and HTTPS links remain external; no clipboard was written');

  const remapped = await lostRestore(version.A); await restart(value => { const oldPath = value.files.shared.path; value.files.shared.path = value.files.other.path; value.files.other.path = oldPath; }); await page.reload(); await ready(); await workspaceCommand(page, 'file', '时间线'); await page.getByLabel('原历史恢复操作', { exact: true }).selectOption(remapped.request.operationId); await click('查询原历史恢复'); const unavailable = await original(remapped.request.operationId); assert.equal(unavailable.status, 'committed'); assert.equal(unavailable.resultStatus, 'unavailable'); assert.equal(unavailable.result, undefined); assert.equal(await page.getByRole('button', { name: '核对并应用原恢复回执', exact: true }).isDisabled(), true); await author(); await inspector('history-list', 'review', '保存历史'); await click('结束本页回执应用，重新核对当前稿'); await page.waitForFunction(id => Object.keys(sessionStorage).filter(key => key.startsWith('weftext-hosted-history:')).some(key => JSON.parse(sessionStorage[key]).some(record => record.request.operationId === id && record.acknowledged)), remapped.request.operationId); await page.locator('#comparison').waitFor(); assert.equal(await page.locator('#current').textContent(), otherSource); assert.equal(await page.locator('#save').isDisabled(), true); const remapRecord = (await records()).find(record => record.request.operationId === remapped.request.operationId); assert.equal(remapRecord.acknowledged, true); assert.equal(remapRecord.basis.baseSource, navigationDraft); assert.equal(remapRecord.request.source, navigationDraft); assert.equal((await original(remapped.request.operationId)).status, 'committed');
  result.cases.push('configured owner remap retains original committed fact but hides its result; explicit finish reopens only current owner, preserves original request/basis and requires comparison before ordinary Save');

  const newTimeline = await timeline(), readableVersion = newTimeline.versions.find(row => row.status === 'available'); assert.ok(readableVersion); const heldRead = heldRoute('**/api/hosted/history/read'); await page.route(heldRead.pattern, heldRead.handler); await page.locator(`#history-list [data-version-id="${readableVersion.versionId}"]`).click(); const frozenRead = await heldRead.observed; assert.ok(!frozenRead.error); const oldEpoch = await page.evaluate(() => JSON.parse(sessionStorage.getItem('weftext-hosted-identity')).generation), oldKeys = await page.evaluate(() => Object.keys(sessionStorage).filter(key => /^weftext-hosted-(history|draft):/.test(key)));
  await page.evaluate(() => { window.historyRemove = Storage.prototype.removeItem; Storage.prototype.removeItem = function(key) { if (/^weftext-hosted-(history|draft):/.test(key)) throw new DOMException('injected removal failure', 'SecurityError'); return window.historyRemove.call(this, key); }; }); await policy(users => users.alice.grants = {}); await page.locator('#status').filter({ hasText: '浏览器拒绝删除部分恢复缓存' }).waitFor({ timeout: 12000 }); heldRead.release(); await pause(400); await page.unroute(heldRead.pattern); assert.equal(await page.locator('#history-list').isHidden(), true); assert.notEqual(await page.locator('#history-list').getAttribute('hidden'), null); assert.equal(await page.locator('#source .cm-content').count(), 0); assert.equal(await page.locator('#stable-link').isHidden(), true); assert.notEqual(await page.locator('#stable-link').getAttribute('hidden'), null); assert.equal(await page.locator('dialog.history-restore').count(), 0); assert.ok(await page.evaluate(keys => keys.every(key => sessionStorage.getItem(key) !== null), oldKeys)); await page.waitForFunction(epoch => JSON.parse(sessionStorage.getItem('weftext-hosted-identity')).generation > epoch, oldEpoch, { timeout: 12000 }); await page.reload(); await ready(); assert.equal(await page.locator('#history-list').isHidden(), true); assert.notEqual(await page.locator('#history-list').getAttribute('hidden'), null); assert.equal(await page.locator('#source .cm-content').count(), 0); assert.equal(await page.locator('#stable-link').isHidden(), true); assert.notEqual(await page.locator('#stable-link').getAttribute('hidden'), null); assert.ok(!(await page.locator('body').innerText()).includes(remapped.request.operationId)); assert.ok(await page.evaluate(keys => keys.every(key => sessionStorage.getItem(key) !== null), oldKeys));
  result.cases.push('revocation disposes history/source/Ref and modal before held delivery; failed removeItem reports remaining cache accurately, while server actor epoch isolates those bytes after reload');
  assert.equal(localConsumerCalls, 0); assert.deepEqual(result.pageErrors, []); assert.deepEqual(routeErrors, []); result.completed = true;
} catch (error) { result.failure = String(error.stack ?? error); result.pendingNetwork = [...pendingNetwork.values()].map(value => ({ ...value, elapsedMs: Date.now() - value.started })); result.networkRecent = networkRecent.slice(-100); if (page) await page.screenshot({ path: path.join(out, 'failure.png'), fullPage: true }).catch(() => {}); throw error; }
finally { heldRoutes.forEach(held => held.release()); await browser?.close(); await stop(local); await stop(server); result.routeErrors = routeErrors; result.localConsumerCalls = localConsumerCalls; result.stderrBytes = Buffer.byteLength(stderr); result.ownedProcessesClosed = (!browser || !browser.isConnected()) && (!local || local.exitCode !== null || local.signalCode !== null) && (!server || server.exitCode !== null || server.signalCode !== null); await writeFile(path.join(out, 'results.json'), stringifyServeJson(result, 2)); await writeFile(path.join(out, 'server.stderr.log'), stderr); console.log(JSON.stringify({ out, cases: result.cases, completed: result.completed, pageErrors: result.pageErrors })); }
