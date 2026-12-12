import { workspaceCommand, workspaceMode } from './_workspace_browser.mjs';
import { spawnServe, serveReady, stopServe, stringifyServeJson } from './_cli_serve.mjs';
import { createdDocument } from './_creation_result.mjs';
import { personalInputSnapshot } from './_personal_input_browser.mjs';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import path from 'node:path';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)(process.env.WEFTEXT_PLAYWRIGHT_MODULE || 'playwright');
const exe = path.resolve(process.argv[2]), out = path.resolve(process.argv[3]); await mkdir(out, { recursive: false });
const sha = data => createHash('sha256').update(data).digest('hex'), pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const result = { executable: exe, sha256: sha(await readFile(exe)), version: execFileSync(exe, ['--version'], { windowsHide: true }).toString().trim(), harnessSha256: sha(await readFile(new URL(import.meta.url))), personalInputHelperSha256: sha(await readFile(new URL('./_personal_input_browser.mjs', import.meta.url))), completed: false, cases: [], processes: [], pageErrors: [] };
const tokens = Object.fromEntries(['alice', 'admin'].map(actor => [actor, randomBytes(32).toString('hex')]));
let base, localToken, local, hosted, browser, activePage;
const pendingReleases = [];
async function bounded(promise, label) { let timer; try { return await Promise.race([promise, new Promise((_, reject) => { timer = setTimeout(() => reject(Error(label + ' timeout')), 30000); })]); } finally { clearTimeout(timer); } }
async function start(args, server = false) { const child = spawnServe(exe, args, { windowsHide: true, stdio: ['ignore','pipe','pipe'] }), record = { pid: child.pid, args: child.spawnargs.slice(1), stdout: '', stderr: '' }; result.processes.push(record); child.stdout.on('data', b => record.stdout += b); child.stderr.on('data', b => record.stderr += b); child.once('exit', (code, signal) => record.exit = { code, signal }); for (let i = 0; i < 300; i++) { const match = serveReady(child); if (match) { base = match.base; localToken = match.token; record.base = base; return child; } if (child.exitCode !== null) throw Error(record.stderr); await pause(100); } await stopServe(child); throw Error('Owned backend timeout'); }
async function stop(child) { await stopServe(child); }
async function api(route, data, actor = 'alice') { const response = await fetch(base + route, { method: data === undefined ? 'GET' : 'POST', headers: { 'Content-Type': 'application/json', ...(actor ? { Authorization: 'Bearer ' + tokens[actor] } : { 'X-Weftext-Token': localToken }) }, body: data === undefined ? undefined : JSON.stringify(data) }); const body = await response.json(); assert.ok(response.ok, JSON.stringify(body)); return body; }
const rights = { read: true, write: true, history: true, download: true };
async function policy(grants) { const current = await api('/api/hosted/admin/policy', undefined, 'admin'); current.users.alice.grants = grants; await api('/api/hosted/admin/policy', { expectedGeneration: current.generation, users: current.users }, 'admin'); }
async function login(page) { assert.ok((await page.goto(base))?.ok(), 'Hosted login navigation did not complete'); if (await page.evaluate(() => !!sessionStorage.getItem('weftext-hosted-token'))) { await page.locator('#workspace:not([hidden])').waitFor(); await workspaceCommand(page, 'file', '退出并清除本页缓存'); } await page.getByLabel('访问凭据', { exact: true }).fill(tokens.alice); await page.getByRole('button', { name: '连接', exact: true }).click(); await page.locator('#documents').getByRole('button', { name: 'TEST文档', exact: true }).click(); await page.locator('#reopen:enabled').waitFor({ state: 'attached' }); await workspaceMode(page, 'V01 源码'); await workspaceCommand(page, 'knowledge', '知识链接'); await page.locator('#stable-link:not([hidden])').waitFor(); }
async function fresh() {
  const context = await browser.newContext({ locale: 'zh-CN', viewport: { width: 1440, height: 1000 } });
  const page = await context.newPage();
  activePage = page;
  page.on('pageerror', error => result.pageErrors.push(String(error)));
  // Playwright handles native beforeunload on navigation. The tested dialogs
  // are DOM controls, so no asynchronous accept should race context teardown.
  await login(page);
  return { context, page };
}
// Only the deliberately unuploaded edit should fail. Other drafts, including
// the one that qualifies a save, must receive a real server acknowledgement.
async function blockDraft(page, marker) {
  await page.route('**/api/hosted/draft', route => route.request().postDataJSON().source.includes(marker)
    ? route.abort('failed') : route.continue());
}
async function saveWithAck(page, source) {
  const drafts = [];
  const collect = response => {
    if (response.url().endsWith('/api/hosted/draft')) drafts.push(response);
  };
  page.on('response', collect);
  try {
    const [request] = await Promise.all([page.waitForRequest('**/api/hosted/save'), page.locator('#save').click()]);
    const save = request.postDataJSON();
    assert.equal(save.source, source);
    const draft = drafts.find(response => {
      const input = response.request().postDataJSON();
      return input.sessionId === save.sessionId && input.inputRevision === save.inputRevision && input.source === source;
    });
    assert.ok(draft, 'Save must follow the exact Draft ACK');
    assert.equal(draft.status(), 200);
    const ack = await draft.json();
    assert.equal(ack.status, 'inputAcknowledged');
    assert.equal(ack.evidence, 'authorDraft');
    assert.equal(ack.inputRevision, save.inputRevision);
  } finally { page.off('response', collect); }
}
async function source(page) { return (await page.locator('#source .cm-line').allTextContents()).join('\n'); }
async function append(page, text) { const editor = page.locator('#source .cm-content'); await editor.click(); await editor.press('ControlOrMeta+End'); await page.keyboard.insertText(text); }
async function records(page) { const snapshot = await personalInputSnapshot(page); return snapshot.audiences.flatMap(row => JSON.parse(row.metadata).records.map(record => ({ key: row.audience, ...record }))); }
async function revoke(page) { await policy({}); await page.locator('#refresh').click(); await page.waitForFunction(() => document.querySelector('#source').childElementCount === 0 && document.querySelector('#reopen').disabled); }
async function reauth(page) {
  // Finish the revoked session before granting access again. Navigating
  // during its clear/refresh cycle can race a native beforeunload prompt.
  await workspaceCommand(page, 'file', '退出并清除本页缓存');
  await page.getByLabel('访问凭据', { exact: true }).waitFor();
  assert.equal(await page.evaluate(() => sessionStorage.getItem('weftext-hosted-token')), null);
  await policy({ shared: rights });
  await login(page);
}
async function row(page, marker) { await workspaceCommand(page, 'home', '取回本人未上传输入'); const rows = page.locator('#personal-inputs section:has(> textarea[readonly])'); for (let at = 0; at < await rows.count(); at++) if ((await rows.nth(at).locator('textarea').inputValue()).includes(marker)) return rows.nth(at); throw Error('Missing retained input'); }
try {
  const root = path.join(out, 'TEST-library'), state = path.join(out, 'state'); local = await start(['--data-dir', state]); await api('/api/library/create', { path: root, operationId: randomUUID() }, null); const note = createdDocument(await api('/api/note/create', { root, parent: root, name: 'TEST', operationId: randomUUID() }, null));
  const original = note.source + '\nPRIVATE_PROTECTED_BASE\n'; await api('/api/save', { sessionId: note.sessionId, baseId: note.baseId, source: original, operationId: randomUUID() }, null); await stop(local); local = undefined;
  const config = { deployment: 'TEST-d076-review', bind: '127.0.0.1:0', root, adminTokenSha256: sha(tokens.admin), files: { shared: { path: 'TEST/TEST.typ', title: 'TEST文档', editable: true } }, users: { alice: { enabled: true, tokenSha256: sha(tokens.alice), grants: { shared: rights }, library: { settings:{read:true,write:true},schema:{read:true,write:true} } } } }; const configPath = path.join(out, 'server.json'); await writeFile(configPath, JSON.stringify(config)); hosted = await start(['--data-dir',state,'--server-config',configPath], true);
  browser = await chromium.launch({ channel: 'chrome', headless: true }); result.browser = browser.version();
  {
    const { context, page } = await fresh(), x = 'OWN_SAVED_X__', y = 'OWN_UNUPLOADED_Y__'; await append(page, x); const save = page.waitForResponse(response => response.url().endsWith('/api/hosted/save')); await saveWithAck(page, original + x); assert.equal((await save).status(), 200); await page.locator('#status').filter({ hasText: '已保存' }).waitFor(); const saved = original + x; assert.equal(await source(page), saved); await blockDraft(page, y);
    const failedDraft = page.waitForEvent('requestfailed', request => request.url().endsWith('/api/hosted/draft') && request.postDataJSON().source.includes(y));
    await append(page, y); await failedDraft; const before = await records(page), own = before.find(record => record.origin.pieces.some(piece => piece.text?.includes(y))); assert.ok(own); assert.equal(own.baseHash, sha(saved)); assert.deepEqual(own.owner, {kind:'body',resource:'shared',reference:own.owner.reference});
    await revoke(page); await reauth(page); assert.equal(await source(page), saved); const recovery = await row(page, y), text = await recovery.locator('textarea').inputValue(); assert.ok(!text.includes(x) && text.includes(y)); assert.ok(!text.includes('PRIVATE_PROTECTED_BASE')); await recovery.getByRole('button', { name: '尝试恢复为草稿', exact: true }).click(); await page.waitForFunction(y => document.querySelector('#source')?.textContent.includes(y), y); assert.equal(await source(page), saved+y); await page.locator('#source .cm-content').press('ControlOrMeta+z'); assert.equal(await source(page),saved); await page.locator('#source .cm-content').press('ControlOrMeta+Shift+KeyZ'); assert.equal(await source(page),saved+y);
    result.cases.push({ name: 'normal confirmed save then unuploaded input', confirmed: true, initialBaseHash: sha(original), committedBaseHash: sha(saved), recordBaseHash: own.baseHash, retainedPureText: text, automaticRecoverySucceeded: true, noPermanentInputLoss: true, currentSavedSourcePreserved: true }); await page.screenshot({ path: path.join(out, 'post-save-recovery-succeeded.png'), fullPage: true }); await context.close();
  }
  {
    const { context, page } = await fresh(), basis = await source(page), x = 'OWN_SAVED_DURING_X__', y = 'OWN_TYPED_INFLIGHT_Y__'; await append(page, x); let observe, release; const observed = new Promise(resolve => observe = resolve), held = new Promise(resolve => release = resolve); pendingReleases.push(release); await page.route('**/api/hosted/save', async route => { const response = await route.fetch(); assert.equal(response.status(), 200); observe(); await held; await route.fulfill({ response }); }); await saveWithAck(page, basis + x); await bounded(observed, 'held save response'); await blockDraft(page, y); await append(page, y); release(); await page.locator('#status').filter({ hasText: '新输入仍在草稿中' }).waitFor(); assert.equal(await source(page), basis + x + y); const own = (await records(page)).find(record => record.origin.pieces.some(piece => piece.text?.includes(y))); assert.equal(own.baseHash, sha(basis+x)); await revoke(page); await reauth(page); assert.equal(await source(page), basis + x); const recovery = await row(page, y), text = await recovery.locator('textarea').inputValue(); assert.ok(!text.includes(x) && text.includes(y)); await recovery.getByRole('button', { name: '尝试恢复为草稿', exact: true }).click(); await page.waitForFunction(y => document.querySelector('#source')?.textContent.includes(y), y); assert.equal(await source(page),basis+x+y); result.cases.push({ name: 'new typing while original save reply is held', confirmed: true, recordBaseHash: own.baseHash, currentCommittedBaseHash: sha(basis+x), retainedPureText: text, noPermanentInputLoss: true }); await context.close();
  }
  {
    const { context, page } = await fresh(), basis = await source(page), marker = 'SEARCH_ONLY_PRIVATE_PHRASE_中文'; await page.locator('#term').fill(marker); const list = await records(page); assert.ok(!JSON.stringify(list).includes(marker)); assert.equal(await source(page), basis); await revoke(page); await reauth(page); assert.ok(!JSON.stringify(await records(page)).includes(marker)); assert.equal(await source(page), basis); result.cases.push({name:'document search is not registered as author input', sourceUnchanged:true, noRecoveryRecord:true}); await context.close();
  }
  {
    const {context,page}=await fresh(), basis=await source(page), x='LOST_REPLY_SAVED_X__', y='LOST_REPLY_NEW_Y__'; await append(page,x); let observed,release; const seen=new Promise(resolve=>observed=resolve),held=new Promise(resolve=>release=resolve); pendingReleases.push(release); let originalOperation,writes=0;
    await page.route('**/api/hosted/save',async route=>{writes++;const request=route.request().postDataJSON();originalOperation=request.operationId;assert.equal(request.source,basis+x);const response=await route.fetch();assert.equal(response.status(),200);observed();await held;await route.abort('failed');});
    await saveWithAck(page, basis + x);
    await bounded(seen, 'lost save response');
    await blockDraft(page, y);
    await append(page, y);
    const failed = page.waitForEvent('requestfailed', request => request.url().endsWith('/api/hosted/save') && request.postDataJSON().operationId === originalOperation);
    release();
    await failed;
    await page.locator('#reopen:enabled').waitFor({ state: 'attached' });
    const pending=(await records(page)).find(record=>record.pending?.operationId===originalOperation);assert.equal(pending.candidate.baseHash,sha(basis+x));
    await revoke(page);await reauth(page);assert.equal(await source(page),basis+x);await workspaceCommand(page,'home','取回本人未上传输入');const originalRow=page.locator('#personal-inputs section:has(> textarea[readonly])').filter({hasText:originalOperation});await originalRow.getByRole('button',{name:'检查上一次保存',exact:true}).click();await page.locator('#personal-inputs section:has(> textarea[readonly])').filter({hasText:originalOperation}).filter({hasText:'已确认上次保存成功。'}).waitFor();const settled=(await records(page)).find(record=>record.pending?.operationId===originalOperation);assert.equal(settled.baseHash,sha(basis+x));assert.equal(settled.pending.status,'committed');assert.equal(settled.candidate,undefined);const recovery=await row(page,y);const text=await recovery.locator('textarea').inputValue();assert.ok(text.includes(y)&&!text.includes(x)&&!text.includes('PRIVATE_PROTECTED_BASE'));await recovery.getByRole('button',{name:'尝试恢复为草稿',exact:true}).click();await page.waitForFunction(y=>document.querySelector('#source').textContent.includes(y),y);assert.equal(await source(page),basis+x+y);assert.equal(writes,1);result.cases.push({name:'lost reply settles original ID and promotes exact submitted checkpoint before Y replay',originalOperation,writes});await context.close();
  }
  {
    const {context,page}=await fresh(), basis=await source(page); await page.locator('#source [role=status]').filter({hasText:'预览对应当前草稿'}).waitFor({timeout:30000});await workspaceMode(page,'V04 可视写作');
    await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{readText:()=>new Promise(resolve=>{window.resolveTestClipboard=resolve;window.testClipboardStarted=true;})}}));
    await workspaceCommand(page,'insert','插入剪贴板表格');let dialog=page.getByRole('dialog',{name:'插入剪贴板表格',exact:true});await dialog.getByRole('button',{name:'读取剪贴板表格',exact:true}).click();await page.waitForFunction(()=>window.testClipboardStarted);await dialog.getByRole('button',{name:'取消',exact:true}).click();await workspaceCommand(page,'insert','插入剪贴板表格');dialog=page.getByRole('dialog',{name:'插入剪贴板表格',exact:true});await page.evaluate(()=>window.resolveTestClipboard('OLD_CLIPBOARD_A_TO_B_TO_A'));await pause(150);assert.equal(await dialog.getByLabel('待插入的表格输入',{exact:true}).inputValue(),'');assert.ok(!JSON.stringify(await records(page)).includes('OLD_CLIPBOARD_A_TO_B_TO_A'));assert.equal(await source(page),basis);await dialog.getByRole('button',{name:'取消',exact:true}).click();result.cases.push({name:'actual clipboard author dialog captures original binding before await and rejects replacement dialog',unchanged:true});await context.close();
  }
  {
    const {context,page}=await fresh(), basis=await source(page);await workspaceCommand(page,'file','库配置');const role=page.getByLabel('托管库配置角色',{exact:true});
    const readRole=async value=>{await role.selectOption(value);await page.locator('#library').getByRole('button',{name:'读取托管库配置',exact:true}).click();await page.getByLabel('托管库配置完整源码',{exact:true}).waitFor();};
    await readRole('settings');const initial=await page.getByLabel('托管库配置完整源码',{exact:true}).inputValue(),old=await page.getByLabel('托管库配置完整源码',{exact:true}).elementHandle();await old.evaluate(control=>{control.setSelectionRange(control.value.length,control.value.length);control.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true,data:''}));});await readRole('schema');await readRole('settings');const active=page.getByLabel('托管库配置完整源码',{exact:true});assert.equal(await active.inputValue(),initial);await old.evaluate(control=>{control.value+='LATE_OLD_ROLE_SECRET';control.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true,data:'LATE_OLD_ROLE_SECRET'}));control.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText',data:'LATE_OLD_ROLE_SECRET'}));});assert.equal(await active.inputValue(),initial);assert.ok(!JSON.stringify(await records(page)).includes('LATE_OLD_ROLE_SECRET'));
    await active.press('ControlOrMeta+End');await page.keyboard.insertText('OWN_LIBRARY_SETTINGS');const retained=(await records(page)).find(record=>record.owner.kind==='library'&&record.owner.role==='settings');assert.ok(retained);const before=JSON.stringify(await personalInputSnapshot(page));assert.ok(!before.includes('PRIVATE_PROTECTED_BASE'));assert.equal(await source(page),basis);result.cases.push({name:'actual library role A-to-B-to-A retires old IME terminal events and binds fresh payload to library owner',owner:retained.owner});await context.close();
  }
  assert.deepEqual(result.pageErrors, []); result.completed = true;
} catch(error) { result.failure = String(error.stack ?? error); if (activePage && !activePage.isClosed()) result.failureUi = { status: await activePage.locator('#status').textContent().catch(() => null), source: await source(activePage).catch(() => null) }; throw error; }
finally { for (const release of pendingReleases) release(); await browser?.close(); await stop(local); await stop(hosted); for (const process of result.processes) process.stdout = process.stdout.replace(/#token=\w+/g,'#token=[TEST redacted]'); result.closed = { ownedBrowser: true, exactOwnedBackendTermination: true, gracefulShutdownQualified: true }; await writeFile(path.join(out,'result.json'),stringifyServeJson(result, 2)); console.log(JSON.stringify({ completed: result.completed, cases: result.cases, failure: result.failure })); }
