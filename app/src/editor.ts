import { newUuid } from "./uuid";
import { disposeUiTree } from "./ui-locale";
import { localizedSourceSearch, sourceSearchKeymap, sourceSearchPhrases } from "./source-search";
import { uiDisplayParameter } from "./ui-locale";
import { message as uiMessage, displayMessage, setUiText, setUiAttr, setUiValidity, uiTextNode, uiTextValue, errorUiText, UiError, type UiText } from "./ui-locale";
import { Annotation, Compartment, EditorState, Prec, StateEffect, StateField, type ChangeDesc, type Extension, type Text, type Transaction } from "@codemirror/state";
import { Decoration, EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter, drawSelection, type DecorationSet } from "@codemirror/view";
import { defaultKeymap, history, historyKeymap, indentWithTab, insertBlankLine, insertNewlineAndIndent, isolateHistory, undo, redo } from "@codemirror/commands";
import { highlightSelectionMatches } from "@codemirror/search";
import { bracketMatching, indentOnInput } from "@codemirror/language";
import type { SyntaxToken } from "./types";
import { currentSourceStyleBasis, sourceStyleDescription, retireSourceStylesEffect, sourceStyleModeEffect, sourceStyles, sourceTokensEffect, type SourceStyleBasis } from "./source-style";
import { sourceCompositionHistory, SourceHistoryRequests, type SourceHistoryCommand } from "./source-history";
import { sourceCodePointCount, sourceLongLines } from "./source-statistics";
import { beginInputCheckpoint, initializeInputHash, inputCheckpoint, inputOriginKind, personalInputId, personalInputProjection, personalTextEffect, restoredInputOrigin, restoreInputOrigin, settleInputCheckpoint, sourceInputCheckpoints, sourceInputOrigin, sourceInputOrigins, type InputOrigin, type PersonalInputProjection, type PersonalText } from "./source-input-origin";
const boundedSourceShaping = EditorView.contentAttributes.compute([sourceLongLines], state => ({ class: state.field(sourceLongLines).length ? "cm-long-line" : "" }));
export interface SourceSelection {
    from: number;
    to: number;
}
export interface SourcePatch {
    from: number;
    to: number;
    expected: string;
    insert: string;
}
export interface SourceReveal extends SourceSelection {
    raw: string;
}
export interface SourceEditorEvent {
    kind: "source" | "selection" | "composition" | "reveal";
    source: string;
    generation: number;
    selection: SourceSelection;
    composing: boolean;
}
/** Native edits use UTF-16 coordinates. Validate every splice before any change. */
export function applySourcePatches(source: string, patches: readonly SourcePatch[]): string {
    const sorted = [...patches].sort((a, b) => a.from - b.from || a.to - b.to);
    let end = -1, previous: SourcePatch | undefined;
    for (const patch of sorted) {
        if (!Number.isSafeInteger(patch.from) || !Number.isSafeInteger(patch.to) || patch.from < 0 || patch.to < patch.from || patch.to > source.length || source.slice(patch.from, patch.to) !== patch.expected)
            throw new UiError(uiMessage("editor.nativeRangeChanged"));
        if (patch.from < end || previous && patch.from === previous.from)
            throw new UiError(uiMessage("editor.nativeRangesOverlap"));
        if (!sourceBoundary(source, patch.from) || !sourceBoundary(source, patch.to))
            throw new UiError(uiMessage("editor.rangeSplitsCharacterOrLineBreak"));
        end = patch.to;
        previous = patch;
    }
    let result = source;
    for (const patch of sorted.reverse())
        result = result.slice(0, patch.from) + patch.insert + result.slice(patch.to);
    return result;
}
export function sourceBoundary(source: string, at: number): boolean {
    if (at <= 0 || at >= source.length)
        return at >= 0 && at <= source.length;
    const before = source.charCodeAt(at - 1), after = source.charCodeAt(at);
    return !(before >= 0xd800 && before <= 0xdbff && after >= 0xdc00 && after <= 0xdfff) && !(before === 13 && after === 10);
}
export const sourceRevealEffect = StateEffect.define<SourceReveal | null>();
const nativeEdit = Annotation.define<boolean>();
const revealField = StateField.define<SourceReveal | null>({
    create: () => null,
    update(value, transaction) {
        if (value && transaction.docChanged) {
            let contained = true;
            transaction.changes.iterChangedRanges((from, to) => {
                if (from < value!.from || to > value!.to)
                    contained = false;
            });
            // Only an edit wholly within the revealed source slot can retain it.
            // Undo/other commands outside the slot retire this display, not its bytes.
            if (!contained)
                value = null;
            else {
                const from = transaction.changes.mapPos(value.from, -1), to = transaction.changes.mapPos(value.to, 1);
                value = { from, to, raw: transaction.newDoc.sliceString(from, to) };
            }
        }
        for (const effect of transaction.effects)
            if (effect.is(sourceRevealEffect)) {
                const next = effect.value;
                value = next && next.from >= 0 && next.to >= next.from && next.to <= transaction.newDoc.length && transaction.newDoc.sliceString(next.from, next.to) === next.raw ? next : null;
            }
        return value;
    },
});
const revealDecorations = StateField.define<DecorationSet>({
    create: () => Decoration.none,
    update(_value, transaction) {
        const reveal = transaction.state.field(revealField);
        if (!reveal)
            return Decoration.none;
        const ranges = [];
        if (reveal.from > 0)
            ranges.push(Decoration.replace({ inclusive: false }).range(0, reveal.from));
        if (reveal.to < transaction.newDoc.length)
            ranges.push(Decoration.replace({ inclusive: false }).range(reveal.to, transaction.newDoc.length));
        return Decoration.set(ranges);
    },
    provide: field => EditorView.decorations.from(field),
});
function localInput(transaction: Transaction) {
    const reveal = transaction.startState.field(revealField);
    if (!reveal || !transaction.docChanged || transaction.annotation(nativeEdit) || transaction.isUserEvent("undo") || transaction.isUserEvent("redo"))
        return transaction;
    let contained = true;
    transaction.changes.iterChangedRanges((from, to) => {
        if (from < reveal.from || to > reveal.to)
            contained = false;
    });
    return contained ? transaction : [];
}
/** The full buffer/history remain in state; only this proven source slot is drawn. */
export const sourceRevealExtensions: Extension = [revealField, revealDecorations, EditorState.transactionFilter.of(localInput), EditorView.atomicRanges.of(view => view.state.field(revealDecorations))];
/** CodeMirror labels these commands just "input". Mark only their synchronous
 * transaction, never unrelated transformations that also use that label. */
