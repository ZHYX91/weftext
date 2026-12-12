// Exercise native output from a supplied CLI against the working-tree frontend.
import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { spawnServe, serveReady, stopServe } from "./_cli_serve.mjs";
import { createdDocument } from "./_creation_result.mjs";

export async function checkThemeProjection({ cli, out, browser, origin, checkPaper }) {
    const root = path.join(out, "library"), data = path.join(out, "state");
    const hash = bytes => createHash("sha256").update(bytes).digest("hex");
    const results = { cliHash: hash(await readFile(cli)), cases: [], expectedHttpStates: [], httpErrors: [], failedRequests: [] };
    const serve = async (args, run) => {
        const child = spawnServe(cli, ["--data-dir", data, ...args], { windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
        try {
            for (let i = 0; i < 300; ++i) {
                const ready = serveReady(child);
                if (ready) return await run(ready);
                if (child.exitCode !== null) break;
                await wait(100);
            }
            throw Error("Theme test could not start the owned service");
        } finally { await stopServe(child); }
    };
    const note = await serve([], async ({ base, token }) => {
        const api = async (route, body) => {
            const response = await fetch(base + "/api/" + route, {
                method: "POST", headers: { "Content-Type": "application/json", "X-Weftext-Token": token },
                body: JSON.stringify({ ...body, operationId: randomUUID() }),
            });
            assert.ok(response.ok, route + " " + response.status);
            return response.json();
        };
        await api("library/create", { path: root });
        const opened = createdDocument(await api("note/create", { root, parent: root, name: "Paper" }));
        const source = opened.source + '\n\n= 纸面标题\n\n正文测试\n\n#table(columns: 2, [苹果], [3])\n\n$frac(x, sqrt(y)) + alpha$\n\n#text(fill: rgb("#853515"))[作者色]\n';
        await api("save", { sessionId: opened.sessionId, baseId: opened.baseId, source });
        return { file: opened.path, source };
    });

    const access = randomBytes(32).toString("hex");
    const config = path.join(out, "hosted.json");
    await writeFile(config, JSON.stringify({
        deployment: "theme-test", bind: "127.0.0.1:0", root, adminTokenSha256: hash(randomBytes(32)),
        files: { paper: { path: "Paper/Paper.typ", title: "Paper", editable: true } },
        users: { reader: { enabled: true, tokenSha256: hash(access), grants: { paper: { read: true, write: true } } } },
    }));
    for (const hosted of [false, true]) {
        await serve(hosted ? ["--server-config", config] : ["--open", note.file, "--root", root], async ({ base, token }) => {
            const page = await browser.newPage({ colorScheme: "dark", viewport: { width: 1440, height: 1000 } });
            const errors = [];
            page.setDefaultTimeout(15000);
            page.on("pageerror", error => errors.push(error.message));
            // The fixture grants document read/write only. Hosted Office discovery
            // therefore returns the scoped unavailable response, never a bare 404.
            const expected = new WeakMap();
            page.on("response", response => {
                if (response.status() < 400) return;
                const request = response.request();
                const event = { hosted, method: request.method(), path: new URL(response.url()).pathname, status: response.status() };
                if (expected.has(request)) results.expectedHttpStates.push({ ...event, ...expected.get(request) });
                else results.httpErrors.push(event);
            });
            page.on("requestfailed", request => {
                results.failedRequests.push({
                    hosted, method: request.method(), path: new URL(request.url()).pathname,
                    reason: request.failure()?.errorText,
                });
            });
            // Keep Vite's private cache and forward only the owned API and font requests.
            await page.route(origin + "/{api,fonts}/**", async route => {
                const request = route.request();
                const url = new URL(request.url());
                try {
                    const response = await route.fetch({
                        url: base + url.pathname + url.search, maxRedirects: 0,
                        headers: { ...request.headers(), origin: base },
                    });
                    if (hosted && request.method() === "GET" && response.status() === 404
                        && request.url() === origin + "/api/hosted/office/legacy-capabilities") {
                        const error = (await response.json().catch(() => null))?.error;
                        if (error?.code === "unavailable" && error.explanation?.key === "error.api.hosted.contentUnavailable")
                            expected.set(request, { code: error.code, explanationKey: error.explanation.key });
                    }
                    await route.fulfill({ response });
                } catch {
                    errors.push("Proxy failed: " + request.method() + " " + url.pathname);
                    await route.abort().catch(() => {});
                }
            });
            if (hosted) {
                await page.goto(origin + "/hosted.html");
                await page.getByLabel("访问凭据", { exact: true }).fill(access);
                await page.getByRole("button", { name: "连接", exact: true }).click();
                await page.locator("#documents").getByRole("button", { name: "Paper", exact: true }).click();
            } else {
                await page.addInitScript(() => localStorage.setItem("weftext-view", "source"));
                await page.goto(origin + "/#token=" + token);
            }
            const paper = page.locator(hosted ? ".hosted-flow" : ".flow-document");
            await paper.waitFor({ state: "attached" });
            for (const mode of hosted ? ["V02 带样式源码", "V05 阅读", "V04 可视写作"] : ["源码", "阅读", "可视编辑"]) {
                const ribbon = page.locator(".workspace-ribbon");
                await ribbon.getByRole("tab", { name: "视图", exact: true }).click();
                await ribbon.getByRole("button", { name: mode, exact: true }).click();
                await paper.locator("math mi").first().waitFor();
                for (const [width, scheme] of [[1440, "dark"], [480, "dark"], [1440, "light"]]) {
                    await page.setViewportSize({ width, height: 1000 });
                    await page.emulateMedia({ colorScheme: scheme });
                    await page.waitForFunction(s => getComputedStyle(document.documentElement).colorScheme === s, scheme);
                    await page.evaluate(() => Promise.allSettled(document.getAnimations()
                        .filter(animation => animation instanceof CSSTransition)
                        .map(animation => animation.finished)));
                    const colors = await checkPaper(paper);
                    if (hosted && mode.startsWith("V04")) assert.ok(colors.hint0, "Missing writing hint");
                    results.cases.push({ hosted, mode, scheme, width, colors });
                    await page.screenshot({ path: path.join(out, "paper-" + results.cases.length + ".png") });
                }
            }
            await page.waitForLoadState("networkidle");
            await page.close();
            assert.deepEqual({ httpErrors: results.httpErrors, failedRequests: results.failedRequests, errors },
                { httpErrors: [], failedRequests: [], errors: [] });
        });
    }
    assert.equal(await readFile(note.file, "utf8"), note.source);
    return results;
}
