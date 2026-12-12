import WebKit
import AppKit
import Darwin
import Foundation

/// Only linked into the disposable qualification bundle. Startup, readiness and
/// window closure still run through the production AppKit entry and its Core.
@MainActor
enum AppQualification {
    private enum Rejected: Error {
        case control, layout, canary, window, lease
        case authorAttachment, authorEditorFocus
    }
    private static var observing = false
    #if WEFTEXT_APPLE_PRIVATE_AUTHOR_QUALIFICATION
    private(set) static var authorOperation: String?
    private static let authorBefore = "alpha"
    private static let authorSaved = "beta"
    private static let authorDraft = "gamma"
    #endif
    private static let directories = ["journal", "drafts", "draft-history", "device-state",
                                      "capture-drafts", "capture-staging", "capture-staging/local"]

    static func beforeLaunch() {
        let args = CommandLine.arguments
        guard args.count > 1 else { return }
        do {
            let prefix = "org.weftext.qa.macos."
            guard let identity = Bundle.main.bundleIdentifier, identity.hasPrefix(prefix),
                  identity.count == prefix.count + 32,
                  identity.dropFirst(prefix.count).utf8.allSatisfy({ (48...57).contains($0) || (97...102).contains($0) })
            else { throw Rejected.control }
            switch args[1] {
            case "--weftext-qa-window":
                guard args.count == 3 else { throw Rejected.control }
                try verifyCanary(args[2])
            #if WEFTEXT_APPLE_PRIVATE_AUTHOR_QUALIFICATION
            case "--weftext-qa-author-window":
                guard args.count == 4, isOperation(args[3]) else { throw Rejected.control }
                authorOperation = args[3]
                try verifyCanary(args[2])
            case "--weftext-qa-author-stage", "--weftext-qa-author-evidence":
                guard args.count == 3, isOperation(args[2]) else { throw Rejected.control }
                if args[1] == "--weftext-qa-author-stage" { try stageAuthor(args[2]) }
                else { report("authorEvidence", try authorFacts(args[2], includeJournal: true)) }
                Darwin.exit(0)
            #endif
            case "--weftext-qa-stage", "--weftext-qa-held", "--weftext-qa-released":
                guard args.count == 2 else { throw Rejected.control }
                if args[1] == "--weftext-qa-stage" { try stage() }
                else { try lease(held: args[1] == "--weftext-qa-held") }
                Darwin.exit(0)
            default: throw Rejected.control
            }
        } catch {
            report("failure", ["reason": String(describing: error)])
            Darwin.exit(1)
        }
    }

    private static func verifyCanary(_ path: String) throws {
        let external = Darwin.open(path, O_RDONLY | O_CLOEXEC | O_NOFOLLOW)
        let reason = errno
        if external >= 0 { Darwin.close(external); throw Rejected.canary }
        guard reason == EACCES || reason == EPERM else { throw Rejected.canary }
        observing = true
        observe("sandbox", ["canaryErrno": Int(reason)])
    }

    #if WEFTEXT_APPLE_PRIVATE_AUTHOR_QUALIFICATION
    private static func isOperation(_ id: String) -> Bool {
        guard let parsed = UUID(uuidString: id), parsed.uuidString.lowercased() == id else { return false }
        let bytes = parsed.uuid
        return bytes.6 >> 4 == 4 && bytes.8 >> 6 == 2
    }

    private static func stageAuthor(_ operation: String) throws {
        _ = try facts()
        let profile = try support().appendingPathComponent("Weftext", isDirectory: true)
        try FileManager.default.createDirectory(
            at: profile.appendingPathComponent("journal/\(operation.prefix(2))"),
            withIntermediateDirectories: false, attributes: [.posixPermissions: 0o700]
        )
        let source = profile.appendingPathComponent("Ordinary.typ")
        guard FileManager.default.createFile(atPath: source.path, contents: Data(authorBefore.utf8),
                                             attributes: [.posixPermissions: 0o600]) else { throw Rejected.layout }
        report("authorStaged", try authorFacts(operation, includeJournal: false))
    }

