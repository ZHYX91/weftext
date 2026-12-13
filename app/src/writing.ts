import { uiDisplayParameter } from "./ui-locale";
import { ApiError } from "./api-error";
import { message as uiMessage, displayMessage, setUiText, setUiAttr, setUiValidity, uiTextNode, uiTextValue, errorUiText, UiError, type UiText } from "./ui-locale";
import { applySourcePatches, sourceBoundary, type SourceEditorEvent, type SourcePatch, type SourceSelection } from "./editor";
import { encodeLiteral } from "./session";
import type { RenderNode } from "./types";
import { ChangeSet } from "@codemirror/state";
import { DocumentNotesInputTracker } from "./personal-input-text";
import type { AuthorInputSession } from "./author-input";
import { personalInputId, type PersonalText } from "./source-input-origin";
import { sourceByteOffsets } from "./source-offsets";
import { decodeErrorDescription, descriptionUiText, exactKeys, type ErrorDescription } from "./ui-diagnostics";
import { decodeNotesSourceMap } from "./document-notes";
import { decodeHeadingNumberingInspection } from "./numbering-panel";
/** Addresses are native-parser products scoped to one source, never saved IDs. */
export interface WritingRange {
    from: number;
    to: number;
    utf16From: number;
    utf16To: number;
    raw: string;
    writable: boolean;
}
export interface WritingLiteral {
    range: WritingRange;
    text: string;
    role: string;
    paragraphBreaks: WritingRange[];
    continuation?: WritingRange;
    preceding?: "autoLink" | "reference";
}
export interface WritingTableCell {
    row: number;
    column: number;
    rowspan: number;
    colspan: number;
    body: WritingRange;
    range: WritingRange;
    header: boolean;
}
export interface WritingTable {
    columns: number;
    rows: number;
    cells: WritingRange[];
    gridWritable: boolean;
    logicalCells: WritingTableCell[];
    topologyWritable: boolean;
    unavailableReason: ErrorDescription | null;
    headerRows: number;
    headerColumns: number;
}
export interface WritingStructure {
    kind: string;
    range: WritingRange;
    body: WritingRange | null;
    level: number | null;
    levelWritable: boolean;
    levelReason: ErrorDescription | null;
    label: string | null;
    language: string | null;
    runIn: boolean;
    table: WritingTable | null;
}
export interface WritingRole {
    status: string;
    text: string | null;
    range: WritingRange | null;
    construct: WritingRange | null;
    encoding: string | null;
}
export interface WritingMap {
    bodyBlocks: {
        kind: string;
        range: WritingRange;
        body: WritingRange;
    }[];
    sourceHash: string;
    syntaxValid: boolean;
    literalRegions: WritingLiteral[];
    structures: WritingStructure[];
    title: WritingRole;
    subtitle: WritingRole;
    bodyInsertion: WritingRange | null;
    unavailableReason: ErrorDescription | null;
    notes: import("./document-notes").NotesSourceMap;
    headingNumbering: import("./numbering-panel").HeadingNumberingInspection;
}
const invalidWritingWire = (): never => { throw new UiError(uiMessage("error.invalidResponse")); };
function writingRecord(value: unknown, fields: readonly string[], optional: readonly string[] = []): Record<string, unknown> {
    if (!value || typeof value !== "object" || Array.isArray(value) || !exactKeys(value as Record<string, unknown>, fields, optional)) return invalidWritingWire();
    return value as Record<string, unknown>;
}
function writingText(value: unknown): string { return typeof value === "string" ? value : invalidWritingWire(); }
function writingBoolean(value: unknown): boolean { return typeof value === "boolean" ? value : invalidWritingWire(); }
function writingInteger(value: unknown): number { return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : invalidWritingWire(); }
function writingList<T>(value: unknown, decode: (value: unknown) => T): T[] { return Array.isArray(value) ? value.map(decode) : invalidWritingWire(); }
function writingReason(value: unknown): ErrorDescription | null { return value === null ? null : decodeErrorDescription(value) ?? invalidWritingWire(); }
export function decodeWritingRange(value: unknown): WritingRange {
    const item = writingRecord(value, ["from", "to", "utf16From", "utf16To", "raw", "writable"]);
    const range = { from: writingInteger(item.from), to: writingInteger(item.to), utf16From: writingInteger(item.utf16From), utf16To: writingInteger(item.utf16To), raw: writingText(item.raw), writable: writingBoolean(item.writable) };
    return range.to >= range.from && range.utf16To >= range.utf16From ? range : invalidWritingWire();
}
export function decodeWritingTable(value: unknown): WritingTable {
    const item = writingRecord(value, ["columns", "rows", "cells", "gridWritable", "logicalCells", "topologyWritable", "unavailableReason", "headerRows", "headerColumns"]);
    return { columns: writingInteger(item.columns), rows: writingInteger(item.rows), cells: writingList(item.cells, decodeWritingRange), gridWritable: writingBoolean(item.gridWritable), logicalCells: writingList(item.logicalCells, value => {
        const cell = writingRecord(value, ["row", "column", "rowspan", "colspan", "body", "range", "header"]);
        return { row: writingInteger(cell.row), column: writingInteger(cell.column), rowspan: writingInteger(cell.rowspan), colspan: writingInteger(cell.colspan), body: decodeWritingRange(cell.body), range: decodeWritingRange(cell.range), header: writingBoolean(cell.header) };
    }), topologyWritable: writingBoolean(item.topologyWritable), unavailableReason: writingReason(item.unavailableReason), headerRows: writingInteger(item.headerRows), headerColumns: writingInteger(item.headerColumns) };
}
export function decodeWritingStructure(value: unknown): WritingStructure {
    const item = writingRecord(value, ["kind", "range", "body", "level", "levelWritable", "levelReason", "label", "language", "runIn", "table"]);
    return { kind: writingText(item.kind), range: decodeWritingRange(item.range), body: item.body === null ? null : decodeWritingRange(item.body), level: item.level === null ? null : writingInteger(item.level), levelWritable: writingBoolean(item.levelWritable), levelReason: writingReason(item.levelReason), label: item.label === null ? null : writingText(item.label), language: item.language === null ? null : writingText(item.language), runIn: writingBoolean(item.runIn), table: item.table === null ? null : decodeWritingTable(item.table) };
}
const writingMapFields = ["sourceHash", "syntaxValid", "literalRegions", "structures", "title", "subtitle", "bodyInsertion", "unavailableReason", "notes", "headingNumbering", "bodyBlocks"];
/** Both HTTP map endpoints add the observed draft serial to the native map. */
export function decodeEditorMapResponse(value: unknown, expectedSerial: number): WritingMap {
    const item = writingRecord(value, [...writingMapFields, "serial"]);
    if (writingInteger(item.serial) !== writingInteger(expectedSerial)) return invalidWritingWire();
    const map = { ...item }; delete map.serial;
    return decodeWritingMap(map);
}
/** Rebrand only the declared product fields; ranges, authored text and machine proof facts stay exact. */
export function decodeWritingMap(value: unknown): WritingMap {
    const item = writingRecord(value, writingMapFields);
    const role = (value: unknown): WritingRole => { const entry = writingRecord(value, ["status", "text", "range", "construct", "encoding"]); return { status: writingText(entry.status), text: entry.text === null ? null : writingText(entry.text), range: entry.range === null ? null : decodeWritingRange(entry.range), construct: entry.construct === null ? null : decodeWritingRange(entry.construct), encoding: entry.encoding === null ? null : writingText(entry.encoding) }; };
    const literalRegions = writingList(item.literalRegions, value => {
        const entry = writingRecord(value, ["range", "text", "role", "paragraphBreaks"], ["continuation", "preceding"]);
        const region: WritingLiteral = {
            range: decodeWritingRange(entry.range), text: writingText(entry.text),
            role: writingText(entry.role), paragraphBreaks: writingList(entry.paragraphBreaks, decodeWritingRange),
        };
        if ("continuation" in entry) region.continuation = decodeWritingRange(entry.continuation);
        if ("preceding" in entry) {
            if (entry.preceding !== "autoLink" && entry.preceding !== "reference") return invalidWritingWire();
            region.preceding = entry.preceding;
        }
        return region;
    });
    return { sourceHash: writingText(item.sourceHash), syntaxValid: writingBoolean(item.syntaxValid), literalRegions, structures: writingList(item.structures, decodeWritingStructure), title: role(item.title), subtitle: role(item.subtitle), bodyInsertion: item.bodyInsertion === null ? null : decodeWritingRange(item.bodyInsertion), unavailableReason: writingReason(item.unavailableReason), notes: decodeNotesSourceMap(item.notes), headingNumbering: decodeHeadingNumberingInspection(item.headingNumbering), bodyBlocks: writingList(item.bodyBlocks, value => { const block = writingRecord(value, ["kind", "range", "body"]); return { kind: writingText(block.kind), range: decodeWritingRange(block.range), body: decodeWritingRange(block.body) }; }) };
}
export type WritingBlock = {
    kind: "image";
    path: string;
    alt: string;
} | {
    kind: "paragraph" | "paragraphContinuation";
    text: string;
} | {
    kind: "heading";
    text: string;
    level: number;
} | {
    kind: "bulletList" | "numberedList";
    items: string[];
} | {
    kind: "termList";
    items: {
        term: string;
        description: string;
    }[];
} | {
    kind: "math";
    text: string;
    display: boolean;
} | {
    kind: "table";
    columns: number;
    cells: string[];
} | {
    kind: "clipboardTable";
    rows: number;
    columns: number;
    cells: {
        row: number;
        column: number;
        rowspan: number;
        colspan: number;
        text: string;
        header: boolean;
    }[];
} | {
    kind: "link";
    target: string;
    text: string;
} | {
    kind: "raw";
    text: string;
    language?: string | null;
    block: boolean;
};
export type TableAction = {
    kind: "insertRow" | "removeRow" | "insertColumn" | "removeColumn";
    index: number;
} | {
    kind: "moveRow" | "moveColumn";
    from: number;
    to: number;
} | {
    kind: "paste";
    row: number;
    column: number;
    text: string;
} | {
    kind: "clearRange" | "merge";
    top: number;
    left: number;
    bottom: number;
    right: number;
} | {
    kind: "split";
    row: number;
    column: number;
} | {
    kind: "setHeader";
    rows: number;
    columns: number;
} | {
    kind: "transpose";
} | {
    kind: "pasteRange";
    row: number;
    column: number;
    text: string;
    expand: boolean;
} | {
    kind: "pasteCells";
    row: number;
    column: number;
    rows: number;
    columns: number;
    cells: {
        row: number;
        column: number;
        rowspan: number;
        colspan: number;
        text: string;
        header: boolean;
    }[];
    expand: boolean;
};
export type WritingIntent = {
    kind: "convertBodyBlock";
    range: WritingRange;
    target: string;
    level?: number;
} | {
    kind: "moveBodyBlock";
    range: WritingRange;
    direction: "up" | "down";
} | {
    kind: "moveSection";
    range: WritingRange;
    direction: "up" | "down";
    neighbor?: WritingRange;
} | import("./document-notes").DocumentNotesIntent | {
    kind: "headingNumbering";
    action: import("./numbering-panel").HeadingNumberingIntent;
} | {
    kind: "replaceLiteral";
    range: WritingRange;
    text: string;
} | {
    kind: "insertBlock";
    at: number;
    block: WritingBlock;
} | {
    kind: "setHeadingLevel";
    range: WritingRange;
    level: number;
} | {
    kind: "setTitle" | "setSubtitle";
    text: string | null;
} | {
    kind: "setRunIn";
    range: WritingRange;
    enabled: boolean;
} | {
    kind: "extractReference";
    range: WritingRange;
    section: boolean;
    target: string;
    title: string;
} | {
    kind: "setLink";
    range: WritingRange;
    target: string;
    text?: string;
} | {
    kind: "setInline";
    range: WritingRange;
    format: "strong" | "emph" | "strike";
} | {
    kind: "replaceMath";
    range: WritingRange;
    text: string;
    display: boolean;
} | {
    kind: "replaceRaw";
    range: WritingRange;
    text: string;
    language: string | null;
    block: boolean;
} | {
    kind: "setTableCell";
    range: WritingRange;
    text: string;
} | {
    kind: "tableEdit";
    range: WritingRange;
    action: TableAction;
} | {
    kind: "listEdit";
    range: WritingRange;
    action: {
        kind: "split";
        at: number;
    } | {
        kind: "indent" | "outdent";
    };
};
export interface WritingBasis {
    sessionId: string;
    source: string;
    serial: number;
}
export interface WritingSnapshot extends WritingBasis {
    generation: number;
}
export interface WritingSurfaceLease {
    basis(): WritingSnapshot;
    active(): boolean;
}
export interface WritingRequest extends WritingBasis {
    sourceHash: string;
    intent: WritingIntent;
}
export interface NativeWritingPatch {
    from: number;
    to: number;
    utf16From: number;
    utf16To: number;
    expected: string;
    insert: string;
}
export interface WritingResult {
    source: string;
    sourceHash: string;
    patches: NativeWritingPatch[];
    selection: SourceSelection;
    map: WritingMap;
}
export interface WritingTransition {
    before: WritingSnapshot;
    after: WritingSnapshot;
    patches: readonly SourcePatch[];
    map: WritingMap;
}
export interface WritingBuffer {
    readonly source: string;
    readonly generation: number;
    readonly selection: SourceSelection;
    readonly composing: boolean;
    applyPatches(source: string, patches: readonly SourcePatch[], selection?: SourceSelection, userEvent?: string, isolated?: boolean, personalText?: PersonalText): void;
    observe(listener: (event: SourceEditorEvent) => void): () => void;
    select(from: number, to: number, focus?: boolean): void;
    undo(): void;
    redo(): void;
}
export interface WritingState {
    pending: boolean;
    busy: boolean;
    composing: boolean;
    error: UiText | null;
    mapCurrent: boolean;
}
export interface WritingHost {
    captureFocus?(): () => boolean;
    authorInputs?(): AuthorInputSession | undefined;
    actionAvailable?(): boolean;
    refreshMap?(basis: WritingBasis): Promise<WritingMap>;
    editor: WritingBuffer;
    basis(): WritingBasis;
    editable(): boolean;
    request(request: WritingRequest): Promise<WritingResult>;
    onState?(state: WritingState): void;
    onError?(error: Error): void;
    onPendingSource?(source: string): void;
    /** Pure author-entered text, excluding the initial protected literal value. */
    onPersonalInput?(id: string, text: string, revision: number): void;
    onApplied?(result: WritingResult): void;
    debounceMs?: number;
}
interface MapBasis extends WritingBasis {
    generation: number;
    map: WritingMap;
}
interface LiteralCommit {
    text: string;
    selection: SourceSelection;
    personalText?: PersonalText;
    composition: boolean;
}
interface LiteralInput {
    basis: MapBasis;
    region: WritingLiteral;
    text: string;
    acceptedText: string;
    selection: SourceSelection;
    composing: { initialText: string } | null;
    commits: LiteralCommit[];
    input?: HTMLTextAreaElement;
    /** The old append field still displays only the tail until repaint. */
    inputOffset?: number;
    failure: Error | null;
    append: boolean;
    personalText?: PersonalText;
    acknowledgePersonal?(submitted: PersonalText): void;
    /** Checkpoint proposal only; it never becomes a rich-edit capability. */
    recoveryOnly?: {
        basis: MapBasis;
        range: WritingRange;
        gaps?: { prefix: string; suffix: string };
    };
}
function pendingLiteral(input: LiteralInput): boolean {
    return input.commits.length > 0 || input.text !== input.acceptedText;
}
function retryQueuedInput(error: unknown, input: LiteralInput): boolean {
    if (error instanceof ApiError) {
        const status = error.httpStatus;
        // A missing or unreadable receipt is not a rejection of the text.
        if (status === 408 || status === 429 || (status !== undefined && status >= 500)) return true;
        return status !== 400 && status !== 413 && status !== 422 &&
            error.code !== "unsupported_edit" && error.code !== "invalid_request";
    }
    // A fetch failure may arrive without a structured API response.
    return !(error instanceof UiError) && input.commits.some(item => item.composition);
}
function queueLiteralCommit(input: LiteralInput, composition: boolean): void {
    if (!input.recoveryOnly && input.text !== (input.commits.at(-1)?.text ?? input.acceptedText))
        input.commits.push({ text: input.text, selection: { ...input.selection }, personalText: input.personalText, composition });
}
function hasCompositionInput(input: LiteralInput): boolean {
    return input.commits.some(item => item.composition)
        || !!input.composing && input.text !== input.composing.initialText;
}
interface InputBinding {
    input: HTMLTextAreaElement;
    region: WritingLiteral;
    append: boolean;
    prefix?: string;
    suffix?: string;
    valid: boolean;
    handoff?: Promise<void>;
}
function bodyInsertionLiteral(range: WritingRange): WritingLiteral {
    return { range, text: "", role: "bodyInsertion", paragraphBreaks: [] };
}
function matchesLiteral(region: WritingLiteral, candidate: WritingLiteral): boolean {
    return candidate.range.writable && candidate.role === region.role && candidate.text === region.text
        && candidate.range.from === region.range.from && candidate.range.to === region.range.to
        && candidate.range.utf16From === region.range.utf16From && candidate.range.utf16To === region.range.utf16To
        && candidate.range.raw === region.range.raw;
}
export function utf8Offset(source: string, utf16: number): number { return new TextEncoder().encode(source.slice(0, utf16)).length; }
/** Match Typst's markup lexer for emphasis inside a word. */
function insideWord(before: string, after: string): boolean {
    const word = (ch: string | undefined) => !!ch && /[\p{Alphabetic}\p{N}]/u.test(ch)
        && !/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(ch);
    return word(/.$/u.exec(before)?.[0]) && word(/^./u.exec(after)?.[0]);
}
function emphasisSeparator(body: string, after: string): string {
    return /^[*_]/.test(after) && insideWord(body, after.slice(1)) ? "/**/" : "";
}
/** Match body_block_insertion on both sides, including a trailing endnotes call. */
function bodyGaps(source: string, at: number, continuation = false, text = "") {
    if (continuation)
        return { prefix: "", suffix: emphasisSeparator(text, source.slice(at)) };
    const newline = source.includes("\r\n") ? "\r\n" : "\n";
    const gap = (start: number, step: number) => {
        if (start < 0 || start >= source.length) return "";
        let missing = 2;
        for (let i = start; missing && i >= 0 && i < source.length; i += step) {
            if (source[i] === "\r") continue;
            if (source[i] !== "\n") break;
            missing--;
        }
        return newline.repeat(missing);
    };
    const after = source.slice(at);
    return { prefix: gap(at - 1, -1), suffix: after === "\n" || after === "\r\n" ? "" : gap(at, 1) };
}
function paragraphText(raw: string): string {
    return /^(?:\r?\n){2,}$/.test(raw) ? raw.replaceAll("\r\n", "\n") : "\n\n";
}
// The native body map displays an interior soft break as one space.
// Its UTF-16 width is unchanged, including for a still-live textarea.
function bodyText(text: string): string {
    return text.replace(/(?<!\n)\n(?!\n)/g, " ");
}
/** Only exterior line endings can retire from the body. A single interior
 * line ending is a soft space. Both facts must match the actual native run. */
