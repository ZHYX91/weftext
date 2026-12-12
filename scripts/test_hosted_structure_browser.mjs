import { prepareHostedFixture, startHostedFixture } from './_hosted_browser_fixture.mjs';
import { workspaceTab, workspaceCommand, workspaceMode } from './_workspace_browser.mjs';
import { stopServe, stringifyServeJson } from './_cli_serve.mjs';
// Owned headless structure acceptance; local APIs establish only the fixture.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url), { chromium } = require(process.env.WEFTEXT_PLAYWRIGHT_MODULE || 'playwright'), python = process.env.WEFTEXT_PYTHON;
assert.ok(python && path.isAbsolute(python), 'Use the generic absolute Python runtime');
const exe = path.resolve(process.argv[2]), out = path.resolve(process.argv[3]);
await mkdir(out, { recursive: false });
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const remaining = process.argv.includes('--remaining');
const first = process.argv.includes('--first'); assert.ok(!(remaining && first), 'Choose one run scope');
const result = { exe, sha256: sha(await readFile(exe)), version: execFileSync(exe, ['--version'], { windowsHide: true }).toString().trim(), runScope: remaining ? 'remaining groups, fresh owned fixture' : first ? 'first groups, fresh owned fixture' : 'all structure groups', cases: [], pageErrors: [], consoleErrors: [], completed: false };

