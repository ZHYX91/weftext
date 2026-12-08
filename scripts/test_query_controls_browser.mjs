// Real QueryPanel and embedded Query controls in an owned browser with bounded hosts.
// This checks UI/request integration, not Core query evaluation or native input.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { chromium } from './_browser_runtime.mjs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

assert.equal(process.argv.length, 3, 'Usage: node scripts/test_query_controls_browser.mjs ABSOLUTE_NEW_OUTPUT');
assert.ok(path.isAbsolute(process.argv[2]), 'Output must be absolute');
const repo = path.resolve(import.meta.dirname, '..'), out = path.resolve(process.argv[2]);
const relativeOutput = path.relative(repo, out);
assert.ok(path.isAbsolute(relativeOutput) || relativeOutput === '..' || relativeOutput.startsWith('..' + path.sep), 'Keep private evidence outside the product repository');
await mkdir(out, { recursive: false });
const inputs = ['app/src/query-panel.ts', 'app/src/embedded-query.ts', 'app/src/project-query-row.ts', 'app/src/editor.ts', 'app/src/query-result.ts', 'app/src/query-predicate.ts', 'app/src/query-grouping.ts', 'app/src/query-group-disclosure.ts', 'app/src/query-result-view.ts', 'app/src/query-title-filter.ts', 'app/src/data-view.css', 'app/src/query-expression-fields.ts', 'app/src/query-plan-controls.ts', 'app/src/query-argument-controls.ts', 'app/src/query-relation-controls.ts', 'app/src/query-relative-date-controls.ts', 'app/src/query-result-stage.ts', 'app/src/query-plan.ts', 'app/src/native-value-form.ts', 'app/src/query-refresh.ts', 'app/src/query-control-state.ts', 'app/src/tag-tree.ts', 'app/src/query-result.test-support.ts', 'app/src/ui-locale.ts', 'app/src/ui-messages.ts', 'app/src/ui-messages.en-US.ts', 'app/src/ui-messages.zh-CN.ts', 'app/src/ui-locale-default.ts', 'app/package.json', 'app/package-lock.json', 'scripts/test_query_controls_browser.mjs'];
const inventory = async () => Promise.all(inputs.map(async name => { const bytes = await readFile(path.join(repo, name)); return { path: name, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') }; }));
const result = { startedUtc: new Date().toISOString(), frontend: 'current Vite source, isolated QueryPanel and embedded Query components', developmentOnly: true,
  limits: ['Bounded hosts return schema, registry, local Query results and exact preview targets; no Core query evaluation or persisted author operation.', 'No native desktop, OS IME, assistive technology, performance or whole-product acceptance.'],
  cases: [], pageErrors: [], completed: false, sourceBefore: await inventory() };
const { createServer } = await import(pathToFileURL(path.join(repo, 'app/node_modules/vite/dist/node/index.js')).href);
let server, browser;
async function check(name, run) { const entry = { name, passed: false }; result.cases.push(entry); await run(); entry.passed = true; }
try {
  server = await createServer({ root: path.join(repo, 'app'), configFile: false, cacheDir: path.join(out, 'vite-cache'), server: { host: '127.0.0.1', port: 0, hmr: false, watch: { ignored: ['**/*'] } }, plugins: [{ name: 'query-controls-fixture', configureServer(server) { server.middlewares.use('/__query_controls_check', (_request, response) => {
    response.setHeader('Content-Type', 'text/html; charset=utf-8');
    response.end(`<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/src/data-view.css"><style>html,body{height:100%;margin:0;font:14px sans-serif}main{height:100%;display:flex}.query-panel{flex:1;min-height:0}</style><main></main><script type="module">
      import '/src/ui-locale-default.ts';
      import {QueryPanel} from '/src/query-panel.ts';import {locale,prepareUiLocale,uiTextValue} from '/src/ui-locale.ts';import {localQueryResult} from '/src/query-result.test-support.ts';
      const calls=[],notifications=[],outputs=[],root='D:/query-component',workspaceId='query-fixture',tagRef='weftext-tag://query-fixture/root',tagLabel='研究 😀';
      const schema={definitions:{},aliases:{},types:[],fields:[{id:'tags-field',key:'tags',shape:{kind:'list',items:{kind:'scalar',semantic:'tag_ref'},min:0,max:null},nullable:false}]};
      const host={getDocument:()=>null,async applyPatch(){throw Error('No author writer in this component check')},async openDocument(){throw Error('No author navigation in this component check')},notify(text,error){notifications.push({text:uiTextValue(text),error:!!error})},async runQuery(route,body){ return this.request(route,body); },async request(route,body){
        // Model the actual JSON transport boundary, retaining the original body.
        calls.push({route,body:JSON.parse(JSON.stringify(body))});
        if(route==='/api/data/schema')return schema;
        if(route==='/api/navigation/tags')return {baseId:'registry-fixture',complete:true,tags:[{tagRef,tagId:'root',parentTagId:null,displayName:tagLabel},{tagRef:'weftext-tag://query-fixture/child',tagId:'child',parentTagId:'root',displayName:'子级'}]};
        if(route==='/api/query/definitions' && window.fixture.savedDefinition)
          return {definitions:[window.fixture.savedDefinition],ownerRevision:'current-revision'};
        if(route==='/api/query/definition/run' && window.fixture.savedDefinition) {
          if(!body.parameters.wanted)throw Error('The required parameter is missing');
          const rows=['Alpha','Beta'].map(title=>({key:title,entityKey:title,path:root+'/'+title+'.typ',revision:'owned-revision',readOnly:true,cells:{title:{state:'value',value:{kind:'text',value:title}}}}));
          return {definition:window.fixture.savedDefinition,definitionRevision:'retained-revision',mode:body.selection.mode,result:localQueryResult({cutId:'saved-cut',queryId:'saved-result',columns:['title'],rows,totalKnown:2})};
        }
        if(route==='/api/query/run'){const n=calls.filter(call=>call.route===route).length;return localQueryResult({cutId:'component-cut-'+n,columns:['title','count'],rows:[{key:'row',entityKey:null,path:null,revision:null,readOnly:true,cells:{title:{state:'value',value:{kind:'text',value:'Component result'}},count:{state:'value',value:{kind:'int',value:'12'}}}}],totalKnown:1});}
        throw Error('Unexpected component route '+route);
      }};
      locale.set('zh-CN');const panel=new QueryPanel(host,query=>{outputs.push(query);});document.querySelector('main').append(panel.element);
      window.fixture={panel,locale,prepareUiLocale,calls,notifications,outputs,tagRef,tagLabel};panel.setLibrary({root,workspaceId});window.fixtureReady=true;
    </script>`);
  }); } }] });
  await server.listen();
  browser = await chromium.launch({ executablePath: process.env.WEFTEXT_BROWSER_EXECUTABLE || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  result.browserVersion = browser.version();
  const context = await browser.newContext({ viewport: { width: 900, height: 850 } }), page = await context.newPage();
  page.on('pageerror', error => result.pageErrors.push(error.message));
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/__query_controls_check`);
  await page.waitForFunction(() => window.fixtureReady);
  const panel = page.locator('.query-panel'), chips = panel.locator('.query-chips'), search = panel.locator('.query-search-form input');
  const queryCount = () => page.evaluate(() => window.fixture.calls.filter(call => call.route === '/api/query/run').length);
  const ready = async n => {
    await page.waitForFunction(n => window.fixture.calls.filter(call => call.route === '/api/query/run').length === n && document.querySelector('.query-results')?.getAttribute('aria-busy') === 'false', n);
    const basis = panel.locator('details.query-basis');
    const receipt = new RegExp('component-cut-' + n);
    assert.doesNotMatch(await basis.innerText(), receipt);
    assert.match(await basis.locator('p').textContent(), receipt);
    assert.equal(await panel.locator('.query-card').count(), 1);
  };
  const lastPlan = () => page.evaluate(() => window.fixture.calls.filter(call => call.route === '/api/query/run').at(-1).body.plan);
  const tagRow = panel.locator('.registered-tag-row').first();
  await ready(1);
  await check('table, board, calendar, chart and list use one frozen result and its declared output columns', async () => {
    const view = panel.locator('.query-presentation select').first();
    const initial = await page.evaluate(() => window.fixture.panel.result);
    for (const choice of ['table','board','calendar','chart','list']) {
      await view.selectOption(choice);
      if (choice === 'board') {
        const lane = panel.locator('details.query-board-lane');
        const summary = lane.locator('summary');
        assert.match(await summary.innerText(), /1 条结果/);
        await lane.locator('.query-card').waitFor();
        await summary.press('Enter');
        await lane.locator('.query-card').waitFor({ state: 'hidden' });
        assert.equal(await summary.evaluate(el => document.activeElement === el), true);
        assert.equal(await panel.locator('.query-accessible-table tbody tr').count(), 1);
      }
      if (choice === 'chart') {
        assert.equal(await panel.locator('.query-chart-value').innerText(), '12');
        const output = panel.locator('.query-view-field');
        await output.evaluate(element => { element.value = 'title'; element.dispatchEvent(new Event('change')); });
        assert.equal(await panel.locator('.query-chart-value').count(), 0);
      }
      assert.equal(await queryCount(), 1);
      assert.deepEqual(await page.evaluate(() => window.fixture.panel.result), initial);
    }
    await view.selectOption('board');
    const savedLane = panel.locator('details.query-board-lane');
    assert.equal(await savedLane.evaluate(lane => lane.open), false);
    await savedLane.locator('summary').evaluate(summary => {
      summary.click();
      const display = summary.closest('.query-panel').querySelector('.query-presentation select');
      display.value = 'calendar';
      display.dispatchEvent(new Event('change'));
    });
    await view.selectOption('board');
    assert.equal(await savedLane.evaluate(lane => lane.open), true);
    assert.equal(await queryCount(), 1);
    await view.selectOption('list');
  });
  await check('registered exact tag creates a real local display chip and sends only native Query state', async () => {
    await panel.getByText('登记标签与目录入口', { exact: true }).click();
    await panel.getByRole('button', { name: '读取登记标签', exact: true }).click();
    await tagRow.getByRole('button', { name: '仅此标签', exact: true }).click(); await ready(2);
    const view = panel.locator('.query-presentation select').first();
    await view.selectOption('board');
    assert.equal(await panel.locator('details.query-board-lane').evaluate(lane => lane.open), true);
    await view.selectOption('list');
    assert.match(await chips.innerText(), /标签：.*研究 😀.*仅此标签/);
    const plan = await lastPlan();
    assert.match(plan.where, /t\.ref == tagRef\("weftext-tag:\/\/query-fixture\/root"\)/);
    assert.doesNotMatch(plan.where, /tagInSubtree/);
    assert.doesNotMatch(JSON.stringify(await page.evaluate(() => window.fixture.calls.filter(call => call.route === '/api/query/run').at(-1).body)), /queryFilter\.tagChip|tagNavigation|研究/);
    assert.match(await page.evaluate(() => { try { JSON.stringify(window.fixture.panel.conditions[0].label); return 'guard missing'; } catch (error) { return error.message; } }), /local display message cannot be sent/);
  });
  await check('embedded board disclosures are independent per result view and leave calendar groups unchanged', async () => {
    await page.evaluate(async () => {
      const [{ renderOccurrenceCards, initialOccurrenceView }, { QueryGroupDisclosure }] = await Promise.all([import('/src/query-result-view.ts'), import('/src/query-group-disclosure.ts')]);
      const primary = document.createElement('section'), secondary = document.createElement('section');
      primary.id = 'primary-occurrence'; secondary.id = 'secondary-occurrence'; document.body.append(primary, secondary);
      const firstGroups = new QueryGroupDisclosure(), secondGroups = new QueryGroupDisclosure(), result = window.fixture.panel.result;
      firstGroups.bind('initial'); secondGroups.bind('initial');
      const draw = (host, groups, kind) => renderOccurrenceCards(host, result, { ...initialOccurrenceView(), kind, group: 'count' }, groups, row => document.createTextNode(row.key));
      draw(primary, firstGroups, 'board'); draw(secondary, secondGroups, 'board');
      window.redrawOccurrenceCalendar = () => { secondary.replaceChildren(); draw(secondary, secondGroups, 'calendar'); };
    });
    const primary = page.locator('#primary-occurrence'), secondary = page.locator('#secondary-occurrence');
    await primary.locator('summary').press('Space');
    await primary.locator('.embedded-query-card').waitFor({ state: 'hidden' });
    await secondary.locator('.embedded-query-card').waitFor();
    await page.evaluate(() => window.redrawOccurrenceCalendar());
    assert.equal(await secondary.locator('details.embedded-query-lane').count(), 0);
    await secondary.locator('.embedded-query-card').waitFor();
    assert.equal(await queryCount(), 2);
    await page.evaluate(() => { document.querySelector('#primary-occurrence').remove(); document.querySelector('#secondary-occurrence').remove(); });
  });
  await check('exact/subtree toggle reaches the original Query host and updates its native predicate', async () => {
    await chips.getByRole('button', { name: '改为此标签及子级', exact: true }).click(); await ready(3);
    assert.match(await chips.innerText(), /标签：.*研究 😀.*此标签及子级/);
    assert.equal(await chips.locator('.query-chip').count(), 1);
    assert.match((await lastPlan()).where, /tagInSubtree\(t\.ref, tagRef\("weftext-tag:\/\/query-fixture\/root"\)\)/);
    await chips.getByRole('button', { name: '改为仅此标签', exact: true }).click(); await ready(4);
    assert.match((await lastPlan()).where, /t\.ref == tagRef\(/);
  });
  await check('locale changes relabel retained chips without rebuilding focused inputs or triggering a Query', async () => {
    await search.fill('中文 😀 retained');
    await search.evaluate(element => { element.setSelectionRange(3, 5); window.originalQueryInput = element; window.originalChip = document.querySelector('.query-chip'); });
    const count = await queryCount();
    await page.evaluate(async () => { await window.fixture.prepareUiLocale('en-US'); window.fixture.locale.set('en-US'); window.fixture.panel.documentChanged(); });
    assert.match(await chips.innerText(), /Tag:.*研究 😀.*This tag only/);
    assert.equal(await search.evaluate(element => element === window.originalQueryInput && element === document.activeElement && document.querySelector('.query-chip') === window.originalChip), true);
    assert.deepEqual(await search.evaluate(element => [element.value, element.selectionStart, element.selectionEnd]), ['中文 😀 retained', 3, 5]);
    assert.equal(await queryCount(), count);
    await page.evaluate(() => window.fixture.locale.set('zh-CN'));
    assert.match(await chips.innerText(), /标签：.*研究 😀.*仅此标签/);
    assert.equal(await queryCount(), count);
    await panel.getByRole('combobox', { name: '全文匹配方式' }).selectOption('phrase');
    await panel.locator('.query-search-form button[type="submit"]').click(); await ready(5);
    assert.match((await lastPlan()).where, /textMatch\(title, "中文 😀 retained", "phrase"\)/);
  });
  await check('invalid shortcut recovery displays its local warning, retains the original record and permits Query refresh', async () => {
    await page.evaluate(() => {
      const key = 'weftext-query-shortcuts:weftext-workspace://query-broken', raw = '{"version":2,"items":[{"kind":"tag"}]}';
      localStorage.setItem(key, raw); window.brokenShortcut = { key, raw };
      window.fixture.panel.setLibrary({ root: 'D:/query-component-broken', workspaceId: 'query-broken' });
    }); await ready(6);
    const shortcuts = panel.locator('.query-shortcuts');
    await shortcuts.locator('summary').click();
    assert.match(await shortcuts.locator('.data-warning').innerText(), /快捷入口恢复失败/);
    assert.equal(await shortcuts.locator('pre').innerText(), await page.evaluate(() => window.brokenShortcut.raw));
    assert.equal(await page.evaluate(() => localStorage.getItem(window.brokenShortcut.key) === window.brokenShortcut.raw), true);
    await search.focus();
    await page.evaluate(() => { window.originalWarning = document.querySelector('.query-shortcuts .data-warning'); window.fixture.locale.set('en-US'); window.fixture.panel.documentChanged(); });
    assert.match(await shortcuts.locator('.data-warning').innerText(), /Shortcut recovery failed/);
    assert.equal(await shortcuts.locator('.data-warning').evaluate(element => element === window.originalWarning), true);
    assert.equal(await search.evaluate(element => element === document.activeElement), true);
    assert.equal(await queryCount(), 6);
    await shortcuts.getByRole('button', { name: 'Back up original record and reset invalid entries', exact: true }).click();
    assert.deepEqual(await page.evaluate(() => {
      const { key, raw } = window.brokenShortcut, backups = Object.keys(localStorage).filter(item => item.startsWith(key + ':preserved:'));
      return { reset: JSON.parse(localStorage.getItem(key)), backupCount: backups.length, originalPreserved: backups.length === 1 && localStorage.getItem(backups[0]) === raw };
    }), { reset: { version: 2, items: [] }, backupCount: 1, originalPreserved: true });
    assert.equal(await shortcuts.locator('.data-warning').count(), 0);
    await panel.locator('.query-heading').getByRole('button', { name: 'Refresh', exact: true }).click(); await ready(7);
  });
  await check('shared definition controls round-trip inclusive bounds, state-only filters and independent CEL drafts', async () => {
    const actual = await page.evaluate(async () => {
      const { queryPlanControls } = await import('/src/query-plan-controls.ts');
      const plan = { scope: { descendants: true, lifecycle: 'live' }, types: [], where: 'title == "before"', select: [], order: [] };
      const schema = { definitions: {}, aliases: {}, types: [], fields: [{ id: 'price', key: 'price', shape: { kind: 'scalar', semantic: 'decimal' }, nullable: true }] };
      const controls = queryPlanControls(plan, schema, () => {});
      document.body.append(controls);
      const [, field, operator] = controls.querySelectorAll('section > select');
      const select = (control, value) => { control.value = value; control.dispatchEvent(new Event('change')); };
      const price = [...field.options].find(option => option.label === 'price');
      if (!price) throw Error('Missing price field in the condition builder');
      select(field, price.value);
      const options = [...operator.options].map(option => [option.value, option.textContent]);
      const add = controls.querySelector('section > button'), source = controls.querySelector('textarea');
      select(operator, '<=');
      const value = operator.nextElementSibling.querySelector('input');
      value.value = '9007199254740993.01'; value.dispatchEvent(new Event('input')); add.click();
      const bound = plan.where, synced = source.value;
      source.value = 'title.startsWith("draft")'; source.dispatchEvent(new Event('input'));
      select(operator, 'invalid'); add.click();
      const final = { options, bound, synced, draft: source.value, combined: plan.where, operandAbsent: !operator.nextElementSibling.querySelector('input') };
      controls.remove(); return final;
    });
    assert.ok(actual.options.some(([value, label]) => value === '<=' && label !== '≤'));
    assert.ok(actual.options.some(([value]) => value === '>='));
    assert.equal(actual.options.some(([value]) => value === 'contains'), false);
    assert.equal(actual.bound, '(title == "before") && (!isAbsent(field("price")) && !isNull(field("price")) && (field("price") <= decimal("9007199254740993.01")))');
    assert.equal(actual.synced, actual.bound);
    assert.equal(actual.draft, 'title.startsWith("draft")');
    assert.equal(actual.combined, '(' + actual.bound + ') && (isInvalid(field("price")))');
    assert.ok(actual.operandAbsent);
  });
  await check('condition groups preserve edited leaves, nesting and order in the native plan', async () => {
    await page.evaluate(async () => {
      window.fixture.locale.set('zh-CN');
      const { queryPlanControls } = await import('/src/query-plan-controls.ts');
      const plan = { scope: { descendants: true, lifecycle: 'live' }, types: [], order: [], select: [],
        where: { op: 'any', conditions: ['title == "first"', 'title == "second"'] } };
      window.fixture.conditionPlan = plan;
      const form = queryPlanControls(plan, null, () => {});
      form.id = 'condition-group-fixture';
      document.body.append(form);
    });
    const controls = page.locator('#condition-group-fixture');
    const group = controls.locator('.query-condition-chips > fieldset');
    const second = group.locator(':scope > fieldset').nth(1);
    await second.getByRole('textbox').fill('title == "edited"');
    await second.locator(':scope > select').selectOption('not');
    await second.getByRole('button', { name: '放入新条件组' }).click();
    await group.locator(':scope > fieldset').nth(1).locator(':scope > button').last().evaluate(button =>
      button.previousElementSibling.click());
    const actual = await page.evaluate(async () => {
      const { parseQueryPlan } = await import('/src/query-plan.ts');
      return parseQueryPlan(JSON.stringify(window.fixture.conditionPlan)).where;
    });
    assert.deepEqual(actual, { op: 'any', conditions: [{ op: 'not', conditions: ['title == "edited"'] }, 'title == "first"'] });
    await controls.evaluate(node => node.remove());
  });
  await check('relation controls keep the original seed and capture two distinct directed hops', async () => {
    await page.evaluate(async () => {
      const { queryRelationControls } = await import('/src/query-relation-controls.ts');
      const container = document.createElement('div');
      container.id = 'relation-fixture';
      const draw = plan => {
        window.fixture.relationPlan = plan;
        container.replaceChildren(queryRelationControls(plan, ['parents', 'authors'], draw));
      };
      draw({ scope: { descendants: true, lifecycle: 'live' }, types: ['person'],
        where: 'self == nodeRef("weftext-node://test/seed")', select: [], order: [] });
      document.body.append(container);
    });
    const relations = page.locator('#relation-fixture');
    const add = relations.getByRole('button', { name: '添加一跳', exact: true });
    await add.click();
    await relations.getByRole('combobox', { name: '下一跳的关系类型' }).selectOption('authors');
    await relations.getByRole('combobox', { name: '关系方向', exact: true }).last().selectOption('inverse');
    await add.click();
    assert.equal(await add.count(), 0);
    const actual = await page.evaluate(() => window.fixture.relationPlan.advanced.related);
    assert.equal(actual.relation, 'authors');
    assert.equal(actual.direction, 'inverse');
    const first = actual.from.advanced.related;
    assert.equal(first.relation, 'parents');
    assert.equal(first.direction, 'forward');
    assert.equal(first.from.where, 'self == nodeRef("weftext-node://test/seed")');
    await relations.getByRole('button', { name: '移除最后一跳并返回该跳之前的查询' }).click();
    assert.equal(await add.count(), 1);
    await relations.evaluate(node => node.remove());
  });
  await check('task endpoint and file instant fields retain distinct filter and sort semantics', async () => {
    const bundled = JSON.parse(await readFile(path.join(repo, 'docs/design/examples/schema.authoring.json'), 'utf8'));
    await page.evaluate(async schema => {
      const { queryPlanControls } = await import('/src/query-plan-controls.ts');
      const plan = { types: ['task'], scope: { descendants: true, lifecycle: 'live' }, select: [], order: [] };
      const editor = queryPlanControls(plan, schema, () => {});
      window.fixture.temporalPlan = plan;
      editor.id = 'relative-date-fixture';
      document.body.append(editor);
    }, bundled);
    const form = page.locator('#relative-date-fixture .query-date-controls').first();
    await form.locator('select').first().selectOption('tasks/due');
    await form.getByRole('combobox', { name: '日期范围类型' }).selectOption('next');
    await form.getByRole('combobox', { name: '周期单位' }).selectOption('week');
    await form.getByRole('textbox', { name: 'IANA 时区' }).fill('Asia/Shanghai');
    await form.getByRole('button', { name: '采用日期条件' }).click();
    assert.deepEqual(await page.evaluate(() => window.fixture.temporalPlan.where), {
      field: 'tasks/due', dateKind: 'endpoint', timeZone: 'Asia/Shanghai', period: { kind: 'next', unit: 'week' },
    });
    const editor = page.locator('#relative-date-fixture');
    await editor.getByRole('combobox', { name: '排序属性' }).selectOption({ label: '截止日期' });
    await editor.getByRole('button', { name: '添加排序' }).click();
    assert.equal(await page.evaluate(() => window.fixture.temporalPlan.order[0].expr), `calendarDayBound(field("tasks/due"), "Asia/Shanghai", 'first')`);
    await editor.getByRole('combobox', { name: '排序属性' }).selectOption({ label: '文件修改时间' });
    await editor.getByRole('button', { name: '添加排序' }).click();
    assert.equal(await page.evaluate(() => window.fixture.temporalPlan.order[1].expr), 'fileModified');
    const condition = editor.locator('section > .query-date-controls');
    await condition.getByRole('combobox', { name: '日期字段' }).selectOption('fileCreated');
    await condition.getByRole('combobox', { name: '日期范围类型' }).selectOption('today');
    await condition.getByRole('button', { name: '采用日期条件' }).click();
    assert.deepEqual(await page.evaluate(() => window.fixture.temporalPlan.where.conditions[1]), {
      field: 'fileCreated', dateKind: 'instant', timeZone: 'Asia/Shanghai', period: { kind: 'today' },
    });
    await editor.evaluate(node => node.remove());
  });
  await check('typed argument controls preserve exact values, default omission and an independently edited draft', async () => {
    await page.evaluate(async () => {
      window.fixture.locale.set('zh-CN');
      const { queryArgumentControls } = await import('/src/query-argument-controls.ts');
      const plan = { parameters: [
        { name: 'amount', shape: { kind: 'scalar', semantic: 'decimal' } },
        { name: 'start', shape: { kind: 'scalar', semantic: 'date' }, nullable: true,
          default: { kind: 'date', value: '2026-11-28' } },
      ] };
      const draft = document.createElement('textarea');
      draft.value = '{}';
      const form = queryArgumentControls(draft, () => plan, () => null);
      const host = document.createElement('div');
      host.id = 'typed-arguments-fixture';
      host.append(draft, form);
      document.body.append(host);
    });
    const form = page.locator('#typed-arguments-fixture');
    const draft = form.locator(':scope > textarea');
    await form.locator('summary').click();
    await form.locator('fieldset, [role="status"]:not(:empty)').first().waitFor();
    assert.equal(await form.getByRole('status').innerText(), '');
    const apply = form.getByRole('button', { name: '采用这些实参' });
    const amountMode = form.getByRole('combobox', { name: 'amount 的实参来源' });
    const startMode = form.getByRole('combobox', { name: 'start 的实参来源' });
    await apply.click();
    assert.equal(await draft.inputValue(), '{}');
    await amountMode.selectOption('value');
    await form.getByRole('textbox', { name: 'amount', exact: true }).fill('9007199254740993.01');
    await apply.click();
    const amount = { kind: 'decimal', value: '9007199254740993.01' };
    assert.deepEqual(JSON.parse(await draft.inputValue()), { amount });
    await startMode.selectOption('null');
    await apply.click();
    assert.deepEqual(JSON.parse(await draft.inputValue()), { amount, start: { kind: 'none' } });
    await draft.fill('{"amount":{"kind":"decimal","value":"3.20"}}');
    await apply.click();
    assert.match(await form.getByRole('status').innerText(), /已变化/);
    assert.equal(JSON.parse(await draft.inputValue()).amount.value, '3.20');
    await form.evaluate(element => element.remove());
  });
  await check('saved query loads the pinned parameter declaration before the first successful run', async () => {
    await page.evaluate(async () => {
      window.fixture.savedDefinition = {
        key: 'saved-key', label: 'weftext-query-fixture',
        plan: { scope: { descendants: true, lifecycle: 'live' }, select: [], order: [], types: [],
          parameters: [{ name: 'wanted', shape: { kind: 'scalar', semantic: 'text' } }] },
      };
      await window.fixture.panel.runSaved({
        owner: 'weftext-node://query-fixture/saved', key: 'saved-key', label: 'Fixture',
        mode: 'pinned', revision: 'retained-revision',
      });
    });
    const advanced = panel.locator('.query-advanced-plan');
    await advanced.locator(':scope > summary').click();
    const args = advanced.locator('.query-argument-controls');
    await args.locator('summary').click();
    await args.getByRole('combobox', { name: 'wanted 的实参来源' }).selectOption('value');
    await args.getByRole('textbox', { name: 'wanted', exact: true }).fill('open');
    await args.getByRole('button', { name: '采用这些实参' }).click();
    const routes = await page.evaluate(() => window.fixture.calls.filter(call => call.route.startsWith('/api/query/definition')));
    assert.deepEqual(routes.map(call => call.route), ['/api/query/definitions', '/api/query/definition/run']);
    assert.deepEqual(routes[0].body.selection, { key: 'saved-key', mode: 'pinned', revision: 'retained-revision' });
    const parameters = { wanted: { kind: 'text', value: 'open' } };
    assert.deepEqual(JSON.parse(await advanced.locator('textarea.query-expression').inputValue()), parameters);
    await advanced.getByRole('button', { name: '按本次参数重跑' }).click();
    await panel.locator('.query-basis').filter({ hasText: 'saved-cut' }).first().waitFor();
    const actual = await page.evaluate(() => window.fixture.calls.at(-1));
    assert.equal(actual.route, '/api/query/definition/run');
    assert.deepEqual(actual.body.parameters, parameters);
    assert.deepEqual(actual.body.selection, routes[0].body.selection);
    const beforeFilter = await page.evaluate(() => window.fixture.calls.length);
    const filteredResults = panel.locator('.query-results');
    await filteredResults.getByRole('searchbox', {name:'按标题筛选本次已加载结果',exact:true}).fill('beta');
    await filteredResults.getByText('本次已加载的 2 条结果中，有 1 条符合条件。', {exact:true}).waitFor();
    await filteredResults.getByRole('button', {name:'输出本次查询结果',exact:true}).click();
    const afterFilter = await page.evaluate(() => ({calls:window.fixture.calls.length, outputs:window.fixture.outputs}));
    assert.equal(afterFilter.calls, beforeFilter);
    assert.equal(afterFilter.outputs.length, 1);
    assert.equal(afterFilter.outputs[0].queryId, 'saved-result');
    assert.equal(afterFilter.outputs[0].rowCount, 2);
  });
  await check('group edits preserve authored columns and use typed metrics, ordered keys and chosen null placement', async () => {
    await page.evaluate(async () => {
      window.fixture.locale.set('en-US');
      const { queryPlanControls } = await import('/src/query-plan-controls.ts');
      const { parseQueryPlan } = await import('/src/query-plan.ts');
      const plan = parseQueryPlan(JSON.stringify({ group: {
        keys: [{ name: 'kept', expr: 'title.startsWith("A")' }],
        aggregates: [{ name: 'existing', op: 'count' }],
      } }));
      const schema = { definitions: {}, aliases: {}, types: [], fields: [
        { id: 'budget/price', key: 'price', shape: { kind: 'scalar', semantic: 'decimal' }, nullable: true },
      ] };
      const controls = queryPlanControls(plan, schema, () => {});
      controls.id = 'author-group-test'; document.body.append(controls);
      window.fixture.groupPlan = plan;
    });
    const controls = page.locator('#author-group-test');
    await controls.getByText("Grouping and aggregates (author's query)", { exact: true }).click();
    await controls.getByLabel('Aggregate grouping property').selectOption('title');
    await controls.getByLabel('Aggregate function').selectOption('sum');
    const value = controls.getByLabel('Aggregate value property');
    assert.deepEqual(await value.locator('option').allTextContents(), ['price']);
    await controls.getByRole('button', { name: 'Add grouping and metric' }).click();
    let model = await page.evaluate(() => window.fixture.groupPlan.group);
    assert.deepEqual(model.keys, [{ name: 'kept', expr: 'title.startsWith("A")' }, { name: 'title', expr: 'title' }]);
    assert.deepEqual(model.aggregates, [{ name: 'existing', op: 'count' }, { name: 'sum_price', op: 'sum', expr: 'field("budget/price")' }]);
    const rows = controls.locator('.query-group-column');
    await rows.nth(3).getByLabel('Output column name').fill('kept');
    assert.ok((await controls.locator('.query-group-columns + [role=status]').innerText()).length);
    await rows.nth(3).getByLabel('Output column name').fill('price_sum');
    await rows.nth(3).getByRole('button', { name: 'Move up' }).click();
    await rows.nth(1).getByRole('button', { name: 'Remove column' }).click();
    const sort = controls.getByLabel('Sort property');
    assert.deepEqual(await sort.locator('option').allTextContents(), ['kept', 'price_sum', 'existing']);
    await sort.selectOption('price_sum');
    await controls.getByLabel('Null placement').selectOption('first');
    await controls.getByRole('button', { name: 'Add sort', exact: true }).click();
    model = await page.evaluate(() => window.fixture.groupPlan);
    assert.deepEqual(model.group.keys, [{ name: 'kept', expr: 'title.startsWith("A")' }]);
    assert.deepEqual(model.group.aggregates.map(item => item.name), ['price_sum', 'existing']);
    assert.deepEqual(model.order, [{expr: 'price_sum', descending: false, nulls: 'first'}]);
    await sort.selectOption('kept');
    await controls.getByRole('button', { name: 'Add sort', exact: true }).click();
    const metricName = rows.nth(1).getByLabel('Output column name');
    // Typing a new name may pass through a collision and an empty value. Each
    // direct sort must stay bound to its original output column throughout.
    await metricName.fill('kept');
    await metricName.fill('');
    await metricName.fill('price_total');
    model = await page.evaluate(() => window.fixture.groupPlan);
    assert.deepEqual(model.order, [
      { expr: 'price_total', descending: false, nulls: 'first' },
      { expr: 'kept', descending: false, nulls: 'first' },
    ]);
    assert.match(await controls.locator('section').last().innerText(), /price_total/);
  });
  await check('Ctrl+Space completes a real schema field at the caret and leaves the surrounding CEL unchanged', async () => {
    const controls = page.locator('#author-group-test');
    const editor = controls.locator('textarea[aria-label="Complete CEL condition proposal"]');
    await editor.locator('xpath=..').locator('summary').first().click();
    const original = 'title == "😀" && pri > 0';
    const picker = controls.locator('.query-expression-fields');
    const options = picker.getByRole('combobox', { name: 'Fields and parameters (Ctrl+Space)' });
    await editor.fill(original);
    await editor.focus();
    await editor.evaluate(el => {
      const at = el.value.indexOf(' >'); el.setSelectionRange(at, at);
      window.fixture.completionKeys = [];
      el.addEventListener('keydown', e => window.fixture.completionKeys.push({
        key: e.key, code: e.code, ctrl: e.ctrlKey, composing: e.isComposing,
        start: el.selectionStart, end: el.selectionEnd, active: document.activeElement === el,
      }));
    });
    try {
      await page.keyboard.press('Control+Space');
      await options.waitFor({ state: 'visible', timeout: 5000 });
      assert.deepEqual(await options.locator('option').allTextContents(), ['price · decimal · field("budget/price")']);
      assert.equal(await options.evaluate(el => document.activeElement === el), true);
      await options.press('Escape');
      assert.equal(await editor.inputValue(), original);
      // Manual activation must also work immediately after a shortcut close.
      await picker.getByRole('button', { name: 'Fields and parameters (Ctrl+Space)' }).click();
      await options.waitFor({ state: 'visible' });
      assert.ok((await options.locator('option').count()) > 1);
      await picker.getByRole('button', { name: 'Fields and parameters (Ctrl+Space)' }).click();
      await editor.focus();
      await editor.evaluate(el => {
        const at = el.value.indexOf(' >'); el.setSelectionRange(at, at);
        // Layouts can report a non-printing key for a modified physical Space.
        el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Unidentified', code: 'Space', ctrlKey: true, bubbles: true, cancelable: true }));
      });
      await options.waitFor({ state: 'visible' });
      assert.deepEqual(await options.locator('option').allTextContents(), ['price · decimal · field("budget/price")']);
      await options.press('Enter');
      assert.equal(await editor.inputValue(), 'title == "😀" && field("budget/price") > 0');
    } catch (failure) {
      result.completionEvidence = await picker.evaluate(el => ({
        keys: window.fixture.completionKeys, expanded: el.querySelector('button')?.getAttribute('aria-expanded'), focus: document.activeElement?.tagName,
        options: Array.from(el.querySelectorAll('option'), option => option.textContent),
        label: el.querySelector('select')?.getAttribute('aria-label'),
      }));
      throw failure;
    }
    await controls.getByRole('button', { name: 'Adopt complete condition' }).click();
    assert.equal(await page.evaluate(() => window.fixture.groupPlan.where), await editor.inputValue());
    await controls.evaluate(el => el.remove());
  });
  await check('keyboard edits keep focus with the affected grouping row or the replacement plan controls', async () => {
    await page.evaluate(async () => {
      const { queryPlanControls } = await import('/src/query-plan-controls.ts');
      const { parseQueryPlan } = await import('/src/query-plan.ts');
      const plan = parseQueryPlan(JSON.stringify({ group: {
        keys: [{ name: 'title', expr: 'title' }],
        aggregates: [{ name: 'first', op: 'count' }, { name: 'second', op: 'count' }],
      } }));
      const related = parseQueryPlan('{}');
      const schema = { definitions: {}, aliases: {}, types: [], fields: [], relations: [{ id: 'project' }] };
      const fixture = document.createElement('section'), relationFixture = document.createElement('section');
      fixture.id = 'query-group-focus-fixture';
      relationFixture.id = 'query-relation-focus-fixture';
      fixture.append(queryPlanControls(plan, null, () => {}));
      relationFixture.append(queryPlanControls(related, schema, () => {}));
      document.body.append(fixture, relationFixture);
      Object.assign(window.fixture, { focusPlan: plan, focusRelationPlan: related });
    });
    const assertFocus = async locator => assert.equal(await locator.evaluate(el => document.activeElement === el), true);
    const activate = async locator => { await locator.focus(); await page.keyboard.press('Enter'); };
    const grouping = page.locator('#query-group-focus-fixture');
    const group = grouping.getByText("Grouping and aggregates (author's query)", { exact: true });
    await activate(group);
    const rows = grouping.locator('.query-group-column');
    const metric = rows.nth(1).getByLabel('Function for this metric');
    await metric.focus();
    await page.keyboard.press('ArrowDown');
    assert.equal(await metric.inputValue(), 'countValues');
    await assertFocus(metric);
    await page.keyboard.press('Tab');
    await assertFocus(rows.nth(1).locator('textarea'));

    await activate(rows.nth(2).getByRole('button', { name: 'Move up' }));
    assert.deepEqual(await page.evaluate(() => window.fixture.focusPlan.group.aggregates.map(row => row.name)), ['second', 'first']);
    const moved = rows.nth(1).getByLabel('Output column name');
    assert.equal(await moved.inputValue(), 'second');
    await assertFocus(moved);
    await activate(rows.first().getByRole('button', { name: 'Remove column' }));
    await assertFocus(rows.first().getByLabel('Output column name'));
    await activate(rows.last().getByRole('button', { name: 'Remove column' }));
    await assertFocus(rows.first().getByLabel('Output column name'));
    await activate(rows.first().getByRole('button', { name: 'Remove column' }));
    await assertFocus(group);

    const stage = grouping.getByText('Filter and calculate result rows', { exact: true });
    await activate(stage);
    await grouping.getByLabel('Result filter (CEL, optional)').fill('title != ""');
    await activate(grouping.getByRole('button', { name: 'Apply result filter and calculation' }));
    assert.equal(await page.evaluate(() => window.fixture.focusPlan.where), 'title != ""');
    await assertFocus(stage);

    const relation = page.locator('#query-relation-focus-fixture .query-relation-controls');
    await activate(relation.getByRole('button', { name: 'Add a hop' }));
    assert.equal(await page.evaluate(() => window.fixture.focusRelationPlan.advanced.related.relation), 'project');
    await assertFocus(relation);
  });
  await check('saved result title filtering requires a stable note and text title in every loaded row', async () => {
    const eligibility = await page.evaluate(async () => {
      const { savedQueryTitleFilter } = await import('/src/query-title-filter.ts');
      const note = { entityKey:'owned-note', cells:{title:{state:'value', value:{kind:'text', value:'Owned title'}}} };
      const offer = rows => !!savedQueryTitleFilter({result:{rows},mode:'current',value:''}, () => true, () => {});
      return [offer([note]), offer([]), offer([note,{...note,entityKey:null}]),
        offer([note,{...note,cells:{}}]), offer([note,{...note,cells:{title:{state:'unavailable'}}}])];
    });
    assert.deepEqual(eligibility, [true, false, false, false, false]);
  });

  await check('embedded results support a temporary title filter and continuous preview without changing query inputs, output or the main draft', async () => {
    await page.evaluate(async () => {
      const [{ EmbeddedQueryController }, { showProjectRow }, { SourceEditor }, { localQueryResult }, { locale, uiTextValue }] = await Promise.all([
        import('/src/embedded-query.ts'), import('/src/project-query-row.ts'), import('/src/editor.ts'),
        import('/src/query-result.test-support.ts'), import('/src/ui-locale.ts'),
      ]);
      locale.set('zh-CN');
      const root = document.createElement('section'); root.id = 'query-preview-fixture'; document.body.append(root);
      const label = 'weftext-query-preview';
      const declaration = '#metadata((kind: "weftext.query")) <' + label + '>';
      let draftSerial = 0, queryRuns = 0;
      const reads = [], runBodies = [], outputs = [], effects = [], errors = [];
      const unexpected = name => () => { effects.push(name); throw Error('Unexpected preview effect ' + name); };
      const editor = new SourceEditor(declaration + '\n\n主稿：', () => { draftSerial++; }, unexpected('save main note'));
      root.append(editor.view.dom);
      const draft = () => ({ sessionId: 'main-note', source: editor.source, serial: draftSerial, inputId: editor.authorInputId });
      const plan = { scope: { descendants: true, lifecycle: 'live' }, types: [], select: [], order: [] };
      const occurrence = { id:'preview', key:'preview', label, kind:'definition', callFrom:1, writable:true, builderSupported:true, runnable:true,
        range:{ from:0, to:declaration.length, utf16From:0, utf16To:declaration.length, raw:declaration, writable:true },
        plan, binding:null, call:null, reason:null, controlKind:null, controlReason:null, controlDiagnostics:[] };
      const node = { key:'peek-node', kind:'tag', tag:null, text:null, attrs:{'data-weftext-query-label':label}, children:[], writable:false,
        origin:{ path:'main.typ', from:1, to:declaration.length, utf16From:1, utf16To:declaration.length,
          raw:declaration.slice(1), isMain:true, syntaxKind:'FuncCall' } };
      const cell = value => ({ state:'value', value:{ kind:'text', value } });
      const rows = [['first','预览甲','展开分组'], ['folded','预览隐藏','折叠分组'], ['second','预览乙','展开分组'], ['last','预览丙','展开分组']]
        .map(([key,title,status]) => ({ key, entityKey:'node-' + key, path:key + '.typ', revision:'revision-' + key, readOnly:true,
          cells:{ title:cell(title), status:cell(status) } }));
      const targets = new Map(rows.map(({ key, entityKey, path, revision }) => [entityKey, {
        path, revision, basis:{ sessionId:'preview-' + key, inputId:'input-' + key, baseId:revision, serial:0, source:'源于 ' + path },
      }]));
      const schema = { revision:'schema', schema:{ definitions:{}, aliases:{}, types:[], fields:[] } };
      const controller = new EmbeddedQueryController({
        queryResultScope:'local', basis:draft, mode:() => 'write', editable:() => true,
        async request(route, body) {
          if (route !== '/api/query/embedded/discover') return unexpected(route)();
          return { serial:body.serial, source:body.source, sourceHash:'fixture-source', syntaxValid:true, occurrences:[occurrence] };
        },
        async runQuery(route, body) {
          if (route !== '/api/query/embedded/run' || body.occurrenceId !== occurrence.id) return unexpected(route)();
          queryRuns++;
          runBodies.push(structuredClone(body));
          return { serial:body.serial, source:body.source, sourceHash:'fixture-source', occurrenceId:occurrence.id, draftPreview:true,
            result:localQueryResult({ queryId:'peek-result', coverage:'partial', limited:true, columns:['title','status'], rows, totalKnown:rows.length }) };
        },
        prepareEdit:unexpected('prepareEdit'), apply:unexpected('apply'), reveal:() => false, closeReveal() {},
        openRow:unexpected('open row'), openOwner:unexpected('open owner'),
        output(query, result) { outputs.push({ query, rows:result.rows.map(row => row.key) }); },
        async peekRow(row, plan, result, current, field, navigation) {
          const destination = targets.get(row.entityKey);
          if (!current() || !destination || destination.path !== row.path || destination.revision !== row.revision)
            throw Error('Expected the exact current preview target');
          reads.push(destination.path);
          return showProjectRow(row, plan, result, schema, {
            basis:() => destination.basis, available:() => true, writable:() => false, dirty:() => false,
            request:unexpected('preview write request'), apply:unexpected('preview apply'), save:unexpected('preview save'), open:unexpected('preview opens tab'),
          }, current, field, navigation);
        },
        notify(text) { errors.push(uiTextValue(text)); },
      });
      window.fixture.sequence = {
        async mount() {
          const basis = draft();
          if (!await controller.discover(basis)) throw Error('Embedded query not discovered');
          controller.beginProjection(node, basis);
          const mount = controller.forNode(node);
          if (!mount) throw Error('Embedded query not mounted');
          root.append(mount);
        },
        read() { return { draft:draft(), selection:editor.selection, queryRuns, reads, effects, errors }; },
        queryEvidence() { return { runBodies, outputs, selections:controller.outputSelections() }; },
        retire() { controller.runInputsChanged(); },
        dispose() { controller.dispose(); editor.destroy(); root.remove(); },
      };
    });
    const fixture = page.locator('#query-preview-fixture');
    const editor = fixture.locator('.cm-content');
    await editor.press('Control+End');
    await page.keyboard.insertText('本次未保存的正文😀');
    await page.evaluate(() => window.fixture.sequence.mount());
    const read = () => page.evaluate(() => window.fixture.sequence.read());
    const disclosure = fixture.locator('.embedded-query-view');
    await disclosure.locator('summary').click();
    await disclosure.getByRole('combobox').first().selectOption('board');
    await fixture.locator('.embedded-query-lane').filter({ hasText: '折叠分组' }).locator('summary').click();
    await fixture.getByRole('button', { name: '预览隐藏', exact: true }).waitFor({ state: 'hidden' });
    await fixture.locator('.embedded-query-result-state.partial').waitFor();
    const initial = await read();
    assert.match(initial.draft.source, /主稿：本次未保存的正文😀$/);
    assert.equal(initial.queryRuns, 1);

    const filter = fixture.getByRole('searchbox', { name:'按标题筛选本次已加载结果', exact:true });
    const filterStatus = fixture.locator('.embedded-query-result-filter').getByRole('status');
    const clearFilter = fixture.getByRole('button', { name:'清除本次筛选', exact:true });
    const filterCount = count => filterStatus.filter({ hasText:'本次已加载的 4 条结果中，有 ' + count + ' 条符合条件' }).waitFor();
    const queryEvidence = () => page.evaluate(() => window.fixture.sequence.queryEvidence());
    const beforeFilter = await queryEvidence();
    await filter.fill('展开分组');
    await filterCount(0);
    assert.equal(await fixture.locator('.embedded-query-card').count(), 0, 'A group field is not a title');
    await filter.fill(' 预览乙 ');
    await filterCount(1);
    assert.equal(await fixture.locator('.embedded-query-card').count(), 1);
    await disclosure.getByRole('combobox').first().selectOption('table');
    assert.equal(await filter.inputValue(), ' 预览乙 ');
    assert.equal(await fixture.locator('.embedded-query-table tbody tr').count(), 1);
    await fixture.locator('[data-query-output]').click();
    const filtered = await queryEvidence();
    assert.deepEqual(filtered, { ...beforeFilter, outputs:[{
      query:{ queryId:'peek-result', label:'weftext-query-preview', rowCount:4, coverage:'partial', freshness:'current', limited:true },
      rows:['first', 'folded', 'second', 'last'],
    }] });
    await disclosure.getByRole('combobox').first().selectOption('board');
    await filter.fill('预览隐藏');
    await filterCount(1);
    const folded = fixture.locator('.embedded-query-lane').filter({ hasText:'折叠分组' });
    assert.equal(await folded.evaluate(lane => lane.open), false);
    await clearFilter.click();
    assert.equal(await filter.inputValue(), '');
    assert.equal(await filter.evaluate(control => control === document.activeElement), true);
    assert.equal(await fixture.locator('.embedded-query-card').count(), 4);
    assert.equal(await folded.evaluate(lane => lane.open), false);
    await filter.fill('预览');
    await filterCount(4);

    const first = fixture.getByRole('button', { name: '预览甲', exact: true });
    const modal = page.locator('dialog.project-query-peek[open]');
    const title = name => modal.getByRole('heading', { name, exact: true }).waitFor();
    const back = modal.getByRole('button', { name: '上一条结果', exact: true });
    const next = modal.getByRole('button', { name: '下一条结果', exact: true });
    await first.press('Enter'); await title('预览甲');
    assert.equal(await back.isDisabled(), true);
    await next.press('Enter'); await title('预览乙');
    assert.equal(await next.evaluate(button => button === document.activeElement), true);
    const sourcePreview = modal.locator('details').filter({ hasText: '笔记源码' });
    await sourcePreview.locator('summary').click();
    assert.equal(await sourcePreview.locator('pre').innerText(), '源于 second.typ');
    await back.press('Enter'); await title('预览甲');
    await next.press('Enter'); await title('预览乙');
    await next.press('Enter'); await title('预览丙');
    assert.equal(await next.isDisabled(), true);

    await first.evaluate(button => {
      window.fixture.sequence.restoredFocus = false;
      button.addEventListener('focus', () => { window.fixture.sequence.restoredFocus = true; }, { once:true });
    });
    await page.keyboard.press('Escape');
    await page.keyboard.press('Enter');
    await title('预览甲');
    assert.equal(await page.evaluate(() => window.fixture.sequence.restoredFocus), true);

    // The real keystrokes above do not control when Chromium delivers "close".
    // Exercise the same handoff within one browser task to pin the race.
    const handoff = await first.evaluate(button => {
      const previous = document.querySelector('dialog.project-query-peek[open]');
      let closeDelivered = false;
      previous.addEventListener('close', () => { closeDelivered = true; }, { once:true });
      previous.close();
      const witness = { previousOpen:previous.open, closeDelivered, returnedToRow:document.activeElement === button };
      button.click();
      return witness;
    });
    assert.deepEqual(handoff, { previousOpen:false, closeDelivered:false, returnedToRow:true });
    await title('预览甲');
    const reopened = await read();
    assert.deepEqual(reopened, { ...initial, reads:['first.typ', 'second.typ', 'first.typ', 'second.typ', 'last.typ', 'first.typ', 'first.typ'] });
    const soleDialog = await fixture.getByRole('button', { name:'预览乙', exact:true }).evaluate(async button => {
      const existing = document.querySelector('dialog.project-query-peek[open]');
      button.click();
      await Promise.resolve();
      const visible = document.querySelectorAll('dialog.project-query-peek[open]');
      return visible.length === 1 && visible[0] === existing;
    });
    assert.equal(soleDialog, true);
    const beforeRetire = await read();
    await page.evaluate(() => window.fixture.sequence.retire());
    await next.press('Enter');
    await modal.getByRole('status').filter({ hasText: '现在打开的笔记和所选结果对不上' }).waitFor();
    await title('预览甲');
    await page.keyboard.press('Escape'); await modal.waitFor({ state: 'detached' });
    assert.equal(await filter.count(), 0);
    const final = await read();
    assert.deepEqual(final, { ...initial, reads:beforeRetire.reads });
    assert.deepEqual(final.effects, []);
    assert.deepEqual(final.errors, []);
    result.previewSequence = { openedTargets:reopened.reads, queryRuns:final.queryRuns, draftPreserved:true,
      closedFocusRestored:true, rapidKeyboardReopen:true, reopenedBeforeCloseEvent:true, overlapPreservedDialog:true, retiredStepRefused:true };
    await fixture.locator('[data-query-run]').click(); await filter.waitFor();
    assert.equal(await filter.inputValue(), '');
    assert.deepEqual(await queryEvidence(), { ...filtered, runBodies:[beforeFilter.runBodies[0], beforeFilter.runBodies[0]] });
    assert.deepEqual(await read(), { ...final, queryRuns:2 });
    result.loadedTitleFilter = { searchScope:'returned titles from the current embedded result', originalRowsExported:4,
      filterPreservedAcrossDisplays:true, foldedLanePreserved:true, filterRetiredAndCleared:true, noExtraRunOrAuthorChange:true };
    await page.evaluate(() => window.fixture.sequence.dispose());
  });
  result.requests = await page.evaluate(() => window.fixture.calls);
  result.notifications = await page.evaluate(() => window.fixture.notifications);
  assert.deepEqual(result.notifications, []);
  result.sourceAfter = await inventory(); assert.deepEqual(result.sourceAfter, result.sourceBefore, 'Source must remain fixed during the component check');
  assert.deepEqual(result.pageErrors, []); result.completed = true;
} catch (error) { result.error = { message: error.message, stack: error.stack }; process.exitCode = 1; }
finally {
  await browser?.close(); await server?.close(); result.finishedUtc = new Date().toISOString();
  await writeFile(path.join(out, 'result.json'), JSON.stringify(result, null, 2), { flag: 'wx' });
  console.log(JSON.stringify({ completed: result.completed, cases: result.cases, error: result.error?.message }));
}
