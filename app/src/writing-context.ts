import { StateEffect } from "@codemirror/state";
import { EditorView, showTooltip } from "@codemirror/view";
import type { SourceEditor } from "./editor";
import { everydayWritingCommands } from "./everyday-writing";
import { openEverydayMenu } from "./everyday-ui";
import { insertWritingLink } from "./writing-controls";
import type { WritingController } from "./writing";
import { disposeUiTree, errorUiText, message, setUiAttr, setUiText, type UiText } from "./ui-locale";

/** Never capture a slash typed in a formula, path, code block or IME session. */
export function installWritingContext(editor: SourceEditor, writing: WritingController, writable: () => boolean,
    notify: (text: UiText) => void, insertQuery?: () => Promise<void>, annotate?: () => Promise<void>, extract?: () => Promise<void>): void {
    const atBlankRoot = (view: EditorView) => {
        const pos = view.state.selection.main.head, line = view.state.doc.lineAt(pos), map = writing.map;
        if (!view.state.selection.main.empty || line.text.trim() || !map?.syntaxValid || map.unavailableReason) return false;
        if (map.bodyInsertion?.utf16From === pos) return true;
        const source = writing.snapshot.source;
        const after = map.bodyBlocks.find(block => block.range.utf16From >= pos);
        return !!after && !source.slice(pos, after.range.utf16From).trim();
    };
    const allowed = (view: EditorView) => writable() && !editor.composing && !writing.state.composing
        && !view.state.readOnly && view.state.facet(EditorView.editable);
    const menu = (typedSlash = false) => {
        const commands = everydayWritingCommands(writing, true, insertQuery).filter(command => command.id.startsWith("insert-"));
        if (typedSlash) {
            const snapshot = writing.snapshot, pos = editor.selection.from;
            commands.push({ id: "literal-slash", label: message("writing.literalSlash"), run: () => {
                if (!allowed(editor.view) || !writing.isSnapshotCurrent(snapshot) || editor.selection.from !== pos || editor.selection.to !== pos) return;
                editor.view.dispatch(editor.view.state.replaceSelection("/"), { userEvent: "input.type" });
                editor.view.focus();
            } });
        }
        openEverydayMenu(message("shell.insertBlockActions"), commands, notify);
    };
    const button = (label: UiText, text: UiText, run: () => void | Promise<void>) => {
        const element = document.createElement("button");
        element.type = "button";
        setUiText(element, text);
        setUiAttr(element, "aria-label", label);
        setUiAttr(element, "title", label);
        element.onmousedown = event => event.preventDefault();
        element.onclick = () => {
            if (allowed(editor.view)) void Promise.resolve().then(run).catch(error => notify(error instanceof Error ? errorUiText(error) : String(error)));
        };
        return element;
    };
    editor.view.dispatch({ effects: StateEffect.appendConfig.of([
        EditorView.domEventHandlers({ keydown(event, view) {
            if (event.key !== "/" || event.altKey || event.ctrlKey || event.metaKey || event.isComposing || event.keyCode === 229 || !allowed(view) || !atBlankRoot(view)) return false;
            event.preventDefault();
            menu(true);
            return true;
        } }),
        showTooltip.compute(["selection", "doc"], state => {
            const range = state.selection.main;
            if (state.readOnly || !state.facet(EditorView.editable) || range.empty && state.doc.lineAt(range.head).text.trim()) return null;
            return { pos: range.empty ? range.head : range.from, above: !range.empty, create(view: EditorView) {
                const dom = document.createElement("div");
                dom.className = "writing-context-tools";
                dom.setAttribute("role", "toolbar");
                setUiAttr(dom, "aria-label", message("shell.currentBodyActions"));
                if (range.empty) {
                    if (atBlankRoot(view)) dom.append(button(message("shell.insertBlockActions"), "+", menu));
                } else {
                    dom.append(button(message("writing.bold"), message("writing.bold"), async () => {
                        await writing.prepareCommand();
                        await writing.execute(() => ({ kind: "setInline", range: writing.selectionRange(), format: "strong" }));
                    }), button(message("writing.addLink"), message("writing.addLink"), () => insertWritingLink(writing)));
                    if (extract) dom.append(button(message("writing.extractNote"), message("writing.extractNote"), extract));
                    if (annotate) dom.append(button(message("localChrome.annotations"), message("localChrome.annotations"), annotate));
                }
                return { dom, destroy: () => disposeUiTree(dom) };
            } };
        }),
    ]) });
}
