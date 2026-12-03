import { getDocument, GlobalWorkerOptions } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

GlobalWorkerOptions.workerSrc = workerUrl;

export function openPdf(data: Uint8Array) {
    return getDocument({ data, useSystemFonts: false, disableAutoFetch: true, useWasm: false });
}
