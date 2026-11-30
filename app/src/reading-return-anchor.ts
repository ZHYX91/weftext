import type { ChangeDesc } from "@codemirror/state";

/** A unique, exact main-source text run and its position in the reading viewport. */
export interface ReadingReturnAnchor {
    from: number;
    to: number;
    text: string;
    top: number;
    /** Explicit edit of this run may follow a local replacement in the same draft. */
    editing?: boolean;
}

/**
 * Follow edits before or after the run without guessing where deleted, rewritten
 * or copied text went. Boundary insertions belong outside the original run.
 */
export function mapReadingReturnAnchor(anchor: ReadingReturnAnchor, changes: ChangeDesc, source: string): ReadingReturnAnchor | null {
    if (anchor.from < 0 || anchor.from >= anchor.to || anchor.to > changes.length || source.length !== changes.newLength)
        return null;
    let touched = false, crossed = false;
    changes.iterChangedRanges((from, to) => {
        if (from === to ? anchor.from < from && from < anchor.to : from < anchor.to && anchor.from < to) {
            touched = true;
            if (from < anchor.from || to > anchor.to || from === 0 && to === changes.length) crossed = true;
        }
    }, true);
    if (touched && (!anchor.editing || crossed)) return null;
    const from = changes.mapPos(anchor.from, touched ? -1 : 1), to = changes.mapPos(anchor.to, touched ? 1 : -1);
    const text = source.slice(from, to);
    if (from >= to || (!touched && text !== anchor.text) || (touched && /[\r\n]/u.test(text))) return null;
    return { ...anchor, text, from, to };
}
