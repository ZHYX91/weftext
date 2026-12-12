// Check the responsive right inspector against the mounted continuous reader.
// Core data is injected; no installed desktop or native input is exercised.
import { chromium } from "./_browser_runtime.mjs";
import { createServer } from '../app/node_modules/vite/dist/node/index.js';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
const app = fileURLToPath(new URL('../app/', import.meta.url));
const vite = await createServer({root:app,configFile:false,server:{host:'127.0.0.1',port:0,hmr:false}});
const browser=await chromium.launch({executablePath:process.env.WEFTEXT_BROWSER_EXECUTABLE,headless:true});
try {
 await vite.listen();
 const url='http://127.0.0.1:'+vite.httpServer.address().port;
 const page=await browser.newPage({ viewport:{width:990,height:760}, locale:'zh-CN' });
 page.setDefaultTimeout(18000);
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>localStorage.setItem('weftext-view',sessionStorage.getItem('fixtureMode') ?? 'read'));
 const title='Chapter target';
 const filler=Array.from({length:90},(_,i)=>`Paragraph ${i+1} before the chapter. ${"A longer paragraph in the continuous reader tests ordinary viewport reflow. ".repeat(6)}`).join('\n\n');
 const source=`${filler}\n\n= ${title}\n\nThe🙂 end.\n`;
 const sourceHash=createHash('sha256').update(source).digest('hex');
 const from=source.indexOf(title),to=from+title.length;
 const doc={sessionId:'reading-fixture',viewInputId:'input-one',path:'/tmp/synthetic/reading.typ',root:'/tmp/synthetic',workspaceId:'synthetic-workspace',nodeId:'synthetic-node',kind:'managed',source,baseId:sourceHash};
 const inventory={root:doc.root,status:'ready',workspaceId:doc.workspaceId,entries:[],warnings:[],complete:true};
 const text=(currentSource,key,str)=>{
   const start=currentSource.indexOf(str),end=start+str.length;
   assert.ok(start>=0 && currentSource.lastIndexOf(str)===start,'rendered fixture text must have one exact source origin');
   return {key,kind:'text',tag:null,text:str,children:[],origin:{path:doc.path,from:start,to:end,utf16From:start,utf16To:end,raw:str,syntaxKind:'text',isMain:true},writable:false,attrs:{}};
 };
 const element=(key,tag,children,attrs={})=>({key,tag,kind:'element',text:null,children,attrs,origin:null,writable:false});
 const project = currentSource => {
   const start=currentSource.indexOf(title);
   const heading={key:'test-heading',kind:'heading',text:title,level:1,generated:false,range:{utf16From:start,utf16To:start+title.length}};
   const children=currentSource.trim().split('\n\n').map((str,i)=>str===`= ${title}`
     ? element(heading.key,'h1',[text(currentSource,'heading-text',title)],{'data-weftext-role':'heading','data-weftext-level':'1'})
     : element('p'+i,'p',[text(currentSource,'t'+i,str)]));
   return {heading,tree:element('doc','div',children)};
 };
 const role={status:'absent',text:null,range:null,construct:null,encoding:null};
 const map={sourceHash,syntaxValid:true,literalRegions:[],structures:[],title:role,subtitle:role,bodyInsertion:null,unavailableReason:null,notes:{sourceHash,syntaxValid:true,entries:[]},headingNumbering:{sourceHash,settings:null,editable:true,frozenEndnotesRequired:false,reason:null},bodyBlocks:[]};
 let holdRender = null;
 await page.route('**/api/**',async route=>{
   const path=new URL(route.request().url()).pathname;
   const body=route.request().postDataJSON()??{};
   const currentSource=body.source??source;
   if (path==='/api/render' && currentSource===holdRender?.source) await holdRender.promise;
   const currentHash=createHash('sha256').update(currentSource).digest('hex');
   const {heading,tree}=project(currentSource);
   const fixtures={
    '/api/bootstrap':{inventory,initialDocument:doc,recoveries:[]},
    '/api/library/open':inventory,
    '/api/render':{ok:true,html:'',tree,diagnostics:[],sourceInfo:{syntaxValid:true,identityStatus:'accepted',types:[],headings:[],links:[],syntaxTokens:[]},dependencies:[],fontFamilies:[],compilerVersion:'injected outline browser fixture',serial:body.serial,source:body.source,headingStructure:{coverage:'complete',truncated:false,items:[heading]}},
    '/api/editor/preview':{ok:true,source:body.proposalSource,serial:body.serial,tree},
    '/api/draft':{ok:true,inputRevision:body.inputRevision,evidence:'savedView'},
    '/api/knowledge/read':{annotations:[],annotationStatus:'valid',warnings:[],errors:[]},
    '/api/editor-map':{...map,sourceHash:currentHash,serial:body.serial},
    '/api/query/embedded/discover':{serial:body.serial,source:body.source,sourceHash:currentHash,syntaxValid:true,occurrences:[]},
   };
   return route.fulfill(path in fixtures ? {json:fixtures[path]}:{status:404,json:{}});
 });
 await page.goto(url);
 await page.locator('.mode-read .flow-document [data-document-node-key="test-heading"]').waitFor();
 const ribbon=page.locator('.workspace-ribbon');
 await ribbon.locator('[data-tab="view"][role="tab"]').click();
 const reader=page.locator('.mode-read .flow-pane');
 const inspector=page.locator('.workspace-dock-right');
 const toggle=ribbon.locator('[data-toggle-side="right"]');
 const para=reader.locator('p').filter({hasText:/^Paragraph 45 before/});
 const geometry=()=>para.evaluate(e=>{
   const pane=e.closest('.flow-pane'), box=pane.getBoundingClientRect(), row=e.getBoundingClientRect();
   return { width:box.width, height:box.height, offset:row.top-box.top, scroll:pane.scrollTop };
 });
 const settled=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 assert.equal(await inspector.isHidden(),true);
 for (const width of [990, 760, 480, 320]) {
   await page.setViewportSize({width,height:760});
   await settled();
   const navigation=page.locator('.workspace-dock-left');
   if (width <= 780) {
     assert.equal(await navigation.isHidden(),true);
     const menu=page.locator('.header-sidebar-toggle');
     await menu.press('Enter');
     await navigation.waitFor();
     assert.ok(await navigation.evaluate(e=>e.contains(document.activeElement)));
     assert.ok(await page.locator('main.workspace').evaluate(e=>e.inert));
     await page.keyboard.press('Tab');
     assert.ok(await navigation.evaluate(e=>e.contains(document.activeElement)), 'Tab advances inside the navigation drawer');
     await page.keyboard.press('Escape');
     assert.ok(await navigation.isHidden());
     assert.ok(await menu.evaluate(e=>e===document.activeElement));
     await page.keyboard.press('Enter');
     await navigation.waitFor();
     assert.equal(await menu.getAttribute('aria-expanded'),'true');
     assert.ok((await navigation.boundingBox()).width>=Math.min(280,width*.85));
     if (width === 320) {
       // A failed open keeps the drawer visible. Its error details must still be reachable.
       const reachable=await page.locator('.toast-host').evaluate(host=>{
         const error=document.createElement('div'), details=document.createElement('details'), summary=document.createElement('summary');
         error.className='toast error toast-with-details';
         details.className='toast-error-details';
         summary.textContent='无法打开笔记，查看详细信息';
         details.append(summary); error.append(details); host.append(error);
         try {
           const box=summary.getBoundingClientRect();
           return document.elementFromPoint(box.x+box.width/2,box.y+box.height/2)===summary;
         } finally { error.remove(); }
       });
       assert.equal(reachable,true,'failure details remain above the navigation drawer');
     }
     await navigation.locator('.sidebar-overlay-close').click();
     assert.equal(await menu.evaluate(e=>e===document.activeElement),true);
     assert.equal(await navigation.evaluate(e=>e.hidden && e.inert),true);
   }
   await reader.evaluate(e=>e.scrollTop=0);
   await settled();
   const box=await reader.boundingBox(), row=await para.boundingBox(), line=box.y+box.height/3;
   await page.mouse.move(box.x+box.width/2,line);
   await page.mouse.wheel(0,Math.round(row.y-line));
   await page.waitForFunction(()=>document.querySelector('.mode-read .flow-pane').scrollTop>500);
   await settled();
   const before=await geometry();
   assert.ok(before.offset>=0 && before.offset<before.height, 'the reference paragraph starts in the reader viewport');
   await toggle.press('Enter');
   await inspector.waitFor({state:'visible'});
   await settled();
   assert.ok(await inspector.evaluate(e=>e.contains(document.activeElement)));
   assert.ok(await page.locator('.workspace-body > .content').evaluate(e=>e.inert));
   assert.equal(await page.locator('.topbar').evaluate(e=>!!e.closest('[inert]')),false);
   await page.keyboard.press('Shift+Tab');
   assert.equal(await reader.evaluate(e=>e.contains(document.activeElement)),false);
   await page.keyboard.press('Escape');
   assert.ok(await inspector.isHidden());
   assert.ok(await toggle.evaluate(e=>e===document.activeElement));
   await page.keyboard.press('Enter');
   await inspector.waitFor();
   const after=await geometry();
   assert.equal(after.width,before.width,`opening the right inspector at ${width}px must not squeeze the reader`);
   assert.ok(Math.abs(after.offset-before.offset)<2, 'same paragraph stays at the same reading line');
   assert.equal(await inspector.evaluate(e=>getComputedStyle(e).position),'absolute');
   const [workspaceRect,inspectorRect]=await Promise.all([page.locator('.workspace-body').boundingBox(),inspector.boundingBox()]);
   assert.ok(inspectorRect.width<=workspaceRect.width && inspectorRect.width>200,'overlay fits within the workspace and remains usable');
   if (width <= 780) {
     await page.locator('.header-sidebar-toggle').click();
     await navigation.waitFor();
     assert.equal(await inspector.isHidden(),true);
     await navigation.locator('.sidebar-overlay-close').click();
   } else await inspector.locator('.inspector-overlay-close').click();
   await inspector.waitFor({state:'hidden'});
   await settled();
   assert.deepEqual(await geometry(),before,'closing preserves the same reader geometry');
   assert.ok(await reader.evaluate(e=>!e.closest('[inert]')));
 }
 await page.setViewportSize({width:1280,height:760});
 await settled();
 assert.equal(await page.locator('.workspace-dock-left').isVisible(),true);
 const wide=await geometry();
 assert.ok(wide.width>800, "at desktop width, the restored sidebar leaves room for reading");
 await toggle.press('Enter');
 await inspector.waitFor({state:'visible'});
 await settled();
 assert.equal(await inspector.evaluate(e=>getComputedStyle(e).position),'relative');
 assert.ok((await geometry()).width < wide.width - 200,'wide workspace still uses an inline inspector');
 await toggle.press('Enter');
 await ribbon.locator('[data-toggle-side="left"]').press('Enter');
 assert.ok((await geometry()).width>1150, 'hiding the desktop sidebar frees its entire track');
 await page.evaluate(()=>sessionStorage.setItem('fixtureMode','source'));
 await page.setViewportSize({width:480,height:800});
 await page.reload();
 const toolbar=page.locator('.workspace-ribbon-panel[data-tab="home"] .source-toolbar');
 await toolbar.waitFor();
 for (const width of [480,390,320]) {
   await page.setViewportSize({width,height:800});
   await settled();
   const panel=toolbar.locator('xpath=ancestor::section[@role="tabpanel"]');
   assert.equal(await panel.evaluate(e=>e.scrollWidth<=e.clientWidth),true,`all editing commands fit at ${width}px`);
   assert.equal(await page.locator('.workspace-dock-left').isHidden(),true);
   const menu=page.locator('.header-sidebar-toggle');
   await menu.click();
   await page.locator('.sidebar-overlay-close').click();
 }
 await page.setViewportSize({width:1280,height:760});
 await settled();
 assert.equal(await page.locator('.workspace-dock-left').isHidden(),true,'drawer toggles preserve a collapsed desktop layout');
 assert.deepEqual(errors,[]);
 console.log('Mounted workspace: drawers retain the reader from 320px through 990px and return to inline layout at 1280px.');
} finally {
 await browser.close();
 await vite.close();
}