let fixture, server, browser, page, observer, base, stderr = '', localCalls = 0; const routeErrors = [], holders = [];
async function start() {
  const ready = await startHostedFixture(exe, fixture, bytes => { stderr += bytes; });
  base = ready.base;
  return ready.child;
}
async function api(route, body, actor = 'alice', expected = 200) { const response = await fetch(base + '/api/hosted/' + route, { method: body === undefined ? 'GET' : 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + fixture.tokens[actor] }, body: body === undefined ? undefined : JSON.stringify(body) }); const value = await response.json(); assert.equal(response.status, expected, JSON.stringify(value)); return value; }
async function policy(edit) { const old = await api('admin/policy', undefined, 'admin'); edit(old.users); return api('admin/policy', { expectedGeneration: old.generation, users: old.users }, 'admin'); }
const response = (target, predicate) => { const promise = target.waitForResponse(predicate, { timeout: 30000 }); promise.catch(() => {}); return promise; };
const click = (name, target = page) => target.getByRole('button', { name, exact: true }).click();
const field = (name, target = page) => target.getByLabel(name, { exact: true });
async function inspector(id, tab, label, target = page) { const panel = target.locator('#' + id); if (!(await panel.isVisible())) await workspaceCommand(target, tab, label); await panel.waitFor({ state: 'visible' }); return panel; }
async function ready(target = page) { await inspector('structure', 'file', '结构', target); await field('托管结构目录完整性', target).filter({ hasText: /完整|部分可用/ }).waitFor(); }
async function connected(target, actor) { if (await target.locator('#workspace').isVisible()) await workspaceTab(target, 'file'); if (await target.locator('#logout').isVisible()) { await ready(target); await workspaceCommand(target, 'file', '退出并清除本页缓存'); } else { await target.goto(base); if (await target.evaluate(() => !!sessionStorage.getItem('weftext-hosted-token'))) { await ready(target); await workspaceCommand(target, 'file', '退出并清除本页缓存'); } } await field('访问凭据', target).fill(fixture.tokens[actor]); await click('连接', target); await ready(target); }
async function author(resource = 'Shared', target = page, referenceReady = true) { const opened = response(target, r => r.url().endsWith('/api/hosted/open') && r.request().postDataJSON()?.resource === resource); await target.locator('#documents').getByRole('button', { name: resource, exact: true }).click(); assert.equal((await opened).status(), 200); await target.waitForFunction(title => document.querySelector('#title')?.textContent === title && !document.querySelector('#reopen').disabled, resource); await workspaceMode(target, 'V01 源码'); await target.locator('#source .cm-content').waitFor(); if (referenceReady) await target.waitForFunction(() => document.querySelector('#node-reference')?.value.startsWith('weftext-node://')); }
async function cache(kind, resource = 'state', target = page) { return target.evaluate(({ kind, resource }) => { const me = JSON.parse(sessionStorage.getItem('weftext-hosted-identity')), key = `weftext-hosted-${kind}:${encodeURIComponent(me.deployment)}:${encodeURIComponent(me.actor)}:g${me.generation}:${resource}`; return JSON.parse(sessionStorage.getItem(key) ?? 'null'); }, { kind, resource }); }
async function waitSource(source, resource, target = page) { await target.waitForFunction(({ source, resource }) => { const me = JSON.parse(sessionStorage.getItem('weftext-hosted-identity')), key = `weftext-hosted-draft:${encodeURIComponent(me.deployment)}:${encodeURIComponent(me.actor)}:g${me.generation}:${resource}`; return JSON.parse(sessionStorage.getItem(key) ?? '{}').source === source; }, { source, resource }); }
async function appendSource(text, resource, target = page) { await workspaceMode(target, 'V01 源码'); await target.locator('#source .cm-content').press('ControlOrMeta+End'); await target.keyboard.insertText(text); return (await cache('draft', resource, target)).source; }
async function configure(kind, { source, destination, template } = {}, target = page) { await inspector('structure', 'file', '结构', target); await field('结构操作', target).selectOption(kind); if (template) await field('结构原生模板', target).selectOption(template); if (source) await field('结构源对象', target).selectOption(source); if (destination) await field('批准的固定目标槽位', target).selectOption(destination); }
async function prepare(target = page) { await inspector('structure', 'file', '结构', target); const received = response(target, r => r.url().endsWith('/api/hosted/structure/prepare')); await click('准备原结构操作', target); const reply = await received; assert.equal(reply.status(), 200, await reply.text()); const value = await reply.json(); await target.locator('#structure').getByText('状态：' + value.status, { exact: true }).waitFor(); return value; }
async function commit(target = page) { await inspector('structure', 'file', '结构', target); await field('接受原结构计划列出的损失', target).check(); const received = response(target, r => r.url().endsWith('/api/hosted/structure/commit')); await click('确认提交原结构计划', target); const reply = await received; assert.equal(reply.status(), 200, await reply.text()); const value = await reply.json(); assert.equal(value.status, 'committed'); await target.locator('#structure').getByText('状态：committed', { exact: true }).waitFor(); await field('托管结构目录完整性', target).filter({ hasText: /完整|部分可用/ }).waitFor(); return value; }
async function recover(target = page) { await inspector('structure', 'file', '结构', target); const received = response(target, r => r.url().endsWith('/api/hosted/structure/operation')); await click('查询原结构操作', target); const reply = await received; assert.equal(reply.status(), 200); const value = await reply.json(); await target.locator('#structure').getByText('状态：' + value.status, { exact: true }).waitFor(); return value; }
async function ended(target = page) { await inspector('structure', 'file', '结构', target); await target.waitForFunction(() => { const b = [...document.querySelectorAll('#structure button')].find(item => item.textContent === '查询原结构操作'); return b && !b.disabled; }); await click('清除本页已结束结构回执，保留当前输入', target); }
async function explicitOpen(resource, target = page) { await inspector('structure', 'file', '结构', target); await target.waitForFunction(() => { const b = [...document.querySelectorAll('#structure button')].find(item => item.textContent === '查询原结构操作'); return b && !b.disabled; }); const opened = response(target, r => r.url().endsWith('/api/hosted/open') && r.request().postDataJSON()?.resource === resource); await click('明确打开获权结构结果', target); assert.equal((await opened).status(), 200); await target.waitForFunction(title => document.querySelector('#title')?.textContent === title && !document.querySelector('#reopen').disabled, resource); await workspaceMode(target, 'V01 源码'); }
async function waitRef(reference, target = page) { await target.waitForFunction(reference => document.querySelector('#node-reference')?.value === reference, reference); }
async function savedSource(resource, actor = 'alice') { const doc = await api('open', { resource }, actor); try { return doc.source; } finally { await api('close', { sessionId: doc.sessionId }, actor); } }
function bounded(promise, name) { let timer; return Promise.race([promise, new Promise((_, reject) => timer = setTimeout(() => reject(new Error('Timed out waiting for ' + name)), 30000))]).finally(() => clearTimeout(timer)); }
function held(pattern, { before = false, statuses = [200], predicate = () => true, drop = false, block = false } = {}) { let resume, report, finish; const resumed = new Promise(resolve => resume = resolve), observed = new Promise(resolve => report = resolve), finished = new Promise(resolve => finish = resolve); let selected = false; const handler = async route => { if (selected || !predicate(route.request().postDataJSON())) { await route.continue(); return; } selected = true; try { const request = route.request().postDataJSON(); if (before) { report({ request }); await resumed; } if (block) { await route.abort('failed'); return; } const fetched = await route.fetch(), body = await fetched.json(); assert.ok(statuses.includes(fetched.status()), JSON.stringify(body)); if (!before) { report({ request, body }); await resumed; } if (drop) await route.abort('failed'); else await route.fulfill({ response: fetched }); } catch (error) { routeErrors.push(pattern + ': ' + String(error)); report({ error }); await route.abort('failed').catch(() => {}); } finally { finish(); } }; const holder = { pattern, handler, get observed() { return bounded(observed, pattern); }, get finished() { return bounded(finished, pattern + ' handler'); }, release: () => resume() }; holders.push(holder); return holder; }
async function release(holder, target = page) { holder.release(); await holder.finished; await target.unroute(holder.pattern, holder.handler); }
async function passed(message) { result.cases.push(message); await writeFile(path.join(out, 'progress.json'), stringifyServeJson(result, 2)); console.log(message); }
async function restart() { fixture.config.bind = new URL(base).host; fixture.config.users = (await api('admin/policy', undefined, 'admin')).users; await writeFile(fixture.configPath, JSON.stringify(fixture.config)); await stopServe(server); server = null; server = await start(); }
async function rejectOtherNode(receipt, origin) {
  const { resource, nodeRef } = receipt.result;
  const expected = `weftext-node://${nodeRef.workspaceId}/${nodeRef.nodeId}`;
  assert.notEqual(fixture.refs.Other, expected);
  const editor = page.locator('#source .cm-content');
  const owner = await editor.elementHandle();
  const prior = await cache('draft', 'Shared');
  assert.equal(prior.source, origin);
  assert.equal(await cache('draft', resource), null);
  const idle = () => page.waitForFunction(() => [...document.querySelectorAll('#structure button')].some(b => b.textContent === '查询原结构操作' && !b.disabled));
  await idle();
  const pattern = '**/api/hosted/navigation/ref';
  let original, session;
  const substitute = async route => {
    const actual = await route.fetch();
    const body = await actual.json();
    if (body.resource !== resource) return route.fulfill({ response: actual });
    original = body.reference;
    session = route.request().postDataJSON().sessionId;
    await route.fulfill({ response: actual, json: { ...body, reference: fixture.refs.Other } });
  };
  await page.route(pattern, substitute);
  const staged = response(page, r => r.url().endsWith('/api/hosted/open') && r.request().postDataJSON()?.resource === resource);
  const ref = response(page, r => r.url().endsWith('/api/hosted/navigation/ref') && r.request().postDataJSON().sessionId === session);
  const closed = response(page, r => r.url().endsWith('/api/hosted/close') && r.request().postDataJSON().sessionId === session);
  await click('明确打开获权结构结果');
  const opened = await (await staged).json();
  assert.equal((await (await ref).json()).reference, fixture.refs.Other);
  assert.equal(original, expected);
  assert.equal(session, opened.sessionId);
  await idle();
  await page.unroute(pattern, substitute);
  assert.equal(await page.locator('#title').textContent(), 'Shared', 'a different authorized node must not replace the active document');
  assert.ok(await editor.evaluate((node, old) => node === old, owner));
  await owner.dispose();
  assert.deepEqual(await cache('draft', 'Shared'), prior);
  assert.equal(await cache('draft', resource), null);
  assert.equal((await (await closed).json()).closed, true);
  await api('session/keepalive', { sessionId: session }, 'alice', 410);
  await explicitOpen(resource);
  await waitRef(expected);
  await passed('a create receipt rejects a different authorized node, closes the temporary session, preserves the original draft and opens the true result on retry');
}
async function openAfterPanelSwitch(resource, prior, draft, sameNote, beforeRetry) {
  await inspector('structure', 'file', '结构');
  const idle = () => page.waitForFunction(() => [...document.querySelectorAll('#structure button')].some(b => b.textContent === '查询原结构操作' && !b.disabled));
  await idle();
  const editor = page.locator('#source .cm-content');
  const owner = await editor.elementHandle();
  const previousTarget = await cache('draft', resource);
  const gate = held('**/api/hosted/open', { predicate: request => request.resource === resource });
  await page.route(gate.pattern, gate.handler);
  await click('明确打开获权结构结果');
  const { body } = await gate.observed;
  assert.equal(body.resource, resource);
  assert.ok(body.sessionId);
  // Switching inspectors retires only this navigation. The server has
  // already opened a document, so the client must receive and close it.
  const media = await inspector('media', 'knowledge', '媒体');
  assert.ok(await page.locator('#structure').isHidden());
  const closed = response(page, r => r.url().endsWith('/api/hosted/close') && r.request().postDataJSON()?.sessionId === body.sessionId);
  await release(gate);
  await idle();
  assert.equal(await page.locator('#title').textContent(), prior);
  assert.ok(await media.isVisible());
  assert.ok(await editor.evaluate((current, previous) => current === previous, owner));
  assert.equal((await cache('draft', prior)).source, draft);
  assert.deepEqual(await cache('draft', resource), previousTarget);
  const receipt = await closed;
  assert.equal(receipt.status(), 200);
  assert.equal((await receipt.json()).closed, true);
  await api('session/keepalive', { sessionId: body.sessionId }, 'alice', 410);
  await beforeRetry?.();
  const retry = response(page, r => r.url().endsWith('/api/hosted/open') && r.request().postDataJSON()?.resource === resource);
  await explicitOpen(resource);
  assert.notEqual((await (await retry).json()).sessionId, body.sessionId);
  if (sameNote) assert.ok(await editor.evaluate((current, previous) => current === previous, owner));
  await owner.dispose();
  await passed('switch away from structure while opening ' + resource + ' keeps ' + prior + ' and its draft, closes the temporary session and permits a fresh explicit open');
}
async function captureAlias(resource, marker) {
  const editor = page.locator('#source .cm-content');
  await editor.press('ControlOrMeta+End');
  await editor.press('Shift+Home');
  assert.equal(await page.evaluate(() => getSelection().toString()), marker);
  return { owner: await editor.elementHandle(), original: await cache('draft', resource), resource, marker };
}
async function verifyAlias(target, previous) {
  const { owner, original, resource, marker } = previous;
  const editor = page.locator('#source .cm-content');
  const draft = await cache('draft', target);
  assert.equal(draft.source, original.source, 'opening ' + target + ' must follow the retained author input');
  assert.equal(draft.inputId, original.inputId);
  assert.ok(await editor.evaluate((node, old) => node === old, owner));
  await editor.focus();
  await page.waitForFunction(text => getSelection().toString() === text, marker, { timeout: 5000 });
  const tabs = page.locator('.hosted-document-tabs [role=tab]');
  assert.equal(await tabs.filter({ hasText: resource }).count(), 0);
  assert.equal(await tabs.filter({ hasText: target }).count(), 1);
}
async function reopenRenamedDraft(first) {
  const editor = page.locator('#source .cm-content');
  const owner = await editor.elementHandle();
  const later = await appendSource('\nREOPEN_AFTER_RENAME_G', 'Renamed');
  assert.ok(later.startsWith(first));
  const current = await cache('draft', 'Renamed');
  assert.equal((await cache('draft', 'Other')).source, first);
  const drafts = [];
  const observe = request => {
    if (request.url().endsWith('/api/hosted/draft')) drafts.push(request.postDataJSON().source);
  };
  page.on('request', observe);
  await author('Shared');
  const original = (await cache('draft', 'Shared')).source;
  await appendSource('\nBACKGROUND_MOVE', 'Shared');
  const shared = await captureAlias('Shared', 'BACKGROUND_MOVE');
  for (const from of ['Shared', 'Renamed']) {
    await explicitOpen('Renamed');
    await page.waitForFunction(() => [...document.querySelectorAll('#structure button')].some(b => b.textContent === '查询原结构操作' && !b.disabled));
    const reopened = await cache('draft', 'Renamed');
    assert.equal(reopened.source, later, 'reopening from ' + from + ' must keep the newer target draft');
    assert.equal(reopened.inputId, current.inputId);
    assert.ok(await editor.evaluate((node, old) => node === old, owner));
    assert.equal((await page.locator('#source .cm-line').allTextContents()).join('\n'), later);
  }
  page.off('request', observe);
  assert.ok(!drafts.includes(first), 'a repeated receipt must not upload the earlier alias draft');
  await editor.press('ControlOrMeta+z');
  assert.equal((await cache('draft', 'Renamed')).source, first);
  await editor.press('ControlOrMeta+Shift+z');
  await waitSource(later, 'Renamed');
  await owner.dispose();
  assert.equal(await savedSource('Renamed'), fixture.sources.Other);
  await passed('the same rename receipt reopened from a third document and from the target keeps the newer target draft, editor and Undo without uploading the old alias');
  return { shared, original };
}
async function reopenPendingTarget() {
  const editor = page.locator('#source .cm-content');
  const owner = await editor.elementHandle();
  await page.locator('#rebase').click();
  await page.locator('#comparison').waitFor({ state: 'hidden' });
  const sent = await appendSource('\nRESTORED_SAVE_H', 'Restored');
  const save = held('**/api/hosted/save', { drop: true });
  await page.route(save.pattern, save.handler);
  await page.locator('#save').click();
  const { request, body } = await save.observed;
  assert.equal(request.source, sent);
  assert.equal(body.status, 'committed');
  assert.equal(body.operationId, request.operationId);
  await editor.press('ControlOrMeta+End');
  await page.keyboard.insertText('\nRESTORED_PENDING_I');
  const later = sent + '\nRESTORED_PENDING_I';
  await waitSource(later, 'Restored');
  await release(save);
  await page.locator('#reopen:enabled').waitFor({ state: 'attached' });
  const pending = await cache('draft', 'Restored');
  assert.deepEqual(pending.pending.request, request);
  await author('Late');
  const operation = held('**/api/hosted/operation');
  await page.route(operation.pattern, operation.handler);
  await inspector('structure', 'file', '结构');
  await click('明确打开获权结构结果');
  const outcome = await operation.observed;
  assert.deepEqual(outcome.request, { resource: 'Restored', operationId: request.operationId });
  assert.equal(outcome.body.status, 'committed');
  assert.deepEqual(await cache('draft', 'Restored'), pending);
  assert.equal(await page.locator('#title').textContent(), 'Late');
  await release(operation);
  await page.waitForFunction(() => document.querySelector('#title')?.textContent === 'Restored' && !document.querySelector('#reopen').disabled);
  const resolved = await cache('draft', 'Restored');
  assert.equal(resolved.pending, undefined);
  assert.equal(resolved.source, later);
  assert.equal(resolved.inputId, pending.inputId);
  assert.equal(resolved.baseSource, sent);
  assert.equal(await savedSource('Restored'), sent);
  assert.ok(await editor.evaluate((node, old) => node === old, owner));
  await editor.press('ControlOrMeta+z');
  assert.equal((await cache('draft', 'Restored')).source, sent);
  await editor.press('ControlOrMeta+Shift+z');
  await waitSource(later, 'Restored');
  await owner.dispose();
  await passed('reopening a restore receipt verifies the target’s exact lost save before switching, preserves later input and Undo, and leaves the original save on disk');
}
async function rejectComposingAlias(from, to, prior) {
  const editor = page.locator('#source .cm-content');
  const before = await appendSource('\n\n暂停后补字', from);
  assert.equal(before, prior + '\n\n暂停后补字');
  const original = await cache('draft', from);
  const owner = await editor.elementHandle();
  assert.notEqual(original.inputId, original.viewInputId);
  assert.equal(await cache('draft', to), null);
  // There are two identity checks after reading the staged reference.
  // Let draft selection finish, then start IME before installation.
  let referenceSession, checks = 0;
  const observe = reply => {
    if (reply.url().endsWith('/api/hosted/navigation/ref') && reply.status() === 200)
      referenceSession = reply.request().postDataJSON().sessionId;
  };
  page.on('response', observe);
  const gate = held('**/api/hosted/me', { predicate: () => !!referenceSession && ++checks === 2 });
  await page.route(gate.pattern, gate.handler);
  const staged = response(page, reply => reply.url().endsWith('/api/hosted/open') && reply.request().postDataJSON()?.resource === to);
  await page.locator('#documents').getByRole('button', { name: to, exact: true }).click();
  const opened = await (await staged).json();
  assert.ok((await gate.observed).body);
  page.off('response', observe);
  assert.equal(referenceSession, opened.sessionId);
  assert.equal(checks, 2);
  await editor.focus();
  await editor.evaluate(node => node.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true })));
  assert.equal((await cache('draft', from)).source, before);
  const closed = response(page, reply => reply.url().endsWith('/api/hosted/close') && reply.request().postDataJSON()?.sessionId === opened.sessionId);
  await release(gate);
  assert.equal((await (await closed).json()).closed, true);
  assert.equal(await page.locator('#title').textContent(), from);
  assert.ok(await editor.evaluate((node, old) => node === old, owner));
  assert.deepEqual(await cache('draft', from), original);
  const target = await cache('draft', to);
  assert.equal(target?.adoptedMove, undefined, 'a rejected IME switch must not consume the paused input');
  assert.equal(target, null, 'a rejected switch must leave the target cache untouched');
  const suffix = '末字';
  await page.keyboard.insertText(suffix);
  await editor.evaluate((node, data) => node.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data })), suffix);
  const latest = before + suffix;
  await waitSource(latest, from);
  await author(to);
  assert.ok(await editor.evaluate((node, old) => node === old, owner));
  await owner.dispose();
  assert.equal((await cache('draft', to)).source, latest);
  await ended();
  await page.reload();
  await ready();
  await author(to);
  assert.equal((await cache('draft', to)).source, latest);
  assert.equal((await page.locator('#source .cm-line').allTextContents()).join('\n'), latest);
  await passed('starting IME during the final staged identity check leaves the alias unconsumed, closes the temporary session and preserves the finished input through retry and reload');
}
async function failFirstMoveWrite() {
  await page.evaluate(() => {
    const set = Storage.prototype.setItem;
    window.moveWrites = 0;
    Storage.prototype.setItem = function (key, value) {
      if (key.startsWith('weftext-hosted-move:') && ++window.moveWrites === 1)
        throw new DOMException('injected move failure', 'QuotaExceededError');
      return set.call(this, key, value);
    };
  });
}
async function reloadBeforeAliasOpen() {
  await author('Restored');
  const saved = await savedSource('Restored');
  // Keep the node metadata, and give fragment lookup a self-contained
  // source independent of the earlier template and image tests.
  const before = saved.split('\n')[0] + '\n\n改名前的草稿';
  await page.locator('#source .cm-content').press('ControlOrMeta+a');
  await page.keyboard.insertText(before);
  await waitSource(before, 'Restored');
  await page.locator('#source [role=status]').filter({ hasText: '预览对应当前草稿' }).waitFor();
  await configure('rename', { source: 'Restored', destination: 'Storage' });
  const plan = await prepare();
  await field('接受原结构计划列出的损失').check();
  const gate = held('**/api/hosted/structure/commit');
  await page.route(gate.pattern, gate.handler);
  await click('确认提交原结构计划');
  const { body } = await gate.observed;
  assert.equal(body.status, 'committed');
  assert.equal(body.operationId, plan.operationId);
  const after = await appendSource('\n\n= 暂停后新增的标题 <move45>', 'Restored');
  assert.equal(after, before + '\n\n= 暂停后新增的标题 <move45>');
  await failFirstMoveWrite();
  await release(gate);
  await page.locator('#structure').getByText('状态：committed', { exact: true }).waitFor();
  assert.equal(await page.evaluate(() => window.moveWrites), 1);
  assert.equal((await cache('structure')).pending.receipt.status, 'committed');
  await ended();
  assert.equal(await page.evaluate(() => window.moveWrites), 2);
  assert.equal((await cache('structure')).pending, undefined);
  assert.equal(await cache('draft', 'Storage'), null);
  await page.reload();
  await ready();
  await author('Created');
  await appendSource('\n\n#link("' + fixture.refs.Shared + '#move45")[定位迁移标题]', 'Created');
  await workspaceMode(page, 'V05 阅读');
  const located = response(page, reply => reply.url().endsWith('/api/hosted/navigation/fragment'));
  await page.getByRole('link', { name: '定位迁移标题', exact: true }).click();
  const reply = await located;
  assert.equal(reply.status(), 200);
  assert.equal(reply.request().postDataJSON().source, after);
  assert.equal((await reply.json()).fragment.status, 'found');
  await waitSource(after, 'Storage');
  assert.equal((await cache('draft', 'Storage')).inputId, (await cache('draft', 'Restored')).inputId);
  await page.locator('#moved-draft summary').click();
  assert.equal(await page.locator('#moved-source').textContent(), before);
  const later = await appendSource('\n\n再次打开也要保留的输入', 'Storage');
  await page.reload();
  await ready();
  await author('Storage');
  assert.equal((await cache('draft', 'Storage')).source, later);
  assert.equal(await savedSource('Storage'), saved);
  await passed('clearing a committed rename retries a failed move write, and reload locates a fragment introduced after pause, offers the other version and keeps later typing without changing disk');
  await configure('rename', { source: 'Storage', destination: 'Fence' });
  await prepare();
  await commit();
  await rejectComposingAlias('Storage', 'Fence', later);
  await page.locator('#rebase').click();
  await page.locator('#comparison').waitFor({ state: 'hidden' });
  const sent = await appendSource('\n\n循环改名中明确保存', 'Fence');
  const savedReply = response(page, reply => reply.url().endsWith('/api/hosted/save'));
  await page.locator('#save').click();
  assert.equal((await (await savedReply).json()).status, 'committed');
  await page.locator('#reopen:enabled').waitFor({ state: 'attached' });
  assert.equal(await savedSource('Fence'), sent);
  const autosaved = response(page, reply => reply.url().endsWith('/api/hosted/draft') && reply.request().postDataJSON().source.endsWith('自动保稿'));
  const middle = await appendSource('\n\n自动保稿', 'Fence');
  assert.equal((await (await autosaved).json()).status, 'inputAcknowledged');
  await configure('rename', { source: 'Fence', destination: 'Restored' });
  await prepare();
  await failFirstMoveWrite();
  const returned = await commit();
  assert.equal(await page.evaluate(() => window.moveWrites), 1);
  assert.equal((await cache('structure')).pending.receipt.operationId, returned.operationId);
  const uploads = [];
  const observe = request => {
    if (request.url().endsWith('/api/hosted/draft')) uploads.push(request.postDataJSON().source);
  };
  page.on('request', observe);
  const latest = await appendSource('\n\n回到原名', 'Fence');
  assert.equal(latest, middle + '\n\n回到原名');
  const retained = await captureAlias('Fence', '回到原名');
  const staged = response(page, r => r.url().endsWith('/api/hosted/open') && r.request().postDataJSON()?.resource === 'Restored');
  await explicitOpen('Restored');
  assert.equal((await (await staged).json()).recoveredDraft, middle);
  await page.waitForFunction(() => [...document.querySelectorAll('#structure button')].some(b => b.textContent === '查询原结构操作' && !b.disabled));
  assert.equal(await page.evaluate(() => window.moveWrites), 2);
  assert.equal((await cache('draft', 'Restored')).adoptedMove.operationId, returned.operationId);
  await verifyAlias('Restored', retained);
  await retained.owner.dispose();
  await page.locator('#moved-draft summary').click();
  assert.equal(await page.locator('#moved-source').textContent(), middle);
  // Cross the normal 800 ms autosave delay without accepting a comparison.
  await page.waitForTimeout(1000);
  assert.deepEqual(uploads, []);
  page.off('request', observe);
  assert.equal((await cache('structure')).pending.receipt.operationId, returned.operationId);
  await passed('direct receipt open retries the failed move before clearing, displays the server version beside the later paused input and does not upload over it');
  await ended();
  const editor = page.locator('#source .cm-content');
  await editor.press('ControlOrMeta+z');
  await waitSource(middle, 'Restored');
  await editor.press('ControlOrMeta+Shift+z');
  await waitSource(latest, 'Restored');
  await page.reload();
  await ready();
  await author('Restored');
  assert.equal((await cache('draft', 'Restored')).source, latest);
  assert.equal(await savedSource('Restored'), sent);
  await passed('a three-step cycle back to the original name keeps the exact author after intermediate typing, save and autosave, retains selection and Undo, and survives reload');
}
async function lateVisualInput(stage, marker, plan) {
  await page.locator('#source [role=status]').filter({ hasText: '预览对应当前草稿' }).waitFor();
  await workspaceMode(page, 'V04 可视写作');
  const input = page.getByRole('textbox', { name: '编辑段落文字', exact: true }).last();
  const before = await input.inputValue();
  let commits = 0, qualifying = false;
  const observe = request => {
    if (request.url().endsWith('/api/hosted/navigation/ref')) qualifying = true;
    if (request.url().endsWith('/api/hosted/structure/commit')) commits++;
  };
  page.on('request', observe);
  const gate = held('**/api/hosted/' + stage, { predicate: () => qualifying });
  await page.route(gate.pattern, gate.handler);
  await click('确认提交原结构计划');
  const cut = await gate.observed;
  assert.ok(!cut.error);
  if (stage === 'draft') {
    assert.equal(cut.body.status, 'inputAcknowledged');
    assert.equal(cut.body.inputRevision, cut.request.inputRevision);
    assert.equal(cut.request.source, (await cache('draft', 'Other')).source);
  }
  await input.fill(before + marker);
  const pending = (await cache('draft', 'Other')).source;
  assert.ok(pending.includes(marker));
  await release(gate);
  await page.waitForFunction(() => [...document.querySelectorAll('#structure button')].some(b => b.textContent === '查询原结构操作' && !b.disabled));
  page.off('request', observe);
  assert.equal(commits, 0);
  assert.equal(await input.inputValue(), before + marker);
  assert.equal((await cache('draft', 'Other')).source, pending);
  assert.equal((await cache('structure')).pending.receipt.status, 'prepared');
  assert.equal((await cache('structure')).pending.request.operationId, plan.operationId);
  await workspaceMode(page, 'V01 源码');
  await waitSource(pending, 'Other');
  assert.equal((await page.locator('#source .cm-line').allTextContents()).join('\n'), pending);
  assert.equal(await savedSource('Other'), fixture.sources.Other);
}
async function lateCommittedRename() {
  const original = await appendSource('\n\n后续段落', 'Renamed');
  await configure('rename', { source: 'Renamed', destination: 'Late' });
  const checked = response(page, r => r.url().endsWith('/api/hosted/navigation/ref'));
  const plan = await prepare();
  const oldSession = (await checked).request().postDataJSON().sessionId;
  assert.ok(oldSession);
  await page.locator('#source [role=status]').filter({ hasText: '预览对应当前草稿' }).waitFor();
  await workspaceMode(page, 'V04 可视写作');
  const input = page.getByRole('textbox', { name: '编辑段落文字', exact: true }).last();
  const editor = page.locator('#source .cm-content');
  const owner = await editor.elementHandle();
  // Another client commits the original plan. Its receipt reaches this page
  // while IME owns the visible writer and the old server session is gone.
  const committed = await api('structure/commit', { resource: plan.resource, operationId: plan.operationId, planId: plan.planId, acceptLosses: true });
  assert.equal(committed.status, 'committed');
  const gate = held('**/api/hosted/structure/operation');
  await page.route(gate.pattern, gate.handler);
  await click('查询原结构操作');
  assert.equal((await gate.observed).body.status, 'committed');
  const marker = '回执到达时追加的文字';
  await input.focus();
  await input.evaluate((node, text) => {
    node.setSelectionRange(node.value.length, node.value.length);
    node.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }));
    node.value += text;
    node.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertCompositionText', isComposing: true, data: text }));
  }, marker);
  const pending = (await cache('draft', 'Renamed')).source;
  assert.equal(pending, original + marker);
  // The mode command must wait for the composition. Retirement cancels
  // that old command without dropping the writer's latest literal.
  const queuedMode = await workspaceMode(page, 'V01 源码');
  assert.equal(await queuedMode.getAttribute('aria-pressed'), 'false');
  assert.ok(await input.isVisible());
  await api('close', { sessionId: oldSession });
  await page.evaluate(() => {
    const write = Storage.prototype.setItem;
    window.failedDraftWrites = 0;
    window.restoreDraftWrites = () => { Storage.prototype.setItem = write; };
    Storage.prototype.setItem = function (key, value) {
      if (key.startsWith('weftext-hosted-draft:')) {
        window.failedDraftWrites++;
        throw new DOMException('Draft quota exhausted', 'QuotaExceededError');
      }
      return write.call(this, key, value);
    };
  });
  try {
    await release(gate);
    await page.waitForFunction(() => [...document.querySelectorAll('#structure button')].some(b => b.textContent === '查询原结构操作' && !b.disabled));
    assert.ok(await page.evaluate(() => window.failedDraftWrites > 0));
    assert.match(await page.locator('#structure').innerText(), /Draft quota exhausted/);
  } finally {
    await page.evaluate(() => window.restoreDraftWrites());
  }
  const stale = [];
  const observe = request => {
    const action = new URL(request.url()).pathname;
    if (request.method() === 'POST' && !action.endsWith('/close') && request.postDataJSON()?.sessionId === oldSession) stale.push(action);
  };
  page.on('request', observe);
  assert.ok((await input.inputValue()).endsWith(marker));
  await input.evaluate((node, data) => node.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data })), marker);
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 0)));
  assert.equal(await queuedMode.getAttribute('aria-pressed'), 'false');
  assert.equal((await cache('draft', 'Renamed')).source, pending);
  // The failed local write above also interrupted catalog refresh. A
  // single list click must finish retirement and open the moved document.
  await page.locator('#refresh').click();
  await author('Late');
  assert.equal((await cache('draft', 'Late')).source, pending);
  assert.ok(await editor.evaluate((current, previous) => current === previous, owner));
  await explicitOpen('Late');
  page.off('request', observe);
  assert.deepEqual(stale, []);
  assert.ok(await editor.evaluate((current, previous) => current === previous, owner));
  await owner.dispose();
  const tabs = await page.locator('[role=tab][aria-controls=source]').allTextContents();
  assert.ok(tabs.includes('Late') && !tabs.includes('Renamed'));
  assert.equal(await savedSource('Late'), fixture.sources.Other);
  await waitRef(fixture.refs.Other);
  const rendered = async () => (await page.locator('#source .cm-line').allTextContents()).join('\n');
  assert.equal(await rendered(), pending);
  await editor.press('ControlOrMeta+z');
  assert.equal(await rendered(), original);
  await editor.press('ControlOrMeta+Shift+z');
  assert.equal(await rendered(), pending);
  await waitSource(pending, 'Late');
  await ended();
  await passed('late committed rename during composition cancels a queued mode switch and rebinds the same editor and exact draft with Undo/Redo, without revisiting the closed writer or modifying the original');
  return { original, pending };
}
try {
  fixture = await prepareHostedFixture(python, exe, out, 'structure'); server = await start(); browser = await chromium.launch({ channel: 'chrome', headless: true }); result.browser = browser.version();
  [page, observer] = await Promise.all([browser.newContext({ viewport: { width: 1480, height: 1100 } }).then(context => context.newPage()), browser.newContext({ viewport: { width: 1480, height: 1100 } }).then(context => context.newPage())]);
  for (const target of [page, observer]) { target.setDefaultTimeout(30000); target.on('pageerror', error => result.pageErrors.push(String(error))); target.on('console', message => { if (message.type() === 'error') result.consoleErrors.push(message.text()); }); target.on('dialog', dialog => dialog.accept()); target.on('request', request => { const pathname = new URL(request.url()).pathname; if (pathname.startsWith('/api/') && !pathname.startsWith('/api/hosted/')) localCalls++; }); }
  await connected(page, 'alice'); await author(); const origin = await appendSource('\nORIGINAL_PERSONAL_DRAFT😀', 'Shared');
  if (!remaining) {
  await configure('create', { destination: 'Created' }); await field('新笔记标题').fill('有类型任务😀'); await field('新笔记正文').fill('#literal-only 中文'); await field('新笔记获权类型').selectOption(['tasks/task']); await click('填写新笔记属性 tasks/status'); await field('新笔记属性 tasks/status').selectOption('done');
  const typed = await prepare();
  assert.equal((await cache('structure')).pending.request.capture.fields['tasks/status'].value, 'done');
  assert.equal(await page.locator('#title').textContent(), 'Shared');
  const created = await commit();
  assert.equal(await page.locator('#title').textContent(), 'Shared');
  assert.equal((await cache('draft', 'Shared')).source, origin);
  assert.equal(await savedSource('Shared'), fixture.sources.Shared);
  await rejectOtherNode(created, origin);
  assert.deepEqual((await api('fields/read', { resource: 'Created', fieldId: 'tasks/status' })).field.cell.value, { kind: 'text', value: 'done' });
  await workspaceMode(page, 'V05 阅读');
  await page.locator('#source [role=status]').filter({ hasText: '预览对应当前草稿' }).waitFor();
  assert.ok((await page.locator('#source .hosted-flow').textContent()).includes('#literal-only 中文'));
  await workspaceMode(page, 'V01 源码');
  await page.screenshot({ path: path.join(out, 'success-typed-create.png'), fullPage: true });
  await ended();
  await passed('typed capture uses granted Schema/native field controls and fixed destination; explicit prepare/commit does not save or switch the origin Draft; independent result open reads the actual typed node');

  await author(); await configure('create', { destination: 'Copied' }); await click('明确清空本次类型与属性'); assert.deepEqual((await cache('structure')).types, []); assert.deepEqual((await cache('structure')).fields, {}); assert.equal(await field('新笔记标题').inputValue(), '有类型任务😀');
  await field('新笔记正文').fill('原编号丢回执正文'); const lostPrepare = held('**/api/hosted/structure/prepare', { drop: true }); await page.route(lostPrepare.pattern, lostPrepare.handler); await click('准备原结构操作'); const originalPrepare = await lostPrepare.observed; assert.equal(originalPrepare.body.status, 'prepared'); const durable = (await cache('structure')).pending.request; assert.deepEqual(durable, originalPrepare.request); await release(lostPrepare); await page.locator('#structure').getByRole('button', { name: '查询原结构操作', exact: true }).waitFor(); await restart(); await page.reload(); await ready(); const recoveredPrepared = await recover(); assert.equal(recoveredPrepared.operationId, durable.operationId); assert.equal(recoveredPrepared.planId, originalPrepare.body.planId);
  const lostCommit = held('**/api/hosted/structure/commit', { drop: true }); await page.route(lostCommit.pattern, lostCommit.handler); await field('接受原结构计划列出的损失').check(); await click('确认提交原结构计划'); const committedLost = await lostCommit.observed; assert.equal(committedLost.body.status, 'committed'); assert.deepEqual((await cache('structure')).pending.commit, committedLost.request); await release(lostCommit); await page.reload(); await ready(); const recoveredCommitted = await recover(); assert.equal(recoveredCommitted.operationId, durable.operationId); await page.locator('#documents').getByRole('button', { name: 'Copied', exact: true }).waitFor(); await explicitOpen('Copied'); assert.ok((await cache('draft', 'Copied')).source.includes('原编号丢回执正文')); assert.equal((await cache('draft', 'Shared')).source, origin); await ended(); await passed('lost prepare and committed replies/reload/restart recover only the durable original operation and plan; committed recovery refreshes the independently readable new entry without replay or source autosave');

  await author(); await configure('template', { destination: 'Builtin', template: 'native-note' }); await field('原生模板参数（JSON）').fill('{"title":'); const beforeInvalid = await cache('structure'); await click('准备原结构操作'); await page.locator('#structure').getByText('模板参数尚不是完整原生值 JSON，原输入保留。', { exact: true }).waitFor(); assert.equal((await cache('structure')).pending, undefined); assert.equal(await field('原生模板参数（JSON）').inputValue(), beforeInvalid.parametersText); await field('原生模板参数（JSON）').fill(JSON.stringify({ title: '#panic("literal")😀', body: '内置模板文字' })); await prepare(); await commit(); assert.ok((await savedSource('Builtin')).includes('内置模板文字')); await ended();
  await configure('template', { source: 'Shared', destination: 'Template', template: 'registered' }); await field('原生模板参数（JSON）').fill(JSON.stringify({ body: '#panic("literal parameter")🌿' })); await prepare(); await commit(); assert.equal((await cache('draft', 'Shared')).source, origin); await explicitOpen('Template'); const native = await savedSource('Template'); assert.ok(native.includes('literal') && native.includes('parameter') && !native.includes('模板参数槽')); await inspector('media', 'knowledge', '媒体'); await page.getByRole('button', { name: '刷新获权资源目录', exact: true }).click(); const resources = (await api('media')).resources.filter(item => item.collection === 'template-assets'); assert.equal(resources.length, 1); assert.ok(resources[0].revision && resources[0].asset.startsWith('template-assets/')); await ended(); await passed('invalid template JSON persists without effect; builtin and registered native templates create reviewed independent nodes and pregranted resource collections while copying saved data rather than a personal Draft');

  await author(); await configure('copy', { source: 'Shared', destination: 'CopyTree' }); await field('明确选取的获权引用输入').selectOption(['Other']); await prepare(); assert.deepEqual((await cache('structure')).pending.request.inputs, ['Other']); await commit(); const copied = await savedSource('CopyTree'); assert.ok(!copied.includes('ORIGINAL_PERSONAL_DRAFT')); assert.equal(await savedSource('Shared'), fixture.sources.Shared); const copyDoc = await api('open', { resource: 'CopyTree' }); const copyRef = await api('navigation/ref', { sessionId: copyDoc.sessionId }); assert.notEqual(copyRef.reference, fixture.refs.Shared); await api('close', { sessionId: copyDoc.sessionId }); await ended(); await passed('copy carries only explicitly selected independently readable inputs and frozen saved tree, allocates a distinct stable Node, and leaves the original saved source and private Draft untouched');

  await configure('create', { destination: 'Late' }); await field('明确选取的获权引用输入').selectOption([]); await field('新笔记正文').fill('HELD_ORIGINAL'); const later = held('**/api/hosted/structure/prepare'); await page.route(later.pattern, later.handler); await click('准备原结构操作'); const actualLater = await later.observed; await field('新笔记正文').fill('LATER_FORM_INPUT'); await field('新笔记正文').fill('HELD_ORIGINAL'); const aba = await cache('structure'); assert.equal(aba.pending.request.capture.body, 'HELD_ORIGINAL'); assert.ok(aba.revision > aba.pending.revision); await release(later); assert.equal(await page.getByRole('button', { name: '确认提交原结构计划', exact: true }).isDisabled(), true); assert.equal((await recover()).operationId, actualLater.request.operationId); await click('结束未安装的原结构操作'); await page.locator('#structure').getByText('状态：cancelled', { exact: true }).waitFor(); await ended(); await passed('held prepare and equal-text ABA preserve later input and original request but disable old-plan commit; explicit settlement cancels the same uninstalled operation');
  } else {
    const form = (await api('structure')).slots.find(slot => slot.resource === 'Created').capture;
    const request = { resource: 'Created', operationId: crypto.randomUUID(), kind: 'create', destination: 'Created', capture: { formBasis: {schemaRef: form.roleRef, semanticDigest: form.semanticDigest}, body: '独立 reader fixture', types: ['tasks/task'], fields: { 'tasks/status': { kind: 'text', value: 'done' } } } };
    const plan = await api('structure/prepare', request);
    await api('structure/commit', { resource: request.resource, operationId: request.operationId, planId: plan.planId, acceptLosses: false });
    await click('刷新获权结构目录');
  }

  if (!first) {
  await author('Other'); await appendSource('\nOTHER_UNSAVED_DRAFT_D\n\n原有段落', 'Other'); await configure('rename', { source: 'Other', destination: 'Renamed' }); const renamePlan = await prepare();
  assert.ok(!(await page.locator('#structure').innerText()).includes('[object Object]'));
  await field('接受原结构计划列出的损失').check();
  await lateVisualInput('navigation/ref', '资格核对期间补字', renamePlan);
  await lateVisualInput('draft', '保稿期间继续写作', renamePlan);
  await passed('new visual typing during reference qualification or after a real Draft ACK preserves editor and cache, prevents the stale commit and leaves the same prepared operation available');
  await page.locator('#source [role=status]').filter({ hasText: '预览对应当前草稿' }).waitFor(); const oldRender = held('**/api/hosted/editor/render', { statuses: [200], predicate: body => body?.source?.includes('RENDER_RETIRE_E') }), oldMap = held('**/api/hosted/editor/map', { before: true, statuses: [404, 410], predicate: body => body?.source?.includes('RENDER_RETIRE_E') }); await page.route(oldRender.pattern, oldRender.handler); await page.route(oldMap.pattern, oldMap.handler); const e = await appendSource('\nRENDER_RETIRE_E', 'Other'); const [, oldMapRequest] = await Promise.all([oldRender.observed, oldMap.observed]);
  const renameCommit = held('**/api/hosted/structure/commit');
  await page.route(renameCommit.pattern, renameCommit.handler);
  assert.ok(await field('接受原结构计划列出的损失').isChecked());
  await click('确认提交原结构计划');
  const renamed = await renameCommit.observed;
  assert.equal(renamed.body.status, 'committed');
  assert.equal(renamed.body.operationId, renamePlan.operationId);
  assert.ok(e.includes('资格核对期间补字保稿期间继续写作'));
  const f = await appendSource('\nAFTER_MOVE_INPUT_F', 'Other');
  await release(oldRender);
  await api('close', { sessionId: oldMapRequest.request.sessionId });
  await release(oldMap);
  assert.equal((await cache('draft', 'Other')).source, f);
  assert.equal(await page.locator('#title').textContent(), 'Other');
  await release(renameCommit);
  await page.locator('#structure').getByText('状态：committed', { exact: true }).waitFor();
  const prior = await captureAlias('Other', 'AFTER_MOVE_INPUT_F');
  await openAfterPanelSwitch('Renamed', 'Other', f, true, async () => {
    await author('Shared');
    await author('Renamed');
    await verifyAlias('Renamed', prior);
  });
  await verifyAlias('Renamed', prior);
  await prior.owner.dispose();
  assert.equal((await page.locator('#source .cm-line').allTextContents()).join('\n'), f); assert.ok(f.includes('资格核对期间补字保稿期间继续写作')); assert.equal((await cache('draft', 'Renamed')).source, f); assert.equal(await savedSource('Renamed'), fixture.sources.Other); await page.locator('#source .cm-content').press('ControlOrMeta+z'); const undone = (await cache('draft', 'Renamed')).source; assert.notEqual(undone, f); result.renameFocus = await page.locator('#source .cm-content').evaluate(content => ({ active: document.activeElement === content, editable: content.getAttribute('contenteditable') })); await page.locator('#source .cm-content').press('ControlOrMeta+Shift+Z'); result.renameUndo = { f, undone, afterKeyboardRedo: (await cache('draft', 'Renamed')).source }; assert.equal(result.renameUndo.afterKeyboardRedo, f); await waitSource(f, 'Renamed'); await waitRef(fixture.refs.Other); assert.equal(await field('当前获权稳定笔记链接').inputValue(), fixture.refs.Other); await page.screenshot({ path: path.join(out, 'success-renamed-draft-undo.png'), fullPage: true }); const { shared, original } = await reopenRenamedDraft(f); await ended(); await passed('related rename checkpoints the actor Draft, pauses old I/O, ignores a real retired-session render error and preserves postcommit F; explicit exact-Node alias open retains the same buffer and Undo/Redo');

  const { original: beforeTyping, pending: latest } = await lateCommittedRename();
  await configure('move', { source: 'Shared', destination: 'Moved' });
  await prepare();
  await commit();
  assert.equal(await page.locator('#title').textContent(), 'Late');
  assert.equal((await cache('draft', 'Late')).source, latest);
  await openAfterPanelSwitch('Moved', 'Late', latest, false);
  await verifyAlias('Moved', shared);
  assert.equal(original, origin);
  await shared.owner.dispose();
  const moved = shared.original.source;
  await page.locator('#source .cm-content').press('ControlOrMeta+z');
  assert.equal((await cache('draft', 'Moved')).source, original);
  await page.locator('#source .cm-content').press('ControlOrMeta+Shift+z');
  await waitSource(moved, 'Moved');
  await passed('a list open and then a receipt follow the paused editor, and a background move follows its own editor, retaining both selections and Undo without stale tabs');
  await waitRef(fixture.refs.Shared); assert.equal(await field('当前获权稳定笔记链接').inputValue(), fixture.refs.Shared); await ended();
  // The move was unrelated to the current writer. Its Undo must still
  // belong to that open tab after the successful switch to the moved note.
  await author('Late');
  const editor = page.locator('#source .cm-content');
  await editor.press('ControlOrMeta+z');
  assert.equal((await cache('draft', 'Late')).source, beforeTyping);
  await editor.press('ControlOrMeta+Shift+z');
  await waitSource(latest, 'Late');
  await author('Moved');
  const beforeTrash = await appendSource('\n回收前的新增文字', 'Moved');
  await configure('trash', { source: 'Moved' });
  await prepare();
  const documents = response(page, r => r.url().endsWith('/api/hosted/documents'));
  const refreshed = response(page, r => r.url().endsWith('/api/hosted/structure'));
  const trashed = await commit();
  assert.equal(trashed.result.canOpen, false);
  assert.equal(trashed.result.status, 'trash');
  assert.equal(trashed.result.nodeRef, undefined);
  assert.equal((await documents).status(), 200);
  assert.equal((await refreshed).status(), 200);
  await page.locator('#structure > p.hint').filter({hasText:'原结构操作已提交'}).waitFor();
  const lookup = response(page, r => r.url().endsWith('/api/hosted/structure/operation'));
  const readback = response(page, r => r.url().endsWith('/api/hosted/structure'));
  await click('查询原结构操作');
  const receipt = await (await lookup).json();
  assert.equal(receipt.operationId, trashed.operationId);
  assert.equal(receipt.status, 'committed');
  assert.equal(receipt.result.status, 'trash');
  assert.equal((await readback).status(), 200);
  await page.locator('#structure > p.hint').filter({hasText:'原结构操作已提交'}).waitFor();
  const trashedDraft = (await cache('draft', 'Moved')).source;
  await ended();
  await configure('restore', { source: 'Moved', destination: 'Restored' });
  await field('原回收操作编号').fill(trashed.operationId);
  await prepare(); await commit(); assert.equal(trashedDraft, beforeTrash);
  await openAfterPanelSwitch('Restored', 'Moved', trashedDraft, true);
  await editor.press('ControlOrMeta+z');
  assert.equal((await cache('draft', 'Restored')).source, moved);
  await editor.press('ControlOrMeta+Shift+z');
  await waitSource(trashedDraft, 'Restored'); assert.equal((await cache('draft', 'Restored')).source, trashedDraft); assert.equal(await savedSource('Restored'), fixture.sources.Shared); await waitRef(fixture.refs.Shared); assert.equal(await field('当前获权稳定笔记链接').inputValue(), fixture.refs.Shared); await reopenPendingTarget(); await ended(); await passed('unrelated move keeps the open document usable; current trash preserves its Draft and original public receipt, and explicit restore from a paused unavailable source retains stable identity and personal text without an invalid old-session write');

  await configure('create', { destination: 'Storage' }); await field('新笔记正文').fill('STORAGE_FAILURE_INPUT'); await page.evaluate(() => { window.structureStorageSet = Storage.prototype.setItem; Storage.prototype.setItem = function(key, value) { if (key.startsWith('weftext-hosted-structure:')) throw new DOMException('injected', 'QuotaExceededError'); return window.structureStorageSet.call(this, key, value); }; }); let writes = 0; const count = req => { if (req.url().endsWith('/api/hosted/structure/prepare')) writes++; }; page.on('request', count); await click('准备原结构操作'); await page.locator('#structure').getByText('浏览器恢复缓存容量不足或不可写；结构输入仍保留，未发起新的结构写入。', { exact: true }).waitFor(); assert.equal(writes, 0); assert.equal(await field('新笔记正文').inputValue(), 'STORAGE_FAILURE_INPUT'); page.off('request', count); await page.evaluate(() => { Storage.prototype.setItem = window.structureStorageSet; });
  await configure('create', { destination: 'Fence' }); const fence = held('**/api/hosted/structure/prepare', { before: true, block: true }); await page.route(fence.pattern, fence.handler); await click('准备原结构操作'); const unsent = await fence.observed; await release(fence); await page.reload(); await ready(); const settled = response(page, r => r.url().endsWith('/api/hosted/structure/settle')); await click('结束未安装的原结构操作'); assert.equal((await (await settled).json()).status, 'cancelled'); assert.equal((await api('structure/prepare', unsent.request)).status, 'cancelled'); await page.locator('#structure').getByText('状态：cancelled', { exact: true }).waitFor(); await ended(); await passed('failed durable storage blocks structural effect while keeping input; explicit settlement of the original unknown request fences a later prepare and does not fabricate a new operation');

  await connected(observer, 'bob'); await configure('create', { destination: 'Opaque' }, observer); await field('新笔记正文', observer).fill('独立结构创建无需正文读取'); const opaque = await prepare(observer); await commit(observer); assert.equal(await observer.locator('#structure').isVisible(), true); assert.equal(await observer.getByRole('button', { name: '明确打开获权结构结果', exact: true }).count(), 0); assert.equal((await cache('structure', 'state', observer)).pending.receipt.result.canOpen, false); await connected(observer, 'reader'); const referenceFailureBefore = await observer.evaluate(() => ({ title: document.querySelector('#title')?.textContent, sourceCount: document.querySelectorAll('#source .cm-content').length, drafts: Object.entries(sessionStorage).filter(([key]) => key.startsWith('weftext-hosted-draft:') || key.startsWith('weftext-hosted-draft-text:')).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0) })); assert.equal(referenceFailureBefore.sourceCount, 0); await observer.evaluate(() => { window.referenceSet = Storage.prototype.setItem; Storage.prototype.setItem = function(key, value) { if (key.startsWith('weftext-hosted-draft:') && JSON.parse(value).reference) throw new DOMException('injected reference persistence', 'QuotaExceededError'); return window.referenceSet.call(this, key, value); }; }); const rejectedReferenceOpen = response(observer, r => r.url().endsWith('/api/hosted/open') && r.request().postDataJSON()?.resource === 'Opaque'); await observer.locator('#documents').getByRole('button', { name: 'Opaque', exact: true }).click(); assert.equal((await rejectedReferenceOpen).status(), 200); await observer.locator('#status').filter({ hasText: '浏览器无法可靠保留目标恢复稿；当前草稿、Undo 与原会话保留，未切换文档。' }).waitFor(); await observer.waitForFunction(() => [...document.querySelectorAll('#documents button')].some(button => button.textContent === 'Opaque' && !button.disabled)); const referenceFailureAfter = await observer.evaluate(() => ({ title: document.querySelector('#title')?.textContent, sourceCount: document.querySelectorAll('#source .cm-content').length, drafts: Object.entries(sessionStorage).filter(([key]) => key.startsWith('weftext-hosted-draft:') || key.startsWith('weftext-hosted-draft-text:')).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0) })); assert.equal(referenceFailureAfter.sourceCount, 0); assert.equal(referenceFailureAfter.title, referenceFailureBefore.title); assert.notEqual(referenceFailureAfter.title, 'Opaque'); assert.deepEqual(referenceFailureAfter.drafts, referenceFailureBefore.drafts); assert.equal(await observer.locator('#stable-link').isHidden(), true); assert.notEqual(await observer.locator('#stable-link').getAttribute('hidden'), null); await observer.evaluate(() => { Storage.prototype.setItem = window.referenceSet; }); await author('Opaque', observer); await workspaceCommand(observer, 'file', '重新读取与核对'); await observer.waitForFunction(() => document.querySelector('#node-reference')?.value.startsWith('weftext-node://')); assert.ok((await cache('draft', 'Opaque', observer)).reference); assert.equal(await observer.locator('#save').isDisabled(), true); assert.ok((await cache('draft', 'Opaque', observer)).source.includes('独立结构创建无需正文读取')); assert.equal((await api('structure', undefined, 'reader')).slots.length, 0); await passed('independent create destination authority works without source read, then offers no unauthorized result open; an independently granted reader can read the created object without structural or write authority');

  await reloadBeforeAliasOpen();
  await configure('create', { destination: 'Revoke' }); await field('新笔记正文').fill('PRIVATE_REVOKED_PROPOSAL'); const revoked = held('**/api/hosted/structure/prepare', { before: true, statuses: [404] }); await page.route(revoked.pattern, revoked.handler); await click('准备原结构操作'); await revoked.observed; const oldKey = await page.evaluate(() => Object.keys(sessionStorage).find(key => key.startsWith('weftext-hosted-structure:'))); await page.evaluate(() => { window.structureStorageRemove = Storage.prototype.removeItem; Storage.prototype.removeItem = function(key) { if (key.startsWith('weftext-hosted-')) throw new DOMException('injected', 'SecurityError'); return window.structureStorageRemove.call(this, key); }; }); await policy(users => { users.alice.structure.destinations.Revoke.create = false; }); await release(revoked); await page.waitForFunction(() => !document.querySelector('#source .cm-content')); assert.equal(await page.locator('#structure').isHidden(), true); assert.notEqual(await page.locator('#structure').getAttribute('hidden'), null); assert.equal(await page.evaluate(key => sessionStorage.getItem(key) !== null, oldKey), true); await page.evaluate(() => { Storage.prototype.removeItem = window.structureStorageRemove; }); await page.reload(); await ready(); assert.equal(await field('新笔记正文').inputValue(), ''); assert.equal((await cache('structure'))?.pending, undefined);
  await configure('create', { destination: 'ActorLate' }); await field('新笔记正文').fill('OLD_ACTOR_PRIVATE'); const oldActor = held('**/api/hosted/structure/prepare'); await page.route(oldActor.pattern, oldActor.handler); await click('准备原结构操作'); await oldActor.observed; await connected(page, 'reader'); await author('Created'); await release(oldActor); assert.equal(await page.evaluate(() => JSON.parse(sessionStorage.getItem('weftext-hosted-identity')).actor), 'reader'); assert.equal(await page.locator('#title').textContent(), 'Created'); assert.equal(await page.locator('#save').isDisabled(), true); await inspector('structure', 'file', '结构'); assert.equal(await page.locator('#structure').isVisible(), true); assert.ok(!(await page.locator('#structure').innerText()).includes('OLD_ACTOR_PRIVATE')); await page.screenshot({ path: path.join(out, 'success-reader-epoch.png'), fullPage: true }); await passed('actual held revocation clears all old views despite removeItem failure, and new generation reload cannot revive old request bytes; an old-actor prepared response cannot refill or clear a new reader view');
  }
  assert.equal(localCalls, 0); assert.deepEqual(result.pageErrors, []); assert.deepEqual(routeErrors, []); result.completed = true;
} catch (error) { result.failure = String(error.stack ?? error); for (const [name, target] of [['main', page], ['observer', observer]]) if (target) { await target.screenshot({ path: path.join(out, 'failure-' + name + '.png'), fullPage: true }).catch(() => {}); await writeFile(path.join(out, 'failure-' + name + '.html'), await target.content().catch(() => '')).catch(() => {}); } throw error; }
finally { holders.forEach(holder => holder.release()); await browser?.close(); await stopServe(server); result.routeErrors = routeErrors; result.localConsumerCalls = localCalls; result.ownedProcessesClosed = (!server || server.exitCode !== null || server.signalCode !== null) && (!browser || !browser.isConnected()); result.stderrBytes = Buffer.byteLength(stderr); await writeFile(path.join(out, 'results.json'), stringifyServeJson(result, 2)); await writeFile(path.join(out, 'server.stderr.log'), stderr); console.log(JSON.stringify({ out, completed: result.completed, cases: result.cases, pageErrors: result.pageErrors, routeErrors })); }
