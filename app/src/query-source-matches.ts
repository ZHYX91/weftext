import { action, ui } from "./native-value-form";
import { errorUiText, message, UiError, type UiText } from "./ui-locale";

interface HitSet {
    sourceHash: string;
    limited: boolean;
    hits: { from: number; to: number; prefix: string; suffix: string }[];
}

/** Load exact excerpts only when requested. Detached result cards cannot install delayed reads. */
export function querySourceMatches(needle: string, load: () => Promise<HitSet>,
    open: (base: string, from: number, to: number) => Promise<void>, report: (text: UiText) => void): HTMLElement {
    const details = ui("details", "query-source-matches");
    details.append(ui("summary", "", message("queryHit.open")));
    const results = ui("div");
    details.append(results);
    let pending = false, loaded = false;
    details.ontoggle = async () => {
        if (!details.open || pending || loaded) return;
        pending = true;
        try {
            const data = await load();
            if (!details.isConnected) return;
            if (!Array.isArray(data.hits) || data.hits.length > 12 || typeof data.sourceHash !== "string" || !data.sourceHash)
                throw new UiError(message("error.invalidResponse"));
            for (const hit of data.hits) {
                if (!Number.isSafeInteger(hit.from) || hit.from < 0 || hit.to !== hit.from + needle.length || typeof hit.prefix !== "string" || typeof hit.suffix !== "string")
                    throw new UiError(message("error.invalidResponse"));
            }
            for (const hit of data.hits) {
                const row = action("", async () => {
                    try { await open(data.sourceHash, hit.from, hit.to); }
                    catch (e) { report(e instanceof Error ? errorUiText(e) : message("error.invalidResponse")); }
                }, "query-source-hit");
                row.append(document.createTextNode(hit.prefix), ui("mark", "", needle), document.createTextNode(hit.suffix));
                results.append(row);
            }
            if (!data.hits.length) results.append(ui("p", "data-help", message("queryHit.empty")));
            if (data.limited) results.append(ui("p", "data-help", message("queryHit.limited")));
            loaded = true;
        } catch (e) {
            if (details.isConnected) report(e instanceof Error ? errorUiText(e) : message("error.invalidResponse"));
        } finally { pending = false; }
    };
    return details;
}
