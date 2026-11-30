import { historySourceDiff } from "./history-state";

export type ReviewPart =
    | { kind: "context"; text: string }
    | { kind: "change"; before: string; after: string };

/** Adjacent insertions and deletions form one decision. Context remains byte-for-byte intact. */
export function reviewParts(before: string, after: string): ReviewPart[] {
    const result: ReviewPart[] = [];
    for (const part of historySourceDiff(before, after)) {
        if (part.kind === "same") {
            result.push({ kind: "context", text: part.text });
            continue;
        }
        let change = result.at(-1);
        if (change?.kind !== "change") {
            change = { kind: "change", before: "", after: "" };
            result.push(change);
        }
        if (part.kind === "added") change.after += part.text;
        else change.before += part.text;
    }
    return result;
}

export function composeReview(parts: readonly ReviewPart[], useAfter: ReadonlySet<number>): string {
    return parts.map((part, index) => part.kind === "context" ? part.text : useAfter.has(index) ? part.after : part.before).join("");
}
