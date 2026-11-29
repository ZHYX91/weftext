import { EditorSelection, StateEffect, type EditorState } from "@codemirror/state";
import { EditorView, getDialog, runScopeHandlers, showDialog, type Panel, type ViewUpdate } from "@codemirror/view";
import { closeSearchPanel, findNext, findPrevious, getSearchQuery, replaceAll, replaceNext, search, searchKeymap, searchPanelOpen, SearchQuery, selectMatches, setSearchQuery } from "@codemirror/search";
import { LocaleScope, message, uiTextValue } from "./ui-locale";

/** Library phrase identities stay fixed; their text comes from the same product catalog. */
const phraseKeys = {
    Find: "editor.cmFind", Replace: "editor.cmReplaceInput", next: "editor.cmNext", previous: "editor.cmPrevious", all: "editor.cmAllMatches",
    "match case": "editor.cmMatchCase", regexp: "editor.cmRegexp", "by word": "editor.cmWholeWord", replace: "editor.cmReplaceAction", "replace all": "editor.cmReplaceAll", close: "editor.cmClose",
    "Go to line": "editor.cmGoToLine", go: "editor.cmGo", "replaced match on line $": "editor.cmReplacedMatchLine", "replaced $ matches": "editor.cmReplacedMatchCount",
    "current match": "editor.cmCurrentMatch", "on line": "editor.cmOnLine", "Selection deleted": "editor.cmSelectionDeleted",
} as const;

export function sourceSearchPhrases(): Record<string, string> {
    const phrases: Record<string, string> = {};
    for (const [phrase, key] of Object.entries(phraseKeys)) Object.defineProperty(phrases, phrase, { enumerable: true, get: () => uiTextValue(message(key)) });
    // CodeMirror rebuilds its view when the phrases facet changes. Keep this
    // mapping fixed, and resolve a product label only when state.phrase reads it.
    return Object.freeze(phrases);
}

// Visual Writing can lock the source surface while its explicit Undo still works.
function canReplace(state: EditorState): boolean { return !state.readOnly && state.facet(EditorView.editable); }

const sourceFindMiss = StateEffect.define<null>();

function withFindFeedback(command: (view: EditorView) => boolean) {
    return (view: EditorView): boolean => {
        const found = command(view);
        if (!found && searchPanelOpen(view.state) && getSearchQuery(view.state).valid)
            view.dispatch({ effects: sourceFindMiss.of(null) });
        return found;
    };
}

const findNextWithFeedback = withFindFeedback(findNext);
const findPreviousWithFeedback = withFindFeedback(findPrevious);

