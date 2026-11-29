// Exercise the mounted workspace, including visual-mode Undo and the Problems
// panel. Compiler products are fixtures; this is not native desktop evidence.
import { chromium } from "./_browser_runtime.mjs";
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createServer } from '../app/node_modules/vite/dist/node/index.js';
import { workspaceCommand, workspaceMode } from './_workspace_browser.mjs';

const root = fileURLToPath(new URL('../app/', import.meta.url));
const vite = await createServer({ root, configFile: false, server: { host: '127.0.0.1', port: 0, hmr: false } });
await vite.listen();
const browser = await chromium.launch({ executablePath: process.env.WEFTEXT_BROWSER_EXECUTABLE, headless: true });
let releaseExecution = () => {}, releaseCancellation = () => {};
let executionArrived = () => {}, cancellationArrived = () => {};
try {
    const page = await browser.newPage({ locale: 'zh-CN', viewport: { width: 960, height: 760 } });
    page.setDefaultTimeout(10000);
    const errors = [], writes = [], queryCalls = [];
    let heldQueryPath = null;
    let heldExecution = Promise.resolve(), heldCancellation = Promise.resolve();
    let nextTicket = 0;
    const plan = { scope: { descendants: true, lifecycle: 'live' }, types: [], select: [{ name: 'title', expr: 'title' }], order: [], take: 200 };
    const savedDefinition = { key: 'saved-fixture', label: 'Saved transport fixture', plan };
    const queryResult = { cutId: 'workspace-query-fixture', schemaRevision: 'schema', rows: [], coverage: 'complete', freshness: 'current', diagnostics: [], totalKnown: 0, limited: false, aggregateExact: true,
        runtime: 'injected transport fixture', terminalSchema: {}, engineDiagnostics: [], productErrors: [], columns: [], snapshotMode: 'admittedFrozen',
        snapshotLabel: { key: 'queryStatus.frozenSnapshotFallback', params: {} }, externalPending: false, rawScope: { complete: true, pendingCount: 0 }, membershipIds: [], scopeCuts: {}, inputVersions: [],
        access: { audience: 'authenticatedLocalSession', scope: 'admittedNodesAtSelectedLifecycle', bodyProduct: false, titleProduct: false, headingsProduct: false, resultGrantsWriteAccess: false }, queryId: 'workspace-query-fixture' };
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
        if (path.startsWith('/api/query/')) queryCalls.push({ path, body, ticket: route.request().headers()['x-weftext-query-run'] ?? null });
        if (path === '/api/query/prepare') { const runId = 'workspace-ticket-' + ++nextTicket; queryCalls.at(-1).preparedTicket = runId; return route.fulfill({ json: { runId } }); }
        if (path === '/api/query/cancel') { cancellationArrived(); await heldCancellation; return route.fulfill({ json: { status: 'cancelled' } }); }
        if (path === '/api/query/run' || path === '/api/query/definition/run') {
            if (path === heldQueryPath) {
                executionArrived();
                await heldExecution;
                return route.fulfill({ status: 409, json: { error: { code: 'queryCancelled', explanation: { key: 'error.api.data.queryCancelled', params: {} }, diagnostics: [], causes: [] } } });
            }
            return route.fulfill({ json: path.endsWith('/definition/run') ? { result: queryResult, definition: savedDefinition, definitionRevision: 'definition-fixture' } : queryResult });
        }
        if (path === '/api/query/definitions') return route.fulfill({ json: { definitions: [savedDefinition], ownerRevision: 'definition-fixture' } });
        if (path === '/api/data/schema') return route.fulfill({ json: { definitions: {}, aliases: {}, types: [], fields: [] } });
        if (path === '/api/navigation/tags') return route.fulfill({ json: { baseId: 'tag-fixture', complete: true, tags: [] } });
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

    // Exercise the actual main -> WorkspaceTools -> QueryPanel host binding,
    // with production api/send/JSON transport and injected server decisions.
    await workspaceCommand(page, 'knowledge', '查询与视图');
    const queryPanel = page.locator('[data-workspace-tool="query"]');
    await queryPanel.locator('.query-results[aria-busy="false"]').waitFor();
    async function cancelRun(path, trigger) {
        const first = queryCalls.length;
        heldQueryPath = path;
        heldExecution = new Promise(resolve => { releaseExecution = resolve; });
        heldCancellation = new Promise(resolve => { releaseCancellation = resolve; });
        const execution = new Promise(resolve => { executionArrived = resolve; });
        await trigger();
        await execution;
        const prepared = queryCalls.slice(first).filter(call => call.path === '/api/query/prepare');
        assert.equal(prepared.length, 1, 'the mounted Query must reserve its own ticket');
        const runs = queryCalls.slice(first).filter(call => call.path === path);
        assert.equal(runs.length, 1);
        assert.equal(runs[0].ticket, prepared[0].preparedTicket, 'the execution carries the exact reserved ticket');
        const cancellation = new Promise(resolve => { cancellationArrived = resolve; });
        await queryPanel.getByRole('button', { name: '取消查询', exact: true }).click();
        await cancellation;
        const cancelled = queryCalls.slice(first).filter(call => call.path === '/api/query/cancel');
        assert.deepEqual(cancelled.map(call => call.body), [{ runId: runs[0].ticket }]);
        const completed = page.waitForResponse(response => new URL(response.url()).pathname === path && response.status() === 409);
        releaseExecution();
        await completed;
        assert.equal(await queryPanel.locator('.query-results').getAttribute('aria-busy'), 'true', 'the Query owner must wait for the same-ticket cancellation ACK');
        const acknowledged = page.waitForResponse(response => new URL(response.url()).pathname === '/api/query/cancel');
        releaseCancellation();
        await acknowledged;
        await queryPanel.locator('.query-results[aria-busy="false"]').waitFor();
        assert.equal(queryCalls.slice(first).filter(call => call.path === path).length, 1, 'cancellation never replays the original execution');
        heldQueryPath = null;
    }
    await cancelRun('/api/query/run', () => queryPanel.locator('.query-heading').getByRole('button', { name: '刷新', exact: true }).click());
    await queryPanel.locator('.query-saved-definitions summary').click();
    await queryPanel.getByRole('button', { name: '读取当前笔记的保存定义', exact: true }).click();
    const saved = queryPanel.locator('.saved-query-row').filter({ hasText: savedDefinition.label });
    await saved.waitFor();
    await cancelRun('/api/query/definition/run', () => saved.getByRole('button', { name: '打开并查询', exact: true }).click());
    assert.deepEqual(writes, []);
    assert.deepEqual(errors, []);
    console.log('Mounted workspace: ordinary and saved-definition Query cancellation each use one execution and their original ticket ACK.');
} finally {
    releaseExecution(); releaseCancellation();
    await browser.close();
    await vite.close();
}