    private static func authorFacts(_ operation: String, includeJournal: Bool) throws -> [String: Any] {
        let profile = try support().appendingPathComponent("Weftext", isDirectory: true)
        let bucket = profile.appendingPathComponent("journal/\(operation.prefix(2))", isDirectory: true)
        let source = profile.appendingPathComponent("Ordinary.typ")
        var identities: [String: [String: String]] = [:]
        for (name, path, mode) in [("profile", profile, S_IFDIR), ("source", source, S_IFREG),
                                    ("journal", bucket, S_IFDIR)] {
            var state = stat()
            guard lstat(path.path, &state) == 0, state.st_mode & mode_t(S_IFMT) == mode_t(mode),
                  state.st_uid == geteuid(), state.st_mode & 0o777 == (mode == S_IFREG ? 0o600 : 0o700),
                  mode != S_IFREG || state.st_nlink == 1 && state.st_size <= 128 else { throw Rejected.layout }
            identities[name] = ["device": String(state.st_dev), "inode": String(state.st_ino)]
        }
        let body = try String(contentsOf: source, encoding: .utf8)
        var receipt: [String: Any] = ["source": body, "operationId": operation, "identities": identities]
        if includeJournal {
            let names = try FileManager.default.contentsOfDirectory(atPath: bucket.path).sorted()
            guard names == ["commit", "observations", "plan"].map({ "\(operation).\($0).json" })
            else { throw Rejected.layout }
            var records: [String: String] = [:]
            for name in names {
                let path = bucket.appendingPathComponent(name)
                var state = stat()
                guard lstat(path.path, &state) == 0, state.st_mode & mode_t(S_IFMT) == mode_t(S_IFREG),
                      state.st_nlink == 1, state.st_size <= 64 * 1024 else { throw Rejected.layout }
                records[name] = try Data(contentsOf: path).base64EncodedString()
            }
            receipt["journal"] = records
        }
        return receipt
    }

    static func authorVerified(_ window: NSWindow, surface: NativeWebSurface) {
        guard observing, let operation = authorOperation else { return }
        Task {
            do {
                let view = surface.webView
                try verifyAuthorAttachment(window, surface: surface)
                let ready = try await PrivateAuthorEditorQualification.state(view, focus: true)
                guard ready["visible"] as? Bool == true, ready["focused"] as? Bool == true
                else { throw Rejected.authorEditorFocus }
                let refusal = try await view.callAsyncJavaScript("""
                    const bridge = window.weftextNative;
                    const envelope = {schemaVersion: 1, ...bridge.localContract.binding, requestId,
                        kind: "libraryInspect", bodyBase64: "invalid base64"};
                    try { await bridge.call(btoa(JSON.stringify(envelope))); return ""; }
                    catch (error) { return error instanceof Error ? error.message : String(error); }
                    """, arguments: ["requestId": UUID().uuidString.lowercased()], in: nil, contentWorld: .page)
                guard refusal as? String == "operationUnavailable" else { throw Rejected.control }
                var evidence = try authorFacts(operation, includeJournal: false)
                try verifyAuthorAttachment(window, surface: surface)
                evidence["editor"] = ready
                evidence["appActive"] = NSApp.isActive
                evidence["originalKeyWindow"] = window.isKeyWindow && NSApp.keyWindow === window
                evidence["visible"] = window.isVisible
                evidence["attached"] = view.superview === window.contentView
                evidence["inputMechanism"] = "webKitEditingCommand"
                evidence["physicalKeyboardAcceptance"] = "pending"
                evidence["libraryRejectedBeforeDecode"] = true
                evidence["navigation"] = "finished"
                evidence["entry"] = AppleAppOrigin.entry.absoluteString
                observe("authorReady", evidence)

                let command = await Task.detached(operation: { readLine() }).value
                if command == "author-save" {
                    try verifyAuthorAttachment(window, surface: surface)
                    try await PrivateAuthorEditorQualification.replaceText(authorSaved, in: view)
                    try verifyAuthorAttachment(window, surface: surface)
                    try await PrivateAuthorEditorQualification.save(view)
                    let end = ProcessInfo.processInfo.systemUptime + 12
                    var saved: [String: Any]?
                    while ProcessInfo.processInfo.systemUptime < end {
                        try verifyAuthorAttachment(window, surface: surface)
                        let ui = try await PrivateAuthorEditorQualification.state(view)
                        if ui["source"] as? String == authorSaved, ui["dirty"] as? Bool == false,
                           ui["saveReady"] as? Bool == true,
                           let fact = try? authorFacts(operation, includeJournal: true),
                           fact["source"] as? String == authorSaved {
                            saved = fact
                            break
                        }
                        try await Task.sleep(nanoseconds: 100_000_000)
                    }
                    guard let saved else { throw Rejected.layout }
                    observe("authorSaved", saved)
                    try await PrivateAuthorEditorQualification.replaceText(authorDraft, in: view)
                    try verifyAuthorAttachment(window, surface: surface)
                    observe("authorDirty", try await PrivateAuthorEditorQualification.state(view))
                    waitForClose(window)
                } else if command == "close" {
                    try verifyAuthorAttachment(window, surface: surface)
                    closeWindow(window)
                } else {
                    throw Rejected.control
                }
            } catch { failure("authorWindow", ["explanation": String(describing: error)]) }
        }
    }

