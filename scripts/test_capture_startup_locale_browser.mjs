import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { createServer } from "../app/node_modules/vite/dist/node/index.js";
import { chromium } from "./_browser_runtime.mjs";

const vite = await createServer({
    root: fileURLToPath(new URL("../app/", import.meta.url)),
    configFile: false,
    server: { host: "127.0.0.1", port: 0, hmr: false, watch: { ignored: ["**/*"] } },
});
const draftId = randomUUID(), deviceId = randomUUID(), mutationId = randomUUID();
const original = "保留草稿🙂 Arabic العربية";
const slots = ["name", "title", "body", "rootInput", "parentInput", "parametersText"];
const input = {
    ...Object.fromEntries(slots.map(slot => [slot, { utf16: slot === "body" ? original.split("").map(unit => unit.charCodeAt(0)) : [] }])),
    authorTexts: Object.fromEntries(slots.map(slot => [slot, []])),
    authorBodyMode: null, bodyMode: "text", templateId: null, typeIds: [], fields: [],
    rawInputs: [], detachedRawInputs: [], formBasis: null,
};
const record = {
    version: 2, draftId, revision: 1, inputRevision: 1, inputCut: "full", currentInput: input,
    lastMutation: { kind: "create", mutationId, fingerprint: "a".repeat(64), resultingRevision: 1 },
    target: null, pending: null,
};
const catalogRoute = "**/src/ui-messages.*-*.ts";
const pathname = url => new URL(url).pathname;
let browser;
try {
    await vite.listen();
    browser = await chromium.launch(process.env.WEFTEXT_BROWSER_EXECUTABLE
        ? { executablePath: process.env.WEFTEXT_BROWSER_EXECUTABLE } : { channel: "chrome" });
    const origin = `http://127.0.0.1:${vite.httpServer.address().port}`;

    for (const [saved, expected, failEnglish, holdPreferences] of [
        ["en-US", "en-US", false],
        ["zh-CN", "zh-CN", false],
        ["invalid", "zh-CN", false],
        ["en-US", "zh-CN", "network"],
        ["en-US", "zh-CN", "evaluation"],
        ["en-US", "zh-CN", false, "late"],
        ["en-US", "zh-CN", false, "retry"],
        ["en-US", "zh-CN", false, "terminal"],
    ]) {
        const page = await browser.newPage();
        const errors = [], catalogs = [], writes = [];
        let skippedEnglish = false, releaseChinese, holdChinese = holdPreferences === "terminal";
        let chineseRequested = false, releasePreferences, preferenceReads = 0;
        const chinese = new Promise(resolve => { releaseChinese = resolve; });
        const preferences = new Promise(resolve => { releasePreferences = resolve; });
        page.on("pageerror", error => errors.push(error.message));
        if (holdPreferences === "terminal") await page.addInitScript(() => {
            window.captureMessages = [];
            window.chrome.webview = {
                addEventListener() {},
                postMessage(message) { window.captureMessages.push(message); },
            };
        });
        await page.route(catalogRoute, async route => {
            const path = pathname(route.request().url());
            const language = path.includes("en-US") ? "en-US" : "zh-CN";
            catalogs.push(language);
            if (failEnglish && language === "en-US") {
                skippedEnglish = true;
                if (failEnglish === "evaluation")
                    await route.fulfill({ contentType: "application/javascript", body: 'throw new Error("Unavailable test catalog");' });
                else await route.abort();
                return;
            }
            if (holdChinese && language === "zh-CN") {
                chineseRequested = true;
                await chinese;
            }
            await route.continue();
        });
        await page.route("**/api/**", async route => {
            const path = pathname(route.request().url());
            let json;
            switch (path) {
                case "/api/client-preferences/read": {
                    preferenceReads++;
                    if (holdPreferences && preferenceReads === 1) await preferences;
                    json = { revision: 1, preferences: { uiLocale: saved } };
                    break;
                }
                case "/api/client-preferences/update": {
                    const { preferences } = route.request().postDataJSON();
                    writes.push(preferences.uiLocale);
                    json = { revision: 2, preferences };
                    break;
                }
                case "/api/capture/identity": json = { id: deviceId, isCurrent: true }; break;
                case "/api/capture/draft/list": json = [record]; break;
                case "/api/capture/draft/read": json = record; break;
                default: throw new Error(`Unexpected fixture API request: ${path}`);
            }
            await route.fulfill({ json });
        });
        try {
            await page.goto(origin + "/capture.html");
            if (holdPreferences === "terminal") {
                await page.getByText("无法打开快速记录。 / Capture could not open.", { exact: true }).waitFor({ timeout: 6000 });
                assert.deepEqual(await page.evaluate(() => window.captureMessages), [{ type: "surface-failed", kind: "capture" }]);
                assert.deepEqual(catalogs, ["zh-CN"]);
                assert.equal(preferenceReads, 1);
                assert.deepEqual(errors, []);
                continue;
            }
            const body = page.getByRole("textbox", { name: expected === "en-US" ? "Body" : "正文", exact: true });
            await body.waitFor();
            assert.equal(await body.inputValue(), original);
            assert.equal(await page.locator("html").getAttribute("lang"), expected);
            assert.equal(await page.title(), expected === "en-US" ? "New capture" : "新增碎片");
            assert.deepEqual([...new Set(catalogs)], failEnglish ? ["en-US", "zh-CN"] : [expected]);
            assert.equal(skippedEnglish, !!failEnglish);

            if (failEnglish) {
                const issue = page.getByRole("status").filter({ hasText: "无法加载所选语言的界面文字" });
                await issue.waitFor();
                assert.match(await issue.textContent(), /重新打开此窗口/);
                assert.equal(await page.getByRole("button", { name: "重新读取已保存的语言" }).isVisible(), false);
                await page.locator(".interface-locale select").selectOption("en-US");
                await page.waitForFunction(() => !document.querySelector(".interface-locale select").disabled);
                if (failEnglish === "evaluation") assert.deepEqual(catalogs, ["en-US", "zh-CN"]);
                assert.equal(await page.locator("html").getAttribute("lang"), "zh-CN");
                assert.deepEqual(writes, []);
            }

            if (holdPreferences === "late" || holdPreferences === "retry") {
                await body.evaluate(element => { window.savedCaptureBody = element; });
                if (holdPreferences === "retry") {
                    const retry = page.getByRole("button", { name: "重新读取已保存的语言", exact: true });
                    await retry.waitFor({ timeout: 6000 });
                    assert.equal(preferenceReads, 1);
                    await retry.click();
                } else releasePreferences();
                const translated = page.getByRole("textbox", { name: "Body", exact: true });
                await translated.waitFor();
                assert.equal(preferenceReads, holdPreferences === "retry" ? 2 : 1);
                assert.equal(await translated.evaluate(element => element === window.savedCaptureBody), true);
                assert.equal(await translated.inputValue(), original);
                assert.deepEqual(catalogs, ["zh-CN", "en-US"]);
                assert.deepEqual(writes, []);
            }
            if (expected === "en-US") {
                holdChinese = true;
                await body.evaluate(element => {
                    element.focus();
                    element.setSelectionRange(2, 6, "backward");
                    window.savedCaptureBody = element;
                    const choice = document.querySelector(".interface-locale select");
                    choice.value = "zh-CN";
                    choice.dispatchEvent(new Event("change", { bubbles: true }));
                });
                await assertWait(() => chineseRequested);
                assert.equal(await page.locator("html").getAttribute("lang"), "en-US");
                assert.equal(await page.locator(".interface-locale select").inputValue(), "en-US");
                assert.deepEqual(writes, []);
                releaseChinese();
                const translated = page.getByRole("textbox", { name: "正文", exact: true });
                await translated.waitFor();
                assert.deepEqual(await translated.evaluate(element => ({
                    follows: element === window.savedCaptureBody && element === document.activeElement,
                    value: element.value, start: element.selectionStart, end: element.selectionEnd,
                    direction: element.selectionDirection,
                })), { follows: true, value: original, start: 2, end: 6, direction: "backward" });
                await assertWait(() => writes.length === 1);
                assert.deepEqual(writes, ["zh-CN"]);
            }
            assert.deepEqual(errors, []);
        } finally {
            releaseChinese();
            releasePreferences();
            await page.close();
        }
    }
    console.log("Capture starts with the selected catalog, recovers with Chinese, and translates the original focused input in place.");
} finally {
    await browser?.close();
    await vite.close();
}

async function assertWait(condition) {
    for (let attempt = 0; attempt < 100; attempt++) {
        if (condition()) return;
        await new Promise(resolve => setTimeout(resolve, 20));
    }
    assert.fail("Timed out waiting for fixture request");
}
