// Real browser selection, production toolbar and Review panel, bounded host.
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { chromium } from './_browser_runtime.mjs'
import { createServer } from '../app/node_modules/vite/dist/node/index.js'

const root = fileURLToPath(new URL('../app/', import.meta.url))
const vite = await createServer({ root, configFile: false, server: { host: '127.0.0.1', port: 0, hmr: false } })
let browser
try {
    await vite.listen()
    browser = await chromium.launch({ executablePath: process.env.WEFTEXT_BROWSER_EXECUTABLE })
    const page = await browser.newPage()
    await page.route('**/review-selection', route => route.fulfill({ contentType: 'text/html', body: '<p>Scope note</p><aside></aside>' }))
    await page.goto('http://127.0.0.1:' + vite.httpServer.address().port + '/review-selection')
    await page.evaluate(async () => {
        const { installSelectionReview } = await import('/src/selection-review.ts')
        const { mountKnowledgePanel } = await import('/src/knowledge-panel.ts')
        const { locale, prepareUiLocale } = await import('/src/ui-locale.ts')
        await prepareUiLocale('en-US')
        locale.set('en-US')
        const target = document.querySelector('p'), root = document.querySelector('aside')
        const basis = { sessionId: 'session', serial: 1, inputId: 'input', baseId: 'base', path: 'project.typ', root: '/lib', workspaceId: 'workspace', nodeId: 'note', dirty: false, source: 'Scope note' }
        const read = { ...basis, selection: { from: 0, to: 5, visibleExcerpt: 'Scope' } }
        const panel = mountKnowledgePanel(root, {
            context: () => basis, load: async () => ({ annotations: [] }), notify: () => {},
            prepare: async intent => { window.prepared = intent; throw new Error('Test ends at preparation') },
        })
        await panel.refresh()
        installSelectionReview(range => target.contains(range.startContainer) ? { open: kind => panel.beginSelectionReview(read, kind) } : null, error => { throw error })
        const range = document.createRange()
        range.setStart(target.firstChild, 0); range.setEnd(target.firstChild, 5)
        window.getSelection().removeAllRanges()
        window.getSelection().addRange(range)
    })
    await page.getByRole('button', { name: 'Suggest a change' }).click()
    assert.equal(await page.locator('blockquote.knowledge-excerpt').innerText(), 'Scope')
    assert.equal(await page.locator('aside select').first().inputValue(), 'source_range')
    await page.locator('[data-selection-review-body]').fill('Confirm scope.')
    await page.locator('aside textarea').last().fill('Scope v2')
    await page.getByRole('button', { name: /Prepare.*annotation/i }).click()
    await page.waitForFunction(() => window.prepared)
    const wire = await page.evaluate(() => window.prepared)
    assert.deepEqual([wire.target.from, wire.target.to, wire.target.visibleExcerpt], [0, 5, 'Scope'])
    assert.deepEqual([wire.purpose, wire.body, wire.replacement], ['suggestion', 'Confirm scope.', 'Scope v2'])
    console.log('PASS: selected text → anchored suggestion → original preparation')
} finally {
    await browser?.close()
    await vite.close()
}