    private static func verifyAuthorAttachment(_ window: NSWindow, surface: NativeWebSurface) throws {
        let view = surface.webView
        guard window.isVisible, view.window === window, view.superview === window.contentView,
              !view.isHiddenOrHasHiddenAncestor, !view.bounds.isEmpty,
              surface.loadState == .finished, view.url == AppleAppOrigin.entry
        else { throw Rejected.authorAttachment }
    }
    #endif

    static func profileUnavailable(_ window: NSWindow, hasOwner: Bool) {
        guard observing else { return }
        do {
            let root = try support()
            let label = NSLocalizedString("ProfileUnavailable", comment: "")
            let labels = window.contentView?.subviews.compactMap { $0 as? NSTextField } ?? []
            guard !hasOwner, window.isVisible, let status = labels.first(where: {
                $0.window === window && !$0.isHiddenOrHasHiddenAncestor && !$0.bounds.isEmpty && $0.stringValue == label
            }),
                  !FileManager.default.fileExists(atPath: root.appendingPathComponent("Weftext").path)
            else { throw Rejected.window }
            var evidence = windowState(window, view: status)
            evidence["missingProfile"] = true
            evidence["support"] = root.path
            observe("unavailable", evidence)
            waitForClose(window)
        } catch { failure("missingProfileWindow") }
    }

    static func verified(_ window: NSWindow, surface: NativeWebSurface) {
        guard observing else { return }
        do {
            let view = surface.webView
            guard window.isVisible, view.window === window, view.superview === window.contentView,
                  !view.isHiddenOrHasHiddenAncestor, !view.bounds.isEmpty,
                  surface.loadState == .finished, view.url == AppleAppOrigin.entry else { throw Rejected.window }
            let windowEvidence = try facts().merging(windowState(window, view: view)) { _, observed in observed }
            let connectPolicy = """
                return await new Promise(resolve => {
                    const origin = 'https://weftext-qualification.invalid';
                    const timeout = setTimeout(() => resolve(false), 3000);
                    window.addEventListener('securitypolicyviolation', event => {
                        if (event.effectiveDirective !== 'connect-src' ||
                            !event.blockedURI.startsWith(origin)) return;
                        clearTimeout(timeout);
                        resolve(true);
                    });
                    fetch(origin + '/connect-policy').catch(() => {});
                });
                """
            view.callAsyncJavaScript(connectPolicy, arguments: [:], in: nil, in: .page) { result in
                guard case .success(let value) = result, value as? Bool == true,
                      window.isVisible, view.window === window, view.url == AppleAppOrigin.entry else {
                    failure("webContentConnectPolicy")
                    return
                }
                var evidence = windowEvidence
                evidence["entry"] = AppleAppOrigin.entry.absoluteString
                evidence["navigation"] = "finished"
                evidence["webContentConnectDenied"] = true
                observe("verified", evidence)
                waitForClose(window)
            }
        } catch { failure("verifiedWindow") }
    }

    static func windowState(_ window: NSWindow, view: NSView) -> [String: Any] {
        let content = window.contentView
        return ["visible": window.isVisible, "attached": view.window === window,
                "contentParent": view.superview === content, "viewHidden": view.isHiddenOrHasHiddenAncestor,
                "contentWidth": Double(content?.bounds.width ?? 0), "contentHeight": Double(content?.bounds.height ?? 0),
                "viewWidth": Double(view.bounds.width), "viewHeight": Double(view.bounds.height)]
    }

    private static func waitForClose(_ window: NSWindow) {
        Task { @MainActor in
            guard await Task.detached(operation: { readLine() }).value == "close" else {
                failure("closeCommand")
                return
            }
            closeWindow(window)
        }
    }

    private static func closeWindow(_ window: NSWindow) {
        observe("closeCommand", ["kind": "windowClose"])
        window.performClose(nil)
    }

