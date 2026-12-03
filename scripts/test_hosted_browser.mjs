import { workspaceTab, workspaceCommand, workspaceMode } from './_workspace_browser.mjs';
import { spawnServe, serveReady, stopServe, stringifyServeJson } from './_cli_serve.mjs';
import { createdDocument } from './_creation_result.mjs';
// Optional real-browser acceptance. Supply a qualified Playwright installation
// through WEFTEXT_PLAYWRIGHT_MODULE, plus EXE and a new owned evidence directory.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createHash, randomUUID, randomBytes } from 'node:crypto';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.WEFTEXT_PLAYWRIGHT_MODULE || 'playwright');
const exe=path.resolve(process.argv[2]), out=path.resolve(process.argv[3]);
await mkdir(out,{recursive:false});
const sha=b=>createHash('sha256').update(b).digest('hex');
const result={exe,sha256:sha(await readFile(exe)),harnessSha256:sha(await readFile(new URL(import.meta.url))),version:execFileSync(exe,['--version'],{windowsHide:true}).toString().trim(),cases:[],pageErrors:[],consoleErrors:[],completed:false};
const pause=ms=>new Promise(r=>setTimeout(r,ms));
let local,server,browser,page,base,localToken,config,stderr='';
const token={alice:randomBytes(32).toString('hex'),bob:randomBytes(32).toString('hex'),admin:randomBytes(32).toString('hex')};
async function start(args,hosted=false){
 const p=spawnServe(exe,args,{windowsHide:true,stdio:['ignore','pipe','pipe']});let text='';p.stdout.on('data',b=>text+=b);p.stderr.on('data',b=>stderr+=b);
 for(let i=0;i<300;i++){const match=serveReady(p);if(match){base=match.base;localToken=match.token;return p;}if(p.exitCode!==null)throw new Error(stderr);await pause(100);}await stopServe(p);throw new Error('startup timeout');
}
async function stop(p){ await stopServe(p); }
async function api(route,data,actor){
 const r=await fetch(base+route,{method:data===undefined?'GET':'POST',headers:{'Content-Type':'application/json',...(actor?{Authorization:'Bearer '+token[actor]}:{'X-Weftext-Token':localToken})},body:data===undefined?undefined:JSON.stringify(data)});const body=await r.json();assert.ok(r.ok,JSON.stringify(body));return body;
}
async function login(p,actor){await p.goto(base);await p.getByLabel('访问凭据',{exact:true}).fill(token[actor]);await p.getByRole('button',{name:'连接',exact:true}).click();await p.getByRole('button',{name:'共同文档',exact:true}).waitFor();}
async function open(p){await p.getByRole('button',{name:'共同文档',exact:true}).click();await workspaceTab(p, 'view');await p.locator('#source .cm-content[contenteditable=true]').waitFor();await p.getByRole('button',{name:'预览',exact:true}).waitFor();}
async function fillSource(p, text){const e=p.locator('#source .cm-content');await e.click();await e.press('ControlOrMeta+a');await p.keyboard.insertText(text);}
async function sourceValue(p){return (await p.locator('#source .cm-line').allTextContents()).join('\n');}
async function save(p){const [response]=await Promise.all([p.waitForResponse(r=>r.url().endsWith('/api/hosted/save')),p.getByRole('button',{name:'保存',exact:true}).click()]);return response.status();}
async function reread(p){
 const [reply]=await Promise.all([
  p.waitForResponse(response=>response.url().endsWith('/api/hosted/open')&&response.request().postDataJSON()?.resource==='shared'&&!response.request().postDataJSON()?.sessionId),
  workspaceCommand(p,'file','重新读取与核对'),
 ]);
 assert.equal(reply.status(),200);return reply.json();
}
async function confirm(p,opened,retained){
 await p.locator('#comparison').waitFor();
 assert.equal(await p.locator('#current').textContent(),opened.source);
 assert.equal(await p.locator('#save').isDisabled(),true);
 assert.equal(await sourceValue(p),retained);
 const [reply]=await Promise.all([
  p.waitForResponse(response=>response.url().endsWith('/api/hosted/draft/resolve')),
  p.locator('#rebase').click(),
 ]);
 assert.equal(reply.status(),200);assert.equal((await reply.json()).status,'draftRebased');
 assert.deepEqual(reply.request().postDataJSON(),{sessionId:opened.sessionId,source:retained});
 await p.locator('#comparison').waitFor({state:'hidden'});
}
try{
 const data=path.join(out,'state'), root=path.join(out,'library');
 local=await start(['--data-dir',data]);
 await api('/api/library/create',{path:root,operationId:randomUUID()});
 const note=createdDocument(await api('/api/note/create',{root,parent:root,name:'Shared',operationId:randomUUID()}));
 const initial=note.source+'\n中文远端测试😀\n';
 await api('/api/save',{sessionId:note.sessionId,baseId:note.baseId,source:initial,operationId:randomUUID()});
 await stop(local);local=null;
 const rights={read:true,write:true,history:true,download:true};
 config={deployment:'browser-test',bind:'127.0.0.1:0',root,adminTokenSha256:sha(token.admin),files:{shared:{path:'Shared/Shared.typ',title:'共同文档',editable:true}},users:Object.fromEntries(['alice','bob'].map(id=>[id,{enabled:true,tokenSha256:sha(token[id]),grants:{shared:rights}}]))};
 const configPath=path.join(out,'server.json');await writeFile(configPath,JSON.stringify(config,null,2));
 server=await start(['--data-dir',data,'--server-config',configPath],true);
 browser=await chromium.launch({channel:'chrome',headless:true});result.browser=browser.version();
 const contextA=await browser.newContext({viewport:{width:1440,height:1000},acceptDownloads:true});
 const contextB=await browser.newContext({viewport:{width:1280,height:900}});
 page=await contextA.newPage();const bob=await contextB.newPage();
 for(const p of [page,bob]){p.on('pageerror',e=>result.pageErrors.push(String(e)));p.on('dialog',d=>d.accept());p.on('console',m=>{if(m.type()==='error')result.consoleErrors.push(m.text());});}
 await login(page,'alice');await login(bob,'bob');await open(page);await open(bob);
 await page.locator('#source [role=status]').filter({hasText:'预览对应当前草稿'}).waitFor({timeout:30000});
 await workspaceMode(page, 'V03 按需语法');
 await page.getByRole('button',{name:/展开源码：中文远端/}).first().click();
 await page.getByLabel('当前构造的 Typst 源码',{exact:true}).waitFor();
 await workspaceCommand(page, 'view', '收起语法');
 await workspaceMode(page, 'V04 可视写作');
 await page.screenshot({path:path.join(out,'visual-writing.png'),fullPage:true});
 await page.getByRole('textbox',{name:'编辑段落文字',exact:true}).last().fill('中文远端测试😀富编辑');
 await workspaceMode(page, 'V05 阅读');
 await page.locator('.hosted-flow').filter({hasText:'富编辑'}).waitFor();
 assert.equal(await page.locator('.literal-input').count(),0);
 await workspaceMode(page, 'V01 源码');
 assert.match(await sourceValue(page),/富编辑/);
 await workspaceCommand(page, 'home', '撤销');assert.equal(await sourceValue(page),initial);
 await workspaceCommand(page, 'home', '重做');assert.match(await sourceValue(page),/富编辑/);
 await workspaceCommand(page, 'home', '撤销');assert.equal(await sourceValue(page),initial);
 await workspaceCommand(page, 'view', '更新写作预览');
 await page.locator('#source [role=status]').filter({hasText:'预览对应当前草稿'}).waitFor({timeout:30000});
 const linkText='中文远端测试😀', linkTarget='https://example.test/notes';
 const linkSource=page.locator('#source .cm-content');
 await linkSource.press('ControlOrMeta+End');
 await linkSource.press('ArrowUp');
 await linkSource.press('Home');
 await linkSource.press('Shift+End');
 assert.equal(await page.evaluate(()=>window.getSelection().toString()),linkText);
 await workspaceMode(page, 'V04 可视写作');
 await workspaceCommand(page, 'insert', '链接');
 const linkDialog=page.getByRole('dialog',{name:'添加链接',exact:true});
 await linkDialog.getByLabel('目标地址',{exact:true}).fill(linkTarget);
 assert.equal(await linkDialog.getByLabel('显示文字',{exact:true}).count(),0);
 await linkDialog.getByRole('button',{name:'添加',exact:true}).click();
 await linkDialog.waitFor({state:'hidden'});
 await workspaceMode(page, 'V05 阅读');
 const authoredLink=page.getByRole('link',{name:linkText,exact:true});
 await authoredLink.waitFor();assert.equal(await authoredLink.getAttribute('href'),linkTarget);
 await workspaceMode(page, 'V01 源码');
 assert.equal(await sourceValue(page),initial.replace(linkText,`#link("${linkTarget}")[${linkText}]`));
 await workspaceCommand(page, 'home', '撤销');assert.equal(await sourceValue(page),initial);
 assert.equal((await readFile(path.join(root,'Shared','Shared.typ'))).toString(),initial);
 await page.screenshot({path:path.join(out,'five-view-undo.png'),fullPage:true});
 result.cases.push('five hosted views share native Chinese/non-BMP rich edits and source Undo/Redo; view changes do not save');

 await fillSource(page,initial+'甲保存。');assert.equal(await save(page),200);
 await fillSource(bob,initial+'乙冲突草稿。');assert.equal(await save(bob),409);
 await workspaceCommand(bob, 'file', '重新读取与核对');await bob.locator('#comparison:not([hidden])').waitFor();
 assert.match(await bob.locator('#current').innerText(),/甲保存/);assert.match(await sourceValue(bob),/乙冲突/);
 await bob.screenshot({path:path.join(out,'conflict.png'),fullPage:true});
 const merged=initial+'甲保存。乙合并。';
 await fillSource(bob,merged);await bob.getByRole('button',{name:'已核对，以当前稿作为保存依据',exact:true}).click();
 await bob.getByRole('button',{name:'保存',exact:true}).waitFor({state:'visible'});assert.equal(await save(bob),200);
 result.cases.push('two browser users preserve both drafts and explicitly merge');

 const storagePath=path.join(root,'Shared','Shared.typ');
 const beforeOffline=await reread(page);
 assert.equal(beforeOffline.source,merged);
 await page.locator('#comparison').waitFor();
 assert.equal(await sourceValue(page),initial+'甲保存。');
 await fillSource(page,merged);
 await confirm(page,beforeOffline,merged);
 await contextA.setOffline(true);
 const offlineDraft=merged+'甲离线输入。';
 await fillSource(page,offlineDraft);
 assert.equal(await sourceValue(page),offlineDraft);
 assert.equal(await readFile(storagePath,'utf8'),merged);
 await contextA.setOffline(false);
 const afterOffline=await reread(page);
 assert.notEqual(afterOffline.sessionId,beforeOffline.sessionId);
 assert.equal(afterOffline.source,merged);
 await confirm(page,afterOffline,offlineDraft);
 assert.equal(await readFile(storagePath,'utf8'),merged);
 assert.equal(await save(page),200);
 assert.equal(await readFile(storagePath,'utf8'),offlineDraft);
 result.cases.push('disconnected exact input retains the other author’s commit; reconnect compares it against the qualified current session without writing until separate Save');

 let finish;
 const received=new Promise(resolve=>finish=resolve);
 const lostSource=initial+'丢响应已提交。';
 await page.route('**/api/hosted/save',async route=>{
  const response=await route.fetch();
  finish({status:response.status(),body:await response.json(),request:route.request().postDataJSON()});
  await route.abort('failed');
 });
 await fillSource(page,lostSource);
 await page.getByRole('button',{name:'保存',exact:true}).click();
 const lost=await received;
 assert.equal(lost.status,200);assert.equal(lost.body.status,'committed');assert.equal(lost.request.source,lostSource);
 await page.locator('#status').filter({hasText:'fetch'}).waitFor();
 await page.unroute('**/api/hosted/save');
 assert.equal(await readFile(storagePath,'utf8'),lostSource);
 const duplicateSaves=[];
 const countSave=request=>{if(request.url().endsWith('/api/hosted/save'))duplicateSaves.push(request.postDataJSON());};
 page.on('request',countSave);
 await page.reload();await page.getByRole('button',{name:'共同文档',exact:true}).waitFor();
 const [operationReply,lostOpenReply]=await Promise.all([
  page.waitForResponse(response=>response.url().endsWith('/api/hosted/operation')&&response.request().postDataJSON()?.operationId===lost.request.operationId),
  page.waitForResponse(response=>response.url().endsWith('/api/hosted/open')&&response.request().postDataJSON()?.resource==='shared'),
  open(page),
 ]);
 assert.equal(operationReply.status(),200);assert.equal((await operationReply.json()).status,'committed');
 assert.equal(lostOpenReply.status(),200);
 const afterLost=await lostOpenReply.json();assert.equal(afterLost.source,lostSource);
 await confirm(page,afterLost,lostSource);
 assert.equal(await page.locator('#save').isEnabled(),true);
 assert.equal(await readFile(storagePath,'utf8'),lostSource);
 assert.deepEqual(duplicateSaves,[]);
 page.off('request',countSave);
 result.cases.push('lost Save reconciles the original committed ID after reload, retains exact bytes and confirms the qualified writer without resending Save');

 const preview=page.waitForResponse(r=>r.url().endsWith('/api/hosted/preview') && r.status()!==429);await workspaceCommand(page, 'view', '预览');const previewResponse=await preview;assert.equal(previewResponse.status(),200);await writeFile(path.join(out,'preview.json'),await previewResponse.text());await page.locator('#render:not([hidden])').waitFor();
 await page.locator('#render').scrollIntoViewIfNeeded();
 await page.frameLocator('#render').locator('body').filter({hasText:'丢响应已提交'}).waitFor({timeout:5000});
 await writeFile(path.join(out,'preview-dom.json'),JSON.stringify(await page.frameLocator('#render').locator('body').evaluate(body=>({display:getComputedStyle(body).display,visibility:getComputedStyle(body).visibility,rect:body.getBoundingClientRect().toJSON()})),null,2));
 await fillSource(page,initial+'未保存预览。');assert.equal(await page.locator('#render').isHidden(),true); assert.equal(await page.locator('#render').evaluate(element => element.hidden), true);
 await workspaceCommand(page, 'view', '预览');
 await page.frameLocator('#render').locator('body').filter({hasText:'未保存预览'}).waitFor({timeout:5000});
 await workspaceCommand(page, 'review', '保存历史');await page.locator('#history-list [data-version-id]').first().waitFor();assert.ok(await page.locator('#history-list [data-version-id]').count()>1);
 await page.locator('#history-list [data-version-id]').first().click();await page.getByLabel('所选准确旧版 · 只读源码',{exact:true}).filter({hasText:'#metadata'}).waitFor();
 const downloading=page.waitForEvent('download');await workspaceCommand(page, 'file', '下载已保存源码');const download=await downloading;await download.saveAs(path.join(out,'download.typ'));
 assert.equal((await readFile(path.join(out,'download.typ'))).toString(),initial+'丢响应已提交。');
 await page.locator('#render').scrollIntoViewIfNeeded();
 await page.locator('#render').screenshot({path:path.join(out,'visible-preview.png')});
 await page.screenshot({path:path.join(out,'hosted-editor.png'),fullPage:true});result.cases.push('actual preview, exact saved-source download and authorized history');

 let releaseOpen, observedOpen, observedClose, failedClose;
 const openHeld=new Promise(resolve=>observedOpen=resolve);
 const resumeOpen=new Promise(resolve=>releaseOpen=resolve);
 const staleTargetClosed=new Promise((resolve,reject)=>{observedClose=resolve;failedClose=reject;});
 await bob.route('**/api/hosted/open',async route=>{
  observedOpen();await resumeOpen;
  try {
   const response=await route.fetch();assert.equal(response.status(),200);const opened=await response.json();assert.equal(typeof opened.sessionId,'string');
   const closed=bob.waitForResponse(reply=>reply.url().endsWith('/api/hosted/close')&&reply.request().postDataJSON()?.sessionId===opened.sessionId);
   await route.fulfill({response});assert.ok((await closed).ok());observedClose();
  } catch(error) { failedClose(error); }
 });
 const beforeReopen=await sourceValue(bob);
 await bob.locator('#source .cm-content').evaluate(node=>{window.__reopenSourceNode=node;});
 await workspaceCommand(bob, 'file', '重新读取与核对');await openHeld;
 assert.equal(await bob.locator('#source .cm-content').getAttribute('contenteditable'),'true');
 await bob.locator('#source .cm-content').press('ControlOrMeta+End');await bob.keyboard.insertText('\n等待核验期间的新输入😀');
 const duringReopen=beforeReopen+'\n等待核验期间的新输入😀';assert.equal(await sourceValue(bob),duringReopen);
 releaseOpen();await staleTargetClosed;await bob.unroute('**/api/hosted/open');
 assert.equal(await sourceValue(bob),duringReopen);
 assert.equal(await bob.locator('#source .cm-content').evaluate(node=>node===window.__reopenSourceNode&&node.isConnected),true);
 await bob.locator('#source .cm-content').press('ControlOrMeta+z');assert.equal(await sourceValue(bob),beforeReopen);
 await bob.locator('#source .cm-content').press('ControlOrMeta+Shift+KeyZ');assert.equal(await sourceValue(bob),duringReopen);
 await fillSource(bob,initial+'乙未提交草稿仍保留');
 result.cases.push('held reopen retains the editable owner and Undo/Redo; new typing rejects and closes the late target session');
 await workspaceCommand(page, 'view', '更新写作预览');
 await page.locator('#source [role=status]').filter({hasText:'预览对应当前草稿'}).waitFor({timeout:30000});
 await workspaceMode(page, 'V04 可视写作');
 let releaseEdit, observedEdit;
 const editHeld=new Promise(resolve=>observedEdit=resolve), resumeEdit=new Promise(resolve=>releaseEdit=resolve);
 await page.route('**/api/hosted/editor/edit',async route=>{const response=await route.fetch();assert.equal(response.status(),200);observedEdit();await resumeEdit;await route.fulfill({response});});
 await page.getByRole('textbox',{name:'编辑段落文字',exact:true}).last().fill('迟到富编辑不能恢复撤销的授权');await editHeld;
 const policy=await api('/api/hosted/admin/policy',undefined,'admin');policy.users.alice.grants={};
 await api('/api/hosted/admin/policy',{expectedGeneration:policy.generation,users:policy.users},'admin');
 await page.locator('#status').filter({hasText:'缓存已清除'}).waitFor({timeout:12000});assert.equal(await sourceValue(page),'');releaseEdit();await pause(500);assert.equal(await sourceValue(page),'');await page.unroute('**/api/hosted/editor/edit');
 assert.equal(await page.locator('#render').isHidden(),true); assert.equal(await page.locator('#render').evaluate(element => element.hidden), true);assert.equal(await page.locator('#history-list').isHidden(),true); assert.equal(await page.locator('#history-list').evaluate(element => element.hidden), true);assert.equal(await page.locator('#stable-link').isHidden(),true); assert.equal(await page.locator('#stable-link').evaluate(element => element.hidden), true);assert.match(await sourceValue(bob),/仍保留/);
 const cached=await page.evaluate(()=>Object.keys(sessionStorage).filter(k=>k.startsWith('weftext-hosted-draft:')));assert.deepEqual(cached,[]);
 result.cases.push('revoked actor display/preview/cache cleared, late rich edit cannot restore the old draft, and other actor draft survives');
 assert.deepEqual(result.pageErrors,[]);result.completed=true;
}catch(e){result.failure=String(e.stack??e);if(page)await page.screenshot({path:path.join(out,'failure.png'),fullPage:true}).catch(()=>{});throw e;}
finally{await browser?.close();await stop(local);await stop(server);await writeFile(path.join(out,'results.json'),stringifyServeJson(result, 2));await writeFile(path.join(out,'server.stderr.log'),stderr);console.log(JSON.stringify({out,cases:result.cases,completed:result.completed,pageErrors:result.pageErrors}));}