function lineBreakCommands(): Extension {
    let active: EditorState | undefined;
    const mark = (command: typeof insertNewlineAndIndent) => (view: EditorView) => {
        const state = view.state;
        active = state;
        try {
            return command({ state, dispatch(transaction) {
                active = undefined;
                view.dispatch(transaction);
            } });
        } finally { active = undefined; }
    };
    const enter = mark(insertNewlineAndIndent);
    return [
        EditorState.transactionExtender.of(transaction =>
            transaction.startState === active && transaction.docChanged && !transaction.annotation(inputOriginKind)
                ? { annotations: inputOriginKind.of("lineBreak") } : null),
        keymap.of([{ key: "Enter", run: enter, shift: enter }, { key: "Mod-Enter", run: mark(insertBlankLine) }]),
    ];
}
/** Keep authored CR characters as source characters instead of normalizing EOL. */
export function createSourceState(source: string, extensions: Extension[] = []): EditorState {
    return EditorState.create({ doc: source, extensions: [EditorState.lineSeparator.of("\n"), ...extensions] });
}
export class SourceEditor {
    view: EditorView;
    private editable = new Compartment();
    private gutters = new Compartment();
    private listeners = new Set<(event: SourceEditorEvent) => void>();
    private inputComposition = false;
    private pendingTokens?: {
        tokens: SyntaxToken[];
        styled: boolean;
        basis: SourceStyleBasis;
    };
    private styleNotice = document.createElement("span");
    private disposed = false;
    private closeFrozen = false;
    private sourceSnapshot?: {
        doc: EditorState["doc"];
        source: string;
    };
    private compositionEpoch = 0;
    private activeCompositionEpoch: number | null = null;
    private historyRequests = new SourceHistoryRequests({
        composing: () => this.inputComposition || !!this.view?.compositionStarted || !!this.view?.composing,
        execute: command => !this.closeFrozen && (command === "undo" ? undo : redo)(this.view),
        settled: () => {
            this.activeCompositionEpoch = null;
            // End the native unit before releasing mode/save or later ordinary
            // typing. This annotation neither changes source nor adds an Undo entry.
            this.view.dispatch({ annotations: isolateHistory.of("after") });
            this.flushTokens();
            this.emit("composition");
        },
    });
    generation = 0;
    authorInputId: string = newUuid();
    markAuthorInput(): string { return this.authorInputId = newUuid(); }
    readonly inputId = personalInputId();
    constructor(source: string, onChange: (source: string, inputId: string, changes: ChangeDesc, previous: Text) => void, save: () => void, personalInputReady?: () => void, authorInputId?: string) {
        if (authorInputId) this.authorInputId = authorInputId;
        this.view = new EditorView({
            state: createSourceState(source, [
                history(), sourceInputOrigins, EditorState.transactionFilter.of(transaction => this.closeFrozen && transaction.docChanged ? [] : transaction), sourceCodePointCount, sourceLongLines, this.gutters.of(lineNumbers()), drawSelection(), highlightActiveLine(), highlightActiveLineGutter(),
                bracketMatching(), indentOnInput(), highlightSelectionMatches(), localizedSourceSearch, EditorState.phrases.of(sourceSearchPhrases()), sourceStyles, sourceRevealExtensions,
                sourceCompositionHistory(() => this.activeCompositionEpoch, transaction => !!transaction.annotation(nativeEdit)),
                this.editable.of(EditorView.editable.of(true)),
                EditorView.lineWrapping, boundedSourceShaping, lineBreakCommands(),
                keymap.of([{ key: "Mod-s", run: () => { save(); return true; } }, { key: "Mod-Shift-z", run: () => this.requestHistory("redo", true), preventDefault: true }, ...defaultKeymap,
                    ...historyKeymap.map(binding => ({ ...binding, run: binding.run === undo ? () => this.requestHistory("undo", true) : binding.run === redo ? () => this.requestHistory("redo", true) : binding.run })), ...sourceSearchKeymap, indentWithTab]),
                EditorView.contentAttributes.of({ spellcheck: "false" }),
                Prec.highest(EditorView.domEventHandlers({
                    keydown: event => {
                        // CodeMirror tries the unshifted binding first when a shifted key reports lowercase z.
                        if (event.key !== "z" || !event.shiftKey || event.altKey || event.ctrlKey === event.metaKey)
                            return false;
                        const apple = /^(Mac|iPad|iPhone|iPod)/.test(navigator.platform);
                        if (!(apple ? event.metaKey : event.ctrlKey))
                            return false;
                        this.requestHistory("redo", true);
                        return true;
                    },
                    beforeinput: (event, view) => {
                        const command = event.inputType === "historyUndo" ? "undo" : event.inputType === "historyRedo" ? "redo" : null;
                        if (!command)
                            return false;
                        // history() otherwise dispatches immediately, even while the
                        // final composition DOM mutation is still waiting to be read.
                        event.preventDefault();
                        if (!view.state.readOnly && view.state.facet(EditorView.editable)) {
                            if (event.isComposing && this.activeCompositionEpoch === null)
                                this.activeCompositionEpoch = ++this.compositionEpoch;
                            this.requestHistory(command, true, event.isComposing);
                        }
                        return true;
                    },
                })),
                EditorView.domEventHandlers({
                    beforeinput: (event, view) => {
                        // A large native contenteditable insertion builds thousands of
                        // DOM lines before CodeMirror can read it back. Use the normal
                        // selection transaction while retaining the complete author text.
                        // Composition still belongs to the browser/input method.
                        if (event.inputType !== "insertText" || !event.data || event.data.length < 64 * 1024 || !event.cancelable || event.defaultPrevented || event.isComposing || this.composing || view.state.readOnly || !view.state.facet(EditorView.editable))
                            return false;
                        event.preventDefault();
                        view.dispatch({ ...view.state.replaceSelection(event.data), userEvent: "input.type", scrollIntoView: true, annotations: isolateHistory.of("full") });
                        return true;
                    },
                }),
                EditorView.updateListener.of(update => {
                    const styleStatus = update.state.field(sourceStyles).status;
                    setUiAttr(this.view.contentDOM, "aria-description", () => sourceStyleDescription(this.view.state));
                    this.styleNotice.hidden = styleStatus !== "pending";
                    if (update.docChanged) {
                        this.pendingTokens = undefined;
                        this.generation++;
                        if (update.transactions.some(transaction => transaction.docChanged && !transaction.isUserEvent("input.commit.result"))) this.markAuthorInput();
                        onChange(this.source, this.authorInputId, update.changes, update.startState.doc);
                        this.emit("source");
                    }
                    if (update.selectionSet)
                        this.emit("selection");
                    if (update.docChanged && update.startState.field(revealField) && !update.state.field(revealField)) {
                        this.view.dom.classList.remove("cm-local-source");
                        setUiAttr(this.view.contentDOM, "aria-label", uiMessage("editor.sourceEditorRangeRetiredLabel"));
                        this.emit("reveal");
                        queueMicrotask(() => {
                            if (!this.revealed)
                                this.view.dispatch({ effects: this.gutters.reconfigure(lineNumbers()) });
                        });
                    }
                }),
                EditorView.domEventObservers({
                    compositionstart: () => { this.inputComposition = true; this.activeCompositionEpoch = ++this.compositionEpoch; this.historyRequests.compositionStart(); this.emit("composition"); },
                    compositionend: () => {
                        this.inputComposition = false;
                        // Keep outside mode/save actions waiting through CM's final DOM
                        // microtask, then apply queued history before releasing them.
                        this.historyRequests.compositionEnd();
                    },
                }),
                EditorView.theme({
                    "&": { height: "100%", fontSize: "15px" },
                    ".cm-content": { fontFamily: "'Noto Sans Mono CJK SC', 'Noto Sans Mono CJK TC', 'DejaVu Sans Mono', monospace", padding: "24px 0 80px", lineHeight: "1.8", caretColor: "var(--accent)" },
                    ".cm-line": { padding: "0 26px" },
                    ".cm-content.cm-long-line": { fontKerning: "none" },
                    ".cm-gutters": { backgroundColor: "transparent", border: "none", color: "var(--muted)", padding: "24px 0 0 10px" },
                    ".cm-activeLine": { backgroundColor: "var(--active-line)" },
                    ".cm-activeLineGutter": { backgroundColor: "transparent", color: "var(--accent)" },
                    ".cm-selectionBackground, &.cm-focused .cm-selectionBackground": { background: "var(--selection) !important" },
                    "&.cm-focused": { outline: "none" },
                    ".cm-scroller": { overflow: "auto" },
                    ".cm-source-style-notice": { position: "absolute", top: "3px", right: "12px", fontSize: "11px", lineHeight: "18px", color: "var(--muted)", backgroundColor: "var(--canvas)", pointerEvents: "none", zIndex: "2" },
                }),
            ]),
        });
        setUiAttr(this.view.contentDOM, "aria-label", uiMessage("editor.source"));
        setUiAttr(this.view.contentDOM, "aria-description", () => sourceStyleDescription(this.view.state));
        this.styleNotice.className = "cm-source-style-notice";
        setUiText(this.styleNotice, uiMessage("editor.styleUpdatePending"));
        this.styleNotice.setAttribute("role", "note");
        this.styleNotice.hidden = true;
        this.view.dom.append(this.styleNotice);
        // Only the hash survives authorization retirement; the original text is
        // never copied into the independent personal-input record.
        const initialCheckpoint = this.view.state.field(sourceInputCheckpoints).confirmed.id;
        if (crypto.subtle)
            void crypto.subtle.digest("SHA-256", new TextEncoder().encode(source)).then(bytes => {
                if (this.disposed)
                    return;
                const hash = [...new Uint8Array(bytes)].map(byte => byte.toString(16).padStart(2, "0")).join("");
                this.view.dispatch(initializeInputHash(initialCheckpoint, hash));
                personalInputReady?.();
            });
    }
    personalInput(): PersonalInputProjection & {
        id: string;
    } { return { id: this.inputId, ...personalInputProjection(this.view.state) }; }
    /** Freeze the submitted CM state before hashing/network awaits; later typing
     * projects against its immutable atoms rather than being reset on receipt. */
    async beginPersonalSave(operationId: string, submitted: string): Promise<void> {
        if (this.disposed || this.source !== submitted)
            throw new UiError(uiMessage("editor.savedProposalChanged"));
        const checkpoint = inputCheckpoint(this.view.state);
        const hash = crypto.subtle ? await crypto.subtle.digest("SHA-256", new TextEncoder().encode(submitted)).then(bytes => [...new Uint8Array(bytes)].map(byte => byte.toString(16).padStart(2, "0")).join("")) : undefined;
        if (this.disposed)
            throw new UiError(uiMessage("editor.retiredSaveBasisRejected"));
        this.view.dispatch(beginInputCheckpoint(operationId, { ...checkpoint, baseHash: hash }));
    }
    settlePersonalSave(operationId: string, committed: boolean): boolean {
        if (this.disposed || this.view.state.field(sourceInputCheckpoints).pending?.operationId !== operationId)
            return false;
        this.view.dispatch(settleInputCheckpoint(operationId, committed));
        return true;
    }
    restorePersonalInput(source: string, origin: InputOrigin, baseHash: string): void {
        if (this.closeFrozen)
            throw new UiError(uiMessage("editor.closeRecoveryFrozen"));
        if (this.view.state.field(sourceInputCheckpoints).confirmed.baseHash !== baseHash)
            throw new UiError(uiMessage("editor.personalRecoveryBaselineMismatch"));
        const restored = restoredInputOrigin(origin, this.view.state.field(sourceInputOrigin));
        this.view.dispatch({ changes: { from: 0, to: this.source.length, insert: source }, userEvent: "input.personal.recovery", annotations: [inputOriginKind.of("protected"), nativeEdit.of(true), isolateHistory.of("full")], effects: restoreInputOrigin.of(restored) });
    }
    get source(): string {
        const doc = this.view.state.doc;
        if (this.sourceSnapshot?.doc !== doc)
            this.sourceSnapshot = { doc, source: doc.toString() };
        return this.sourceSnapshot.source;
    }
    get characterCount(): number { return this.view.state.field(sourceCodePointCount); }
    get selection(): SourceSelection { const main = this.view.state.selection.main; return { from: main.from, to: main.to }; }
    get composing(): boolean { return this.inputComposition || this.view.compositionStarted || this.view.composing || this.historyRequests.composing; }
    get revealed(): SourceReveal | null { return this.view.state.field(revealField); }
    observe(listener: (event: SourceEditorEvent) => void): () => void { this.listeners.add(listener); return () => this.listeners.delete(listener); }
    private emit(kind: SourceEditorEvent["kind"]): void {
        const event = { kind, source: this.source, generation: this.generation, selection: this.selection, composing: this.composing };
        for (const listener of this.listeners)
            listener(event);
    }
    undo(): void { this.requestHistory("undo"); }
    redo(): void { this.requestHistory("redo"); }
    private requestHistory(command: SourceHistoryCommand, sourceSurface = false, composingHint = false): boolean {
        if (this.disposed || this.closeFrozen || sourceSurface && (this.view.state.readOnly || !this.view.state.facet(EditorView.editable)))
            return false;
        return this.historyRequests.request(command, composingHint);
    }
    applyCommitted(source: string): void {
        this.applyPatches(this.source, [{ from: 0, to: this.source.length, expected: this.source, insert: source }], undefined, "input.commit.result");
    }
    apply(from: number, to: number, text: string): void {
        this.applyPatches(this.source, [{ from, to, expected: this.source.slice(from, to), insert: text }], { from: from + text.length, to: from + text.length });
    }
    applyPatches(expectedSource: string, patches: readonly SourcePatch[], selection?: SourceSelection, userEvent = "input.native", isolated = true, personalText?: PersonalText): void {
        if (this.closeFrozen)
            throw new UiError(uiMessage("editor.closeBodyFrozen"));
        if (this.source !== expectedSource)
            throw new UiError(uiMessage("editor.draftChangedOldProposal"));
        const result = applySourcePatches(expectedSource, patches);
        const selected = selection ?? { from: patches[0]?.from ?? this.selection.from, to: patches[0]?.from ?? this.selection.to };
        if (!Number.isSafeInteger(selected.from) || !Number.isSafeInteger(selected.to) || selected.from < 0 || selected.to < selected.from || selected.to > result.length || !sourceBoundary(result, selected.from) || !sourceBoundary(result, selected.to))
            throw new UiError(uiMessage("editor.nativeSelectionInvalid"));
        this.view.dispatch({ changes: [...patches].sort((a, b) => a.from - b.from).map(patch => ({ from: patch.from, to: patch.to, insert: patch.insert })), selection: { anchor: selected.from, head: selected.to }, userEvent, effects: personalText ? personalTextEffect.of(personalText) : [], annotations: [nativeEdit.of(true), inputOriginKind.of("protected"), ...(isolated ? [isolateHistory.of("full")] : [])] });
    }
    insert(before: string, after = "", placeholder = ""): void {
        if (this.closeFrozen)
            throw new UiError(uiMessage("editor.closeInsertionFrozen"));
        const selection = this.view.state.selection.main;
        const selected = this.view.state.sliceDoc(selection.from, selection.to);
        const body = selected || placeholder;
        this.view.dispatch({
            // Wrapping never reclassifies selected old source as new author input.
            changes: selected ? [{ from: selection.from, insert: before }, { from: selection.to, insert: after }] : { from: selection.from, to: selection.to, insert: before + body + after },
            selection: { anchor: selection.from + before.length, head: selection.from + before.length + body.length },
            userEvent: "input",
            annotations: [inputOriginKind.of("author"), isolateHistory.of("full")],
        });
        this.view.focus();
    }
    syntaxBasis(): SourceStyleBasis { return currentSourceStyleBasis(this.view.state); }
    tokens(tokens: SyntaxToken[], styled: boolean, basis: SourceStyleBasis): boolean {
        const current = this.syntaxBasis();
        if (this.disposed || basis.source !== current.source || basis.generation !== current.generation || basis.epoch !== current.epoch)
            return false;
        if (this.composing) {
            this.pendingTokens = { tokens, styled, basis };
            return true;
        }
        this.pendingTokens = undefined;
        this.view.dispatch({ effects: sourceTokensEffect.of({ tokens, styled, basis }) });
        return true;
    }
    clearTokens(): void { this.pendingTokens = undefined; this.historyRequests.retire(); this.view.dispatch({ effects: retireSourceStylesEffect.of(null) }); }
    styleMode(styled: boolean): void {
        if (this.pendingTokens)
            this.pendingTokens.styled = styled;
        this.view.dispatch({ effects: sourceStyleModeEffect.of(styled) });
    }
    private flushTokens(): void {
        const pending = this.pendingTokens;
        if (pending && !this.composing && !this.disposed)
            this.tokens(pending.tokens, pending.styled, pending.basis);
    }
    destroy(): void { this.disposed = true; this.pendingTokens = undefined; this.historyRequests.dispose(); disposeUiTree(this.view.dom); this.view.destroy(); }
    freezeForClose(): boolean {
        if (this.disposed || this.composing)
            return false;
        this.closeFrozen = true;
        this.readOnly(true);
        return true;
    }
    thawAfterClose(readOnly: boolean): void { this.closeFrozen = false; this.readOnly(readOnly); }
    readOnly(value: boolean): void {
        value ||= this.closeFrozen;
        if (value && this.view.state.facet(EditorView.editable))
            this.historyRequests.retire();
        this.view.dispatch({ effects: this.editable.reconfigure(EditorView.editable.of(!value)) });
    }
    reveal(range: SourceReveal, expectedSource = this.source): boolean {
        if (this.composing || expectedSource !== this.source || !sourceBoundary(this.source, range.from) || !sourceBoundary(this.source, range.to) || range.from < 0 || range.to < range.from || range.to > this.source.length || this.source.slice(range.from, range.to) !== range.raw)
            return false;
        this.view.dispatch({ effects: [sourceRevealEffect.of(range), this.gutters.reconfigure([])], selection: { anchor: range.from, head: range.to } });
        this.view.dom.classList.add("cm-local-source");
        setUiAttr(this.view.contentDOM, "aria-label", uiMessage("editor.currentConstructSourceLabel"));
        return true;
    }
    clearReveal(): void {
        if (this.composing)
            return;
        this.view.dispatch({ effects: [sourceRevealEffect.of(null), this.gutters.reconfigure(lineNumbers())] });
        this.view.dom.classList.remove("cm-local-source");
        setUiAttr(this.view.contentDOM, "aria-label", uiMessage("editor.source"));
    }
    select(from: number, to: number, focus = true): void {
        this.view.dispatch({ selection: { anchor: from, head: to }, effects: EditorView.scrollIntoView(from, { y: "center" }) });
        if (focus)
            this.view.focus();
    }
    mount(parent: HTMLElement): void { parent.append(this.view.dom); this.view.requestMeasure(); }
}
