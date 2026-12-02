// Exercise the production local reader and document owners with delayed Core
// responses. Synthetic documents and compiler products do not claim native
// desktop, filesystem or real-user-data acceptance.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createServer } from '../app/node_modules/vite/dist/node/index.js';
import { chromium } from './_browser_runtime.mjs';

const root = fileURLToPath(new URL('../app/', import.meta.url));
const server = await createServer({root, configFile:false, server:{host:'127.0.0.1',port:0,hmr:false}});
let browser;
const deferred = () => {
    let resolve;
    const promise = new Promise(done => { resolve = done; });
    return {promise, resolve};
};
const digest = value => createHash('sha256').update(value).digest('hex');
try {
    await server.listen();
    browser = await chromium.launch({executablePath:process.env.WEFTEXT_BROWSER_EXECUTABLE,headless:true});
    const origin = 'http://127.0.0.1:' + server.httpServer.address().port;
    async function fixture({targetDraft, mismatchRelease = false} = {}) {
        const page = await browser.newPage({locale:'zh-CN',viewport:{width:1100,height:760}});
        page.setDefaultTimeout(10000);
        await page.addInitScript(() => {
            localStorage.setItem('weftext-view','read');
            window.linkScrolls = [];
            const scroll = Element.prototype.scrollIntoView;
            Element.prototype.scrollIntoView = function(...args) {
                if (this.id === 'native-target') window.linkScrolls.push(this.dataset.documentNodeKey);
                return scroll.apply(this,args);
            };
        });
        const errors = [], requests = [], sessions = new Map(), gates = [];
        page.on('pageerror',error=>errors.push(error.message));
        let sequence = 0, recoveredTarget = false;
        const document = (name, sessionId = `${name}-${++sequence}`) => {
            const source = `Document ${name}.`;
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
        const inventory = {root:'/fixture',workspaceId:'library',status:'ready',complete:true,entries:[],warnings:[]};
        const absent = {status:'absent',text:null,range:null,construct:null,encoding:null};
        const text = (key,value) => ({key,kind:'text',tag:null,text:value,children:[],attrs:{},origin:null,writable:false});
        const node = (key,tag,children,attrs={}) => ({key,kind:'element',tag,text:null,children,attrs,origin:null,writable:false});
        const projection = (name, source) => node(`${name}-root`,'div',[
            node(`${name}-title`,'h1',[text(`${name}-title-text`,`Document ${name}`)]),
            ...(source === targetDraft ? [node(`${name}-draft`,'p',[text(`${name}-draft-text`,source)])] : []),
            ...[['native-note','Native B'],['path-note','Path B'],['native-fast','Native C'],['external','External'],['#target','Local target']]
                .map(([href,label])=>node(`${name}-${href}`,'p',[node(`${name}-${label}`,'a',[text(`${name}-${label}-text`,label)],{href})])),
            ...Array.from({length:55},(_,i)=>node(`${name}-p${i}`,'p',[text(`${name}-t${i}`,`Paragraph ${i+1} in ${name}.`)])),
            node(`${name}-target`,'p',[text(`${name}-target-text`,`${name} target`)],{id:'target'}),
        ]);
        const resolutions = {
            'native-note':{root:'/fixture',entityKey:'weftext-node://library/B',fragment:'target'},
            'native-fast':{root:'/fixture',entityKey:'weftext-node://library/C'},
            'path-note':{root:'/fixture',path:'/fixture/B/B.typ',fragment:'target'},
            'external':{externalUrl:'https://example.invalid/explicit-link'},
        };
        await page.route('**/api/**',async route=>{
            const path = new URL(route.request().url()).pathname, body = route.request().postDataJSON() ?? {};
            const request = {path,body}; requests.push(request);
            const current = sessions.get(body.sessionId) ?? initial;
            const source = body.source ?? current.source, sourceHash = digest(source);
            let value;
            if (path === '/api/data/open') value = document(body.entityKey.split('/').at(-1));
            else if (path === '/api/open') value = body.sessionId ? sessions.get(body.sessionId) : document(body.path.split('/').at(-1).replace(/\.typ$/,''));
            else value = {
                '/api/bootstrap':{inventory,initialDocument:initial,recoveries:[]},
                '/api/library/open':inventory,
                '/api/link/resolve':resolutions[body.target],
                '/api/session/release':{sessionId:mismatchRelease ? 'unrelated-release' : body.sessionId,released:true},
                '/api/render':{ok:true,html:'',tree:projection(current.nodeId,source),diagnostics:[],dependencies:[],fontFamilies:[],serial:body.serial,source,
                    sourceInfo:{syntaxValid:true,identityStatus:'accepted',types:[],headings:[],links:[],syntaxTokens:[]}},
                '/api/editor-map':{sourceHash,serial:body.serial,syntaxValid:true,literalRegions:[],structures:[],title:absent,subtitle:absent,bodyInsertion:null,unavailableReason:null,
                    notes:{sourceHash,syntaxValid:true,entries:[]},headingNumbering:{sourceHash,settings:null,editable:true,frozenEndnotesRequired:false,reason:null},bodyBlocks:[]},
                '/api/query/embedded/discover':{serial:body.serial,source,sourceHash,syntaxValid:true,occurrences:[]},
                '/api/knowledge/read':{annotations:[],annotationStatus:'valid',warnings:[],errors:[]},
                '/api/navigation/tags':{baseId:'tags',complete:true,tags:[]},
                '/api/draft':{ok:true,inputRevision:body.inputRevision,evidence:'savedView'},
            }[path];
            const gate = gates.find(gate=>!gate.used && gate.matches(request));
            if (gate) { gate.used = true; gate.entered.resolve({request,value}); await gate.release.promise; }
            return route.fulfill(value === undefined ? {status:404,json:{}} : {json:value});
        });
        await page.goto(origin);
        await page.locator('.flow-document').getByRole('heading',{name:'Document A',exact:true}).waitFor();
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
        const finish = async () => {
            for (const gate of gates) gate.release.resolve();
            await idle();
            assert.deepEqual(errors,[]);
            assert.equal(requests.some(request=>request.path === '/api/save' || request.path === '/api/edit'),false,'navigation must not save or edit author content');
            await page.close();
        };
        return {page,requests,hold,idle,click,visible,home,backToA,finish};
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

    // A local fragment click wins even though it does not replace the document.
    {
        const f = await fixture(), gate = f.hold(request=>request.path === '/api/link/resolve');
        await f.click('Native B'); await gate.entered.promise;
        await f.click('Local target'); gate.release.resolve(); await f.idle();
        await f.visible('A');
        assert.deepEqual(await f.page.evaluate(()=>window.linkScrolls),['A-target']);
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
    console.log('Local link activation, ABA, deferred target cleanup and exact fragment ownership checked');
} finally {
    await browser?.close();
    await server.close();
}
