// The frontend gate uses fixture responses. An optional CLI also checks real Typst projections
// in local and hosted mode with the same frontend. No native WebView or output qualification.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { createServer } from "../app/node_modules/vite/dist/node/index.js";
import { chromium } from "./_browser_runtime.mjs";

const repo = path.resolve(import.meta.dirname, "..");
const [, , out, cli] = process.argv;
assert.ok(out && path.isAbsolute(out) && (!cli || path.isAbsolute(cli)), "Usage: node scripts/test_system_theme_browser.mjs ABSOLUTE_NEW_OUTPUT [ABSOLUTE_CLI]");
const relative = path.relative(repo, out);
assert.ok(path.isAbsolute(relative) || relative.startsWith(".." + path.sep), "Keep results outside the repository");
await mkdir(out);
const vite = await createServer({
    root: path.join(repo, "app"), configFile: false, cacheDir: path.join(out, "vite-cache"),
    server: { host: "127.0.0.1", port: 0, hmr: false, watch: { ignored: ["**/*"] } },
});

const original = "中文 draft 🙂 العربية";
const slots = ["name", "title", "body", "rootInput", "parentInput", "parametersText"];
const draft = {
    version: 2, draftId: randomUUID(), revision: 1, inputRevision: 1, inputCut: "full",
    currentInput: {
        ...Object.fromEntries(slots.map(key => [key, { utf16: key === "body" ? original.split("").map(c => c.charCodeAt(0)) : [] }])),
        authorTexts: Object.fromEntries(slots.map(key => [key, []])),
        authorBodyMode: null, bodyMode: "text", templateId: null, typeIds: [], fields: [],
        rawInputs: [], detachedRawInputs: [], formBasis: null,
    },
    lastMutation: { kind: "create", mutationId: randomUUID(), fingerprint: "a".repeat(64), resultingRevision: 1 },
    target: null, pending: null,
};
const fixtures = new Map([
    ["/api/bootstrap", {}],
    ["/api/fonts", {}], // Font delivery is outside this fixture.
    ["/api/client-preferences/read", { revision: 0, preferences: { uiLocale: "zh-CN" } }],
    ["/api/capture/identity", { id: randomUUID(), isCurrent: true }],
    ["/api/capture/draft/list", [draft]],
    ["/api/capture/draft/read", draft],
]);