/** This panel translates owned labels without replacing a field or dispatching a search edit. */
class LocalizedSearchPanel implements Panel {
    readonly dom = document.createElement("div");
    private readonly scope = new LocaleScope();
    private readonly find = document.createElement("input");
    private readonly replacement = document.createElement("input");
    private readonly caseSensitive = document.createElement("input");
    private readonly regexp = document.createElement("input");
    private readonly wholeWord = document.createElement("input");
    private readonly replacementRow = document.createElement("span");
    private readonly feedback = document.createElement("div");
    private readonly noMatch = document.createElement("div");
    private clearNoMatch?: () => void;
    private readonly matchControls: HTMLButtonElement[] = [];
    private clearPatternError?: () => void;
    private query: SearchQuery;
    private composingInput: HTMLInputElement | null = null;
    constructor(private readonly view: EditorView) {
        this.query = getSearchQuery(view.state);
        this.dom.className = "cm-search";
        this.find.name = "search"; this.find.className = "cm-textfield"; this.find.setAttribute("main-field", "true");
        this.replacement.name = "replace"; this.replacement.className = "cm-textfield";
        for (const [input, key] of [[this.find, "editor.cmFind"], [this.replacement, "editor.cmReplaceInput"]] as const) {
            this.scope.bindAttr(input, "aria-label", message(key)); this.scope.bindAttr(input, "placeholder", message(key));
            input.addEventListener("input", () => this.commit());
            input.addEventListener("compositionstart", () => { this.composingInput = input; });
            const endComposition = () => { if (this.composingInput === input) this.composingInput = null; };
            input.addEventListener("compositionend", endComposition);
            input.addEventListener("blur", endComposition);
        }
        const button = (name: string, key: keyof typeof phraseKeys, command: (view: EditorView) => boolean, requiresPattern = true) => {
            const element = document.createElement("button"); element.type = "button"; element.name = name; element.className = "cm-button";
            if (requiresPattern) this.matchControls.push(element);
            this.scope.bindText(element, message(phraseKeys[key])); element.addEventListener("click", () => command(view)); return element;
        };
        this.dom.append(this.find, button("next", "next", findNextWithFeedback), button("prev", "previous", findPreviousWithFeedback), button("select", "all", selectMatches));
        for (const [input, name, key] of [[this.caseSensitive, "case", "editor.cmMatchCase"], [this.regexp, "re", "editor.cmRegexp"], [this.wholeWord, "word", "editor.cmWholeWord"]] as const) {
            input.type = "checkbox"; input.name = name; input.addEventListener("change", () => this.commit());
            const label = document.createElement("label"); label.append(input); this.scope.bindText(label, message(key)); this.dom.append(label);
        }
        this.replacementRow.append(document.createElement("br"), this.replacement, button("replace", "replace", view => canReplace(view.state) && replaceNext(view)), button("replaceAll", "replace all", view => canReplace(view.state) && replaceAll(view)));
        const close = button("close", "close", closeSearchPanel, false); this.scope.bindAttr(close, "aria-label", message("editor.cmClose"));
        this.feedback.id = `source-search-pattern-${crypto.randomUUID()}`;
        this.feedback.className = "cm-search-pattern-error";
        this.feedback.setAttribute("role", "status");
        this.noMatch.className = "cm-search-no-match";
        this.noMatch.setAttribute("role", "status");
        this.dom.append(this.replacementRow, close, this.feedback, this.noMatch);
        this.dom.addEventListener("keydown", event => {
            if (event.isComposing || event.keyCode === 229 || (this.composingInput && event.target === this.composingInput))
                return;
            if (runScopeHandlers(view, event, "search-panel")) event.preventDefault();
            else if (event.key === "Enter") {
                if (event.target === this.find) { event.preventDefault(); if (!this.clearPatternError) (event.shiftKey ? findPreviousWithFeedback : findNextWithFeedback)(view); }
                else if (event.target === this.replacement) { event.preventDefault(); if (!this.clearPatternError && canReplace(view.state)) replaceNext(view); }
            }
        });
        this.setQuery(this.query); this.updateReadOnly(view.state);
    }
    private commit(): void {
        const query = new SearchQuery({ search: this.find.value, replace: this.replacement.value, caseSensitive: this.caseSensitive.checked, regexp: this.regexp.checked, wholeWord: this.wholeWord.checked, literal: this.query.literal, test: this.query.test });
        if (!query.eq(this.query)) {
            this.query = query;
            this.updatePatternError();
            this.resetNoMatch();
            this.view.dispatch({ effects: setSearchQuery.of(query) });
        }
    }
    private setQuery(query: SearchQuery): void {
        this.query = query; this.find.value = query.search; this.replacement.value = query.replace;
        this.caseSensitive.checked = query.caseSensitive; this.regexp.checked = query.regexp; this.wholeWord.checked = query.wholeWord;
        this.updatePatternError();
        this.resetNoMatch();
    }
    private resetNoMatch(): void {
        this.clearNoMatch?.();
        this.clearNoMatch = undefined;
        this.noMatch.textContent = "";
    }
    private updatePatternError(): void {
        const invalid = this.query.regexp && this.query.search.length > 0 && !this.query.valid;
        if (invalid === Boolean(this.clearPatternError)) return;
        for (const control of this.matchControls) control.disabled = invalid;
        if (invalid) {
            const feedback = message("editor.cmInvalidPattern");
            this.find.setAttribute("aria-invalid", "true");
            this.find.setAttribute("aria-describedby", this.feedback.id);
            const unbindText = this.scope.bindText(this.feedback, feedback);
            const unbindValidity = this.scope.bindValidity(this.find, feedback);
            this.clearPatternError = () => { unbindText(); unbindValidity(); };
        } else {
            this.clearPatternError?.();
            this.clearPatternError = undefined;
            this.feedback.textContent = "";
            this.find.setCustomValidity("");
            this.find.removeAttribute("aria-invalid");
            this.find.removeAttribute("aria-describedby");
        }
    }
    private updateReadOnly(state: EditorState): void {
        const hidden = !canReplace(state);
        const returnToFind = hidden && this.replacementRow.contains(this.view.root.activeElement);
        this.replacementRow.hidden = hidden;
        if (returnToFind) this.find.focus({ preventScroll: true });
    }
    update(update: ViewUpdate): void {
        if (update.docChanged && this.clearNoMatch) this.resetNoMatch();
        for (const transaction of update.transactions) for (const effect of transaction.effects) {
            if (effect.is(setSearchQuery) && !effect.value.eq(this.query)) this.setQuery(effect.value);
            if (effect.is(sourceFindMiss)) this.clearNoMatch ??= this.scope.bindText(this.noMatch, message("everyday.noMatches"));
        }
        if (canReplace(update.startState) !== canReplace(update.state)) this.updateReadOnly(update.state);
    }
    mount(): void { this.find.select(); }
    destroy(): void { this.scope.dispose(); }
}

export const localizedSourceSearch = [
    search({ createPanel: view => new LocalizedSearchPanel(view) }),
    EditorView.baseTheme({ ".cm-search-pattern-error, .cm-goto-line-error": { color: "var(--danger, currentColor)" } }),
];

