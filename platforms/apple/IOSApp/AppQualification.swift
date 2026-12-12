import Darwin
import Foundation
import UIKit
import WebKit

/// Linked into the disposable Simulator bundle only. The close signal sends
/// the same button action a user sends on the production screen.
@MainActor
enum IOSApplicationQualification {
    private struct Control {
        let bundle: String
        let executable: String
        let nonce: String
        let support: URL
        let operation: String?

        func file(_ event: String) -> URL {
            support.appendingPathComponent("weftext-ios-\(nonce)-\(event).json", isDirectory: false)
        }
    }

    private static let control: Control? = {
        let arguments = CommandLine.arguments.dropFirst()
        guard let marker = arguments.lastIndex(of: "--weftext-ios-qualification") else { return nil }
        let args = Array(arguments[marker...])
        guard args.count >= 2, let id = UUID(uuidString: args[1]), id.uuidString.lowercased() == args[1],
              let bundle = Bundle.main.bundleIdentifier, bundle.hasPrefix("org.weftext.qa.ios."),
              let executable = Bundle.main.executableURL,
              let support = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first
        else { return nil }
        var operation: String?
        #if WEFTEXT_APPLE_PRIVATE_AUTHOR_QUALIFICATION && targetEnvironment(simulator)
        if args.count == 4, args[2] == "--weftext-ios-private-author",
           let candidate = UUID(uuidString: args[3]), candidate.uuidString.lowercased() == args[3],
           candidate.uuid.6 >> 4 == 4, candidate.uuid.8 >> 6 == 2 {
            operation = args[3]
        }
        #endif
        guard args.count == 2 || operation != nil else { return nil }
        return Control(bundle: bundle, executable: executable.resolvingSymlinksInPath().path,
                       nonce: args[1], support: support, operation: operation)
    }()


    static func unavailable(window: UIWindow?, label: UILabel) {
        guard let control else { return }
        guard visible(window: window, view: label),
              label.text == NSLocalizedString("ProfileUnavailable", comment: "iOS local profile"),
              !FileManager.default.fileExists(atPath: control.support.appendingPathComponent("Weftext").path)
        else { report("failure", ["reason": "missingProfileWindow"]); return }
        report("unavailable", ["visible": true, "missingProfile": true])
    }

    static func verified(window: UIWindow?, surface: NativeWebSurface, close: UIButton) {
        guard let control else { return }
        guard visible(window: window, view: surface.webView), visible(window: window, view: close),
              close.isEnabled, surface.loadState == .finished, surface.webView.url == AppleAppOrigin.entry
        else { report("failure", ["reason": "settledProfileWindow"]); return }
        report("verified", ["visible": true, "navigation": "finished", "platform": "ios",
                            "entry": AppleAppOrigin.entry.absoluteString])
        Task {
            if await signal(control, choices: ["close"]) == "close" { close.sendActions(for: .touchUpInside) }
            else { report("failure", ["reason": "closeSignalMissing"]) }
        }
    }

    private static func signal(_ control: Control, choices: [String]) async -> String? {
        let deadline = ProcessInfo.processInfo.systemUptime + 30
        let nonce = Data(control.nonce.utf8)
        while ProcessInfo.processInfo.systemUptime < deadline && !Task.isCancelled {
            for choice in choices {
                if (try? Data(contentsOf: control.file(choice), options: .mappedIfSafe)) == nonce { return choice }
            }
            try? await Task.sleep(nanoseconds: 100_000_000)
        }
        return nil
    }

    #if WEFTEXT_APPLE_PRIVATE_AUTHOR_QUALIFICATION && targetEnvironment(simulator)
    static var authorOperation: String? { control?.operation }

    private enum AuthorFailure: Error {
        case window, editor, authority, signal, saveUnconfirmed
    }

