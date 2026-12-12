// Mount the local product Home, Capture form and annotation panel. The HTTP
// fixture owns only the Core records; no native host or real user data is used.
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { chromium } from './_browser_runtime.mjs';
import { createServer } from '../app/node_modules/vite/dist/node/index.js';

const root = fileURLToPath(new URL('../app/', import.meta.url));
const server = await createServer({root, configFile: false, server: {host: '127.0.0.1', port: 0, hmr: false}});
let browser;
try {
    await server.listen();
    browser = await chromium.launch({executablePath: process.env.WEFTEXT_BROWSER_EXECUTABLE});
    const page = await browser.newPage({locale: 'zh-CN'});
    page.setDefaultTimeout(10000);
    const source = 'Review me', hash = createHash('sha256').update(source).digest('hex');
    const doc = {sessionId:'session',viewInputId:'input',root:'/fixture',path:'/fixture/Doc/Doc.typ',workspaceId:'library',nodeId:'node',kind:'managed',source,baseId:hash};
    // The note was admitted after the old sidebar snapshot.
    const inventory = {root:doc.root,workspaceId:doc.workspaceId,status:'ready',complete:true,entries:[],warnings:[]};
    const otherInventory = {...inventory, root:'/other-library', workspaceId:'other-library'};
    const captureId = randomUUID(), mutation = randomUUID(), device = randomUUID();
    const reply = {id:'reply',body:'Check the revised edition'};
    const thread = {id:'review',annotationId:'review',purpose:'comment',reviewState:'open',body:'Which edition?',targetResolution:'exact',replies:[reply]};
    const needle = '青石定位样本';
    const paragraphs = Array.from({length:120}, (_, i) => `记录 ${i+1}。😀 ${i===3 || i===93 ? needle : '本段保留原文'}。`);
    const longSource = paragraphs.join('\n\n'), from = longSource.lastIndexOf(needle);
    const longHash = createHash('sha256').update(longSource).digest('hex');
    const longDoc = {...doc, sessionId:'long-session', viewInputId:'long-input', nodeId:'long',
        path:'/fixture/Long/Long.typ', source:longSource, baseId:longHash};
    const longKey = 'weftext-node://library/long';
    const previewSession = 'long-search-preview';
    const hits = [longSource.indexOf(needle), from].map(position => ({
        entityKey:longKey, title:'长笔记', kind:'body', sourceHash:longHash, from:position, to:position+needle.length,
        prefix:longSource.slice(position-12,position), suffix:longSource.slice(position+needle.length,position+needle.length+12), annotation:null,
    }));
    const annotationHit = {entityKey:'weftext-node://library/node', title:'Doc', kind:'annotation', sourceHash:hash,
        from:5, to:7, prefix:'Which ', suffix:'?', annotation:thread.id};
    const replyHit = {...annotationHit, prefix:'Check the ', suffix:' edition', annotation:reply.id};
    const requests = [], errors = [];
    let input, holdRead, unblockRead, holdOpen, unblockOpen, holdSearch, unblockSearch, checkpointInput,
        checkpointReads = 0, rejectFlush = false, failReviewOpen = false, noVerifiedPdf = false,
        changeExcerpt = false, refreshedFirstSnippet = false;
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/api/**', async route => {
        const path = new URL(route.request().url()).pathname;
        const body = route.request().postDataJSON() ?? {};
        requests.push({path, body});
        if (path === '/api/library/open' && body.path?.startsWith('/unavailable-'))
            return route.fulfill({status:404,json:{error:{code:body.path.slice(1),explanation:{key:'error.unconfirmedAction',params:{}},diagnostics:[],causes:[]}}});
        if (path === '/api/knowledge/review-queue' && body.includePdfMaterials && noVerifiedPdf)
            return route.fulfill({json:{items:[{id:'review',nodeId:'node',note:'Doc',excerpt:'Which edition?',kind:'discussion'}],
                complete:true,materialsComplete:false,next:null}});
        const absent = {status:'absent',text:null,range:null,construct:null,encoding:null};
        const fixtures = {
            '/api/bootstrap':{inventory,initialDocument:null,recoveries:[]},
            '/api/library/open':body.path === otherInventory.root ? otherInventory : inventory,
            '/api/capture/inbox':[{id:captureId, label:'Original capture',target:null,pending:false}],
            '/api/capture/identity':{id:device,isCurrent:true},
            '/api/capture/draft/read':{version:2,draftId:captureId,revision:1,inputRevision:1,inputCut:'full',pending:null,target:null,currentInput:input,lastMutation:{kind:'create',mutationId:mutation,fingerprint:hash,resultingRevision:1}},
            '/api/capture/draft/flush':{draftId:captureId,recordRevision:1,inputRevision:1,inputCut:'full',lastMutationId:mutation,pendingOperationId:null,recordDigest:hash},
            '/api/knowledge/review-queue':body.includePdfMaterials ? body.after ? {items:[
                {id:'new-revision',nodeId:'node',note:'Doc',excerpt:'Changed edition',kind:'discussion',
                 material:{resource:'weftext-resource://library/pdf',revision:'r2',pageIndex:0,name:'Manual.pdf'}},
                {id:'missing',nodeId:'node',note:'Doc',excerpt:'Material no longer available',kind:'discussion'},
            ],complete:true,materialsComplete:false,next:null} : {items:[
                {id:'review',nodeId:'node',note:'Doc',excerpt:'Which edition?',kind:'discussion',
                 material:{resource:'weftext-resource://library/pdf',revision:'r1',pageIndex:0,name:'Manual.pdf'}},
                {id:'second',nodeId:'node',note:'Doc',excerpt:'Same PDF, second page',kind:'discussion',
                 material:{resource:'weftext-resource://library/pdf',revision:'r1',pageIndex:1,name:'Manual.pdf'}},
                {id:'text',nodeId:'node',note:'Doc',excerpt:'Ordinary text target',kind:'discussion'},
            ],complete:true,materialsComplete:true,next:{nodeId:'node',annotationId:'text'}} : {
                items:[{id:'review',nodeId:'node',note:'Doc',excerpt:'Which edition?',kind:'discussion'}],complete:true,next:null,
            },
            '/api/data/open':body.entityKey===longKey ? (body.lifecycle === 'live' ? {...longDoc, sessionId:previewSession} : longDoc) : doc,
            '/api/open':body.sessionId===longDoc.sessionId ? longDoc : doc,
            '/api/knowledge/search':{hits:body.needle===needle ? [refreshedFirstSnippet ? {...hits[0],prefix:'重新核对的片段'} : hits[0],
                changeExcerpt ? {...hits[1],prefix:'已修改的片段'} : hits[1]] : body.needle==='edition' ? [annotationHit] : body.needle==='revised' ? [replyHit] : [], complete:true, next:null},
            '/api/navigation/tags':{baseId:'tags',complete:true,tags:[]},
            '/api/editor-map':{sourceHash:hash,serial:body.serial,syntaxValid:true,literalRegions:[],structures:[],title:absent,subtitle:absent,bodyInsertion:null,unavailableReason:null,notes:{sourceHash:hash,syntaxValid:true,entries:[]},headingNumbering:{sourceHash:hash,settings:null,editable:true,frozenEndnotesRequired:false,reason:null},bodyBlocks:[]},
            '/api/render':{ok:false,tree:null,diagnostics:[],dependencies:[],fontFamilies:[],serial:body.serial,source},
            '/api/query/embedded/discover':{serial:body.serial,source,sourceHash:hash,syntaxValid:true,occurrences:[]},
            '/api/knowledge/read':{graph:null, headingStructure:null, links:{coverage:'complete',outgoing:[],incomingId:[],incomingPath:[]},diagnostics:null,renderedLinks:[],propertyReferences:{coverage:'complete',items:[],diagnostics:[]},citations:null,mentions:null,annotations:[thread],annotationStatus:'valid',annotationDiagnostics:[],templates:[],trash:[],warnings:[],errors:[]},
            '/api/draft':{ok:true,inputRevision:body.inputRevision,evidence:'savedView'},
        };
        if (path === '/api/capture/draft/read' && checkpointInput && ++checkpointReads >= 2) {
            // The first open read still referred to the full form. Another writer
            // created an author-only checkpoint before the final mount-time read.
            Object.assign(fixtures[path], { inputCut:'authorOnly', revision:2, inputRevision:2, currentInput:checkpointInput,
                lastMutation: {kind:'authorInput',mutationId:mutation,fingerprint:hash,resultingRevision:2} });
        }
        if (path === '/api/capture/draft/flush' && rejectFlush) fixtures[path].recordRevision = 0;
        if (path === '/api/capture/draft/read' && holdRead) await holdRead;
        if (path === '/api/data/open' && failReviewOpen) return route.fulfill({status:409,json:{error:{code:'changed',explanation:{key:'queryHit.changed',params:{}},diagnostics:[],causes:[]}}});
        if (path === '/api/data/open' && holdOpen) await holdOpen;
        if (path === '/api/session/release' && body.sessionId === previewSession)
            return route.fulfill({json:{released:true,sessionId:previewSession}});
        if (path === '/api/knowledge/search' && holdSearch) await holdSearch;
        return route.fulfill(path in fixtures ? {json: fixtures[path]} : {status:404,json:{}});
    });
    await page.goto('http://127.0.0.1:' + server.httpServer.address().port);
    input = await page.evaluate(async () => {
        const {emptyCaptureInput, captureText} = await import('/src/capture-draft-state.ts');
        const input = emptyCaptureInput();
        input.body = captureText('Original retained material');
        return input;
    });
    const captures = page.getByRole('button',{name:'本机速记收件箱',exact:true});
    await captures.waitFor();
    assert.equal(requests.some(r=>r.path==='/api/capture/inbox' || r.path==='/api/knowledge/review-queue'), false);
    await captures.click();
    const inbox = page.getByRole('dialog',{name:'本机速记收件箱'});
    holdRead = new Promise(resolve => {unblockRead=resolve;});
    await inbox.getByRole('button',{name:'Original capture'}).click();
    const loading = page.locator('dialog.home-inbox').last();
    await loading.getByRole('status').getByText('正在读取…').waitFor();
    await loading.getByRole('button',{name:'关闭',exact:true}).click();
    const reads = requests.filter(r => r.path==='/api/capture/draft/read').length;
    holdRead = null; unblockRead();
    await inbox.getByRole('button',{name:'Original capture'}).click();
    await page.waitForFunction(() => [...document.querySelectorAll('dialog textarea')].some(t=>t.value==='Original retained material' && !t.closest('[inert]')));
    const active = page.locator('dialog.home-inbox').last();
    rejectFlush = true;
    await active.getByRole('button',{name:'关闭',exact:true}).click();
    await active.getByRole('status').getByText(/还不能确认最新的草稿是否保留/).waitFor();
    assert.equal(await active.locator('.capture-surface').isVisible(), true);
    rejectFlush = false;
    await active.getByRole('button',{name:'关闭',exact:true}).click();
    await page.waitForFunction(()=>document.querySelectorAll('dialog.home-inbox[open]').length===1);
    assert.ok(requests.filter(r => r.path==='/api/capture/draft/read').length>reads);
    assert.ok(requests.filter(r => r.path==='/api/capture/draft/read').every(r=>r.body.draftId===captureId));
    assert.ok(requests.some(r => r.path==='/api/capture/draft/flush' && r.body.draftId===captureId));
    assert.ok(!requests.some(r=>r.path==='/api/capture/draft/create'));
    checkpointInput = await page.evaluate(async () => {
        const {emptyCaptureInput, captureText} = await import('/src/capture-draft-state.ts');
        const input = emptyCaptureInput();
        const proof = text => ({text:captureText(text),provenance:{producerId:crypto.randomUUID(), inputId:crypto.randomUUID(), revision:1}});
        input.body = captureText('Private prior form value');
        input.authorTexts.body = [proof('Retained author text')];
        input.rawInputs = [{fieldId:'date',valuePath:[],controlRole:'text',binding:'exact',text:captureText('Private default'),author:proof('My unfinished date')}];
        return input;
    });
    const writesBefore = requests.filter(r=>r.path.startsWith('/api/capture/draft/') && !r.path.endsWith('/read')).length;
    for (const closeMode of ['button','escape']) {
        await inbox.getByRole('button',{name:'Original capture'}).click();
        const copy = page.getByRole('dialog').last();
        await copy.getByRole('heading',{name:'已恢复的速记原文（只读）'}).waitFor();
        assert.deepEqual(await copy.locator('textarea').evaluateAll(controls=>controls.map(t=>[t.value,t.readOnly])), [
            ['Retained author text',true],['My unfinished date',true]]);
        assert.equal(await copy.locator('.capture-surface, input, [contenteditable=true]').count(),0);
        if (closeMode==='button') await copy.getByRole('button',{name:'关闭',exact:true}).click();
        else await page.keyboard.press('Escape');
        await page.waitForFunction(()=>document.querySelectorAll('dialog.home-inbox[open]').length===1);
    }
    assert.equal(requests.filter(r=>r.path.startsWith('/api/capture/draft/') && !r.path.endsWith('/read')).length,writesBefore);
    await inbox.getByRole('button',{name:'关闭',exact:true}).click();
    await page.getByRole('button',{name:'待处理批注与建议',exact:true}).click();
    const reviews = page.getByRole('dialog',{name:'待处理批注与建议'});
    await reviews.getByRole('button',{name:'Which edition?'}).waitFor();
    const filter = reviews.getByRole('combobox',{name:'按 PDF 材料和页筛选本次已加载项',exact:true});
    assert.equal(await filter.count(),0);
    assert.deepEqual(requests.filter(r=>r.path==='/api/knowledge/review-queue').map(r=>r.body.includePdfMaterials),[undefined]);
    await reviews.getByRole('button',{name:'重新读取待审并启用 PDF 筛选',exact:true}).click();
    await filter.waitFor();
    const verifiedReads = requests.length;
    assert.equal(requests.filter(r=>r.path==='/api/knowledge/review-queue' && r.body.includePdfMaterials === true).length,1);
    await filter.selectOption({label:'Manual.pdf，第 2 页'});
    assert.equal(await reviews.getByRole('button',{name:'Same PDF, second page'}).count(),1);
    assert.equal(await reviews.getByRole('button',{name:'Which edition?'}).count(),0);
    assert.equal(await reviews.getByRole('button',{name:'Ordinary text target'}).count(),0);
    await reviews.getByText('本次已加载的 3 条结果中，有 1 条符合条件。',{exact:true}).waitFor();
    await filter.selectOption({label:'全部'});
    assert.equal(await reviews.getByRole('button',{name:'Which edition?'}).count(),1);
    assert.equal(await reviews.getByRole('button',{name:'Ordinary text target'}).count(),1);
    assert.equal(requests.length,verifiedReads);
    await reviews.getByRole('button',{name:'继续查看',exact:true}).click();
    await reviews.getByText('部分 PDF 材料位置未能核验。筛选只涵盖本次已核验的待审项。',{exact:true}).waitFor();
    assert.equal(await reviews.getByRole('button',{name:'Material no longer available'}).count(),1);
    await filter.selectOption({label:'Manual.pdf · pdf / r2，第 1 页'});
    assert.equal(await reviews.getByRole('button',{name:'Changed edition'}).count(),1);
    assert.equal(await reviews.getByRole('button',{name:'Which edition?'}).count(),0);
    await filter.selectOption({label:'Manual.pdf · pdf / r1，第 1 页'});
    assert.equal(await reviews.getByRole('button',{name:'Changed edition'}).count(),0);
    assert.equal(await reviews.getByRole('button',{name:'Which edition?'}).count(),1);
    await filter.selectOption({label:'全部'});
    noVerifiedPdf = true;
    await reviews.getByRole('button',{name:'刷新列表',exact:true}).click();
    await reviews.getByText('部分 PDF 材料位置未能核验。筛选只涵盖本次已核验的待审项。',{exact:true}).waitFor();
    assert.equal(await filter.count(),0);
    assert.equal(await reviews.getByText('本次已加载的待审中，没有按页定位的 PDF 批注。',{exact:true}).count(),0);
    assert.equal(await reviews.getByRole('button',{name:'Which edition?'}).count(),1);
    failReviewOpen = true;
    await reviews.getByRole('button',{name:'Which edition?'}).click();
    await reviews.getByRole('status').getByText('这处结果现在无法定位。请重新打开搜索或查询结果，再试一次。').waitFor();
    assert.equal(await reviews.getByRole('button',{name:'关闭',exact:true}).isEnabled(),true);
    assert.equal(await reviews.locator('.home-inbox-items').evaluate(el=>el.inert),false);
    failReviewOpen = false;
    // Opening a review owns the dialog until the original note has been adopted.
    // A slow open must not release the close participant and later navigate behind Home.
    holdOpen = new Promise(resolve => {unblockOpen=resolve;});
    const reviewOpen = page.waitForRequest(req=>new URL(req.url()).pathname==='/api/data/open');
    await reviews.getByRole('button',{name:'Which edition?'}).click();
    await reviewOpen;
    await page.keyboard.press('Escape');
    assert.equal(await reviews.isVisible(),true);
    assert.equal(await reviews.getByRole('button',{name:'关闭',exact:true}).isDisabled(),true);
    holdOpen = null; unblockOpen();
    const card = page.locator('[data-annotation-id="review"]');
    await card.waitFor({state:'visible'}).catch(async error=>{ console.error(await page.locator('dialog[open]').allTextContents(), requests.map(r=>r.path).slice(-40),errors);throw error; });
    await page.waitForFunction(()=>document.activeElement?.getAttribute('data-annotation-id')==='review');
    assert.equal(await card.getByRole('button',{name:'解决',exact:true}).count(),1);
    assert.ok(requests.some(r=>r.path==='/api/data/open' && r.body.entityKey==='weftext-node://library/node'));
    await page.getByRole('button',{name:'首页',exact:true}).click();
    await captures.waitFor();
    assert.equal(await page.locator('.document-tab').count(),1);
    // The long note is closed. Search the library from Home and open the second occurrence.
    const startSearch = page.getByRole('button',{name:'搜索资料库',exact:true});
    const search = page.locator('dialog.library-search'), result = search.locator('article.knowledge-card').nth(1);
    await startSearch.click();
    const previewInput = search.getByRole('searchbox');
    await previewInput.fill(needle);
    await previewInput.press('Enter');
    const previewAction = result.getByRole('button',{name:'在侧边查看来源',exact:true});
    await previewAction.press('Enter');
    const preview = page.getByRole('dialog',{name:'搜索来源 · Long.typ',exact:true});
    const highlighted = preview.locator('pre mark');
    await highlighted.waitFor();
    assert.equal(await highlighted.textContent(),needle);
    assert.equal(await highlighted.evaluate(mark=>mark.previousSibling.textContent.length),from);
    assert.equal(await search.isVisible(),false);
    assert.equal(await page.locator('.document-tab').count(),1);
    assert.equal(requests.filter(r=>r.path==='/api/session/release' && r.body.sessionId===previewSession).length,1);
    await preview.press('Escape');
    await search.waitFor({state:'visible'});
    assert.equal(await previewInput.inputValue(),needle);
    assert.equal(await previewAction.evaluate(button=>button===document.activeElement),true);
    await search.getByRole('button',{name:'关闭',exact:true}).click();
    async function openSecondResult() {
        await startSearch.click();
        const input = search.getByRole('searchbox');
        await input.fill(needle);
        await input.press('Enter');
        assert.equal(await result.locator('mark').innerText(),needle);
        await result.getByRole('button',{name:'打开',exact:true}).click();
    }
    const editor = page.locator('.mode-source .cm-content, .mode-styled .cm-content');
    async function assertHit(paragraph = 93) {
        await search.waitFor({state:'hidden'});
        // Wait for CodeMirror layout, then allow pending scroll restoration to run.
        await page.waitForFunction(({text, linePrefix}) => {
            const sel = window.getSelection();
            if (!sel?.rangeCount || sel.toString()!==text) return false;
            const line = sel.anchorNode.parentElement.closest('.cm-line');
            const bounds = line?.closest('.cm-scroller').getBoundingClientRect();
            const hit = sel.getRangeAt(0).getBoundingClientRect();
            return line?.textContent.startsWith(linePrefix) && bounds && hit.top>=bounds.top && hit.bottom<=bounds.bottom;
        }, {text:needle, linePrefix:`记录 ${paragraph+1}。`});
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(()=>requestAnimationFrame(resolve))));
        const evidence = await editor.evaluate(el => {
            const sel = window.getSelection(), line = sel.anchorNode.parentElement.closest('.cm-line');
            const box = sel.getRangeAt(0).getBoundingClientRect(), viewport = el.closest('.cm-scroller').getBoundingClientRect();
            return {focused:document.activeElement===el, selected:sel.toString(), line:line.textContent, inView:box.top>=viewport.top && box.bottom<=viewport.bottom};
        });
        assert.deepEqual(evidence,{focused:true,selected:needle,line:paragraphs[paragraph],inView:true});
    }
    async function openAnnotationResult(text = 'edition') {
        await startSearch.click();
        const input = search.getByRole('searchbox');
        await input.fill(text);
        await input.press('Enter');
        await search.locator('article.knowledge-card').getByRole('button',{name:'打开',exact:true}).click();
    }
    // The annotation sidecar changed without changing the note's source digest.
    thread.sourceLocation = {from:0,to:6};
    // Search identifies the actual reply record, whose body may differ from its root.
    await openAnnotationResult('revised');
    await search.waitFor({state:'hidden'});
    await page.waitForFunction(()=>document.activeElement?.getAttribute('data-annotation-id')==='reply');
    assert.equal(await page.locator('[data-annotation-id="reply"]').innerText(),reply.body);
    // A projection refresh can replace the panel immediately after a jump.
    // Trigger the actual read without moving keyboard focus to its button.
    thread.body = 'Refreshed parent thread';
    await page.locator('.knowledge-panel .knowledge-refresh').evaluate(button => button.click());
    await card.getByText(thread.body, {exact:true}).waitFor();
    assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute('data-annotation-id')), 'reply');
    assert.equal(await page.locator('[data-annotation-id="reply"]').innerText(),reply.body);
    await editor.focus();
    assert.equal(await page.evaluate(()=>window.getSelection().toString()),'Review');
    // Text elsewhere in the thread cannot qualify an outdated hit on this reply.
    thread.body = 'Which revised edition?';
    reply.body = 'Changed reply';
    await openAnnotationResult('revised');
    await search.getByText('这处结果现在无法定位。请重新打开搜索或查询结果，再试一次。').waitFor();
    await search.getByRole('button',{name:'关闭',exact:true}).click();
    await openAnnotationResult();
    await search.waitFor({state:'hidden'});
    await page.waitForFunction(()=>document.activeElement?.getAttribute('data-annotation-id')==='review');
    await editor.focus();
    assert.equal(await page.evaluate(()=>window.getSelection().toString()),'Review');
    thread.body = 'New wording';
    await openAnnotationResult();
    await search.getByText('这处结果现在无法定位。请重新打开搜索或查询结果，再试一次。').waitFor();
    await search.getByRole('button',{name:'关闭',exact:true}).click();
    await page.getByRole('button',{name:'首页',exact:true}).click();
    await openSecondResult(); await assertHit();
    assert.ok(requests.some(r=>r.path==='/api/data/open' && r.body.entityKey===longKey));
    // Returning to the same already-open note must supersede its saved scroll position.
    await page.keyboard.press('Control+Home');
    await openSecondResult(); await assertHit();
    await page.locator('.read-edit-shortcut').click();
    await page.locator('.mode-read').waitFor();
    const searchesBefore = requests.filter(r=>r.path==='/api/knowledge/search').length;
    refreshedFirstSnippet = true;
    holdSearch = new Promise(resolve => {unblockSearch=resolve;});
    const reopening = page.waitForRequest(request=>new URL(request.url()).pathname==='/api/knowledge/search');
    await page.keyboard.press('Control+Shift+f');
    await search.waitFor();
    await reopening;
    assert.equal(await search.getByRole('searchbox').inputValue(),needle);
    assert.equal(await search.locator('article.knowledge-card').count(),0);
    holdSearch = null; unblockSearch();
    await search.getByText('重新核对的片段', {exact: false}).waitFor();
    assert.equal(await result.getAttribute('aria-current'),'true');
    assert.equal(await result.getByRole('button',{name:'打开',exact:true}).evaluate(button=>button===document.activeElement),true);
    await result.getByRole('button',{name:'打开',exact:true}).click();
    await search.waitFor({state:'hidden'});
    await page.locator('.mode-read').waitFor();
    assert.equal(await editor.count(),0);
    await page.keyboard.press('Control+Shift+f');
    await result.getByRole('button',{name:'编辑此处',exact:true}).click();
    await assertHit();
    async function stepLibraryHit(action) {
        await page.keyboard.press('Control+Shift+p');
        await page.locator(`dialog.everyday-dialog [data-action="${action}-library-hit"]`).click();
    }
    await stepLibraryHit('previous');
    await assertHit(3);
    const firstEdit = '首次校订已完成';
    const expectedSource = paragraphs.map((part,i)=>i===3 ? part.replace(needle,firstEdit) : part).join('\n\n');
    const changedDraft = page.waitForRequest(req=>new URL(req.url()).pathname==='/api/draft' && req.postDataJSON()?.source===expectedSource);
    await page.keyboard.insertText(firstEdit);
    await changedDraft;
    await stepLibraryHit('next');
    await assertHit();
    assert.equal(requests.filter(r=>r.path==='/api/knowledge/search').length,searchesBefore+2);
    const secondEdit = '第二次校订已完成';
    const updatedSource = paragraphs.map((part,i)=>i===3 ? part.replace(needle,firstEdit) : i===93 ? part.replace(needle,secondEdit) : part).join('\n\n');
    const updatedDraft = page.waitForRequest(req=>new URL(req.url()).pathname==='/api/draft' && req.postDataJSON()?.source===updatedSource);
    await page.keyboard.insertText(secondEdit);
    await updatedDraft;
    await page.keyboard.press('Control+Shift+f');
    await search.locator('article.knowledge-card').first().getByRole('button',{name:'打开',exact:true}).click();
    await search.getByText('这处结果现在无法定位。请重新打开搜索或查询结果，再试一次。').waitFor();
    assert.equal(await result.getAttribute('aria-current'),'true');
    changeExcerpt = true;
    const recheckedExcerpt = page.waitForResponse(response=>new URL(response.url()).pathname==='/api/knowledge/search');
    await result.getByRole('button',{name:'在搜索前的草稿中插入这段引文',exact:true}).click();
    await recheckedExcerpt;
    await search.getByText('这处结果现在无法定位。请重新打开搜索或查询结果，再试一次。').waitFor();
    await search.getByRole('button',{name:'关闭',exact:true}).click();
    assert.ok(requests.some(r=>r.path==='/api/draft' && r.body.source===updatedSource));
    assert.ok(!requests.some(r=>r.path==='/api/draft' && typeof r.body.source==='string' && r.body.source.includes('#quote[')));
    assert.ok(requests.every(r=>r.path!=='/api/save'));
    async function openLibrary(path) {
        await page.locator('.library-button').click();
        const dialog = page.locator('dialog:modal');
        await dialog.locator('input[required]').fill(path);
        await dialog.getByRole('button',{name:'打开',exact:true}).click();
        await dialog.waitFor({state:'hidden'});
    }
    const diagnostics = page.locator('.toast-with-details');
    for (const attempt of ['first', 'second', 'third']) {
        const code = `unavailable-${attempt}`;
        await openLibrary(`/${code}`);
        const latest = diagnostics.filter({hasText:code});
        await latest.waitFor();
        assert.equal(await diagnostics.count(),1);
        assert.equal(await latest.getByText('没能打开资料库。请检查所选文件夹是否正确，然后重试。',{exact:true}).isVisible(),true);
        assert.equal(await latest.locator('pre').isVisible(),false);
        await latest.locator('summary').click();
        assert.match(await latest.locator('pre').innerText(),new RegExp(code));
    }
    await openLibrary(otherInventory.root);
    await page.locator('.library-button').filter({hasText:'other-library'}).waitFor();
    assert.equal(await diagnostics.count(),0);
    assert.deepEqual(errors,[]);
    console.log('PASS: Library search restores its query and focus, keeps reading until an explicit Edit action, follows an untouched match through a Draft edit, and rejects stale hit, reply and quotation evidence. Home preserves Capture drafts, review ownership during delayed delivery, and read-only checkpoint copies.');
} finally { await browser?.close(); await server.close(); }
