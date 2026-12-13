import { prepareHostedFixture, startHostedFixture } from './_hosted_browser_fixture.mjs';
import { workspaceCommand, workspaceMode } from './_workspace_browser.mjs';
import { stopServe, stringifyServeJson } from './_cli_serve.mjs';
// Actual hosted link/mention UI. Clipboard calls use an isolated in-page stub.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url), { chromium } = require(process.env.WEFTEXT_PLAYWRIGHT_MODULE || 'playwright'), python = process.env.WEFTEXT_PYTHON;
assert.ok(python && path.isAbsolute(python), 'Use the generic absolute Python runtime');
const exe = path.resolve(process.argv[2]), out = path.resolve(process.argv[3]), repo = fileURLToPath(new URL('..', import.meta.url));
const searchOnly = process.argv.includes('--only-search-preview');
const mediaOnly = process.argv.includes('--only-media-navigation');
await mkdir(out, { recursive: false });
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const httpErrors = [], errorReads = [], consoleLocations = [];
const compilerRequests = new WeakMap(), attempts = [];
let sequence = 0;
function retiresInFlight(request, close) {
  return close.route === 'close' && close.client === request.client && close.session === request.session
    && request.start < close.start && close.start < request.end
    && (close.ok || (close.status === 410 && close.error?.code === 'sessionExpired'));
}
const pendingRender = {client:'main',session:'old',start:1,end:5};
const retirement = {client:'main',session:'old',route:'close',start:2,end:3,ok:true};
assert.ok(retiresInFlight(pendingRender,retirement));
for (const change of [{start:4},{end:2},{client:'observer'},{session:'new'}])
  assert.ok(!retiresInFlight({...pendingRender,...change},retirement));