function survivingBody(result: WritingResult, from: number, end: number, text: string) {
    const matches = result.map.literalRegions.filter(region => {
        if (!region.range.writable || region.role !== "body" || region.range.utf16From < from || region.range.utf16To > end)
            return false;
        const left = result.source.slice(from, region.range.utf16From).replaceAll("\r\n", "\n");
        const right = result.source.slice(region.range.utf16To, end).replaceAll("\r\n", "\n");
        return /^\n*$/.test(left) && /^\n*$/.test(right) && text.startsWith(left) && text.endsWith(right)
            && region.text === bodyText(text.slice(left.length, text.length - right.length));
    });
    if (matches.length !== 1) return;
    const region = matches[0];
    return { region, leading: result.source.slice(from, region.range.utf16From).replaceAll("\r\n", "\n").length };
}
function canContinue(region: WritingLiteral, source: string, at: number): boolean {
    const gap = region.continuation;
    return region.role === "body" && region.range.writable && !!gap?.writable
        && gap.utf16From <= at && at <= gap.utf16To && exactWritingRange(source, gap)
        && exactWritingRange(source, region.range)
        && /^(?:\r?\n){2,}$/.test(source.slice(region.range.utf16To, at));
}
/** Follow the certified separator even when original whitespace or
 * indentation remains to the right. Leading blank lines have no previous
 * literal: anchor those to the following root block as before. */
function paragraphAnchor(map: WritingMap, source: string, at: number): WritingLiteral | undefined {
    const previous = map.literalRegions.find(region => canContinue(region, source, at));
    if (previous) return previous;
    if (at && !/(?:\r?\n){2}$/.test(source.slice(0, at))) return;
    for (const block of map.bodyBlocks) {
        const start = block.range.utf16From;
        if (start >= at && /^(?:\r?\n)+$/.test(source.slice(at, start)))
            return map.literalRegions.find(region => region.range.writable && region.range.from === block.body.from);
    }
}
/** A new paragraph can join a body on either side. Require the exact
 * original body, inserted bytes and native paragraph boundary. */
