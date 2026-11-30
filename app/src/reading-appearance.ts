import { message, setUiAttr, setUiText, type UiText } from "./ui-locale";
import "./reading-appearance.css";

const storageKey = "weftext-reading-appearance";
const limits = {
    size: { min: 14, max: 26, step: 1, initial: 16, unit: "px" },
    width: { min: 40, max: 100, step: 2, initial: 76, unit: "ch" },
    leading: { min: 1.3, max: 2.4, step: .05, initial: 1.85, unit: "" },
} as const;
type Setting = keyof typeof limits;
type Preferences = Record<Setting, number>;
const settings = Object.keys(limits) as Setting[];

function read(): Preferences {
    let value: Partial<Preferences> = {};
    try { value = JSON.parse(localStorage.getItem(storageKey) ?? "{}") ?? {}; } catch { /* Personal settings are optional. */ }
    const result = {} as Preferences;
    for (const key of settings) {
        const n = value[key], { min, max, initial } = limits[key];
        result[key] = typeof n === "number" && Number.isFinite(n) ? Math.max(min, Math.min(n, max)) : initial;
    }
    return result;
}

export function readingAppearanceControls(): HTMLElement {
    const prefs = read(), details = document.createElement("details"), summary = document.createElement("summary");
    details.className = "reading-appearance-controls";
    setUiText(summary, message("reading.appearance"));
    details.append(summary);
    const group = document.createElement("div");
    details.append(group);
    const labels: Record<Setting, UiText> = { size: message("reading.fontSize"), width: message("reading.lineWidth"), leading: message("reading.lineHeight") };
    for (const key of settings) {
        const limit = limits[key], label = document.createElement("label"), title = document.createElement("span");
        const input = document.createElement("input"), output = document.createElement("output");
        input.type = "range"; input.min = String(limit.min); input.max = String(limit.max); input.step = String(limit.step);
        input.value = String(prefs[key]); setUiText(title, labels[key]); setUiAttr(input, "aria-label", labels[key]);
        const update = () => {
            const text = String(prefs[key]) + limit.unit;
            document.documentElement.style.setProperty("--reading-" + key, text);
            output.value = text; input.setAttribute("aria-valuetext", text);
        };
        update();
        input.oninput = () => {
            prefs[key] = input.valueAsNumber; update();
            try { localStorage.setItem(storageKey, JSON.stringify(prefs)); } catch { /* Still apply within the open view. */ }
        };
        label.append(title, input, output); group.append(label);
    }
    return details;
}