    static func authorVerified(window: UIWindow?, surface: NativeWebSurface, close: UIButton) {
        guard let control, let operation = control.operation else { return }
        let view = surface.webView
        guard visible(window: window, view: view), visible(window: window, view: close), close.isEnabled,
              surface.loadState == .finished, view.url == AppleAppOrigin.entry else {
            report("failure", ["reason": "privateAuthorWindow"])
            return
        }
        Task {
            do {
                let initial = try await editorState(view, focus: true)
                guard initial["focused"] as? Bool == true, initial["visible"] as? Bool == true,
                      visible(window: window, view: view) else { throw AuthorFailure.editor }
                let refusal = try await view.callAsyncJavaScript("""
                    const bridge = window.weftextNative;
                    const envelope = {schemaVersion: 1, ...bridge.localContract.binding, requestId,
                        kind: "libraryInspect", bodyBase64: "invalid base64"};
                    try { await bridge.call(btoa(JSON.stringify(envelope))); return ""; }
                    catch (error) { return error instanceof Error ? error.message : String(error); }
                    """, arguments: ["requestId": UUID().uuidString.lowercased()], in: nil, contentWorld: .page)
                guard refusal as? String == "operationUnavailable" else { throw AuthorFailure.authority }
                report("authorReady", ["operationId": operation, "editor": initial,
                    "visible": visible(window: window, view: view), "platform": "ios",
                    "navigation": "finished", "entry": AppleAppOrigin.entry.absoluteString,
                    "libraryRejectedBeforeDecode": true])
                switch await signal(control, choices: ["author-save", "close"]) {
                case .some("author-save"):
                    guard visible(window: window, view: view) else { throw AuthorFailure.window }
                    try await PrivateAuthorEditorQualification.replaceText("beta", in: view)
                    try await PrivateAuthorEditorQualification.save(view)
                    let deadline = ProcessInfo.processInfo.systemUptime + 12
                    var confirmed = false
                    while ProcessInfo.processInfo.systemUptime < deadline && visible(window: window, view: view) {
                        let finished = try await editorState(view)
                        if finished["source"] as? String == "beta", finished["dirty"] as? Bool == false,
                           finished["saveReady"] as? Bool == true {
                            report("authorSaved", ["operationId": operation, "editor": finished])
                            confirmed = true
                            break
                        }
                        try await Task.sleep(nanoseconds: 100_000_000)
                    }
                    guard confirmed else { throw AuthorFailure.saveUnconfirmed }
                    try await PrivateAuthorEditorQualification.replaceText("gamma", in: view)
                    let retained = try await editorState(view)
                    guard retained["dirty"] as? Bool == true else { throw AuthorFailure.editor }
                    report("authorDirty", ["operationId": operation, "editor": retained])
                    guard await signal(control, choices: ["close"]) == "close" else { throw AuthorFailure.signal }
                case .some("close"): break
                default: throw AuthorFailure.signal
                }
                guard visible(window: window, view: close), close.isEnabled else { throw AuthorFailure.window }
                close.sendActions(for: .touchUpInside)
            } catch {
                report("failure", ["reason": "privateAuthor", "explanation": String(describing: error)])
            }
        }
    }

    private static func editorState(_ view: WKWebView, focus: Bool = false) async throws -> [String: Any] {
        let snapshot = try await PrivateAuthorEditorQualification.state(view, focus: focus)
        return snapshot.filter { $0.key != "documentFocused" }
    }
    #endif

    static func report(_ event: String, _ facts: [String: Any]) {
        guard let control else { return }
        var record = facts
        record["bundle"] = control.bundle
        record["executable"] = control.executable
        record["nonce"] = control.nonce
        record["pid"] = Int(getpid())
        record["event"] = event
        do {
            try JSONSerialization.data(withJSONObject: record, options: .sortedKeys)
                .write(to: control.file(event), options: .atomic)
        } catch {
            NSLog("Weftext qualification receipt unavailable: %@", String(describing: error))
        }
    }

    private static func visible(window: UIWindow?, view: UIView) -> Bool {
        guard let window else { return false }
        return UIApplication.shared.applicationState == .active && window.isKeyWindow && !window.isHidden
            && view.window === window && !view.isHidden && !view.bounds.isEmpty
    }
}
