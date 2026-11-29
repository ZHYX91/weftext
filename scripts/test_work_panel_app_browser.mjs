// Exercise the mounted workspace, including visual-mode Undo and the Problems
// panel. Compiler products are fixtures; this is not native desktop evidence.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { createServer } from '../app/node_modules/vite/dist/node/index.js';
import { workspaceMode } from './_workspace_browser.mjs';

const { chromium } = createRequire(import.meta.url)(process.env.WEFTEXT_PLAYWRIGHT_MODULE || 'playwright');
const root = fileURLToPath(new URL('../app/', import.meta.url));
const vite = await createServer({ root, configFile: false, server: { host: '127.0.0.1', port: 0, hmr: false } });
await vite.listen();
const browser = await chromium.launch({ executablePath: process.env.WEFTEXT_BROWSER_EXECUTABLE, headless: true });
try {
    const page = await browser.newPage({ locale: 'zh-CN', viewport: { width: 960, height: 760 } });
    page.setDefaultTimeout(10000);
    const errors = [], writes = [];
    page.on('pageerror', error => errors.push(error.message));
    const source = 'Fixture paragraph.';
    const edit = ' Extra.';
    const digest = value => createHash('sha256').update(value).digest('hex');
    const doc = { sessionId: 'work-panel-app-fixture', viewInputId: 'input-one', path: '/tmp/synthetic/work-panel.typ',
        root: '/tmp/synthetic', workspaceId: 'synthetic-workspace', nodeId: 'synthetic-node', kind: 'managed', source, baseId: digest(source) };
    const inventory = { root: doc.root, status: 'ready', workspaceId: doc.workspaceId, entries: [], warnings: [], complete: true };
    const absent = { status: 'absent', text: null, range: null, construct: null, encoding: null };
    const warning = { severity: 'warning', diagnostics: [{ origin: 'typst', text: 'Synthetic test warning' }], origin: null };
    let releaseUndo, holdUndoRender = false;
    const undoGate = new Promise(resolve => { releaseUndo = resolve; });
    await page.route('**/api/**', async route => {
        const path = new URL(route.request().url()).pathname, body = route.request().postDataJSON() ?? {};
        const current = body.source ?? source, sourceHash = digest(current);
        if (path === '/api/save' || path === '/api/edit') writes.push(path);
        if (path === '/api/render' && current === source && holdUndoRender) await undoGate;
        const text = { key: 'fixture-text', kind: 'text', tag: null, text: current, children: [], attrs: {}, writable: false, origin: null };
        const tree = { key: 'fixture-root', kind: 'element', tag: 'p', children: [text], attrs: {}, text: null, writable: false, origin: null };
        const fixtures = {
            '/api/bootstrap': { inventory, initialDocument: doc, recoveries: [] },
            '/api/library/open': inventory,
            '/api/render': { ok: true, html: '', tree, diagnostics: current === source ? [] : [warning], dependencies: [], fontFamilies: [],
                compilerVersion: 'fixture', serial: body.serial, source: body.source,
                sourceInfo: { syntaxValid: true, identityStatus: 'accepted', types: [], headings: [], links: [], syntaxTokens: [] } },
            '/api/editor-map': { sourceHash, serial: body.serial, syntaxValid: true, literalRegions: [], structures: [], title: absent, subtitle: absent,
                bodyInsertion: null, unavailableReason: null, notes: { sourceHash, syntaxValid: true, entries: [] },
                headingNumbering: { sourceHash, settings: null, editable: true, frozenEndnotesRequired: false, reason: null }, bodyBlocks: [] },
            '/api/query/embedded/discover': { serial: body.serial, source: body.source, sourceHash, syntaxValid: true, occurrences: [] },
            '/api/knowledge/read': { annotations: [], annotationStatus: 'valid', warnings: [], errors: [] },
            '/api/draft': { ok: true, inputRevision: body.inputRevision, evidence: 'savedView' },
        };
        return route.fulfill(path in fixtures ? { json: fixtures[path] } : { status: 404, json: {} });
    });
    await page.goto('http://127.0.0.1:' + vite.httpServer.address().port);
    await workspaceMode(page, '源码');
    const editor = page.locator('.mode-source .cm-content[contenteditable="true"]');
    await editor.press('End');
    await page.keyboard.insertText(edit);
    const status = page.locator('.work-panel-status-button');
    await page.locator('.work-panel-item').filter({ hasText: 'Synthetic test warning' }).waitFor({ state: 'attached' });
    await workspaceMode(page, '可视编辑');
    await status.click();
    const panel = page.locator('.work-panel-content:not([hidden])');
    const action = panel.locator('.work-panel-item').filter({ hasText: 'Synthetic test warning' }).getByRole('button');
    await action.focus();
    assert.equal(await action.evaluate(el => el === document.activeElement), true);

    holdUndoRender = true;
    const undo = page.waitForRequest(req => req.url().endsWith('/api/render') && req.postDataJSON()?.source === source);
    await page.keyboard.press('ControlOrMeta+z');
    await undo;
    await action.waitFor({ state: 'detached' });
    assert.equal(await panel.evaluate(el => el === document.activeElement), true,
        'Undo invalidated the focused diagnostic; focus should stay on the active Problems panel');

    const undoResult = page.waitForResponse(res => res.url().endsWith('/api/render') && res.request().postDataJSON()?.source === source);
    releaseUndo();
    assert.ok((await undoResult).ok());
    await page.getByText('Fixture paragraph.', { exact: true }).waitFor();
    assert.equal(await panel.evaluate(el => el === document.activeElement), true, 'accepted render must not steal fallback focus');
    assert.deepEqual(writes, []);
    assert.deepEqual(errors, []);
    console.log('Mounted workspace: undo clears its stale diagnostic and keeps keyboard focus in Problems.');
} finally {
    await browser.close();
    await vite.close();
}