function joinedBody(basis: MapBasis, at: number, submitted: string, patches: SourcePatch[], map: WritingMap, continuation: boolean) {
    const patch = patches[0];
    if (!submitted || patches.length !== 1 || patch.from !== at || patch.to !== at)
        return;
    const gaps = bodyGaps(basis.source, at, continuation, submitted);
    if (patch.insert !== gaps.prefix + encodeWritingLiteral(submitted) + gaps.suffix)
        return;
    const start = at + gaps.prefix.length, end = at + patch.insert.length - gaps.suffix.length;
    // A pasted exterior break either extends the native separator beside
    // an existing paragraph, or lies outside the surviving visible run.
    const first = start + /^\n*/.exec(submitted)![0].length;
    const last = end - /\n*$/.exec(submitted)![0].length;
    if (first >= last) return;
    const original = (from: number, to: number) => {
        const matches = basis.map.literalRegions.filter(old => old.role === "body" && old.range.writable
            && old.range.utf16From === from && old.range.utf16To === to);
        return matches.length === 1 && exactWritingRange(basis.source, matches[0].range) ? matches[0] : undefined;
    };
    const matches = map.literalRegions.filter(region => region.role === "body" && region.range.writable
        && region.range.utf16From <= first && region.range.utf16To >= last);
    if (matches.length !== 1) return;
    const region = matches[0];
    let prefix = "", suffix = "";
    if (region.range.utf16From < start) {
        const gap = region.paragraphBreaks.find(range => range.utf16To === first && range.utf16From <= at);
        const previous = gap && original(region.range.utf16From, gap.utf16From);
        if (!previous) return;
        prefix = previous.text + paragraphText(gap.raw.slice(0, start - gap.utf16From));
    }
    if (region.range.utf16To > end) {
        const gap = region.paragraphBreaks.find(range => range.utf16From === last && range.utf16To >= at + patch.insert.length);
        const following = gap && original(gap.utf16To - patch.insert.length, region.range.utf16To - patch.insert.length);
        if (!following) return;
        suffix = paragraphText(gap.raw.slice(end - gap.utf16From)) + following.text;
    }
    const leading = Math.max(0, region.range.utf16From - start);
    const trailing = Math.max(0, end - region.range.utf16To);
    const visible = prefix + submitted.slice(leading, submitted.length - trailing) + suffix;
    return region.text === bodyText(visible) ? { region, prefix, suffix, leading, trailing } : undefined;
}
function offsetSelection(selection: SourceSelection, by: number): SourceSelection {
    return { from: selection.from + by, to: selection.to + by };
}
function rebaseAppendedInput(active: LiteralInput, prefix: string, suffix: string): void {
    // Only rebase draft coordinates. Preserve the live IME value and the
    // personal input tracker, which must never acquire the original text.
    active.text = prefix + active.text + suffix;
    active.selection = offsetSelection(active.selection, prefix.length);
    active.inputOffset = prefix.length;
    for (const commit of active.commits) {
        commit.text = prefix + commit.text + suffix;
        commit.selection = offsetSelection(commit.selection, prefix.length);
    }
    if (active.composing) active.composing.initialText = prefix + active.composing.initialText + suffix;
}
/** Mirrors the native literal codec, including periods at numbered-list starts. */
export function encodeWritingLiteral(text: string): string {
    let encoded = "";
    for (const character of text) {
        const point = character.codePointAt(0)!;
        if (character === " " || character === "\t" || (point < 32 || point >= 0x7f && point <= 0x9f) && character !== "\n" && character !== "\r")
            encoded += `\\u{${point.toString(16)}}`;
        else
            encoded += encodeLiteral(character).replace(/\./g, "\\.");
    }
    return encoded;
}
/** Table-cell newlines are visible hard breaks, rather than native soft wraps. */
export function encodeWritingTableLiteral(text: string): string { return text.replace(/\r\n|\r/g, "\n").split("\n").map(encodeWritingLiteral).join("\\\n"); }
/** Map a native literal caret without guessing shorthand or generated strings. */
export function literalSourceOffset(raw: string, text: string, index: number): number | null {
    if (!Number.isSafeInteger(index) || index < 0 || index > text.length || !sourceBoundary(text, index))
        return null;
    if (raw === text)
        return index;
    return literalStops(raw, text)?.get(index) ?? null;
}
export function literalTextOffset(raw: string, text: string, index: number): number | null {
    if (!Number.isSafeInteger(index) || index < 0 || index > raw.length || !sourceBoundary(raw, index))
        return null;
    if (raw === text)
        return index;
    const stops = literalStops(raw, text);
    if (!stops)
        return null;
    for (const [textAt, sourceAt] of stops)
        if (sourceAt === index)
            return textAt;
    return null;
}
function literalStops(raw: string, text: string, recovery = false, tableCell = false): Map<number, number> | null {
    let at = 0, decoded = "";
    const stops = new Map<number, number>([[0, 0]]);
    while (at < raw.length) {
        let value: string;
        if (raw[at] === "\\") {
            const unicode = /^\\u\{([a-fA-F0-9]{1,6})\}/.exec(raw.slice(at));
            if (text[decoded.length] === "\n" && /[\t \r\n]/.test(raw[at + 1])) {
                // In a cell a hard break and its following Space are one
                // visible newline. Keep the original CRLF and indentation.
                const trivia = /^[\t \r\n]+/.exec(raw.slice(at + 1))![0];
                value = "\n";
                at += 1 + ((trivia.match(/\n/g)?.length ?? 0) < 2 ? trivia.length : 0);
            }
            else if (unicode) {
                const point = Number.parseInt(unicode[1], 16);
                if (point > 0x10ffff || point >= 0xd800 && point <= 0xdfff)
                    return null;
                value = String.fromCodePoint(point);
                at += unicode[0].length;
            }
            else {
                const next = raw.codePointAt(at + 1);
                if (next == null)
                    return null;
                value = String.fromCodePoint(next);
                at += 1 + value.length;
            }
        }
        else if (recovery && raw[at] !== text[decoded.length] && /[-.~]/.test(raw[at])) {
            // Recovery only needs token boundaries. Do not infer selectable
            // stops inside a shorthand in a live visual control.
            const spelling = shorthandSource.get(text[decoded.length]);
            if (!spelling || !raw.startsWith(spelling, at)) return null;
            value = text[decoded.length];
            at += spelling.length;
        }
        else if (/\s/.test(raw[at])) {
            const whitespace = /^[\t \r\n]+/.exec(raw.slice(at));
            if (!whitespace) {
                value = raw[at++];
            }
            else {
                const rawSpace = whitespace[0], remainder = text.slice(decoded.length);
                const lines = paragraphText(rawSpace);
                if (!tableCell && (recovery || lines.length > 2) && /^(?:\r?\n){2,}$/.test(rawSpace) && remainder.startsWith(lines)) {
                    let line = decoded.length;
                    for (const match of rawSpace.matchAll(/\n/g)) stops.set(++line, at + match.index + 1);
                    value = lines;
                } else value = remainder.startsWith(rawSpace) ? rawSpace : (rawSpace.match(/\n/g)?.length ?? 0) >= 2 && remainder.startsWith("\n\n") ? "\n\n" : " ";
                at += rawSpace.length;
            }
        }
        else {
            value = String.fromCodePoint(raw.codePointAt(at)!);
            at += value.length;
        }
        decoded += value;
        stops.set(decoded.length, at);
    }
    return decoded === text ? stops : null;
}
const shorthandSource = new Map([["…", "..."], ["\u00a0", "~"], ["−", "-"], ["–", "--"], ["—", "---"], ["\u00ad", "-?"]]);
function expressionTail(before: string): "closed" | "identifier" | "number" | undefined {
    if (/[)\]}"]$/u.test(before)) return "closed";
    if (/[#.][\p{XID_Start}_][\p{XID_Continue}-]*$/u.test(before)) return "identifier";
    if (/#[+-]?\.?\d[A-Za-z0-9.+%-]*$/.test(before)) return "number";
}
function bracketTail(raw: string, start = 0): { close?: number; depth: number } {
    let depth = 0;
    for (let i = start; i < raw.length; i++) {
        if (raw[i] === "\\") i++;
        else if (raw[i] === "[") depth++;
        else if (raw[i] === "]" && !depth) return { close: i, depth };
        else if (raw[i] === "]") depth--;
    }
    return { depth };
}
/** A matching bracket can lie beyond a separate formatted run. Keep that
 * pair intact and use the same zero-width delimiter as the native writer. */
function protectCallTail(raw: string, text: string, old: string, before: string, after: string): string {
    const tail = expressionTail(before);
    if (!tail) return raw;
    const next = raw || after;
    const merges = tail === "identifier" && /^[\p{XID_Continue}-]/u.test(next)
        || tail === "number" && (/^[A-Za-z0-9%]/.test(next) || before.endsWith(".") && /^[.\p{XID_Start}_]/u.test(next));
    // Keep the authored spelling of a shorthand or an entire word intact.
    if (merges || !raw && emphasisSeparator(before, after)) return "/**/" + raw;
    if (raw.startsWith(";") || raw.startsWith("(") || raw.startsWith(".") && text.startsWith(".")) return "\\" + raw;
    const escaped = raw.startsWith("\\[");
    if (!text.startsWith("[") || !escaped && !raw.startsWith("[")) return raw;
    const start = escaped ? 2 : 1;
    const { close, depth } = bracketTail(raw, start);
    if (close != null) return (escaped ? "" : "\\") + raw.slice(0, close) + "\\" + raw.slice(close);
    return !escaped || bracketTail(old).depth > depth ? "/**/[" + raw.slice(start) : raw;
}
const emptyRawDelimiter = "``";
/** The parser identifies the preceding token. A URL can absorb even a
 * separator comment, whereas a bare reference stops at its first slash. */
function protectLinkTail(kind: NonNullable<WritingLiteral["preceding"]>, raw: string, text: string, before: string, after: string): string {
    const next = raw + after;
    if (kind === "reference")
        return /^(?:\[|[.:]*[\p{XID_Continue}-])/u.test(next) || !raw && emphasisSeparator(before, after) ? "/**/" + raw : raw;
    if (!/^[!,.:;?']*[A-Za-z0-9#$%&*+/=@_~[(-]/.test(next)) return raw;
    if (!text) return emptyRawDelimiter;
    if (raw.startsWith("[")) {
        const { close } = bracketTail(raw, 1);
        if (close == null) return emptyRawDelimiter + raw;
        raw = raw.slice(0, close) + "\\" + raw.slice(close);
    }
    const shorthand = shorthandSource.get(text[0]);
    const rest = raw.slice(shorthand && raw.startsWith(shorthand) ? shorthand.length : 1);
    const guard = /^(?:[*_]|-\p{N})/u.test(rest) ? "\\" : "";
    return "\\u{" + text.codePointAt(0)!.toString(16) + "}" + guard + rest;
}
/** Recovery mirrors literal_patch even after the native session has retired. */
export function literalRecoveryRaw(raw: string, before: string, after: string, tableCell = false, sourceBefore = "", sourceAfter = "", predecessor?: WritingLiteral["preceding"]): string {
    if (tableCell) after = after.replace(/\r\n?/g, "\n");
    if (before === after)
        return raw;
    let from = 0, oldTo = before.length, newTo = after.length;
    while (from < before.length && from < after.length && before[from] === after[from])
        from++;
    while (from > 0 && (!sourceBoundary(before, from) || !sourceBoundary(after, from)))
        from--;
    while (oldTo > from && newTo > from && before[oldTo - 1] === after[newTo - 1]) {
        oldTo--;
        newTo--;
    }
    while (oldTo < before.length && (!sourceBoundary(before, oldTo) || !sourceBoundary(after, newTo))) {
        oldTo++;
        newTo++;
    }
    const stops = raw === before && !tableCell ? undefined : literalStops(raw, before, true, tableCell);
    // A native table Parbreak is atomic. If only half changed, encode
    // both halves as hard breaks, as literal_patch does.
    if (tableCell && stops) {
        while (from && !stops.has(from)) from--;
        while (oldTo < before.length && !stops.has(oldTo)) { oldTo++; newTo++; }
    }
    const offset = (at: number) => stops === undefined ? at : stops?.get(at);
    const sourceFrom = offset(from);
    let sourceTo = offset(oldTo);
    const encode = tableCell ? encodeWritingTableLiteral : encodeWritingLiteral;
    const protect = (updated: string) => {
        updated = predecessor ? protectLinkTail(predecessor, updated, after, sourceBefore, sourceAfter)
            : protectCallTail(updated, after, raw, sourceBefore, sourceAfter);
        // A word on both sides of an emphasis delimiter turns it into
        // ordinary text. Keep each changed edge outside its neighbour.
        if (/[*_]$/.test(sourceBefore) && insideWord(sourceBefore.slice(0, -1), updated) && updated.codePointAt(0) !== raw.codePointAt(0))
            updated = updated.replace(/^./u, first => "\\u{" + first.codePointAt(0)!.toString(16) + "}");
        if (/.$/u.exec(updated)?.[0] !== /.$/u.exec(raw)?.[0]) updated += emphasisSeparator(updated, sourceAfter);
        return updated;
    };
    if (sourceFrom == null || sourceTo == null) return protect(encode(after));
    // A numbering token can consume the first of three dots. Preserve the
    // original choice of literal dot versus ellipsis across that boundary.
    const number = /^(-?\d+)?\.{3}/.exec(raw.slice(sourceTo));
    if (number && (number[1] || before[oldTo] === "." || /\d/.test(after[newTo - 1]))) {
        const count = (number[1]?.length ?? 0) + 1;
        oldTo += count;
        newTo += count;
        sourceTo = offset(oldTo);
        if (sourceTo == null) return protect(encode(after));
    }
    let left = raw.slice(0, sourceFrom), right = raw.slice(sourceTo);
    const insert = encode(after.slice(from, newTo));
    const preceding = insert || left, following = insert || right;
    const last = before[from - 1];
    // Match literal_patch when a retained shorthand would gain a dash
    // or lose the token boundary or numeric context of a minus sign.
    const rightMinus = before[oldTo] === "−" && right.startsWith("-") && !!preceding && !/\s$/.test(preceding);
    if (last === "–" && left.endsWith("--") && following.startsWith("-") && !rightMinus)
        left = left.slice(0, -2) + last;
    else if (last === "−" && left.endsWith("-") && !/^\p{N}/u.test(following))
        left = left.slice(0, -1) + last;
    else if (last === " " && /\s$/.test(left) && (!following || /^\s/.test(following) || tableCell && /^\\\s/.test(following))) {
        const start = offset(from - 1);
        if (start == null) return protect(encode(after));
        left = raw.slice(0, start) + "\\u{20}";
    } else if (from && offset(from - 1) === sourceFrom - 1 && (
        last === "/" && /^[/*]/.test(following)
        || last === "-" && /^[-?\p{N}]/u.test(following)
        || last === "." && (following.startsWith("..") || left.endsWith("..") && following.startsWith("."))
        || (last === "*" || last === "_") && !/^[a-zA-Z0-9]/.test(following)
        || (last === "@" || last === "<") && /^[-_\p{L}\p{N}]/u.test(following)
    )) left = left.slice(0, -1) + "\\" + last;
    if (rightMinus)
        right = "−" + right.slice(1);
    else if (before[oldTo] === " " && /^\s/.test(right)
        && (!preceding || /[\n\r]$/.test(preceding) || tableCell && !insert && last === "\n")) {
        const end = offset(oldTo + 1);
        if (end == null) return protect(encode(after));
        right = "\\u{20}" + raw.slice(end);
    } else if (/^[*_]/.test(right) && !/[a-zA-Z0-9]$/.test(preceding)
        || before[oldTo] === "-" && /^-\p{N}/u.test(right) && (!/[\p{L}\p{N}]$/u.test(preceding) || /\\[\p{L}\p{N}]$/u.test(preceding))) {
        right = "\\" + right;
    }
    // Only a marker at a new line start can turn literal text into a block.
    const separated = sourceBefore.endsWith("/**/") && expressionTail(sourceBefore.slice(0, -4));
    return protect(left + insert + right).replace(/^([ \t]*)(=+|[-+/]|\d+\.)(?=\s|$)/gm,
        (original: string, space: string, marker: string, at: number) => !at && separated ? original
            : space + (marker.endsWith(".") ? marker.slice(0, -1) + "\\." : "\\" + marker));
}
/** Textarea normalizes EOL; preserve original raw-code bytes outside the edit. */
export function textareaSourceDraft(source: string, text: string): string {
    const normalized = source.replace(/\r\n|\r/g, "\n");
    if (normalized === text)
        return source;
    let from = 0, oldTo = normalized.length, newTo = text.length;
    while (from < normalized.length && from < text.length && normalized[from] === text[from])
        from++;
    while (from > 0 && (!sourceBoundary(normalized, from) || !sourceBoundary(text, from)))
        from--;
    while (oldTo > from && newTo > from && normalized[oldTo - 1] === text[newTo - 1]) {
        oldTo--;
        newTo--;
    }
    while (oldTo < normalized.length && (!sourceBoundary(normalized, oldTo) || !sourceBoundary(text, newTo))) {
        oldTo++;
        newTo++;
    }
    const originalAt = (index: number) => {
        let at = 0, logical = 0;
        while (logical < index) {
            if (source[at] === "\r" && source[at + 1] === "\n")
                at += 2;
            else
                at++;
            logical++;
        }
        return at;
    };
    const eol = /\r\n|\n|\r/.exec(source)?.[0] ?? "\n";
    return source.slice(0, originalAt(from)) + text.slice(from, newTo).replace(/\n/g, eol) + source.slice(originalAt(oldTo));
}
export function exactWritingRange(source: string, range: WritingRange): boolean {
    return matchingWritingRange(source, range, offset => utf8Offset(source, offset));
}
function matchingWritingRange(source: string, range: WritingRange, byteOffset: (offset: number) => number): boolean {
    return Number.isSafeInteger(range.utf16From) && Number.isSafeInteger(range.utf16To) && range.utf16From >= 0 && range.utf16To >= range.utf16From && range.utf16To <= source.length && sourceBoundary(source, range.utf16From) && sourceBoundary(source, range.utf16To) && source.slice(range.utf16From, range.utf16To) === range.raw && byteOffset(range.utf16From) === range.from && byteOffset(range.utf16To) === range.to;
}
export function writingRangeValidator(source: string): (range: WritingRange) => boolean {
    const offsets = sourceByteOffsets(source);
    return range => matchingWritingRange(source, range, offset => offsets[offset]);
}
export function writingRange(source: string, from: number, to: number): WritingRange { return { from: utf8Offset(source, from), to: utf8Offset(source, to), utf16From: from, utf16To: to, raw: source.slice(from, to), writable: true }; }
/** HTTP/worker output is checked atomically before it can enter DraftUndo. */
export function validateWritingResult(source: string, result: WritingResult): SourcePatch[] {
    if (!result || typeof result !== "object") return invalidWritingWire();
    return validateDecodedWritingResult(source, { ...result, map: decodeWritingMap(result.map) });
}
function validateDecodedWritingResult(source: string, result: WritingResult): SourcePatch[] {
    if (!result || !result.map || result.sourceHash !== result.map.sourceHash || typeof result.source !== "string")
        throw new UiError(uiMessage("writingState.nativeMapMissing"));
    const offsets = sourceByteOffsets(source);
    const patches = result.patches.map(patch => {
        if (offsets[patch.utf16From] !== patch.from || offsets[patch.utf16To] !== patch.to)
            throw new UiError(uiMessage("writingState.nativeByteUtf16Mismatch"));
        return { from: patch.utf16From, to: patch.utf16To, expected: patch.expected, insert: patch.insert };
    });
    if (applySourcePatches(source, patches) !== result.source)
        throw new UiError(uiMessage("writingState.proposalDraftMismatch"));
    const { from, to } = result.selection;
    if (!Number.isSafeInteger(from) || !Number.isSafeInteger(to) || from < 0 || to < from || to > result.source.length || !sourceBoundary(result.source, from) || !sourceBoundary(result.source, to))
        throw new UiError(uiMessage("writingState.nativeSelectionInvalid"));
    const validRange = writingRangeValidator(result.source);
    for (const region of result.map.literalRegions) {
        if (!validRange(region.range) || region.continuation && (!validRange(region.continuation)
            || region.role !== "body" || region.continuation.utf16From < region.range.utf16To))
            throw new UiError(uiMessage("writingState.nativeTextRangeMismatch"));
        for (const separator of region.paragraphBreaks ?? [])
            if (!validRange(separator) || separator.utf16From < region.range.utf16From || separator.utf16To > region.range.utf16To)
                throw new UiError(uiMessage("writingState.nativeParagraphBoundaryMismatch"));
    }
    for (const structure of result.map.structures)
        if (!validRange(structure.range))
            throw new UiError(uiMessage("writingState.nativeStructureRangeMismatch"));
    return patches;
}
/** TSV stays a single all-or-nothing native command, including repeated cells. */
export function rectangularTSV(text: string): string[][] {
    const rows = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").replace(/\n$/, "").split("\n").map(row => row.split("\t"));
    const columns = rows[0].length;
    if (!columns || rows.some(row => row.length !== columns))
        throw new UiError(uiMessage("writingState.tableTsvColumnsMismatch"));
    if (rows.length * columns > 10000)
        throw new UiError(uiMessage("writingState.tableCellLimit"));
    return rows;
}
export interface WritingRenderGroup {
    region: WritingLiteral;
    firstKey: string;
    memberKeys: string[];
}
export interface WritingEmptySlot {
    nodeKey: string;
    region: WritingLiteral;
}
/** First native structure at an exact range, matching the parser's original order. */
export function writingStructureIndex(map: WritingMap | null): Map<string, WritingStructure> {
    const index = new Map<string, WritingStructure>();
    for (const structure of map?.structures ?? []) {
        const key = `${structure.range.utf16From}:${structure.range.utf16To}`;
        if (!index.has(key))
            index.set(key, structure);
    }
    return index;
}
/** Join only actual native leaves with unique source coverage and equal semantics. */
export function groupWritingRenderNodes(tree: RenderNode, map: WritingMap, source: string): WritingRenderGroup[] {
    const leaves: RenderNode[] = [];
    const paragraphs = new Map<string, string>();
    const visit = (node: RenderNode, paragraph = "") => {
        if (node.kind === "element" && node.tag === "p")
            paragraph = node.key;
        if (node.kind === "text") {
            leaves.push(node);
            paragraphs.set(node.key, paragraph);
        }
        for (const child of node.children)
            visit(child, paragraph);
    };
    visit(tree);
    const validRange = writingRangeValidator(source);
    // Source order narrows candidates; restore actual render order before proving
    // coverage, so reordered or duplicate occurrences still cannot gain a writer.
    const bySource = leaves.map((node, order) => ({ node, order })).filter(item => item.node.origin?.isMain && Number.isSafeInteger(item.node.origin.utf16From) && Number.isSafeInteger(item.node.origin.utf16To)).sort((a, b) => a.node.origin!.utf16From - b.node.origin!.utf16From || a.order - b.order);
    const lowerBound = (from: number) => {
        let left = 0, right = bySource.length;
        while (left < right) {
            const mid = (left + right) >>> 1;
            if (bySource[mid].node.origin!.utf16From < from)
                left = mid + 1;
            else
                right = mid;
        }
        return left;
    };
    const groups: WritingRenderGroup[] = [];
    for (const region of map.literalRegions) {
        if (!region.range.writable || !validRange(region.range))
            continue;
        const candidates: typeof bySource = [];
        for (let i = lowerBound(region.range.utf16From); i < bySource.length && bySource[i].node.origin!.utf16From <= region.range.utf16To; i++)
            if (bySource[i].node.origin!.utf16To <= region.range.utf16To)
                candidates.push(bySource[i]);
        const selected = candidates.sort((a, b) => a.order - b.order).map(item => item.node);
        if (!selected.length || selected.some(node => !node.writable || !node.origin || source.slice(node.origin.utf16From, node.origin.utf16To) !== node.origin.raw))
            continue;
        let position = region.range.utf16From;
        let complete = true, text = "";
        let previous: RenderNode | null = null;
        // Official Parbreak ranges have no HTML Text leaf. Accept such a gap only
        // when the actual consumer tree also crosses a native paragraph boundary.
        for (const node of selected) {
            const origin = node.origin!;
            if (origin.utf16From !== position) {
                const certified = region.paragraphBreaks?.filter(range => range.utf16From >= position && range.utf16To <= origin.utf16From).sort((a, b) => a.utf16From - b.utf16From) ?? [];
                let gapEnd = position;
                for (const range of certified) {
                    if (range.utf16From !== gapEnd || !validRange(range)) {
                        complete = false;
                        break;
                    }
                    gapEnd = range.utf16To;
                }
                if (!complete || gapEnd !== origin.utf16From || !previous || !paragraphs.get(previous.key) || !paragraphs.get(node.key) || paragraphs.get(previous.key) === paragraphs.get(node.key)) {
                    complete = false;
                    break;
                }
                text += certified.map(range => region.role === "body" ? paragraphText(range.raw) : "\n\n").join("");
            }
            text += node.text ?? "";
            position = origin.utf16To;
            previous = node;
        }
        if (!complete || text !== region.text || position !== region.range.utf16To || new Set(selected.map(node => node.key)).size !== selected.length)
            continue;
        groups.push({ region, firstKey: selected[0].key, memberKeys: selected.map(node => node.key) });
    }
    return groups;
}
/** Empty inputs require an actual unique native owner, including exact cell identity. */
export function groupWritingEmptySlots(tree: RenderNode, map: WritingMap, source: string): WritingEmptySlot[] {
    const nodes: RenderNode[] = [];
    const visit = (node: RenderNode) => {
        if (node.kind === "element")
            nodes.push(node);
        for (const child of node.children)
            visit(child);
    };
    visit(tree);
    const validRange = writingRangeValidator(source);
    const slots: WritingEmptySlot[] = [];
    for (const region of map.literalRegions) {
        const range = region.range;
        if (!range.writable || range.utf16From !== range.utf16To || region.text !== "" || !validRange(range))
            continue;
        const owner = map.structures.filter(structure => structure.body && structure.body.utf16From <= range.utf16From && structure.body.utf16To >= range.utf16To && ["heading", "bulletListItem", "numberedListItem", "termListItem"].includes(structure.kind)).sort((a, b) => a.range.utf16To - a.range.utf16From - (b.range.utf16To - b.range.utf16From))[0];
        let matches: RenderNode[] = [];
        if (owner && validRange(owner.range))
            matches = nodes.filter(node => {
                const origin = node.origin, tag = node.tag?.toLowerCase();
                const semanticTag = owner.kind === "heading" ? /^h[1-6]$/.test(tag ?? "") || node.attrs.role === "heading" : owner.kind === "termListItem" ? tag === "dd" : tag === "li";
                return semanticTag && origin?.isMain && origin.utf16From === owner.range.utf16From && origin.utf16To === owner.range.utf16To && origin.raw === owner.range.raw;
            });
        else {
            // A table-wide origin cannot identify one of several empty cells. Only
            // a cell/content-block's exact native provenance may open its writer.
            const cell = map.structures.flatMap(structure => structure.table?.cells ?? []).filter(cell => cell.utf16From === range.utf16From && cell.utf16To === range.utf16To && cell.raw === range.raw);
            if (cell.length === 1)
                matches = nodes.filter(node => {
                    const origin = node.origin;
                    if (!["td", "th"].includes(node.tag ?? "") || !origin?.isMain || source.slice(origin.utf16From, origin.utf16To) !== origin.raw)
                        return false;
                    return origin.utf16From === range.utf16From && origin.utf16To === range.utf16To || origin.syntaxKind === "ContentBlock" && origin.raw === "[]" && origin.utf16From + 1 === range.utf16From && origin.utf16To - 1 === range.utf16To;
                });
        }
        if (matches.length === 1)
            slots.push({ nodeKey: matches[0].key, region });
    }
    return slots.filter(slot => slots.filter(other => other.nodeKey === slot.nodeKey).length === 1);
}
/** Shares the real source editor/history. Maps are disposable native products. */
export class WritingController {
    private mapBasis: MapBasis | null = null;
    private active: LiteralInput | null = null;
    // Blur retires the textarea. Its last unmappable selection must still
    // prevent a command from falling back to an older CodeMirror selection.
    private selectionUnproven = false;
    // An empty new paragraph can share its source offset with the end of a
    // heading or list item. Preserve its origin across ordinary toolbar blur.
    private appendSelection?: { snapshot: WritingSnapshot; at: number };
    // A retained editor can be remounted in a different session. Keep the
    // original field for focus only, never as permission to edit a new map.
    private literalSlot?: WritingLiteral;
    // Only the most recent join can disambiguate Undo at a shared EOF.
    private lastJoin?: { before: string; slot: WritingLiteral; body: WritingLiteral };
    // A confirmed Enter can end inside a native Parbreak. Keep its exact
    // insertion point for remount and Undo, never the whole gap as writable.
    private continuation?: { sourceHash: string; body: WritingLiteral; slot: WritingLiteral; continueBody: boolean };
    private running: Promise<void> | null = null;
    private authorRevision = 0;
    private caretRevision = 0;
    /** New literal or source input, excluding application of the writer's own pending result. */
    get inputRevision(): number { return this.authorRevision; }
    private timer?: ReturnType<typeof setTimeout>;
    private compositionTimer?: ReturnType<typeof setTimeout>;
    private installing = false;
    private disposed = false;
    private stopObserve: () => void;
    private afterInput: {
        run: () => void | Promise<void>;
        resolve: () => void;
        reject: (error: unknown) => void;
    }[] = [];
    private failure: Error | null = null;
    private bindings = new Set<InputBinding>();
    private focusSelection: false | { current?: () => boolean } | ((focus: () => void) => void) = false;
    private closeGuards = new Set<() => boolean>();
    private closeFrozen = false;
    private closeWork = 0;
    registerCloseGuard(guard: () => boolean): () => void { this.closeGuards.add(guard); return () => { this.closeGuards.delete(guard); }; }
    assertCloseReady({ allowPendingLiteral = false }: { allowPendingLiteral?: boolean } = {}): void {
        const state = this.state;
        if (!allowPendingLiteral && state.pending || state.composing || state.busy || this.closeWork || this.afterInput.length || [...this.closeGuards].some(guard => guard()) || [...this.surfaces].some(surface => surface.lease?.active()))
            throw new UiError(uiMessage("writingState.inputPersistenceUnconfirmed"));
    }
    freezeForClose(): boolean {
        if (this.closeFrozen) return false;
        try { this.assertCloseReady(); } catch { return false; }
        this.closeFrozen = true;
        return true;
    }
    thawAfterClose(): void { this.closeFrozen = false; }
    private surfaces = new Set<{
        element: HTMLElement;
        update(transition?: WritingTransition): void;
        lease?: WritingSurfaceLease;
        connected: boolean;
    }>();
    constructor(private host: WritingHost) {
        this.stopObserve = host.editor.observe(event => {
            if (event.kind === "source") this.lastJoin = undefined;
            if (event.kind === "selection" && !this.installing) this.caretRevision++;
            if (event.kind === "source" || event.kind === "selection") {
                this.selectionUnproven = false;
                this.appendSelection = undefined;
                this.literalSlot = undefined;
                // Undo can publish source and selection in one update. Only
                // cancel the previous tab's deferred navigation callback.
                if (typeof this.focusSelection === "function")
                    this.focusSelection = false;
            }
            if (event.kind === "source" && !this.installing) {
                this.authorRevision++;
                this.mapBasis = null;
                if (this.active && pendingLiteral(this.active))
                    this.report(new UiError(uiMessage("writingState.sourceChangedCopyBeforeMerge")));
                else {
                    this.active = null;
                    // Undo/Redo and source edits retire the old visual values. Keeping a
                    // focused old textarea mounted would suppress the current preview
                    // forever and let its next input target a stale native range.
                    for (const binding of this.bindings) {
                        binding.valid = false;
                        binding.input.readOnly = true;
                        if (typeof document !== "undefined" && document.activeElement === binding.input) {
                            this.focusSelection = { current: this.host.captureFocus?.() };
                            binding.input.blur();
                        }
                    }
                    this.bindings.clear();
                }
            }
            this.notify();
            if (!this.installing && !event.composing && !this.active?.composing)
                void this.drainDeferred();
        });
    }
    get map(): WritingMap | null { return this.currentMap()?.map ?? null; }
    get state(): WritingState { return { pending: !!this.active && pendingLiteral(this.active), busy: !!this.running, composing: this.host.editor.composing || !!this.active?.composing, error: this.failure ? errorUiText(this.failure) : this.active?.failure ? errorUiText(this.active.failure) : null, mapCurrent: !!this.currentMap() }; }
    get pendingText(): string | null { return this.state.pending ? this.active!.text : null; }
    // A direct source jump uses offsets from the current preview. Its writer
    // must stay mounted until the input and those offsets agree.
    get sourceJumpBlocked(): UiText | null {
        const { composing, pending, busy, error } = this.state;
        if (composing) return uiMessage("writingState.compositionPendingTextRetained");
        return pending || busy ? error ?? uiMessage("writingState.waitCurrentNativeMap") : null;
    }
    get activeRange(): WritingRange | null { return this.active?.region.range ?? null; }
    get sourceSelection(): SourceSelection { return this.host.editor.selection; }
    captureLiteralLocation(): () => boolean {
        const revision = this.authorRevision, caret = this.state.pending ? this.caretRevision : undefined;
        return () => {
            const active = this.active;
            // A pointer can move a collapsed native caret before select or blur.
            return this.authorRevision === revision && (caret === undefined || this.caretRevision === caret) && (!active?.input ||
                active.input.selectionStart + (active.inputOffset ?? 0) === active.selection.from
                && active.input.selectionEnd + (active.inputOffset ?? 0) === active.selection.to);
        };
    }
    restoreNavigationFocus(schedule: (focus: () => void) => void = focus => requestAnimationFrame(focus)): void {
        this.focusSelection = !this.selectionUnproven && schedule;
    }
    async prepareCommand(): Promise<void> {
        if (this.closeFrozen) throw new UiError(uiMessage("writingState.inputPersistenceUnconfirmed"));
        this.closeWork++;
        try {
        await this.flush();
        if (this.host.actionAvailable?.() === false)
            throw new UiError(uiMessage("writingState.noteChangedOldOperationNotOpened"));
        this.checkSelection();
        if (this.currentMap())
            return;
        const basis = this.host.basis();
        if (!this.host.refreshMap)
            throw new UiError(uiMessage("writingState.waitCurrentNativeMap"));
        const map = await this.host.refreshMap(basis);
        if (this.host.actionAvailable?.() === false)
            throw new UiError(uiMessage("writingState.noteChangedDuringPreparation"));
        if (!this.installMap(map, basis.source, basis.serial))
            throw new UiError(uiMessage("writingState.newInputDuringPreparation"));
        this.checkSelection();
        } finally { this.closeWork--; }
    }
    get snapshot(): WritingSnapshot { return { ...this.host.basis(), generation: this.host.editor.generation }; }
    authorInputs(): AuthorInputSession | undefined { return this.host.authorInputs?.(); }
    isSnapshotCurrent(snapshot: WritingSnapshot): boolean { const now = this.snapshot; return now.sessionId === snapshot.sessionId && now.source === snapshot.source && now.serial === snapshot.serial && now.generation === snapshot.generation; }
    /** Valid literal input and qualified commands retain presentation; idle grid focus does not. */
    get retainInput(): boolean {
        return typeof document !== "undefined" && ([...this.bindings].some(binding => binding.valid && !binding.prefix && !binding.suffix && binding.input.isConnected && document.activeElement === binding.input)
            || !!this.currentMap() && [...this.surfaces].some(surface => surface.element.isConnected && surface.lease && this.isSnapshotCurrent(surface.lease.basis()) && surface.lease.active())) || !!this.active?.input && (this.state.pending || this.state.busy || this.state.composing);
    }
    /** A surface's explicit command/gesture lease uses its existing qualified native snapshot. */
    observeSurface(element: HTMLElement, update: (transition?: WritingTransition) => void, lease?: WritingSurfaceLease): () => void {
        const surface = { element, update, lease, connected: false };
        this.surfaces.add(surface);
        const blur = () => queueMicrotask(() => this.notify());
        element.addEventListener("focusout", blur);
        return () => { this.surfaces.delete(surface); element.removeEventListener("focusout", blur); };
    }
    /** Notify view hosts after a surface releases a non-text focus/gesture lease. */
    surfaceStateChanged(): void {
        if (!this.disposed)
            this.notify();
    }
    selectRange(range: WritingRange): void {
        const basis = this.currentMap();
        if (!basis || !exactWritingRange(basis.source, range))
            throw new UiError(uiMessage("writingState.tableSourceChanged"));
        this.host.editor.select(range.utf16From, range.utf16To, false);
    }
    installMap(value: unknown, source: string, serial: number): boolean {
        const basis = this.host.basis();
        if (basis.source !== source || basis.serial !== serial || this.host.editor.source !== source)
            return false;
        const map = decodeWritingMap(value);
        if (!map.sourceHash) return false;
        this.mapBasis = { ...basis, generation: this.host.editor.generation, map };
        this.failure = null;
        this.notify();
        return true;
    }
    private currentMap(): MapBasis | null {
        const basis = this.host.basis(), saved = this.mapBasis;
        return saved && saved.sessionId === basis.sessionId && saved.serial === basis.serial && saved.source === basis.source && saved.generation === this.host.editor.generation && this.host.editor.source === basis.source ? saved : null;
    }
    private requireMap(): MapBasis {
        if (!this.host.editable())
            throw new UiError(uiMessage("writingState.readOnlySwitchEditingView"));
        const basis = this.currentMap();
        if (!basis)
            throw new UiError(uiMessage("writingState.mapUpdatingUseSource"));
        return basis;
    }
    private unchanged(basis: MapBasis): boolean {
        const current = this.host.basis();
        return !this.disposed && current.sessionId === basis.sessionId && current.serial === basis.serial && current.source === basis.source && this.host.editor.source === basis.source && this.host.editor.generation === basis.generation && this.host.editable();
    }
    private notify(): void {
        this.host.onState?.(this.state);
        for (const surface of this.surfaces) {
            if (surface.element.isConnected) {
                surface.connected = true;
                surface.update();
            }
            else if (surface.connected)
                this.surfaces.delete(surface);
        }
    }
    private report(error: unknown): Error { const failure = error instanceof Error ? error : new UiError(errorUiText(error)); this.failure = failure; this.host.onError?.(failure); this.notify(); return failure; }
    private apply(basis: MapBasis, value: WritingResult, event: string, isolated: boolean, selection = value.selection, personalText?: PersonalText): void {
        if (!this.unchanged(basis))
            throw new UiError(uiMessage("writingState.draftChangedOldProposalNotApplied"));
        const result = { ...value, map: decodeWritingMap(value.map) };
        const patches = validateDecodedWritingResult(basis.source, result);
        this.installing = true;
        try {
            this.host.editor.applyPatches(basis.source, patches, selection, event, isolated, personalText);
        }
        finally {
            this.installing = false;
        }
        const current = this.host.basis();
        if (current.source !== result.source || this.host.editor.source !== result.source)
            throw new UiError(uiMessage("writingState.sharedDraftRejectedNativeResult"));
        const transition: WritingTransition = { before: basis, after: this.snapshot, patches, map: result.map };
        for (const surface of this.surfaces)
            if (surface.element.isConnected)
                surface.update(transition);
        this.installMap(result.map, current.source, current.serial);
        this.refreshBindings(basis.source, patches, result.map, event === "input.structure");
        this.host.onApplied?.(result);
    }
    private refreshBindings(source: string, patches: SourcePatch[], map: WritingMap, structural: boolean): void {
        const changes = ChangeSet.of(patches.map(patch => ({ from: patch.from, to: patch.to, insert: patch.insert })), source.length, "\n");
        for (const binding of this.bindings) {
            if (!binding.input.isConnected) {
                this.bindings.delete(binding);
                continue;
            }
            if (binding.input === this.active?.input) {
                // Only literal writeback rebinds the active textarea below.
                // A structural edit may leave the old DOM visible until render.
                if (structural) {
                    binding.valid = false;
                    binding.input.readOnly = true;
                    this.bindings.delete(binding);
                }
                continue;
            }
            if (binding.append && binding.region === this.continuation?.slot) {
                binding.valid = false;
                binding.input.readOnly = true;
                this.bindings.delete(binding);
                continue;
            }
            if (binding.append && map.bodyInsertion?.writable) {
                binding.region = bodyInsertionLiteral(map.bodyInsertion);
                binding.valid = true;
                continue;
            }
            const old = binding.region.range;
            const affected = patches.some(patch => patch.from < old.utf16To && patch.to > old.utf16From || patch.from === patch.to && patch.from > old.utf16From && patch.from < old.utf16To);
            if (affected) {
                binding.valid = false;
                binding.input.readOnly = true;
                continue;
            }
            const from = changes.mapPos(old.utf16From, 1), to = changes.mapPos(old.utf16To, -1);
            const candidates = map.literalRegions.filter(region => region.range.writable && region.range.utf16From === from && region.range.utf16To === to && region.range.raw === old.raw && region.text === binding.region.text);
            binding.valid = candidates.length === 1;
            if (binding.valid) {
                binding.region = candidates[0];
                binding.input.dataset.sourceFrom = String(from);
                binding.input.dataset.sourceTo = String(to);
            }
            binding.input.readOnly = !binding.valid || !!binding.handoff;
        }
    }
    private commandInputCurrent(revision: number): boolean {
        const { pending, composing } = this.state;
        return revision === this.authorRevision && !pending && !composing;
    }
    async previewIntent(intent: WritingIntent): Promise<WritingResult> {
        await this.prepareCommand();
        const basis = this.requireMap(), snapshot = this.snapshot, revision = this.authorRevision;
        const result = await this.host.request({ sessionId: basis.sessionId, source: basis.source, serial: basis.serial,
            sourceHash: basis.map.sourceHash, intent });
        if (!this.isSnapshotCurrent(snapshot) || !this.commandInputCurrent(revision)) throw new UiError(uiMessage("everydayWriting.menuBodyBasisChanged"));
        return result;
    }
    /** Factory runs after pending text settles, so it cannot use an old origin. */
    async execute(intent: WritingIntent | (() => WritingIntent), expectedSource?: string): Promise<void> {
        await this.deferUntilCompositionEnds(async () => {
            await this.flush();
            if (this.host.actionAvailable?.() === false)
                throw new UiError(uiMessage("writingState.objectChangedOldActionNotRun"));
            if (this.running)
                throw new UiError(uiMessage("writingState.otherStructureChangeBusy"));
            const basis = this.requireMap(), revision = this.authorRevision;
            const selectedIntent = typeof intent === "function" ? intent() : intent;
            // A waiting flush needs the command to finish, even if its proposal
            // expires or fails. Only the command caller owns that error.
            let finish!: () => void;
            this.running = new Promise<void>(resolve => { finish = resolve; });
            try {
                this.notify();
                const result = await this.host.request({ sessionId: basis.sessionId, source: basis.source, serial: basis.serial, sourceHash: basis.map.sourceHash, intent: selectedIntent });
                if (!this.commandInputCurrent(revision))
                    throw new UiError(uiMessage("writingState.draftChangedOldProposalNotApplied"));
                if (expectedSource !== undefined && result.source !== expectedSource)
                    throw new UiError(uiMessage("writingState.nativeResultPreviewMismatch"));
                this.apply(basis, result, "input.structure", true);
                const input = this.active?.input;
                this.active = null;
                if (input && typeof document !== "undefined" && document.activeElement === input) {
                    this.focusSelection = { current: this.host.captureFocus?.() };
                    input.blur();
                }
            }
            catch (error) {
                throw this.report(error);
            }
            finally {
                this.running = null;
                finish();
                this.notify();
            }
        });
    }
    // Only a source change retires a focused input. Empty history is a no-op.
    async undo(): Promise<void> {
        await this.deferUntilCompositionEnds(async () => {
            await this.flush();
            const joined = this.lastJoin, editor = this.host.editor;
            const ownsFocus = joined && this.active?.input && typeof document !== "undefined"
                && document.activeElement === this.active.input && matchesLiteral(joined.body, this.active.region);
            editor.undo();
            if (joined && ownsFocus && this.focusSelection && editor.source === joined.before
                && editor.selection.from === joined.slot.range.utf16From && editor.selection.to === joined.slot.range.utf16To)
                this.literalSlot = joined.slot;
        });
    }
    async redo(): Promise<void> { await this.deferUntilCompositionEnds(async () => { await this.flush(); this.host.editor.redo(); }); }
    /** Rebinding a file keeps accepted and checkpointed later input in one Draft. */
    settleForSessionChange(): Promise<void> { return this.settleInput(true); }
    /** Snapshot the current draft without retiring a still-mounted visual writer. */
    settleForCommand(): Promise<void> { return this.settleInput(false); }
    /** After a committed relocation the previous server can no longer accept
     * edits. Only the exact, locally checkpointable literal may be folded into
     * the same buffer before it is rebound. No remote proposal is needed. */
    settleRetiredInput(sessionId: string): void {
        this.assertCloseReady({ allowPendingLiteral: true });
        const active = this.active;
        if (!active || !pendingLiteral(active)) return;
        const basis = active.recoveryOnly?.basis ?? active.basis;
        const range = active.recoveryOnly?.range ?? active.region.range;
        const proposal = this.recoverySource();
        if (!sessionId || basis.sessionId !== sessionId || proposal == null)
            throw new UiError(uiMessage("writingState.inputPersistenceUnconfirmed"));
        // A composition followed by deletion may still have intermediate
        // commits queued. The retired session cannot replay those edits.
        if (active.text === active.acceptedText && proposal === basis.source) {
            clearTimeout(this.timer);
            active.commits.length = 0;
            active.failure = this.failure = null;
            return;
        }
        const end = proposal.length - (basis.source.length - range.utf16To);
        const insert = proposal.slice(range.utf16From, end);
        this.installRecovery(active, basis, range, insert, proposal);
    }
    private installRecovery(active: LiteralInput, basis: MapBasis, range: WritingRange, insert: string, proposal: string): void {
        const personalText = active.personalText;
        const patch = { from: range.utf16From, to: range.utf16To, expected: range.raw, insert };
        if (applySourcePatches(basis.source, [patch]) !== proposal)
            throw new UiError(uiMessage("writingState.recoveryProposalDraftMismatch"));
        clearTimeout(this.timer);
        this.active = null;
        this.installing = true;
        try {
            const caret = patch.from + insert.length;
            this.host.editor.applyPatches(basis.source, [patch], { from: caret, to: caret }, "input.recovery", true, personalText);
        }
        catch (error) {
            this.active = active;
            throw error;
        }
        finally {
            this.installing = false;
        }
        this.mapBasis = null;
        this.failure = null;
        if (personalText) active.acknowledgePersonal?.(personalText);
    }
    private settleInput(retire: boolean): Promise<void> {
        return this.deferUntilCompositionEnds(async () => {
            try {
                await this.flush();
                if (!retire) return;
            }
            catch (failure) {
                const active = this.active, recovery = active?.recoveryOnly;
                const proposal = this.recoverySource();
                if (!active || !recovery || proposal == null || !this.unchanged(recovery.basis) || !exactWritingRange(recovery.basis.source, recovery.range))
                    throw failure;
                const { range, basis } = recovery;
                const insert = proposal.slice(range.utf16From, proposal.length - (basis.source.length - range.utf16To));
                this.installRecovery(active, basis, range, insert, proposal);
            }
            this.detachSettledInputs();
        });
    }
    detachSettledInputs(): void {
        const state = this.state;
        if (state.pending || state.composing || state.busy)
            throw new UiError(uiMessage("writingState.inputPersistenceUnconfirmed"));
        this.syncLiteralSelection();
        this.appendSelection = undefined;
        this.focusSelection = false;
        this.active = null;
        for (const binding of this.bindings) {
            binding.valid = false;
            binding.input.readOnly = true;
            binding.input.blur();
        }
        this.bindings.clear();
        this.notify();
    }
    deferUntilCompositionEnds(run: () => void | Promise<void>): Promise<void> {
        if (this.disposed || this.closeFrozen)
            return Promise.reject(new UiError(uiMessage("writingState.sessionClosed")));
        const deferred = this.state.composing;
        this.closeWork++;
        const invoke = () => {
            if (this.disposed || this.closeFrozen) throw new UiError(uiMessage("writingState.sessionClosed"));
            if (deferred && this.host.actionAvailable?.() === false)
                throw new UiError(uiMessage("writingState.sessionClosedPendingActionNotApplied"));
            return run();
        };
        const result = !deferred ? Promise.resolve().then(invoke) : new Promise<void>((resolve, reject) => { this.afterInput.push({ run: invoke, resolve, reject }); });
        return result.finally(() => { this.closeWork--; });
    }
    cancelDeferred(error: unknown = new UiError(uiMessage("writingState.sessionClosedPendingActionNotApplied"))): void {
        clearTimeout(this.compositionTimer);
        for (const action of this.afterInput.splice(0))
            action.reject(error);
    }
    private async drainDeferred(): Promise<void> {
        if (this.state.composing || this.disposed)
            return;
        const pending = this.afterInput.splice(0);
        for (const action of pending) {
            try {
                await action.run();
                action.resolve();
            }
            catch (error) {
                action.reject(error);
            }
        }
    }
    /** Check both official EOF and an Enter inside a root paragraph separator. */
    private insertionAt(map: WritingMap, at: number): WritingLiteral | undefined {
        const end = map.bodyInsertion;
        if (!end?.writable) return;
        if (end.from === at) return bodyInsertionLiteral(end);
        const point = this.continuation;
        if (point && point.sourceHash === map.sourceHash && point.slot.range.from === at && at < end.from
            && map.literalRegions.some(region => matchesLiteral(point.body, region) && (point.continueBody
                ? canContinue(region, this.host.editor.source, point.slot.range.utf16From)
                : map.bodyBlocks.some(block => block.body.from === point.body.range.from))))
            return point.slot;
    }
    private hasLiteral(map: WritingMap, region: WritingLiteral, append: boolean): boolean {
        if (!append) return map.literalRegions.some(item => matchesLiteral(region, item));
        const insertion = this.insertionAt(map, region.range.from);
        return !!insertion && matchesLiteral(region, insertion);
    }
    /** Stage native preedit without replacing its DOM or stealing composition. */
    stageLiteral(range: WritingRange, initialText: string, text: string, selection: SourceSelection = { from: text.length, to: text.length }, input?: HTMLTextAreaElement, append = false): void {
        if (this.closeFrozen) throw new UiError(uiMessage("writingState.inputPersistenceUnconfirmed"));
        if (!this.active) {
            const basis = this.requireMap();
            const insertion = append && this.insertionAt(basis.map, range.from);
            const matches = append ? insertion && matchesLiteral(bodyInsertionLiteral(range), insertion) ? [insertion] : []
                : basis.map.literalRegions.filter(region => region.range.writable && region.text === initialText && region.range.utf16From === range.utf16From && region.range.utf16To === range.utf16To && region.range.raw === range.raw);
            if (matches.length !== 1 || !exactWritingRange(basis.source, range))
                throw new UiError(uiMessage("writingState.uniqueNativeTextRangeMissing"));
            this.active = { basis, region: matches[0], text: initialText, acceptedText: initialText, selection, composing: null, commits: [], input, failure: null, append };
        }
        const active = this.active;
        if (input && active.input && active.input !== input)
            throw new UiError(uiMessage("writingState.finishTextRegionFirst"));
        if (!input && active.region.range.utf16From !== range.utf16From)
            throw new UiError(uiMessage("writingState.textInputTargetChanged"));
        // Restoring focus also stages the current text. Only edits retire commands.
        const changed = active.text !== text;
        if (changed) this.authorRevision++;
        active.text = text;
        active.selection = selection;
        if (changed && !active.recoveryOnly) {
            active.failure = null;
            this.failure = null;
        }
        clearTimeout(this.timer);
        if (!active.recoveryOnly && !active.composing && !this.host.editor.composing)
            this.timer = setTimeout(() => { void this.flush().catch(error => this.report(error)); }, this.host.debounceMs ?? 180);
        const proposal = changed ? this.recoverySource() : null;
        if (proposal != null)
            this.host.onPendingSource?.(proposal);
        this.notify();
    }
    compositionStart(): void {
        const active = this.active;
        if (active && !active.composing) {
            clearTimeout(this.compositionTimer);
            this.authorRevision++;
            // A transient deletion or trailing Enter could retire this
            // field before the next word. Keep it in the live value.
            if (active.text && !active.text.endsWith("\n"))
                queueLiteralCommit(active, false);
            active.composing = { initialText: active.text };
            clearTimeout(this.timer);
            this.notify();
        }
    }
    compositionEnd(): void {
        const active = this.active;
        if (active?.composing) {
            // A new preedit can start before even the zero-delay timer runs.
            if (active.text !== active.composing.initialText)
                queueLiteralCommit(active, true);
            active.composing = null;
        }
        this.notify();
        // A trailing input can replace the ordinary debounce. It must not
        // strand waiting commands or replay them after a failed writeback.
        clearTimeout(this.compositionTimer);
        const timer = setTimeout(() => {
            void this.flush().then(() => this.drainDeferred(), error => {
                this.cancelDeferred(error);
                this.report(error);
            });
        }, 0);
        if (this.afterInput.length) this.compositionTimer = timer;
        else this.timer = timer;
    }
    recoverySource(): string | null {
        const active = this.active;
        if (active?.recoveryOnly) {
            const { basis, range, gaps } = active.recoveryOnly;
            if (!this.unchanged(basis) || !exactWritingRange(basis.source, range))
                return null;
            const encoded = gaps ? gaps.prefix + encodeWritingLiteral(active.text) + gaps.suffix
                : literalRecoveryRaw(range.raw, active.acceptedText, active.text, active.region.role === "tableCell", basis.source.slice(0, range.utf16From), basis.source.slice(range.utf16To), active.region.preceding);
            return basis.source.slice(0, range.utf16From) + encoded + basis.source.slice(range.utf16To);
        }
        if (!active || !this.unchanged(active.basis) || !exactWritingRange(active.basis.source, active.region.range))
            return null;
        if (active.text === active.acceptedText)
            return active.basis.source;
        const range = active.region.range;
        const source = active.basis.source;
        const gaps = active.append ? bodyGaps(source, range.utf16From, this.continuation?.slot === active.region && this.continuation.continueBody, active.text) : undefined;
        const placeholder = !active.region.preceding && ["heading", "bulletListItem", "numberedListItem", "termListItem"].includes(active.region.role);
        const encoded = (active.append ? encodeWritingLiteral(active.text) : literalRecoveryRaw(range.raw, active.acceptedText, active.text, active.region.role === "tableCell", source.slice(0, range.utf16From), source.slice(range.utf16To), active.region.preceding)) || (placeholder ? "#box[]" : "");
        return source.slice(0, range.utf16From) + (gaps?.prefix ?? "") + encoded + (gaps?.suffix ?? "") + source.slice(range.utf16To);
    }
    /** A focus-preserving tool can read the caret before any select, keyup or blur. */
    private syncLiteralSelection(binding?: InputBinding): void {
        const active = this.active, input = active?.input;
        if (!active || !input || binding && binding.input !== input)
            return;
        const selection = offsetSelection({ from: input.selectionStart, to: input.selectionEnd }, active.inputOffset ?? 0);
        if (selection.from !== active.selection.from || selection.to !== active.selection.to)
            this.caretRevision++;
        else if (!binding) return;
        this.appendSelection = undefined;
        this.literalSlot = undefined;
        active.selection = selection;
        if (active.composing || pendingLiteral(active))
            return;
        const current = active.region, text = active.acceptedText;
        const from = literalSourceOffset(current.range.raw, text, selection.from), to = literalSourceOffset(current.range.raw, text, selection.to);
        const owner = binding ?? [...this.bindings].find(item => item.input === input);
        if (!this.currentMap() || !owner?.valid || !this.bindings.has(owner) || from == null || to == null) {
            this.selectionUnproven = true;
            return;
        }
        this.selectionUnproven = false;
        // Restoring the native caret must not manufacture a new editor
        // selection and retire a pending jump to this document.
        const selected = this.host.editor.selection;
        const start = current.range.utf16From + from, end = current.range.utf16From + to;
        if (selected.from !== start || selected.to !== end)
            this.host.editor.select(start, end, false);
        this.literalSlot = current;
        if (active.append)
            this.appendSelection = { snapshot: this.snapshot, at: current.range.from };
    }
    async flush(): Promise<void> {
        clearTimeout(this.timer);
        if (this.state.composing)
            throw new UiError(uiMessage("writingState.compositionPendingTextRetained"));
        this.syncLiteralSelection();
        if (this.running) {
            await this.running;
            if (this.active?.composing)
                await this.deferUntilCompositionEnds(() => this.flush());
            else if (this.active && pendingLiteral(this.active))
                await this.flush();
            return;
        }
        if (!this.active || !pendingLiteral(this.active))
            return;
        const active = this.active;
        let validatingReceipt = false;
        const run = (async () => {
            while (this.active === active && pendingLiteral(active)) {
                if (active.composing)
                    return;
                if (active.recoveryOnly)
                    throw new UiError(uiMessage("writingState.laterInputRetainedStructureChanged"));
                if (!this.unchanged(active.basis))
                    throw new UiError(uiMessage("writingState.sourceChangedDuringWriteback"));
                if (!active.commits.length)
                    queueLiteralCommit(active, false);
                const basis = active.basis;
                const { text: submitted, selection: caret, personalText, composition } = active.commits[0];
                if (submitted === active.acceptedText) {
                    // Skipping a transient proposal can leave a composition
                    // that merely restored the original text.
                    active.commits.shift();
                    continue;
                }
                const continueBody = active.append && this.continuation?.slot === active.region && this.continuation.continueBody;
                const result = await this.host.request({ sessionId: basis.sessionId, source: basis.source, serial: basis.serial, sourceHash: basis.map.sourceHash, intent: active.append ? { kind: "insertBlock", at: active.region.range.from, block: { kind: continueBody ? "paragraphContinuation" : "paragraph", text: submitted } } : { kind: "replaceLiteral", range: active.region.range, text: submitted } });
                // Match a fresh native slot by its exact replacement interval. Equal
                // text elsewhere (e.g. two table cells) is never a targeting fallback.
                // A malformed success is not a refusal. Preserve the queue
                // and surface the original diagnostic if validation throws.
                validatingReceipt = true;
                const patches = validateWritingResult(basis.source, result);
                validatingReceipt = false;
                const changes = ChangeSet.of(patches.map(patch => ({ from: patch.from, to: patch.to, insert: patch.insert })), basis.source.length, "\n");
                const from = changes.mapPos(active.region.range.utf16From, -1), end = changes.mapPos(active.region.range.utf16To, 1);
                const before = basis.source.slice(0, from), after = basis.source.slice(active.region.range.utf16To);
                const start = end - from >= 4 && result.source.startsWith("/**/", from)
                    && (active.region.preceding === "reference" || expressionTail(before)) ? from + 4
                    : end - from >= 2 && result.source.startsWith(emptyRawDelimiter, from)
                        && active.region.preceding === "autoLink" ? from + 2 : from;
                const stop = !active.append && /^[*_]/.test(after) && result.source.endsWith("/**/", end) ? end - 4 : end;
                const displayed = bodyText(submitted);
                const next = result.map.literalRegions.filter(region => region.range.writable
                    && region.text === (region.role === "body" ? displayed : submitted)
                    && (active.append || !submitted ? region.range.utf16From >= from && region.range.utf16To <= end : region.range.utf16From === start && region.range.utf16To === stop));
                const merged = active.append && !next.length ? joinedBody(basis, from, submitted, patches, result.map, continueBody) : undefined;
                const joined = merged && !merged.leading && !merged.trailing ? merged : undefined;
                const { prefix = "", suffix = "" } = joined ?? {};
                if (joined) next.push(joined.region);
                // A transient deletion or paragraph break may retire the field.
                // Qualify the newer input against the still-unchanged draft.
                const continuedParagraph = (active.append || active.region.role === "body")
                    && (!submitted || submitted.includes("\n")) && active.text !== submitted;
                if (!composition && next.length !== 1 && (continuedParagraph || hasCompositionInput(active))) {
                    active.commits.shift();
                    continue;
                }
                // A stable successor updates only the accepted buffer and the
                // binding. Never retire a live IME or touch its textarea value.
                if (this.host.editor.composing || active.composing && next.length !== 1)
                    throw new UiError(uiMessage("writingState.compositionPendingTextRetained"));
                // The caret can move without an input event while the request is in flight.
                this.syncLiteralSelection();
                const acceptedCaret = !active.composing && active.commits.length <= 1 && active.text === submitted ? active.selection : caret;
                const prior = active.append && active.region === this.continuation?.slot
                    && this.continuation.body.role === "body" && this.continuation.body.range.utf16To <= from
                    ? this.continuation.body : undefined;
                const priorText = prior ? prior.text + basis.source.slice(prior.range.utf16To, from).replaceAll("\r\n", "\n") : "";
                const survivor = !next.length && (active.region.role === "body" || active.append)
                    ? merged ?? survivingBody(result, prior?.range.utf16From ?? start, stop, priorText + submitted) : undefined;
                const candidate = next.length === 1 ? next[0] : survivor?.region;
                let selected = result.selection, selectedSlot: WritingLiteral | undefined;
                if (candidate) {
                    const { range, text } = candidate;
                    const offset = survivor ? (merged?.prefix ?? priorText).length - survivor.leading : prefix.length;
                    const start = literalSourceOffset(range.raw, text, offset + acceptedCaret.from), stop = literalSourceOffset(range.raw, text, offset + acceptedCaret.to);
                    if (start != null && stop != null) {
                        selected = { from: range.utf16From + start, to: range.utf16From + stop };
                        selectedSlot = candidate;
                    }
                }
                const slot = result.map.bodyInsertion;
                let continuation: typeof this.continuation;
                if (!selectedSlot && !next.length && (active.region.role === "body" || active.append && (!submitted || submitted.endsWith("\n")))
                    && acceptedCaret.from === acceptedCaret.to && slot?.writable && exactWritingRange(result.source, slot)) {
                    const at = acceptedCaret.from === submitted.length && selected.from === end && selected.to === end
                        ? end : acceptedCaret.from === 0 && submitted.startsWith("\n\n") && survivor?.leading ? from : undefined;
                    if (slot.utf16From === at && slot.utf16To === at)
                        selectedSlot = bodyInsertionLiteral(slot);
                    else if (at != null && slot.utf16From > at && (survivor || /^\n*$/.test(submitted))) {
                        const body = paragraphAnchor(result.map, result.source, at);
                        if (body) {
                            selected = { from: at, to: at };
                            selectedSlot = bodyInsertionLiteral(writingRange(result.source, at, at));
                            continuation = { sourceHash: result.map.sourceHash, body, slot: selectedSlot, continueBody: canContinue(body, result.source, at) };
                        }
                    }
                }
                // Keep the first edit in a new paragraph separate from the
                // preceding Enter and the typing after a multiline paste.
                this.apply(basis, result, composition ? "input.compose" : "input.type", composition || active.append, selected, personalText);
                if (continuation) this.continuation = continuation;
                if (joined) this.lastJoin = { before: basis.source, slot: active.region, body: joined.region };
                active.failure = null;
                this.selectionUnproven = !selectedSlot;
                this.literalSlot = active.text === submitted ? selectedSlot : undefined;
                if (personalText)
                    active.acknowledgePersonal?.(personalText);
                active.commits.shift();
                active.acceptedText = prefix + submitted + suffix;
                if (next.length !== 1) {
                    if (active.text !== submitted) {
                        const current = this.currentMap()!;
                        const gaps = active.append ? bodyGaps(basis.source, active.region.range.utf16From, continueBody, active.text) : undefined;
                        active.recoveryOnly = { basis: current, range: writingRange(result.source, from, end), gaps };
                        active.basis = current;
                        // onApplied may replace an earlier proposal's persistence timer.
                        // Publish the complete latest input against the accepted source
                        // after that callback, and keep it available on every later edit.
                        const recovery = this.recoverySource();
                        if (recovery != null)
                            this.host.onPendingSource?.(recovery);
                        throw new UiError(uiMessage("writingState.intermediateInputWrittenLaterRetained"));
                    }
                    this.active = null;
                    if (active.input) {
                        for (const binding of this.bindings)
                            if (binding.input === active.input)
                                binding.valid = false;
                        if (typeof document !== "undefined" && document.activeElement === active.input)
                            this.focusSelection = selectedSlot ? { current: this.host.captureFocus?.() } : false;
                        active.input.readOnly = true;
                        active.input.blur();
                    }
                    break;
                }
                active.basis = this.currentMap()!;
                active.region = next[0];
                active.append = false;
                if (joined) rebaseAppendedInput(active, prefix, suffix);
                // The editor change listener persisted the intermediate source
                // before the active region could be rebound to the new map.
                if (active.text !== active.acceptedText) {
                    const recovery = this.recoverySource();
                    if (recovery != null) this.host.onPendingSource?.(recovery);
                }
                for (const binding of this.bindings)
                    if (binding.input === active.input) {
                        binding.region = next[0];
                        binding.append = false;
                        if (joined) { binding.prefix = prefix; binding.suffix = suffix; }
                        binding.valid = true;
                    }
                if (active.input) {
                    if ((active.inputOffset || suffix) && typeof document !== "undefined" && document.activeElement === active.input)
                        this.focusSelection = selectedSlot ? { current: this.host.captureFocus?.() } : false;
                    active.input.dataset.sourceFrom = String(next[0].range.utf16From);
                    active.input.dataset.sourceTo = String(next[0].range.utf16To);
                }
            }
        })();
        this.running = run;
        this.notify();
        try {
            await run;
        }
        catch (error) {
            if (this.active !== active || active.recoveryOnly || !this.unchanged(active.basis))
                active.commits.length = 0;
            else if (!validatingReceipt && !retryQueuedInput(error, active))
                // A correction may already be queued when the rejection arrives.
                // Drop only the rejected proposal. The current text remains in
                // the writer, so even an unchanged draft can still be retried.
                active.commits.shift();
            active.failure = this.report(error);
            throw active.failure;
        }
        finally {
            this.running = null;
            this.notify();
        }
        // The accepted prefix is already undoable, but an awaiting command
        // cannot proceed until the newer composition has settled too.
        if (this.active?.composing)
            await this.deferUntilCompositionEnds(() => this.flush());
    }
    /** Keep an empty continuation beside its body in both local and hosted projections. */
    renderLiteral(input: HTMLTextAreaElement, region: WritingLiteral): Node {
        this.bindLiteral(input, region);
        const point = this.continuation;
        if (!point || !matchesLiteral(point.body, region) || this.insertionAt(this.requireMap().map, point.slot.range.from) !== point.slot)
            return input;
        const next = document.createElement("textarea");
        next.className = "literal-input paragraph-input";
        next.rows = 1;
        setUiAttr(next, "aria-label", uiMessage("shell.newParagraphInput"));
        this.bindLiteral(next, point.slot, true);
        const pair = document.createDocumentFragment();
        if (point.slot.range.to <= region.range.from) pair.append(next, input);
        else pair.append(input, next);
        return pair;
    }
    /** Native text input: multiline typing, source selection, shared undo, IME. */
    bindLiteral(input: HTMLTextAreaElement, region: WritingLiteral, append = false): () => void {
        input.dataset.personalInputManaged = "literal";
        const binding: InputBinding = { input, region, append, valid: true };
        this.bindings.add(binding);
        input.value = region.text;
        input.spellcheck = false;
        input.dataset.sourceFrom = String(region.range.utf16From);
        input.dataset.sourceTo = String(region.range.utf16To);
        let inputId = personalInputId();
        let tracker = new DocumentNotesInputTracker(input.value), personalRevision = 0;
        let edit: {
            from: number;
            to: number;
            inputType: string;
        } | undefined;
        let composition: {
            tracker: DocumentNotesInputTracker;
            from: number;
            to: number;
        } | undefined;
        const capture = (event?: Event) => {
            const observedEdit = !!event || !!edit;
            const data = event && "data" in event ? (event as InputEvent | CompositionEvent).data : undefined;
            if (composition) {
                tracker = composition.tracker.copy();
                tracker.observe(input.value, { from: composition.from, to: composition.to, inputType: "insertCompositionText" }, data);
            }
            else if (event)
                tracker.observe(input.value, edit, data ?? (event as InputEvent).dataTransfer?.getData("text/plain"));
            else
                tracker.input(input.value, edit);
            edit = undefined;
            if (observedEdit) {
                personalRevision++;
                this.host.onPersonalInput?.(inputId, tracker.recoveryInput(), personalRevision);
            }
            try {
                if (!binding.valid)
                    throw new UiError(uiMessage("writingState.textEntryExpired"));
                const prefix = binding.prefix ?? "";
                this.stageLiteral(binding.region.range, binding.region.text, prefix + input.value + (binding.suffix ?? ""),
                    offsetSelection({ from: input.selectionStart, to: input.selectionEnd }, prefix.length), input, binding.append);
                if (this.active?.input === input) {
                    const active = this.active;
                    active.inputOffset = prefix.length;
                    if (personalRevision)
                        active.personalText = { id: inputId, revision: personalRevision, text: tracker.recoveryInput() };
                    active.acknowledgePersonal = submitted => {
                        if (submitted.id !== inputId || submitted.revision !== personalRevision || composition || edit || !tracker.matches(input.value))
                            return;
                        this.host.onPersonalInput?.(inputId, "", personalRevision);
                        tracker = new DocumentNotesInputTracker(input.value);
                        inputId = personalInputId();
                        personalRevision = 0;
                        active.personalText = undefined;
                    };
                }
            }
            catch (error) {
                this.report(error);
            }
            select();
            input.style.height = "auto";
            input.style.height = `${Math.max(input.scrollHeight, 28)}px`;
        };
        const focus = () => {
            if (!binding.valid || binding.handoff)
                return;
            const previous = this.active;
            if (previous?.input === input) {
                select();
                return;
            }
            if (previous && (this.running || previous.composing || pendingLiteral(previous))) {
                // The next field may gain focus and a caret before the previous
                // one settles. Keep it selectable but do not accept edits yet.
                input.readOnly = true;
                const handoff = binding.handoff = this.flush();
                const release = () => {
                    if (binding.handoff !== handoff)
                        return false;
                    binding.handoff = undefined;
                    if (this.disposed || !this.bindings.has(binding))
                        return false;
                    input.readOnly = !binding.valid;
                    return binding.valid && input.isConnected && document.activeElement === input;
                };
                void handoff.then(() => {
                    if (release()) focus();
                }, () => {
                    if (release() && this.active === previous && previous.input?.isConnected)
                        previous.input.focus();
                });
                return;
            }
            this.active = null;
            capture();
        };
        const compositionstart = () => {
            if (input.readOnly || this.active?.input !== input) return;
            capture();
            composition = { tracker: tracker.copy(), from: input.selectionStart, to: input.selectionEnd };
            this.compositionStart();
        };
        const compositionend = (event: CompositionEvent) => {
            if (!composition) return;
            capture(event);
            composition = undefined;
            this.compositionEnd();
        };
        const blur = () => {
            if (this.active?.input === input && !this.active.composing) {
                void this.flush().then(() => {
                    if (this.active?.input === input && this.active.text === this.active.acceptedText && typeof document !== "undefined" && document.activeElement !== input) {
                        this.active = null;
                        this.notify();
                    }
                }).catch(() => undefined);
            }
        };
        const select = () => this.syncLiteralSelection(binding);
        const keydown = (event: KeyboardEvent) => {
            if (input.readOnly || event.isComposing || this.state.composing)
                return;
            if ((event.ctrlKey || event.metaKey) && ["z", "y"].includes(event.key.toLowerCase())) {
                event.preventDefault();
                void (event.key.toLowerCase() === "y" || event.shiftKey ? this.redo() : this.undo()).catch(error => this.report(error));
            }
            else if ((event.ctrlKey || event.metaKey) && ["b", "i"].includes(event.key.toLowerCase())) {
                event.preventDefault();
                select();
                const format = event.key.toLowerCase() === "b" ? "strong" : "emph";
                void this.execute(() => ({ kind: "setInline", range: this.selectionRange(), format })).catch(error => this.report(error));
            }
            else if (event.key === "Enter" && !event.shiftKey && !(event.ctrlKey || event.metaKey || event.altKey)) {
                const enclosingList = (range: WritingRange) => this.map?.structures.filter(item => ["bulletListItem", "numberedListItem"].includes(item.kind) && item.body && item.body.utf16From <= range.utf16From && item.body.utf16To >= range.utf16To).sort((a, b) => a.range.utf16To - a.range.utf16From - (b.range.utf16To - b.range.utf16From))[0] ?? null;
                if (enclosingList(binding.region.range)) {
                    event.preventDefault();
                    capture();
                    const at = input.selectionStart;
                    void this.execute(() => {
                        const structure = enclosingList(this.active?.region.range ?? binding.region.range);
                        if (!structure)
                            throw new UiError(uiMessage("writingState.listItemChanged"));
                        return { kind: "listEdit", range: structure.range, action: { kind: "split", at } };
                    }).catch(error => this.report(error));
                }
                else if (binding.region.role === "body" || binding.append) {
                    event.preventDefault();
                    edit = { from: input.selectionStart, to: input.selectionEnd, inputType: "insertText" };
                    input.setRangeText("\n\n", input.selectionStart, input.selectionEnd, "end");
                    capture();
                }
            }
        };
        const beforeinput = (event: InputEvent) => {
            if (input.readOnly) {
                event.preventDefault();
                return;
            }
            if (event.inputType === "historyUndo" || event.inputType === "historyRedo") {
                event.preventDefault();
                void (event.inputType === "historyUndo" ? this.undo() : this.redo()).catch(error => this.report(error));
            }
            else
                edit = { from: input.selectionStart, to: input.selectionEnd, inputType: event.inputType };
        };
        input.addEventListener("focus", focus);
        input.addEventListener("input", capture);
        input.addEventListener("compositionstart", compositionstart);
        input.addEventListener("compositionend", compositionend);
        input.addEventListener("blur", blur);
        input.addEventListener("select", select);
        input.addEventListener("click", select);
        input.addEventListener("keyup", select);
        input.addEventListener("keydown", keydown);
        input.addEventListener("beforeinput", beforeinput);
        if (this.focusSelection)
            this.restoreLiteralFocus(binding, this.focusSelection);
        return () => { this.bindings.delete(binding); input.removeEventListener("focus", focus); input.removeEventListener("input", capture); input.removeEventListener("compositionstart", compositionstart); input.removeEventListener("compositionend", compositionend); input.removeEventListener("blur", blur); input.removeEventListener("select", select); input.removeEventListener("click", select); input.removeEventListener("keyup", select); input.removeEventListener("keydown", keydown); input.removeEventListener("beforeinput", beforeinput); };
    }
    private restoreLiteralFocus(binding: InputBinding, schedule: Exclude<WritingController["focusSelection"], false>): void {
        const { input, region } = binding, { range } = region, selected = this.host.editor.selection;
        if (selected.from < range.utf16From || selected.to > range.utf16To)
            return;
        // Filter before scheduling. The local host queues every callback,
        // whereas the hosted view retains only the last callback.
        const slot = this.literalSlot;
        if (slot && !matchesLiteral(region, slot))
            return;
        const from = literalTextOffset(range.raw, region.text, selected.from - range.utf16From);
        const to = literalTextOffset(range.raw, region.text, selected.to - range.utf16From);
        if (from == null || to == null)
            return;
        const snapshot = this.snapshot;
        const focusInput = () => {
            const now = this.host.editor.selection, map = this.currentMap()?.map;
            if (this.focusSelection !== schedule || (typeof schedule !== "function" && schedule.current?.() === false)
                || this.literalSlot !== slot || this.selectionUnproven
                || !input.isConnected || !binding.valid || !this.bindings.has(binding)
                || !map || !this.isSnapshotCurrent(snapshot) || !exactWritingRange(snapshot.source, range)
                || now.from !== selected.from || now.to !== selected.to)
                return;
            if (!this.hasLiteral(map, region, binding.append))
                return;
            if (!slot && typeof schedule === "function") {
                const insertion = this.insertionAt(map, utf8Offset(snapshot.source, selected.from))?.range;
                const contains = (item: WritingRange) => item.writable && item.utf16From <= selected.from && item.utf16To >= selected.to;
                const count = map.literalRegions.filter(item => contains(item.range)).length;
                if (count + (insertion && contains(insertion) ? 1 : 0) !== 1)
                    return;
            }
            this.focusSelection = false;
            input.setSelectionRange(from, to);
            input.focus();
        };
        if (typeof schedule === "function") schedule(focusInput);
        else requestAnimationFrame(focusInput);
    }
    bindBodyInput(input: HTMLTextAreaElement): () => void {
        const range = this.requireMap().map.bodyInsertion;
        if (!range?.writable)
            throw new UiError(uiMessage("writingState.safeBodyInsertionMissing"));
        setUiAttr(input, "placeholder", this.map?.literalRegions.length ? uiMessage("shell.continueWritingPlaceholder") : uiMessage("shell.startWritingPlaceholder"));
        setUiAttr(input, "aria-label", uiMessage("shell.newParagraphInput"));
        return this.bindLiteral(input, bodyInsertionLiteral(range), true);
    }
    /** Caller additionally requires a writable node in the current native tree. */
    regionForOrigin(origin: {
        isMain: boolean;
        utf16From: number;
        utf16To: number;
        raw: string;
    } | null | undefined): WritingLiteral | null {
        const basis = this.currentMap();
        if (!basis || !origin?.isMain || basis.source.slice(origin.utf16From, origin.utf16To) !== origin.raw)
            return null;
        const matches = basis.map.literalRegions.filter(region => region.range.writable && region.range.utf16From <= origin.utf16From && region.range.utf16To >= origin.utf16To && exactWritingRange(basis.source, region.range));
        return matches.length === 1 ? matches[0] : null;
    }
    structure(kind?: string): WritingStructure | null {
        if (this.selectionUnproven)
            return null;
        const selection = this.host.editor.selection;
        return this.map?.structures.filter(item => (!kind || item.kind === kind) && item.range.utf16From <= selection.from && item.range.utf16To >= selection.to).sort((a, b) => a.range.utf16To - a.range.utf16From - (b.range.utf16To - b.range.utf16From))[0] ?? null;
    }
    private checkSelection(): void {
        this.syncLiteralSelection();
        if (this.selectionUnproven || this.state.pending)
            throw new UiError(uiMessage("writingState.selectionSourceUnproven"));
    }
    selectionRange(options?: { allowCaret: boolean }): WritingRange {
        this.checkSelection();
        const basis = this.requireMap();
        let selection = this.host.editor.selection;
        if (this.active && this.active.basis.source === basis.source) {
            const active = this.active, from = literalSourceOffset(active.region.range.raw, active.acceptedText, active.selection.from), to = literalSourceOffset(active.region.range.raw, active.acceptedText, active.selection.to);
            if (from == null || to == null)
                throw new UiError(uiMessage("writingState.selectionSourceUnproven"));
            selection = { from: active.region.range.utf16From + from, to: active.region.range.utf16From + to };
        }
        if (selection.from === selection.to && !options?.allowCaret)
            throw new UiError(uiMessage("writingState.selectTextBeforeFormatting"));
        return writingRange(basis.source, selection.from, selection.to);
    }
    isBodyInsertionSelection(range: WritingRange): boolean {
        const selected = this.appendSelection;
        if (!selected && (typeof this.focusSelection !== "function" || range.from !== range.to)) return false;
        const { map, source } = this.requireMap(), slot = this.insertionAt(map, range.from)?.range;
        if (!selected) {
            // The ribbon can be used before the view binds a textarea, or a
            // later focus can cancel its callback. Recheck the retained field
            // against the current map instead of inferring it from EOF.
            const origin = this.literalSlot;
            if (origin) {
                const append = origin.role === "bodyInsertion";
                if (origin.range.from > range.from || origin.range.to < range.to
                    || !exactWritingRange(source, origin.range) || !this.hasLiteral(map, origin, append))
                    throw new UiError(uiMessage("writingState.selectionSourceUnproven"));
                return append;
            }
            if (!slot?.writable || slot.from !== range.from) return false;
            if (slot.to !== range.to || !exactWritingRange(source, slot)
                || map.literalRegions.some(item => item.range.writable && item.range.from <= range.from && item.range.to >= range.to))
                throw new UiError(uiMessage("writingState.selectionSourceUnproven"));
            return true;
        }
        if (!this.isSnapshotCurrent(selected.snapshot) || !slot?.writable || slot.from !== selected.at
            || range.from !== selected.at || range.to !== selected.at)
            throw new UiError(uiMessage("writingState.selectionSourceUnproven"));
        return true;
    }
    insertionPoint(): number {
        this.checkSelection();
        const { source, map } = this.requireMap();
        if (!map.syntaxValid || map.unavailableReason)
            throw new UiError(map.unavailableReason ? descriptionUiText(map.unavailableReason) : uiMessage("writingState.safeBodyInsertionMissing"));
        const { from, to } = this.host.editor.selection;
        if (from !== to || !sourceBoundary(source, from)) throw new UiError(uiMessage("writingState.safeBodyInsertionMissing"));
        return utf8Offset(source, from);
    }
    dispose(): void {
        this.disposed = true;
        clearTimeout(this.timer);
        this.stopObserve();
        this.bindings.clear();
        this.surfaces.clear();
        this.closeGuards.clear();
        this.cancelDeferred();
    }
}