function luminance(rgb) {
    const [r, g, b] = rgb.match(/\d+/g).slice(0, 3).map(n => n / 255)
        .map(n => n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(ink, surface, min = 4.5) {
    const [low, high] = [ink, surface].map(luminance).sort((a, b) => a - b);
    assert.ok((high + 0.05) / (low + 0.05) >= min, ink + " against " + surface);
}

// Check actual painted ancestors. A transparent page over a dark pane is not white paper.
async function checkPaper(paper) {
    const samples = await paper.evaluate(root => {
        const result = {};
        const visible = element => element.getClientRects().length > 0;
        for (const [name, selector, text] of [
            ["heading", "h1, h2, h3", "纸面标题"], ["body", "p", "正文测试"],
            ["cell", "td", "苹果"], ["formula", "math mi", "x"], ["author", "span", "作者色"],
        ]) {
            // Visual writing uses live textareas; do not sample a hidden copy of the table.
            let leaf = [...root.querySelectorAll("textarea")].find(item => visible(item) && item.value.includes(text));
            if (!leaf) {
                const block = [...root.querySelectorAll(selector)].find(node =>
                    visible(node) && node.textContent.normalize("NFKC").includes(text));
                if (!block) throw Error("Missing Typst sample " + name);
                const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
                while (walker.nextNode()) {
                    const node = walker.currentNode;
                    if (visible(node.parentElement) && node.data.normalize("NFKC").includes(text)) {
                        leaf = node.parentElement;
                        break;
                    }
                }
            }
            if (!leaf) throw Error("Invisible Typst sample " + name);
            sample(name, leaf);
        }
        function sample(name, leaf) {
            let layer = leaf;
            while (layer && getComputedStyle(layer).backgroundColor === "rgba(0, 0, 0, 0)") layer = layer.parentElement;
            if (!layer) throw Error("No opaque background behind " + name);
            result[name] = [getComputedStyle(leaf).color, getComputedStyle(layer).backgroundColor];
        }
        for (const [index, hint] of [...root.querySelectorAll(".hint")].filter(visible).entries())
            sample("hint" + index, hint);
        return result;
    });
    for (const [ink, background] of Object.values(samples)) {
        assert.ok(luminance(background) > 0.8, background);
        contrast(ink, background);
    }
    assert.equal(samples.author[0], "rgb(133, 53, 21)");
    return samples;
}

let browser;
const results = [];
try {
    await vite.listen();
    browser = await chromium.launch(process.env.WEFTEXT_BROWSER_EXECUTABLE
        ? { executablePath: process.env.WEFTEXT_BROWSER_EXECUTABLE } : { channel: "chrome" });
    const origin = "http://127.0.0.1:" + vite.httpServer.address().port;
    for (const [entry, shell] of [["hosted", ".hosted-shell"], ["index", ".sidebar"], ["capture", "body"]]) {
        const page = await browser.newPage({ colorScheme: "light" });
        const errors = [];
        page.on("pageerror", error => errors.push(error.message));
        await page.route("**/api/**", route => {
            const url = new URL(route.request().url());
            if (!fixtures.has(url.pathname)) errors.push(url.pathname);
            return route.fulfill({ json: fixtures.get(url.pathname) ?? {} });
        });
        await page.goto(origin + "/" + entry + ".html");
        await page.locator(entry === "capture" ? ".capture-surface textarea" : shell).first().waitFor();
        await page.evaluate(async ({ entry, original }) => {
            const panel = document.createElement("aside");
            panel.style.cssText = "position:fixed;inset:10% 15%;z-index:999;background:var(--surface);color:var(--text)";
            document.body.append(panel);
            let edits = 0;
            if (entry === "capture") {
                const body = document.querySelector(".capture-surface textarea");
                body.focus();
                body.setSelectionRange(1, 5);
                body.addEventListener("input", () => edits++);
                window.author = () => [body.value, body.selectionStart, body.selectionEnd, body === document.activeElement, edits];
            } else {
                const { SourceEditor } = await import("/src/editor.ts");
                const editor = new SourceEditor(original, () => edits++, () => edits++);
                editor.mount(panel);
                editor.select(1, 5);
                window.author = () => [editor.source, editor.selection.from, editor.selection.to, panel.contains(document.activeElement), edits];
            }
            if (entry !== "capture") {
                const { nativeElement } = await import("/src/native-node.ts");
                const element = (tag, text, color = "#000") => {
                    const n = nativeElement({ tag, attrs: { style: "color:" + color }, children: [] });
                    n.textContent = text;
                    return n;
                };
                for (const name of entry === "index" ? ["flow-document preview-document", "flow-document reading-appearance", "native-proposal-preview"] : ["hosted-flow"]) {
                    const paper = document.createElement("section");
                    paper.className = name;
                    paper.dataset.themePaper = "";
                    const table = element("table", ""), row = element("tr", ""), math = element("math", "");
                    table.append(row);
                    row.append(element("td", "苹果"));
                    math.append(element("mi", "x"));
                    paper.append(element("h2", "纸面标题"), element("p", "正文测试"), table, math, element("span", "作者色", "#853515"));
                    document.body.append(paper);
                }
            }
            if (entry === "index") {
                await import("/src/recognition-panel.css");
                panel.insertAdjacentHTML("beforeend", '<div class="diagram-preview"><img alt="diagram"></div><div class="recognition-original"><canvas></canvas></div><iframe class="paged-viewer"></iframe>');
            }
        }, { entry, original });
        if (entry !== "capture") await page.locator(".cm-selectionBackground").first().waitFor();
        const samples = [];
        for (const scheme of ["light", "dark", "light"]) {
            await page.emulateMedia({ colorScheme: scheme });
            await page.waitForFunction(expected => getComputedStyle(document.documentElement).colorScheme === expected, scheme, { timeout: 5000 });
            const state = await page.evaluate(({ shell, entry }) => {
                const style = selector => getComputedStyle(document.querySelector(selector));
                const surface = style(shell);
                const input = style(entry === "capture" ? ".capture-surface textarea" : ".cm-content");
                const colors = entry === "capture"
                    ? { input: input.backgroundColor, ring: input.outlineColor, outline: input.outlineStyle }
                    : { input: style(".cm-selectionBackground").backgroundColor, cursor: style(".cm-cursor").borderLeftColor };
                return {
                    author: window.author(),
                    background: surface.backgroundColor, text: surface.color, ink: input.color, ...colors,
                    media: (entry === "index" ? [".diagram-preview img", ".recognition-original canvas", ".paged-viewer"]
                        : entry === "hosted" ? [".hosted-canvas #render"] : []).map(selector => {
                        const element = style(selector);
                        return [element.colorScheme, element.filter, element.backgroundColor];
                    }),
                };
            }, { shell, entry });
            assert.deepEqual(state.author, [original, 1, 5, true, 0]);
            assert.equal(luminance(state.background) < 0.25, scheme === "dark", entry + " " + scheme);
            contrast(state.text, state.background);
            contrast(state.ink, state.input);
            if (entry === "capture") {
                assert.notEqual(state.outline, "none");
                contrast(state.ring, state.background, 3);
            } else contrast(state.cursor, state.background, 3);
            for (const [colorScheme, filter] of state.media) {
                assert.equal(colorScheme, "light");
                assert.equal(filter, "none");
            }
            for (const paper of await page.locator("[data-theme-paper]").all()) await checkPaper(paper);
            samples.push(state);
        }
        assert.deepEqual(samples[0], samples[2]);
        assert.deepEqual(samples[0].media, samples[1].media);
        assert.notEqual(samples[0].input, samples[1].input);
        assert.deepEqual(errors, []);
        results.push({ entry, samples });
        await page.emulateMedia({ media: "print", colorScheme: "dark" });
        await page.waitForFunction(() => getComputedStyle(document.documentElement).colorScheme === "light");
        await page.close();
    }
    let projections;
    if (cli) {
        const { checkThemeProjection } = await import("./_theme_projection.mjs");
        projections = await checkThemeProjection({ cli, out, browser, origin, checkPaper });
        console.log("Checked", projections.cases.length, "real Typst views against the working-tree frontend.");
    }
    await writeFile(path.join(out, "theme.json"), JSON.stringify({ browser: browser.version(), results, projections }, null, 2));
    console.log("Light / dark / light passed for hosted, local and capture.");
} finally {
    await browser?.close();
    await vite.close();
}
