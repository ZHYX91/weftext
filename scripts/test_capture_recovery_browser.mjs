/** Headless Chrome presentation checks with synthetic author-only recovery data. */
import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
import {chromium} from "./_browser_runtime.mjs";
import path from "node:path";
import {fileURLToPath,pathToFileURL} from "node:url";
assert.equal(process.argv.length,3,"Usage: node scripts/test_capture_recovery_browser.mjs ABSOLUTE_NEW_OUTPUT");
const repo=path.resolve(path.dirname(fileURLToPath(import.meta.url)),".."),out=path.resolve(process.argv[2]);
assert.ok(path.isAbsolute(process.argv[2]),"Output must be absolute");
const relativeOutput=path.relative(repo,out);
assert.ok(path.isAbsolute(relativeOutput)||relativeOutput===".."||relativeOutput.startsWith(".."+path.sep),"Keep evidence outside the product repository");
await mkdir(out,{recursive:false});
const {createServer}=await import(pathToFileURL(path.join(repo,"app/node_modules/vite/dist/node/index.js")).href);
const result={scope:"Owned headless Chrome; synthetic copy-only data, no Core or native acceptance",checks:[],errors:[],ownership:{browserClosed:false,viteClosed:false}};
let vite,browser;
try {
 vite=await createServer({root:path.join(repo,"app"),configFile:false,server:{host:"127.0.0.1",port:0,hmr:false}});await vite.listen();
 browser=await chromium.launch({executablePath:process.env.WEFTEXT_BROWSER_EXECUTABLE});
 const page=await browser.newPage();page.on("pageerror",error=>result.errors.push(String(error.stack||error)));
 await page.route("**/capture-recovery-fixture",route=>route.fulfill({contentType:"text/html",body:'<!doctype html><meta charset="utf-8"><main id="capture"></main>'}));
 await page.goto(`http://127.0.0.1:${vite.httpServer.address().port}/capture-recovery-fixture`);
 await page.evaluate(()=>import("/src/ui-locale-default.ts"));
 // The same recovery renderer is used by Local, Hosted, checkpoint and field recovery.
 // Distinct pending/current cuts and addresses are synthetic, not a real Core claim.
 await page.evaluate(async()=>{
  const [{appendRecoveryProposal},state,{locale,prepareUiLocale}]=await Promise.all([import("/src/capture-recovery-view.ts"),import("/src/capture-draft-state.ts"),import("/src/ui-locale.ts")]);
  await prepareUiLocale("zh-CN"); locale.set("zh-CN");
  const host=document.getElementById("capture");host.replaceChildren();
  const provenance={producerId:crypto.randomUUID(),inputId:"a".repeat(32),revision:1};
  const input=()=>({texts:Object.fromEntries(state.captureTextSlots.map(slot=>[slot,[]])),bodyMode:null,rawInputs:[],detachedRawInputs:[]});
  const pending=input(),current=input();
  pending.texts.title.push({text:"pending title",provenance});current.texts.body.push({text:"current\ud800\0",provenance});
  pending.rawInputs.push({fieldId:"fixture/list",valuePath:[{kind:"index",index:0}],controlRole:"value:int",text:"first",provenance});
  current.detachedRawInputs.push({retirementId:crypto.randomUUID(),reason:"structure",input:{fieldId:"fixture/list",valuePath:[{kind:"index",index:1}],controlRole:"value:text",text:"second",provenance}});
  const proposal={kind:"captureTransport",id:"fixture",owner:{kind:"capture",draftId:crypto.randomUUID()},producerId:provenance.producerId,producerRevision:2,baseRevision:1,sequence:1,pending:{producerRevision:1,command:{kind:"fullInput",expectedRevision:1,mutationId:"original-operation",fingerprint:"a".repeat(64)},input:pending},input:current};
  appendRecoveryProposal(host,proposal);
  window.recoveryFixture={locale,async english(){await prepareUiLocale("en-US");locale.set("en-US");}};
 });
 const recoveryControls=page.locator("#capture textarea");assert.equal(await recoveryControls.count(),4);
 assert.deepEqual(await recoveryControls.evaluateAll(controls=>controls.map(control=>({value:control.value,label:control.labels?.[0]?.textContent,readonly:control.readOnly}))),[
  {value:"pending title",label:"作者标题（可选）",readonly:true},
  {value:"first",label:"找回的字段文字",readonly:true},
  {value:"current\ud800\0",label:"正文",readonly:true},
  {value:"second",label:"找回的字段文字",readonly:true},
 ]);
 const addresses=page.locator("#capture details pre");
 assert.deepEqual(await addresses.allTextContents(),["original-operation",'字段 fixture/list，路径 [{"kind":"index","index":0}]，控件 value:int','字段 fixture/list，路径 [{"kind":"index","index":1}]，控件 value:text']);
 assert.equal(await addresses.first().isVisible(),false);
 await page.locator("#capture details summary").first().click();
 assert.equal(await addresses.first().isVisible(),true);
 await page.evaluate(()=>window.recoveryFixture.english());
 assert.equal(await page.getByRole("textbox",{name:"Body",exact:true}).inputValue(),"current\ud800\0");
 assert.equal(await page.getByRole("textbox",{name:"Recovered field text",exact:true}).last().inputValue(),"second");
 assert.match((await addresses.last().textContent())??"",/Field fixture\/list.*index.*1.*value:text/);
 result.checks.push("shared recovery renderer exposes exact UTF16 text under ordinary labels, with original addresses accessible in localized details");
 if(result.errors.length)throw new Error("Browser page errors");result.ok=true;
} catch(error) {result.ok=false;result.errors.push(String(error.stack||error));process.exitCode=1;}
finally {if(browser){await browser.close();result.ownership.browserClosed=true;}if(vite){await vite.close();result.ownership.viteClosed=true;}await writeFile(path.join(out,"result.json"),JSON.stringify(result,null,2)+"\n");}
console.log(JSON.stringify({ok:result.ok,checks:result.checks.length,out}));
