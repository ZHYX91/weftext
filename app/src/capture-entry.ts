import "./style.css";
import "./data-view.css";
import "./capture.css";
import { api } from "./api";
import { LocalCaptureWorkspace } from "./capture-workspace";
import { InterfaceLocaleControl, localLocalePreferences } from "./ui-locale-settings";
import { replaceUiChildren, setUiText, message, locale, prepareUiLocale, UiError } from "./ui-locale";
import { showCaptureError } from "./capture-recovery-view";
import { NativeSurface } from "./native-host";
const nativeSurface=window.chrome?.webview?new NativeSurface("capture"):undefined;
const host=document.getElementById("capture");
if(!host)throw new Error("Capture root is unavailable");

let retired = false;
window.addEventListener("pagehide", event => { if (!event.persisted) retired = true; });
const localeStartupBudgetMs = 1000;
const localePreferenceBudgetMs = 3000;
const startupFailure = "无法打开快速记录。 / Capture could not open.";

async function withinLocaleBudget<T>(load: Promise<T>, budget = localeStartupBudgetMs): Promise<T> {
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
        const deadline = new Promise<never>((_resolve, reject) => {
            timeout = setTimeout(() => reject(new Error("Capture language request timed out")), budget);
        });
        return await Promise.race([load, deadline]);
    } finally {
        clearTimeout(timeout);
    }
}

async function openCapture(root: HTMLElement): Promise<void> {
    const preferences = localLocalePreferences(api);
    const initial = preferences.read();
    let abandonSavedLanguage = false;
    try {
        const selected = await withinLocaleBudget(initial.then(async saved => {
            if (abandonSavedLanguage || retired) return;
            await prepareUiLocale(saved.preferences.uiLocale);
            return saved.preferences.uiLocale;
        }));
        if (selected) locale.set(selected);
    } catch {
        abandonSavedLanguage = true;
        if (retired) return;
        try { await withinLocaleBudget(prepareUiLocale("zh-CN")); }
        catch {
            if (!retired) {
                root.textContent = startupFailure;
                nativeSurface?.reportFailed();
            }
            return;
        }
    }
    if (retired) return;

    const query = new URLSearchParams(location.search), draftId = query.get("draftId") ?? undefined;
    if ([...query.keys()].some(key => key !== "draftId") || draftId && !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(draftId))
        throw new UiError(message("capture.surfaceAddressInvalid"));

    let readInitial = true;
    const language = new InterfaceLocaleControl({
        ...preferences,
        read: () => {
            if (!readInitial) return withinLocaleBudget(preferences.read(), localePreferenceBudgetMs);
            readInitial = false;
            return withinLocaleBudget(initial, localePreferenceBudgetMs);
        },
    }, () => nativeSurface?.confirmLocale(),
    value => withinLocaleBudget(prepareUiLocale(value), localePreferenceBudgetMs));
    root.before(language.element);
    const title = document.querySelector("title");
    if (title) setUiText(title, message("capture.title"));
    const updateLanguage = () => { document.documentElement.lang = locale.current; };
    updateLanguage();
    const releaseLanguage = locale.subscribe(updateLanguage);
    const workspace = new LocalCaptureWorkspace(root, { request: api, options: { draftId, pointerStorage: localStorage } }, nativeSurface);
    window.addEventListener("pagehide", event => {
        if (event.persisted) return;
        language.dispose();
        releaseLanguage();
        workspace.dispose();
    });
    await workspace.open();
}

void openCapture(host).catch(error => {
    if (retired) return;
    nativeSurface?.reportFailed();
    try {
        const summary = document.createElement("p"), details = document.createElement("div");
        summary.setAttribute("role", "alert");
        showCaptureError(summary, details, error);
        replaceUiChildren(host, summary, details);
    }
    catch { host.textContent = startupFailure; }
});
