// Real desktop-entry Chromium UI with an injected Core catalog and preview.
// No native compilation, OS input, or saved-file behavior is asserted.
import { chromium } from "./_browser_runtime.mjs";
import { createServer } from '../app/node_modules/vite/dist/node/index.js';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { workspaceCommand, workspaceMode } from './_workspace_browser.mjs';

const vite = await createServer({ root: fileURLToPath(new URL('../app/', import.meta.url)), configFile: false, server: { host: '127.0.0.1', port: 0, hmr: false } });
const browser = await chromium.launch({ executablePath: process.env.WEFTEXT_BROWSER_EXECUTABLE, headless: true });
try {
  await vite.listen();
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 }, locale: 'zh-CN' });
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => localStorage.setItem('weftext-view', 'source'));

  const source = '甲🙂乙\n尾';
  const hash = createHash('sha256').update(source).digest('hex');
  const doc = { sessionId: 'citation-fixture', viewInputId: 'input-one', path: '/tmp/synthetic/citation.typ', root: '/tmp/synthetic', workspaceId: 'synthetic-workspace', nodeId: 'synthetic-node', kind: 'managed', source, baseId: hash };
  const inventory = { root: doc.root, status: 'ready', workspaceId: doc.workspaceId, entries: [], warnings: [], complete: true };
  const target = 'weftext-node://synthetic-workspace/other';
  const displayExplanation = { key: 'nativeCitation.authorizedScopeRead', params: {} };
  const citations = {
    generation: 'catalog-one', coverage: 'complete',
    choices: [{ reference: target, title: 'Synthetic neighbor', titlePlaceholder: displayExplanation, node: { workspaceId: doc.workspaceId, nodeId: 'other' }, citationReady: true, suggestedKey: 'other', reason: null }],
    editor: { sourceHash: hash, bindings: [], citations: [], targets: [], crossReferences: [], renameAvailable: false, renameReason: null },
    bindings: [], incoming: [], links: [], displayed: [], bibliographyOwnership: 'unavailable', displayStatus: 'unavailable', displayExplanation
  };
  const noRole = { status: 'absent', text: null, range: null, construct: null, encoding: null };
  const prepareRequests = [];
  const savedRequests = [];
  const draftRequests = [];
  const linkText = "[Synthetic neighbor]";
  await page.route('**/api/**', async route => {
    const path = new URL(route.request().url()).pathname;
    const body = route.request().postDataJSON() ?? {};
    if (path === '/api/save' || path === '/api/operations/commit') savedRequests.push(path);
    if (path === '/api/draft') draftRequests.push(body);
    if (path === '/api/knowledge/prepare') {
      prepareRequests.push(body);
      const base = body.context.source;
      const from = Buffer.from(base).subarray(0, body.intent.at).toString().length;
      const proposed = base.slice(0, from) + linkText + base.slice(from);
      return route.fulfill({ json: { operationId: body.operationId, planId: 'preview', draftOnly: true, source: proposed, edit: { from, to: from, text: linkText } } });
    }
    const fixtures = {
      '/api/bootstrap': { inventory, initialDocument: doc, recoveries: [] },
      '/api/library/open': inventory,
      '/api/render': { ok: true, html: '', tree: { key: 'doc', tag: 'div', kind: 'element', children: [], attrs: {} }, diagnostics: [], sourceInfo: { syntaxValid: true, identityStatus: 'accepted', types: [], headings: [], links: [], syntaxTokens: [] }, dependencies: [], fontFamilies: [], compilerVersion: 'injected citation browser fixture', serial: body.serial, source: body.source, headingStructure: { coverage: 'complete', truncated: false, items: [] } },
      '/api/draft': { ok: true, inputRevision: body.inputRevision, evidence: 'savedView' },
      '/api/knowledge/read': { graph: null, headingStructure: null, diagnostics: null, renderedLinks: [], propertyReferences: { coverage: 'complete', items: [], diagnostics: [] }, mentions: null, annotations: [], annotationStatus: 'valid', annotationDiagnostics: [], templates: [], trash: [], warnings: [], errors: [], links: { coverage: 'complete', outgoing: [], incomingId: [], incomingPath: [] }, citations },
      '/api/editor-map': { sourceHash: hash, serial: body.serial, syntaxValid: true, literalRegions: [], structures: [], title: noRole, subtitle: noRole, bodyInsertion: null, unavailableReason: null, notes: { sourceHash: hash, syntaxValid: true, entries: [] }, headingNumbering: { sourceHash: hash, settings: null, editable: true, frozenEndnotesRequired: false, reason: null }, bodyBlocks: [] },
      '/api/query/embedded/discover': { serial: body.serial, source: body.source, sourceHash: hash, syntaxValid: true, occurrences: [] },
    };
    return route.fulfill(path in fixtures ? { json: fixtures[path] } : { status: 404, json: {} });
  });

  await page.goto('http://127.0.0.1:' + vite.httpServer.address().port);
  if (!(await page.locator('.mode-source .cm-content').count())) await workspaceMode(page, '源码');
  const editor = page.locator('.mode-source .cm-content');
  await editor.waitFor();
  const move = async (anchor, head) => {
    const result = await editor.evaluate((element, [anchor, head]) => {
      const view = element.cmTile?.root?.view;
      if (view?.contentDOM !== element) throw new Error('Actual CodeMirror view is unavailable');
      view.focus();
      view.dispatch({ selection: { anchor, head } });
      return [view.state.selection.main.from, view.state.selection.main.to, view.state.doc.toString()];
    }, [anchor, head]);
    assert.deepEqual(result, [anchor, head, source]);
  };
  const panel = page.locator('[data-workspace-tool="knowledge"]');
  const targetPicker = panel.getByLabel('笔记或文献目标', { exact: true });
  await workspaceCommand(page, 'knowledge', '链接与批注');
  await page.waitForTimeout(300); // Let the initial view's existing Draft debounce settle.
  const initialDraftRequests = draftRequests.length;
  async function propose() {
    const sent = page.waitForResponse(reply => new URL(reply.url()).pathname === '/api/knowledge/prepare');
    await panel.getByRole('button', { name: '插入普通笔记链接', exact: true }).click();
    await sent;
    const dialog = page.locator('dialog.knowledge-dialog');
    await dialog.getByRole('button', { name: '取消', exact: true }).click();
    await dialog.waitFor({ state: 'detached' });
    const request = prepareRequests.at(-1);
    assert.equal(request.intent.kind, 'nativeCitationLink');
    assert.equal(request.intent.target, target);
    assert.equal(request.context.source, source);
    return request.intent.at;
  }

  const observed = {};
  for (const tab of ['插入引用', '关系']) {
    await move(0, 1); // The open pane sees 甲 first, at byte zero.
    await panel.getByRole('tab', { name: tab, exact: true }).click();
    if (tab === '关系') await panel.getByLabel('关系分类', { exact: true }).selectOption('citations');
    if ((await targetPicker.inputValue()) !== target) await targetPicker.selectOption(target);
    await move(3, 4); // Select 乙 without changing the draft or reopening the pane.
    observed[tab] = await propose();
    await move(3, 3); // A collapsed live caret is an insertion point, not an absent selection.
    observed[tab + ' empty'] = await propose();
  }
  assert.deepEqual(observed, { 插入引用: 7, '插入引用 empty': 7, 关系: 7, '关系 empty': 7 });
  // prepareSwitch still obtains a Core ACK; it is not evidence of a physical Draft write.
  for (const request of prepareRequests) {
    assert.equal(request.context.serial, 0);
    assert.equal(request.context.inputId, doc.viewInputId);
    assert.equal(request.context.source, source);
  }
  for (const request of draftRequests.slice(initialDraftRequests)) {
    assert.equal(request.sessionId, doc.sessionId);
    assert.equal(request.inputId, doc.viewInputId);
    assert.equal(request.baseId, doc.baseId);
    assert.equal(request.source, source, 'selection and cancelled previews cannot create new author input');
  }
  assert.deepEqual(savedRequests, []);

  // A non-source view has no editor caret: retain its source-end policy.
  await workspaceMode(page, '按需语法');
  observed.noEditorCaret = await propose();
  assert.equal(observed.noEditorCaret, Buffer.byteLength(source));
  await workspaceMode(page, '源码');

  // Accept a collapsed-caret Relationships proposal as a real Draft edit.
  await move(3, 3);
  const sent = page.waitForResponse(reply => new URL(reply.url()).pathname === '/api/knowledge/prepare');
  await panel.getByRole('button', { name: '插入普通笔记链接', exact: true }).click();
  await sent;
  const dialog = page.locator('dialog.knowledge-dialog');
  await dialog.getByRole('button', { name: '确认应用', exact: true }).click();
  await dialog.waitFor({ state: 'detached' });
  const currentSource = () => editor.evaluate(element => element.cmTile?.root?.view.state.doc.toString());
  const edited = '甲🙂' + linkText + '乙\n尾';
  await page.waitForFunction(expected => document.querySelector('.mode-source .cm-content')?.cmTile?.root?.view.state.doc.toString() === expected, edited);
  assert.equal(await currentSource(), edited);
  await editor.press('ControlOrMeta+z');
  assert.equal(await currentSource(), source);
  assert.deepEqual(savedRequests, []);
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({ observed, edited, oneUndo: true, draftAcknowledgements: draftRequests.length, physicalDraftWritesTested: false }));
} finally {
  await browser.close();
  await vite.close();
}