    private static func support() throws -> URL {
        guard let folder = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first,
              let identity = Bundle.main.bundleIdentifier else { throw Rejected.layout }
        let root = folder.resolvingSymlinksInPath()
        guard root.path.hasSuffix("/Library/Containers/\(identity)/Data/Library/Application Support") else {
            throw Rejected.layout
        }
        return root
    }

    private static func stage() throws {
        let manager = FileManager.default
        let root = try support()
        try manager.createDirectory(at: root, withIntermediateDirectories: true)
        let profile = root.appendingPathComponent("Weftext", isDirectory: true)
        var original = stat()
        guard lstat(profile.path, &original) != 0, errno == ENOENT else { throw Rejected.layout }
        try manager.createDirectory(at: profile, withIntermediateDirectories: false, attributes: [.posixPermissions: 0o700])
        for path in directories {
            try manager.createDirectory(at: profile.appendingPathComponent(path), withIntermediateDirectories: false,
                                        attributes: [.posixPermissions: 0o700])
        }
        let lock = profile.appendingPathComponent("instance.lock")
        guard manager.createFile(atPath: lock.path, contents: Data(), attributes: [.posixPermissions: 0o600]) else {
            throw Rejected.layout
        }
        report("staged", try facts())
    }

    private static func facts() throws -> [String: Any] {
        let root = try support()
        let profile = root.appendingPathComponent("Weftext", isDirectory: true)
        var identities: [String: [String: String]] = [:]
        for name in ["", "instance.lock"] + directories {
            let path = name.isEmpty ? profile : profile.appendingPathComponent(name)
            var observed = stat()
            let lock = name == "instance.lock"
            let kind = lock ? S_IFREG : S_IFDIR
            guard lstat(path.path, &observed) == 0, observed.st_uid == geteuid(),
                  observed.st_mode & mode_t(S_IFMT) == mode_t(kind),
                  observed.st_mode & 0o777 == (lock ? 0o600 : 0o700),
                  !lock || observed.st_nlink == 1 && observed.st_size == 0 else { throw Rejected.layout }
            identities[name] = ["device": String(observed.st_dev), "inode": String(observed.st_ino)]
        }
        let manager = FileManager.default
        guard Set(try manager.contentsOfDirectory(atPath: profile.path)) ==
            Set(["instance.lock"] + directories.filter { !$0.contains("/") }) else { throw Rejected.layout }
        for name in directories {
            let actual = try manager.contentsOfDirectory(atPath: profile.appendingPathComponent(name).path)
            guard actual == (name == "capture-staging" ? ["local"] : []) else { throw Rejected.layout }
        }
        return ["support": root.path, "identities": identities]
    }

    private static func lease(held: Bool) throws {
        let evidence = try facts()
        let path = try support().appendingPathComponent("Weftext/instance.lock").path
        let descriptor = Darwin.open(path, O_RDONLY | O_CLOEXEC | O_NOFOLLOW)
        guard descriptor >= 0 else { throw Rejected.lease }
        defer { Darwin.close(descriptor) }
        var observed = stat()
        let identities = evidence["identities"] as? [String: [String: String]]
        guard fstat(descriptor, &observed) == 0, let expected = identities?["instance.lock"],
              expected["device"] == String(observed.st_dev), expected["inode"] == String(observed.st_ino) else {
            throw Rejected.lease
        }
        let result = weftext_macos_qualification_try_lock(descriptor)
        let reason = errno
        guard held ? result != 0 && reason == EWOULDBLOCK : result == 0 else { throw Rejected.lease }
        report(held ? "held" : "released", evidence)
    }

    static func failure(_ reason: String, _ details: [String: Any] = [:]) {
        observe("failure", details.merging(["reason": reason]) { _, reason in reason })
    }

    static func observe(_ event: String, _ details: [String: Any] = [:]) {
        if observing { report(event, details) }
    }

    static func drainObserver() -> (@Sendable (String, Bool?) -> Void)? {
        guard observing else { return nil }
        return { event, confirmed in
            report(event, confirmed.map { ["confirmed": $0] } ?? [:])
        }
    }

    private nonisolated static func report(_ event: String, _ details: [String: Any]) {
        var payload = details
        payload["event"] = event
        payload["pid"] = Int(getpid())
        payload["bundleIdentifier"] = Bundle.main.bundleIdentifier
        payload["executable"] = Bundle.main.executableURL?.resolvingSymlinksInPath().path
        if let bytes = try? JSONSerialization.data(withJSONObject: payload, options: [.sortedKeys]) {
            FileHandle.standardOutput.write(bytes + Data([10]))
        }
    }
}
