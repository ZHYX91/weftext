// Real Chromium DOM checks for the shared locale bindings and migrated display components.
// This component check does not claim Core preference persistence, platform IME or full LC10 acceptance.
import assert from 'node:assert/strict';
import { mkdir, writeFile, readFile, readdir } from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import { chromium } from './_browser_runtime.mjs';
import { createServer } from '../app/node_modules/vite/dist/node/index.js';
import path from 'node:path';
assert.equal(process.argv.length, 3, 'Usage: node scripts/test_ui_locale_components_browser.mjs ABSOLUTE_NEW_OUTPUT');
assert.ok(path.isAbsolute(process.argv[2]), 'Output must be absolute');
const repo = path.resolve(import.meta.dirname, '..'), out = path.resolve(process.argv[2]), relativeOutput = path.relative(repo, out);
assert.ok(path.isAbsolute(relativeOutput) || relativeOutput === '..' || relativeOutput.startsWith('..' + path.sep), 'Keep private evidence outside the product repository');
await mkdir(out, { recursive: false });
const sourceRoot=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../app/src');
async function sourceManifest(directory=sourceRoot) {const files={};for(const entry of await readdir(directory,{withFileTypes:true})){const target=path.join(directory,entry.name);if(entry.isDirectory())Object.assign(files,await sourceManifest(target));else if(/\.(?:ts|css)$/.test(entry.name))files[path.relative(sourceRoot,target).replaceAll('\\','/')]=createHash('sha256').update(await readFile(target)).digest('hex');}return files;}
const testedSources=await sourceManifest();
let browser, vite;
const result = { scope: 'actual shared bindings and navigation components in a real DOM; no Core/platform acceptance', cases: [], pageErrors: [], apiRequests: [], sources:testedSources, harnessSha256:createHash('sha256').update(await readFile(fileURLToPath(import.meta.url))).digest('hex') };
try {
  vite = await createServer({ root: path.join(repo, 'app'), configFile: false, server: { host: '127.0.0.1', port: 0, hmr: false, watch: { ignored: ['**/*'] } } });
  await vite.listen();
  const base = new URL('http://127.0.0.1:' + vite.httpServer.address().port);
  browser = await chromium.launch({ ...(process.env.WEFTEXT_BROWSER_EXECUTABLE ? { executablePath: process.env.WEFTEXT_BROWSER_EXECUTABLE } : { channel: 'chrome' }), headless: true });
  result.browser = browser.version();
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  page.on('pageerror', error => result.pageErrors.push(String(error)));
  page.on('request', request => { if (new URL(request.url()).pathname.startsWith('/api/')) result.apiRequests.push(request.url()); });
  await page.route('**/__locale-components', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><html lang="zh-CN"><body><main id="proof"></main></body></html>' }));
  await page.goto(new URL('/__locale-components', base).href);
  const checks = await page.evaluate(async () => {
    const { localeApi: api, ui, graphCanvas, defaultCamera, tagPicker, TagTree, openEverydayMenu, InterfaceLocaleControl, SourceEditor, localizedGotoLine, openSearchPanel, getSearchQuery, undo, redo, undoDepth, redoDepth } = await import('/src/ui-locale.browser.ts');
    const { locale, message, displayMessage, setUiText, setUiAttr, LocaleScope, disposeUiTree, replaceUiChildren, bindDeclaredUi, uiTextValue } = api;
    const check = (value, name) => { if (!value) throw new Error(name); passed.push(name); }, passed = [];
    const tick = () => new Promise(resolve => setTimeout(resolve, 30));
    const host = document.getElementById('proof');
    locale.set('zh-CN');
    const label = ui('label', '', message('capture.body')), input = ui('textarea');
    input.value = '作者原文\r\n\ud800\u0000😀 العربية'; input.setSelectionRange(1, 5, 'backward');
    const checkbox = ui('input'); checkbox.type = 'checkbox'; checkbox.checked = true;
    const icon = document.createElement('span'); icon.textContent = '◎';
    label.prepend(checkbox); label.append(input, icon); host.append(label); input.focus(); input.setSelectionRange(1, 5, 'backward');
    let edits = 0; label.addEventListener('input', () => edits++); label.addEventListener('change', () => edits++);
    const before = { value: input.value, start: input.selectionStart, end: input.selectionEnd, direction: input.selectionDirection };
    await api.prepareUiLocale('en-US');
    locale.set('en-US');
    check(label.firstChild === checkbox && checkbox.isConnected && checkbox.checked && label.contains(input) && label.contains(icon), 'element labels retain appended/prepended controls and icons');
    check(document.activeElement === input && input.value === before.value && input.selectionStart === before.start && input.selectionEnd === before.end && input.selectionDirection === before.direction && edits === 0, 'locale refresh preserves raw UTF-16, focus, selection and author input event count');
    check(label.textContent.includes('Body'), 'only the owned product text slot changes');
    const direct = document.createElement('label'), button = ui('button', '', 'original child'), directScope = new LocaleScope();
    directScope.bindText(direct, message('common.save')); direct.append(button); host.append(direct); locale.set('zh-CN');
    check(direct.contains(button) && button.textContent === 'original child' && direct.textContent.startsWith('保存'), 'explicit LocaleScope also owns one text slot');
    const author = ui('p'); setUiText(author, '\ud800中文作者'); host.append(author);
    check(uiTextValue({ key: 'common.save', params: {} }) === '[object Object]', 'untrusted author objects are not implicitly decoded as product messages');
    locale.set('en-US'); check(author.textContent === '\ud800中文作者', 'plain author text remains exact through later language changes');
    const disconnected = ui('button', '', message('common.close')); locale.set('zh-CN');
    check(disconnected.textContent === 'Close', 'detached product display is paused');
    host.append(disconnected); await tick(); check(disconnected.textContent === '关闭', 'reconnected display catches up to the current language');
    const expectedErrors = []; const onerror = event => { expectedErrors.push(String(event.error)); event.preventDefault(); }; window.addEventListener('error', onerror);
    const a = ui('input'), b = ui('input'); let fail = false;
    setUiAttr(a, 'aria-label', () => { if (fail) throw new Error('owned reconnect failure'); return message('common.save'); });
    setUiAttr(b, 'aria-label', message('common.close')); locale.set('en-US'); fail = true; host.append(a, b); await tick();
    check(b.getAttribute('aria-label') === 'Close' && expectedErrors.length === 1, 'one reconnect failure does not prevent another display from refreshing');
    fail = false; host.append(document.createTextNode('')); await tick(); check(a.getAttribute('aria-label') === 'Save', 'failed reconnect remains available for a later retry');
    window.removeEventListener('error', onerror); disposeUiTree(a); disposeUiTree(b); a.remove(); b.remove();
    const retained = ui('p', '', message('common.operation', { operationId: 'private-original' })); host.append(retained); disposeUiTree(retained); retained.remove(); setUiText(retained, 'new public context'); host.append(retained); locale.set('zh-CN');
    check(retained.textContent === 'new public context', 'retired product message parameters cannot revive in a reused display');
    const tree = new TagTree([{ reference: 'weftext-tag://owned/one', tagId: 'one', displayName: '作者标签😀', parentTagId: null }], true);
    const picker = tagPicker(tree, { label: message('graph.tagCondition'), value: 'weftext-tag://owned/one', changed() { throw new Error('Language must not change the tag reference'); } }); host.append(picker);
    const tagSearch = picker.querySelector('input'), tagSelect = picker.querySelector('select'); tagSearch.value = '未完成搜索'; tagSearch.focus();
    locale.set('en-US'); check(picker.querySelector('input') === tagSearch && picker.querySelector('select') === tagSelect && tagSearch.value === '未完成搜索' && tagSelect.value === 'weftext-tag://owned/one' && document.activeElement === tagSearch, 'tag picker translation retains exact controls, search input and selected tag identity');
    const state = { positions: new Map([['root', { x: 100, y: 100 }], ['author', { x: 250, y: 120 }]]), camera: defaultCamera() };
    const graph = graphCanvas([{ key: 'root', title: message('heading.documentRoot') }, { key: 'author', title: '真实作者标题' }], [{ key: 'edge', source: 'root', target: 'author', directed: true, label: message('heading.readOnlyStructure') }], state, () => {}, () => {}, '', message('heading.layoutOnly')); host.append(graph);
    const group = graph.querySelector('[data-graph-key=root]'), edge = graph.querySelector('[data-graph-key=edge]'), camera = state.camera, positions = JSON.stringify([...state.positions]);
    locale.set('zh-CN'); locale.set('en-US');
    check(graph.querySelector('[data-graph-key=root]') === group && graph.querySelector('[data-graph-key=edge]') === edge && state.camera === camera && JSON.stringify([...state.positions]) === positions, 'graph labels change without replacing graph nodes, edges, layout or camera');
    check(group.querySelector('title').textContent === uiTextValue(message('heading.documentRoot')) && edge.getAttribute('aria-label') === uiTextValue(message('heading.readOnlyStructure')), 'SVG labels and accessibility text use the same live catalog');
    openEverydayMenu(message('common.open'), [{ id: 'original-action', label: message('common.save'), run() { throw new Error('Language must not execute actions'); } }], () => {});
    const dialog = document.querySelector('dialog'), search = dialog.querySelector('input'); search.value = '原始组合输入'; search.focus(); search.setSelectionRange(1, 3); search.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }));
    locale.set('zh-CN'); check(document.querySelector('dialog') === dialog && dialog.open && dialog.querySelector('input') === search && document.activeElement === search && search.value === '原始组合输入' && search.selectionStart === 1 && search.selectionEnd === 3, 'an open menu retains its existing input and composition session during translation');
    check(dialog.getAttribute('aria-label') === '打开', 'already-open dialog labels update in place');
    dialog.dispatchEvent(new Event('cancel', { cancelable: true }));
    check(dialog.open && document.activeElement === search, 'menu cancellation does not interrupt its active composition');
    search.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true }));
    dialog.dispatchEvent(new Event('cancel', { cancelable: true }));
    check(!dialog.open && !dialog.isConnected, 'the completed menu composition closes before another component receives focus');
    const originalRaw = input.value, quoted = ui('p', '', displayMessage('common.operation', { operationId: originalRaw })); host.append(quoted); locale.set('en-US');
    check(quoted.textContent.endsWith(originalRaw) && input.value === before.value && edits === 0, 'local composed labels preserve lone surrogates, NUL and RTL author text without author events');
    const declared = document.createElement('div'); declared.innerHTML = '<label><span data-ui-message="common.save"></span><input value="unchanged author"></label>'; host.append(declared); bindDeclaredUi(declared);
    const declaredInput = declared.querySelector('input'); locale.set('zh-CN'); locale.set('en-US');
    check(declared.querySelector('input') === declaredInput && declaredInput.value === 'unchanged author' && declared.querySelector('span').textContent === 'Save', 'declared static product slots update without replacing nested author controls');
    const retirement = ui('div'), reused = ui('input'); let retiredReads = 0;
    retirement.append(ui('p', '', () => { retiredReads++; return message('common.operation', { operationId: 'retired-authorized-resource' }); }), reused); host.append(retirement);
    replaceUiChildren(retirement, reused); const afterRetirement = retiredReads; locale.set('zh-CN');
    check(retiredReads === afterRetirement && retirement.firstChild === reused, 'display replacement retires captured parameters while keeping an explicitly reused control');
    const reads = [], writes = []; let finishWrite;
    const old = new InterfaceLocaleControl({ read: () => new Promise(resolve => reads.push(resolve)), write: (revision, language) => { writes.push({ revision, language }); return new Promise(resolve => { finishWrite = resolve; }); } }); host.append(old.element);
    const language = old.element.querySelector('select'); language.value = 'en-US'; language.dispatchEvent(new Event('change')); await tick();
    check(reads.length === 2 && locale.current === 'en-US', 'language selection takes effect while the initial preference read is still pending');
    reads[0]({ revision: 0, preferences: { uiLocale: 'zh-CN' } }); await tick(); check(locale.current === 'en-US', 'a late initial preference read cannot replace a newer explicit choice');
    reads[1]({ revision: 0, preferences: { uiLocale: 'zh-CN' } }); await tick(); check(writes.length === 1 && writes[0].revision === 0 && writes[0].language === 'en-US', 'preference persistence uses the actual read revision and exact chosen language');
    old.dispose();
    const current = new InterfaceLocaleControl({ read: async () => ({ revision: 3, preferences: { uiLocale: 'zh-CN' } }), write: async () => { throw new Error('No new audience write was requested'); } }); host.append(current.element); await tick();
    finishWrite({ revision: 1, preferences: { uiLocale: 'en-US' } }); await tick();
    check(locale.current === 'zh-CN' && current.element.querySelector('select').value === 'zh-CN' && !old.element.isConnected, 'a disposed audience cannot apply a late preference completion to its successor');
    current.dispose();
    const editorChanges = [], sourceEditor = new SourceEditor('first\r\n作者 second\nthird', value => editorChanges.push(value), () => {});
    host.append(sourceEditor.view.dom); await tick();
    sourceEditor.view.dispatch({ changes: { from: sourceEditor.view.state.doc.length, insert: '\noriginal edit' }, selection: { anchor: 3 } });
    openSearchPanel(sourceEditor.view); await tick();
    const cmDom = sourceEditor.view.dom, contentDom = sourceEditor.view.contentDOM, cmSearch = cmDom.querySelector('.cm-search'), cmFind = cmSearch.querySelector('input[name=search]'), cmReplace = cmSearch.querySelector('input[name=replace]'), cmCase = cmSearch.querySelector('input[name=case]');
    cmFind.value = '作者'; cmFind.dispatchEvent(new Event('input', { bubbles: true })); cmReplace.value = 'raw replacement\ud800'; cmReplace.dispatchEvent(new Event('input', { bubbles: true })); cmCase.checked = true; cmCase.dispatchEvent(new Event('change', { bubbles: true }));
    cmFind.focus(); cmFind.setSelectionRange(0, 1); cmFind.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }));
    const cmState = sourceEditor.view.state, cmQuery = getSearchQuery(cmState), history = [undoDepth(cmState), redoDepth(cmState)], changeCount = editorChanges.length;
    locale.set('en-US');
    check(sourceEditor.view.dom === cmDom && sourceEditor.view.contentDOM === contentDom && sourceEditor.view.state === cmState && cmDom.querySelector('.cm-search') === cmSearch, 'CodeMirror locale change retains its actual view, content DOM, complete state and open search panel');
    const retainedSearch = { sameInput: cmSearch.querySelector('input[name=search]') === cmFind, focused: document.activeElement === cmFind,
      value: cmFind.value === '作者', selectionStart: cmFind.selectionStart === 0, selectionEnd: cmFind.selectionEnd === 1,
      replacement: cmReplace.value === 'raw replacement\ud800', caseSensitive: cmCase.checked, sameQuery: getSearchQuery(sourceEditor.view.state) === cmQuery };
    check(Object.values(retainedSearch).every(Boolean), 'search translation retains original query, replacement, flags, focused input and composition selection: ' + JSON.stringify(retainedSearch));
    check(cmFind.getAttribute('aria-label') === 'Find' && cmSearch.querySelector('[name=next]').textContent === 'next' && contentDom.getAttribute('aria-label') === 'Typst source editor' && cmState.phrase('current match') === 'current match', 'existing search, source ARIA and later library announcements resolve the current catalog');
    cmFind.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true }));
    localizedGotoLine(sourceEditor.view); await tick();
    const goto = cmDom.querySelector('.cm-goto-line'), lineInput = goto.querySelector('input[name=line]'); lineInput.value = '+2:3'; lineInput.focus(); lineInput.setSelectionRange(1, 3); const gotoState = sourceEditor.view.state;
    locale.set('zh-CN');
    check(cmDom.querySelector('.cm-goto-line') === goto && goto.querySelector('input[name=line]') === lineInput && lineInput.value === '+2:3' && document.activeElement === lineInput && lineInput.selectionStart === 1 && lineInput.selectionEnd === 3 && gotoState === sourceEditor.view.state, 'an already-open go-to panel keeps its input and editor state while its labels translate');
    check(goto.textContent.includes('跳转到行') && history[0] === undoDepth(sourceEditor.view.state) && history[1] === redoDepth(sourceEditor.view.state) && editorChanges.length === changeCount && cmState.doc.toString() === sourceEditor.view.state.doc.toString(), 'language changes preserve original source bytes and both undo and redo depths without author change events');
    const editedSource = sourceEditor.source; check(undo(sourceEditor.view) && sourceEditor.source === 'first\r\n作者 second\nthird' && redo(sourceEditor.view) && sourceEditor.source === editedSource, 'the same pre-switch undo entry remains executable and redo restores its exact source');

    const { HostedEditor } = await import('/src/hosted-editor.ts');
    const { PersonalControlInput } = await import('/src/personal-control-input.ts');
    const { queryDataResult } = await import('/src/query-result.test-support.ts');
    const { HostedReview } = await import('/src/hosted-review.ts');
    const source = '#metadata((kind: "weftext.query")) <weftext-query-q>', plan = {scope:{descendants:true,lifecycle:'live'},types:[],select:[],order:[]};
    const item = {id:'q',key:'q',label:'weftext-query-q',kind:'definition',callFrom:1,range:{from:0,to:source.length,utf16From:0,utf16To:source.length,raw:source,writable:true},writable:true,builderSupported:true,runnable:true,plan,binding:null,call:null,reason:null,controlKind:null,controlReason:null,controlDiagnostics:[]};
    const queryNode = {key:'query-q',kind:'tag',tag:null,text:null,attrs:{'data-weftext-query-label':item.label},children:[],origin:{path:'resource:A',from:1,to:source.length,utf16From:1,utf16To:source.length,raw:source.slice(1),isMain:true,syntaxKind:'FuncCall'},writable:false};
    const recovered=[], inputOwners=[], editorHost=ui('section'), queryHost=ui('section');host.append(editorHost,queryHost);
    const controls=new PersonalControlInput(document,()=>true,value=>recovered.push(value));
    let heldEdit, releaseEdit, editRequests=0;
    const editorRequest=async(route,body)=>{
      if(route==='fonts') throw new Error('Font delivery is outside this isolated input-lifetime component fixture');
      if(route==='me')return {actor:'component',deployment:'component'};
      if(route==='navigation/ref'){const resource=body.sessionId.startsWith('B')?'B':body.sessionId==='A3'?'A-new':'A';return {resource,reference:resource==='B'?'weftext-node://workspace/node-B':'weftext-node://workspace/node-A'};}
      if(route==='query/catalog')return {formSchema:{definitions:{},fields:[],types:[],aliases:{}}};
      if(route==='query/embedded/discover')return {serial:body.serial,source:body.source,sourceHash:'component-proof',syntaxValid:true,occurrences:[structuredClone(item)]};
      if(route==='query/embedded/run')return {serial:body.serial,sourceHash:'component-proof',occurrenceId:'q',draftPreview:true,result:{...queryDataResult(),queryId:'frozen-q',columns:[]}};
      if(route==='query/embedded/edit'){editRequests++;if(heldEdit)await heldEdit;return {serial:body.serial,sourceHash:'component-proof',patchUnit:'utf16',source:body.source,patches:[]};}
      if(route==='editor/map')return {serial:body.serial,sourceHash:'component-proof',syntaxValid:true,literalRegions:[],structures:[],title:{status:'absent',text:null,range:null,construct:null,encoding:null},subtitle:{status:'absent',text:null,range:null,construct:null,encoding:null},bodyInsertion:null,unavailableReason:null,notes:{sourceHash:'component-proof',syntaxValid:true,entries:[]},headingNumbering:{sourceHash:'component-proof',settings:null,editable:true,frozenEndnotesRequired:false,reason:null},bodyBlocks:[]};
      if(route==='editor/render')return {ok:true,source:body.source,serial:body.serial,tree:null,failure:null,sourceInfo:{syntaxTokens:[]}};
      throw new Error('Unexpected component route '+route);
    };
    const hosted=new HostedEditor(editorHost,{request:editorRequest,runQuery:async()=>{throw Error("This locale fixture must not execute a Query");}},()=>{},()=>{},error=>{throw error;},{openRow:async()=>{},canOpenRow:()=>false,openOwner:async()=>{},output:()=>{},authorInputs:(owner,current,sink,revision)=>{inputOwners.push(owner);return controls.session('component',1,owner,current,sink,revision);}});
    hosted.personalInputReference('A','weftext-node://workspace/node-A');
    hosted.personalInputReference('B','weftext-node://workspace/node-B');
    hosted.personalInputReference('A-new','weftext-node://workspace/node-A');
    // Font delivery is outside this component fixture; editor and Query owners,
    // their actual requests, retained inputs and disposal paths remain real.
    hosted.fonts = { ensureDefaults: async () => {} };
    const mountQuery=async()=>{
      const query=hosted.queries,basis={sessionId:hosted.sessionId,source:hosted.value,serial:hosted.serial,inputId:hosted.authorInputId};
      await query.discover(basis);query.beginProjection(queryNode,basis);const mount=query.forNode(queryNode);queryHost.replaceChildren(mount);await tick();
      if(!mount.querySelector('.embedded-query-builder')){mount.querySelector('[data-query-edit=builder]').click();await tick();}
      return {query,mount};
    };
    const where=mount=>{
      const input=[...mount.querySelectorAll('textarea')].find(node=>node.getAttribute('aria-label')===`${item.label} ${uiTextValue(message('embeddedQuery.conditionLabel'))}`);
      if(!input)throw new Error('The actual shared Query CEL proposal control is unavailable');
      const details=input.closest('details');if(details && !details.open)details.querySelector('summary').click();return input;
    };
    const type=(input,text)=>{input.focus();input.setSelectionRange(input.value.length,input.value.length);input.dispatchEvent(new InputEvent('beforeinput',{bubbles:true,inputType:'insertText',data:text}));input.setRangeText(text,input.selectionStart,input.selectionEnd,'end');input.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText',data:text}));};
    const queryButton=(mount,key)=>[...mount.querySelectorAll('button')].find(node=>node.textContent===uiTextValue(message(key)));
    hosted.open('A1','A',source);hosted.disabled=false;await hosted.changeMode('write');
    const first=await mountQuery(), oldInput=where(first.mount);type(oldInput,'true');
    queryButton(first.mount,'queryPlan.adoptCondition').click();
    const originalRecord=recovered.at(-1);oldInput.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}));
    hosted.open('B1','B','other source');hosted.disabled=false;
    hosted.open('A2','A',source);hosted.disabled=false;await hosted.changeMode('write');
    const second=await mountQuery(), freshInput=where(second.mount), freshApply=second.mount.querySelector('[data-query-edit=builderApply]');
    check(first.query===second.query && oldInput!==freshInput,'retained A to B to A reuses the real Query controller with a fresh author control');
    oldInput.value='late old composition';oldInput.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true,data:'late old composition'}));oldInput.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertCompositionText',data:'late old composition'}));
    type(freshInput,' && false');
    check(freshInput.value==='true && false' && recovered.at(-1).text.includes(' && false') && recovered.at(-1).context.owner.resource==='A' && recovered.every(record=>!record.text.includes('late old composition')),'fresh retained-session typing is recovered under its actual owner while late old IME terminal events are rejected');
    check(originalRecord.text==='true' && originalRecord.context.owner.resource==='A','the retired original proposal remains separately copyable with its original owner');
    await tick();check(freshApply.disabled,'automatic Query completion cannot re-enable Apply for a proposal from an earlier session');
    queryButton(second.mount,'embeddedQuery.recheckBuilder').click();await tick();
    const apply=second.mount.querySelector('[data-query-edit=builderApply]');check(!apply.disabled,'explicit exact-source recheck qualifies only the current retained proposal');
    heldEdit=new Promise(resolve=>{releaseEdit=resolve;});apply.click();await tick();
    check(editRequests===1 && apply.disabled,'the original builder submission is fenced while its request is pending');
    queryButton(second.mount,'embeddedQuery.discardBuilder').click();await tick();second.mount.querySelector('[data-query-edit=builder]').click();await tick();
    const replacement=where(second.mount);type(replacement,'replacement proposal');releaseEdit();await tick();
    check(where(second.mount)===replacement && replacement.value==='replacement proposal' && second.query.hasUnappliedAuthorInputs,'a late successful original submission cannot clear a newly opened proposal');
    heldEdit=new Promise(resolve=>{releaseEdit=resolve;});second.mount.querySelector('[data-query-edit=builderApply]').click();await tick();
    type(replacement,' later input');releaseEdit();await tick();
    check(where(second.mount)===replacement && replacement.value==='replacement proposal later input' && second.query.hasUnappliedAuthorInputs,'successful submission also preserves later raw input in the same proposal');
    heldEdit=undefined;
    const literal=hosted.writing.host.onPersonalInput;
    check(typeof literal==='function','the actual writing controller exposes its installed pending-input callback');
    literal('component-literal','old alias input',1);
    const beforeAlias=recovered.length;hosted.pauseSession();hosted.rebindResourceAlias('A-new','A');hosted.open('A3','A-new',source);hosted.disabled=false;await hosted.changeMode('write');
    const alias=await mountQuery();type(where(alias.mount),' alias input');
    check(inputOwners.at(-1).resource==='A-new' && recovered.slice(beforeAlias).some(record=>record.context.owner.resource==='A-new'),'alias rebind creates new input producers for the freshly authorized resource');
    {literal('component-literal','new alias input',2);const personal=hosted.personalInputRecords().filter(record=>record.slot==='literal-pending');check(personal.some(record=>record.owner.resource==='A' && record.origin.detached.some(piece=>piece.text==='old alias input')) && personal.some(record=>record.owner.resource==='A-new' && record.origin.detached.some(piece=>piece.text==='new alias input')),'new literal input after alias rebind does not rewrite earlier personal records');}

    const reviewContainer=ui('section');host.append(reviewContainer);
    const rights={read:true,write:true,target:false,accept:false,proofread:false,sourceRead:false,sourceWrite:false};
    const annotations=[{id:'source-thread',body:'source author text',reviewState:'open',replies:[]},{id:'media-thread',body:'media author text',reviewState:'open',replies:[],resourceLocation:{asset:'thread-media',resource:'weftext-resource://workspace/thread-media',revision:'thread-version',target:{kind:'whole_resource'}}}];
    const review=new HostedReview(reviewContainer,async route=>route==='review'?{resources:[{resource:'document',rights}]}:{resource:'document',rights,basis:'actual-review-basis',annotations},()=>null,async()=>{},()=>{},()=>{},undefined,undefined,(owner,current,sink,revision)=>controls.session('component',1,owner,current,sink,revision));
    await review.connect('component','actor',1);
    sessionStorage.setItem(review.prefix+encodeURIComponent('document'),JSON.stringify({body:'',replacement:'',purpose:'comment',target:'media',replies:{},media:{asset:'selected-other',resource:'weftext-resource://workspace/selected-other',revision:'selected-other-version',target:null}}));
    await review.run(()=>review.open('document'));
    type(reviewContainer.querySelector('[data-annotation-id="source-thread"] textarea'),'source reply');const sourceReply=recovered.at(-1);
    type(reviewContainer.querySelector('[data-annotation-id="media-thread"] textarea'),'media reply');const mediaReply=recovered.at(-1);
    type([...reviewContainer.querySelectorAll('textarea')].find(input=>input.getAttribute('aria-label')===uiTextValue(message('hostedReview.bodyLabel'))),'new media annotation');const newMedia=recovered.at(-1);
    check(sourceReply.context.owner.annotationId==='source-thread' && sourceReply.context.owner.resource==='document' && !('asset' in sourceReply.context.owner),'the actual source-thread reply does not borrow a different selected media owner');
    check(mediaReply.context.owner.annotationId==='media-thread' && mediaReply.context.owner.asset==='thread-media' && mediaReply.context.owner.revision==='thread-version','the actual media-thread reply retains its own exact media version');
    check(newMedia.context.owner.asset==='selected-other' && newMedia.context.owner.revision==='selected-other-version' && !('annotationId' in newMedia.context.owner),'new media annotation input retains its independently selected target');
    review.clear();reviewContainer.remove();

    const {valueEditor,nativeFormControls,nativeControlAddress}=await import('/src/ui-locale.browser.ts');
    const schema={definitions:{},fields:[],types:[],aliases:{}};
    const shape={kind:'record',unknown:'preserve',members:{names:{shape:{kind:'list',min:0,max:null,items:{kind:'scalar',semantic:'text'}},required:true,nullable:false}}};
    const rawValue={kind:'record',value:[{key:'names',value:{kind:'array',value:[{kind:'text',value:'exact\r\n作者\ud800\u0000😀 العربية'}]}},{key:'title',value:{kind:'text',value:'pending'}}]};
    const fieldSession=controls.session('component',1,{kind:'field',resource:'document',fieldId:'actual-field-id'},()=>true);
    let editedValue;const nativeForm=valueEditor(shape,rawValue,schema,value=>{editedValue=value;},message('field.names'),{fieldId:'actual-field-id',path:[]},0,undefined,{session:fieldSession,slot:'native-field'});host.append(nativeForm);
    const authorControl=nativeForm.querySelector('textarea'), address=nativeControlAddress(authorControl), formControls=nativeFormControls(nativeForm), originalControlValue=authorControl.value;
    authorControl.focus();authorControl.setSelectionRange(1,3,'backward');let nativeEvents=0;nativeForm.addEventListener('input',()=>nativeEvents++);nativeForm.addEventListener('change',()=>nativeEvents++);
    locale.set('en-US');locale.set('zh-CN');
    check(nativeForm.querySelector('textarea')===authorControl && authorControl.value===originalControlValue && document.activeElement===authorControl && authorControl.selectionStart===1 && authorControl.selectionEnd===3 && authorControl.selectionDirection==='backward' && nativeEvents===0,'native schema form translation preserves the actual author control, raw value, selection and zero author events');
    check(JSON.stringify(address.identity.path)===JSON.stringify([{kind:'member',key:'names'},{kind:'index',index:0}]) && address.identity.fieldId==='actual-field-id' && nativeFormControls(nativeForm).every(([key,control],index)=>key===formControls[index][0] && control===formControls[index][1]),'native schema addresses use the permanent FieldId and unique real Core member/index paths across UI languages');
    authorControl.setSelectionRange(authorControl.value.length,authorControl.value.length);type(authorControl,' fresh');
    check(editedValue.value.find(member=>member.key==='title').value.value==='pending' && editedValue.value.find(member=>member.key==='names').value.value[0].value===rawValue.value[0].value.value[0].value+' fresh','native schema editing preserves unknown authored keys and values rather than translating them');
    const unregistered=document.createElement('input');nativeForm.append(unregistered);let addressRefused=false;try{nativeFormControls(nativeForm);}catch{addressRefused=true;}unregistered.remove();
    check(addressRefused,'an unregistered native form control cannot acquire a FieldId by decoding its label or DOM order');
    fieldSession.retire();nativeForm.remove();

    const { RecognitionPanel, ProofreadingPanel, defaultProcessingSettings } = await import('/src/ui-locale.browser.ts');
    const cloneWire = value => JSON.parse(JSON.stringify(value));
    const recoveryLoss = {code:'content-import-loss',explanation:message('common.unavailable'),diagnostics:[{origin:'externalTool',text:'exact original diagnostic العربية'}],causes:[],productDiagnostics:[]};
    const recognitionMount=ui('section');host.append(recognitionMount);
    const recognition = new RecognitionPanel({identity:()=> 'component-recognition',target:()=>({sessionId:'recognition-session',name:'作者目标'}),request:async(route,body)=>{
      if(route==='/capabilities')return cloneWire({version:1,available:true,executor:'local',formats:['pdf'],models:[{id:'eng',languages:['eng']}],schemes:[{id:'builtin',title:message('common.save')}],implementationDigest:'a'.repeat(64),limits:{inputBytes:1024,pages:100,resultBytes:2048,jobSeconds:900,pageSeconds:60,concurrentExecutions:2,retainedBytes:4096}});
      if(route==='/fields')return {fields:[]};
      if(route==='/operation')return cloneWire({operationId:body.operationId,status:'prepared',planId:'original-recognition-plan',commitAllowed:true,preview:{summary:message('common.save'),losses:[recoveryLoss]},nodeRefs:[],resourceRefs:[]});
      throw new Error('Unexpected recognition component route '+route);
    }},recognitionMount);
    await recognition.open();
    recognition.controller.restore({version:1,identity:'component-recognition',target:{sessionId:'recognition-session',name:'作者目标'},operationId:'original-recognition'});
    await recognition.controller.lookup();recognition.drawRecovery();
    const recognitionName=recognition.name;recognitionName.value='作者未完成名称 العربية';recognitionName.focus();recognitionName.setSelectionRange(1,5,'backward');let recognitionEdits=0;recognition.element.addEventListener('input',()=>recognitionEdits++);
    locale.set('en-US');
    check(recognition.scheme.options[1].textContent==='Save' && recognition.recovery.textContent.includes('Save') && recognition.recovery.textContent.includes('exact original diagnostic العربية'),'actual recognition capabilities and retained receipt decode product labels while raw diagnostics stay exact');
    check(recognition.name===recognitionName && recognitionName.value==='作者未完成名称 العربية' && document.activeElement===recognitionName && recognitionName.selectionStart===1 && recognitionName.selectionEnd===5 && recognitionEdits===0,'an open recognition dialog changes language without replacing its unfinished author input or selection');
    await recognition.run(async()=>{throw new api.UiError(message('common.unavailable'));});locale.set('zh-CN');
    check(recognition.status.textContent===uiTextValue(message('common.unavailable')),'an asynchronous recognition dialog error remains a live product message');
    locale.set('en-US');
    check(recognition.status.textContent===uiTextValue(message('common.unavailable')),'the same asynchronous recognition error follows a later language switch');
    recognition.retireDisplay(false);locale.set('en-US');
    check(recognition.recovery.textContent==='' && recognition.controller.receipt===undefined && !recognition.element.open,'retiring a recognition audience clears retained diagnostic display and original receipt references');
    recognitionMount.remove();

    const proofMount=ui('section');host.append(proofMount);const proofIntents=[];let pendingProof,rejectProof;
    let proofContext={sessionId:'proof-session',source:'原文',serial:1,baseId:'proof-base',dirty:false};
    const findingBase={id:'product',category:'typo',ruleId:'builtin.test',ruleVersion:'1',excerpt:'原文',replacement:null,sourceRange:{from:0,to:6,utf16From:0,utf16To:2,raw:'原文'},executable:false};
    const proofResult={coverage:'partial',findings:[{...findingBase,messageOrigin:'product',explanation:message('common.save')},{...findingBase,id:'author',messageOrigin:'author',authorMessage:'作者规则 Arabic العربية'}],warnings:[message('common.unavailable')],checkedCharacters:2,existing:[],processing:defaultProcessingSettings(),processingOrigin:null,fragments:[]};
    const proof = new ProofreadingPanel({resultScope:'local',context:()=>proofContext,scan:async()=>pendingProof?await pendingProof:cloneWire(proofResult),perform:async(_label,intent)=>{proofIntents.push(structuredClone(intent));return false;},notify(){}},{storageKey:null,title:message('proofreading.localTitle')});
    proof.render(proofMount);await proof.run();locale.set('zh-CN');
    const findingRows=proofMount.querySelectorAll('article');const productRow=findingRows[findingRows.length-2],authorRow=findingRows[findingRows.length-1];
    locale.set('en-US');check(productRow.textContent.includes('Save') && authorRow.textContent.includes('作者规则 Arabic العربية'),'actual proofread finding components translate product explanations and preserve the declared author message');
    const contentChoice=proofMount.querySelector('[data-control-role="annotation-content-language"]');contentChoice.value='en-US';contentChoice.dispatchEvent(new Event('change',{bubbles:true}));locale.set('zh-CN');await proof.add(false);
    check(proofIntents.length===1 && proofIntents[0].annotationLocale==='en-US' && proofIntents[0].findings.length===2 && proofResult.findings[1].authorMessage==='作者规则 Arabic العربية','an explicit annotation content language is frozen independently of interface switches and original rule text');
    pendingProof=new Promise((_resolve,reject)=>{rejectProof=reject;});const lateScan=proof.run();await tick();proof.dispose();proofContext={...proofContext,sessionId:'new-proof-session',baseId:'new-base'};const newProofMount=ui('section');host.append(newProofMount);proof.render(newProofMount);rejectProof(new api.UiError(message('common.operation',{operationId:'retired-private-diagnostic'})));await lateScan;locale.set('en-US');
    check(!newProofMount.textContent.includes('retired-private-diagnostic') && proof.result===null,'a retired asynchronous proofread failure cannot populate a newly mounted audience');
    proof.dispose();proofMount.remove();newProofMount.remove();

    hosted.clear();controls.clear();queryHost.remove();editorHost.remove();

    sourceEditor.destroy(); await tick();
    directScope.dispose(); disposeUiTree(host); host.replaceChildren(); locale.set('zh-CN');
    const { mountKnowledgePanel } = await import('/src/knowledge-panel.ts');
    const rawZh = '= 样例章节', rawEn = '= Section supplied by Core', authored = '= 作者原文';
    const templateOwner = { sessionId:'template-session', nodeId:'note', workspaceId:'library', root:'r', path:'r/n.typ', source:'note', serial:0, inputId:'input', baseId:'base', dirty:false };
    const templateReads = [], templateErrors = [];
    const templates = [
      {id:'custom-id', title:'My template', sourceNode:{workspaceId:'library',nodeId:'other',title:authored}, sourceRevision:'registered', available:false, parameters:[{name:'topic',title:'作者的参数标签',kind:'string',required:true}]},
      {id:'native-project', title:'Project', builtin:true, sourceByLocale:{'zh-CN':rawZh,'en-US':rawEn}, parameters:[
        {name:'title',titleMessage:{key:'writing.title',params:{}},required:true},
        {name:'body',titleMessage:{key:'capture.body',params:{}},default:''},
      ]},
    ];
    const templatePanel = mountKnowledgePanel(host, {
      context:()=>templateOwner, sourceInsertionRange:()=>undefined, navigate(){}, notify:value=>templateErrors.push(value),
      load:async()=>({graph:null,headingStructure:null,links:null,diagnostics:null,renderedLinks:[],citations:null,mentions:null,
        annotations:[],annotationStatus:'valid',annotationDiagnostics:[],templates,trash:[],warnings:[],errors:[],
        propertyReferences:{coverage:'complete',items:[],diagnostics:[]}}),
      previewTemplate:async(id,parameters)=>{
        templateReads.push({id,parameters});
        return {source:rawEn,tree:null,diagnostics:[],ok:true,previewBasis:'registeredSource',sourceNode:null};
      },
    });
    await templatePanel.refresh(); templatePanel.selectTab('templates');
    const rawSource = host.querySelector('details .knowledge-template-source');
    const project = rawSource.closest('section'), details = rawSource.closest('details');
    const authorLink = host.querySelector('button.knowledge-link-title');
    const [titleValue, bodyValue] = project.querySelectorAll('textarea');
    const titleLabel = titleValue.closest('label').querySelector('span');
    const bodyMode = project.querySelector('select'), bodyLabel = bodyMode.closest('label').querySelector('span');
    titleValue.value='作者标题🙂'; titleValue.dispatchEvent(new Event('input',{bubbles:true}));
    bodyMode.value='value'; bodyMode.dispatchEvent(new Event('change',{bubbles:true}));
    bodyValue.value='原始正文'; bodyValue.dispatchEvent(new Event('input',{bubbles:true}));
    details.open = true;
    const name = project.querySelector('input'); name.value='First draft'; name.focus();
    check(authorLink.textContent.includes(authored) && rawSource.textContent===rawZh,'custom templates link to the registered source note and built-ins display the matching catalog text');
    check(titleLabel.textContent==='标题' && bodyLabel.textContent==='正文' && bodyMode.getAttribute('aria-label')==='正文的输入方式', 'built-in parameter labels use the catalog language in visible and accessible text');
    locale.set('en-US');
    check(authorLink.textContent.includes(authored) && rawSource.textContent===rawEn && details.open &&
      name===document.activeElement && name.value==='First draft','open built-in template source follows interface language in place and preserves the current form and author source');
    check(titleLabel.textContent==='Title' && bodyLabel.textContent==='Body' && bodyMode.getAttribute('aria-label')==='Input mode for Body' &&
      titleValue.value==='作者标题🙂' && bodyValue.value==='原始正文' && !bodyValue.disabled &&
      authorLink.closest('section').textContent.includes('作者的参数标签'), 'built-in parameter labels follow language without changing author values, presence, or custom parameter labels');
    const previewButton = [...project.querySelectorAll('button')].find(button=>button.textContent==='Preview template');
    previewButton.click(); await tick();
    check(templateReads.length===1 && templateReads[0].id==='native-project' && templateReads[0].parameters.sectionLanguage==='en-US' &&
      templateReads[0].parameters.title==='作者标题🙂' && templateReads[0].parameters.body==='原始正文' &&
      project.querySelector('.knowledge-template-preview pre').textContent===rawEn,'the template preview uses the same language shown by the built-in source');
    locale.set('zh-CN');
    check(rawSource.textContent===rawZh && titleLabel.textContent==='标题' && bodyLabel.textContent==='正文' &&
      bodyMode.getAttribute('aria-label')==='正文的输入方式' && authorLink.textContent.includes(authored) && !templateErrors.length,'returning to Chinese restores the catalog source and parameter labels without translating author content');
    check(!templatePanel.freezeForClose(), 'language changes preserve the edited template draft close guard');
    queryButton(host,'processingSettings.discardInput').click();
    templatePanel.dispose();
    return { passed, expectedReconnectErrors: expectedErrors };
  });
  result.cases = checks.passed; result.expectedReconnectErrors = checks.expectedReconnectErrors;
  assert.deepEqual(result.pageErrors, []); assert.deepEqual(result.apiRequests, []);
  assert.deepEqual(await sourceManifest(),testedSources,'Source files changed while the component check was running');
  result.completed = true;
  await page.screenshot({ path: path.join(out, 'components.png'), fullPage: true });
} finally { await browser?.close(); await vite?.close(); await writeFile(path.join(out, 'result.json'), JSON.stringify(result, null, 2)); }
console.log(JSON.stringify({...result,sources:undefined,sourceCount:Object.keys(testedSources).length}, null, 2));
