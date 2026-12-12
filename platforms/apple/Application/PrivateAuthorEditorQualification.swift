import Foundation
import WebKit

/// The disposable author probes use the actual editor and its existing Save control.
@MainActor
enum PrivateAuthorEditorQualification {
    private enum Failure: Error { case editor, editCommand, saveControl }

    static func state(_ view: WKWebView, focus: Bool = false) async throws -> [String: Any] {
        let value = try await view.callAsyncJavaScript("""
            const editor = document.querySelector("#app .cm-content[contenteditable=true]");
            if (!editor) return null;
            if (focus) editor.focus();
            const save = document.querySelector("#app button[data-command=save]");
            return {source: editor.textContent, focused: document.activeElement === editor,
                documentFocused: document.hasFocus(), visible: editor.getClientRects().length > 0,
                saveReady: !!save && !save.disabled && save.getClientRects().length > 0,
                dirty: !!document.querySelector(".save-state.dirty")};
            """, arguments: ["focus": focus], in: nil, contentWorld: .page)
        guard let snapshot = value as? [String: Any] else { throw Failure.editor }
        return snapshot
    }

    static func replaceText(_ text: String, in view: WKWebView) async throws {
        let changed = try await view.callAsyncJavaScript("""
            const editor = document.querySelector("#app .cm-content[contenteditable=true]");
            if (!editor || !editor.getClientRects().length) return false;
            editor.focus();
            if (document.activeElement !== editor) return false;
            const selection = window.getSelection();
            if (!selection) return false;
            selection.selectAllChildren(editor);
            return document.execCommand("insertText", false, text);
            """, arguments: ["text": text], in: nil, contentWorld: .page)
        guard changed as? Bool == true else { throw Failure.editCommand }
        let deadline = ProcessInfo.processInfo.systemUptime + 3
        repeat {
            let editor = try await state(view)
            if editor["focused"] as? Bool == true, editor["source"] as? String == text,
               editor["dirty"] as? Bool == true { return }
            try await Task.sleep(nanoseconds: 50_000_000)
        } while ProcessInfo.processInfo.systemUptime < deadline
        throw Failure.editor
    }

    static func save(_ view: WKWebView) async throws {
        let clicked = try await view.callAsyncJavaScript("""
            const button = document.querySelector("#app button[data-command=save]");
            if (!button || button.disabled || !button.getClientRects().length) return false;
            button.click();
            return true;
            """, arguments: [:], in: nil, contentWorld: .page)
        guard clicked as? Bool == true else { throw Failure.saveControl }
    }
}