function qualifyCompilerErrors() {
  const unfinished = [];
  for (const failed of attempts) {
    const {error,route,session,serial,input} = failed;
    if (failed.ok) continue;
    // A newer draft cannot validate a malformed reply or an unobserved
    // request. HTTP and transport errors are checked separately.
    if (failed.status === 200 || !error) {
      unfinished.push(failed);
      continue;
    }
    if (route === 'close') continue;
    if (route.startsWith('editor/') && (error.status === 410 && error.code === 'sessionExpired'
        || error.revokedRender && error.failure === 'net::ERR_ABORTED')) {
      const close = attempts.find(item => retiresInFlight(failed,item));
      if (close) {
        error.reason = 'session retired during request';
        error.attempt = failed.start;
        error.proof = close.start;
      }
      continue;
    }
    // A close must race the response. Closing after a failure cannot excuse it.
    // An overlapping compile already in flight is not evidence of a retry.
    const sameSession = attempts.filter(next => next.client === failed.client && next.session === session && next.start > failed.start && next.ok);
    const replacement = sameSession.find(next => next.route === route && next.serial > serial);
    const closed = sameSession.find(next => next.route === 'close' && next.start < failed.end);
    if (!(error.status === 429 && error.code === 'busy' ||
      route === 'editor/render' && error.status === 409 && error.code === 'stale_draft')) continue;
    const retry = sameSession.find(next => next.start > failed.end && next.route === route && next.input === input);
    const proof = route === 'navigation/fragment' ? retry : retry ?? replacement ?? closed;
    error.attempt = failed.start;
    if (!proof) continue;
    error.proof = proof.start;
    error.reason = retry ? 'same input retried successfully' : replacement ? 'newer draft succeeded' : 'session retired during request';
  }
  return unfinished;
}
const interrupted = new WeakSet();
const revokedClosures = new WeakSet();
let readerDisabled = false;
let revokedDraft;
function interrupt(route) { interrupted.add(route.request()); return route.abort(); }
function observeFailures(target) {
  const client = target === page ? 'main' : 'observer';
  target.on('request', request => {
    const route = new URL(request.url()).pathname.replace(/^\/api\/hosted\//,'');
    if (!['editor/render','editor/map','preview','navigation/fragment','close'].includes(route)) return;
    const body = request.postDataJSON();
    if (!body.sessionId || route !== 'close' && (typeof body.source !== 'string' ||
      route !== 'preview' && !Number.isSafeInteger(body.serial))) return;
    const attempt = {start:++sequence,step:result.cases.length,client,route,session:sha(body.sessionId),serial:body.serial,input:sha(JSON.stringify(body))};
    attempts.push(attempt);
    compilerRequests.set(request,attempt);
  });
  target.on('response', reply => {
    const attempt = compilerRequests.get(reply.request());
    if (attempt) {
      attempt.status = reply.status();
      attempt.end = ++sequence;
      if (reply.status() === 200) errorReads.push(reply.json().then(body => {
        const request = reply.request().postDataJSON();
        if (attempt.route === 'navigation/fragment') {
          attempt.ok = body.serial === request.serial && body.sourceHash === sha(request.source) &&
            body.reference === request.reference && body.fragment?.basis === 'draft' &&
            ['found','missing','ambiguous','unavailable'].includes(body.fragment.status);
          return;
        }
        attempt.ok = attempt.route === 'close' ? body.closed === true : (attempt.route === 'editor/map'
          ? body.serial === request.serial && body.sourceHash === sha(request.source)
          : body.ok === true && (attempt.route === 'preview' ? typeof body.html === 'string'
            : body.serial === request.serial && body.source === request.source));
      }).catch(() => { attempt.invalidResponse = true; }));
    }
    if (reply.status() < 400) return;
    const entry = {client,path:new URL(reply.url()).pathname,status:reply.status()};
    if (attempt) attempt.error = entry;
    const route = entry.path.replace(/^\/api\/hosted\//,'');
    const disabledReader = readerDisabled && entry.status === 401
      && reply.request().headers().authorization === 'Bearer ' + fixture.tokens.reader;
    if (disabledReader && route === 'close') {
      // The revoked reader cannot read a close receipt. Chromium may also
      // cancel the response body once the shell drops the disabled session.
      revokedClosures.add(reply.request());
      entry.reason = 'close after reader revocation';
    }
    httpErrors.push(entry);
    errorReads.push(reply.json().then(body => {
      entry.code = body.error?.code;
      if (disabledReader && route === 'me' && entry.code === 'authentication') entry.reason = 'reader revoked during modal preview';
      if (entry.status === 404 && entry.code === 'unavailable' && route === 'office/legacy-capabilities') entry.reason = 'optional Office capability';
      if (entry.status === 404 && entry.code === 'unavailable' && route === 'media/resolve' && mediaOnly) entry.reason = 'hidden media fixture';
      if (entry.status === 410 && entry.code === 'sessionExpired' && route === 'close') entry.reason = 'retired session';
    }).catch(() => {}));
  });
  target.on('requestfailed', request => {
    const failure = request.failure()?.errorText;
    const retiredRender = revokedDraft && target === page && request.url().endsWith('/api/hosted/editor/render')
      && request.postDataJSON()?.sessionId === revokedDraft;
    const reason = interrupted.has(request) ? 'injected interruption'
      : revokedClosures.has(request) && failure === 'net::ERR_ABORTED' ? 'revoked close body discarded' : undefined;
    const entry = {client,path:new URL(request.url()).pathname,failure,reason};
    if (retiredRender) entry.revokedRender = true;
    const attempt = compilerRequests.get(request);
    if (attempt) { attempt.error = entry; attempt.end ??= ++sequence; }
    httpErrors.push(entry);
  });
  target.on('console', message => {
    if (message.type() !== 'error') return;
    const url = message.location().url;
    consoleLocations.push({client,path:url?.startsWith('http') ? new URL(url).pathname : ''});
  });
}
const result = { exe, sha256: sha(await readFile(exe)), version: execFileSync(exe, ['--version'], { windowsHide: true }).toString().trim(), cases: [], pageErrors: [], consoleErrors: [], clipboard: 'Injected in-page recorder; no host clipboard access', completed: false };

let fixture, server, browser, page, observer, base, uiBase, vite, stderr = '', localCalls = 0; const routeErrors = [], holders = [];
async function start() {
  const ready = await startHostedFixture(exe, fixture, bytes => { stderr += bytes; });
  base = ready.base;
  return ready.child;
}
async function api(route, body, actor = 'alice', expected = 200) { const response = await fetch(base + '/api/hosted/' + route, { method: body === undefined ? 'GET' : 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + fixture.tokens[actor] }, body: body === undefined ? undefined : JSON.stringify(body) }); const value = await response.json(); assert.equal(response.status, expected, JSON.stringify(value)); return value; }
async function policy(edit) { const old = await api('admin/policy', undefined, 'admin'); edit(old.users); return api('admin/policy', { expectedGeneration: old.generation, users: old.users }, 'admin'); }
const response = (target, predicate) => { const promise = target.waitForResponse(predicate, { timeout: 30000 }); promise.catch(() => {}); return promise; };
const click = (name, target = page) => target.getByRole('button', { name, exact: true }).click();
async function ready(target = page) { await workspaceCommand(target, 'file', '结构'); await target.getByLabel('托管结构目录完整性', { exact: true }).filter({ hasText: /完整|部分可用/ }).waitFor(); }
async function connected(target, actor) { if (await target.locator('#workspace').isVisible()) { await ready(target); await workspaceCommand(target, 'file', '退出并清除本页缓存'); } else { await target.goto(uiBase || base); if (await target.evaluate(() => !!sessionStorage.getItem('weftext-hosted-token'))) { await ready(target); await workspaceCommand(target, 'file', '退出并清除本页缓存'); } } await target.getByLabel('访问凭据', { exact: true }).fill(fixture.tokens[actor]); await click('连接', target); await ready(target); }
async function author(resource = 'Shared', target = page) { const opened = response(target, r => r.url().endsWith('/api/hosted/open') && r.request().postDataJSON()?.resource === resource); await target.locator('#documents').getByRole('button', { name: resource, exact: true }).click(); assert.equal((await opened).status(), 200); await target.waitForFunction(title => document.querySelector('#title')?.textContent === title && !document.querySelector('#reopen').disabled, resource); await workspaceMode(target, 'V01 源码'); await target.locator('#source .cm-content').waitFor(); await target.waitForFunction(() => document.querySelector('#node-reference')?.value.startsWith('weftext-node://')); }
async function draft(resource = 'Shared', target = page) { return target.evaluate(resource => { const me = JSON.parse(sessionStorage.getItem('weftext-hosted-identity')), key = `weftext-hosted-draft:${encodeURIComponent(me.deployment)}:${encodeURIComponent(me.actor)}:g${me.generation}:${resource}`; return JSON.parse(sessionStorage.getItem(key) ?? 'null'); }, resource); }
async function waitSource(source, resource = 'Shared', target = page) { await target.waitForFunction(({ source, resource }) => { const me = JSON.parse(sessionStorage.getItem('weftext-hosted-identity')), key = `weftext-hosted-draft:${encodeURIComponent(me.deployment)}:${encodeURIComponent(me.actor)}:g${me.generation}:${resource}`; return JSON.parse(sessionStorage.getItem(key) ?? '{}').source === source; }, { source, resource }); }
const panel = (target = page) => target.locator('#knowledge-links');
function outgoing(target = page) { return panel(target).locator('section').filter({ has: target.getByRole('heading', { name: '出链', exact: true }) }); }
function authoredRow(address, target = page) { return outgoing(target).locator('.query-result-row').filter({ has: target.getByText(address, { exact: true }) }); }
function backlinkPreview(target) {
  const backlinks = panel(target).locator('section').filter({has: target.getByRole('heading', {name:'稳定 ID 反链',exact:true})});
  return backlinks.getByRole('button', {name:'在侧边查看来源',exact:true});
}
function sourceSide(target) { return target.getByRole('dialog', {name:'反链来源 · Other',exact:true}); }
function editorState(target) {
  return target.locator('#source .cm-content').evaluate(element => {
    const { doc, selection } = element.cmTile.root.view.state;
    return { source:doc.toString(), selection:selection.main.toJSON() };
  });
}
async function sourceIdle(target = page) { const rendered = response(target, r => r.url().endsWith('/api/hosted/editor/render') && r.status() === 200); await workspaceCommand(target, 'view', '更新写作预览'); await rendered; await target.waitForFunction(() => document.querySelector('#source [role="status"]')?.textContent === '预览对应当前草稿；编辑仍须明确保存。'); }
async function readLinksAction(target = page) { await workspaceCommand(target, 'knowledge', '知识链接'); await panel(target).getByRole('button', { name: '读取链接与潜在提及', exact: true }).click(); }
async function readLinks(target = page) { await sourceIdle(target); const received = response(target, r => r.url().endsWith('/api/hosted/knowledge-links/read')); await readLinksAction(target); const reply = await received; assert.equal(reply.status(), 200, await reply.text()); const profile = await reply.json(); await writeFile(path.join(out, `links-profile-${Date.now()}.json`), JSON.stringify(profile, null, 2)); await panel(target).getByRole('heading', { name: '潜在提及', exact: true }).waitFor(); return profile; }
async function convert(address, form = 'relative', target = page) { const row = authoredRow(address, target); await row.getByLabel('链接地址形式：' + address, { exact: true }).selectOption(form); const received = response(target, r => r.url().endsWith('/api/hosted/knowledge-links/convert')); await row.getByRole('button', { name: '转换此链接', exact: true }).click(); const reply = await received; assert.equal(reply.status(), 200); return reply.json(); }
async function savedSource(resource) { const doc = await api('open', { resource }); try { return doc.source; } finally { await api('close', { sessionId: doc.sessionId }); } }
function bounded(promise, name) { let timer; return Promise.race([promise, new Promise((_, reject) => timer = setTimeout(() => reject(new Error('Timed out waiting for ' + name)), 30000))]).finally(() => clearTimeout(timer)); }
function held(pattern, { before = false, statuses = [200], predicate = () => true } = {}) {
  let resume, report, finish, busyInput;
  const resumed = new Promise(resolve => resume = resolve), observed = new Promise(resolve => report = resolve), finished = new Promise(resolve => finish = resolve);
  let selected = false;
  const handler = async route => {
    if (selected || !predicate(route.request())) { await route.continue(); return; }
    selected = true;
    try {
      const request = route.request().postDataJSON();
      if (busyInput) assert.deepEqual(request, busyInput, 'Only an identical session, source and serial qualify as a native render retry');
      if (before) { report({ request }); await resumed; }
      const fetched = await route.fetch(), body = await fetched.json();
      if (['**/api/hosted/editor/render','**/api/hosted/navigation/fragment'].includes(pattern) && !before) {
        const busy = fetched.status() === 429 && body.error?.code === 'busy';
        if (busy || busyInput) {
          const log = result.renderAttempts ??= [];
          const file = 'render-attempt-' + log.length + '.json';
          await writeFile(path.join(out, file), await fetched.body());
          log.push({file, status:fetched.status(), input:sha(JSON.stringify(request))});
        }
        if (busy) {
          busyInput = request;
          await route.fulfill({response:fetched});
          selected = false; // The application owns any retry, still bounded by the original timeout.
          return;
        }
      }
      assert.ok(statuses.includes(fetched.status()), JSON.stringify(body));
      if (!before) { report({ request, body }); await resumed; }
      await route.fulfill({ response: fetched });
    } catch (error) {
      routeErrors.push(pattern + ': ' + String(error)); report({ error }); await route.abort('failed').catch(() => {});
    } finally { if (selected) finish(); }
  };
  const holder = { pattern, handler, get observed() { return bounded(observed, pattern); }, get finished() { return bounded(finished, pattern + ' handler'); }, release: () => resume() };
  holders.push(holder);
  return holder;
}
async function release(holder, target = page) { holder.release(); await holder.finished; await target.unroute(holder.pattern, holder.handler); }
async function passed(message) { result.cases.push(message); await writeFile(path.join(out, 'progress.json'), stringifyServeJson(result, 2)); console.log(message); }
async function checkNavigationDrawer(target) {
  const wide = target.viewportSize();
  const toggle = target.locator('.hosted-navigation-toggle');
  const navigation = target.locator('#hosted-navigation');
  const close = navigation.getByRole('button', {name:'关闭',exact:true});
  const check = async expanded => {
    await target.locator(`.hosted-navigation-toggle[aria-expanded="${expanded}"]`).waitFor();
    assert.equal(await navigation.isVisible(), expanded);
    assert.equal(await navigation.getAttribute('aria-hidden'), String(!expanded));
    assert.equal(await navigation.evaluate(element => element.inert), !expanded);
  };
  const returned = async () => {
    await check(false);
    assert.ok(await toggle.evaluate(button => button === document.activeElement));
  };
  const inspector = target.locator('.hosted-inspector');
  const structure = target.locator('#structure');
  const title = structure.getByLabel('新笔记标题', {exact:true});
  await structure.getByLabel('结构操作', {exact:true}).selectOption('create');
  await title.fill('未提交的结构标题');
  await check(true);
  await toggle.click();
  await check(false);
  await target.setViewportSize({width:375,height:740});
  await target.waitForFunction(() => !document.querySelector('#close-navigation').hidden);
  assert.ok(await inspector.isHidden());
  await toggle.click();
  await check(true);
  assert.ok(await close.evaluate(button => button === document.activeElement));
  await close.click();
  await returned();
  await toggle.press('Enter');
  await target.locator('#term').press('Escape');
  await returned();
  const structureButton = await workspaceCommand(target, 'file', '结构');
  assert.equal(await title.inputValue(), '未提交的结构标题');
  await toggle.click();
  const shared = navigation.getByRole('button', {name:'Shared',exact:true});
  const failed = target.waitForEvent('requestfailed', request => request.url().endsWith('/api/hosted/open'));
  await target.route('**/api/hosted/open', interrupt, {times:1});
  await shared.click();
  await failed;
  await target.locator('#documents button:enabled').first().waitFor();
  await check(true);
  assert.ok(await structure.isVisible());
  assert.equal(await title.inputValue(), '未提交的结构标题');
  for (const resource of ['Shared', 'Other', 'Shared']) {
    if (await navigation.isHidden()) await toggle.click();
    const opened = response(target, r => r.url().endsWith('/api/hosted/open') && r.request().postDataJSON()?.resource === resource);
    await navigation.getByRole('button', {name:resource,exact:true}).click();
    assert.equal((await opened).status(), 200);
    await returned();
    assert.ok(await inspector.isHidden(), 'An overlay still covers the opened document');
    assert.equal(await structureButton.getAttribute('aria-pressed'), 'false');
    await target.waitForFunction(title => document.querySelector('#title').textContent === title && !document.querySelector('#reopen').disabled, resource);
  }
  assert.equal(await target.locator('.hosted-document-tabs [role=tab]').count(), 2);
  await target.setViewportSize(wide);
  await target.waitForFunction(() => document.querySelector('#close-navigation').hidden);
  await check(false);
  await structure.waitFor();
  assert.equal(await title.inputValue(), '未提交的结构标题');
  assert.equal(await structureButton.getAttribute('aria-pressed'), 'true');
  await toggle.click();
  await check(true);
  await author('Other', target);
  assert.ok(await structure.isVisible(), 'Wide navigation must keep the docked inspector');
  await title.focus();
  await target.setViewportSize({width:1200,height:800});
  await inspector.waitFor({state:'hidden'});
  assert.ok(await toggle.evaluate(button => button === document.activeElement));
  await workspaceCommand(target, 'knowledge', '知识链接');
  await target.locator('#knowledge-links').waitFor();
  await author('Shared', target);
  assert.ok(await inspector.isHidden());
  assert.equal(await target.locator('.workspace-ribbon [aria-controls="knowledge-links"]').getAttribute('aria-pressed'), 'false');
  await workspaceCommand(target, 'knowledge', '知识链接');
  await target.locator('.hosted-inspector-header button').focus();
  await target.setViewportSize(wide);
  await structure.waitFor();
  assert.equal(await title.inputValue(), '未提交的结构标题');
  assert.ok(await toggle.evaluate(button => button === document.activeElement));
  await target.setViewportSize({width:760,height:740});
  await check(false);
  await toggle.click();
  await check(true);
  await target.setViewportSize(wide);
  await target.waitForFunction(() => !document.querySelector('.hosted-document').inert);
  await check(true);
  await structure.waitFor();
  await target.locator('.hosted-inspector-header button').click();
  await passed('Inspector input survives overlay navigation, failed opens and panel changes. Wide selection is restored without covering the narrow document');
  await workspaceMode(target, 'V01 源码');
  await target.locator('#source .cm-content').waitFor();
  await target.waitForFunction(() => document.querySelector('#node-reference')?.value.startsWith('weftext-node://'));
  await passed('Hosted drawer supports close, Escape and focus return, stays open on failed selection, closes on new and retained notes, and preserves both wide layouts');
}
async function checkHistoryFocus(target) {
  const wide = target.viewportSize(), editor = target.locator('#source .cm-content');
  const original = (await editorState(target)).source;
  await target.setViewportSize({width:1000,height:800});
  const delayed = held('**/api/hosted/history/list');
  await target.route(delayed.pattern,delayed.handler);
  await workspaceCommand(target,'review','保存历史');
  await delayed.observed;
  await editor.press('ControlOrMeta+End');
  const ime = await target.context().newCDPSession(target);
  await ime.send('Input.imeSetComposition',{text:'zhong',selectionStart:5,selectionEnd:5});
  await release(delayed,target);
  await target.locator('#history-list:not([hidden])').waitFor({state:'attached'});
  await target.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert.ok(await editor.evaluate(el => !el.closest('[inert]') && el === document.activeElement));
  await ime.send('Input.insertText',{text:'中'});
  await ime.detach();
  await waitSource(original+'中','Shared',target);
  await editor.press('ControlOrMeta+z');
  await waitSource(original,'Shared',target);
  await workspaceCommand(target,'review','保存历史');
  await target.locator('#history-list').waitFor();
  await target.locator('.hosted-inspector-header button').click();
  await target.setViewportSize(wide);
  await passed('Late history stays off the composing source. The committed character undoes and a fresh history command opens normally');
}
async function checkFieldFocus(target) {
  const wide = target.viewportSize();
  await target.setViewportSize({width:1400,height:800});
  await workspaceCommand(target,'knowledge','查询');
  const aliases = target.getByLabel('获权字段 core/aliases',{exact:true});
  for (const field of await target.getByLabel(/^获权字段 /).all()) await field.uncheck();
  await target.getByLabel('查询对象 Secret',{exact:true}).check();
  await target.getByLabel('查询对象 Shared',{exact:true}).uncheck();
  await aliases.check();
  await target.getByLabel('托管完整查询计划（JSON）',{exact:true}).fill(JSON.stringify({select:[{name:'aliases',expr:'aliases'}]}));
  const queried = response(target,r => r.url().endsWith('/api/hosted/query'));
  await click('运行托管高级查询',target);
  assert.equal((await queried).status(),200);
  const edit = target.getByRole('button',{name:/编辑 Secret 的.*独立字段权限/});
  const delayed = held('**/api/hosted/fields/read');
  await target.route(delayed.pattern,delayed.handler);
  await edit.click();
  await delayed.observed;
  const term = target.locator('#term'), ime = await target.context().newCDPSession(target);
  await term.focus();
  await ime.send('Input.imeSetComposition',{text:'zhong',selectionStart:5,selectionEnd:5});
  await release(delayed,target);
  await target.locator('#fields section > fieldset:not([disabled])').waitFor();
  await target.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert.ok(await term.evaluate(el => el === document.activeElement));
  assert.equal(await term.inputValue(),'zhong');
  await ime.send('Input.insertText',{text:'中'});
  await ime.detach();
  assert.equal(await term.inputValue(),'中');
  await term.clear();
  await workspaceCommand(target,'knowledge','查询');
  await edit.click();
  await target.locator('#fields fieldset :focus').waitFor();
  await workspaceCommand(target,'knowledge','查询');
  await aliases.uncheck();
  await target.locator('.hosted-inspector-header button').click();
  await target.setViewportSize(wide);
  await passed('Late query field read leaves search composition intact and a fresh edit focuses its field');
}
async function checkPanelLifetime(target) {
  const before = await editorState(target);
  const trigger = backlinkPreview(target), side = sourceSide(target);
  const close = target.locator('.hosted-inspector-header button');
  const holdOpen = async () => {
    const holder = held('**/api/hosted/open', {predicate: request => request.postDataJSON()?.resource === 'Other'});
    await target.route(holder.pattern, holder.handler);
    await trigger.click();
    const {body} = await holder.observed;
    return async () => {
      const closed = response(target, r => r.url().endsWith('/api/hosted/close') && r.request().postDataJSON()?.sessionId === body.sessionId);
      await release(holder, target);
      assert.equal((await closed).status(), 200);
      await api('session/keepalive', {sessionId:body.sessionId}, 'alice', 410);
    };
  };
  const covered = await holdOpen();
  await target.locator('.hosted-navigation-toggle').click();
  await covered();
  assert.equal(await side.count(), 0);
  assert.ok(await target.locator('#close-navigation').evaluate(button => button === document.activeElement));
  await target.locator('#close-navigation').click();
  const filter = panel(target).locator('.knowledge-link-filter input');
  const matching = await holdOpen();
  await filter.fill('Other');
  assert.ok(await trigger.isVisible());
  await matching();
  await target.waitForFunction(() => !document.querySelector('#knowledge-links button[aria-busy="true"]'));
  assert.equal(await side.count(), 0);
  assert.ok(await filter.evaluate(input => document.activeElement === input));
  await filter.clear();
  const filtered = await holdOpen();
  await filter.fill('Other');
  assert.equal(await trigger.getAttribute('aria-busy'), 'true');
  await filter.fill('NO_MATCH_FOR_THIS_BACKLINK');
  assert.ok(await trigger.isHidden());
  await panel(target).locator('.knowledge-link-filter button').click();
  assert.ok(await trigger.isVisible());
  assert.equal(await trigger.getAttribute('aria-busy'), null);
  await filtered();
  assert.equal(await side.count(), 0);
  assert.ok(await filter.evaluate(input => document.activeElement === input));
  await passed('Filtering out and restoring a backlink in the open panel retires its delayed preview and session without displacing filter focus');
  const old = await holdOpen();
  await close.click();
  await workspaceCommand(target, 'knowledge', '知识链接');
  assert.equal(await trigger.getAttribute('aria-busy'), null);
  const fresh = await holdOpen();
  await old();
  assert.equal(await side.count(), 0);
  assert.equal(await trigger.getAttribute('aria-busy'), 'true');
  await fresh();
  await side.waitFor();
  assert.equal(await side.locator('pre').textContent(), fixture.sources.Other);
  await target.keyboard.press('Escape');
  await side.waitFor({state:'detached'});
  assert.ok(await trigger.evaluate(button => button === document.activeElement));
  assert.deepEqual(await editorState(target), before);
  await passed('Covered and reopened backlink panels retire old previews, release their original sessions, and preserve a fresh request on the same trigger');
}
async function checkRetiredNavigation(target, step, go) {
    const before = await editorState(target);
    const delayed = held('**/api/hosted/' + step);
    await target.route(delayed.pattern, delayed.handler);
    await go();
    const {request,body} = await delayed.observed;
    assert.ok(await target.locator('#reopen').isEnabled(), 'Navigation must not lock the shell');
    const session = step === 'open' ? body.sessionId : request.sessionId;
    const closed = session && response(target,r => r.url().endsWith('/api/hosted/close') && r.request().postDataJSON()?.sessionId === session);
    await workspaceCommand(target, 'home', '属性');
    await target.locator('#fields').waitFor();
    assert.ok(await target.locator('#node-navigation').isHidden());
    await release(delayed, target);
    if (closed) {
      assert.equal((await closed).status(),200);
      await api('session/keepalive', {sessionId:session}, 'alice', 410);
    }
    assert.ok(await target.locator('#fields').isVisible());
    assert.equal(await target.locator('#title').textContent(),'Shared');
    assert.deepEqual(await editorState(target),before);
}
async function checkComposingLayout(target) {
  const wide = target.viewportSize();
  const inspector = target.locator('.hosted-inspector'), toggle = target.locator('.hosted-navigation-toggle');
  const term = target.locator('#term'), filter = panel(target).locator('.knowledge-link-filter input');
  const frames = () => target.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const resize = async (width, control) => {
    await target.setViewportSize({...wide,width});
    await frames();
    if (control) {
      assert.ok(await control.isVisible(), 'Resize hid the composing control at ' + width);
      assert.ok(await control.evaluate(el => el === document.activeElement && !el.closest('[inert]')));
    }
  };
  const start = async control => {
    await control.focus();
    await control.dispatchEvent('compositionstart',{data:''});
  };
  const finish = async (control,text) => {
    assert.ok(await control.evaluate((el,text) => {
      el.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true,data:text}));
      if (document.activeElement !== el || !el.getClientRects().length) return false;
      el.value = text;
      el.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertCompositionText',data:text}));
      return true;
    },text));
    await frames();
    assert.equal(await control.inputValue(),text);
  };
  await readLinks(target);
  await start(filter);
  await resize(1100,filter);
  await resize(wide.width,filter);
  await resize(1100,filter);
  await panel(target).getByLabel('显示潜在提及',{exact:true}).dispatchEvent('change');
  await finish(filter,'汉字筛选');
  assert.ok(await inspector.isHidden());
  assert.ok(await toggle.evaluate(el => el === document.activeElement));
  await workspaceCommand(target,'file','结构');
  const title = target.locator('#structure').getByLabel('新笔记标题',{exact:true});
  await start(title);
  await resize(wide.width,title);
  await finish(title,'中文标题');
  assert.ok(await filter.isVisible());
  assert.equal(await filter.inputValue(),'汉字筛选');
  await panel(target).locator('.knowledge-link-filter button').click();
  await start(term);
  await resize(740,term);
  await finish(term,'中文检索');
  assert.ok(await term.isHidden());
  await resize(wide.width);
  await term.clear();
  await start(filter);
  await resize(1100,filter);
  await filter.evaluate(el => el.remove());
  await inspector.waitFor({state:'hidden'});
  await resize(wide.width);
  await readLinks(target);
  await start(filter);
  await resize(1100,filter);
  await target.locator('#logout').evaluate(button => button.click());
  assert.ok(await target.locator('#workspace').isHidden());
  assert.ok(await inspector.evaluate(el => el.hidden));
  await resize(wide.width);
  assert.ok(await inspector.evaluate(el => el.hidden));
  await connected(target,'alice');
  await author('Shared',target);
  await readLinks(target);
  assert.equal(await filter.inputValue(),'');
  await passed('Synthetic Chinese composition retains the active filter, title and search through breakpoint changes, accepts final input and releases layout when removed');
  const original = (await editorState(target)).source;
  await workspaceMode(target,'V04 可视写作');
  const paragraph = target.getByRole('textbox',{name:'编辑段落文字',exact:true}).first();
  await paragraph.press('ControlOrMeta+End');
  const initial = await paragraph.inputValue();
  const ime = await target.context().newCDPSession(target);
  const edits = [];
  const record = request => { if (request.url().endsWith('/api/hosted/editor/edit')) edits.push(request); };
  target.on('request',record);
  try {
    for (const key of ['z','y']) {
      await paragraph.press('ControlOrMeta+' + key);
      await ime.send('Input.imeSetComposition',{text:'zhong',selectionStart:5,selectionEnd:5});
      assert.equal(await paragraph.inputValue(),initial+'zhong');
      await target.waitForTimeout(350);
      assert.equal(edits.length,0);
      await ime.send('Input.imeSetComposition',{text:'',selectionStart:0,selectionEnd:0});
      assert.equal(await paragraph.inputValue(),initial);
      await frames();
    }
  } finally { target.off('request',record); await ime.detach(); }
  await passed('Empty Undo and Redo keep the focused visual writer composing without submitting preedit text');
  await start(paragraph);
  await resize(1100,paragraph);
  assert.ok(await inspector.isVisible());
  const edit = response(target,r => r.url().endsWith('/api/hosted/editor/edit'));
  await finish(paragraph,(await paragraph.inputValue()) + '正文输入');
  assert.ok(await inspector.isHidden());
  assert.ok((await (await edit).json()).source.includes('正文输入'));
  await workspaceMode(target,'V01 源码');
  await target.locator('#source .cm-content').press('ControlOrMeta+z');
  await waitSource(original,'Shared',target);
  await sourceIdle(target);
  await resize(wide.width);
  await target.locator('.hosted-inspector-header button').click();
  await passed('Logout clears an unfinished composition without restoring its panel. V04 accepts final Chinese input across resize as one undoable edit');
}
async function checkFragmentRevocation(target) {
  await sourceIdle(target);
  await workspaceMode(target,'V05 阅读');
  // Begin just after the observer's poll so it cannot mask a missing
  // installation check by clearing the view before the receipt is released.
  const prior = await (await response(target,r => r.url().endsWith('/api/hosted/me'))).json();
  const fragment = held('**/api/hosted/navigation/fragment');
  await target.route(fragment.pattern,fragment.handler);
  const reference = fixture.refs.Other + '#%E7%AB%A0';
  await target.locator(`#source .hosted-flow a[title="${reference}"]`).first().click();
  const {request,body} = await fragment.observed;
  assert.equal(request.reference,reference);
  assert.equal(body.fragment.status,'found');
  assert.equal(await draft('Other',target),null);
  const audit = await target.evaluateHandle(() => {
    const title = document.querySelector('#title'), seen = [];
    const observer = new MutationObserver(records => {
      for (const record of records)
        if ([...record.addedNodes].some(node => node.textContent === 'Other')) seen.push('title');
    });
    observer.observe(title,{childList:true});
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key,value) {
      if (this === sessionStorage && key.startsWith('weftext-hosted-draft:') && key.endsWith(':Other')) seen.push('draft');
      return set.call(this,key,value);
    };
    return () => { Storage.prototype.setItem = set; observer.disconnect(); return seen; };
  });
  const closed = response(target,r => r.url().endsWith('/api/hosted/close') && r.request().postDataJSON()?.sessionId === request.sessionId);
  await policy(users => { delete users.alice.grants.Other; });
  assert.equal(await target.locator('#title').textContent(),'Shared');
  const verified = response(target,r => r.url().endsWith('/api/hosted/me'));
  await release(fragment,target);
  await target.waitForFunction(() => document.querySelector('#title').textContent !== 'Shared');
  assert.deepEqual(await audit.evaluate(stop => stop()),[]);
  await audit.dispose();
  const latest = await verified;
  assert.equal(latest.status(),200);
  assert.ok((await latest.json()).generation > prior.generation);
  assert.equal((await closed).status(),410);
  assert.equal(await target.locator('#documents button').count(),0);
  await passed('Revoking a staged exact fragment after Core replied closes its session without ever publishing its title or draft');
}
async function checkFragmentQuota(target) {
  const original = (await editorState(target)).source;
  const editor = target.locator('#source .cm-content');
  await editor.press('ControlOrMeta+End');
  await target.keyboard.insertText('\n\n片段跳转前未保存正文');
  await sourceIdle(target);
  const before = await editorState(target);
  assert.ok(before.source.endsWith('片段跳转前未保存正文'));
  await workspaceMode(target,'V05 阅读');
  const fragment = held('**/api/hosted/navigation/fragment');
  await target.route(fragment.pattern,fragment.handler);
  const reference = fixture.refs.Other + '#%E7%AB%A0';
  await target.locator(`#source .hosted-flow a[title="${reference}"]`).first().click();
  const {request,body} = await fragment.observed;
  assert.equal(request.reference,reference);
  assert.equal(body.fragment.status,'found');
  assert.equal(await draft('Other',target),null);
  const closed = response(target,r => r.url().endsWith('/api/hosted/close') && r.request().postDataJSON()?.sessionId === request.sessionId);
  const fault = await target.evaluateHandle(() => {
    const me = JSON.parse(sessionStorage.getItem('weftext-hosted-identity'));
    const key = `weftext-hosted-draft:${encodeURIComponent(me.deployment)}:${encodeURIComponent(me.actor)}:g${me.generation}:Other`;
    const set = Storage.prototype.setItem;
    let writes = 0;
    Storage.prototype.setItem = function(name,value) {
      if (this === sessionStorage && name === key && ++writes === 1) throw new DOMException('Other','QuotaExceededError');
      return set.call(this,name,value);
    };
    return () => { Storage.prototype.setItem = set; return writes; };
  });
  let writes;
  try {
    await release(fragment,target);
    assert.equal((await closed).status(),200);
  } finally {
    writes = await fault.evaluate(restore => restore());
    await fault.dispose();
  }
  assert.equal(writes,1);
  await api('session/keepalive',{sessionId:request.sessionId},'alice',410);
  assert.equal(await target.locator('#title').textContent(),'Shared');
  assert.deepEqual(await editorState(target),before);
  assert.equal(await draft('Other',target),null);
  assert.ok(await target.locator('#node-navigation').isVisible());
  assert.match(await target.locator('#node-navigation').innerText(),/未切换文档/);
  await workspaceMode(target,'V01 源码');
  await editor.press('ControlOrMeta+z');
  await waitSource(original,'Shared',target);
  assert.equal((await editorState(target)).source,original);
  await sourceIdle(target);
  await passed('Exact fragment navigation reports a failed first target cache write, releases the target session and preserves the current draft, selection and undo');
}
async function checkFilterBeforeOpen(target) {
  const wide = target.viewportSize(), term = target.locator('#term');
  const toggle = target.locator('.hosted-navigation-toggle');
  const editor = target.locator('#source .cm-content');
  await editor.press('ControlOrMeta+End');
  const before = await editorState(target);
  for (const step of ['open','navigation/ref']) {
    await author('Other',target);
    await sourceIdle(target);
    if (step==='navigation/ref') {
      await target.setViewportSize({width:375,height:740});
      await toggle.click();
    }
    const delayed = held('**/api/hosted/'+step);
    await target.route(delayed.pattern,delayed.handler);
    await target.locator('#documents').getByRole('button',{name:'Shared',exact:true}).click();
    assert.equal((await delayed.observed).body.resource,'Shared');
    await term.fill('now');
    const render = response(target,r=>r.url().endsWith('/api/hosted/editor/render') && r.status()===200 &&
      r.request().postDataJSON()?.source===before.source);
    await release(delayed,target);
    await render;
    await target.waitForFunction(()=>document.querySelector('#title').textContent==='Shared' && !document.querySelector('#reopen').disabled &&
      document.querySelector('#source [role="status"]')?.textContent==='预览对应当前草稿；编辑仍须明确保存。');
    await target.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    assert.ok(await term.evaluate(el=>document.activeElement===el),'search focus must survive '+step);
    await target.keyboard.type('x');
    assert.equal(await term.inputValue(),'nowx');
    assert.deepEqual(await editorState(target),before);
    await term.clear();
    if (step==='navigation/ref') {
      assert.equal(await toggle.getAttribute('aria-expanded'),'true');
      await term.press('Escape');
      await target.setViewportSize(wide);
    }
  }
  await passed('Search input during open or reference lookup keeps focus and the narrow drawer through retained source restoration');
}
async function checkVisualNavigation(target) {
  const original = (await editorState(target)).source;
  const paragraph = target.getByRole('textbox',{name:'编辑段落文字',exact:true}).first();
  const link = target.locator(`#source .hosted-flow a[title="${fixture.refs.Other}#%E7%AB%A0"] + button`).first();
  const holdWrite = async (text, atStart = false) => {
    const edit = held('**/api/hosted/editor/edit');
    await target.route(edit.pattern,edit.handler);
    await paragraph.press(atStart ? 'ControlOrMeta+Home' : 'ControlOrMeta+End');
    await target.keyboard.insertText(text);
    assert.ok((await edit.observed).body.source.includes(text));
    return edit;
  };
  const editor = target.locator('#source .cm-content');
  await editor.press('ControlOrMeta+End');
  const same = fixture.refs.Shared + '#after-write';
  await target.keyboard.insertText(`\n\n= 写回后的大纲 <after-write>\n\n#link("${same}")[同篇定位]`);
  await sourceIdle(target);
  await workspaceMode(target,'V04 可视写作');
  const outlineEdit = await holdWrite('大纲正文');
  await target.getByRole('button',{name:'打开源码编辑',exact:true}).first().click();
  await target.locator('#status').filter({hasText:'正在更新可编辑的内容'}).waitFor();
  assert.ok(await paragraph.evaluate(node=>document.activeElement===node && node.value.endsWith('大纲正文')));
  const scan = response(target,r => r.url().endsWith('/api/hosted/knowledge-links/read'));
  await workspaceCommand(target,'view','大纲／标题结构');
  await release(outlineEdit,target);
  const profile = await scan;
  assert.equal(profile.status(),200);
  assert.equal(profile.request().postDataJSON().source,(await outlineEdit.observed).body.source);
  assert.ok((await profile.json()).headingStructure.items.some(item=>item.text==='写回后的大纲'));
  await panel(target).locator('details[data-knowledge-view="headings"][open] .outline-jump').filter({hasText:'写回后的大纲'}).waitFor();
  await target.locator('.hosted-inspector-header button').click();
  assert.ok(await paragraph.isEditable());
  assert.ok((await paragraph.inputValue()).endsWith('大纲正文'));
  const sameButton = target.locator(`#source .hosted-flow a[title="${same}"] + button`);
  for (const moved of [true,false]) {
    const pending = await holdWrite(moved ? '移动光标' : '保留光标');
    const located = response(target,r => r.url().endsWith('/api/hosted/navigation/fragment') && r.status() === 200);
    await sameButton.click();
    if (moved) await paragraph.press('ArrowLeft');
    await release(pending,target);
    const {origin} = (await (await located).json()).fragment;
    assert.ok(origin);
    if (moved) {
      await target.locator('#node-navigation [role=status]').waitFor({state:'detached'});
      assert.ok(await paragraph.isEditable());
      assert.equal(await paragraph.evaluate(el => el.selectionStart), (await paragraph.inputValue()).length-1);
    } else {
      await target.locator('#node-navigation').filter({hasText:'唯一定位标签'}).waitFor();
      assert.deepEqual((await editorState(target)).selection, {anchor:origin.utf16From,head:origin.utf16To});
    }
  }
  await passed('A pending V04 write preserves a single same-note jump unless the user moves the caret');
  await editor.press('ControlOrMeta+z');
  await editor.press('ControlOrMeta+z');
  await editor.press('ControlOrMeta+z');
  await editor.press('ControlOrMeta+z');
  await waitSource(original,'Shared',target);
  await passed('V04 outline opens with the exact heading from the settled pending edit and leaves the visual writer editable');
  await sourceIdle(target);
  await workspaceMode(target,'V04 可视写作');
  const other = target.locator('#documents').getByRole('button',{name:'Other',exact:true});
  for (const separated of [false,true]) {
    const text = await paragraph.inputValue();
    assert.ok(text.includes(' '));
    const first = await holdWrite('第一笔',separated);
    const {request,body} = await first.observed;
    const accepted = body.source;
    if (separated) await paragraph.press('ControlOrMeta+End');
    await target.keyboard.insertText('第二笔');
    const expected = separated ? '第一笔'+text+'第二笔' : text+'第一笔第二笔';
    const recovery = (await draft('Shared',target)).source;
    if (separated) assert.ok(recovery.includes(expected.replaceAll(' ','\\u{20}')));
    const second = response(target,r => r.url().endsWith('/api/hosted/editor/edit') &&
      r.request().postDataJSON()?.sessionId === request.sessionId && r.request().postDataJSON()?.source === accepted);
    // Let the real writer render its last input before the switch retires it.
    const opening = held('**/api/hosted/open',{before:true,predicate:r=>r.postDataJSON()?.resource==='Other'});
    await target.route(opening.pattern,opening.handler);
    const settled = response(target,r => r.url().endsWith('/api/hosted/editor/render') && r.status() === 200 &&
      r.request().postDataJSON()?.sessionId === request.sessionId && r.request().postDataJSON()?.source.includes(expected));
    await other.click();
    assert.ok(await other.isDisabled());
    await release(first,target);
    const reply = await second;
    assert.equal(reply.status(),200);
    const combined = (await reply.json()).source;
    assert.equal(combined,original.replace(text,expected));
    assert.equal(combined===recovery,!separated);
    await opening.observed;
    assert.equal((await (await settled).json()).source,combined);
    await release(opening,target);
    await target.waitForFunction(() => !document.querySelector('#reopen').disabled);
    assert.equal(await target.locator('#title').textContent(),'Other','one click must settle both edits made before the switch');
    await sourceIdle(target);
    await author('Shared',target);
    assert.equal((await editorState(target)).source,combined);
    // Adjacent typing may share one CodeMirror history group.
    await editor.press('ControlOrMeta+z');
    if ((await editorState(target)).source === accepted) await editor.press('ControlOrMeta+z');
    await waitSource(original,'Shared',target);
    await sourceIdle(target);
    await workspaceMode(target,'V04 可视写作');
  }
  await passed('One direct V04 switch settles adjacent and separated pre-click edits, retaining native spaces and Undo on return');
  const aba = await holdWrite('原位校验');
  const prior = (await aba.observed).body.source;
  await other.click();
  assert.ok(await other.isDisabled());
  await paragraph.press('ControlOrMeta+End');
  await target.keyboard.insertText('改');
  await target.keyboard.press('Backspace');
  assert.equal((await draft('Shared',target)).source,prior);
  await release(aba,target);
  await target.waitForFunction(() => !document.querySelector('#reopen').disabled);
  assert.equal(await target.locator('#title').textContent(),'Shared');
  await workspaceMode(target,'V01 源码');
  assert.equal((await editorState(target)).source,prior);
  await editor.press('ControlOrMeta+z');
  await waitSource(original,'Shared',target);
  await sourceIdle(target);
  await workspaceMode(target,'V04 可视写作');
  await passed('Later V04 input cancels the pending switch even when deleting it restores the exact pre-click draft');
  for (const kind of ['文档','正文','查询']) {
    const trigger = kind === '文档' ? other : kind === '正文' ? link : await queryOpenButton(target);
    const text = kind + '待回写';
    const edit = await holdWrite(text);
    const requests = [];
    const record = request => {
      if (/\/api\/hosted\/(navigation\/resolve|open)$/.test(request.url())) requests.push(new URL(request.url()).pathname);
    };
    target.on('request',record);
    await trigger.click();
    if (kind === '正文') assert.ok(await paragraph.evaluate(el => el === document.activeElement));
    else await paragraph.press('ControlOrMeta+End');
    await target.keyboard.insertText('继续输入');
    const continued = response(target,r => r.url().endsWith('/api/hosted/editor/edit') && r.request().postDataJSON()?.source.includes(text));
    await release(edit,target);
    const updated = (await (await continued).json()).source;
    assert.ok(updated.includes(text + '继续输入'));
    await waitSource(updated,'Shared',target);
    if (kind === '文档') await target.waitForFunction(() => !document.querySelector('#reopen').disabled);
    await sourceIdle(target);
    target.off('request',record);
    assert.deepEqual(requests,[]);
    assert.equal(await target.locator('#title').textContent(),'Shared');
  }
  await target.locator('.hosted-inspector-header button').click();
  const next = await holdWrite('正常跳转');
  const resolving = held('**/api/hosted/navigation/resolve',{before:true});
  await target.route(resolving.pattern,resolving.handler);
  const rendered = response(target,r => r.url().endsWith('/api/hosted/editor/render') && r.status() === 200 &&
    r.request().postDataJSON()?.source.includes('正常跳转'));
  await link.click();
  await release(next,target);
  await resolving.observed;
  assert.ok((await (await rendered).json()).ok);
  await release(resolving,target);
  await target.locator('#node-navigation').filter({hasText:'唯一定位标签'}).waitFor();
  assert.equal(await target.locator('#title').textContent(),'Other');
  await sourceIdle(target);
  await author('Shared',target);
  assert.ok((await editorState(target)).source.includes('文档待回写继续输入正文待回写继续输入查询待回写继续输入正常跳转'));
  for (let i=0;i<7;i++) await editor.press('ControlOrMeta+z');
  await waitSource(original,'Shared',target);
  assert.equal(await savedSource('Shared'),fixture.sources.Shared);
  await passed('V04 document, link and query jumps yield to later typing during a pending write. Its own writeback still permits a fresh jump with Undo retained');
}
async function queryOpenButton(target) {
  await workspaceCommand(target,'knowledge','查询');
  await target.getByLabel('查询对象 Secret',{exact:true}).check();
  await target.getByLabel('托管完整查询计划（JSON）',{exact:true}).fill(JSON.stringify({select:[{name:'label',expr:'"test"'}]}));
  const queried = response(target,r => r.url().endsWith('/api/hosted/query'));
  await click('运行托管高级查询',target);
  const rows = (await (await queried).json()).result.rows;
  const index = rows.findIndex(row => row.resource === 'Secret' && row.canOpen);
  assert.ok(index >= 0);
  return target.getByRole('table',{name:'托管高级查询冻结结果'}).locator('tr').nth(index+1).getByRole('button',{name:'打开获权正文',exact:true});
}
async function checkFilterDuringNavigation(target,step,go) {
  const before = await editorState(target);
  const filter = panel(target).locator('.knowledge-link-filter input');
  const delayed = held('**/api/hosted/' + step);
  await target.route(delayed.pattern,delayed.handler);
  await go();
  const {request,body} = await delayed.observed;
  const session = step === 'open' ? body.sessionId : request.sessionId;
  const closed = response(target,r => r.url().endsWith('/api/hosted/close'));
  const ime = await target.context().newCDPSession(target);
  await filter.focus();
  const owner = await filter.elementHandle();
  await ime.send('Input.imeSetComposition',{text:'zhong',selectionStart:5,selectionEnd:5});
  await release(delayed,target);
  assert.equal((await closed).status(),200);
  assert.equal((await closed).request().postDataJSON().sessionId,session,'only the staged session may close');
  await target.waitForFunction(()=>!document.querySelector('#reopen').disabled);
  await api('session/keepalive',{sessionId:session},'alice',410);
  assert.equal(await filter.inputValue(),'zhong');
  assert.ok(await filter.evaluate((node,prior) => node === prior && node === document.activeElement,owner));
  await ime.send('Input.insertText',{text:'中'});
  await ime.detach();
  assert.equal(await filter.inputValue(),'中');
  assert.deepEqual(await editorState(target),before);
  assert.equal(await target.locator('#title').textContent(),'Shared');
  await filter.clear();
}
async function checkDirectFilter(target) {
  const tab = name => target.locator('.hosted-document-tabs').getByRole('tab',{name,exact:true});
  for (const viaTab of [false,true]) {
    if (viaTab) await workspaceMode(target,'V04 可视写作');
    await readLinks(target);
    const other = viaTab ? tab('Other') : target.locator('#documents').getByRole('button',{name:'Other',exact:true});
    await checkFilterDuringNavigation(target,'open',()=>other.click());
    await other.click();
    await target.waitForFunction(()=>document.querySelector('#title').textContent==='Other' && !document.querySelector('#reopen').disabled);
    await sourceIdle(target);
    await target.locator('.hosted-inspector-header button').click();
    await author('Shared',target);
    await sourceIdle(target);
  }
  await passed('A composing inspector keeps its input and writer through delayed sidebar and tab switches, then accepts a fresh switch');
}
async function checkBodyNavigation(target) {
  const wide = target.viewportSize(), editor = target.locator('#source .cm-content');
  const original = (await editorState(target)).source;
  const plain = fixture.refs.Other, fragment = plain + '#%E7%AB%A0';
  const go = address => target.locator(`#source .hosted-flow a[title="${address}"]`).first().click();
  await editor.press('ControlOrMeta+End');
  await target.keyboard.insertText(`\n#link("${plain}")[正文普通切换]\n`);
  await workspaceMode(target,'V02 带样式源码');
  await readLinks(target);
  const before = await editorState(target);
  await checkFilterDuringNavigation(target,'open',()=>go(plain));
  await checkFilterDuringNavigation(target,'navigation/fragment',()=>go(fragment));
  assert.ok(await target.locator('#node-navigation').isHidden());
  await target.locator('.hosted-inspector-header button').click();
  await passed('A newer knowledge filter composition retires direct body links with and without fragments, releasing both staged sessions');
  await target.setViewportSize({width:375,height:740});
  await workspaceMode(target,'V05 阅读');
  for (const [step,address] of [['navigation/resolve',plain],['open',plain],['navigation/resolve',fragment],['open',fragment],['navigation/fragment',fragment]]) {
    await checkRetiredNavigation(target,step,() => go(address));
    await target.locator('.hosted-inspector-header button').click();
  }
  const queryOpen = await queryOpenButton(target);
  await checkRetiredNavigation(target,'open',() => queryOpen.click());
  await target.locator('.hosted-inspector-header button').click();
  await passed('Reading links and query rows yield to a newer inspector during resolution, opening and fragment location, releasing every temporary session');
  const back = async () => {
    await target.waitForFunction(() => document.querySelector('#title').textContent === 'Other');
    await target.locator('.hosted-navigation-toggle').click();
    await author('Shared',target);
    assert.deepEqual(await editorState(target),before);
  };
  await go(plain + '#lost');
  await target.getByRole('button',{name:'仅打开笔记，不定位原片段',exact:true}).click();
  await back();
  await workspaceMode(target,'V05 阅读');
  await go(plain);
  await back();
  await workspaceMode(target,'V05 阅读');
  await go(fragment);
  await target.locator('#node-navigation').filter({hasText:'唯一定位标签'}).waitFor();
  await back();
  await target.setViewportSize(wide);
  await editor.press('ControlOrMeta+z');
  await waitSource(original,'Shared',target);
  await passed('Missing fragments offer a whole-note retry. Subsequent direct links and precise fragments open without changing the retained author draft');
}
async function checkRelationNavigation(target) {
  const wide = target.viewportSize();
  await target.setViewportSize({width:375,height:740});
  const before = await editorState(target);
  await readLinks(target);
  const plain = '../Other/Other.typ', fragment = fixture.refs.Other + '#%E7%AB%A0';
  const go = address => authoredRow(address,target).getByRole('button',{name:'打开获权目标',exact:true}).click();
  await checkFilterDuringNavigation(target,'open',()=>go(plain));
  await checkFilterDuringNavigation(target,'navigation/fragment',()=>go(fragment));
  await passed('Starting a newer filter composition cancels a staged note or fragment and closes its exact session');
  for (const [step,address] of [['navigation/resolve',plain],['open',plain],['open',fragment],['navigation/fragment',fragment]]) {
    await checkRetiredNavigation(target,step,() => go(address));
    await workspaceCommand(target, 'knowledge', '知识链接');
  }
  const message = panel(target).locator(':scope > p.hint');
  const old = await message.textContent();
  await target.route('**/api/hosted/navigation/resolve', interrupt, {times:1});
  await go(plain);
  await target.waitForFunction(text => document.querySelector('#knowledge-links > p.hint').textContent !== text, old);
  assert.ok(await message.evaluate(el => !el.closest('[hidden],[inert]') && el.getBoundingClientRect().bottom <= innerHeight));
  assert.deepEqual(await editorState(target),before);
  await go(plain);
  await target.waitForFunction(() => document.querySelector('#title').textContent === 'Other' && !document.querySelector('.hosted-canvas').inert);
  await target.setViewportSize(wide);
  await author('Shared',target);
  await passed('Relationship navigation retires late resolutions, staged notes and fragments without locking the shell. Errors remain visible and retry opens the authorized note');
}
async function checkOverlayLocation(target) {
  const wide = target.viewportSize();
  const editor = target.locator('#source .cm-content');
  const inspector = target.locator('.hosted-inspector');
  const canvas = target.locator('.hosted-canvas');
  const original = (await editorState(target)).source;
  await editor.press('ControlOrMeta+End');
  const fragment = fixture.refs.Shared + '#same-note';
  await target.keyboard.insertText(`\n\n= 窄窗定位\n#heading(level: 2)[生成定位]\n\n= 同篇标题 <same-note>\n\n#link("${fragment}")[同篇片段]`);
  const heading = text => editor.locator('.cm-line').filter({hasText:text});
  const showStyled = async text => {
    await workspaceMode(target, 'V02 带样式源码');
    await target.locator('#source .hosted-editor-body.mode-styled').waitFor();
    // The long-document restore case can leave both headings in a virtual
    // CodeMirror gap. Scroll to the native heading range without moving the caret.
    const {range} = profile.headingStructure.items.find(item => item.text === text);
    await editor.evaluate((element,from) => {
      const view = element.cmTile.root.view;
      view.dispatch({effects:view.constructor.scrollIntoView(from,{y:'center'})});
    },range.utf16From);
    await editor.locator('.cm-source-heading-layout').filter({hasText:text}).waitFor();
  };
  const assertPlain = async (range,text) => {
    assert.ok(await target.locator('#source .hosted-editor-body.mode-source').isVisible());
    await heading(text).waitFor();
    assert.equal(await editor.locator('.cm-source-heading-layout,.cm-source-appearance-rendered,.cm-rendered-heading').count(), 0);
    const state = await editorState(target);
    assert.equal(state.source, before.source);
    assert.deepEqual(state.selection, {anchor:range.utf16From,head:range.utf16To});
  };
  await target.setViewportSize({width:375,height:740});
  const trigger = await workspaceCommand(target, 'file', '结构');
  const close = inspector.locator('.hosted-inspector-header button');
  assert.ok(await close.evaluate(button => button === document.activeElement));
  assert.ok(await canvas.evaluate(element => element.inert));
  await target.keyboard.press('Shift+Tab');
  assert.ok(await canvas.evaluate(element => !element.contains(document.activeElement)));
  await close.focus();
  await close.dispatchEvent('keydown', {key:'Escape',isComposing:true});
  assert.ok(await inspector.isVisible());
  await target.keyboard.press('Escape');
  assert.ok(await trigger.evaluate(button => button === document.activeElement));
  const headings = panel(target).locator('[data-knowledge-view="headings"]');
  const jump = async text => {
    if (!await headings.evaluate(element => element.open)) await headings.locator(':scope > summary').click();
    await headings.locator('.outline-jump').filter({hasText:text}).click();
  };
  const profile = await readLinks(target);
  await checkPanelLifetime(target);
  const range = profile.headingStructure.items.find(item => item.text === '窄窗定位').range;
  const before = await editorState(target);
  const delayedJump = held('**/api/hosted/me');
  await target.route(delayedJump.pattern, delayedJump.handler);
  await jump('窄窗定位');
  await delayedJump.observed;
  await close.click();
  await workspaceCommand(target, 'knowledge', '知识链接');
  await release(delayedJump,target);
  await panel(target).getByRole('button',{name:'读取链接与潜在提及',exact:true,disabled:false}).waitFor();
  assert.deepEqual(await editorState(target), before);
  assert.ok(await inspector.isVisible());
  await jump('生成定位');
  await panel(target).getByText(/此生成标题没有唯一作者地址/).waitFor();
  assert.ok(await inspector.isVisible());
  assert.ok(await headings.evaluate(element => element.open && element.contains(document.activeElement)));
  assert.deepEqual(await editorState(target), before);
  await close.click();
  await showStyled('窄窗定位');
  await readLinks(target);
  await jump('窄窗定位');
  await inspector.waitFor({state:'hidden'});
  assert.ok(await editor.evaluate(element => element === document.activeElement));
  await assertPlain(range,'窄窗定位');
  await showStyled('同篇标题');
  let busyLookup;
  await target.route('**/api/hosted/navigation/fragment', async route => {
    busyLookup = route.request().postDataJSON();
    await route.fulfill({status:429,json:{error:{code:'busy',explanation:{key:'error.api.hostedEditor.previewBusy',params:{}},diagnostics:[],causes:[]}}});
  },{times:1});
  const located = response(target, r => r.url().endsWith('/api/hosted/navigation/fragment') && r.status() === 200);
  await target.locator(`#source .hosted-flow a[title="${fragment}"]`).click();
  const acceptedLookup = await located;
  assert.deepEqual(acceptedLookup.request().postDataJSON(),busyLookup);
  const {origin} = (await acceptedLookup.json()).fragment;
  await target.locator('#node-navigation').filter({hasText:'唯一定位标签'}).waitFor();
  await assertPlain(origin,'同篇标题');
  await target.setViewportSize(wide);
  await showStyled('同篇标题');
  const staleFragment = held('**/api/hosted/navigation/fragment');
  await target.route(staleFragment.pattern, staleFragment.handler);
  await target.locator(`#source .hosted-flow a[title="${fragment}"]`).click();
  await staleFragment.observed;
  await editor.press('ControlOrMeta+End');
  const moved = await editorState(target);
  await release(staleFragment,target);
  await target.locator('#node-navigation [role=status]').waitFor({state:'detached'});
  assert.deepEqual(await editorState(target), moved);
  await readLinks(target);
  const filter = panel(target).locator('.knowledge-link-filter input');
  for (const destination of [editor,filter]) {
    const staleHeading = held('**/api/hosted/me');
    await target.route(staleHeading.pattern,staleHeading.handler);
    await jump('窄窗定位');
    await staleHeading.observed;
    if (destination === editor) await editor.press('ArrowLeft');
    else await filter.fill('新筛选');
    const selection = await editorState(target);
    await release(staleHeading,target);
    await panel(target).getByRole('button',{name:'读取链接与潜在提及',exact:true,disabled:false}).waitFor();
    assert.deepEqual(await editorState(target),selection);
    assert.ok(await destination.evaluate(element => element === document.activeElement));
    assert.ok(await target.locator('#source .hosted-editor-body.mode-styled').isVisible());
  }
  await filter.fill('');
  await close.click();
  await target.setViewportSize({width:375,height:740});
  await passed('Late same-note fragment and heading replies respect a newer caret and filter focus');
  await workspaceMode(target, 'V05 阅读');
  const rendered = await readLinks(target);
  const key = rendered.headingStructure.items.find(item => item.text === '生成定位').key;
  await jump('生成定位');
  await target.waitForFunction(key => document.activeElement.dataset.documentNodeKey === key, key);
  assert.ok(await inspector.isHidden());
  assert.ok(await canvas.evaluate(element => !element.inert && element.contains(document.activeElement)));
  await workspaceMode(target, 'V01 源码');
  await editor.press('ControlOrMeta+z');
  await waitSource(original, 'Shared', target);
  const delayedHistory = held('**/api/hosted/history/list');
  await passed('Styled heading and same-document fragment jumps clear decorations, select exact source and preserve one Undo');
  await target.route(delayedHistory.pattern, delayedHistory.handler);
  await workspaceCommand(target, 'review', '保存历史');
  await delayedHistory.observed;
  await workspaceCommand(target, 'file', '结构');
  await release(delayedHistory, target);
  await target.locator('#history-list:not([hidden])').waitFor({state:'attached'});
  assert.ok(await target.locator('#structure').isVisible());
  await close.click();
  await passed('Delayed heading and history responses keep the newer panel selection and source range intact');
  await target.setViewportSize(wide);
  await passed('Overlay excludes covered controls from Tab, respects composing Escape, and releases focus only for a verified source or rendered heading');
}
async function checkCanvasCommands(target) {
  const wide = target.viewportSize();
  const before = await editorState(target);
  const inspector = target.locator('.hosted-inspector');
  const checkResult = async selector => {
    await target.waitForFunction(selector => {
      const result = document.querySelector(selector);
      const rect = result.getBoundingClientRect(), canvas = result.closest('.hosted-canvas').getBoundingClientRect();
      return document.activeElement === result && !result.closest('[inert]') && rect.top >= canvas.top - 1 && rect.top < canvas.bottom;
    }, selector);
    assert.ok(await inspector.isHidden());
    assert.deepEqual(await editorState(target), before);
  };
  await target.setViewportSize({width:375,height:740});
  await workspaceCommand(target, 'home', '属性');
  await inspector.waitFor();
  await workspaceCommand(target, 'home', '取回本人未上传输入');
  await checkResult('#personal-inputs');
  assert.ok(await target.locator('#personal-inputs textarea[readonly]').evaluateAll(rows =>
    rows.some(row => row.value.includes('SEARCH_SIDE_RETAINS_CURRENT_DRAFT'))));
  await workspaceCommand(target, 'home', '属性');
  await inspector.waitFor();
  const delayed = held('**/api/hosted/preview', {before:true, statuses:[200,429]});
  const completed = response(target, r => r.url().endsWith('/api/hosted/preview') && r.status() !== 429);
  await target.route(delayed.pattern, delayed.handler);
  await workspaceCommand(target, 'view', '预览');
  assert.equal((await delayed.observed).request.source, before.source);
  await workspaceCommand(target, 'file', '新增碎片');
  await target.locator('#capture-panel').waitFor();
  await release(delayed, target);
  assert.ok((await (await completed).json()).ok);
  await target.waitForFunction(() => !document.querySelector('#preview').disabled);
  assert.ok(await target.locator('#capture-panel').isVisible());
  assert.ok(await inspector.evaluate(element => element.contains(document.activeElement)));
  assert.ok(await target.locator('#render').isHidden());
  await workspaceCommand(target, 'home', '属性');
  await inspector.waitFor();
  await workspaceCommand(target, 'view', '预览');
  await checkResult('#render');
  await target.frameLocator('#render').locator('body').filter({hasText:'SEARCH_SIDE_RETAINS_CURRENT_DRAFT'}).waitFor();
  await target.setViewportSize(wide);
  await passed('Explicit recovery and preview expose and focus the current result without changing the draft. A held preview cannot displace the newer capture panel');
}
async function checkMediaNavigation(target) {
  await connected(target, 'alice');
  await author('Shared', target);
  const before = await editorState(target);
  await sourceIdle(target);
  await workspaceMode(target, 'V05 阅读');
  await target.locator('.hosted-inspector-header button').click();
  const media = target.locator('#media');
  const link = reference => target.locator(`#source .hosted-flow a[title="${reference}"]`).first();
  const image = fixture.assets.image.resource;
  const loaded = media.locator('.media-status').filter({hasText:/已打开 region.png 的准确版本/});
  await link(image).click();
  await loaded.waitFor();
  await target.locator('.hosted-inspector-header button').click();
  await target.setViewportSize({width:375,height:740});
  await link(fixture.hidden).click();
  await media.getByText(/资源.*不可用|对象.*不可用/).first().waitFor();
  assert.equal(await media.locator('img').count(),0);
  await target.locator('.hosted-inspector-header button').click();
  const delayed = held('**/api/hosted/media/resolve');
  await target.route(delayed.pattern, delayed.handler);
  await link(image).click();
  await delayed.observed;
  await media.getByText(/正在独立解析获权稳定资源引用/).waitFor();
  await workspaceCommand(target, 'home', '属性');
  await release(delayed, target);
  await loaded.waitFor({state:'attached'});
  assert.ok(await target.locator('#fields').isVisible());
  assert.ok(await media.isHidden());
  await readLinks(target);
  await authoredRow(image,target).getByRole('button',{name:'打开获权目标',exact:true}).click();
  await loaded.waitFor();
  await target.locator('.hosted-inspector-header button').click();
  await workspaceMode(target, 'V01 源码');
  assert.deepEqual(await editorState(target), before);
  await passed('Native links and authorized knowledge targets expose media results and errors directly. A late resolve leaves the next panel selected');
}
async function checkFlowRestore(target, source) {
  const wide = target.viewportSize(), canvas = target.locator('.hosted-canvas');
  const toggle = target.locator('.hosted-navigation-toggle');
  const pick = async name => {
    if (await target.locator('#hosted-navigation').isHidden()) await toggle.click();
    await target.locator('#documents').getByRole('button',{name,exact:true}).click();
    await target.waitForFunction(name => document.querySelector('#title').textContent === name && !document.querySelector('#reopen').disabled, name);
  };
  const rendered = async () => {
    await target.locator('#source .hosted-flow').filter({has:target.locator('textarea'),visible:true}).or(
      target.locator('#source .hosted-flow').filter({hasText:'正文恢复滚动'})).first().waitFor();
    await target.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  };
  for (const viewport of [wide, {width:375,height:740}]) {
    await target.setViewportSize(viewport);
    for (const mode of ['V05 阅读','V04 可视写作']) {
      await workspaceMode(target, mode);
      await rendered();
      const writing = mode.startsWith('V04');
      if (writing) await target.getByRole('textbox',{name:'编辑段落文字',exact:true}).last().click();
      const position = await canvas.evaluate(el => el.scrollTop = Math.floor((el.scrollHeight - el.clientHeight)/2));
      assert.ok(position > 100, mode + ' must be scrollable');
      await pick('Other');
      await pick('Shared');
      await rendered();
      assert.ok(Math.abs(await canvas.evaluate(el => el.scrollTop) - position) < 10, mode + ' restoration at ' + viewport.width);
      if (writing) assert.ok(await target.locator('#source .literal-input:focus').count());
      await pick('Other');
      const delayed = held('**/api/hosted/editor/render', {predicate: request => request.postDataJSON()?.source === source});
      await target.route(delayed.pattern, delayed.handler);
      await pick('Shared');
      assert.equal((await delayed.observed).body.source, source);
      if (await target.locator('#hosted-navigation').isHidden()) await toggle.click();
      await target.locator('#term').focus();
      await release(delayed, target);
      await rendered();
      assert.ok(await target.locator('#term').evaluate(el => el === document.activeElement));
      assert.ok(await canvas.evaluate(el => el.scrollTop < 10));
      if (viewport !== wide) await target.locator('#term').press('Escape');
      await passed(mode + ' restores the reading position and yields to newer navigation at ' + viewport.width);
    }
  }
  await target.setViewportSize(wide);
  await workspaceMode(target, 'V01 源码');
}
async function checkLateRestore(target) {
  const original = (await editorState(target)).source;
  const editor = target.locator('#source .cm-content');
  await editor.press('ControlOrMeta+End');
  await target.keyboard.insertText('\n\n正文恢复滚动'.repeat(50));
  await sourceIdle(target);
  const scroller = target.locator('#source .cm-scroller');
  const position = () => scroller.evaluate(element => {
    const top = element.getBoundingClientRect().top;
    const first = [...element.querySelectorAll('.cm-lineNumbers .cm-gutterElement')].find(line =>
      line.getBoundingClientRect().bottom > top && line.getBoundingClientRect().height > 0);
    return { scrollTop:element.scrollTop, width:element.clientWidth, height:element.clientHeight,
      first:first?.textContent, offset:first && first.getBoundingClientRect().top-top,
      focused:document.activeElement === element.querySelector('.cm-content') };
  });
  await scroller.evaluate(element => element.scrollTop = 230);
  await target.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  result.sourceScroll = {before:await position()};
  await author('Other', target);
  await target.locator('#documents').getByRole('button',{name:'Shared',exact:true}).click();
  try {
    await target.waitForFunction(expected => document.querySelector('#title').textContent === 'Shared' &&
      document.activeElement === document.querySelector('#source .cm-content') &&
      Math.abs(document.querySelector('#source .cm-scroller').scrollTop - expected) < 10, result.sourceScroll.before.scrollTop);
  } finally { result.sourceScroll.after = await position(); }
  assert.ok(result.sourceScroll.before.scrollTop > 100);
  const before = await editorState(target);
  await author('Other', target);
  const delayed = held('**/api/hosted/editor/render', {predicate: request => request.postDataJSON()?.source === before.source});
  await target.route(delayed.pattern, delayed.handler);
  await target.locator('#documents').getByRole('button',{name:'Shared',exact:true}).click();
  assert.equal((await delayed.observed).body.source, before.source);
  const term = target.locator('#term');
  await term.fill('新搜索');
  await scroller.evaluate(element => element.scrollTop = 450);
  await release(delayed, target);
  await target.locator('#source [role=status]').filter({hasText:'预览对应当前草稿'}).waitFor();
  await target.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert.ok(await term.evaluate(input => input === document.activeElement));
  assert.ok(Math.abs(await scroller.evaluate(element => element.scrollTop) - 450) < 10);
  assert.deepEqual(await editorState(target), before);
  await term.clear();
  await checkFlowRestore(target, before.source);
  await editor.press('ControlOrMeta+z');
  await waitSource(original, 'Shared', target);
  await passed('Returning to Shared while render is held respects a later move to search');
}
async function checkVisualContinuation(target) {
  const original = (await editorState(target)).source;
  await sourceIdle(target);
  await workspaceMode(target, 'V04 可视写作');
  const paragraph = target.getByRole('textbox',{name:'编辑段落文字',exact:true}).last();
  await paragraph.waitFor();
  assert.ok(await paragraph.isEditable());
  const preview = response(target, r => r.url().endsWith('/api/hosted/preview') && r.status() !== 429);
  await workspaceCommand(target, 'view', '预览');
  assert.ok((await (await preview).json()).ok);
  await target.waitForFunction(() => document.activeElement === document.querySelector('#render') && !document.querySelector('#preview').disabled);
  assert.ok(await paragraph.isEditable(), 'Stable V04 paragraph became read-only after preview');
  const edit = response(target, r => r.url().endsWith('/api/hosted/editor/edit'));
  await paragraph.click();
  await paragraph.press('ControlOrMeta+End');
  await target.keyboard.insertText('预览后续写');
  const reply = await edit;
  assert.equal(reply.status(), 200);
  const updated = (await reply.json()).source;
  assert.ok(updated.includes('预览后续写'));
  await waitSource(updated, 'Shared', target);
  assert.ok(await target.locator('#render').isHidden());
  await readLinks(target);
  await target.locator('.hosted-inspector-header button').click();
  assert.ok(await paragraph.isEditable(), 'Reading links retired the visual writer');
  await workspaceCommand(target, 'home', '撤销');
  await waitSource(original, 'Shared', target);
  await workspaceMode(target, 'V01 源码');
  assert.equal((await editorState(target)).source, original);
  assert.equal(await savedSource('Shared'),fixture.sources.Shared);
  await passed('A settled V04 preview permits continued native paragraph editing and links inspection with shared Undo and no save');
}
async function checkSourceLocation(target) {
  const wide = target.viewportSize(), editor = target.locator('#source .cm-content');
  const original = (await editorState(target)).source;
  const missing = fixture.refs.Other.replace(/[^/]+$/, crypto.randomUUID());
  const changed = original.replace('types: ("work",)', `types: ("task",), project: "${missing}", dependencies: ((target: "${fixture.refs.Other}"),)`);
  assert.notEqual(changed, original);
  await editor.press('ControlOrMeta+a');
  await target.keyboard.insertText(changed);
  await waitSource(changed,'Shared',target);
  const before = await editorState(target);
  const notice = async text => {
    await target.locator('#status').filter({hasText:text}).waitFor();
    assert.ok(await target.locator('#status').evaluate(el => !el.closest('[hidden],[inert]') && el.getBoundingClientRect().bottom <= innerHeight));
    assert.ok(await target.locator('.hosted-inspector').isHidden());
    assert.deepEqual(await editorState(target),before);
  };
  const locate = address => panel(target).getByRole('region',{name:'关系诊断',exact:true}).locator('article')
    .filter({hasText:address}).first().getByRole('button',{name:'定位来源',exact:true}).click();
  const graphSource = async relation => {
    const graph = panel(target).locator('[data-knowledge-view="graph"]');
    await graph.locator(':scope > summary').click();
    const list = graph.locator('.knowledge-graph-view > details');
    await list.locator('summary').click();
    await list.getByRole('button',{name:'当前笔记 → 白云山 · ' + relation,exact:true}).first().click();
    await graph.getByRole('button',{name:'打开准确作者来源',exact:true}).click();
  };
  await target.setViewportSize({width:375,height:740});
  const profile = await readLinks(target);
  assert.ok(profile.diagnostics.propertyIssues.some(issue => issue.address === missing));
  await locate(missing);
  await notice('已打开属性来源笔记');
  const field = (await readLinks(target)).graph.edges.find(edge => edge.fieldId === 'tasks/dependencies' && !edge.derived);
  assert.ok(field);
  await graphSource(field.relation);
  await notice('独立获权属性入口编辑 tasks/dependencies');
  await passed('Property diagnostics and graph source actions show field guidance after dismissing the narrow inspector');
  const scanOther = async () => {
    await target.locator('.hosted-navigation-toggle').click();
    await author('Other',target);
    await readLinks(target);
  };
  await scanOther();
  await locate('#lost');
  await notice('当前正文已变化，没有采用旧精确位置');
  await scanOther();
  await graphSource('正文链接');
  await notice('正文有变化，请重新找到要看的位置');
  await scanOther();
  const delayed = held('**/api/hosted/close');
  await target.route(delayed.pattern,delayed.handler);
  await locate('#lost');
  await delayed.observed;
  await target.waitForFunction(() => document.querySelector('#title').textContent === 'Shared');
  await workspaceCommand(target,'view','预览');
  await target.waitForFunction(() => document.activeElement === document.querySelector('#render'));
  const newer = await target.locator('#status').textContent();
  await release(delayed,target);
  await target.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert.equal(await target.locator('#status').textContent(),newer);
  assert.deepEqual(await editorState(target),before);
  await target.setViewportSize(wide);
  await editor.press('ControlOrMeta+z');
  await waitSource(original,'Shared',target);
  assert.equal(await savedSource('Shared'),original);
  await passed('Changed diagnostic and graph sources keep the draft and report skipped ranges. Late notices yield to a newer preview');
  for (const move of ['search', 'caret', 'unchanged', 'visual-caret', 'visual-unchanged']) {
    const visual = move.startsWith('visual-');
    const literal = target.locator('#source .literal-input:focus');
    if (visual) {
      await sourceIdle(target);
      await workspaceMode(target,'V04 可视写作');
      await target.getByRole('textbox',{name:'编辑段落文字',exact:true}).first().click();
      await target.keyboard.press('Home');
    }
    await author('Other',target);
    // Let the automatic open finish before requesting the graph's fresh preview.
    await target.locator('#source [role=status]').filter({hasText:'预览对应当前草稿'}).waitFor();
    const scan = await readLinks(target);
    const edge = scan.graph.edges.find(edge => edge.source === fixture.refs.Shared.slice('weftext-node://'.length)
      && edge.target === scan.graph.root && edge.relation === '正文链接');
    assert.equal(edge.sourceHash,sha(original));
    const close = held('**/api/hosted/close',{predicate:request => request.postDataJSON()?.sessionId === scan.basis.sessionId});
    await target.route(close.pattern,close.handler);
    await graphSource(edge.relation);
    await close.observed;
    await target.waitForFunction(selector => document.querySelector('#title').textContent === 'Shared' &&
      document.activeElement.matches(selector),visual ? '#source .literal-input' : '#source .cm-content');
    if (move === 'search') await target.locator('#term').focus();
    if (move === 'caret') {
      await target.keyboard.press('ControlOrMeta+Home');
      await target.keyboard.press('ArrowRight');
    }
    if (move === 'visual-caret') {
      assert.equal(await literal.evaluate(el => el.selectionStart),0);
      await target.keyboard.press('ArrowRight');
      assert.equal(await literal.evaluate(el => el.selectionStart),1);
    }
    const position = visual ? undefined : await editorState(target);
    const delivered = response(target,reply => reply.url().endsWith('/api/hosted/close') && reply.request().postDataJSON()?.sessionId === scan.basis.sessionId);
    await release(close,target);
    assert.equal((await delivered).status(),200);
    if (move.endsWith('unchanged')) {
      await target.waitForFunction(range => {
        const selection = document.querySelector('#source .cm-content')?.cmTile.root.view.state.selection.main;
        return selection?.from === range.utf16From && selection.to === range.utf16To;
      },edge.range);
    } else {
      await target.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      if (visual) {
        assert.equal(await literal.evaluate(el => el.selectionStart),1);
        await workspaceMode(target,'V01 源码');
        continue;
      }
      assert.deepEqual(await editorState(target),position);
      assert.ok(await (move === 'search' ? target.locator('#term') : editor).evaluate(el => document.activeElement === el));
    }
  }
  await passed('A matching graph source respects later search focus and caret movement during a held close, but still selects the exact range after automatic source or V04 focus restoration');
}
async function checkSearchPreview(target) {
  await policy(users => {
    const grant = users.alice.grants.Shared;
    grant.fields = {...grant.fields,'tasks/project':{read:true},'tasks/dependencies':{read:true}};
    users.alice.grants.Secret.fields['core/aliases'].write = true;
  });
  await connected(target, 'alice');
  await checkNavigationDrawer(target);
  await checkHistoryFocus(target);
  await checkFieldFocus(target);
  await checkComposingLayout(target);
  await checkFragmentQuota(target);
  await checkFilterBeforeOpen(target);
  await checkDirectFilter(target);
  await checkVisualNavigation(target);
  await checkBodyNavigation(target);
  await checkSourceLocation(target);
  await checkRelationNavigation(target);
  await checkLateRestore(target);
  await checkOverlayLocation(target);
  await target.locator('#source .cm-content').press('ControlOrMeta+End');
  await target.keyboard.insertText('\nSEARCH_SIDE_RETAINS_CURRENT_DRAFT');
  await target.waitForFunction(() => document.querySelector('#source .cm-content').cmTile.root.view.state.doc.toString().includes('SEARCH_SIDE_RETAINS_CURRENT_DRAFT'));
  await checkCanvasCommands(target);
  await checkVisualContinuation(target);
  const before = await editorState(target);
  const term = target.locator('#term');
  const side = target.getByRole('dialog', {name:'搜索来源 · Other',exact:true});
  const trigger = target.locator('#documents .hosted-search-result').filter({
    has: target.getByRole('button',{name:'Other',exact:true}),
  }).getByRole('button',{name:'在侧边查看来源',exact:true});
  const search = async text => {
    const received = response(target, r=>r.url().endsWith('/api/hosted/search') && r.request().postDataJSON()?.text === text);
    await term.fill(text);
    await term.press('Enter');
    const reply = await received;
    assert.equal(reply.status(),200);
    const result = await reply.json();
    await target.waitForFunction(count=>document.querySelectorAll('#documents .hosted-search-result').length===count &&
      !document.querySelector('#documents button:disabled'),result.rows.length);
    return result;
  };
  assert.ok(!fixture.sources.Other.includes('Other') && fixture.sources.Other.includes('稳定回链'));
  const wide = target.viewportSize();
  await target.setViewportSize({width:375,height:740});
  const toggle = target.locator('.hosted-navigation-toggle');
  await toggle.click();
  await search('Other');
  const delayed = held('**/api/hosted/open', {predicate: request=>request.postDataJSON()?.resource==='Other'});
  await target.route(delayed.pattern,delayed.handler);
  await trigger.click();
  const {body} = await delayed.observed;
  await target.locator('#close-navigation').click();
  await toggle.click();
  assert.equal(await trigger.getAttribute('aria-busy'),null);
  const closed = response(target, r=>r.url().endsWith('/api/hosted/close') && r.request().postDataJSON()?.sessionId===body.sessionId);
  await release(delayed,target);
  assert.equal((await closed).status(),200);
  await api('session/keepalive',{sessionId:body.sessionId},'alice',410);
  assert.equal(await side.count(),0);
  assert.equal(await term.inputValue(),'Other');
  assert.deepEqual(await editorState(target),before);
  await target.setViewportSize(wide);
  await passed('Closing and immediately reopening navigation retires the held preview and releases only its temporary session');
  const pending = held('**/api/hosted/open', {predicate: request=>request.postDataJSON()?.resource==='Other'});
  await target.route(pending.pattern,pending.handler);
  await trigger.click();
  const session = (await pending.observed).body.sessionId;
  await term.focus();
  assert.equal(await trigger.getAttribute('aria-busy'),'true');
  await release(pending,target);
  await target.waitForFunction(() => !document.querySelector('#documents button[aria-busy="true"]'));
  await api('session/keepalive',{sessionId:session},'alice',410);
  assert.equal(await side.count(),0);
  assert.ok(await term.evaluate(input => input === document.activeElement && input.value === 'Other'));
  await passed('A visible search result cannot open a late modal after focus returns to the search input');
  for (const query of ['Other', '稳定回链']) {
    const hits = await search(query);
    assert.deepEqual(hits.rows.find(row=>row.resource === 'Other'),{resource:'Other',title:'Other'});
    const opened = response(target, r=>r.url().endsWith('/api/hosted/open') && r.request().postDataJSON()?.resource === 'Other');
    await trigger.press('Enter');
    const temporary = await (await opened).json();
    await side.waitFor();
    assert.equal(await side.locator('pre').textContent(),fixture.sources.Other);
    assert.equal(await side.locator('mark,[contenteditable="true"]').count(),0);
    assert.ok((await side.textContent()).includes('这项命中没有可以直接标出的源码位置。'));
    await api('session/keepalive',{sessionId:temporary.sessionId},'alice',410);
    await target.keyboard.press('Escape');
    await side.waitFor({state:'detached'});
    assert.equal(await trigger.evaluate(button=>button===document.activeElement),true);
    assert.equal(await term.inputValue(),query);
    assert.deepEqual(await editorState(target),before);
  }
  assert.equal(await savedSource('Shared'),fixture.sources.Shared);
  await passed('hosted title and source-text search return document identities only; their side view reads saved source without marks, retires its session, and restores the original result, query and writer');

  const old = held('**/api/hosted/open', {predicate: request=>request.postDataJSON()?.resource==='Other'});
  await target.route(old.pattern,old.handler);
  await trigger.click();
  const staged = await old.observed;
  const released = response(target, r=>r.url().endsWith('/api/hosted/close') && r.request().postDataJSON()?.sessionId===staged.body.sessionId);
  assert.ok(!(await search('SEARCH_SIDE_NO_MATCHES')).rows.length);
  await release(old,target);
  assert.equal((await released).status(),200);
  assert.equal(await side.count(),0);
  assert.equal(await term.inputValue(),'SEARCH_SIDE_NO_MATCHES');
  assert.deepEqual(await editorState(target),before);
  await passed('a real open response from a replaced hosted search releases its original temporary session and cannot reopen the old result');

  await search('稳定回链');
  await trigger.click();
  await side.waitFor();
  const protectedDialog = await side.elementHandle();
  const grant = (await api('admin/policy',undefined,'admin')).users.alice.grants.Other;
  await policy(users=>{ delete users.alice.grants.Other; });
  await side.waitFor({state:'detached'});
  assert.equal(await protectedDialog.evaluate(dialog=>dialog.textContent),'');
  assert.equal(await target.locator('#documents button').count(),0);
  assert.ok(!(await search('稳定回链')).rows.length);
  await passed('the hosted authorization observer clears a visible search preview and its old result when the source grant is revoked');

  await policy(users=>{ users.alice.grants.Other = grant; });
  await target.reload();
  await ready(target);
  await search('稳定回链');
  const revoked = held('**/api/hosted/open', {predicate: request=>request.postDataJSON()?.resource==='Other'});
  await target.route(revoked.pattern,revoked.handler);
  await trigger.click();
  const previous = await revoked.observed;
  const retired = response(target, r=>r.url().endsWith('/api/hosted/close') && r.request().postDataJSON()?.sessionId===previous.body.sessionId);
  await policy(users=>{ delete users.alice.grants.Other; });
  await target.waitForFunction(()=>!document.querySelector('#documents button'));
  await release(revoked,target);
  assert.equal((await retired).status(),410);
  assert.equal(await side.count(),0);
  assert.ok(!(await search('稳定回链')).rows.length);
  await passed('a source response delivered after the search audience has retired cannot put authorized-old bytes back on screen, and closes by the original session ID');
  await policy(users=>{ users.alice.grants.Other = grant; });
  await target.reload();
  await ready(target);
  await author('Shared',target);
  await checkFragmentRevocation(target);
}
try {
  fixture = await prepareHostedFixture(python, exe, out, mediaOnly ? 'media' : 'knowledge_links'); server = await start(); if (process.env.WEFTEXT_DEV_FRONTEND) { const {createServer}=await import(pathToFileURL(path.join(repo,'app/node_modules/vite/dist/node/index.js')).href); const proxy={target:base,changeOrigin:true,configure(instance){instance.on('proxyReq',(req,incoming)=>{if(incoming.headers.origin)req.setHeader('Origin',base);});}}; vite=await createServer({root:path.join(repo,'app'),configFile:false,cacheDir:path.join(out,'vite'),server:{host:'127.0.0.1',port:0,hmr:false,proxy:{'/api':proxy,'/fonts':proxy}}}); await vite.listen(); uiBase='http://127.0.0.1:'+vite.httpServer.address().port+'/hosted.html'; } browser = await chromium.launch({ channel: 'chrome', headless: true }); result.browser = browser.version();
  [page, observer] = await Promise.all([browser.newContext({ viewport: { width: 1480, height: 1100 } }).then(context => context.newPage()), browser.newContext({ viewport: { width: 1480, height: 1100 } }).then(context => context.newPage())]);
  for (const target of [page, observer]) { target.setDefaultTimeout(30000); target.on('pageerror', error => result.pageErrors.push(String(error))); target.on('console', message => { if (message.type() === 'error') result.consoleErrors.push(message.text()); }); target.on('dialog', dialog => dialog.accept()); target.on('request', request => { const pathname = new URL(request.url()).pathname; if (pathname.startsWith('/api/') && !pathname.startsWith('/api/hosted/')) localCalls++; }); }
  result.httpErrors = httpErrors;
  result.consoleLocations = consoleLocations;
  for (const target of [page, observer]) observeFailures(target);
  if (!searchOnly && !mediaOnly) {
  await connected(page, 'alice'); await author(); const reference = fixture.refs.Other + '#%E7%AB%A0', profile = await readLinks();
  assert.equal(profile.propertyReferences.scope, 'explicitAuthorizedFields'); assert.equal(profile.mentions.scope, 'nativeTitlesAndAuthorizedNameFields'); assert.equal(profile.links.incomingId.length, 1); assert.equal(profile.links.incomingPath.length, 1); assert.ok(profile.mentions.fragments.flatMap(f => f.hits).flatMap(h => h.terms).includes('山南路')); assert.ok(!profile.mentions.fragments.flatMap(f => f.hits).flatMap(h => h.terms).includes('OnlySchemaName')); assert.equal(await authoredRow(reference).getByRole('button', { name: '转换此链接', exact: true }).isDisabled(), true);
  const proposal = await convert(reference); await waitSource(proposal.patch.after); assert.equal(proposal.saved, false); assert.ok(proposal.patch.after.endsWith(fixture.sources.Shared.slice(proposal.patch.range.utf16To))); assert.ok(proposal.patch.after.includes(')[*保持显示😀文字*]')); assert.equal(await savedSource('Shared'), fixture.sources.Shared); await page.locator('#source .cm-content').press('ControlOrMeta+z'); await waitSource(fixture.sources.Shared); await page.locator('#source .cm-content').press('ControlOrMeta+Shift+Z'); await waitSource(proposal.patch.after); await page.locator('#source .cm-content').press('ControlOrMeta+z'); await waitSource(fixture.sources.Shared); await passed('authored/backlinks scan is explicitly scoped; conversion splices only the native destination preserving original display/encoding and outside bytes, uses one shared Undo/Redo and does not save');

  await readLinks(); await panel().getByLabel('显示潜在提及', { exact: true }).check(); const mentions = panel().locator('section').filter({ has: page.getByRole('heading', { name: '潜在提及', exact: true }) }); assert.ok(await mentions.getByRole('button', { name: '将此范围转换为链接：Secret', exact: true }).count() >= 2); const choose = mentions.locator('.query-result-row').filter({ hasText: '山南路' }).getByRole('button', { name: '将此范围转换为链接：Secret', exact: true }); const mentionReply = response(page, r => r.url().endsWith('/api/hosted/knowledge-links/convert')); await choose.click(); const chosen = await (await mentionReply).json(); assert.equal(chosen.patch.range.raw, '山南路'); await waitSource(chosen.patch.after); await page.locator('#source .cm-content').press('ControlOrMeta+z'); await waitSource(fixture.sources.Shared); await passed('all overlapping name hits remain keyboard/button accessible and the chosen exact range becomes a native link instead of selecting the first overlap');

  const stageProfile = await readLinks(), diagnostics = panel().getByRole('region', {name:'关系诊断',exact:true});
  assert.equal(stageProfile.diagnostics.issues.filter(i=>i.resolution.status==='fragmentMissing').length,2);
  await diagnostics.getByLabel('问题分组',{exact:true}).selectOption('occurrence');
  const ignore=diagnostics.locator('article').filter({hasText:fixture.refs.Other+'#lost'}).first().getByRole('button',{name:'忽略该笔记中指向同一地址的问题（已知 2 处）…',exact:true});
  await ignore.click();const ruleDialog=page.getByRole('dialog',{name:'个人关系规则预览',exact:true});assert.match(await ruleDialog.textContent(),/匹配 2 项/);await ruleDialog.press('Escape');
  await ignore.click();await ruleDialog.getByRole('button',{name:'保存个人规则',exact:true}).click();assert.equal(await diagnostics.locator('article').filter({hasText:fixture.refs.Other+'#lost'}).count(),0);
  await diagnostics.locator('details').filter({has:page.getByText('个人规则（1）',{exact:true})}).locator('summary').click();await diagnostics.getByRole('button',{name:'撤销偏好修改',exact:true}).click();assert.equal(await diagnostics.locator('article').filter({hasText:fixture.refs.Other+'#lost'}).count(),2);
  await passed('hosted target/source/occurrence diagnostics preserve both invalid-fragment sources; scoped personal ignore previews cancel, save and undo while retaining real node edges');
  await panel().getByLabel('显示潜在提及',{exact:true}).check();await panel().getByLabel('候选范围',{exact:true}).selectOption('fragments');
  const headingRow=mentions.locator('.query-result-row').filter({hasText:'章节 · 文字位置'}),headingConvert=headingRow.getByRole('button',{name:'将此范围转换为链接：Other #章',exact:true});assert.equal(await headingConvert.count(),1);
  const fragmentReply=response(page,r=>r.url().endsWith('/api/hosted/knowledge-links/convert'));await headingConvert.click();const fragmentProposal=await(await fragmentReply).json();assert.equal(fragmentProposal.patch.range.raw,'章节');assert.ok(fragmentProposal.patch.after.includes(fixture.refs.Other+'#%E7%AB%A0'));await waitSource(fragmentProposal.patch.after);await page.locator('#source .cm-content').press('ControlOrMeta+z');await waitSource(fixture.sources.Shared);assert.equal(await savedSource('Shared'),fixture.sources.Shared);
  await passed('hosted heading and stable-label candidates preserve provenance and encoded fragment; explicit conversion is one shared Undo and never saves');
  await readLinks();const search=diagnostics.getByLabel('搜索关系诊断',{exact:true});await search.fill('Other');await search.focus();const delayedScan=held('**/api/hosted/knowledge-links/read');await page.route(delayedScan.pattern,delayedScan.handler);await readLinksAction();await delayedScan.observed;await search.fill('Other#');await release(delayedScan);await panel().getByRole('button',{name:'读取链接与潜在提及',exact:true}).waitFor();await page.waitForFunction(()=>!document.querySelector('#knowledge-links button')?.disabled);assert.equal(await search.inputValue(),'Other#');assert.ok(await search.evaluate(e=>e===document.activeElement));await search.fill('');
  await passed('a delayed hosted scan retains diagnostic search content and keyboard focus without changing the Draft');

  await policy(users => { users.alice.library = { schema: { read: true } }; }); await page.reload(); await ready(); await author(); const schemaOnly = await readLinks(); assert.ok(!schemaOnly.mentions.fragments.flatMap(f => f.hits).flatMap(h => h.terms).includes('OnlySchemaName')); await policy(users => { users.alice.grants.Other.fields = { 'core/aliases': { read: true } }; }); await page.reload(); await ready(); await author(); const withField = await readLinks(); assert.ok(withField.mentions.fragments.flatMap(f => f.hits).flatMap(h => h.terms).includes('OnlySchemaName')); const equalChoices = withField.mentions.fragments.flatMap(f => f.hits).find(h => h.terms.includes('重名')); assert.equal(equalChoices.targets.length, 2); await passed('Schema read alone never creates private alias semantics; explicit field.read enables the name product and identical terms retain all independently authorized target choices');

  await connected(observer, 'reader'); await author('Shared', observer); const readonly = await readLinks(observer); assert.equal(readonly.writable, false); assert.equal(readonly.links.outgoing.find(e => e.occurrence.target === reference).resolution.canOpen, false); assert.equal(await authoredRow(reference, observer).getByRole('button', { name: '转换此链接', exact: true }).isDisabled(), true); await observer.evaluate(() => { window.clipboardWrites = []; Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async text => { window.clipboardWrites.push(text); } } }); }); const file = 'file:///D:/authored/keep.typ#%E7%AB%A0', copyReply = response(observer, r => r.url().endsWith('/api/hosted/knowledge-links/copy')); await authoredRow(file, observer).getByRole('button', { name: '复制完整链接', exact: true }).click(); const copied = await (await copyReply).json(); await observer.waitForFunction(() => window.clipboardWrites.length === 1); assert.equal((await observer.evaluate(() => window.clipboardWrites))[0], copied.fullLink); assert.equal(copied.fullLink, '#link("' + file + '")[*原作者文件地址*]'); assert.equal((await draft('Shared', observer)).source, fixture.sources.Shared);
  await author('Other'); const managedReadonly = await readLinks(); assert.equal(await page.locator('#save').isDisabled(), true); assert.equal(managedReadonly.writable, false); assert.equal(await page.locator('#knowledge-links').getByRole('button', { name: '转换此链接', exact: true }).first().isDisabled(), true); await page.screenshot({ path: path.join(out, 'success-readonly-links.png'), fullPage: true }); await passed('readonly managed targets and actor-readonly source retain actual graph navigation without write; hidden targets stay unavailable and original file-address copy uses isolated recorder without converting or touching host clipboard');

  await author(); await readLinks(); const late = held('**/api/hosted/knowledge-links/convert'); await page.route(late.pattern, late.handler); const row = authoredRow(reference); await row.getByLabel('链接地址形式：' + reference, { exact: true }).selectOption('relative'); await row.getByRole('button', { name: '转换此链接', exact: true }).click(); const lateOriginal = await late.observed; await page.locator('#source .cm-content').press('ControlOrMeta+End'); await page.keyboard.insertText('\nLATER_LINK_INPUT'); await page.locator('#source .cm-content').press('ControlOrMeta+z'); await waitSource(fixture.sources.Shared); await release(late); assert.equal((await draft()).source, fixture.sources.Shared); await workspaceCommand(page, 'knowledge', '知识链接'); await panel().waitFor({ state: 'visible' }); assert.ok(await panel().getByRole('heading', { name: '出链', exact: true }).count() === 0); assert.notEqual(lateOriginal.body.patch.after, fixture.sources.Shared); await passed('a delayed real native conversion proposal cannot apply after input/equal-source Undo ABA; original source and current Undo history remain authoritative');

  // Finish the ABA draft's own render before deliberately revoking access
  // while the next edit is in flight.
  await sourceIdle();
  let armed = false;
  const arm = reply => { if (reply.url().endsWith('/api/hosted/knowledge-links/read') && reply.status() === 200) armed = true; };
  page.on('response', arm);
  const revokedMe = held('**/api/hosted/me', { before: true, predicate: () => armed });
  await page.route(revokedMe.pattern, revokedMe.handler);
  const scanBeforeRevoke = response(page,reply => reply.url().endsWith('/api/hosted/knowledge-links/read') && reply.status() === 200);
  await readLinksAction();
  await revokedMe.observed;
  revokedDraft = (await scanBeforeRevoke).request().postDataJSON().sessionId;
  await page.locator('#source .cm-content').press('ControlOrMeta+End');
  await page.keyboard.insertText('\nDURING_HELD_ME');
  await policy(users => { delete users.alice.grants.Other.fields; });
  await release(revokedMe);
  page.off('response', arm);
  await page.waitForFunction(() => !document.querySelector('#source .cm-content'));
  assert.equal(await panel().isHidden(), true);
  assert.equal(await panel().evaluate(host => host.hidden), true);
  await page.reload();
  revokedDraft = undefined;
  await ready(); await author();
  armed = false; page.on('response', arm); const oldActorMe = held('**/api/hosted/me', { predicate: () => armed }); await page.route(oldActorMe.pattern, oldActorMe.handler); await readLinksAction(); await oldActorMe.observed; await connected(page, 'reader'); await author(); await release(oldActorMe); page.off('response', arm); assert.equal(await page.evaluate(() => JSON.parse(sessionStorage.getItem('weftext-hosted-identity')).actor), 'reader'); assert.equal(await page.locator('#title').textContent(), 'Shared'); assert.equal(await page.locator('#save').isDisabled(), true); await workspaceCommand(page, 'knowledge', '知识链接'); await panel().waitFor({ state: 'visible' }); assert.equal(await panel().getByRole('heading', { name: '出链', exact: true }).count(), 0); await page.screenshot({ path: path.join(out, 'success-actor-links.png'), fullPage: true }); await passed('held me checks actual identity revocation despite changed input and clears old graph; an old-actor me/scan reply cannot refill or clear a newly opened reader view');
  await readLinks();
  armed = false;
  page.on('response', arm);
  const modalRevoke = held('**/api/hosted/me', {before:true, statuses:[401,410], predicate:() => armed});
  await page.route(modalRevoke.pattern,modalRevoke.handler);
  await readLinksAction();
  await modalRevoke.observed;
  page.off('response', arm);
  await panel().getByRole('region',{name:'关系诊断',exact:true}).getByRole('button',{name:/^忽略该笔记中指向同一地址的问题/}).first().click(); await page.getByRole('dialog',{name:'个人关系规则预览',exact:true}).waitFor();
  readerDisabled = true;
  await policy(users=>{users.reader.enabled=false;}); await release(modalRevoke); await page.getByRole('button',{name:'连接',exact:true}).waitFor(); assert.equal(await page.getByRole('dialog',{name:'个人关系规则预览',exact:true}).count(),0); await passed('revoking the actor while a personal-rule preview is open removes its protected titles, scope and controls without saving a rule');

  await connected(observer, 'alice'); await author('Shared', observer);
  const authorSource = observer.locator('#source .cm-content');
  await authorSource.press('ControlOrMeta+End'); await observer.keyboard.insertText('\nSIDE_DRAFT_RETAINS_ORIGINAL_WRITER');
  await observer.waitForFunction(() => document.querySelector('#source .cm-content').cmTile.root.view.state.doc.toString().includes('SIDE_DRAFT_RETAINS_ORIGINAL_WRITER'));
  const backlinks = await readLinks(observer), beforeSide = await editorState(observer);
  const edge = backlinks.links.incomingId[0], trigger = backlinkPreview(observer), side = sourceSide(observer);
  let previewSessionId;
  const openedSource = response(observer, r => r.url().endsWith('/api/hosted/open') && r.request().postDataJSON()?.resource === 'Other')
    .then(async reply => { assert.equal(reply.status(), 200); const opened = await reply.json(); previewSessionId = opened.sessionId; return opened; });
  const releasedSource = response(observer, r => r.url().endsWith('/api/hosted/close') && r.request().postDataJSON()?.sessionId === previewSessionId);
  await trigger.press('Enter'); await side.waitFor();
  const independent = await openedSource, released = await releasedSource;
  assert.notEqual(independent.sessionId, backlinks.basis.sessionId);
  assert.equal(independent.rights.read, true); assert.equal(independent.rights.write, false);
  assert.equal(released.status(), 200); assert.equal(released.request().postDataJSON().sessionId, independent.sessionId);
  assert.equal(await side.locator('pre').textContent(), fixture.sources.Other);
  const marked = side.locator('pre mark');
  assert.equal(await marked.textContent(), edge.raw);
  assert.ok([edge.occurrence.utf16From, edge.occurrence.utf16From - 1].includes(await marked.evaluate(mark => mark.previousSibling.textContent.length)));
  assert.deepEqual(await editorState(observer), beforeSide);
  await observer.screenshot({path:path.join(out, 'authorized-backlink-side.png'),fullPage:true});
  await observer.keyboard.press('Escape'); await side.waitFor({state:'detached'});
  assert.equal(await trigger.evaluate(button => button === document.activeElement), true);
  assert.deepEqual(await editorState(observer), beforeSide);
  assert.equal((await readLinks(observer)).basis.sessionId, backlinks.basis.sessionId);
  await passed('an ordinary backlink reads and releases its independently authorized read-only source, marks the exact raw occurrence, and returns to the original result with the primary author draft, selection and session preserved');

  const grantReader = users => { users.reader.enabled = true; users.reader.grants.Other = {read:true,write:false}; };
  const revokeReaderSource = users => { delete users.reader.grants.Other; };
  readerDisabled = false;
  await policy(grantReader); await connected(page, 'reader'); await author(); await readLinks();
  await backlinkPreview(page).click(); const readerSide = sourceSide(page); await readerSide.waitFor();
  const renderedSide = await readerSide.elementHandle();
  await policy(revokeReaderSource);
  await readerSide.waitFor({state:'detached'});
  assert.equal(await renderedSide.evaluate(dialog => dialog.textContent), '');
  assert.deepEqual(await editorState(observer), beforeSide);
  await click('全部文档'); await author(); const afterRevoke = await readLinks();
  assert.equal(afterRevoke.links.incomingId.length, 0);
  assert.equal(await backlinkPreview(page).count(), 0);
  await passed('the existing hosted authorization observer removes an already-visible source preview when an administrator revokes that exact source; the separate authorized actor keeps the original author Draft');

  await policy(grantReader); await page.reload(); await ready(); await author(); await readLinks();
  const oldSource = held('**/api/hosted/open', {predicate: request => request.postDataJSON()?.resource === 'Other'});
  await page.route(oldSource.pattern, oldSource.handler);
  await backlinkPreview(page).click(); const stagedBeforeRevoke = await oldSource.observed;
  assert.equal(stagedBeforeRevoke.body.source, fixture.sources.Other);
  const lateClose = response(page, r => r.url().endsWith('/api/hosted/close') && r.request().postDataJSON()?.sessionId === stagedBeforeRevoke.body.sessionId);
  await policy(revokeReaderSource);
  await page.waitForFunction(() => !document.querySelector('#source .cm-content'));
  await release(oldSource);
  assert.equal((await lateClose).status(), 410, 'The old actor session was already retired by the Core policy transition');
  assert.equal(await readerSide.count(), 0);
  await click('全部文档'); await author(); await readLinks();
  assert.equal(await backlinkPreview(page).count(), 0);
  await passed('a source response authorized before revocation cannot reappear after the old audience retires, and cleanup uses its original temporary session');
  }
  if (mediaOnly) await checkMediaNavigation(page);
  else await checkSearchPreview(page);
  await bounded(Promise.all(errorReads),'compiler responses');
  result.compilerAttempts = attempts;
  result.unfinished = qualifyCompilerErrors();
  result.unexpectedHttp = httpErrors.filter(entry => !entry.reason);
  const expected = httpErrors.filter(entry => entry.reason);
  result.unexpectedConsole = result.consoleErrors.filter((message,index) => {
    if (!message.startsWith('Failed to load resource:')) return true;
    const {client,path} = consoleLocations[index];
    const status = Number(message.match(/status of (\d{3})\b/)?.[1]);
    if (path === '/favicon.ico' && status === 404) return false;
    const match = expected.findIndex(entry => entry.client === client && entry.path === path &&
      (entry.status === status || entry.failure && message.endsWith(entry.failure)));
    if (match < 0) return true;
    expected.splice(match,1);
    return false;
  });
  assert.deepEqual(result.unexpectedHttp, []);
  assert.deepEqual(result.unexpectedConsole, []);
  assert.deepEqual(result.unfinished, [], 'Missing or invalid compiler or close response');
  assert.equal(localCalls, 0); assert.deepEqual(result.pageErrors, []); assert.deepEqual(routeErrors, []); result.completed = true;
} catch (error) { result.failure = String(error.stack ?? error); for (const [name, target] of [['main', page], ['observer', observer]]) if (target) { await target.screenshot({ path: path.join(out, 'failure-' + name + '.png'), fullPage: true }).catch(() => {}); await writeFile(path.join(out, 'failure-' + name + '.html'), await target.content().catch(() => '')).catch(() => {}); } throw error; }
finally { holders.forEach(holder => holder.release()); await browser?.close(); await vite?.close(); await stopServe(server); result.routeErrors = routeErrors; result.localConsumerCalls = localCalls; result.ownedProcessesClosed = (!server || server.exitCode !== null || server.signalCode !== null) && (!browser || !browser.isConnected()); result.stderrBytes = Buffer.byteLength(stderr); await writeFile(path.join(out, 'results.json'), stringifyServeJson(result, 2)); await writeFile(path.join(out, 'server.stderr.log'), stderr); console.log(JSON.stringify({ out, completed: result.completed, cases: result.cases, pageErrors: result.pageErrors, routeErrors })); }
