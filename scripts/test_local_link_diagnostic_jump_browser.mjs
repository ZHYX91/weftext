// Runs the production Knowledge panel and diagnostic buttons in Chromium.
// The host provides synthetic local contexts and records the caret requests.
import { chromium } from "./_browser_runtime.mjs";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createServer } from "../app/node_modules/vite/dist/node/index.js";

const root = fileURLToPath(new URL("../app/", import.meta.url));
const vite = await createServer({ root, configFile: false, server: { host: "127.0.0.1", port: 0, hmr: false } });
const browser = await chromium.launch({ executablePath: process.env.WEFTEXT_BROWSER_EXECUTABLE, headless: true });
try {
  await vite.listen();
  const url = "http://127.0.0.1:" + vite.httpServer.address().port;
  const page = await browser.newPage({ locale: "zh-CN" });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route(url + "/diagnostic-fixture", route => route.fulfill({
    contentType: "text/html", body: '<!doctype html><button id="other">Other note</button><main id="knowledge"></main><aside id="hosted"></aside>',
  }));
  await page.goto(url + "/diagnostic-fixture");
  await page.evaluate(async () => {
    const { mountKnowledgePanel } = await import("/src/knowledge-panel.ts");
    const { HostedKnowledgeLinks } = await import("/src/hosted-knowledge-links.ts");
    const { locale } = await import("/src/ui-locale.ts");
    await import('/src/ui-locale-default.ts');
    locale.set("zh-CN");
    const { nodeSourceHash } = await import("/src/hosted-navigation-state.ts");
    const source = "正文 #link(目标) 第一处。正文 #link(目标) 第二处。";
    const owner = { sessionId: "A", nodeId: "a", workspaceId: "w", root: "r", path: "A.typ", source, serial: 0, inputId: "input-A", baseId: "base", dirty: false };
    const digest = await nodeSourceHash(source);
    const address = "#link(目标)", from = source.lastIndexOf(address);
    const item = { source: { workspaceId: "w", nodeId: "a", title: "Note A", path: "A.typ" },
      resolution: { status: "missing" }, sourceHash: digest,
      occurrence: { target: address, utf16From: from, utf16To: from + address.length } };
    const named = { workspaceId: "w", nodeId: "c", title: "Café Étoile", path: "Café.typ" };
    const ordinary = { generation: 1, coverage: "partial",
      outgoing: [{ ...item, occurrence: { ...item.occurrence, target: "Folder/Agenda.typ", raw: "PROOF_HIDDEN_SOURCE_TEXT" },
        resolution: { status: "resolved", target: { workspaceId: "w", nodeId: "d", title: "Study notes", path: "Agenda.typ" } } }],
      incomingId: [{ ...item, source: named }], incomingPath: [] };
    const homonym = { ...named, nodeId: "other", path: "Other/Café.typ" };
    const backlink = (ref, target, raw, start) => ({
      source: ref,
      resolution: { status: "resolved", target: item.source },
      occurrence: { target, raw, utf16From: start, utf16To: start + (raw ?? target).length },
    });
    const grouped = { ...ordinary, incomingId: [
      { ...backlink(named, "weftext-node://w/a#first", '<img data-backlink-markup> 只在已获权引用中展示', 16),
        sourceSection: { start: 1, line: 2, title: "同名" } },
      backlink(homonym, "weftext-node://w/a", undefined, 6),
      { ...backlink(named, "weftext-node://w/a#again", "😀".repeat(161), 110),
        sourceSection: { start: 89, line: 17, title: "同名" } },
    ], incomingPath: [backlink(named, "../A/A.typ", undefined, 10)] };
    const exact = grouped.incomingId[2].occurrence;
    const previewEdge = { key: "body:w/c:110", source: "w/c", target: "w/a", authorSource: "w/c", relation: "正文链接",
      direction: "directed", derived: false, itemPath: [], sourceHash: digest,
      range: {utf16From: exact.utf16From, utf16To: exact.utf16To} };
    const previewGraph = { generation: "same-read", scope: "authorizedNativeSourcesAndTypedReferences", coverage: "partial",
      root: "w/a", truncated: false, nodes: [], edges: [{ ...previewEdge, target: "w/other", sourceHash: "0".repeat(64) }, previewEdge] };
    const snapshot = {
      graph: null, headingStructure: null, links: null, renderedLinks: [], citations: null, mentions: null,
      annotations: [], annotationStatus: "valid", templates: [], trash: [], warnings: [], errors: [],
      annotationDiagnostics: [], propertyReferences: { coverage: "complete", items: [], diagnostics: [] },
      diagnostics: { coverage: "complete", scannedNodes: 1, nodes: [], issues: [
        item, { ...item, occurrence: { ...item.occurrence, utf16From: source.indexOf(address), utf16To: source.indexOf(address) + address.length } },
      ] },
    };
    let context = { ...owner }, held, next = null;
    let resumePreview;
    const selected = [], notices = [], navigated = [], previews = [];
    let localReads = 0, showGrouped = false;
    const naturalDigest = crypto.subtle.digest.bind(crypto.subtle);
    crypto.subtle.digest = (algorithm, bytes) => {
      if (!next) return naturalDigest(algorithm, bytes);
      const pending = next; next = null;
      return new Promise((resolve, reject) => { held = () => naturalDigest(algorithm, bytes).then(resolve, reject); pending(); });
    };
    const panel = mountKnowledgePanel(document.querySelector("#knowledge"), {
      context: () => context, sourceInsertionRange: () => undefined,
      load: async () => { localReads++; return { ...snapshot, graph: showGrouped ? previewGraph : null, links: context.sessionId === "A" ? (showGrouped ? grouped : ordinary) : null }; },
      navigate: value => navigated.push(value),
      previewBacklink: async (ref, occurrence, sourceHash, trigger, accepts) => {
        previews.push({ nodeId: ref.nodeId, target: occurrence.target, sourceHash: sourceHash ?? null,
          exactGraphHash: sourceHash === digest, matchesTrigger: trigger === document.activeElement, accepts: accepts() });
        if (previews.length === 1) {
          await new Promise(resolve => { resumePreview = resolve; });
          previews[0].afterReopen = accepts();
        }
      },
      notify: () => notices.push(context.sessionId), selectSource: (from, to) => selected.push({ session: context.sessionId, from, to }),
      prepare: async () => { throw Error("Unexpected write"); }, commit: async () => { throw Error("Unexpected write"); },
    });
    const outside = document.querySelector("#other");
    outside.onclick = () => { context = { ...owner, sessionId: "B", nodeId: "b", path: "B.typ", inputId: "input-B" }; };
    let hostedContext = { ...owner, actor: "alice", credential: "scope", deployment: "local", generation: 1,
      epoch: 0, authorization: 1, resource: "w/a", writable: false, pending: false, compare: false };
    const hostedRequests = [];
    const hosted = new HostedKnowledgeLinks(document.querySelector("#hosted"), async route => {
      hostedRequests.push(route);
      if (route === "me") return { actor: "alice", deployment: "local", generation: 1 };
      if (route !== "knowledge-links/read") throw Error("Unexpected Hosted link action");
      const edge = (title, nodeId, target) => ({
        source: { nodeRef: { workspaceId: "w", nodeId }, title, canOpen: true, reference: nodeId },
        occurrence: { target, from: 0, to: 1, utf16From: 0, utf16To: 1 },
        resolution: { status: "unavailable", canOpen: false, target: { title: "PROOF_UNDISPLAYED_TARGET" } },
        raw: "PROOF_HIDDEN_SOURCE_TEXT", editable: false,
      });
      return { basis: { actor: "alice", actorEpoch: 1, deployment: "local", resource: "w/a", sessionId: "A", serial: 0,
        sourceHash: digest, snapshot: "b".repeat(64) }, scope: "configuredAuthorizedManagedSources", writable: false,
        fileConversion: false, links: { coverage: "partial", outgoing: [edge("Note A", "a", "Folder/Agenda.typ")],
          incomingId: [edge("Café Étoile", "c", address)], incomingPath: [] },
        renderedLinks: [], propertyReferences: { scope: "explicitAuthorizedFields", coverage: "complete", items: [] },
        mentions: { scope: "nativeTitlesAndAuthorizedNameFields", coverage: "complete", fragments: [] },
      };
    }, {
      context: () => hostedContext, identity: () => hostedContext, flush: async () => {}, navigate: async () => {},
      captureNavigationInput: () => () => true,
      apply: async () => { throw Error("Unexpected Hosted write"); }, select: () => {}, authorizationChanged: () => {},
    });
    hosted.connect();
    window.fixture = {
      reset() { context = { ...owner }; selected.length = notices.length = 0; held = undefined; },
      arm() { window.fixture.claimed = false; next = () => { window.fixture.claimed = true; }; },
      release() { return held(); },
      edit() { context = { ...context, serial: 1, inputId: "edited", source: "前缀。" + source }; },
      check() { return { selected, notices, from, to: from + address.length }; },
      requestCounts() { return { localReads, hostedRequests: hostedRequests.length, navigated }; },
      invalidateLocal() { panel.environmentChanged(context.root); },
      reopenLocal() { context = { ...owner }; return panel.refresh(); },
      groupBacklinks() { showGrouped = true; return panel.refresh(); },
      previewCalls() { return previews; },
      reopenDuringPreview() {
        const parent = document.querySelector("#knowledge");
        parent.inert = true;
        parent.inert = false;
        resumePreview();
      },
      revokeHosted() { hostedContext = null; hosted.clear(); },
    };
    await panel.refresh();
  });
  await page.getByLabel("问题分组", { exact: true }).selectOption("occurrence");
  const actions = page.getByRole("button", { name: "定位来源", exact: true });
  assert.equal(await actions.count(), 2);
  const locate = actions.first();
  const nextLocate = actions.last();
  await locate.click();
  await page.waitForFunction(() => window.fixture.check().selected.length === 1);
  const { from, to, selected } = await page.evaluate(() => window.fixture.check());
  assert.deepEqual(selected, [{ session: "A", from, to }]);
  for (const mode of process.argv[2] ? [process.argv[2]] : ["switch", "edit"]) {
    await page.evaluate(() => { window.fixture.reset(); window.fixture.arm(); });
    await locate.click();
    await page.waitForFunction(() => window.fixture.claimed);
    const other = page.locator("#other");
    if (mode === "switch") await other.click();
    else { await other.focus(); await page.evaluate(() => window.fixture.edit()); }
    await page.evaluate(() => window.fixture.release());
    await page.waitForFunction(() => window.fixture.check().selected.length || window.fixture.check().notices.length);
    const result = await page.evaluate(() => window.fixture.check());
    assert.deepEqual(result.selected, [], mode + " must not move the caret");
    assert.equal(result.notices.length, 1);
    assert.equal(await other.evaluate(el => el === document.activeElement), true);
  }
  await page.evaluate(() => { window.fixture.reset(); window.fixture.arm(); });
  await locate.click();
  await page.waitForFunction(() => window.fixture.claimed);
  await nextLocate.click();
  await page.waitForFunction(() => window.fixture.check().selected.length === 1);
  const newest = await page.evaluate(() => window.fixture.check().selected[0]);
  assert.notEqual(newest.from, from);
  assert.equal(newest.to - newest.from, to - from);
  await page.evaluate(async () => {
    await window.fixture.release();
    await new Promise(requestAnimationFrame);
  });
  const overlap = await page.evaluate(() => window.fixture.check());
  if (process.env.EXPECT_STALE_DIAGNOSTIC_JUMP) {
    assert.deepEqual(overlap.selected, [newest, { session: "A", from, to }], "baseline reselects older occurrence");
  } else {
    assert.deepEqual(overlap.selected, [newest], "only the latest activation may select the source");
    assert.deepEqual(overlap.notices, [], "superseded successful verification is not an error");
  }
  await page.locator("#hosted").getByRole("button", { name: "读取链接与潜在提及", exact: true }).click();
  await page.locator("#hosted").getByRole("searchbox", { name: "按笔记名或地址筛选链接", exact: true }).waitFor();
  const before = await page.evaluate(() => window.fixture.requestCounts());
  for (const id of ["knowledge", "hosted"]) {
    const panel = page.locator("#" + id);
    const input = panel.getByRole("searchbox", { name: "按笔记名或地址筛选链接", exact: true });
    const rows = panel.locator(".knowledge-filterable-link:visible");
    await input.waitFor();
    assert.equal(await rows.count(), 2);
    await input.fill("CAFE\u0301");
    assert.equal(await rows.count(), 1);
    assert.match(await rows.first().innerText(), /Café Étoile/);
    assert.match(await panel.locator(".knowledge-link-filter [role=status]").innerText(), /2 条链接中，有 1 条/);
    assert.equal(await input.evaluate(element => element === document.activeElement), true);
    await input.evaluate(element => {
      element.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
      element.value = "目标";
      element.dispatchEvent(new InputEvent("input", { bubbles: true, data: "目标", isComposing: true }));
    });
    assert.match(await rows.first().innerText(), /Café Étoile/);
    await input.evaluate(element => element.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true })));
    assert.match(await rows.first().innerText(), /目标/);
    await input.fill("folder\\agenda.typ");
    assert.equal(await rows.count(), 1);
    assert.match(await rows.first().innerText(), /Folder\/Agenda.typ/);
    await input.fill("PROOF_HIDDEN_SOURCE_TEXT");
    assert.equal(await rows.count(), 0);
    assert.match(await panel.locator(".knowledge-link-filter [role=status]").innerText(), /已显示的链接里没有符合条件/);
    await input.fill("PROOF_UNDISPLAYED_TARGET");
    assert.equal(await rows.count(), 0);
    await panel.getByRole("button", { name: "清除链接筛选", exact: true }).click();
    assert.equal(await input.inputValue(), "");
    assert.equal(await input.evaluate(element => element === document.activeElement), true);
    assert.equal(await rows.count(), 2);
  }
  assert.deepEqual(await page.evaluate(() => window.fixture.requestCounts()), before, "filtering issues no reads or writes");
  const nativeInput = page.locator("#knowledge").getByRole("searchbox", { name: "按笔记名或地址筛选链接", exact: true });
  await nativeInput.fill("Study notes");
  await page.locator("#knowledge").getByRole("button", { name: "Study notes", exact: true }).click();
  assert.deepEqual((await page.evaluate(() => window.fixture.requestCounts())).navigated, ["Folder/Agenda.typ"], "outgoing rows navigate to the destination");
  await page.evaluate(() => window.fixture.invalidateLocal());
  assert.equal(await nativeInput.count(), 0);
  await page.evaluate(() => window.fixture.reopenLocal());
  assert.equal(await nativeInput.inputValue(), "");
  const hostedInput = page.locator("#hosted").getByRole("searchbox", { name: "按笔记名或地址筛选链接", exact: true });
  await hostedInput.fill("café");
  await page.evaluate(() => window.fixture.revokeHosted());
  assert.equal(await hostedInput.count(), 0);
  assert.equal(await page.locator("#hosted .knowledge-filterable-link").count(), 0);
  await page.evaluate(() => window.fixture.groupBacklinks());
  const local = page.locator("#knowledge");
  const groups = local.locator(".knowledge-backlink-source");
  assert.deepEqual(await groups.locator("h4").allTextContents(), ["Café Étoile", "Café Étoile", "Café Étoile"]);
  assert.equal(await groups.nth(0).locator("article").count(), 2);
  const sections = groups.nth(0).locator(".knowledge-backlink-section");
  assert.equal(await sections.count(), 2, "equal native titles retain distinct source groups");
  assert.match(await sections.nth(0).locator("h5").textContent(), /同名.*2/);
  assert.match(await sections.nth(1).locator("h5").textContent(), /同名.*17/);
  assert.equal(await groups.nth(1).locator(".knowledge-backlink-section").count(), 0, "an unqualified heading remains in the note group");
  assert.match(await groups.nth(0).innerText(), /Café\.typ/);
  assert.match(await groups.nth(1).innerText(), /Other\/Café\.typ/);
  assert.equal(await groups.nth(2).locator("article").count(), 1, "path links keep a separate category");
  assert.equal(await groups.nth(0).locator(".knowledge-excerpt").first().textContent(), '<img data-backlink-markup> 只在已获权引用中展示');
  assert.equal(await groups.nth(0).locator(".knowledge-excerpt").last().textContent(), "😀".repeat(160) + "…");
  assert.equal(await groups.locator("[data-backlink-markup]").count(), 0, "the supplied excerpt is plain text");
  assert.equal(await groups.nth(1).locator(".knowledge-excerpt").count(), 0, "missing authorized excerpt stays absent");
  const groupedBefore = await page.evaluate(() => window.fixture.requestCounts());
  await nativeInput.fill("#again");
  assert.equal(await local.locator(".knowledge-backlink-source:visible").count(), 1);
  assert.equal(await groups.nth(0).locator(".knowledge-backlink-section:visible").count(), 1);
  assert.equal(await local.locator(".knowledge-filterable-link:visible").count(), 1);
  assert.match(await local.locator(".knowledge-link-filter [role=status]").innerText(), /5 条链接中，有 1 条/);
  const preview = local.getByRole("button", { name: "在侧边查看来源", exact: true });
  assert.equal(await preview.count(), 1);
  await preview.focus();
  await preview.press("Enter");
  const [verified] = await page.evaluate(() => window.fixture.previewCalls());
  assert.equal(verified.nodeId, "c");
  assert.equal(verified.target, "weftext-node://w/a#again");
  assert.equal(verified.exactGraphHash && verified.matchesTrigger && verified.accepts, true);
  await page.evaluate(() => window.fixture.reopenDuringPreview());
  assert.equal((await page.evaluate(() => window.fixture.previewCalls()))[0].afterReopen, false);
  await nativeInput.fill("只在已获权引用中展示");
  assert.equal(await local.locator(".knowledge-backlink-source:visible").count(), 0, "source excerpts do not expand the ordinary link search");
  await local.getByRole("button", { name: "清除链接筛选", exact: true }).click();
  assert.equal(await local.locator(".knowledge-backlink-source:visible").count(), 3);
  assert.equal(await groups.nth(0).locator(".knowledge-backlink-section:visible").count(), 2);
  assert.equal(await local.locator(".knowledge-filterable-link:visible").count(), 5);
  await groups.nth(1).getByRole("button", { name: "在侧边查看来源", exact: true }).click();
  assert.equal((await page.evaluate(() => window.fixture.previewCalls())).at(-1).sourceHash, null);
  assert.deepEqual(await page.evaluate(() => window.fixture.requestCounts()), groupedBefore);
  await groups.nth(0).locator("article").last().getByRole("button", { name: "Café Étoile", exact: true }).click();
  assert.deepEqual((await page.evaluate(() => window.fixture.requestCounts())).navigated.at(-1),
    { workspaceId: "w", nodeId: "c", title: "Café Étoile", path: "Café.typ" });
  assert.deepEqual(errors, []);
  console.log("Repeated source ranges and diagnostic delivery checked; Local and Hosted link filters checked scope, focus, no requests, and retirement; Local backlinks grouped by exact source with authorized text and preserved row actions");
} finally { await browser.close(); await vite.close(); }
