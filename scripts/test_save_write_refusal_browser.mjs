// Local browser Save against a real Windows write refusal on an owned synthetic note.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { chmod, mkdir, open, readFile, realpath, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createServer } from '../app/node_modules/vite/dist/node/index.js';
import { chromium } from './_browser_runtime.mjs';
import { spawnServe, serveReady, stopServe, stringifyServeJson } from './_cli_serve.mjs';
import { createdDocument } from './_creation_result.mjs';

assert.equal(process.platform, 'win32');
assert.equal(process.argv.length, 4, 'Usage: node scripts/test_save_write_refusal_browser.mjs ABSOLUTE_CLI ABSOLUTE_NEW_OUTPUT');
const [exe, out] = process.argv.slice(2);
assert.ok(path.isAbsolute(exe) && path.isAbsolute(out));
const repo = path.resolve(import.meta.dirname, '..');
const relativeOutput = path.relative(repo, out);
assert.ok(path.isAbsolute(relativeOutput) || relativeOutput.startsWith('..' + path.sep), 'Keep private evidence outside the product repository');
await mkdir(out, { recursive: false });

const root = path.join(out, 'Library');
const state = path.join(out, 'State');
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const frontendPaths = ['app/src/main.ts', 'app/src/editor.ts', 'app/src/original-operation.ts'];
const frontendFiles = async () => Object.fromEntries(await Promise.all(frontendPaths.map(async file => [file, sha(await readFile(path.join(repo, file)))])));
const result = {
  scope: 'Headless Chrome and current development frontend with existing frozen CLI; exact synthetic Windows file write-open refusal',
  cli: { path: exe, sha256: sha(await readFile(exe)), version: execFileSync(exe, ['--version'], { windowsHide: true }).toString().trim() },
  frontend: { head: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: repo, windowsHide: true }).toString().trim(), files: await frontendFiles() },
  root, pageErrors: [], shutdowns: [], completed: false,
};
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
let owner, ready, vite, browser, page, protection;

async function start(args = []) {
  owner = spawnServe(exe, ['--data-dir', state, ...args], { windowsHide: true });
  owner.stderr.on('data', () => {});
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    ready = serveReady(owner);
    if (ready) return;
    if (owner.exitCode !== null) throw new Error(`CLI exited before Ready (${owner.exitCode})`);
    await pause(25);
  }
  throw new Error('No qualified CLI Ready receipt');
}

async function stop() {
  if (!owner) return;
  const ending = owner;
  owner = undefined;
  await stopServe(ending);
  result.shutdowns.push('qualified ownerStop and zero exit');
}

async function api(route, body) {
  const response = await fetch(ready.base + route, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Weftext-Token': ready.token }, body: JSON.stringify(body),
  });
  const data = await response.json();
  assert.ok(response.ok, JSON.stringify(data));
  return data;
}

async function holdWriteRefusal(file) {
  const physicalRoot = await realpath(root);
  const physicalFile = await realpath(file);
  assert.equal(path.relative(physicalRoot, physicalFile), path.join('SaveRefusal', 'SaveRefusal.typ'));
  const before = await stat(physicalFile);
  assert.ok(before.isFile() && before.nlink === 1 && (before.mode & 0o200));
  protection = { file: physicalFile, before, mode: before.mode & 0o777 };
  // On Windows chmod toggles FILE_ATTRIBUTE_READONLY, with no ACL or source edits.
  await chmod(physicalFile, protection.mode & ~0o222);
  await (await open(physicalFile, 'r')).close();
  let writeOpenError;
  await assert.rejects(async () => (await open(physicalFile, 'r+')).close(), error => {
    writeOpenError = error.code;
    return error.code === 'EACCES' || error.code === 'EPERM';
  });
  const after = await stat(physicalFile);
  assert.equal(after.ino, before.ino);
  assert.equal(after.mtimeMs, before.mtimeMs);
  assert.ok(!(after.mode & 0o200));
  return { readOpen: true, writeOpenError, retainedIdentity: true, retainedModificationTime: true };
}

async function releaseWriteRefusal() {
  if (!protection) return;
  const { file, before, mode } = protection;
  const current = await stat(file);
  assert.equal(current.ino, before.ino);
  await chmod(file, mode);
  assert.equal((await stat(file)).mode & 0o777, mode);
  protection = undefined;
  result.fixtureAttributeRestored = true;
}