const gotoLinePattern = /^([+-])?(\d+)?(:\d+)?(%)?$/;
const gotoLineGraphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });

/** Keep CodeMirror’s jump semantics, but retain the dialog on invalid input. */
export function localizedGotoLine(view: EditorView): boolean {
    const open = getDialog(view, "cm-goto-line");
    if (open) { open.dom.querySelector<HTMLInputElement>('input[name="line"]')?.select(); return true; }
    const startState = view.state, scope = new LocaleScope();
    const { close, result } = showDialog(view, {
        class: "cm-goto-line", focus: true,
        content: () => {
            const form = document.createElement("form"), label = document.createElement("label"), input = document.createElement("input"), submit = document.createElement("button");
            input.type = "text"; input.name = "line"; input.value = String(startState.doc.lineAt(startState.selection.main.head).number);
            scope.bindText(label, message("editor.cmGoToLine")); scope.bindAttr(input, "aria-label", message("editor.cmGoToLine")); label.append(input);
            submit.type = "submit"; scope.bindText(submit, message("editor.cmGo"));
            const feedback = document.createElement("div");
            feedback.className = "cm-goto-line-error"; feedback.id = `source-goto-line-${crypto.randomUUID()}`;
            feedback.setAttribute("role", "status");
            let clearMessage: (() => void) | undefined;
            let composing = false;
            const clear = () => {
                clearMessage?.(); clearMessage = undefined; feedback.textContent = "";
                input.removeAttribute("aria-invalid"); input.removeAttribute("aria-describedby");
            };
            const accept = () => {
                if (gotoLinePattern.test(input.value)) return true;
                input.setAttribute("aria-invalid", "true");
                input.setAttribute("aria-describedby", feedback.id);
                clearMessage ??= scope.bindText(feedback, message("editor.cmInvalidLine"));
                input.focus();
                return false;
            };
            input.addEventListener("input", clear);
            input.addEventListener("compositionstart", () => { composing = true; });
            input.addEventListener("compositionend", () => { composing = false; });
            input.addEventListener("blur", () => { composing = false; });
            // CodeMirror handles Enter directly as well as native form submission.
            // Intercept both paths before they close the dialog on invalid input.
            const block = (event: Event) => { event.preventDefault(); event.stopImmediatePropagation(); };
            form.addEventListener("keydown", event => {
                if (event.key !== "Enter" && event.key !== "Escape") return;
                if (composing || event.isComposing || event.keyCode === 229) {
                    event.stopImmediatePropagation();
                } else if (event.key === "Enter" && !accept()) {
                    block(event);
                }
            }, true);
            form.addEventListener("submit", event => { if (composing || !accept()) block(event); }, true);
            form.append(label, submit, feedback); return form;
        },
    });
    const closeButton = getDialog(view, "cm-goto-line")?.dom.querySelector<HTMLButtonElement>(".cm-dialog-close");
    if (closeButton) scope.bindAttr(closeButton, "aria-label", message("editor.cmClose"));
    void result.then(form => {
        const input = form?.elements.namedItem("line"), match = input instanceof HTMLInputElement && gotoLinePattern.exec(input.value);
        if (!match) { view.dispatch({ effects: close }); return; }
        const start = startState.doc.lineAt(startState.selection.main.head), [, sign, number, column, percent] = match;
        let line = number ? Number(number) : start.number;
        if (number && percent) line = Math.round(startState.doc.lines * (line / 100 * (sign === "-" ? -1 : 1) + (sign ? start.number / startState.doc.lines : 0)));
        else if (number && sign) line = line * (sign === "-" ? -1 : 1) + start.number;
        const target = view.state.doc.line(Math.max(1, Math.min(view.state.doc.lines, line)));
        const offset = Math.max(0, Math.min(column ? Number(column.slice(1)) : 0, target.length));
        // Keep existing UTF-16 columns where valid. At an interior offset use
        // the same trailing grapheme boundary Chromium uses when typing.
        const cluster = offset > 0 && offset < target.length
            ? gotoLineGraphemes.segment(target.text).containing(offset) : undefined;
        const position = target.from + (cluster && cluster.index !== offset ? cluster.index + cluster.segment.length : offset);
        view.dispatch({ effects: [close, EditorView.scrollIntoView(position, { y: "center" })], selection: EditorSelection.cursor(position) });
    }).finally(() => scope.dispose());
    return true;
}


/** Keep CodeMirror shortcuts and their scopes, with localized owned feedback. */
export const sourceSearchKeymap = searchKeymap.map(binding => {
    if (binding.key === "Mod-Alt-g") return { ...binding, run: localizedGotoLine };
    if (binding.run === findNext) return { ...binding, run: findNextWithFeedback, shift: findPreviousWithFeedback };
    return binding;
});
