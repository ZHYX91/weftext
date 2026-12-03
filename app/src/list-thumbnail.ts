import { uiDisplayParameter } from "./ui-locale";
import { message as uiMessage, displayMessage, setUiText, setUiAttr, setUiValidity, uiTextNode, uiTextValue, errorUiText, UiError, type UiText } from "./ui-locale";
import { decodeThumbnailResponse, type ThumbnailResponse, type ThumbnailSourceBasis } from "./media-wire";
import { descriptionUiText } from "./ui-diagnostics";
export type ThumbnailState = "absent" | "building" | "ready" | "failed" | "unsupported" | "unavailable";
/** The server never reports client building/failed states. */
export type ListPreview = ThumbnailResponse;
interface ThumbnailDisplay {
    state: ThumbnailState;
    message?: UiText;
}
const labels: Record<ThumbnailState, UiText> = { absent: uiMessage("thumbnail.absent"), building: uiMessage("thumbnail.building"), ready: uiMessage("thumbnail.ready"), failed: uiMessage("thumbnail.failed"), unsupported: uiMessage("thumbnail.unsupported"), unavailable: uiMessage("thumbnail.unavailable") };
export function thumbnailStatus(preview: ThumbnailDisplay): UiText {
    if (!(preview.state in labels))
        throw new UiError(uiMessage("thumbnail.unknownState"));
    return () => uiTextValue(labels[preview.state]) + (preview.message ? `：${uiTextValue(preview.message)}` : "");
}
export interface ListThumbnailHost {
    resolve(): Promise<{ sourceBasis: ThumbnailSourceBasis; response: unknown }>;
    read(preview: Extract<ThumbnailResponse, { state: "ready" }>): Promise<Blob>;
    viewport?: HTMLElement;
}
/** Each visible row loads independently. Disposal clears pixels and suppresses
 * late completions; neither focus nor editor/session state is touched. */
export function mountListThumbnail(container: HTMLElement, host: ListThumbnailHost): {
    dispose(): void;
} {
    let disposed = false, started = false;
    let renderer: {
        dispose(): void;
    } | undefined;
    const status = document.createElement("p");
    status.className = "query-preview-state";
    setUiText(status, uiMessage("thumbnail.waitingVisible"));
    container.dataset.previewState = "building";
    container.replaceChildren(status);
    const state = (preview: ThumbnailDisplay) => { container.dataset.previewState = preview.state; setUiText(status, thumbnailStatus(preview)); };
    const build = async () => {
        if (disposed || started || !container.isConnected)
            return;
        started = true;
        state({ state: "building" });
        try {
            const { response, sourceBasis } = await host.resolve();
            const preview = decodeThumbnailResponse(response, sourceBasis);
            if (disposed || !container.isConnected)
                return;
            if (preview.state !== "ready") {
                state({ state: preview.state, message: descriptionUiText(preview) });
                return;
            }
            const descriptor = preview.descriptor;
            const media = await import("./media-viewer");
            if (disposed || !container.isConnected)
                return;
            const pixels = document.createElement("div");
            pixels.className = "query-thumbnail-pixels";
            container.replaceChildren(pixels, status);
            state({ state: "building" });
            renderer = media.renderQueryThumbnail(pixels, descriptor, () => host.read(preview), outcome => {
                if (!disposed)
                    state({ state: outcome, message: outcome === "ready" ? displayMessage("thumbnail.exactResourceVersion", { p0: uiDisplayParameter(descriptor.revision) }) : uiMessage("thumbnail.decodeIncomplete") });
            });
        }
        catch (error) {
            if (!disposed && container.isConnected)
                state({ state: "failed", message: errorUiText(error) });
        }
    };
    const observer = typeof IntersectionObserver === "undefined" ? undefined : new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) {
            observer!.disconnect();
            void build();
        }
    }, { root: host.viewport ?? null, rootMargin: "120px" });
    if (observer)
        observer.observe(container);
    else
        queueMicrotask(() => { void build(); });
    return { dispose() { disposed = true; observer?.disconnect(); renderer?.dispose(); container.replaceChildren(); } };
}