const isRoute = (response, route) => new URL(response.url()).pathname === route;
const editor = () => page.locator('.source-host .cm-content');
async function sourceIs(source) {
  await page.waitForFunction(expected => document.querySelector('.source-host .cm-content')?.cmTile?.root?.view?.state.doc.toString() === expected, source);
}

async function appendAndConfirmDraft(suffix, source) {
  const ack = page.waitForResponse(response => isRoute(response, '/api/draft') && response.request().postDataJSON()?.source === source);
  void ack.catch(() => {});
  await editor().click();
  assert.equal(await editor().getAttribute('contenteditable'), 'true');
  await editor().press('Control+End');
  await page.keyboard.insertText(suffix);
  const [response] = await Promise.all([ack, sourceIs(source)]);
  assert.equal(response.status(), 200);
  const request = response.request().postDataJSON(), receipt = await response.json();
  assert.equal(receipt.ok, true);
  assert.equal(receipt.evidence, 'authorDraft');
  assert.equal(receipt.inputRevision, request.inputRevision);
  return request;
}

try {
  await start();
  await api('/api/library/create', { path: root, operationId: randomUUID() });
  const opened = createdDocument(await api('/api/note/create', { root, parent: root, name: 'SaveRefusal', operationId: randomUUID() }));
  const original = opened.source + '\n\n= Original\n\nExact original: 原始 😀\n';
  await api('/api/save', { sessionId: opened.sessionId, baseId: opened.baseId, source: original, operationId: randomUUID() });
  await stop();
  await start(['--open', opened.path, '--root', root]);

  vite = await createServer({ root: path.join(repo, 'app'), configFile: false, server: { host: '127.0.0.1', port: 0, hmr: false,
    watch: { ignored: ['**/*'] }, proxy: Object.fromEntries(['/api', '/fonts'].map(route => [route, {
      target: ready.base, changeOrigin: true, configure(server) {
        server.on('proxyReq', (proxy, incoming) => { if (incoming.headers.origin) proxy.setHeader('Origin', ready.base); });
      },
    }])) } });
  await vite.listen();
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  result.browser = browser.version();
  page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.setDefaultTimeout(15_000);
  page.on('pageerror', error => result.pageErrors.push(String(error)));
  const calls = [];
  page.on('request', request => {
    const route = new URL(request.url()).pathname;
    if (['/api/save', '/api/operations/status', '/api/operations/settle'].includes(route)) {
      const body = request.postDataJSON();
      calls.push({ route, operationId: body.operationId, ...(body.source === undefined ? {} : { sourceSha256: sha(body.source) }) });
    }
  });
  await page.goto(`http://127.0.0.1:${vite.httpServer.address().port}/#token=${ready.token}`);
  const ribbon = page.getByRole('navigation', { name: '文档功能区', exact: true });
  await ribbon.getByRole('tab', { name: '视图', exact: true }).click();
  await ribbon.getByRole('tabpanel', { name: '视图', exact: true }).getByRole('button', { name: '源码', exact: true }).click();
  await sourceIs(original);
  const noteFile = opened.path;
  const firstSuffix = 'First private input: 草稿😀';
  const first = original + firstSuffix;
  const firstDraft = await appendAndConfirmDraft(firstSuffix, first);
  const save = page.locator('.top-actions [data-command="save"]');

  result.fixture = await holdWriteRefusal(noteFile);
  const refusedResponse = page.waitForResponse(response => isRoute(response, '/api/save'));
  void refusedResponse.catch(() => {});
  await save.click();
  const refused = await refusedResponse;
  const originalRequest = refused.request().postDataJSON();
  result.refusal = { status: refused.status(), body: await refused.json(), operationId: originalRequest.operationId };
  assert.equal(refused.status(), 409);
  assert.equal(result.refusal.body.error.code, 'permissionDenied');
  assert.match(JSON.stringify(result.refusal.body), /os error 5/i);
  assert.equal(originalRequest.sessionId, firstDraft.sessionId);
  assert.equal(originalRequest.source, first);
  await page.locator('.session-error').waitFor();
  await sourceIs(first);
  assert.deepEqual(await readFile(noteFile), Buffer.from(original));
  const originalFact = await api('/api/operations/status', { operationId: originalRequest.operationId, sessionId: originalRequest.sessionId });
  assert.equal(originalFact.status, 'resolved');
  assert.equal(originalFact.operationId, originalRequest.operationId);
  result.refusal.originalStatus = originalFact.status;

  // A second distinct author action occurs with the refusal still active.
  await pause(600);
  const laterSuffix = ' Later author input: 保留后续 🧩', revised = first + laterSuffix;
  const laterDraft = await appendAndConfirmDraft(laterSuffix, revised);
  assert.equal(laterDraft.sessionId, firstDraft.sessionId);
  assert.ok(laterDraft.inputRevision > firstDraft.inputRevision);
  result.authorDraft = { firstRevision: firstDraft.inputRevision, laterRevision: laterDraft.inputRevision, sameSession: true, evidence: 'authorDraft' };
  assert.deepEqual(await readFile(noteFile), Buffer.from(original));
  await releaseWriteRefusal();
  const retryResponse = page.waitForResponse(response => isRoute(response, '/api/save'));
  void retryResponse.catch(() => {});
  await save.click();
  const retry = await retryResponse;
  assert.equal(retry.status(), 200);
  const retryRequest = retry.request().postDataJSON(), receipt = await retry.json();
  assert.notEqual(retryRequest.operationId, originalRequest.operationId, 'The definitively rejected attempt has ended');
  assert.equal(retryRequest.sessionId, firstDraft.sessionId);
  assert.equal(retryRequest.source, revised);
  assert.equal(receipt.operationId, retryRequest.operationId);
  assert.equal(receipt.status, 'saved');
  assert.equal(receipt.documentSourceMatchesCommit, true);
  await save.waitFor();
  await page.waitForFunction(() => !document.querySelector('.top-actions [data-command="save"]')?.disabled);
  await sourceIs(revised);
  assert.deepEqual(await readFile(noteFile), Buffer.from(revised));

  const timeline = await api('/api/history/list', { sessionId: retryRequest.sessionId });
  assert.equal(timeline.versions.filter(version => version.operationId === originalRequest.operationId).length, 0);
  const records = timeline.versions.filter(version => version.operationId === retryRequest.operationId);
  assert.equal(records.length, 1);
  assert.equal(records[0].sha256, sha(revised));
  assert.deepEqual(calls.filter(call => call.route === '/api/save').map(call => call.operationId), [originalRequest.operationId, retryRequest.operationId]);
  assert.ok(calls.some(call => call.route === '/api/operations/settle' && call.operationId === originalRequest.operationId));
  result.operations = calls;

  await editor().focus();
  result.undo = {};
  await editor().press('Control+z');
  await sourceIs(first);
  result.undo.firstRestoredFirstDraft = true;
  await editor().press('Control+z');
  await sourceIs(original);
  result.undo.secondRestoredOriginal = true;
  assert.deepEqual(await readFile(noteFile), Buffer.from(revised));
  await editor().press('Control+y');
  await sourceIs(first);
  result.undo.firstRedoRestoredFirstDraft = true;
  await editor().press('Control+y');
  await sourceIs(revised);
  result.undo.secondRedoRestoredFinalDraft = true;
  assert.deepEqual(await readFile(noteFile), Buffer.from(revised));
  result.undo.diskUnaffected = true;
  assert.deepEqual(result.pageErrors, []);
  assert.deepEqual(await frontendFiles(), result.frontend.files, 'The verified editor/source files changed during the browser run');
  result.bytes = { original: sha(original), firstDraft: sha(first), laterDraftAndCommitted: sha(revised), durableHistoryEntries: records.length };
  result.completed = true;
} catch (error) {
  result.error = String(error.stack ?? error);
  if (page) {
    result.visibleFailure = await page.locator('.document-error, .save-state, .toast').allTextContents().catch(() => []);
    result.failureEditor = await editor().evaluate(element => ({
      source: element.cmTile?.root?.view?.state.doc.toString(), focused: document.activeElement === element,
    })).catch(() => null);
  }
  throw error;
} finally {
  const cleanup = [];
  for (const finish of [releaseWriteRefusal, () => browser?.close(), () => vite?.close(), stop]) {
    try { await finish(); }
    catch (error) { cleanup.push(error); }
  }
  if (cleanup.length) {
    result.cleanupErrors = cleanup.map(String);
    result.completed = false;
  }
  await writeFile(path.join(out, 'result.json'), stringifyServeJson(result, 2), { flag: 'wx' });
  if (cleanup.length && !result.error) throw new AggregateError(cleanup, 'Incomplete evidence closeout');
}
console.log(`PASS: Windows refused one Save; latest draft saved once and exact Undo/Redo preserved. ${path.join(out, 'result.json')}`);
