import { encodeLiteral } from "./session";
import type { MediaRectangle } from "./media-selection";

export interface PdfTextRange { from: number; to: number }
export interface PdfCitationLocation { pageIndex: number; rectangle?: MediaRectangle; textRange?: PdfTextRange }

export function matchesPdfCitationText(location: PdfCitationLocation | null, pageIndex: number, textRange: PdfTextRange): boolean {
    return location?.pageIndex === pageIndex && location.textRange?.from === textRange.from && location.textRange.to === textRange.to;
}

export interface PdfEvidence {
    resource: string;
    revision: string;
    pageIndex: number;
    label: string;
    rectangle?: MediaRectangle;
    textRange?: PdfTextRange;
    excerpt?: string;
}

/** Quote the selected bytes as content. Link analysis continues to see an ordinary native link. */
export function pdfCitation(input: PdfEvidence): string {
    const fragment = ["page=" + (input.pageIndex + 1), "rev=" + encodeURIComponent(input.revision)];
    if (input.textRange) fragment.push("text=" + input.textRange.from + "," + input.textRange.to);
    else if (input.rectangle) {
        const r = input.rectangle;
        fragment.push("rect=" + [r.x, r.y, r.rectWidth, r.rectHeight].join(","));
    }
    const address = input.resource + "#" + fragment.join("&");
    const link = "#link(" + JSON.stringify(address) + ")[" + encodeLiteral(input.label) + "]";
    return input.excerpt ? "#quote[" + encodeLiteral(input.excerpt) + "] " + link : link;
}
