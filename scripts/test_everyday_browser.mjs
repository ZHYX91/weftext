import { spawnServe, serveReady, stopServe, stringifyServeJson } from './_cli_serve.mjs';
import { createdDocument } from './_creation_result.mjs';
// Full stage-one tasks against the supplied candidate, in owned headless Chrome.
// Synthetic text/composition is not real system IME acceptance.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash, randomUUID, randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const require=createRequire(import.meta.url),{chromium}=require(process.env.WEFTEXT_PLAYWRIGHT_MODULE||'playwright');
const exe=path.resolve(process.argv[2]),out=path.resolve(process.argv[3]);await mkdir(out,{recursive:false});
const sha=bytes=>createHash('sha256').update(bytes).digest('hex'),pause=ms=>new Promise(r=>setTimeout(r,ms));
const result={exe,sha256:sha(await readFile(exe)),version:execFileSync(exe,['--version'],{windowsHide:true}).toString().trim(),cases:[],pageErrors:[],httpErrors:[],renders:[],completed:false,limits:['Owned headless Chrome; no OS IME, actual assistive technology, touch device or reference-host comparison.']};
result.frontend=process.env.WEFTEXT_DEV_FRONTEND?'explicit development frontend; not embedded-candidate acceptance':'candidate embedded frontend';if(process.env.WEFTEXT_DEV_FRONTEND)result.limits.push('Explicit development frontend; backend identity remains recorded separately.');
const root=path.join(out,'library'),data=path.join(out,'state');let ownedProcess,base,token,browser,page,vite,stderr='';
const tokens=Object.fromEntries(['alice','reader','admin'].map(actor=>[actor,randomBytes(32).toString('hex')]));
async function start(args=[],hosted=false){const child=spawnServe(exe,['--data-dir',data,...args],{windowsHide:true,stdio:['ignore','pipe','pipe']});ownedProcess=child;let stdout='';child.stdout.on('data',bytes=>stdout+=bytes);child.stderr.on('data',bytes=>stderr+=bytes);for(let i=0;i<300;i++){const found=serveReady(child);if(found){base=found.base;token=found.token;return;}if(child.exitCode!==null)throw Error(stderr);await pause(100);}throw Error('Owned server startup timed out');}
async function stop(){ await stopServe(ownedProcess); ownedProcess=undefined; }
async function api(route,body,actor){const response=await fetch(base+route,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json',...(actor?{Authorization:'Bearer '+tokens[actor]}:{'X-Weftext-Token':token})},body:body===undefined?undefined:JSON.stringify(body)});const value=await response.json();assert.ok(response.ok,JSON.stringify(value));return value;}
async function until(test){let last;for(let i=0;i<300;i++){try{const value=await test();if(value)return value;}catch(error){last=error;}await pause(100);}throw last??Error('Condition timed out');}
const click=(name,host=page)=>host.getByRole('button',{name,exact:true}).click();
const nav=()=>page.getByRole('navigation',{name:'日常导航与命令',exact:true});
const ribbon=()=>page.getByRole('navigation',{name:'文档功能区',exact:true});
async function ribbonTab(name){await ribbon().getByRole('tab',{name,exact:true}).click();const panel=ribbon().getByRole('tabpanel',{name,exact:true});await panel.waitFor({state:'visible'});return panel;}
async function viewMode(name){const panel=await ribbonTab('视图');await click(name,panel);await until(async()=>(await ribbon().getByRole('tabpanel',{name:'视图',exact:true}).getByRole('button',{name,exact:true}).getAttribute('aria-pressed'))==='true');}
async function hostedGeometry(){return page.locator('#workspace').evaluate(workspace=>{const rectangle=element=>{const r=element.getBoundingClientRect();return{x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width,height:r.height};};const navigation=workspace.querySelector('.hosted-navigation'),document=workspace.querySelector('.hosted-document'),header=workspace.querySelector('.hosted-document-bar'),ribbon=workspace.querySelector('.workspace-ribbon'),canvas=workspace.querySelector('.hosted-canvas');if(!navigation||!document||!header||!ribbon||!canvas)throw Error('The actual workspace surfaces are missing');return{workspace:rectangle(workspace),navigation:rectangle(navigation),document:rectangle(document),header:rectangle(header),ribbon:rectangle(ribbon),canvas:rectangle(canvas),viewport:innerWidth,documentScrollWidth:globalThis.document.documentElement.scrollWidth,visibleCommandPanels:[...ribbon.querySelectorAll('[role=tabpanel]')].filter(panel=>!panel.hidden).length};});}
const sourceElement=()=>page.locator('.source-host .cm-content');
async function paragraphContinuity(draft, hosted){
  const src=hosted?page.locator('#source .cm-content'):sourceElement();
  const path=hosted?'/api/hosted/editor/edit':'/api/edit';
  const edit=kind=>page.waitForResponse(r=>r.url().endsWith(path)&&r.request().postDataJSON().intent.kind===kind);
  const focused=value=>until(()=>page.evaluate(value=>{
    const input=document.activeElement;
    return input?.matches('textarea.literal-input')&&!input.readOnly&&input.value===value
      &&input.selectionStart===value.length&&input.selectionEnd===value.length;
  },value));
  const compose=(type,data='')=>page.evaluate(({type,data})=>{
    document.activeElement.dispatchEvent(new CompositionEvent(type,{bubbles:true,data}));
  },{type,data});
  const tails={inline:'#strong[乙]',space:' #strong[乙]',heading:'\r\n  = 第二节\n\n乙',emphasis:'*word*',late:'_word_',early:'*word*'};
  for(const mode of ['paste','delayed','trailing',...Object.keys(tails)]){
    const delayed=mode==='delayed',trailing=mode==='trailing',splitMode=mode in tails;
    const prefix=draft+'\n\n= 段落续写\n\n', tail=tails[mode]??'', before=prefix+'前文'+tail;
    const text=delayed?'\n甲\n乙':trailing?'甲\n乙\n':'甲\n乙';
    await src.press('Control+End');
    if(tail.includes('\r'))await src.evaluate((node,insert)=>{
      const view=node.cmTile.root.view;view.dispatch({changes:{from:view.state.doc.length,insert}});
    },before.slice(draft.length));
    else await page.keyboard.insertText(before.slice(draft.length));
    await expectSource(before,hosted);
    await viewMode(hosted?'V04 可视写作':'可视编辑');
    const append=page.locator('textarea.append-input'), head=prefix+'前文'+(splitMode||!draft.includes('\r\n')?'\n\n':'\r\n\r\n');
    let first,after;
    if(splitMode){
      const body=page.locator('textarea.literal-input[data-source-from="'+prefix.length+'"]');
      await body.press('Control+End');
      if(mode==='late'||mode==='early'){
        let release,held;
        const gate=new Promise(resolve=>{release=resolve;});
        const hold=async route=>{held=await route.fetch();await gate;await route.fulfill({response:held});};
        if(mode==='late')await page.route('**'+path,hold,{times:1});
        const continued=page.waitForResponse(r=>r.url().endsWith(path)&&r.request().postDataJSON().intent.text==='前文\n\nA');
        try{
          await body.press('Enter');
          if(mode==='late')await until(()=>held);
          await page.keyboard.insertText('A');
        }finally{release();}
        const reply=await (await continued).json();
        after=head+'A/**/'+tail;
        assert.equal(reply.source,after);
        assert.ok(reply.map.literalRegions.some(r=>r.role===(mode==='late'?'emph':'strong')&&r.text==='word'));
        await focused('前文\n\nA');
        await viewMode(hosted?'V01 源码':'源码');await expectSource(after,hosted);
        for(const expected of [before,draft]){await src.press('Control+z');await expectSource(expected,hosted);}
        (result.paragraphContinuity??=[]).push({hosted,mode,source:after.slice(prefix.length)});
        continue;
      }
      const split=edit('replaceLiteral');await body.press('Enter');
      first=head+tail;assert.equal((await (await split).json()).source,first);
      await focused('');
      assert.equal(await page.locator('textarea.paragraph-input').evaluate(n=>n===document.activeElement),true);
    }else{
      await append.click();
      let release,held;
      const gate=new Promise(resolve=>{release=resolve;});
      const hold=async route=>{held=await route.fetch();await gate;await route.fulfill({response:held});};
      if(delayed)await page.route('**'+path,hold);
      const insert=edit('insertBlock');
      try{
        // Exercise the paste event sequence without touching the system clipboard.
        await append.evaluate((node,text)=>{
          const data=new DataTransfer();data.setData('text/plain',text);
          if(!node.dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true})))return;
          const init={inputType:'insertFromPaste',data:text,bubbles:true};
          if(!node.dispatchEvent(new InputEvent('beforeinput',{...init,cancelable:true})))return;
          node.setRangeText(text,node.selectionStart,node.selectionEnd,'end');
          node.dispatchEvent(new InputEvent('input',init));
        },text);
        if(delayed){await until(()=>held);await compose('compositionstart');await page.keyboard.insertText('丙');}
      }finally{release();}
      const response=await insert;first=head+text;
      if(delayed)await page.unroute('**'+path,hold);
      assert.equal((await response.json()).source,first);
      if(delayed)await until(()=>append.evaluate((n,end)=>n===document.activeElement&&!n.readOnly&&n.value.endsWith('乙丙')
        &&Number(n.dataset.sourceTo)===end,first.length));
      else await focused(trailing?'':'前文\n\n甲 乙');
    }
    const entry=edit(splitMode||trailing?'insertBlock':'replaceLiteral'), letter=mode==='emphasis'?'A':'丙';
    if(delayed)await compose('compositionend','丙');
    else await page.keyboard.insertText(letter);
    const response=await entry, intent=response.request().postDataJSON().intent;
    if(splitMode)assert.equal(intent.block.kind,'paragraphContinuation');
    after=splitMode?head+letter+(mode==='emphasis'?'/**/':'')+tail:first+(trailing?(draft.includes('\r\n')?'\r\n':'\n'):'')+'丙';
    const reply=await response.json();assert.equal(reply.source,after);
    if(splitMode)assert.ok(reply.map.literalRegions.some(r=>r.role===(mode==='heading'?'heading':'strong')
      &&r.text===(mode==='heading'?'第二节':mode==='emphasis'?'word':'乙')));
    await focused(splitMode?'前文\n\n'+letter:trailing?'前文\n\n甲 乙\n\n丙':delayed?'前文\n\n\n甲 乙丙':'前文\n\n甲 乙丙');
    await viewMode(hosted?'V01 源码':'源码');await expectSource(after,hosted);
    for(const expected of [first,before,draft]){await src.press('Control+z');await expectSource(expected,hosted);}
    (result.paragraphContinuity??=[]).push({hosted,mode,kind:intent.kind,source:after.slice(prefix.length)});
  }
  pass((hosted?'Hosted':'Local')+' visual paragraphs keep soft breaks, continued input and separate Undo steps.');
}
let latestSource='',latestHosted='';
async function expectSource(value,hosted=false){await until(async()=>{const observed=await page.locator(hosted?'#source .cm-content':'.source-host .cm-content').evaluate(element=>{const view=element.cmTile?.root?.view;if(view?.contentDOM!==element)throw Error('Actual CodeMirror editor is unavailable');return view.state.doc.toString();});assert.equal(observed,value);if(hosted)latestHosted=value;else latestSource=value;return true;});}
async function command(label){await page.keyboard.press('Control+Shift+p');const panel=page.getByRole('dialog',{name:'命令',exact:true});await panel.getByRole('searchbox').fill(label);await panel.getByRole('searchbox').press('Enter');await pause(500);console.log('COMMAND',label,'dialogs',await page.locator('dialog[open]').count(),'messages',await page.locator('.toast').allTextContents());}
async function quick(text){await page.keyboard.press('Control+p');const panel=page.getByRole('dialog',{name:'快捷打开',exact:true});await panel.getByRole('searchbox').fill(text);await panel.getByRole('searchbox').press('Enter');}
async function findText(text,hosted=false){const host=hosted?page.locator('#source .cm-content'):sourceElement();await host.click();await page.keyboard.press('Control+f');const search=page.locator('.cm-search input[name=search]');await search.fill(text);await search.press('End');await search.press('Enter');await search.press('Escape');assert.equal(await host.evaluate(element=>{const view=element.cmTile.root.view;return view.state.sliceDoc(view.state.selection.main.from,view.state.selection.main.to);}),text);}
const retiredPages=new WeakSet();
let observationPhase='ordinary-tasks';const requestPhases=new WeakMap();
const observations=new Set(),cancelledRuns=new Set();
const inFlight=new Set(), intentionalLoss=new WeakSet();
const hostedRequests = new WeakMap(), hostedAttempts = result.hostedAttempts = [];
let sequence = 0;
function verifyHostedAttempts() {
  for (const attempt of hostedAttempts) {
    const {route,status,code} = attempt;
    if (route === '/api/hosted/close' || !(status === 429 && code === 'busy' ||
        status === 410 && code === 'sessionExpired' || status === 409 && code === 'stale_draft')) continue;
    const proof = hostedAttempts.find(next => {
      if (next.session !== attempt.session || next.start <= attempt.start) return false;
      if (next.route === '/api/hosted/close') {
        if (next.closed) return next.start < attempt.end;
        // The policy commit invalidates the active session before the UI can
        // release it. Require both the overlap and its exact expired receipt.
        return status === 410 && attempt.start < result.revocation.end && attempt.end > result.revocation.start &&
          next.start > result.revocation.start && next.status === 410 && next.code === 'sessionExpired';
      }
      if (status === 410 || !next.rendered || next.route !== route) return false;
      return next.serial > attempt.serial || next.start > attempt.end && next.input === attempt.input;
    });
    assert.ok(proof, 'Unconfirmed hosted response: ' + JSON.stringify(attempt));
    attempt.proof = proof.start;
  }
}
let lastApiActivity=performance.now();
async function retire(target) {
  // An empty set between the policy refresh and its follow-up requests is
  // transient. Require a quiet interval without discarding any late request.
  lastApiActivity=performance.now();
  await until(()=>inFlight.size===0 && observations.size===0 && performance.now()-lastApiActivity>=500);
  retiredPages.add(target);
  await target.close();
  await until(()=>observations.size===0);
  assert.deepEqual([...inFlight].map(request=>new URL(request.url()).pathname),[]);
}
function observe(target){
  target.on('request',request=>{
    if (!new URL(request.url()).pathname.startsWith('/api/')) return;
    lastApiActivity=performance.now();
    requestPhases.set(request,observationPhase);
    inFlight.add(request);
    const route = new URL(request.url()).pathname;
    if (['/api/hosted/editor/render','/api/hosted/query/embedded/discover','/api/hosted/close'].includes(route)) {
      const body = request.postDataJSON();
      const attempt = {route,start:++sequence,session:sha(body.sessionId),serial:body.serial,input:sha(JSON.stringify(body))};
      hostedRequests.set(request,attempt);
      hostedAttempts.push(attempt);
    }
  });
  target.on('requestfinished',request=>{if(inFlight.delete(request))lastApiActivity=performance.now();});
  target.on('requestfailed',request=>{
    const route=new URL(request.url()).pathname;
    if(!inFlight.delete(request)){
      (result.resourceFailures??=[]).push({route,error:request.failure()?.errorText,retired:retiredPages.has(target)});
      return;
    }
    lastApiActivity=performance.now();
    (result.requestFailures??=[]).push({route,error:request.failure()?.errorText,
      injected:intentionalLoss.has(request),retired:retiredPages.has(target)});
  });
  target.on('pageerror',e=>result.pageErrors.push(String(e)));target.on('response',response=>{
  const observation=(async()=>{try{const route=new URL(response.url()).pathname;if(!route.startsWith('/api/'))return;const body=response.request().postDataJSON();
  const attempt = hostedRequests.get(response.request());
  if (attempt) {
    attempt.end = ++sequence;
    attempt.status = response.status();
    const reply = await response.json();
    if (!response.ok()) attempt.code = reply.error?.code;
    else if (route === '/api/hosted/close') attempt.closed = reply.closed === true;
    else if (route === '/api/hosted/editor/render')
      attempt.rendered = reply.ok === true && reply.serial === body.serial && reply.source === body.source;
  }
  if(route==='/api/query/cancel' && response.status()===200 && typeof body?.runId==='string'
      && (await response.json())?.status==='cancelled') cancelledRuns.add(body.runId);
  if(response.status()>=400){const event={route,queryRun:response.request().headers()['x-weftext-query-run'],status:response.status(),body:await response.text(),phase:requestPhases.get(response.request())};result.httpErrors.push(event);if(route==='/api/query/embedded/run'){event.requestBasis={sessionId:body?.sessionId,serial:body?.serial,source:body?.source,occurrenceId:body?.occurrenceId};try{event.afterResponseObservation={source:await target.evaluate(()=>document.querySelector('.source-host .cm-content')?.cmTile?.root?.view?.state.doc.toString()??null),meaning:'Post-response DOM observation; this is not the consumer gate execution time.'};}catch(error){event.afterResponseObservation={unavailable:String(error),retired:retiredPages.has(target)||target.isClosed()};}}}if(['/api/render','/api/hosted/editor/render'].includes(route)&&response.ok()){const returned=await response.json();const proof={route,sessionId:body.sessionId,serial:body.serial,source:body.source,returnedSource:returned.source,returnedSerial:returned.serial,ok:returned.ok};result.renders.push(proof);if(returned.source===body.source&&returned.serial===body.serial){const actual=await target.evaluate(hosted=>{const element=document.querySelector(hosted?'#source .cm-content':'.source-host .cm-content');return element?.cmTile?.root?.view?.state.doc.toString()??null;},route.includes('hosted'));proof.matchesCurrentEditor=actual===body.source;if(actual===body.source){if(route.includes('hosted'))latestHosted=body.source;else latestSource=body.source;}}}}catch(error){const retired=retiredPages.has(target)||target.isClosed();const field=retired?'retiredObservations':'observerErrors';(result[field]??=[]).push(String(error));}})();
  observations.add(observation);
  void observation.finally(()=>observations.delete(observation));
});}
async function frontend(hosted=false){if(!process.env.WEFTEXT_DEV_FRONTEND)return base+(hosted?'':'');await vite?.close();const repo=path.resolve(import.meta.dirname,'..');const{createServer}=await import(pathToFileURL(path.join(repo,'app/node_modules/vite/dist/node/index.js')).href);const proxy={target:base,changeOrigin:true,configure(instance){instance.on('proxyReq',(req,incoming)=>{if(incoming.headers.origin)req.setHeader('Origin',base);});}};vite=await createServer({root:path.join(repo,'app'),configFile:false,server:{host:'127.0.0.1',port:0,hmr:false,proxy:{'/api':proxy,'/fonts':proxy}}});await vite.listen();return 'http://127.0.0.1:'+vite.httpServer.address().port+(hosted?'/hosted.html':'');}
async function readOwnedFile(name){for(let attempt=0;attempt<20;attempt++){try{return await readFile(name,'utf8');}catch(error){if(!['EBUSY','EACCES'].includes(error.code)||attempt===19)throw error;(result.fileReadRetries??=[]).push({name,attempt,code:error.code});await pause(100);}}}
const pass=message=>{result.cases.push(message);console.log('PASS',message);};
try{
  await start();await api('/api/library/create',{path:root,operationId:randomUUID()});
  const schema=await api('/api/data/schema',{root}),schemaOp=randomUUID(),plan=await api('/api/data/schema/prepare',{root,source:schema.source,beforeSource:schema.source,beforeRevision:schema.revision,operationId:schemaOp});await api('/api/data/schema/install',{operationId:schemaOp,planId:plan.planId});
  const a=createdDocument(await api('/api/note/create',{root,parent:root,name:'TEST-A',operationId:randomUUID()})),b=createdDocument(await api('/api/note/create',{root,parent:root,name:'TEST-B',operationId:randomUUID()}));
  const originalA=a.source+'\n\n= 甲标题\n\n甲正文😀\n\n尾段甲\n\n甲\\#乙\\u{23}丙\n\n= 空行测试\n\n甲\r\n\r\n乙\n\n= 后文\n\n'+Array.from({length:80},(_,index)=>'TEST 滚动样本 '+index).join('\n\n'),originalB=b.source+'\n\n= 乙标题\n\n乙正文';
  for(const[doc,source]of[[a,originalA],[b,originalB]])await api('/api/save',{sessionId:doc.sessionId,baseId:doc.baseId,source,operationId:randomUUID()});
  // The current node's own author file is not a selectable child.
  for (const name of ['TEST-child', 'TEST-sibling'])
    createdDocument(await api('/api/note/create',{root,parent:path.dirname(a.path),name,operationId:randomUUID()}));
  const budgetDocs=[];for(let index=1;index<=15;index++){const name='TEST-budget-'+String(index).padStart(2,'0');budgetDocs.push(createdDocument(await api('/api/note/create',{root,parent:root,name,operationId:randomUUID()})));}
  await stop();await start(['--open',a.path,'--root',root]);
  browser=await chromium.launch({headless:true,...(process.env.WEFTEXT_BROWSER_EXECUTABLE?{executablePath:process.env.WEFTEXT_BROWSER_EXECUTABLE}:{channel:'chrome'})});result.browser=browser.version();page=await browser.newPage({viewport:{width:1440,height:1000}});page.setDefaultTimeout(30000);observe(page);
  await page.goto(await frontend()+'/#token='+token);await viewMode('源码');await expectSource(originalA);
  await sourceElement().click();await page.keyboard.press('Control+End');await page.keyboard.insertText(' 本地草稿😀');const draftA=originalA+' 本地草稿😀';await expectSource(draftA);
  await page.getByLabel('搜索文件名与标题',{exact:true}).fill('TEST');
  const retainedPosition=await sourceElement().evaluate(element=>{const view=element.cmTile.root.view;view.scrollDOM.scrollTop=400;const preview=document.querySelector('.preview-pane');if(preview)preview.scrollTop=800;return{selection:{from:view.state.selection.main.from,to:view.state.selection.main.to},sourceScroll:view.scrollDOM.scrollTop,previewScroll:preview?.scrollTop??0};});
  await quick('TEST-B');await expectSource(originalB);assert.equal(await page.locator('.preview-pane').evaluate(element=>element.scrollTop),0);await click('返回',nav());await expectSource(draftA);await until(async()=>Math.abs((await page.locator('.preview-pane').evaluate(element=>element.scrollTop))-retainedPosition.previewScroll)<12);const returnedPosition=await sourceElement().evaluate(element=>{const view=element.cmTile.root.view;return{selection:{from:view.state.selection.main.from,to:view.state.selection.main.to},sourceScroll:view.scrollDOM.scrollTop,previewScroll:document.querySelector('.preview-pane')?.scrollTop??0};});assert.deepEqual(returnedPosition.selection,retainedPosition.selection);assert.ok(Math.abs(returnedPosition.sourceScroll-retainedPosition.sourceScroll)<12,JSON.stringify({retainedPosition,returnedPosition}));assert.ok(Math.abs(returnedPosition.previewScroll-retainedPosition.previewScroll)<12,JSON.stringify({retainedPosition,returnedPosition}));result.positionProof={retainedPosition,returnedPosition};
  assert.equal(await page.getByLabel('搜索文件名与标题',{exact:true}).inputValue(),'TEST');
  await sourceElement().click();await page.keyboard.press('Control+z');await expectSource(originalA);await page.keyboard.press('Control+y');await expectSource(draftA);
  assert.equal(await readOwnedFile(a.path),originalA);pass('Quick open, back/forward preserve exact Draft, per-document Undo and filename-filter context; no implicit disk save.');
  await command('插入普通段落');await page.getByRole('textbox',{name:'新内容',exact:true}).fill('TEST 新段落');await click('添加',page.getByRole('dialog',{name:'添加内容',exact:true}));await until(()=>latestSource.includes('TEST\\u{20}新段落'));
  await sourceElement().click();await page.keyboard.press('Control+z');await expectSource(draftA);pass('Searchable insertion uses one native Draft edit and one Undo.');
  await findText('甲正文😀');await command('当前块转换为一级标题');await expectSource(draftA.replace('甲正文😀','= 甲正文😀'));await sourceElement().click();await page.keyboard.press('Control+z');await expectSource(draftA);
  await findText('甲正文😀');await command('当前块上移');await expectSource(draftA.replace('= 甲标题\n\n甲正文😀','甲正文😀\n\n= 甲标题'));await sourceElement().click();await page.keyboard.press('Control+z');await expectSource(draftA);pass('Ordinary block conversion/move and one-step Undo preserve all nonselected bytes and emoji.');
  // Undo may restore the block selection. Place a caret in ordinary text for insertion.
  await findText('甲正文😀');await page.keyboard.press('ArrowRight');
  await command('插入章节标题');await page.getByRole('textbox',{name:'新内容',exact:true}).fill('未应用提案');await click('取消',page.getByRole('dialog',{name:'添加内容',exact:true}));await expectSource(draftA);
  const linkDialog=page.getByRole('dialog',{name:'插入链接',exact:true});
  const display=linkDialog.getByLabel('显示文字',{exact:true});
  const escaped='甲\\#乙\\u{23}丙';
  await findText(escaped);
  await click('链接',(await ribbonTab('开始')).getByRole('toolbar',{name:'源码格式工具',exact:true}));
  assert.equal(await display.inputValue(),escaped);
  await click('取消',linkDialog);
  await expectSource(draftA);
  await viewMode('可视编辑');
  const insertPanel=await ribbonTab('插入');
  const visualInput=page.locator(`.mode-write textarea.literal-input[data-source-from="${draftA.indexOf('甲正文😀')}"]`);
  await visualInput.press('Control+Home');
  for(let i=0;i<4;i++)await visualInput.press('ArrowDown');
  // Hold the real native replacement while selecting the newly typed text.
  let releaseEdit,receivedEdit=false;
  const editRelease=new Promise(resolve=>{releaseEdit=resolve;});
  const holdEdit=async route=>{
    if(route.request().postDataJSON().intent.kind!=='replaceLiteral')return route.continue();
    const response=await route.fetch();
    receivedEdit=true;
    await editRelease;
    await route.fulfill({response});
  };
  await page.route('**/api/edit',holdEdit);
  try{
    await page.keyboard.insertText('新');
    await visualInput.press('Home');
    await visualInput.press('Shift+End');
    assert.equal(await visualInput.evaluate(node=>node.value.slice(node.selectionStart,node.selectionEnd)),'新甲#乙#丙');
    await until(()=>receivedEdit);
    await page.getByRole('button',{name:'打开源码编辑',exact:true}).first().click();
    await page.locator('.toast').filter({hasText:'正在更新可编辑的内容'}).waitFor();
    assert.ok(await visualInput.evaluate(node=>document.activeElement===node && node.value.includes('新甲#乙#丙')));
    await click('链接',insertPanel);
    assert.equal(await linkDialog.count(),0);
  }finally{releaseEdit();}
  await linkDialog.waitFor();
  await page.unroute('**/api/edit',holdEdit);
  assert.equal(await display.inputValue(),'新甲#乙#丙');
  await linkDialog.locator('select.link-targets').selectOption(b.path);
  const setLink=page.waitForResponse(r=>r.url().endsWith('/api/edit')&&r.request().postDataJSON().intent.kind==='setLink');
  await click('插入',linkDialog);
  const applied=await setLink;
  assert.equal(applied.status(),200,await applied.text());
  const visualDraft=draftA.replace(escaped,'新'+escaped);
  const visualLink=visualDraft.replace('新'+escaped,'#link("../TEST-B/TEST-B.typ")[新'+escaped+']');
  assert.equal((await applied.json()).source,visualLink);
  result.visualLink={visible:'新甲#乙#丙',raw:applied.request().postDataJSON().intent.range.raw,status:applied.status()};
  assert.equal(result.visualLink.raw,'新'+escaped);
  await viewMode('源码');
  await expectSource(visualLink);
  await sourceElement().focus();
  await page.keyboard.press('Control+z');await expectSource(visualDraft);
  await page.keyboard.press('Control+z');await expectSource(draftA);
  assert.equal(await readOwnedFile(a.path),originalA);
  pass('Visual link insertion waits for pending literal text, shows the decoded selection and preserves both native escapes. Undo separates the link and typing.');
  // Hold the real successful result while another edit waits behind the command.
  await viewMode('可视编辑');
  const latePanel=await ribbonTab('插入');
  await visualInput.press('Control+Home');
  await visualInput.press('Shift+End');
  await click('链接',latePanel);
  assert.equal(await display.inputValue(),'甲正文😀');
  await linkDialog.locator('select.link-targets').selectOption(b.path);
  let releaseLink,linkResponse;
  const linkRelease=new Promise(resolve=>{releaseLink=resolve;});
  const holdLink=async route=>{
    if(route.request().postDataJSON().intent.kind!=='setLink')return route.continue();
    linkResponse=await route.fetch();
    await linkRelease;
    await route.fulfill({response:linkResponse});
  };
  await page.route('**/api/edit',holdLink);
  const typedDraft=draftA.replace('甲正文😀','后续中文甲正文😀');
  const edits=[];
  const observeEdit=request=>{if(request.url().endsWith('/api/edit'))edits.push(request.postDataJSON().intent.kind);};
  page.on('request',observeEdit);
  try{
    await click('插入',linkDialog);
    await linkDialog.waitFor({state:'hidden'});
    await until(()=>linkResponse);
    assert.equal(linkResponse.status(),200);
    assert.equal((await linkResponse.json()).source,draftA.replace('甲正文😀','#link("../TEST-B/TEST-B.typ")[甲正文😀]'));
    await visualInput.click();
    await visualInput.press('Control+Home');
    await page.keyboard.insertText('后续中文');
    assert.ok((await visualInput.inputValue()).startsWith('后续中文甲正文😀'));
    await visualInput.blur();
    assert.deepEqual(edits,['setLink']);
  }finally{releaseLink();}
  await viewMode('源码');
  await page.unroute('**/api/edit',holdLink);
  page.off('request',observeEdit);
  await expectSource(typedDraft);
  result.lateLink={edits,heldStatus:linkResponse.status()};
  assert.deepEqual(edits,['setLink','replaceLiteral']);
  await sourceElement().focus();await page.keyboard.press('Control+z');await expectSource(draftA);
  assert.equal(await readOwnedFile(a.path),originalA);
  pass('A delayed native link result cannot overwrite text entered after dialog dismissal. One Undo removes only the later typing.');
  {
    const paragraphs='甲\n\n乙', prefix=draftA+'\n\n= 跨段链接\n\n';
    const before=prefix+paragraphs, expected=prefix+'#link("../TEST-B/TEST-B.typ")['+paragraphs+']';
    const mapped=page.waitForResponse(r=>r.url().endsWith('/api/editor-map')&&r.request().postDataJSON().source===before&&r.ok());
    await sourceElement().press('Control+End');
    await page.keyboard.insertText(before.slice(draftA.length));
    await expectSource(before);
    const regions=(await (await mapped).json()).literalRegions.filter(region=>region.range.utf16From===prefix.length);
    assert.equal(regions.length,1);
    const region=regions[0];
    assert.equal(region.role,'body');
    assert.equal(region.range.writable,true);
    assert.equal(region.range.raw,paragraphs);
    assert.equal(region.text,paragraphs);
    assert.deepEqual(region.paragraphBreaks.map(breakRange=>breakRange.raw),['\n\n']);
    await viewMode('可视编辑');
    const panel=await ribbonTab('插入');
    const body=page.locator('.mode-write textarea.literal-input[data-source-from="'+prefix.length+'"]');
    assert.equal(await body.inputValue(),paragraphs);
    await body.press('Control+a');
    assert.equal(await body.evaluate(node=>node.value.slice(node.selectionStart,node.selectionEnd)),paragraphs);
    await click('链接',panel);
    assert.equal(await display.inputValue(),paragraphs);
    await linkDialog.locator('select.link-targets').selectOption(b.path);
    const edited=page.waitForResponse(r=>r.url().endsWith('/api/edit')&&r.request().postDataJSON().intent.kind==='setLink');
    await click('插入',linkDialog);
    const reply=await edited, intent=reply.request().postDataJSON().intent;
    assert.deepEqual(intent,{kind:'setLink',range:region.range,target:'../TEST-B/TEST-B.typ'});
    result.paragraphLink={status:reply.status(),intent};
    assert.equal(reply.status(),200);
    assert.equal((await reply.json()).source,expected);
    await viewMode('源码');
    await expectSource(expected);
    const link=page.locator('.preview-pane a').filter({hasText:'甲乙'});
    await link.waitFor();
    assert.deepEqual(await link.locator('p').allTextContents(),['甲','乙']);
    await sourceElement().focus();await page.keyboard.press('Control+z');await expectSource(before);
    await page.keyboard.press('Control+z');await expectSource(draftA);
    assert.equal(await readOwnedFile(a.path),originalA);
    pass('One visual selection links two body paragraphs without rewriting the label. Preview keeps both paragraphs and Undo removes just the link.');
  }
  {
    const raw='甲\r\n\r\n乙', visible='甲\n\n乙';
    await viewMode('可视编辑');
    const input=page.locator('.mode-write textarea.literal-input[data-source-from="'+draftA.indexOf(raw)+'"]');
    assert.equal(await input.inputValue(),visible);
    await input.press('Control+Home');
    await input.press('Shift+ArrowRight');
    assert.equal(await input.evaluate(node=>node.value.slice(node.selectionStart,node.selectionEnd)),'甲');
    await input.press('ArrowDown');
    assert.deepEqual(await input.evaluate(node=>[node.selectionStart,node.selectionEnd]),[2,2]);
    const panel=await ribbonTab('插入');
    await click('链接',panel);
    const refused=page.locator('.toast').filter({hasText:'无法确认这段文字在源码里的位置。'});
    await refused.first().waitFor();
    assert.equal(await linkDialog.count(),0);
    await input.press('Control+End');
    await input.press('Shift+ArrowLeft');
    assert.equal(await input.evaluate(node=>node.value.slice(node.selectionStart,node.selectionEnd)),'乙');
    await click('链接',panel);
    assert.equal(await display.inputValue(),'乙');
    await click('取消',linkDialog);
    await viewMode('源码');await expectSource(draftA);
    assert.equal(await readOwnedFile(a.path),originalA);
    pass('An unmappable blank-line caret refuses the old selection after ribbon blur. A fresh visual selection opens the correct link label.');
  }
  {
    const raw='甲\r\n\r\n乙', visible='甲\n\n乙';
    await viewMode('可视编辑');
    const panel=await ribbonTab('插入');
    const input=page.locator('.mode-write textarea.literal-input[data-source-from="'+draftA.indexOf(raw)+'"]');
    assert.equal(await input.inputValue(),visible);
    // Click just before 乙 on the third displayed line, keeping the toolbar open.
    const point=await input.evaluate(node=>{
      const css=getComputedStyle(node);
      return {x:parseFloat(css.paddingLeft)+1,y:parseFloat(css.paddingTop)+2.5*parseFloat(css.lineHeight)};
    });
    const caret=()=>input.evaluate(node=>[node.selectionStart,node.selectionEnd,document.activeElement===node]);
    await input.press('Control+Home');
    await input.press('Shift+ArrowRight');
    assert.deepEqual(await caret(),[0,1,true]);
    await input.click({position:point});
    assert.deepEqual(await caret(),[3,3,true]);
    await click('链接',panel);
    assert.equal(await display.inputValue(),'');
    await linkDialog.locator('select.link-targets').selectOption(b.path);
    await display.fill('鼠标位置');
    const edited=page.waitForResponse(r=>r.url().endsWith('/api/edit')&&r.request().postDataJSON().intent.kind==='setLink');
    await click('插入',linkDialog);
    const reply=await edited, {intent}=reply.request().postDataJSON();
    assert.equal(reply.status(),200);
    const at=draftA.indexOf(raw)+raw.indexOf('乙');
    assert.equal(intent.range.raw,'');
    assert.equal(intent.range.utf16From,at);
    assert.equal(intent.range.utf16To,at);
    assert.equal(intent.text,'鼠标位置');
    const expected=draftA.slice(0,at)+'#link("../TEST-B/TEST-B.typ")[鼠标位置]'+draftA.slice(at);
    assert.equal((await reply.json()).source,expected);
    await viewMode('源码');await expectSource(expected);
    await sourceElement().focus();await page.keyboard.press('Control+z');await expectSource(draftA);
    assert.equal(await readOwnedFile(a.path),originalA);
    pass('A direct click on the link tool inserts at the live pointer caret without replacing the previous selection.');
  }
  {
    const append=page.locator('.mode-write textarea.append-input');
    for(const [tail,kind] of [['= 标题','direct'],['- 事项','tab'],['= 返回标题','tree'],['= 行内标题','inline']]){
      const before=draftA+'\n\n'+tail;
      await sourceElement().press('Control+End');await page.keyboard.insertText('\n\n'+tail);
      await expectSource(before);
      await viewMode('可视编辑');
      const panel=await ribbonTab('插入');
      await append.click();
      assert.equal(await append.inputValue(),'');
      assert.equal(await append.getAttribute('data-source-from'),String(before.length));
      if(kind==='tab'){
        await append.press('Tab');
        assert.equal(await append.evaluate(node=>document.activeElement===node),false);
      }
      if(kind==='inline'){
        const earlier=page.locator('.mode-write textarea.literal-input:not(.append-input)[data-source-to="'+before.length+'"]');
        await earlier.press('Control+End');
        assert.equal(await earlier.evaluate(node=>node.selectionStart===node.value.length),true);
      }
      if(kind==='tree'||kind==='inline'){
        await quick('TEST-B');await expectSource(originalB);
        if(kind==='tree')await page.locator('.file-tree .tree-row').filter({has:page.locator('.tree-name',{hasText:'TEST-A'})}).click();
        else await quick('TEST-A');
        await page.locator('.document-tab.selected').filter({hasText:'TEST-A'}).waitFor();
        await append.waitFor();
        await until(()=>append.evaluate((node,inline)=>{
          const current=document.activeElement;
          return inline?current?.matches('textarea.literal-input:not(.append-input)')&&current.dataset.sourceTo===node.dataset.sourceFrom
            &&current.selectionStart===current.value.length&&current.selectionEnd===current.value.length:current===node;
        },kind==='inline'));
        await ribbonTab('插入');
      }
      await click('链接',panel);
      assert.equal(await display.inputValue(),'');
      await linkDialog.getByLabel('目标地址',{exact:true}).fill('B.typ');
      await display.fill('资料');
      const edited=page.waitForResponse(r=>r.url().endsWith('/api/edit')&&['setLink','insertBlock'].includes(r.request().postDataJSON().intent.kind));
      await click('插入',linkDialog);
      const reply=await edited, {intent}=reply.request().postDataJSON();
      assert.equal(reply.status(),200);
      const actual=(await reply.json()).source;
      (result.appendLinks??=[]).push({tail,kind,intent,actual:actual.slice(draftA.length)});
      if(kind==='inline'){
        assert.equal(intent.kind,'setLink');
        assert.equal(intent.range.raw,'');
        assert.equal(intent.range.utf16From,before.length);
      }else{
        assert.deepEqual(intent,{kind:'insertBlock',at:Buffer.byteLength(before),block:{kind:'link',target:'B.typ',text:'资料'}});
      }
      const gap=kind==='inline'?'':before.includes('\r\n')?'\r\n\r\n':'\n\n';
      assert.equal(actual,before+gap+'#link("B.typ")[资料]');
      await viewMode('源码');await expectSource(actual);
      await sourceElement().focus();await page.keyboard.press('Control+z');await expectSource(before);
      await page.keyboard.press('Control+z');await expectSource(draftA);
      assert.equal(await readOwnedFile(a.path),originalA);
    }
    pass('The new paragraph slot and the preceding literal end keep distinct link positions at the same source offset.');
  }
  {
    const prefix=draftA+'\n\n= 连续写作\n\n', before=prefix+'甲';
    const body=page.locator('.mode-write textarea.literal-input:not(.append-input)[data-source-from="'+prefix.length+'"]');
    const focusedAtEnd=text=>page.evaluate(text=>{
      const node=document.activeElement;
      return node?.matches('textarea.literal-input:not(.append-input)')&&!node.readOnly&&node.value===text
        &&node.selectionStart===text.length&&node.selectionEnd===text.length;
    },text);
    for(const [mode,tail] of [['append',''],['enter',''],['delayed',''],['section','\n\n= 第二节\n\n末段'],['enter','\n'],['enter','\r\n']]){
      const enter=mode==='enter'||mode==='section', delayed=mode==='delayed'||mode==='section';
      const append=page.locator(tail?'.mode-write textarea.paragraph-input':'.mode-write textarea.append-input');
      const focusedSlot=()=>until(()=>append.evaluate((node,at)=>node===document.activeElement&&!node.readOnly
        &&node.value===''&&Number(node.dataset.sourceFrom)===at&&Number(node.dataset.sourceTo)===at,head.length));
      const compose=(type,data='')=>append.evaluate((node,{type,data})=>node.dispatchEvent(new CompositionEvent(type,{bubbles:true,data})),{type,data});
      const gap=enter?'\n\n':'\r\n\r\n', head=before+gap, first=head+'乙';
      await sourceElement().press('Control+End');
      const fixture=before.slice(draftA.length)+tail;
      // Chromium normalizes CRLF on insertText. Seed those exact fixture bytes
      // in the source editor before switching to real visual input.
      if(tail==='\r\n')await sourceElement().evaluate((node,insert)=>{
        const view=node.cmTile.root.view;
        view.dispatch({changes:{from:view.state.doc.length,insert}});
      },fixture);
      else await page.keyboard.insertText(fixture);
      await expectSource(before+tail);await viewMode('可视编辑');
      if(enter){
        await body.press('Control+End');await body.press('Enter');
        await focusedSlot();
        if(mode==='section'){
          await quick('TEST-B');await page.locator('.document-tab.selected').filter({hasText:'TEST-B'}).waitFor();
          await quick('TEST-A');await page.locator('.document-tab.selected').filter({hasText:'TEST-A'}).waitFor();
          await focusedSlot();
        }
      }else await append.click();
      let release,held;
      const gate=new Promise(resolve=>{release=resolve;});
      const hold=async route=>{
        if(route.request().postDataJSON().intent.kind!=='insertBlock')return route.continue();
        held=await route.fetch();await gate;await route.fulfill({response:held});
      };
      if(delayed)await page.route('**/api/edit',hold);
      const edit=kind=>page.waitForResponse(r=>r.url().endsWith('/api/edit')&&r.request().postDataJSON().intent.kind===kind);
      const inserted=edit('insertBlock');
      try{
        await compose('compositionstart');await page.keyboard.insertText('乙');await compose('compositionend','乙');
        if(delayed){
          await until(()=>held);await compose('compositionstart');await page.keyboard.insertText('丙');
        }
      }finally{release();}
      const response=await inserted, native=await response.json();
      if(delayed)await page.unroute('**/api/edit',hold);
      assert.equal(response.status(),200);assert.equal(native.source,first+tail);
      assert.equal(response.request().postDataJSON().intent.at,Buffer.byteLength(enter?head:before));
      const joined=native.map.literalRegions.filter(r=>r.range.utf16From===prefix.length&&r.range.utf16To===first.length);
      assert.equal(joined.length,1);assert.equal(joined[0].text,'甲\n\n乙');assert.equal(joined[0].paragraphBreaks[0].raw,gap);
      if(!delayed)await until(()=>focusedAtEnd('甲\n\n乙'));
      else{
        await until(()=>append.evaluate((node,end)=>node===document.activeElement&&node.value==='乙丙'&&!node.readOnly&&Number(node.dataset.sourceTo)===end,first.length));
      }
      const continued=edit('replaceLiteral');
      if(delayed)await compose('compositionend','丙');
      else await page.keyboard.insertText('丙');
      const next=await continued;
      assert.deepEqual(next.request().postDataJSON().intent,{kind:'replaceLiteral',range:joined[0].range,text:'甲\n\n乙丙'});
      assert.equal((await next.json()).source,first+'丙'+tail);
      await until(()=>focusedAtEnd('甲\n\n乙丙'));
      if(tail){
        await page.keyboard.press('Control+z');await until(()=>focusedAtEnd('甲\n\n乙'));
        await page.keyboard.press('Control+z');await focusedSlot();
        await page.keyboard.press('Control+z');await until(()=>focusedAtEnd('甲'));
        await viewMode('源码');await expectSource(before+tail);
      }else{
        await viewMode('源码');await expectSource(first+'丙');
        await sourceElement().focus();await page.keyboard.press('Control+z');await expectSource(first);
        await page.keyboard.press('Control+z');await expectSource(enter?head:before);
        if(enter){await page.keyboard.press('Control+z');await expectSource(before);}
      }
      await sourceElement().press('Control+z');await expectSource(draftA);
      assert.equal(await readOwnedFile(a.path),originalA);
    }
    pass('Paragraphs before a section or final newline and at EOF preserve continued typing, tab focus, IME and Undo.');
  }
  await paragraphContinuity(draftA,false);
  {
    const prefix=draftA+'\n\n= 续写段首\n\n', tail='\n\n= 后续章节\n\n末段';
    const body=page.locator('.mode-write textarea.literal-input[data-source-from="'+prefix.length+'"]');
    const focused=(value,caret)=>until(()=>page.evaluate(({value,caret})=>{
      const node=document.activeElement;
      return node?.matches('textarea.literal-input')&&!node.readOnly&&node.value===value&&node.selectionStart===caret&&node.selectionEnd===caret;
    },{value,caret}));
    const edited=()=>page.waitForResponse(r=>r.url().endsWith('/api/edit')&&['replaceLiteral','insertBlock'].includes(r.request().postDataJSON().intent.kind));
    for(const [raw,start,end,key,split,visible,caret,continued] of [
      ['甲',0,0,'Enter','\n\n甲','甲',0,'\n\n丙甲'],
      ['甲\n\n乙',0,1,'Delete','\n\n乙','',0,'丙\n\n乙'],
      ['甲乙',0,2,'Enter','\n\n','',0,'\n\n丙'],
      ['甲\n\n乙',1,1,'Enter','甲\n\n\n\n乙','甲\n\n\n\n乙',3,'甲\n\n丙\n\n乙'],
      ['甲\r\n\n乙',2,2,'Enter','甲\r\n\n\n\n乙','甲\n\n\n\n乙',4,'甲\r\n\n\n丙\n乙'],
      ['甲\r\n\r\n乙',3,3,'Enter','甲\r\n\r\n\n\n乙','甲\n\n\n\n乙',5,'甲\r\n\r\n\n\n丙乙'],
    ]){
      const before=prefix+raw+tail;
      await sourceElement().press('Control+End');
      await sourceElement().evaluate((node,insert)=>{
        const view=node.cmTile.root.view;
        view.dispatch({changes:{from:view.state.doc.length,insert}});
      },before.slice(draftA.length));
      await expectSource(before);await viewMode('可视编辑');
      await body.evaluate((node,[from,to])=>{node.focus();node.setSelectionRange(from,to);},[start,end]);
      const first=edited();await page.keyboard.press(key);
      assert.equal((await (await first).json()).source,prefix+split+tail);
      await focused(visible,caret);
      const next=edited();
      await page.evaluate(()=>document.activeElement.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true})));
      await page.keyboard.insertText('丙');
      await page.evaluate(()=>document.activeElement.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true,data:'丙'})));
      assert.equal((await (await next).json()).source,prefix+continued+tail);
      await viewMode('源码');await expectSource(prefix+continued+tail);
      await sourceElement().press('Control+z');await expectSource(prefix+split+tail);
      await page.keyboard.press('Control+z');await expectSource(before);
      await page.keyboard.press('Control+z');await expectSource(draftA);
    }
    pass('Paragraph starts, emptied bodies and repeated mixed line endings preserve the exact visual caret and per-edit Undo.');
  }
  {
    const before=draftA+'\n\n= 回写定位\n\n甲乙', start=before.lastIndexOf('甲乙');
    await sourceElement().press('Control+End');await page.keyboard.insertText(before.slice(draftA.length));
    await expectSource(before);await viewMode('可视编辑');
    const panel=await ribbonTab('插入');
    const input=page.locator('.mode-write textarea.literal-input[data-source-from="'+start+'"]');
    assert.equal(await input.inputValue(),'甲乙');
    let release,held;
    const gate=new Promise(resolve=>{release=resolve;});
    const hold=async route=>{
      if(route.request().postDataJSON().intent.kind!=='replaceLiteral')return route.continue();
      held=await route.fetch();
      await gate;
      await route.fulfill({response:held});
    };
    await page.route('**/api/edit',hold);
    try{
      await input.press('Control+End');
      await input.press('Enter');
      await until(()=>held);
      assert.equal(held.status(),200);
      const native=await held.json();
      assert.equal(await input.inputValue(),'甲乙\n\n');
      assert.equal(native.source,before+'\n\n');
      assert.deepEqual(native.selection,{from:start+4,to:start+4});
      const survivors=native.map.literalRegions.filter(r=>r.range.utf16From===start);
      assert.deepEqual(survivors.map(r=>r.text),['甲乙']);
      await input.press('Control+Home');
      await input.press('Shift+ArrowRight');
      assert.deepEqual(await input.evaluate(node=>[node.selectionStart,node.selectionEnd]),[0,1]);
      await click('链接',panel);
      assert.equal(await linkDialog.count(),0);
    }finally{release();}
    await linkDialog.waitFor();
    await page.unroute('**/api/edit',hold);
    assert.equal(await display.inputValue(),'甲');
    await linkDialog.locator('select.link-targets').selectOption(b.path);
    const linked=page.waitForResponse(r=>r.url().endsWith('/api/edit')&&r.request().postDataJSON().intent.kind==='setLink');
    await click('插入',linkDialog);
    const reply=await linked, {intent}=reply.request().postDataJSON();
    assert.equal(reply.status(),200);
    assert.equal(intent.range.raw,'甲');
    assert.equal(intent.range.utf16From,start);
    const expected=before.slice(0,start)+'#link("../TEST-B/TEST-B.typ")[甲]乙\n\n';
    assert.equal((await reply.json()).source,expected);
    await viewMode('源码');await expectSource(expected);
    await sourceElement().focus();
    await page.keyboard.press('Control+z');await expectSource(before+'\n\n');
    await page.keyboard.press('Control+z');await expectSource(before);
    await page.keyboard.press('Control+z');await expectSource(draftA);
    assert.equal(await readOwnedFile(a.path),originalA);
    pass('A delayed paragraph break preserves the selected text when its visual input retires. Undo separates the link and break.');
  }
  {
    const before=draftA+'\n\n= 一号\n\n= 二号\n\n= 三号';
    await sourceElement().press('Control+End');
    await page.keyboard.insertText(before.slice(draftA.length));await expectSource(before);
    await viewMode('可视编辑');
    const field=text=>page.locator('.mode-write textarea.literal-input[data-source-from="'+before.lastIndexOf(text)+'"]');
    const first=field('一号'),second=field('二号'),third=field('三号');
    let release,held;
    const gate=new Promise(resolve=>{release=resolve;});
    const hold=async route=>{
      if(route.request().postDataJSON().intent.kind!=='replaceLiteral'||held)return route.continue();
      const response=await route.fetch();
      held=response;
      await gate;
      await route.fulfill({response});
    };
    const delivered=page.waitForResponse(r=>r.url().endsWith('/api/edit')&&r.request().postDataJSON().intent.kind==='replaceLiteral');
    await page.route('**/api/edit',hold);
    const inspect=input=>input.evaluate(node=>({value:node.value,readonly:node.readOnly,focused:document.activeElement===node,caret:node.selectionStart}));
    const attempt=async(input,word)=>{
      await input.click();await page.keyboard.press('End');
      await page.keyboard.insertText(word);
      return inspect(input);
    };
    try{
      await attempt(first,'甲');
      await until(()=>held);
      assert.equal(held.status(),200);
      result.handoff={second:await attempt(second,'乙'),third:await attempt(third,'丙')};
    }finally{release();}
    await delivered;
    await page.unroute('**/api/edit',hold);
    assert.deepEqual(result.handoff.second,{value:'二号',readonly:true,focused:true,caret:2});
    assert.deepEqual(result.handoff.third,{value:'三号',readonly:true,focused:true,caret:2});
    const active=page.locator('.mode-write textarea.literal-input:focus');
    await until(async()=>{const state=await inspect(active);return state.value==='三号'&&!state.readonly&&state.caret===2;});
    const afterFirst=before.replace('一号','一号甲'),afterThird=afterFirst.replace('三号','三号丙'),afterSecond=afterThird.replace('二号','二号乙');
    const literalReply=text=>page.waitForResponse(r=>r.url().endsWith('/api/edit')&&r.request().postDataJSON().intent.text===text);
    const writtenThird=literalReply('三号丙');
    await page.keyboard.insertText('丙');
    assert.equal((await (await writtenThird).json()).source,afterThird);
    const secondAgain=page.locator('.mode-write textarea.literal-input[data-source-from="'+afterThird.lastIndexOf('二号')+'"]');
    await secondAgain.click();
    await until(async()=>await secondAgain.isEditable());
    const writtenSecond=literalReply('二号乙');
    await page.keyboard.press('End');await page.keyboard.insertText('乙');
    assert.equal((await (await writtenSecond).json()).source,afterSecond);
    await viewMode('源码');await expectSource(afterSecond);
    await sourceElement().focus();
    for(const expected of [afterThird,afterFirst,before,draftA]){
      await page.keyboard.press('Control+z');await expectSource(expected);
    }
    assert.equal(await readOwnedFile(a.path),originalA);
    pass('While one field settles, two later fields stay read-only. The latest caret resumes and each accepted edit has its own Undo.');
  }
  async function visualLabel(input,replace,text){
    const panel=await ribbonTab('插入');
    await input.press('Control+Home');
    if(replace)await input.press('Shift+End');
    else await input.press('ArrowRight');
    await click('链接',panel);
    assert.equal(await display.inputValue(),replace?'甲正文😀':'');
    const address=linkDialog.getByLabel('目标地址',{exact:true});
    await until(()=>address.evaluate(input=>document.activeElement===input));
    await linkDialog.locator('select.link-targets').selectOption(b.path);
    assert.equal(await address.inputValue(),'../TEST-B/TEST-B.typ');
    await display.fill(text);
    assert.equal(await display.inputValue(),text);
    assert.equal(await display.evaluate(input=>document.activeElement===input),true);
    const response=page.waitForResponse(r=>r.url().endsWith('/api/edit')&&r.request().postDataJSON().intent.kind==='setLink');
    await click('插入',linkDialog);
    const reply=await response;
    const {intent}=reply.request().postDataJSON();
    assert.equal(intent.target,'../TEST-B/TEST-B.typ');
    assert.equal(intent.text,text);
    assert.equal(intent.range.raw,replace?'甲正文😀':'');
    return reply;
  }
  for(const replace of [true,false]){
    await viewMode('可视编辑');
    const reply=await visualLabel(visualInput,replace,'速记]#标题');
    assert.equal(reply.status(),200,await reply.text());
    const native='#link("../TEST-B/TEST-B.typ")[速记\\]\\#标题]';
    const expected=draftA.replace('甲正文😀',replace?native:'甲'+native+'正文😀');
    assert.equal((await reply.json()).source,expected);
    await viewMode('源码');await expectSource(expected);
    await sourceElement().focus();await page.keyboard.press('Control+z');await expectSource(draftA);
  }
  const shadow='\n\n#let link(dest, body) = [替代内容]\n\n甲正文😀';
  await sourceElement().press('Control+End');await page.keyboard.insertText(shadow);
  const shadowDraft=draftA+shadow;
  await expectSource(shadowDraft);await viewMode('可视编辑');
  const shadowInput=page.locator('.mode-write textarea.literal-input[data-source-from="'+shadowDraft.lastIndexOf('甲正文😀')+'"]');
  observationPhase='shadowed-link';
  const rejected=await visualLabel(shadowInput,true,'显示文字');
  observationPhase='ordinary-tasks';
  assert.equal(rejected.status(),422);
  const refusal=(await rejected.json()).error;
  assert.equal(refusal.code,'unsupported_edit');
  assert.equal(refusal.explanation.key,'error.engine.editor.formatBindingUnverified');
  assert.equal(refusal.details.sourcePreserved,true);
  await viewMode('源码');await expectSource(shadowDraft);
  await sourceElement().focus();await page.keyboard.press('Control+z');await expectSource(draftA);
  assert.equal(await readOwnedFile(a.path),originalA);
  pass('Visual link replacement and caret insertion use the native writer. A shadowed link binding preserves the draft.');
  await findText('甲正文😀');
  await page.keyboard.press('ArrowLeft');
  const selected='甲正文😀\n\n尾段甲';
  for(let i=0;i<Array.from(selected).length;i++)await page.keyboard.press('Shift+ArrowRight');
  assert.equal(await sourceElement().evaluate(element=>{
    const view=element.cmTile.root.view,selection=view.state.selection.main;
    return view.state.sliceDoc(selection.from,selection.to);
  }),selected);
  const home=await ribbonTab('开始');
  await click('链接',home.getByRole('toolbar',{name:'源码格式工具',exact:true}));
  assert.equal(await display.inputValue(),selected);
  await linkDialog.locator('select.link-targets').selectOption(b.path);
  assert.equal(await linkDialog.getByLabel('目标地址',{exact:true}).inputValue(),'../TEST-B/TEST-B.typ');
  await display.press('Control+End');
  await display.press('Home');
  await display.press('Enter');
  assert.equal(await display.inputValue(),'甲正文😀\n\n\n尾段甲');
  await display.fill('速记😀  ] #panic("literal")...\n尾段甲');
  await click('插入',linkDialog);
  const linkedDraft=draftA.replace(selected,'#link("../TEST-B/TEST-B.typ")[速记😀\\u{20}\\u{20}\\]\\u{20}\\#panic(\\"literal\\")\\.\\.\\.\n尾段甲]');
  await expectSource(linkedDraft);
  const previewLink=page.locator('.preview-pane').getByRole('link',{name:'速记😀 ] #panic("literal")... 尾段甲',exact:true});
  await previewLink.waitFor();
  assert.ok((await previewLink.textContent()).includes('速记😀  ] #panic("literal")...'));
  await previewLink.click();
  await expectSource(originalB);
  await click('返回',nav());
  await expectSource(linkedDraft);
  await sourceElement().focus();await page.keyboard.press('Control+z');await expectSource(draftA);
  await page.keyboard.press('Control+y');await expectSource(linkedDraft);
  assert.equal(await readOwnedFile(a.path),originalA);
  assert.equal(await readOwnedFile(b.path),originalB);
  pass('A source selection becomes one escaped library link. Following it and going back preserves the unsaved edit and Undo/Redo.');
  await sourceElement().focus();await page.keyboard.press('Control+End');await command('插入内嵌 Query');const queryDialog=page.getByRole('dialog',{name:'插入内嵌 Query',exact:true});
  const queryName=queryDialog.getByLabel('查询名称',{exact:true});
  for (const invalid of ['daily.log', 'daily:log']) {
    await queryName.fill(invalid);
    await click('插入查询',queryDialog);
    await queryDialog.getByRole('alert').filter({hasText:'空格会转为连字符'}).waitFor();
    assert.equal(await queryName.inputValue(),invalid);
    await expectSource(linkedDraft);
  }
  await queryName.fill('资料列表');
  let loseFirst=true,releaseSecond;const secondReply=new Promise(resolve=>{releaseSecond=resolve;});const proposals=[];await page.route('**/api/query/definition/draft',async route=>{const response=await route.fetch();const proposal=await response.json();proposals.push({operationId:route.request().postDataJSON().operationId,key:proposal.key});if(loseFirst){loseFirst=false;intentionalLoss.add(route.request());await route.abort('failed');}else{if(proposals.length===2)await secondReply;await route.fulfill({response});}});await click('插入查询',queryDialog);await queryDialog.getByRole('alert').waitFor();assert.equal(await queryDialog.getByLabel('查询名称',{exact:true}).inputValue(),'资料列表');assert.equal(await readOwnedFile(a.path),originalA);await click('插入查询',queryDialog);await until(()=>proposals.length===2);await queryDialog.getByLabel('查询名称',{exact:true}).fill('更新资料列表');releaseSecond();await queryDialog.getByRole('alert').filter({hasText:'输入已变化'}).waitFor();await expectSource(linkedDraft);await click('插入查询',queryDialog);await until(()=>latestSource.includes('"weftext.query"'));await page.unroute('**/api/query/definition/draft');assert.equal(proposals.length,3);assert.deepEqual(proposals[0],proposals[1]);assert.deepEqual(proposals[0],proposals[2]);result.queryLostReplyProof=proposals;const queryDraft=latestSource;assert.ok(queryDraft.includes('weftext-query-更新资料列表'));
  assert.ok(queryDraft.startsWith(linkedDraft));
  assert.ok(result.renders.some(entry=>entry.route==='/api/render' && entry.source===queryDraft
    && entry.returnedSource===queryDraft && entry.serial===entry.returnedSerial && entry.matchesCurrentEditor && entry.ok===true),
    'The current Query draft must render successfully at its exact serial before Undo.');
  assert.equal(await readOwnedFile(a.path),originalA);await sourceElement().click();await page.keyboard.press('Control+z');await expectSource(linkedDraft);await page.keyboard.press('Control+y');await expectSource(queryDraft);await click('保存',page.locator('.top-actions'));await until(async()=>(await readOwnedFile(a.path))===queryDraft);pass('Canceled/changed proposals preserve Draft and new form input; lost-reply retry, Query Undo/Redo and ordinary Save consume the same original Core key reservation.');
  await page.getByRole('button',{name:'仅浏览 TEST-A 文件夹',exact:true}).click();
  const contents=page.getByRole('region',{name:'节点内容',exact:true});
  await contents.waitFor();
  for(const name of ['TEST-sibling','TEST-child'])
    await contents.getByRole('checkbox',{name:'选择 '+name,exact:true}).check();
  await click('所选项目操作',contents);
  await page.getByRole('dialog',{name:'所选 2 项操作',exact:true}).waitFor();
  await page.keyboard.press('Escape');
  await page.locator('#workspace-tab-files').click();
  await page.getByRole('button',{name:'TEST-A 更多操作',exact:true}).focus();
  await page.keyboard.press('Shift+F10');
  await page.getByRole('dialog',{name:/操作$/}).waitFor();
  await page.keyboard.press('Escape');
  pass('Node contents multi-selection, explicit menu, breadcrumb scope and Shift+F10 are usable without author writes.');
  await viewMode('阅读');await command('插入普通段落');const readonlyMenu=page.getByRole('dialog',{name:'命令',exact:true});assert.equal(await readonlyMenu.locator('[data-action="insert-paragraph"]').getAttribute('aria-disabled'),'true');await page.keyboard.press('Escape');assert.equal(await readonlyMenu.count(),0);assert.equal(await page.getByRole('dialog',{name:'添加内容',exact:true}).count(),0);pass('Read mode exposes a reason and cannot acquire writing commands.');
  await viewMode('可视编辑');const filter=page.getByLabel('搜索文件名与标题',{exact:true});await filter.focus();await page.keyboard.type('TEST-filter');await page.keyboard.press('Control+z');await viewMode('源码');await expectSource(queryDraft);await viewMode('阅读');pass('Undo inside the filename search field in V04 never undoes author content.');
  await page.setViewportSize({width:480,height:800});await page.screenshot({path:path.join(out,'local-narrow.png'),fullPage:true});await page.setViewportSize({width:1440,height:1000});await page.screenshot({path:path.join(out,'local-wide.png'),fullPage:true});
  await retire(page);await stop();
  const full={read:true,write:true,history:true,download:true};const config={deployment:'stage-one-test',bind:'127.0.0.1:0',root,adminTokenSha256:sha(tokens.admin),files:{A:{path:'TEST-A/TEST-A.typ',title:'TEST 甲文档',editable:true},B:{path:'TEST-B/TEST-B.typ',title:'TEST 乙文档',editable:true}},users:{alice:{enabled:true,tokenSha256:sha(tokens.alice),grants:{A:full,B:full}},reader:{enabled:true,tokenSha256:sha(tokens.reader),grants:{A:{read:true}}}}};
  for(const doc of budgetDocs){const name=path.basename(path.dirname(doc.path));config.files[name]={path:name+'/'+name+'.typ',title:name,editable:true};config.users.alice.grants[name]=full;}
  const configPath=path.join(out,'server.json');await writeFile(configPath,JSON.stringify(config));await start(['--server-config',configPath],true);
  page=await browser.newPage({viewport:{width:1440,height:1000}});page.setDefaultTimeout(30000);observe(page);await page.goto(await frontend(true));await page.getByLabel('访问凭据',{exact:true}).fill(tokens.alice);await click('连接');await page.locator('#documents').getByRole('button',{name:'TEST 甲文档',exact:true}).waitFor();await click('TEST 甲文档',page.locator('#documents'));await viewMode('V01 源码');result.hostedLayout=await hostedGeometry();const geometry=result.hostedLayout;assert.ok(geometry.navigation.width>=184&&geometry.navigation.width<=400,JSON.stringify(geometry));assert.ok(Math.abs(geometry.document.x-geometry.navigation.right)<=1,JSON.stringify(geometry));assert.ok(Math.abs(geometry.document.right-geometry.workspace.right)<=1,JSON.stringify(geometry));assert.ok(geometry.document.width>=640&&geometry.canvas.width>0,JSON.stringify(geometry));assert.ok(geometry.ribbon.y>=geometry.header.bottom-1&&geometry.canvas.y>=geometry.ribbon.bottom-1,JSON.stringify(geometry));assert.equal(geometry.visibleCommandPanels,1);assert.ok(geometry.documentScrollWidth<=geometry.viewport,JSON.stringify(geometry));console.log('HOSTED LAYOUT',JSON.stringify(result.hostedLayout));await expectSource(queryDraft,true);
  // Scroll measurements and policy changes must target the projection just
  // opened. A source mount alone can precede a busy retry or query discovery.
  async function expectHostedProjection(source, start) {
    await expectSource(source, true);
    await until(() => result.renders.slice(start).some(proof =>
      proof.route === '/api/hosted/editor/render' && proof.source === source &&
      proof.matchesCurrentEditor && proof.ok === true && hostedAttempts.some(attempt =>
        attempt.route === '/api/hosted/query/embedded/discover' && attempt.status === 200 &&
        attempt.session === sha(proof.sessionId) && attempt.serial === proof.serial)));
  }
  await paragraphContinuity(queryDraft,true);
  const hostedSource=()=>page.locator('#source .cm-content');
  const draftStart=result.renders.length;
  await hostedSource().click();await page.keyboard.press('Control+End');await page.keyboard.insertText(' 托管草稿😀');const hostedDraft=queryDraft+' 托管草稿😀';await expectSource(hostedDraft,true);
  await viewMode('V02 带样式源码');await expectHostedProjection(hostedDraft,draftStart);await until(()=>page.locator('.hosted-canvas').evaluate(element=>element.scrollHeight>element.clientHeight+220));const hostedPosition=await hostedSource().evaluate(element=>{const view=element.cmTile.root.view,canvas=document.querySelector('.hosted-canvas');if(!canvas)throw Error('Actual Hosted scroll surface is missing');view.scrollDOM.scrollTop=230;canvas.scrollTop=200;return{canvas:canvas.scrollTop,source:view.scrollDOM.scrollTop};});assert.ok(hostedPosition.canvas>=150&&hostedPosition.source>=150,JSON.stringify(hostedPosition));const awayStart=result.renders.length;await quick('乙文档');await expectHostedProjection(originalB,awayStart);const hostedAway=await page.locator('.hosted-canvas').evaluate(element=>{element.scrollTop=600;return{canvas:element.scrollTop};});assert.ok(Math.abs(hostedAway.canvas-hostedPosition.canvas)>12,JSON.stringify({hostedPosition,hostedAway}));const returnStart=result.renders.length;await click('返回',nav());await expectHostedProjection(hostedDraft,returnStart);await until(async()=>Math.abs((await page.locator('.hosted-canvas').evaluate(element=>element.scrollTop))-hostedPosition.canvas)<12);const hostedReturned=await hostedSource().evaluate(element=>({canvas:document.querySelector('.hosted-canvas').scrollTop,source:element.cmTile.root.view.scrollDOM.scrollTop}));assert.ok(Math.abs(hostedReturned.canvas-hostedPosition.canvas)<12,JSON.stringify({hostedPosition,hostedAway,hostedReturned}));assert.ok(Math.abs(hostedReturned.source-hostedPosition.source)<12,JSON.stringify({hostedPosition,hostedReturned}));result.hostedPositionProof={hostedPosition,hostedAway,hostedReturned};await hostedSource().click();await page.keyboard.press('Control+z');await expectSource(queryDraft,true);await page.keyboard.press('Control+y');await expectSource(hostedDraft,true);
  assert.equal(await readOwnedFile(a.path),queryDraft);pass('Hosted authorized quick-open/back preserves the original editor Undo, exact personal Draft and no implicit author Save.');
  await command('插入普通段落');await page.getByRole('textbox',{name:'新内容',exact:true}).fill('托管新增');await click('添加',page.getByRole('dialog',{name:'添加内容',exact:true}));await until(()=>latestHosted.includes('托管新增'));
  const undoStart=result.renders.length;
  await hostedSource().click();await page.keyboard.press('Control+z');await expectHostedProjection(hostedDraft,undoStart);pass('Hosted native insert and one-step Undo use the retained author session.');
  // Changing the title only confirms adoption. Finish each budget probe's
  // actual map/render before retiring that session on the next iteration.
  for (const doc of budgetDocs.slice(0, 14)) {
    const name = path.basename(path.dirname(doc.path)), start = result.renders.length;
    console.log('BUDGET opening', name);
    await click(name, page.locator('#documents'));
    await until(async () => await page.locator('#title').innerText() === name);
    await expectHostedProjection(doc.source, start);
  }
  const beforeLimit=await page.locator('#title').innerText();await click('TEST-budget-15',page.locator('#documents'));await until(async()=>(await page.locator('#status').innerText()).includes('16 个正文'));assert.equal(await page.locator('#title').innerText(),beforeLimit);assert.equal(await page.locator('.hosted-document-tabs [role=tab]').count(),16);const reopenStart=result.renders.length;await click('TEST 甲文档',page.locator('#documents'));await expectHostedProjection(hostedDraft,reopenStart);pass('The actual 16-session budget refuses the seventeenth new target without losing prior Draft/Undo; returning to an existing session remains available.');
  const readerDoc=await api('/api/hosted/open',{resource:'A'},'reader');const readerBasis={sessionId:readerDoc.sessionId,source:readerDoc.source,serial:1};const readerMap=await api('/api/hosted/editor/map',readerBasis,'reader');assert.ok(readerMap.bodyBlocks.length);assert.ok(readerMap.bodyBlocks.every(block=>!block.range.writable&&!block.body.writable));const refused=await fetch(base+'/api/hosted/editor/edit',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+tokens.reader},body:JSON.stringify({...readerBasis,sourceHash:readerMap.sourceHash,intent:{kind:'convertBodyBlock',range:readerMap.bodyBlocks[0].range,target:'heading',level:1}})});assert.equal(refused.status,404);pass('Reader maps disable new body-block writers and a direct forged conversion cannot gain write permission.');
  const reviewCommands=await ribbonTab('审阅');await click('保存历史',reviewCommands);await page.locator('.hosted-inspector').waitFor({state:'visible'});await page.locator('#history-list').waitFor({state:'visible'});assert.ok((await page.locator('#history-list').innerText()).trim().length>0);const chromeBeforeRevocation={tabs:await page.locator('.hosted-document-tabs [role=tab]').allTextContents(),historyVisible:await page.locator('#history-list').isVisible()};assert.ok(chromeBeforeRevocation.tabs.includes('TEST 甲文档'));observationPhase='policy-revocation';const policy=await api('/api/hosted/admin/policy',undefined,'admin');const users=structuredClone(policy.users);users.alice.grants={};
  result.revocation = {start:++sequence};
  await api('/api/hosted/admin/policy',{expectedGeneration:policy.generation,users},'admin');
  result.revocation.end = ++sequence;
  await click('全部文档');await until(()=>page.locator('#source .cm-content').count().then(count=>count===0));assert.equal(await page.getByRole('navigation',{name:'日常导航与命令'}).getByRole('button',{name:'返回',exact:true}).isDisabled(),true);assert.equal(await page.locator('.hosted-document-tabs [role=tab]').count(),0);assert.equal(await page.locator('.hosted-inspector').isHidden(),true);assert.equal(await page.locator('#history-list').isHidden(),true);assert.equal(await page.locator('#node-reference').inputValue(),'');const protectedSlots=await page.locator('.hosted-panel-slot').allTextContents();for(const original of ['TEST 甲文档','TEST 乙文档','托管草稿😀','甲正文😀'])assert.ok(protectedSlots.every(text=>!text.includes(original)),`Revoked inspector retained ${original}`);result.hostedRevocationChrome={before:chromeBeforeRevocation,remainingDocumentTabs:await page.locator('.hosted-document-tabs [role=tab]').count(),inspectorHidden:await page.locator('.hosted-inspector').isHidden()};await page.screenshot({path:path.join(out,'hosted-revoked.png'),fullPage:true});pass('Policy revocation clears retained editors, navigation history, document-tab titles and protected inspector/menu data.');
  await retire(page);
  assert.deepEqual(result.requestFailures?.map(({route,injected,retired})=>({route,injected,retired})),
    [{route:'/api/query/definition/draft',injected:true,retired:false}]);
  assert.deepEqual(result.retiredObservations??[],[]);
  verifyHostedAttempts();
  assert.deepEqual((result.resourceFailures??[]).filter(item=>!item.retired),[]);
  result.expectedHttpStates=[];result.unexpectedHttpErrors=[];for(const event of result.httpErrors){let code,explanationKey;try{const error=JSON.parse(event.body).error;code=error?.code;explanationKey=error?.explanation?.key;}catch{}const cancelled=event.route==='/api/query/embedded/run' && event.status===409 &&
    code==='queryCancelled' && explanationKey==='error.api.data.queryCancelled' && cancelledRuns.has(event.queryRun);
    const refusedLink=event.phase==='shadowed-link'&&event.route==='/api/edit'&&event.status===422&&code==='unsupported_edit'&&explanationKey==='error.engine.editor.formatBindingUnverified';
    const expected=refusedLink||cancelled||(event.phase==='ordinary-tasks'&&event.route==='/api/query/embedded/run'&&event.status===409&&code==='stale_draft'&&explanationKey==='error.api.writing.editorBasisExpired')||(event.status===409&&code==='stale_draft'&&['/api/render','/api/knowledge/read','/api/hosted/editor/render'].includes(event.route))||((['/api/hosted/editor/render','/api/hosted/query/embedded/discover'].includes(event.route)&&event.status===410&&code==='sessionExpired')||(event.route==='/api/hosted/editor/render'&&event.status===429&&code==='busy'))||(event.route==='/api/hosted/office/legacy-capabilities'&&event.status===404&&code==='unavailable')||(event.phase==='policy-revocation'&&event.route==='/api/hosted/close'&&event.status===410&&code==='sessionExpired');(expected?result.expectedHttpStates:result.unexpectedHttpErrors).push({...event,code});}assert.deepEqual(result.unexpectedHttpErrors,[]);assert.deepEqual(result.pageErrors,[]);assert.deepEqual(result.observerErrors??[],[]);result.completed=true;
}catch(error){result.failure=String(error.stack||error);result.backendExit={code:ownedProcess?.exitCode,signal:ownedProcess?.signalCode};if(page){await page.screenshot({path:path.join(out,'failure.png'),fullPage:true}).catch(()=>{});await writeFile(path.join(out,'failure.html'),await page.content().catch(()=>''));}throw error;}
finally{await browser?.close();await vite?.close();await stop();result.ownedProcessesClosed=(!ownedProcess||ownedProcess.exitCode!==null||ownedProcess.signalCode!==null)&&(!browser||!browser.isConnected());await writeFile(path.join(out,'results.json'),stringifyServeJson(result, 2));await writeFile(path.join(out,'server.stderr.log'),stderr);console.log(JSON.stringify({out,completed:result.completed,cases:result.cases.length,failure:result.failure}));}
