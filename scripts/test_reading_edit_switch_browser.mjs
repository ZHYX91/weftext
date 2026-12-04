// Chromium desktop-entry test. Core products are injected; no packaged host
// or OS input behavior is claimed by this browser check.
import { chromium } from "./_browser_runtime.mjs";
import { createServer } from '../app/node_modules/vite/dist/node/index.js';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
const app = fileURLToPath(new URL('../app/', import.meta.url));
const managedFixtureSearch='?controlled-author-fixture=managed';
const vite = await createServer({root:app,configFile:false,server:{host:'127.0.0.1',port:0,hmr:false},plugins:[{
 name:'controlled-author-fixture-origin',
 enforce:'pre',
 transform(code,id) {
   // Retain the actual surface-role/port requirements; Chromium cannot serve the GTK-only URI scheme.
   if (id.endsWith('/src/native-host.ts')) {
     const exactAddress = 'view.location.href === "weftext-bundle://app/index.html"';
     assert.ok(code.includes(exactAddress));
     return code.replace(exactAddress,`(${exactAddress} || ["?controlled-author-fixture", ${JSON.stringify(managedFixtureSearch)}].includes(view.location.search))`);
   }
   if (id.endsWith('/src/native-local-transport.ts')) {
     const bundle = 'if (location.protocol === "weftext-bundle:")';
     const address = 'const address = new URL(this.view.location.href);';
     assert.ok(code.includes(bundle) && code.includes(address));
     return code.replace(bundle,`if (location.protocol === "weftext-bundle:" || (location as Location).search === ${JSON.stringify(managedFixtureSearch)})`)
       .replace(address,`const address = new URL(this.view.location.search === ${JSON.stringify(managedFixtureSearch)} ? "weftext-bundle://app/index.html" : this.view.location.href);`);
   }
 },
}]});
const browser=await chromium.launch({executablePath:process.env.WEFTEXT_BROWSER_EXECUTABLE,headless:true});
try {
 await vite.listen();
 const url='http://127.0.0.1:'+vite.httpServer.address().port;
 const page=await browser.newPage({ viewport:{width:1120,height:760}, locale:'zh-CN' });
 page.setDefaultTimeout(18000);
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>localStorage.setItem('weftext-view','read'));
 const title='Chapter target';
 // Windows Chromium extends a double-click selection over trailing whitespace.
 // A punctuation boundary keeps the trusted gesture on the exact source word.
 const paragraphText='Paragraph 45 before, then the chapter.';
 const rewrittenParagraph=paragraphText.replace('before','after');
 const filler=Array.from({length:90},(_,i)=>i===44 ? paragraphText : `Paragraph ${i+1} before the chapter.`).join('\n\n');
 const source=`${filler}\n\n= ${title}\n\nThe🙂 end.\n`;
 const sourceHash=createHash('sha256').update(source).digest('hex');
 const from=source.indexOf(title),to=from+title.length;
 const doc={sessionId:'reading-fixture',viewInputId:'input-one',path:'/tmp/synthetic/reading.typ',root:'/tmp/synthetic',workspaceId:'synthetic-workspace',nodeId:'synthetic-node',kind:'managed',source,baseId:sourceHash};
 const inventory={root:doc.root,status:'ready',workspaceId:doc.workspaceId,entries:[],warnings:[],complete:true};
 const noteBody='Controlled footnote remains readable.';
 const noteLine=`#footnote[${noteBody}]`;
 const text=(currentSource,key,str,writable=false)=>{
   const start=currentSource.indexOf(str),end=start+str.length;
   assert.ok(start>=0 && currentSource.lastIndexOf(str)===start,'rendered fixture text must have one exact source origin');
   return {key,kind:'text',tag:null,text:str,children:[],origin:{path:doc.path,from:Buffer.byteLength(currentSource.slice(0,start)),to:Buffer.byteLength(currentSource.slice(0,end)),utf16From:start,utf16To:end,raw:str,syntaxKind:'text',isMain:true},writable,attrs:{}};
 };
 const element=(key,tag,children,attrs={})=>({key,tag,kind:'element',text:null,children,attrs,origin:null,writable:false});
 const project = (currentSource, writableText) => {
   const start=currentSource.indexOf(title);
   const heading={key:'test-heading',kind:'heading',text:title,level:1,generated:false,range:{utf16From:start,utf16To:start+title.length}};
   const children=currentSource.trim().split('\n\n').map((str,i)=>{
     if (str===`= ${title}`) return element(heading.key,'h1',[text(currentSource,'heading-text',title)],{'data-weftext-role':'heading','data-weftext-level':'1'});
     if (str===noteLine) return element('footnote-body','div',[text(currentSource,'note-text',noteBody)],{
       'role':'doc-footnote','data-weftext-role':'footnote-body','data-weftext-note-id':'test-footnote',
     });
     return element('p'+i,'p',[text(currentSource,'t'+i,str,str===writableText)]);
   });
   return {heading,tree:element('doc','div',children)};
 };
 const role={status:'absent',text:null,range:null,construct:null,encoding:null};
 const map={sourceHash,syntaxValid:true,literalRegions:[],structures:[],title:role,subtitle:role,bodyInsertion:null,unavailableReason:null,notes:{sourceHash,syntaxValid:true,entries:[]},headingNumbering:{sourceHash,settings:null,editable:true,frozenEndnotesRequired:false,reason:null},bodyBlocks:[]};
 let holdRender = null;
 const sourceRange=(source,raw)=>{
   const utf16From=source.indexOf(raw), utf16To=utf16From+raw.length;
   assert.ok(utf16From>=0);
   return {from:Buffer.byteLength(source.slice(0,utf16From)),to:Buffer.byteLength(source.slice(0,utf16To)),utf16From,utf16To,raw,writable:true};
 };
 function visualMap(source, writableText) {
   const sourceHash=createHash('sha256').update(source).digest('hex');
   const literalRegions=writableText ? [{range:sourceRange(source,writableText),text:writableText,role:'paragraph',paragraphBreaks:[]}] : [];
   return {...map,sourceHash,literalRegions};
 }
 async function fixtureReply(currentDocument,path,body,visual=false) {
   const currentSource=body.source??currentDocument.source;
   if (path==='/api/render' && currentSource===holdRender?.source) await holdRender.promise;
   const currentHash=createHash('sha256').update(currentSource).digest('hex');
   const writableText=visual ? [paragraphText,rewrittenParagraph].find(line=>currentSource.includes(line)) : undefined;
   const {heading,tree}=project(currentSource,writableText);
   if (visual && path==='/api/edit') {
     assert.equal(writableText,paragraphText);
     const region=sourceRange(currentSource,paragraphText);
     assert.deepEqual(body.intent,{kind:'replaceLiteral',range:region,text:rewrittenParagraph});
     const utf16From=region.utf16From+paragraphText.indexOf('before'), utf16To=utf16From+'before'.length;
     const replacement=currentSource.slice(0,utf16From)+'after'+currentSource.slice(utf16To);
     const newMap=visualMap(replacement,rewrittenParagraph);
     const caret=utf16From+'after'.length;
     return {source:replacement,sourceHash:newMap.sourceHash,map:newMap,selection:{from:caret,to:caret},patches:[{
       from:Buffer.byteLength(currentSource.slice(0,utf16From)),to:Buffer.byteLength(currentSource.slice(0,utf16To)),
       utf16From,utf16To,expected:'before',insert:'after',
     }]};
   }
   const fixtures={
    '/api/bootstrap':{inventory,initialDocument:currentDocument,recoveries:[]},
    '/api/library/open':inventory,
    '/api/render':{ok:true,html:'',tree,diagnostics:[],sourceInfo:{syntaxValid:true,identityStatus:'accepted',types:[],headings:[],links:[],syntaxTokens:[]},dependencies:[],fontFamilies:[],compilerVersion:'injected outline browser fixture',serial:body.serial,source:body.source,headingStructure:{coverage:'complete',truncated:false,items:[heading]}},
    '/api/editor/preview':{ok:true,source:body.proposalSource,serial:body.serial,tree},
    '/api/draft':{ok:true,inputRevision:body.inputRevision,evidence:'savedView'},
    '/api/knowledge/read':{annotations:[],annotationStatus:'valid',warnings:[],errors:[]},
    '/api/editor-map':{...visualMap(currentSource,writableText),serial:body.serial},
    '/api/query/embedded/discover':{serial:body.serial,source:body.source,sourceHash:currentHash,syntaxValid:true,occurrences:[]},
   };
   return fixtures[path];
 }
 async function installFixture(target, controlled, visual=false) {
 const currentDocument=controlled ? {...doc,source:source+'\n'+noteLine+'\n',baseId:createHash('sha256').update(source+'\n'+noteLine+'\n').digest('hex')} : doc;
 const unavailable=[];
 const draftReplies=new Map();
 await target.route('**/api/**',async route=>{
   const path=new URL(route.request().url()).pathname;
   const body=route.request().postDataJSON()??{};
   if (controlled && !['/api/bootstrap','/api/render','/api/editor-map','/api/draft','/api/draft/resume','/api/query/embedded/discover'].includes(path)) {
     unavailable.push(path);
     return route.fulfill({status:403,json:{}});
   }
   if (controlled && path==='/api/draft') {
     const held=draftReplies.get(body.source);
     draftReplies.delete(body.source);
     const evidence=held ? await held : body.source===currentDocument.source ? 'savedView' : 'authorDraft';
     return route.fulfill({json:{ok:true,inputRevision:body.inputRevision,evidence}});
   }
   const reply=await fixtureReply(currentDocument,path,body,visual);
   return route.fulfill(reply ? {json:reply}:{status:404,json:{}});
 });
 return {currentDocument,unavailable, holdDraft(source) {
   const {promise,resolve}=Promise.withResolvers();
   draftReplies.set(source,promise);
   return resolve;
 }};
 }
 async function installManagedSaveFixture(target,currentDocument) {
   const binding={
     ownerId:'11111111-1111-4111-8111-111111111111',ownerGeneration:'22222222-2222-4222-8222-222222222222',
     surfaceId:'33333333-3333-4333-8333-333333333333',surfaceEpoch:'44444444-4444-4444-8444-444444444444',
   };
   const calls=[
     ['capabilities','/api/bootstrap','get'],['render','/api/render','post'],['editorSnapshot','/api/editor-map','post'],
     ['draftPersist','/api/draft','post'],['queryDefinitionPending','/api/query/definition/pending','post'],
     ['save','/api/save','post'],['operationStatus','/api/operations/status','post'],['operationSettle','/api/operations/settle','post'],
   ].map(([kind,path,method])=>({kind,path,method}));
   const localContract={schemaVersion:1,binding,calls}, seen=[], http=[];
   const operationId='55555555-5555-4555-8555-555555555555',committedBase='managed-save-committed-base';
   let commit, confirm=false;
   await target.addInitScript(localContract=>{
     window.weftextNative={viewerRole:'linuxControlledAuthor',localContract,closePort:{
       postMessage(){},addEventListener(){},prepareDocumentClose(){throw new Error('Cleanup is outside this browser fixture');},
     },async call(wire) {
       const result=await fetch('/__managed-author-call',{method:'POST',body:wire});
       if (!result.ok) throw new Error('Fixture dropped the original bridge reply');
       return result.text();
     }};
   },localContract);
   await target.route('**/api/**',route=>{
     http.push(new URL(route.request().url()).pathname);
     return route.fulfill({status:403,json:{}});
   });
   await target.route('**/__managed-author-call',async route=>{
     const wire=JSON.parse(Buffer.from(route.request().postData(),'base64').toString('utf8'));
     const call=calls.find(call=>call.kind===wire.kind);
     assert.ok(call,'managed GTK can submit only contract operations');
     assert.deepEqual(Object.fromEntries(Object.keys(binding).map(key=>[key,wire[key]])),binding);
     assert.equal(wire.schemaVersion,1);
     assert.equal(wire.bodyBase64==='',call.method==='get');
     const original=Buffer.from(wire.bodyBase64,'base64').toString('utf8');
     const body=original ? JSON.parse(original) : {};
     seen.push({kind:wire.kind,body,original});
     let reply;
     switch (wire.kind) {
       case 'draftPersist':
         reply={ok:true,inputRevision:body.inputRevision,evidence:body.source===currentDocument.source?'savedView':'authorDraft'};
         break;
       case 'queryDefinitionPending':
         reply={operationId,queryState:'reserved'};
         break;
       case 'save':
         assert.equal(commit,undefined,'original Save must never be replayed');
         commit={operationId,status:'committed',path:currentDocument.path,baseId:committedBase,committedSource:body.source,
           documentSourceMatchesCommit:true,document:{...currentDocument,source:body.source,baseId:committedBase}};
         return route.fulfill({status:502,body:'Lost bridge reply after simulated commit'});
       case 'operationStatus':
         reply=confirm ? commit : {operationId,status:'unknown'};
         break;
       case 'operationSettle':
         reply={operationId,status:'unknown'};
         break;
       default:
         reply=await fixtureReply(currentDocument,call.path,body);
     }
     assert.ok(reply);
     return route.fulfill({body:Buffer.from(JSON.stringify({schemaVersion:1,...binding,requestId:wire.requestId,status:200,
       contentType:'application/json',bodyBase64:Buffer.from(JSON.stringify(reply)).toString('base64')})).toString('base64')});
   });
   return {seen,http,operationId,committedBase,exposeCommit(){confirm=true;}};
 }
 await installFixture(page,false);
 await page.goto(url);
 await page.locator('.mode-read .flow-document [data-document-node-key="test-heading"]').waitFor();
 const ribbon=page.locator('.workspace-ribbon');
 await ribbon.locator('[data-tab="view"][role="tab"]').click();
 const existing=page.locator('[data-dock-tab="outline"]');
 if(await existing.isVisible()) await existing.click();
 else {
   await ribbon.locator('[popovertarget="workspace-dock-view-list"]').click();
   await ribbon.locator('[data-show-view="outline"]').click();
 }
 const search=page.locator('[data-outline-control="search"]');
 await search.fill(title);
 await search.press('Enter');
 const target=page.locator('.mode-read .flow-document [data-document-node-key="test-heading"]');
 assert.equal(await target.evaluate(e=>document.activeElement===e),true);
 assert.equal(await page.locator('.source-host .cm-content').count(),0);
 assert.ok(await page.locator('.mode-read .flow-pane').evaluate(e=>e.scrollTop)>0);
 const reader = page.locator('.mode-read .flow-pane');
 const readScroll = await reader.evaluate(e=>e.scrollTop);
 const edit = page.locator('.view-caption .read-edit-shortcut');
 await edit.click();
 await page.locator('.mode-source .cm-content').waitFor();
 const editor=page.locator('.mode-source .cm-content');
 const sourcePosition = () => editor.evaluate(e=>{
   const view=e.cmTile?.root?.view;
   if (view?.contentDOM !== e) throw new Error('Actual CodeMirror view is unavailable');
   const {from,to}=view.state.selection.main;
   return { from,to, viewport: view.viewport, active:view.hasFocus };
 });
 let position=await sourcePosition();
 assert.equal(position.from,from);
 assert.equal(position.to,from);
 assert.equal(position.active,true);
 await page.waitForFunction(pos=>[...document.querySelectorAll('.mode-source .cm-line')].some(e=>e.textContent.includes(pos)),title);
 await page.locator('.view-caption .read-edit-shortcut').click();
 await reader.waitFor();
 await page.waitForFunction(scroll=>Math.abs(document.querySelector('.mode-read .flow-pane').scrollTop-scroll)<2,readScroll);
 await target.evaluate(e=>{
   const range=document.createRange();
   range.setStart(e.firstChild,0);range.setEnd(e.firstChild,7);
   window.getSelection().removeAllRanges();window.getSelection().addRange(range);
 });
 await edit.click();
 await page.locator('.mode-source .cm-content').waitFor();
 position=await sourcePosition();
 assert.deepEqual([position.from,position.to],[from,from+7]);
 await page.locator('.view-caption .read-edit-shortcut').press('Enter');
 await reader.waitFor();
 await page.waitForFunction(scroll=>Math.abs(document.querySelector('.mode-read .flow-pane').scrollTop-scroll)<2,readScroll);
 assert.equal(await page.locator('.view-caption .read-edit-shortcut').evaluate(e=>e===document.activeElement),true);
 const paragraph=reader.getByText(paragraphText,{exact:true});
 // Scroll using the normal continuous reader, with no outline jump or text selection.
 await reader.evaluate(e=>{e.scrollTop=0;});
 await page.waitForFunction(()=>document.querySelector('.mode-read .flow-pane').scrollTop===0);
 const readerBox=await reader.boundingBox(), paragraphBox=await paragraph.boundingBox();
 const readingLine=readerBox.y+readerBox.height/3;
 await page.mouse.move(readerBox.x+readerBox.width/2,readingLine);
 await page.mouse.wheel(0,Math.round(paragraphBox.y-readingLine));
 await page.waitForFunction(text=>{
   const pane=document.querySelector('.mode-read .flow-pane');
   const p=[...pane.querySelectorAll('p')].find(e=>e.textContent===text);
   const viewport=pane.getBoundingClientRect();
   return Math.abs(p.getBoundingClientRect().top-(viewport.top+viewport.height/3))<6;
 },paragraphText);
 assert.equal(await paragraph.evaluate(e=>document.activeElement===e || !window.getSelection()?.isCollapsed),false);
 await edit.click();
 await page.locator('.mode-source .cm-content').waitFor();
 position=await sourcePosition();
 const paragraphStart=source.indexOf(paragraphText);
 assert.deepEqual([position.from,position.to],[paragraphStart,paragraphStart]);
 assert.equal(position.active,true);
 const change = spec => page.locator('.mode-source .cm-content').evaluate((e,spec)=>{
   const view=e.cmTile?.root?.view;
   if (view?.contentDOM !== e) throw new Error('Actual CodeMirror view is unavailable');
   view.dispatch({changes:spec,userEvent:'input.type'});
 },spec);
 const observedRender = expected => page.waitForResponse(async reply=>
    reply.url().endsWith('/api/render') && reply.request().postDataJSON()?.source===expected && reply.ok());
 const relativeTop=locator=>locator.evaluate(e=>{
   const range=document.createRange();
   range.selectNodeContents(e.firstChild);
   return range.getBoundingClientRect().top-e.closest('.flow-pane').getBoundingClientRect().top;
 });
 // Record the real viewport click position before layout changes, not a guessed offset.
 await edit.press('Enter');
 await reader.waitFor();
 await page.waitForFunction(text=>{
   const pane=document.querySelector('.mode-read .flow-pane');
   const p=[...pane.querySelectorAll('p')].find(e=>e.textContent===text);
   return p && Math.abs(p.getBoundingClientRect().top-(pane.getBoundingClientRect().top+pane.clientHeight/3))<6;
 },paragraphText);
 const originalTop=await relativeTop(paragraph);
 const expectParagraphAtOriginalTop = (text=paragraphText) => page.waitForFunction(({text,top})=>{
   const p=[...document.querySelectorAll('.mode-read .flow-pane p')].find(e=>e.textContent===text);
   if (!p) return false;
   const range=document.createRange();
   range.selectNodeContents(p.firstChild);
   return Math.abs(range.getBoundingClientRect().top-p.closest('.flow-pane').getBoundingClientRect().top-top)<3;
 },{text,top:originalTop});
 // Replace a selected word and check a single native undo/redo across reader returns.
 const word=paragraphText.indexOf('before');
 const point=await paragraph.evaluate((e,offset)=>{
   const range=document.createRange();
   range.setStart(e.firstChild,offset); range.setEnd(e.firstChild,offset+'before'.length);
   const r=range.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2};
 },word);
 await page.mouse.dblclick(point.x,point.y);
 assert.equal(await page.evaluate(()=>window.getSelection().toString()),'before');
 const revised=paragraphText.replace('before','after');
 for (const [line,key] of [[revised,null],[paragraphText,'ControlOrMeta+z'],[revised,'ControlOrMeta+Shift+z'],[paragraphText,'ControlOrMeta+z']]) {
   await edit.click();
   const expected=source.replace(paragraphText,line), rendered=observedRender(expected);
   if (key) await editor.press(key);
   else {
     position=await sourcePosition();
     assert.deepEqual([position.from,position.to],[paragraphStart+word,paragraphStart+word+6]);
     await page.keyboard.type('after');
   }
   await rendered;
   assert.equal(await editor.evaluate(e=>e.cmTile.root.view.state.doc.toString()),expected);
   await edit.press('Enter');
   await expectParagraphAtOriginalTop(line);
 }
 await edit.click();
 const insertion=Array.from({length:20},(_,i)=>`Inserted paragraph ${i+1} above the reading position.`).join('\n\n')+'\n\n';
 const added=observedRender(insertion+source);
 await change({from:0,insert:insertion});
 await added;
 await edit.press('Enter');
 await reader.getByText('Inserted paragraph 20 above the reading position.',{exact:true}).waitFor({state:'attached'});
 await expectParagraphAtOriginalTop();
 // Native editor history must move the same paragraph in both directions.
 await edit.click();
 const undone=observedRender(source);
 await page.locator('.mode-source .cm-content').press('ControlOrMeta+z');
 await undone;
 await edit.press('Enter');
 await reader.getByText('Inserted paragraph 20 above the reading position.',{exact:true}).waitFor({state:'detached'});
 await expectParagraphAtOriginalTop();
 await edit.click();
 const redone=observedRender(insertion+source);
 await page.locator('.mode-source .cm-content').press('ControlOrMeta+Shift+z');
 await redone;
 await edit.press('Enter');
 await reader.getByText('Inserted paragraph 20 above the reading position.',{exact:true}).waitFor({state:'attached'});
 await expectParagraphAtOriginalTop();
 const fallbackScroll=await reader.evaluate(e=>e.scrollTop);
 await edit.click();
 const fromDelete=insertion.length+paragraphStart;
 const toDelete=fromDelete+paragraphText.length+2;
 const afterDeletion=(insertion+source).slice(0,fromDelete)+(insertion+source).slice(toDelete);
 const deleted=observedRender(afterDeletion);
 await change({from:fromDelete,to:toDelete});
 await deleted;
 await edit.press('Enter');
 await paragraph.waitFor({state:'detached'});
 await page.waitForFunction(scroll=>Math.abs(document.querySelector('.mode-read .flow-pane').scrollTop-scroll)<2,fallbackScroll);
 // Return while the new render is held. A real wheel action must win over any
 // delayed restoration, even if the accepted projection still contains the run.
 await edit.click();
 const extra='An extra paragraph for the delayed render.\n\n';
 let release;
 holdRender={source:extra+afterDeletion,promise:new Promise(resolve=>{release=resolve;})};
 await change({from:0,insert:extra});
 await edit.press('Enter');
 await reader.locator('.preview-stale').waitFor({state:'attached'});
 await page.waitForFunction(scroll=>Math.abs(document.querySelector('.mode-read .flow-pane').scrollTop-scroll)<2,fallbackScroll);
 const waitingBox=await reader.boundingBox();
 await page.mouse.move(waitingBox.x+waitingBox.width/2,waitingBox.y+waitingBox.height/3);
 await page.mouse.wheel(0,-500);
 await page.waitForFunction(scroll=>document.querySelector('.mode-read .flow-pane').scrollTop<scroll-450,fallbackScroll);
 const userScroll=await reader.evaluate(e=>e.scrollTop);
 release();
 await reader.getByText('An extra paragraph for the delayed render.',{exact:true}).waitFor({state:'attached'});
 await reader.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 assert.ok(Math.abs(await reader.evaluate(e=>e.scrollTop)-userScroll)<3,'a delayed accepted render reset an explicit wheel scroll');
 // Capture a reading selection, enter the editor, and replace it with a
 // different editing selection before opening the annotation controls.
 await target.evaluate(e=>{
   window.getSelection().setBaseAndExtent(e.firstChild,0,e.firstChild,7);
   e.dispatchEvent(new MouseEvent('mouseup',{bubbles:true}));
 });
 await edit.click();
 await page.locator('.mode-source .cm-content').waitFor();
 const finalFrom=(extra+afterDeletion).indexOf(title);
 position=await sourcePosition();
 assert.deepEqual([position.from,position.to],[finalFrom,finalFrom+7]);
 await editor.press('ArrowRight');
 assert.equal((await sourcePosition()).from,(await sourcePosition()).to);
 await ribbon.locator('[data-tab="review"][role="tab"]').click();
 await ribbon.locator('[data-tab="review"][role="tabpanel"]').getByRole('button',{name:'批注',exact:true}).click();
 const knowledge=page.locator('.knowledge-tabs:visible').locator('..');
 await knowledge.locator('select:has(option[value="source_range"])').selectOption('source_range');
 assert.equal(await knowledge.locator('.knowledge-excerpt').count(),0,'a collapsed source caret must not capture the old reading selection');

 await editor.press('Shift+ArrowRight');
 position=await sourcePosition();
 assert.deepEqual([position.from,position.to],[finalFrom+7,finalFrom+8]);
 await knowledge.getByRole('button',{name:'取当前选区',exact:true}).click();
 assert.equal(await knowledge.locator('.knowledge-excerpt').count(),0);
 assert.ok((await knowledge.locator('.knowledge-help').allTextContents()).some(label=>label.includes(`[${position.from}, ${position.to})`)));
 // Preview and commit in the final paragraph, not at the end of the note.
 await editor.press('ControlOrMeta+End');
 await editor.press('ArrowLeft');
 await editor.press('ArrowLeft');
 const caret=await sourcePosition();
 assert.equal(caret.from,caret.to);
 const formulaSource=await editor.evaluate(e=>e.cmTile.root.view.state.doc.toString());
 await ribbon.locator('[data-tab="insert"][role="tab"]').click();
 await ribbon.locator('[data-tab="insert"][role="tabpanel"]').getByRole('button',{name:'LaTeX 公式',exact:true}).click();
 const formula=page.locator('dialog.latex-insertion[open]');
 await formula.locator('textarea').fill('x');
 const [proposal]=await Promise.all([
   page.waitForRequest(request=>new URL(request.url()).pathname==='/api/editor/preview'),
   formula.getByRole('button',{name:'转换并预览',exact:true}).click(),
 ]);
 const expectedFormula=formulaSource.slice(0,caret.from)+'$x$'+formulaSource.slice(caret.to);
 assert.equal(proposal.postDataJSON().proposalSource,expectedFormula,'LaTeX preview must use the live source caret, not the end of the note');
 await formula.getByRole('button',{name:'确认插入原生公式',exact:true}).click();
 await formula.waitFor({state:'detached'});
 assert.equal(await editor.evaluate(e=>e.cmTile.root.view.state.doc.toString()),expectedFormula);
 await editor.press('ControlOrMeta+z');
 assert.equal(await editor.evaluate(e=>e.cmTile.root.view.state.doc.toString()),formulaSource);
 // Go to a requested column inside the emoji, then use the actual LaTeX
 // ribbon consumer. Even before the compiler runs, its proposal must preserve
 // the original scalar rather than inserting between UTF-16 surrogate halves.
 const emoji = formulaSource.indexOf('🙂');
 assert.ok(emoji >= 0);
 const line = formulaSource.slice(0,emoji).split('\n').length;
 await editor.press('Control+Alt+g');
 await page.locator('.cm-goto-line input[name=line]').fill(line+':4');
 await page.locator('.cm-goto-line input[name=line]').press('Enter');
 await page.locator('.cm-goto-line').waitFor({state:'detached'});
 await ribbon.locator('[data-tab="insert"][role="tabpanel"]').getByRole('button',{name:'LaTeX 公式',exact:true}).click();
 const boundaryRejection=page.getByText('插入选区不属于当前完整字符，原稿保留。',{exact:true});
 const openedAtBoundary=await Promise.race([
   formula.waitFor({state:'visible'}).then(()=>true),
   boundaryRejection.waitFor({state:'visible'}).then(()=>false),
 ]);
 assert.equal(openedAtBoundary,true,'LaTeX rejected the caret because Go to line left it inside a character');
 await formula.locator('textarea').fill('x');
 const [emojiProposal]=await Promise.all([
   page.waitForRequest(request=>new URL(request.url()).pathname==='/api/editor/preview'),
   formula.getByRole('button',{name:'转换并预览',exact:true}).click(),
 ]);
 const expectedEmoji=formulaSource.slice(0,emoji+2)+'$x$'+formulaSource.slice(emoji+2);
 assert.equal(emojiProposal.postDataJSON().proposalSource,expectedEmoji,'Go to line must hand insertion consumers a complete-character boundary');
 await formula.getByRole('button',{name:'确认插入原生公式',exact:true}).click();
 await formula.waitFor({state:'detached'});
 assert.equal(await editor.evaluate(e=>e.cmTile.root.view.state.doc.toString()),expectedEmoji);
 await editor.press('ControlOrMeta+z');
 assert.equal(await editor.evaluate(e=>e.cmTile.root.view.state.doc.toString()),formulaSource);
 await page.setViewportSize({width:740,height:640});
 assert.equal(await edit.isVisible(),true);
 assert.equal(await edit.evaluate(e=>e.getBoundingClientRect().right<=window.innerWidth),true);
 assert.deepEqual(errors,[]);
 console.log('PASS actual workspace: direct edit uses focused heading, selected text, or the paragraph in the viewport; returning retains the same text after edits above it and falls back after deletion');

 const visualPage=await browser.newPage({viewport:{width:1120,height:760},locale:'zh-CN'});
 const visualErrors=[];
 visualPage.on('pageerror',error=>visualErrors.push(error.message));
 const saves=[];
 visualPage.on('request',request=>{ if (new URL(request.url()).pathname==='/api/save') saves.push(request.url()); });
 await visualPage.addInitScript(()=>localStorage.setItem('weftext-view','read'));
 await installFixture(visualPage,false,true);
 await visualPage.goto(url);
 const visualReader=visualPage.locator('.mode-read .flow-pane');
 const readableParagraph=visualReader.getByText(paragraphText,{exact:true});
 await readableParagraph.scrollIntoViewIfNeeded();
 const selectionPoint=await readableParagraph.evaluate((element,word)=>{
   const range=document.createRange();
   range.setStart(element.firstChild,word);
   range.setEnd(element.firstChild,word+'before'.length);
   const rect=range.getBoundingClientRect();
   return { x:rect.x+rect.width/2,y:rect.y+rect.height/2 };
 },word);
 await visualPage.mouse.dblclick(selectionPoint.x,selectionPoint.y);
 assert.equal(await visualPage.evaluate(()=>window.getSelection().toString()),'before');
 assert.equal(await visualPage.locator('.mode-write textarea.literal-input').count(),0);
 await visualReader.locator('.reading-selection-tools').getByRole('button',{name:'编辑此处',exact:true}).click();
 const visualInput=visualPage.locator('.mode-write textarea.literal-input');
 await visualInput.waitFor();
 await visualPage.waitForFunction(()=>{
   const input=document.querySelector('.mode-write textarea.literal-input');
   return input===document.activeElement && input.value.slice(input.selectionStart,input.selectionEnd)==='before';
 });
 await Promise.all([
   visualPage.waitForResponse(response=>new URL(response.url()).pathname==='/api/edit' && response.ok()),
   visualPage.keyboard.insertText('after'),
 ]);
 const visualShortcut=visualPage.locator('.view-caption .read-edit-shortcut');
 await visualShortcut.click();
 await visualReader.getByText(rewrittenParagraph,{exact:true}).waitFor();
 await visualShortcut.click();
 await visualInput.waitFor();
 await visualInput.press('ControlOrMeta+z');
 await visualShortcut.click();
 await visualReader.getByText(paragraphText,{exact:true}).waitFor();
 assert.deepEqual(saves,[]);
 assert.deepEqual(visualErrors,[]);
 await visualPage.close();
 console.log('PASS visual rewrite: explicit exact selection reuses the literal input, retains V04 on the next edit, and restores the draft in one Undo');

 const nativePage=await browser.newPage({viewport:{width:1120,height:760},locale:'zh-CN'});
 const nativeErrors=[];
 nativePage.on('pageerror',error=>nativeErrors.push(error.message));
 await nativePage.addInitScript(()=>{
   window.weftextNative={viewerRole:'linuxControlledAuthor',closePort:{
     postMessage(){},addEventListener(){},prepareDocumentClose(){throw new Error('Cleanup is outside this browser fixture');},
   }};
 });
 const native=await installFixture(nativePage,true);
 await nativePage.goto(url+'/index.html?controlled-author-fixture');
 await nativePage.locator('.document-controls [data-document-control="mode:read"]').click();
 const nativeReader=nativePage.locator('.mode-read .flow-document');
 const footnote=nativeReader.locator('[data-document-node-key="footnote-body"]');
 await footnote.getByText(noteBody,{exact:true}).waitFor();
 assert.equal(await footnote.getByRole('button').count(),0,'Draft-only footnotes have no Notes command');
 const wordNode=nativeReader.getByText(paragraphText,{exact:true});
 await wordNode.scrollIntoViewIfNeeded();
 const wordPoint=await wordNode.evaluate((element,offset)=>{
   const range=document.createRange();
   range.setStart(element.firstChild,offset);range.setEnd(element.firstChild,offset+'before'.length);
   const box=range.getBoundingClientRect();return {x:box.x+box.width/2,y:box.y+box.height/2};
 },word);
 await nativePage.mouse.dblclick(wordPoint.x,wordPoint.y);
 assert.equal(await nativePage.evaluate(()=>getSelection().toString()),'before');
 const actions=nativeReader.locator('.reading-selection-tools');
 const nativeEdit=actions.getByRole('button',{name:'编辑此处',exact:true});
 await nativeEdit.waitFor();
 assert.equal(await actions.getByRole('button').count(),1,'Draft-only selection must omit collaboration actions');
 await nativeEdit.click();
 const nativeEditor=nativePage.locator('.mode-source .cm-content');
 const nativePosition=await nativeEditor.evaluate(element=>{
   const view=element.cmTile.root.view, {from,to}=view.state.selection.main;
   return {from,to,active:document.activeElement===element,source:view.state.doc.toString()};
 });
 assert.deepEqual(nativePosition,{from:paragraphStart+word,to:paragraphStart+word+6,active:true,source:native.currentDocument.source});
 assert.equal(await nativePage.locator('.mode-styled').count(),0);

 const draftStatus=nativePage.locator('.save-state[role="status"]');
 const expectDraftStatus=text=>draftStatus.and(nativePage.getByText(text,{exact:true})).waitFor();
 const draftRequest=source=>nativePage.waitForRequest(request=>
   new URL(request.url()).pathname==='/api/draft' && request.postDataJSON()?.source===source);
 const pressSave=()=>nativeEditor.press('ControlOrMeta+s');
 const [unchanged]=await Promise.all([draftRequest(native.currentDocument.source),pressSave()]);
 assert.equal((await (await unchanged.response()).json()).evidence,'savedView');
 await expectDraftStatus('草稿模式');
 await draftStatus.evaluate(element=>{
   window.draftStatusChanges=[];
   new MutationObserver(()=>window.draftStatusChanges.push(element.textContent))
     .observe(element,{childList:true,subtree:true,characterData:true});
 });

 const editedSource=native.currentDocument.source.replace(paragraphText,paragraphText.replace('before','earlier'));
 const laterSource=editedSource.replace('earlier','earlier today');
 const releaseEarlier=native.holdDraft(editedSource), releaseLater=native.holdDraft(laterSource);
 try {
   await nativePage.keyboard.insertText('earlier');
   const [earlier]=await Promise.all([draftRequest(editedSource),pressSave()]);
   await expectDraftStatus('正在保存草稿');
   await nativePage.keyboard.insertText(' today');
   const laterRequest=draftRequest(laterSource);
   await pressSave();
   releaseEarlier('authorDraft');
   const later=await laterRequest;
   const earlierBody=earlier.postDataJSON(), laterBody=later.postDataJSON();
   assert.equal(laterBody.sessionId,native.currentDocument.sessionId);
   assert.equal(laterBody.baseId,native.currentDocument.baseId);
   assert.notEqual(laterBody.inputId,earlierBody.inputId);
   assert.ok(laterBody.inputRevision>earlierBody.inputRevision);
   await expectDraftStatus('正在保存草稿');
   assert.equal(await nativePage.evaluate(()=>window.draftStatusChanges.includes('草稿已保存')),false);
   releaseLater('authorDraft');
   await expectDraftStatus('草稿已保存');
   assert.equal(await nativeEditor.evaluate(element=>element.cmTile.root.view.state.doc.toString()),laterSource);
 } finally {
   releaseEarlier('authorDraft');
   releaseLater('authorDraft');
 }
 assert.deepEqual(native.unavailable,[]);
 assert.deepEqual(nativeErrors,[]);
 console.log('PASS controlled Draft UI: exact reading selection opens bare source; Ctrl+S reports only the current Draft acknowledgement and sends no unsupported request');

 const managedPage=await browser.newPage({viewport:{width:1120,height:760},locale:'zh-CN'});
 managedPage.setDefaultTimeout(18000);
 const managedErrors=[];
 managedPage.on('pageerror',error=>managedErrors.push(error.message));
 const managedDocument=native.currentDocument;
 const managed=await installManagedSaveFixture(managedPage,managedDocument);
 await managedPage.goto(url+'/index.html'+managedFixtureSearch);
 const managedSource=managedPage.locator('.mode-source .cm-content');
 const saveButton=name=>managedPage.locator('.top-actions').getByRole('button',{name,exact:true});
 await saveButton('保存').waitFor();
 await managedSource.evaluate(element=>{ window.originalManagedEditor=element.cmTile.root.view; });
 const query='#metadata((kind: "weftext.query")) <fixture-query>';
 const submittedSource=managedDocument.source+query;
 await managedSource.press('ControlOrMeta+End');
 await managedPage.keyboard.insertText(query);
 await managedSource.press('ControlOrMeta+s');
 const checkOperation=saveButton('核对上次操作结果');
 await checkOperation.waitFor();
 const managedStatus=managedPage.locator('.save-state[role="status"]');
 assert.equal(await managedStatus.innerText(),'保存结果待确认');
 const reservation=managed.seen.find(call=>call.kind==='queryDefinitionPending');
 assert.deepEqual(reservation.body,{sessionId:managedDocument.sessionId,source:submittedSource,serial:1});
 const originalSave=managed.seen.find(call=>call.kind==='save');
 const originalAck=managed.seen.find(call=>call.kind==='draftPersist' && call.body.inputRevision===originalSave.body.inputRevision);
 assert.deepEqual(originalSave.body,{sessionId:managedDocument.sessionId,baseId:managedDocument.baseId,source:submittedSource,
   operationId:managed.operationId,inputRevision:originalAck.body.inputRevision});
 assert.equal(originalAck.body.source,submittedSource);
 assert.equal(originalAck.body.baseId,managedDocument.baseId);
 const laterInput=' Later typed bytes.';
 const completeSource=submittedSource+laterInput;
 await managedSource.press('ControlOrMeta+End');
 await managedPage.keyboard.insertText(laterInput);
 managed.exposeCommit();
 await checkOperation.click();
 await saveButton('保存').waitFor();
 await managedStatus.and(managedPage.getByText('草稿已保存',{exact:true})).waitFor();
 assert.deepEqual(managed.seen.filter(call=>['save','operationStatus','operationSettle'].includes(call.kind)).map(call=>[call.kind,call.body]),[
   ['save',originalSave.body],
   ['operationStatus',{operationId:managed.operationId,sessionId:managedDocument.sessionId}],
   ['operationSettle',{operationId:managed.operationId,requestKind:'save',wireDigest:createHash('sha256').update(originalSave.original).digest('hex')}],
   ['operationStatus',{operationId:managed.operationId,sessionId:managedDocument.sessionId}],
 ]);
 const checkpoint=managed.seen.find(call=>call.kind==='draftPersist' && call.body.baseId===managed.committedBase);
 assert.equal(checkpoint.body.source,completeSource);
 assert.equal(checkpoint.body.sessionId,managedDocument.sessionId);
 assert.notEqual(checkpoint.body.inputId,originalAck.body.inputId);
 assert.ok(checkpoint.body.inputRevision>originalAck.body.inputRevision);
 assert.deepEqual(await managedSource.evaluate(element=>({same:window.originalManagedEditor===element.cmTile.root.view,
   source:element.cmTile.root.view.state.doc.toString()})),{same:true,source:completeSource});
 assert.deepEqual(managed.http,[]);
 assert.deepEqual(managedErrors,[]);
 console.log('PASS managed GTK UI: one acknowledged Save, same-operation lookup after reply loss, and later input retained in the same editor');
} finally {await browser.close(); await vite.close();}
