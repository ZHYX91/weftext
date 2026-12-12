// Exercise the production local reader and document owners with delayed Core
// responses. Synthetic documents and compiler products do not claim native
// desktop, filesystem or real-user-data acceptance.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createServer } from '../app/node_modules/vite/dist/node/index.js';
import { chromium } from './_browser_runtime.mjs';
import { workspaceCommand } from './_workspace_browser.mjs';

const root = fileURLToPath(new URL('../app/', import.meta.url));
const server = await createServer({root, configFile:false, server:{host:'127.0.0.1',port:0,hmr:false}});
let browser;
const deferred = () => {
    let resolve;
    const promise = new Promise(done => { resolve = done; });
    return {promise, resolve};
};
const digest = value => createHash('sha256').update(value).digest('hex');
function onePagePdf() {
    let pdf = '%PDF-1.4\n';
    const offsets = [
        '<< /Type /Catalog /Pages 2 0 R >>',
        '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
        '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 120 180] /Resources <<>> >>',
    ].map((body, index) => {
        const offset = pdf.length;
        pdf += (index + 1) + ' 0 obj\n' + body + '\nendobj\n';
        return String(offset).padStart(10, '0') + ' 00000 n \n';
    });
    return Buffer.from(pdf + 'xref\n0 4\n0000000000 65535 f \n' + offsets.join('') +
        'trailer\n<< /Size 4 /Root 1 0 R >>\nstartxref\n' + pdf.length + '\n%%EOF\n');
}
try {
    await server.listen();
    browser = await chromium.launch({executablePath:process.env.WEFTEXT_BROWSER_EXECUTABLE,headless:true});
    const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
    async function fixture({targetDraft, mismatchRelease = false, properties = false, tree = false, linkMode, pdf, visualCaret = false, menu = false, folders = false} = {}) {
        const page = await browser.newPage({locale:'zh-CN',viewport:{width:tree ? 480 : 1100,height:760}});
        page.setDefaultTimeout(10000);
        await page.addInitScript(mode => {
            localStorage.setItem('weftext-view',mode);
            window.linkScrolls = [];
            const scroll = Element.prototype.scrollIntoView;
            Element.prototype.scrollIntoView = function(...args) {
                if (this.id === 'native-target' || this.id === 'native-中文') window.linkScrolls.push(this.dataset.documentNodeKey);
                return scroll.apply(this,args);
            };
        }, linkMode ?? (tree ? 'source' : properties || visualCaret ? 'write' : 'read'));
        const errors = [], requests = [], sessions = new Map(), gates = [];
        page.on('pageerror',error=>errors.push(error.message));
        let sequence = 0, recoveredTarget = false;
        const document = (name, sessionId = `${name}-${++sequence}`) => {
            const source = `Document ${name}.` + (linkMode && name==='A' ? '\n\n#link("../B/B.typ")[速记]' : '');
            const doc = {sessionId,viewInputId:`input-${sessionId}`,path:`/fixture/${name}/${name}.typ`,root:'/fixture',
                workspaceId:'library',nodeId:name,kind:'managed',source,baseId:digest(source)};
            if (name === 'B' && targetDraft && !recoveredTarget) {
                doc.recoveredDraft = targetDraft;
                recoveredTarget = true;
            }
            sessions.set(sessionId,doc);
            return doc;
        };
        const initial = document('A','original-A');
        const paragraph = {from:0,to:initial.source.length,utf16From:0,utf16To:initial.source.length,raw:initial.source,writable:true};
        const start = initial.source.indexOf('速记');
        const linkRange = source => {
            const raw = source.slice(start,-1);
            return {from:start,to:start+Buffer.byteLength(raw),utf16From:start,utf16To:start+raw.length,raw,writable:true};
        };
        const material = 'weftext-resource://library/pdf';
        const pdfBytes = pdf ? onePagePdf() : null;
        const inventory = {root:'/fixture',workspaceId:'library',status:'ready',complete:true,entries:[],warnings:[]};
        if (tree) inventory.entries = ['A','B','C','Missing'].map(name=>({
            path:`/fixture/${name}/${name}.typ`,relativePath:`${name}/${name}.typ`,parentPath:`/fixture/${name}`,name:name+'.typ',
            kind:name==='A'?'node':'file',identityStatus:name==='A'?'admitted':'ordinary',nodeId:name==='A'?name:undefined,
        }));
        if (menu==='single') Object.assign(inventory.entries.find(entry=>entry.name==='B.typ'),{kind:'node',identityStatus:'admitted',nodeId:'B'});
        if (menu==='multiple') for (const entry of inventory.entries.filter(entry=>['B.typ','C.typ'].includes(entry.name))) {
            Object.assign(entry,{parentPath:'/fixture',relativePath:entry.name,path:'/fixture/'+entry.name});
        }
        if (tree) for (const name of ['中文','其他']) inventory.entries.push({
            path:'/fixture/'+name, relativePath:name, parentPath:'/fixture', name, kind:'directory', identityStatus:'ordinary',
        });
        if (folders) for (const name of ['A','B']) {
            const folder = '/fixture/'+name;
            inventory.entries.push(
                {path:folder,relativePath:name,parentPath:inventory.root,name,kind:'directory',identityStatus:'ordinary'},
                {path:folder+'/now中',relativePath:name+'/now中',parentPath:folder,name:'now中',kind:'directory',identityStatus:'ordinary'},
            );
        }
        const fieldFor = name => ({id:`fixture/property-${name.toLowerCase()}`,key:`Property ${name}`,shape:{kind:'scalar',semantic:'text'},nullable:false});
        const propertyFields = ['A','B'].map(fieldFor);
        const schema = {
            fields:propertyFields,definitions:{},aliases:{},
            types:propertyFields.map(field=>({id:`${field.id}-owner`,fields:[{id:field.id,required:true}],requires:[],conflicts:[]})),
        };
        const schemaRead = {schema,source:JSON.stringify(schema),revision:'fixture-schema',builtinDefault:false,canInstall:false};
        const absent = {status:'absent',text:null,range:null,construct:null,encoding:null};
        const text = (key,value) => ({key,kind:'text',tag:null,text:value,children:[],attrs:{},origin:null,writable:false});
        const node = (key,tag,children,attrs={}) => ({key,kind:'element',tag,text:null,children,attrs,origin:null,writable:false});
        const projection = (name, source) => node(`${name}-root`,'div',[
            node(`${name}-title`,'h1',[text(`${name}-title-text`,`Document ${name}`)]),
            ...(visualCaret && name==='A' ? [node('body','p',[{
                ...text('body-text',initial.source),writable:true,origin:{...paragraph,path:initial.path,syntaxKind:'text',isMain:true},
            }])] : []),
            ...(linkMode && name==='A' ? [node('link-paragraph','p',[
                node('local-link','a',[node('link-body','span',[{
                    ...text('link-text',linkRange(source).raw),writable:true,origin:{...linkRange(source),path:initial.path,syntaxKind:'text',isMain:true},
                }])],{href:'../B/B.typ'}),
            ])] : []),
            ...(source === targetDraft ? [node(`${name}-draft`,'p',[text(`${name}-draft-text`,source)])] : []),
            ...[['native-note','Native B'],['path-note','Path B'],['native-fast','Native C'],['external','External'],['#target','Local target'],
                ['#%E4%B8%AD%E6%96%87','Encoded anchor'],
                ['managed#%2574arget','Literal percent'],['B.typ#%74arget','Encoded file'],
                ...(pdf ? [['native-pdf','Native PDF']] : []),
                ...(properties || visualCaret ? [['native-back','Native A']] : [])]
                .map(([href,label])=>node(`${name}-${href}`,'p',[node(`${name}-${label}`,'a',[text(`${name}-${label}-text`,label)],{href})])),
            ...Array.from({length:55},(_,i)=>node(`${name}-p${i}`,'p',[text(`${name}-t${i}`,`Paragraph ${i+1} in ${name}.`)])),
            node(`${name}-target`,'p',[text(`${name}-target-text`,`${name} target`)],{id:'target'}),
            node(`${name}-zh`,'p',[text(`${name}-zh-text`,'中文')],{id:'中文'}),
        ]);
        const editorMap = (nodeId,source) => {
            const sourceHash = digest(source);
            return {sourceHash,syntaxValid:true,
                    literalRegions:visualCaret && nodeId==='A' ? [{range:paragraph,text:paragraph.raw,role:'paragraph',paragraphBreaks:[]}]
                        : linkMode && nodeId==='A' ? [{range:linkRange(source),text:linkRange(source).raw,role:'link',paragraphBreaks:[]}] : [],
                    structures:[],title:absent,subtitle:absent,bodyInsertion:null,unavailableReason:null,
                    notes:{sourceHash,syntaxValid:true,entries:[]},headingNumbering:{sourceHash,settings:null,editable:true,frozenEndnotesRequired:false,reason:null},bodyBlocks:[]};
        };
        const resolutions = {
            '../B/B.typ':{root:'/fixture',path:'/fixture/B/B.typ'},
            'native-note':{root:'/fixture',entityKey:'weftext-node://library/B',fragment:'target'},
            'managed#%2574arget':{root:'/fixture',entityKey:'weftext-node://library/B',fragment:'%74arget',resolution:'fragmentMissing'},
            'B.typ#%74arget':{root:'/fixture',path:'/fixture/B/B.typ',fragment:'%74arget'},
            'native-fast':{root:'/fixture',entityKey:'weftext-node://library/C'},
            'path-note':{root:'/fixture',path:'/fixture/B/B.typ',fragment:'target'},
            'external':{externalUrl:'https://example.invalid/explicit-link'},
            ...(pdf ? {'native-pdf':{root:'/fixture',resourceRef:material,ownerEntityKey:'weftext-node://library/A',
                revision:pdf.revision,fragment:'page=1',resourceFragment:{status:'found',pageIndex:0}}} : {}),
            ...(properties || visualCaret ? {'native-back':{root:'/fixture',entityKey:'weftext-node://library/A',fragment:'target'}} : {}),
        };
        await page.route('**/api/**',async route=>{
            const path = new URL(route.request().url()).pathname, body = route.request().postDataJSON() ?? {};
            const request = {path,body}; requests.push(request);
            if (pdfBytes && path === '/api/resources/read')
                return route.fulfill({contentType:'application/pdf',body:pdfBytes});
            const current = sessions.get(body.sessionId) ?? initial;
            const source = body.source ?? current.source, sourceHash = digest(source);
            let value;
            if (path === '/api/edit' && tree && linkMode==='write') {
                const {from,to,utf16From,utf16To,raw} = linkRange(source);
                assert.deepEqual(body.intent.range,linkRange(source));
                const insert = body.intent.text, next = source.slice(0,utf16From)+insert+']';
                value = {source:next,sourceHash:digest(next),map:editorMap('A',next),
                    selection:{from:next.length-1,to:next.length-1},patches:[{from,to,utf16From,utf16To,expected:raw,insert}]};
            }
            else if (path === '/api/data/open') value = document(body.entityKey.split('/').at(-1));
            else if (path === '/api/open' && body.path?.endsWith('/Missing.typ')) value = undefined;
            else if (path === '/api/open') value = body.sessionId ? sessions.get(body.sessionId) : document(body.path.split('/').at(-1).replace(/\.typ$/,''));
            else if (properties && path === '/api/data/project') {
                const field = fieldFor(current.nodeId), type = `${field.id}-owner`;
                const fieldValue = source.includes('\n') ? source.split('\n').at(-1) : `${current.nodeId} stored property`;
                value = {serial:body.serial,sourceHash,schemaRevision:schemaRead.revision,schemaHash:digest(schemaRead.source),readOnly:false,
                    projection:{qualification:'qualified',id:current.nodeId,types:[type],resolvedTypes:[type],unknownFields:[],diagnostics:[],budgetExhausted:false,
                        fields:[{fieldId:field.id,key:field.key,cell:{state:'value',value:{kind:'text',value:fieldValue}},sourceRange:null,raw:null,writable:true,required:true,unbound:[]}]}};
            } else if (properties && path === '/api/data/edit' && current.nodeId === 'B' && body.key === fieldFor('B').key) {
                value = {from:source.length,to:source.length,text:`\n${body.value.value}`};
            }
            else value = {
                '/api/bootstrap':{inventory,initialDocument:initial,recoveries:[]},
                '/api/library/open':inventory,
                '/api/link/resolve':resolutions[body.target],
                '/api/session/release':{sessionId:mismatchRelease ? 'unrelated-release' : body.sessionId,released:true},
                '/api/render':{ok:true,html:'',tree:projection(current.nodeId,source),diagnostics:[],dependencies:[],fontFamilies:[],serial:body.serial,source,
                    sourceInfo:{syntaxValid:true,identityStatus:'accepted',types:[],headings:[],links:[],syntaxTokens:[]}},
                '/api/editor-map':{...editorMap(current.nodeId,source),serial:body.serial},
                '/api/query/embedded/discover':{serial:body.serial,source,sourceHash,syntaxValid:true,occurrences:[]},
                '/api/knowledge/read':{annotations:[],annotationStatus:'valid',warnings:[],errors:[]},
                '/api/navigation/tags':{baseId:'tags',complete:true,tags:[]},
                '/api/draft':{ok:true,inputRevision:body.inputRevision,evidence:'savedView'},
                ...(pdf && pdfBytes ? {
                    '/api/resources/list':{warnings:[],resources:[{resource:material,resourceId:'pdf',nodeId:'A',
                        revision:pdf.revision,name:'Material.pdf',bytes:pdfBytes.length,contentType:'application/pdf',
                        annotationReady:true,currentness:'accepted',metadata:{kind:'pdf',
                            pages:[{width:120,height:180,rotation:0,extractionId:null,extractedScalars:null}]}}]},
                    '/api/knowledge/resource-citations':{complete:true,hits:[{entityKey:'weftext-node://library/B',
                        sourceHash:digest('Document B.'),from:0,to:10,label:'Citation Note',excerpt:'Document B',
                        location:{pageIndex:0}}]},
                } : {}),
                ...(properties ? {'/api/data/schema':schemaRead,'/api/data/references':{nodes:[],complete:true,diagnostics:[]}} : {}),
            }[path];
            const gate = gates.find(gate=>!gate.used && gate.matches(request));
            if (gate) { gate.used = true; gate.entered.resolve({request,value}); await gate.release.promise; }
            return route.fulfill(value === undefined ? {status:404,json:{}} : {json:value});
        });
        await page.goto(origin);
        if (tree && !linkMode) await page.locator('.mode-source .cm-content').waitFor();
        else await page.locator('.flow-document').getByRole('heading',{name:'Document A',exact:true}).waitFor();
        const hold = matches => {
            const gate = {matches,entered:deferred(),release:deferred(),used:false}; gates.push(gate);
            return gate;
        };
        const idle = async () => {
            await page.waitForFunction(async () => (await import('/src/native-api-gate.ts')).nativeApiIdle());
            await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
        };
        const click = label => page.locator('.flow-document').getByRole('link',{name:label,exact:true}).click();
        const visible = name => page.locator('.flow-document').getByRole('heading',{name:`Document ${name}`,exact:true}).waitFor();
        const home = async () => { await page.getByRole('button',{name:'首页',exact:true}).click(); await page.locator('.welcome').waitFor(); };
        const backToA = async () => { await page.locator('.document-tab').filter({hasText:'A.typ'}).click(); await visible('A'); };
        const finish = async (expectedEdits = []) => {
            for (const gate of gates) gate.release.resolve();
            await idle();
            assert.deepEqual(errors,[]);
            assert.equal(requests.some(request=>request.path === '/api/save'),false,'navigation must not save author content');
            assert.deepEqual(requests.filter(r=>r.path==='/api/edit').map(r=>[r.body.sessionId,r.body.intent.kind,r.body.intent.text]),expectedEdits);
            await page.close();
        };
        return {page,requests,hold,idle,click,visible,home,backToA,finish};
    }

    // A newer sidebar edit owns the filter and keyboard, but not the pending tab.
    for (const view of ['files','nodes','follow']) {
        const nodes = view!=='files', folders = view==='follow';
        const f = await fixture({tree:true,folders});
        const {page} = f;
        await page.setViewportSize({width:1280,height:760});
        const editor = page.locator('.mode-source .cm-content');
        const tab = name => page.locator('.document-tab').filter({hasText:name+'.typ'}).click();
        const search = page.locator(nodes ? '.node-browser-filter' : '#library-search');
        const marker = page.locator('.node-contents [data-entry-path$="/now中"]');
        await page.locator('.tree-row').filter({hasText:'B.typ'}).click();
        await editor.filter({hasText:'Document B.'}).waitFor();
        if (nodes) await page.locator('[data-dock-tab="nodes"]').click();
        else await search.fill('old');
        for (const composing of [false,true]) {
            await tab('A'); await f.idle();
            if (folders) assert.equal(await marker.getAttribute('data-entry-path'),'/fixture/A/now中');
            assert.equal(await search.inputValue(),folders && composing ? 'now' : '');
            assert.ok(await editor.evaluate(el=>document.activeElement===el));
            if (folders && composing) await search.clear();
            const gate = f.hold(({path,body})=>composing ? path==='/api/library/open' : path==='/api/open' && body.sessionId?.startsWith('B-'));
            await tab('B'); await gate.entered.promise;
            await search.focus();
            const original = await search.elementHandle();
            const ime = await page.context().newCDPSession(page);
            if (composing) await ime.send('Input.imeSetComposition',{text:'zhong',selectionStart:5,selectionEnd:5});
            else await page.keyboard.insertText('now');
            gate.release.resolve(); await f.idle();
            await editor.filter({hasText:'Document B.'}).waitFor();
            assert.equal(await search.inputValue(),composing?'zhong':'now');
            assert.ok(await search.evaluate((el,first)=>el===first && document.activeElement===el,original));
            if (folders && composing) assert.equal(await marker.getAttribute('data-entry-path'),'/fixture/A/now中');
            if (composing) await ime.send('Input.insertText',{text:'中'});
            await ime.detach();
            if (folders) assert.equal(await marker.getAttribute('data-entry-path'),'/fixture/B/now中');
            assert.ok(await search.evaluate((el,first)=>el===first && document.activeElement===el,original));
            await page.keyboard.press('ArrowLeft');
            await page.keyboard.press('ArrowRight');
            await page.keyboard.type('x');
            assert.equal(await search.inputValue(),composing?'中x':'nowx');
            if (folders) assert.equal(await marker.count(),0);
            assert.equal(await editor.innerText(),'Document B.');
            await page.keyboard.press('Control+z');
            assert.equal(await search.inputValue(),composing?'中':'now');
            if (folders) assert.equal(await marker.getAttribute('data-entry-path'),'/fixture/B/now中');
            await page.keyboard.press('Control+z');
            assert.equal(await search.inputValue(),'');
        }
        if (folders) {
            // Reopening the same path can resolve to a different library.
            await page.locator('[data-dock-tab="files"]').click();
            await page.locator('.library-button').click();
            const path = page.locator('dialog .text-input');
            await path.fill('/fixture');
            const gate = f.hold(r=>r.path==='/api/library/open');
            await path.press('Enter');
            const {value} = await gate.entered.promise;
            value.workspaceId = 'replacement';
            await page.locator('[data-dock-tab="nodes"]').click();
            await search.fill('private filter');
            const old = await search.elementHandle();
            gate.release.resolve(); await f.idle();
            assert.ok(await old.evaluate(el=>!el.isConnected));
            if (!await search.isVisible()) await page.locator('[data-dock-tab="nodes"]').click();
            assert.equal(await search.inputValue(),'');
            await search.press('Control+z');
            assert.equal(await search.inputValue(),'');
        }
        await f.finish();
    }

    // Superseding the first open cancels the menu continuation and remaining rows.
    for (const multiple of [false,true]) {
        const f = await fixture({tree:true,menu:multiple?'multiple':'single'});
        const {page} = f;
        await page.setViewportSize({width:1280,height:760});
        const editor = page.locator('.mode-source .cm-content');
        const gate = f.hold(({path,body})=>multiple ? path==='/api/open' && body.path?.endsWith('B.typ') :
            path==='/api/data/open' && body.entityKey.endsWith('/B'));
        if (multiple) {
            await page.locator('[data-dock-tab="nodes"]').click();
            const rows = page.locator('.node-contents [data-entry-path$=".typ"]');
            await rows.nth(0).locator('input[type=checkbox]').check();
            await rows.nth(1).locator('input[type=checkbox]').check();
            await rows.first().click({button:'right'});
        } else await page.locator('.tree-row').filter({hasText:'B.typ'}).click({button:'right'});
        const command = page.locator(multiple ? '[data-action="node-open"]' : '[data-action="node-operations"]');
        await command.click();
        const {value} = await gate.entered.promise;
        await editor.press('Control+End');
        await page.keyboard.type('keep');
        gate.release.resolve(); await f.idle();
        assert.equal(await editor.innerText(),'Document A.keep');
        assert.equal(await page.locator('.document-tab').count(),1);
        assert.ok(await page.locator('.knowledge-tabs').isHidden());
        assert.ok(f.requests.some(r=>r.path==='/api/session/release' && r.body.sessionId===value.sessionId));
        assert.ok(!f.requests.some(r=>r.path==='/api/open' && r.body.path?.endsWith('C.typ')));
        if (!multiple) {
            await page.locator('.tree-row').filter({hasText:'B.typ'}).click({button:'right'});
            await command.click();
            await page.locator('.knowledge-tabs [aria-selected="true"]').filter({hasText:'文件'}).waitFor();
            assert.equal(await editor.innerText(),'Document B.');
        }
        await f.finish();
    }

    // The returning tab is already interactive while its projection is in flight.
    {
        const f = await fixture({visualCaret:true});
        const {page} = f;
        await page.setViewportSize({width:1280,height:760});
        const paragraph = page.locator('.mode-write [data-node-key="body-text"]');
        const search = page.locator('#library-search');
        for (const path of ['/api/data/open','/api/open']) {
            await paragraph.press('Home');
            await paragraph.press('ArrowRight');
            await f.click('Native B');
            await f.visible('B'); await f.idle();
            const open = f.hold(r=>r.path===path && (r.body.entityKey==='weftext-node://library/A' || r.body.sessionId==='original-A'));
            await f.click('Native A');
            await open.entered.promise;
            await search.fill('now');
            open.release.resolve();
            await paragraph.waitFor(); await f.idle();
            assert.ok(await search.evaluate(el=>document.activeElement===el),'visual return after '+path+' must yield to a newer filter');
            await page.keyboard.type('x');
            assert.equal(await search.inputValue(),'nowx');
            assert.equal(await paragraph.inputValue(),'Document A.');
            await search.clear();
        }
        for (const action of ['untouched','search','composition','blur']) {
            await paragraph.press('Home');
            await paragraph.press('ArrowRight');
            await f.click('Native B');
            await f.visible('B'); await f.idle();
            const render = f.hold(r=>r.path==='/api/render' && r.body.sessionId==='original-A');
            const requested = page.waitForRequest(r=>new URL(r.url()).pathname==='/api/render' && r.postDataJSON().sessionId==='original-A');
            await page.locator('.document-tab').filter({hasText:'A.typ'}).click();
            await requested;
            if (action === 'search') await search.fill('find');
            if (action === 'blur') {
                await search.focus();
                await search.blur();
            }
            if (action === 'composition') {
                await search.focus();
                await search.dispatchEvent('compositionstart');
            }
            render.release.resolve();
            await paragraph.waitFor(); await f.idle();
            if (action === 'untouched') {
                assert.deepEqual(await paragraph.evaluate(el=>[document.activeElement===el,el.selectionStart,el.selectionEnd]),[true,1,1]);
            } else if (action === 'blur') {
                assert.ok(await page.evaluate(()=>document.activeElement===document.body));
            } else {
                assert.ok(await search.evaluate(el=>document.activeElement===el),'a late visual projection must preserve '+action+' focus');
                if (action === 'composition') await search.dispatchEvent('compositionend');
                await page.keyboard.type('Z');
                assert.equal(await search.inputValue(),action === 'search' ? 'findZ' : 'Z');
                await search.clear();
            }
            assert.equal(await paragraph.inputValue(),'Document A.');
        }
        await f.finish();
    }

    for (const linkMode of ['write','focus','read','source']) {
        const f = await fixture({linkMode});
        const link = f.page.locator('[data-document-node-key="local-link"]');
        const requests = () => f.requests.filter(item=>item.path==='/api/link/resolve').map(item=>item.body.target);
        if (linkMode==='write' || linkMode==='focus') {
            const control = link.locator(linkMode==='write' ? 'textarea' : '.focus-text');
            await control.click();
            if (linkMode==='write') {
                assert.ok(await control.evaluate(el=>el===document.activeElement));
                await f.page.keyboard.press('Control+a');
                assert.equal(await control.evaluate(el=>el.value.slice(el.selectionStart,el.selectionEnd)),'速记');
            } else await f.page.locator('.focus-source .cm-content').waitFor();
            await f.idle();
            assert.deepEqual(requests(),[]);
            await link.getByRole('button',{name:'打开 ../B/B.typ',exact:true}).press('Enter');
        } else {
            await link.getByText('速记',{exact:true}).click();
        }
        await f.visible('B');
        assert.deepEqual(requests(),['../B/B.typ']);
        await f.finish();
    }

    // Closing the last view from the ribbon releases the editor. Explicitly
    // opening an empty side is still useful as a drop target.
    {
        const f = await fixture({tree:true,properties:true});
        const {page} = f;
        const editor = page.locator('.mode-source .cm-content');
        const right = page.locator('.workspace-dock-right');
        const toggle = page.locator('[data-toggle-side="right"]');
        const properties = await workspaceCommand(page,'knowledge','属性');
        await right.getByRole('textbox',{name:'Property A',exact:true}).waitFor();
        assert.ok(await editor.evaluate(el=>!!el.closest('[inert]')));
        await properties.click();
        await f.idle();
        assert.ok(await right.isHidden(),'the last hidden property view must dismiss the drawer');
        assert.equal(await toggle.getAttribute('aria-pressed'),'false');
        assert.ok(await editor.evaluate(el=>!el.closest('[inert]')));
        await editor.click();
        await page.keyboard.type('available');
        assert.ok((await editor.innerText()).includes('available'));
        await page.locator('.workspace-ribbon [role="tab"][data-tab="view"]').click();
        await toggle.click();
        await right.locator('.workspace-dock-empty').waitFor();
        assert.ok(await editor.evaluate(el=>!!el.closest('[inert]')));
        await page.keyboard.press('Escape');
        assert.ok(await right.isHidden());
        assert.ok(await editor.evaluate(el=>!el.closest('[inert]')));
        await f.finish();
    }

    // A committed Chinese filter and its native Undo history belong to one
    // mounted input. Preedit alone must not replace the content list.
    {
        const f = await fixture({tree:true});
        const {page} = f;
        await page.locator('.header-sidebar-toggle').press('Enter');
        await page.locator('[data-dock-tab="nodes"]').click();
        const filter = page.locator('.node-browser-filter');
        const rows = page.locator('.node-contents [data-entry-path]');
        await filter.focus();
        const original = await filter.elementHandle();
        const check = async (value,names) => {
            assert.equal(await filter.inputValue(),value);
            assert.ok(await filter.evaluate((el,first)=>el===first && el===document.activeElement,original));
            assert.deepEqual(await rows.evaluateAll(elements=>elements.map(e=>e.dataset.entryPath).sort()),names);
        };
        const all = ['/fixture/中文','/fixture/其他'];
        await check('',all);
        const ime = await page.context().newCDPSession(page);
        await ime.send('Input.imeSetComposition',{text:'zhong',selectionStart:5,selectionEnd:5});
        await check('zhong',all);
        await ime.send('Input.insertText',{text:'中'});
        await ime.detach();
        await check('中',['/fixture/中文']);
        await page.keyboard.press('Control+z');
        await check('',all);
        await page.keyboard.press('Control+y');
        await check('中',['/fixture/中文']);
        await page.keyboard.type('x');
        await check('中x',[]);
        await page.keyboard.press('Control+z');
        await check('中',['/fixture/中文']);
        await f.finish();
    }

    // Wait for the initiating edit before resolving a link. Accept its own
    // writeback, but a later edit (even changed back) retires the navigation.
    for (const phase of ['normal','edit','resolve']) {
        const f = await fixture({tree:true,linkMode:'write'});
        const {page} = f;
        const input = page.locator('[data-node-key="link-text"]');
        const edit = f.hold(r=>r.path==='/api/edit');
        const link = f.hold(r=>r.path==='/api/link/resolve');
        const aba = async () => {
            await input.click();
            await page.keyboard.press('End');
            await page.keyboard.insertText('乙');
            await page.keyboard.press('Backspace');
            assert.equal(await input.inputValue(),'速记甲');
        };
        await input.click();
        await page.keyboard.press('End');
        await page.keyboard.insertText('甲');
        await edit.entered.promise;
        await page.getByRole('button',{name:'打开 ../B/B.typ',exact:true}).click();
        assert.equal(f.requests.some(r=>r.path==='/api/link/resolve'),false);
        if (phase==='edit') await aba();
        edit.release.resolve();
        if (phase!=='edit') {
            await link.entered.promise;
            if (phase==='resolve') await aba();
        }
        link.release.resolve();
        await f.idle();
        if (phase==='normal') {
            await f.visible('B');
            await f.backToA();
        } else {
            assert.equal(f.requests.filter(r=>r.path==='/api/link/resolve').length,phase==='edit' ? 0 : 1);
            assert.equal(f.requests.some(r=>r.path==='/api/open'),false);
            assert.equal(await page.locator('.document-tab').count(),1);
        }
        await input.waitFor();
        assert.equal(await input.inputValue(),'速记甲');
        await f.finish([['original-A','replaceLiteral','速记甲']]);
    }

    // A source edit followed by undo also retires an outstanding resolution.
    {
        const f = await fixture({linkMode:'source'});
        const {page} = f;
        const link = f.hold(r=>r.path==='/api/link/resolve');
        await f.click('Native B');
        await link.entered.promise;
        const editor = page.locator('.mode-source .cm-content');
        const original = await editor.innerText();
        await editor.click();
        await page.keyboard.insertText('乙');
        assert.notEqual(await editor.innerText(),original);
        await page.keyboard.press('Control+z');
        assert.equal(await editor.innerText(),original);
        link.release.resolve();
        await f.idle();
        assert.equal(f.requests.some(r=>r.path==='/api/data/open'),false);
        assert.equal(await page.locator('.document-tab').count(),1);
        await f.finish();
    }

    // Failed and late opens leave the active visual producer mounted.
    {
        const f = await fixture({tree:true,linkMode:'write'});
        const {page} = f;
        const input = page.locator('.mode-write [data-node-key="link-text"]');
        const drawer = page.locator('.workspace-dock-left');
        const open = async name => {
            await page.locator('.header-sidebar-toggle').press('Enter');
            await drawer.locator('.tree-row').filter({hasText:name+'.typ'}).press('Enter');
        };
        const edits = [];
        let label = '速记';
        const append = async (suffix, release) => {
            assert.ok(await input.isEditable(),'the original writer must remain editable');
            label += suffix;
            edits.push(['original-A','replaceLiteral',label]);
            const rendered = page.waitForRequest(r=>new URL(r.url()).pathname==='/api/render' &&
                r.postDataJSON().source.endsWith('['+label+']'));
            await input.click();
            await page.keyboard.press('End');
            await page.keyboard.insertText(suffix);
            release?.();
            await rendered;
            await f.idle();
            assert.equal(await input.inputValue(),label);
        };
        const failed = page.waitForResponse(r=>new URL(r.url()).pathname==='/api/open' && r.status()===404);
        await open('Missing');
        await failed;
        await page.keyboard.press('Escape');
        await append('甲');
        for (const [path,suffix] of [['/api/draft','乙'],['/api/open','丙']]) {
            const late = f.hold(r=>r.path===path);
            await open('B');
            const {value} = await late.entered.promise;
            await page.keyboard.press('Escape');
            await append(suffix, late.release.resolve);
            assert.equal(await page.locator('.document-tab').count(),1);
            if (path==='/api/open')
                assert.ok(f.requests.some(r=>r.path==='/api/session/release' && r.body.sessionId===value.sessionId));
        }
        await open('A');
        await drawer.waitFor({state:'hidden'});
        await append('丁');
        await open('B');
        await f.visible('B');
        await f.backToA();
        await input.waitFor();
        assert.equal(await input.inputValue(),label);
        await append('戊');
        await f.finish(edits);
    }

    // Keyboard navigation publishes only after the drawer has stopped
    // blocking the editor. A rejected or superseded open leaves the tree alone.
    {
        const f = await fixture({tree:true,properties:true});
        const {page} = f;
        const menu = page.locator('.header-sidebar-toggle');
        const drawer = page.locator('.workspace-dock-left');
        const row = name => drawer.locator('.tree-row').filter({hasText:name+'.typ'});
        const editor = page.locator('.mode-source .cm-content');
        const enter = async name => {
            if (await drawer.isHidden()) await menu.press('Enter');
            await row(name).press('Enter');
        };
        const opened = async name => {
            await enter(name);
            await drawer.waitFor({state:'hidden'});
            await f.idle();
            assert.ok(await editor.evaluate(e=>document.activeElement===e),name+' must receive focus after drawer dismissal');
            assert.ok((await editor.innerText()).includes('Document '+name+'.'));
        };
        await opened('B');
        await opened('A');
        const late = f.hold(({path,body})=>path==='/api/open' && body.path?.endsWith('/C.typ'));
        await enter('C');
        await late.entered.promise;
        const failed = page.waitForResponse(response=>response.status()===404 && new URL(response.url()).pathname==='/api/open');
        await enter('Missing');
        await failed;
        assert.ok(await row('Missing').evaluate(el=>document.activeElement===el));
        late.release.resolve();
        await f.idle();
        assert.ok(await drawer.isVisible());
        assert.ok(await row('Missing').evaluate(el=>document.activeElement===el));
        await opened('B');
        await page.keyboard.type('direct');
        assert.ok((await editor.innerText()).includes('direct'));
        assert.equal(await page.locator('.document-tab').count(),2);
        const edited = await editor.innerText();
        await workspaceCommand(page,'view','可视编辑');
        await page.locator('.mode-write').waitFor();
        await page.evaluate(()=>{
            window.historyShortcuts=[];
            window.addEventListener('keydown',event=>{
                if (event.ctrlKey && ['z','y'].includes(event.key.toLowerCase()))
                    window.historyShortcuts.push(event.defaultPrevented);
            });
        });
        await menu.press('Enter');
        await page.keyboard.press('Control+z');
        const filter = drawer.locator('#library-search');
        await filter.focus();
        const ime = await page.context().newCDPSession(page);
        await ime.send('Input.imeSetComposition',{text:'zhong',selectionStart:5,selectionEnd:5});
        await ime.send('Input.insertText',{text:'中'});
        await ime.detach();
        assert.equal(await filter.inputValue(),'中');
        await page.keyboard.press('Control+z');
        assert.equal(await filter.inputValue(),'');
        await page.keyboard.press('Control+y');
        assert.equal(await filter.inputValue(),'中');
        await page.keyboard.press('Escape');
        await drawer.waitFor({state:'hidden'});
        const right = page.locator('.workspace-dock-right');
        await workspaceCommand(page,'knowledge','属性');
        await right.waitFor();
        await page.keyboard.press('Control+z');
        const input = right.getByRole('textbox',{name:'Property B',exact:true});
        await input.focus();
        const originalValue = await input.inputValue();
        await page.keyboard.press('End');
        await page.keyboard.type('x');
        await page.keyboard.press('Control+z');
        assert.equal(await input.inputValue(),originalValue);
        await page.keyboard.press('Control+y');
        assert.equal(await input.inputValue(),originalValue+'x');
        const undo = page.waitForRequest(request=>new URL(request.url()).pathname==='/api/render' &&
            request.postDataJSON().source==='Document B.');
        await workspaceCommand(page,'home','撤销');
        await undo;
        await right.locator('.inspector-overlay-close').focus();
        await page.keyboard.press('Control+y');
        await page.keyboard.press('Control+Shift+z');
        assert.deepEqual(await page.evaluate(()=>window.historyShortcuts),Array(8).fill(false));
        const redo = page.waitForRequest(request=>new URL(request.url()).pathname==='/api/render' &&
            request.postDataJSON().source===edited);
        await workspaceCommand(page,'home','重做');
        await redo;
        await right.locator('.inspector-overlay-close').click();
        await workspaceCommand(page,'view','源码');
        await editor.waitFor();
        assert.equal(await editor.innerText(),edited);
        await f.finish();
    }

    // Leaving and returning to the same object must retire the old activation.
    for (const label of ['Native B','Path B','External']) {
        const f = await fixture(), gate = f.hold(request=>request.path === '/api/link/resolve');
        await f.click(label); await gate.entered.promise;
        await f.home(); await f.backToA();
        gate.release.resolve(); await f.idle();
        await f.visible('A');
        assert.equal(await f.page.locator('dialog[open]').count(),0,label + ' cannot open a late dialog');
        assert.equal(f.requests.some(request=>request.path === '/api/data/open' || request.path === '/api/open' && request.body.path),false,label + ' cannot open a retired target');
        await f.finish();
    }

    // A result that already allocated a native session must be released exactly.
    {
        const f = await fixture(), gate = f.hold(request=>request.path === '/api/data/open');
        await f.click('Native B'); const original = await gate.entered.promise;
        await f.home(); gate.release.resolve(); await f.idle();
        assert.equal(await f.page.locator('.welcome').isVisible(),true);
        assert.deepEqual(f.requests.filter(request=>request.path === '/api/session/release').map(request=>request.body.sessionId),[original.value.sessionId]);
        assert.equal(await f.page.locator('.document-tab').count(),1);
        await f.finish();
    }

    // Managed results already contain the decoded label. Ordinary paths
    // still carry the raw URI fragment, even when both strings look alike.
    for (const label of ['Literal percent', 'Encoded file']) {
        const f = await fixture();
        await f.click(label); await f.visible('B'); await f.idle();
        assert.deepEqual(await f.page.evaluate(()=>window.linkScrolls), label === 'Encoded file' ? ['B-target'] : []);
        await f.finish();
    }

    // A local fragment click wins even though it does not replace the document.
    {
        const f = await fixture(), gate = f.hold(request=>request.path === '/api/link/resolve');
        await f.click('Native B'); await gate.entered.promise;
        await f.click('Local target'); gate.release.resolve(); await f.idle();
        await f.visible('A');
        assert.deepEqual(await f.page.evaluate(()=>window.linkScrolls),['A-target']);
        await f.click('Encoded anchor'); await f.idle();
        assert.deepEqual(await f.page.evaluate(()=>window.linkScrolls),['A-target','A-zh']);
        assert.equal(f.requests.some(request=>request.path === '/api/data/open'),false);
        await f.finish();
    }

    // Two requests from one reader are ordered by activation, not arrival.
    {
        const f = await fixture(), gate = f.hold(request=>request.path === '/api/link/resolve' && request.body.target === 'native-note');
        await f.click('Native B'); await gate.entered.promise;
        await f.click('Native C'); await f.visible('C');
        gate.release.resolve(); await f.idle(); await f.visible('C');
        assert.equal(f.requests.some(request=>request.path === '/api/data/open' && request.body.entityKey.endsWith('/B')),false);
        await f.finish();
    }

    // A retired path open must not apply its fragment to the newer reader, even
    // when that reader happens to contain a label with exactly the same text.
    {
        const f = await fixture(), gate = f.hold(request=>request.path === '/api/open' && request.body.path);
        await f.click('Path B'); const original = await gate.entered.promise;
        await f.click('Native C'); await f.visible('C');
        gate.release.resolve(); await f.idle(); await f.visible('C');
        assert.deepEqual(await f.page.evaluate(()=>window.linkScrolls),[]);
        assert.deepEqual(f.requests.filter(request=>request.path === '/api/session/release').map(request=>request.body.sessionId),[original.value.sessionId]);
        await f.finish();
    }

    // An open material viewer may retain a result after its registered version changes.
    {
        const pdf = {revision:'original'};
        const f = await fixture({pdf});
        await f.click('Native PDF');
        const viewer = f.page.locator('dialog[open]');
        await viewer.locator('canvas').waitFor();
        await viewer.locator('summary').filter({hasText:'引用当前位置的笔记'}).click();
        const citation = viewer.getByRole('button',{name:'Citation Note',exact:true});
        await citation.waitFor();
        const listed = f.requests.filter(request=>request.path === '/api/resources/list');
        assert.equal(listed.length,1);
        pdf.revision = 'replacement';
        await citation.click();
        await viewer.getByRole('status').getByText('资源身份或准确版本已变化，请重新解析链接。',{exact:true}).waitFor();
        await f.visible('A');
        assert.equal(await viewer.isVisible(),true);
        assert.equal(await citation.count(),0);
        assert.deepEqual(f.requests.filter(request=>request.path === '/api/resources/list').map(request=>request.body),
            [listed[0].body,listed[0].body]);
        assert.equal(f.requests.filter(request=>request.path === '/api/knowledge/resource-citations').length,1);
        await f.finish();
    }

    // Current path and stable-ID links still navigate and reveal the exact
    // accepted target, including an already open writer.
    for (const [first, second] of [['Native B','Path B'],['Path B','Native B']]) {
        const f = await fixture();
        await f.click(first); await f.visible('B'); await f.idle();
        assert.deepEqual(await f.page.evaluate(()=>window.linkScrolls),['B-target']);
        await f.backToA(); await f.page.evaluate(()=>{window.linkScrolls=[];});
        await f.click(second); await f.visible('B'); await f.idle();
        assert.deepEqual(await f.page.evaluate(()=>window.linkScrolls),['B-target']);
        assert.equal(await f.page.locator('.document-tab').count(),2,'reuse the already open target writer');
        await f.finish();
    }

    // A missing fragment belongs to one installed projection, not a future
    // document that happens to expose the same identifier.
    {
        const f = await fixture();
        const missing = f.page.locator('.toast').filter({hasText:'当前预览中没有找到这个锚点'});
        const late = f.hold(r=>r.path==='/api/render' && r.body.source==='Document B.');
        await f.click('Native B');
        const {value} = await late.entered.promise;
        assert.equal(await missing.count(),0);
        delete value.tree.children.find(child => child.attrs?.id === 'target').attrs.id;
        late.release.resolve();
        await f.visible('B'); await f.idle();
        assert.equal(await missing.count(),1);
        await f.backToA();
        await f.page.locator('.document-tab').filter({hasText:'B.typ'}).click();
        await f.visible('B'); await f.idle();
        assert.equal(await f.page.locator('#native-target').count(),1);
        assert.deepEqual(await f.page.evaluate(()=>window.linkScrolls),[]);
        assert.equal(await missing.count(),1);
        await f.finish();
    }

    for (const action of ['search','scroll','untouched']) {
        const f = await fixture();
        const {page} = f;
        await f.click('Path B'); await f.visible('B'); await f.idle();
        await f.backToA(); await f.idle();
        await page.evaluate(()=>{window.linkScrolls=[];});
        const late = f.hold(r=>r.path==='/api/session/release');
        await f.click('Native B');
        await late.entered.promise;
        await f.visible('B');
        const flow = page.locator('.flow-pane');
        const search = page.locator('#library-search');
        if (action === 'search') await search.fill('find');
        if (action === 'scroll') await flow.evaluate(el=>{el.scrollTop = 130;});
        late.release.resolve(); await f.idle();
        assert.deepEqual(await page.evaluate(()=>window.linkScrolls),action === 'untouched' ? ['B-target'] : [],action);
        if (action === 'search') assert.ok(await search.evaluate(el=>el===document.activeElement));
        if (action === 'scroll') assert.equal(await flow.evaluate(el=>el.scrollTop),130);
        await f.finish();
    }

    // A stable link reuses B's source writer while releasing a spare session.
    // Actions taken after B appears must survive that release.
    {
        const f = await fixture();
        const {page} = f;
        await f.click('Path B'); await f.visible('B'); await f.idle();
        await page.locator('.workspace-ribbon [role="tab"][data-tab="view"]').click();
        await page.getByRole('tabpanel',{name:'视图',exact:true}).getByRole('button',{name:'源码',exact:true}).click();
        const editor = page.locator('.mode-source .cm-content');
        await editor.waitFor();
        await page.locator('.preview-toggle').click();
        await page.locator('.preview-pane').waitFor({state:'detached'});
        const search = page.locator('#library-search');
        for (const width of [480,1280]) {
            await f.backToA(); await f.idle();
            await page.setViewportSize({width,height:760});
            const late = f.hold(r=>r.path==='/api/session/release');
            await f.click('Native B');
            await late.entered.promise;
            assert.ok((await editor.innerText()).includes('Document B.'));
            await page.locator('.toast').filter({hasText:'当前视图没有可用于定位片段的预览'}).first().waitFor();
            assert.ok(await editor.evaluate(e=>document.activeElement===e));
            if (width===480) await page.locator('.header-sidebar-toggle').click();
            await search.fill('now');
            late.release.resolve(); await f.idle();
            assert.ok(await search.isVisible());
            assert.ok(await search.evaluate(e=>document.activeElement===e));
            await page.keyboard.type('B');
            assert.equal(await search.inputValue(),'nowB');
            if (width===480) await page.keyboard.press('Escape');
        }
        await f.finish();
    }

    // Restoring a dock from a drawer must rebind its active consumers, once
    // even when a single resize crosses both breakpoints.
    {
        const f = await fixture({properties:true});
        const {page} = f;
        const resize = async width => {
            await page.setViewportSize({width,height:760});
            await f.idle();
        };
        const data = page.locator('#workspace-view-data');
        const property = name => data.getByRole('textbox',{name:`Property ${name}`,exact:true});
        const projects = () => f.requests.filter(item => item.path === '/api/data/project').map(item => item.body.sessionId);
        await workspaceCommand(page,'knowledge','属性');
        await property('A').waitFor();
        await f.idle();
        await resize(990);
        assert.ok(await data.isHidden());
        await f.click('Path B');
        await f.visible('B');
        await f.idle();
        const before = projects();
        const pending = f.hold(({path,body}) => path === '/api/data/project' && body.sessionId === 'B-1');
        await page.setViewportSize({width:1280,height:760});
        await data.locator('[aria-busy="true"]').first().waitFor();
        assert.equal(await data.locator('[data-field-key="Property A"]').count(),0,'old A actions survive while B is loading');
        pending.release.resolve();
        await property('B').waitFor();
        assert.equal(await property('A').count(),0);
        assert.deepEqual(projects(),[...before,'B-1']);

        const input = property('B');
        await input.focus();
        await input.dispatchEvent('compositionstart');
        await input.fill('B retained composition');
        await resize(480);
        assert.ok(await input.evaluate(el=>el===document.activeElement && !el.closest('[hidden],[inert]')));
        await resize(1280);
        assert.equal(await input.inputValue(),'B retained composition');
        await resize(480);
        await input.dispatchEvent('compositionend');
        await data.waitFor({state:'hidden'});
        assert.deepEqual(projects(),[...before,'B-1']);
        await resize(1280);
        await property('B').waitFor();
        assert.equal(await property('B').inputValue(),'B retained composition');
        assert.deepEqual(projects(),[...before,'B-1','B-1']);

        await resize(480);
        await page.reload();
        await f.visible('A');
        await f.idle();
        assert.ok(await data.isHidden());
        const cold = projects();
        await resize(1280);
        await property('A').waitFor();
        assert.equal(await property('A').inputValue(),'A stored property');
        assert.deepEqual(projects(),[...cold,'original-A']);
        await f.finish();
    }

    // A ribbon command renews its own target. The dock must also activate
    // the other groups revealed with the same drawer.
    {
        const f = await fixture({properties:true});
        const {page} = f;
        const field = name => page.locator('#workspace-view-data').getByRole('textbox',{name:`Property ${name}`,exact:true});
        await workspaceCommand(page,'knowledge','属性');
        await field('A').waitFor();
        await workspaceCommand(page,'knowledge','链接与批注');
        await page.locator('[data-dock-tab="knowledge"]').press('Shift+F10');
        await page.getByRole('menuitem',{name:'拆分到下方',exact:true}).click();
        await field('A').waitFor();
        assert.equal(await page.locator('.workspace-dock-right .workspace-dock-group:visible').count(),2);
        await page.setViewportSize({width:990,height:760});
        await page.locator('.workspace-dock-right').waitFor({state:'hidden'});
        await f.click('Path B');
        await f.visible('B');
        await f.idle();
        const openGroups = async command => {
            const start = f.requests.length;
            await workspaceCommand(page,'knowledge',command);
            await page.locator('#workspace-view-knowledge').waitFor();
            await page.locator('#workspace-view-data').waitFor();
            await f.idle();
            const requests = f.requests.slice(start);
            assert.deepEqual(requests.filter(r=>r.path==='/api/data/project').map(r=>r.body.sessionId),['B-1']);
            assert.deepEqual(requests.filter(r=>r.path==='/api/knowledge/read').map(r=>r.body.context.sessionId),['B-1']);
            await field('B').waitFor();
            assert.equal(await field('A').count(),0);
        };
        await openGroups('链接与批注');
        await page.locator('.inspector-overlay-close').click();
        await openGroups('属性');
        await workspaceCommand(page,'knowledge','属性');
        await page.locator('#workspace-view-data').waitFor({state:'hidden'});
        assert.ok(await page.locator('#workspace-view-knowledge').isVisible());
        assert.ok(await page.locator('.content').evaluate(el=>el.inert));
        await workspaceCommand(page,'knowledge','链接与批注');
        await page.locator('.workspace-dock-right').waitFor({state:'hidden'});
        assert.ok(await page.locator('.content').evaluate(el=>!el.inert));
        await f.finish();
    }

    for (const stage of ['schema','project']) {
        const f = await fixture({properties:true});
        const panel = f.page.getByRole('complementary',{name:'笔记属性',exact:true});
        const property = name => panel.getByRole('textbox',{name:`Property ${name}`,exact:true});
        const apply = name => panel.locator(`[data-field-key="Property ${name}"]`).getByRole('button',{name:'应用到草稿',exact:true});
        const waitProperty = async (name,value) => {
            await property(name).waitFor();
            await f.page.waitForFunction(({label,value}) => document.querySelector(`textarea[aria-label="${label}"]`)?.value === value,
                {label:`Property ${name}`,value});
            assert.equal(await property(name === 'A' ? 'B' : 'A').count(),0);
        };
        const project = (sessionId,action) => f.page.waitForRequest(request => new URL(request.url()).pathname === '/api/data/project'
            && request.postDataJSON()?.sessionId === sessionId).catch(cause => {
                throw new Error(`${action} did not request properties for ${sessionId}`,{cause});
            });
        await workspaceCommand(f.page,'knowledge','属性');
        await waitProperty('A','A stored property');
        await f.idle();
        await property('A').fill('A retained form proposal');
        assert.equal(await apply('A').isEnabled(),true);
        const aAction = await apply('A').elementHandle();
        const pendingA = f.hold(({path,body}) => path === `/api/data/${stage}` && (stage === 'schema' || body.sessionId === 'original-A'));
        const nextARead = f.page.waitForRequest(request => new URL(request.url()).pathname === `/api/data/${stage}`);
        await panel.getByRole('button',{name:'刷新',exact:true}).click();
        await nextARead;
        await pendingA.entered.promise;

        // The property owner is already open. Both the new writer and the
        // property request must belong to B before we let A finish.
        const pendingB = f.hold(({path,body}) => path === '/api/data/project' && body.sessionId === 'B-1');
        const readB = project('B-1','New tab');
        await f.click('Path B');
        await readB;
        await pendingB.entered.promise;
        await f.visible('B');
        assert.equal(await apply('A').count(),0,'A field action is still mounted under the active B document');
        pendingB.release.resolve();
        await waitProperty('B','B stored property');
        await property('B').fill('B exact property proposal');
        const aProjects = () => f.requests.filter(item => item.path === '/api/data/project' && item.body.sessionId === 'original-A').length;
        const beforeLateA = aProjects();
        pendingA.release.resolve();
        await f.idle();
        assert.equal(aProjects(),beforeLateA,'a retired schema read must not start an A projection');
        await waitProperty('B','B exact property proposal');
        assert.equal(await property('B').evaluate(input => document.activeElement === input),true);
        await aAction.evaluate(button => { if (button.isConnected) throw new Error('Old A action is still attached'); button.click(); });
        assert.equal(f.requests.filter(item=>item.path === '/api/data/edit').length,0);
        const editB = f.page.waitForRequest(request => new URL(request.url()).pathname === '/api/data/edit');
        await apply('B').click();
        assert.deepEqual((await editB).postDataJSON(),{sessionId:'B-1',source:'Document B.',serial:0,
            key:'Property B',path:[],value:{kind:'text',value:'B exact property proposal'}});
        await f.idle();

        // Tab switching and stable-ID reopening use independent publication
        // paths. Both must target the same original A writer and form draft.
        const tabA = project('original-A','Existing tab');
        await f.backToA();
        assert.deepEqual((await tabA).postDataJSON(),{sessionId:'original-A',source:'Document A.',serial:0});
        await waitProperty('A','A retained form proposal');
        assert.equal(await apply('A').isEnabled(),true);
        const backToB = project('B-1','Return to B');
        await f.page.locator('.document-tab').filter({hasText:'B.typ'}).click();
        await backToB;
        await f.visible('B');
        await waitProperty('B','B exact property proposal');
        const reopenA = project('original-A','Stable-ID reopen');
        await f.click('Native A');
        assert.deepEqual((await reopenA).postDataJSON(),{sessionId:'original-A',source:'Document A.',serial:0});
        await f.visible('A');
        await waitProperty('A','A retained form proposal');
        assert.equal(await apply('A').isEnabled(),true);
        assert.equal(await f.page.locator('.document-tab').count(),2);
        assert.equal(f.requests.filter(item=>item.path === '/api/data/edit').length,1);
        await f.finish();
    }

    // A bad release receipt reports its exact session while the already
    // adopted writer still receives its fragment.
    {
        const f = await fixture({mismatchRelease:true});
        await f.click('Path B'); await f.visible('B'); await f.idle();
        await f.backToA(); await f.page.evaluate(()=>{window.linkScrolls=[];});
        await f.click('Native B'); await f.visible('B'); await f.idle();
        const releases = f.requests.filter(request=>request.path === '/api/session/release');
        assert.equal(releases.length,1);
        const alert = f.page.getByRole('alert').filter({hasText:releases[0].body.sessionId});
        await alert.waitFor();
        assert.deepEqual(await f.page.evaluate(()=>window.linkScrolls),['B-target']);
        await alert.getByRole('button',{name:'关闭',exact:true}).click();
        await alert.waitFor({state:'detached'});
        await f.finish();
    }

    // A second open of the same node keeps the existing draft producer,
    // including its visible content and exact native fragment.
    {
        const targetDraft = 'Retained unsaved B draft';
        const f = await fixture({targetDraft});
        await f.click('Path B'); await f.visible('B'); await f.idle();
        const draft = f.page.locator('.flow-document').getByText(targetDraft,{exact:true});
        await draft.waitFor();
        const writer = f.requests.find(request=>request.path === '/api/render' && request.body.source === targetDraft).body.sessionId;
        await f.backToA(); await f.page.evaluate(()=>{window.linkScrolls=[];});
        await f.click('Native B'); await f.visible('B'); await f.idle();
        await draft.waitFor();
        assert.deepEqual(await f.page.evaluate(()=>window.linkScrolls),['B-target']);
        const releases = f.requests.filter(request=>request.path === '/api/session/release').map(request=>request.body.sessionId);
        assert.equal(releases.length,1);
        assert.notEqual(releases[0],writer);
        assert.equal(f.requests.filter(request=>request.path === '/api/render' && request.body.source === targetDraft).at(-1).body.sessionId,writer);
        await f.finish();
    }

    // Existing-writer qualification can also lose navigation after the target
    // has opened. Its eventual completion cannot attach a fragment elsewhere.
    {
        const f = await fixture();
        await f.click('Native B'); await f.visible('B'); await f.idle();
        await f.backToA(); await f.page.evaluate(()=>{window.linkScrolls=[];});
        const gate = f.hold(request=>request.path === '/api/open' && request.body.sessionId.startsWith('B-'));
        await f.click('Native B'); await gate.entered.promise;
        await f.click('Native C'); await f.visible('C');
        gate.release.resolve(); await f.idle(); await f.visible('C');
        assert.deepEqual(await f.page.evaluate(()=>window.linkScrolls),[]);
        assert.ok(f.requests.some(request=>request.path === '/api/session/release' && request.body.sessionId.startsWith('B-')));
        await f.finish();
    }
    console.log('Local navigation, exact fragment ownership, stale PDF citations, and two-tab property ownership checked');
} finally {
    await browser?.close();
    await server.close();
}
