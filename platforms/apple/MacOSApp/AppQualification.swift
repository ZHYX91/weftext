import AppKit
import Darwin
import Foundation

/// Only linked into the disposable qualification bundle. Startup, readiness and
/// window closure still run through the production AppKit entry and its Core.
@MainActor
enum AppQualification {
    private enum Rejected: Error { case control, layout, canary, window, lease }
    private static var observing = false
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
                let external = Darwin.open(args[2], O_RDONLY | O_CLOEXEC | O_NOFOLLOW)
                let reason = errno
                if external >= 0 { Darwin.close(external); throw Rejected.canary }
                guard reason == EACCES || reason == EPERM else { throw Rejected.canary }
                observing = true
                observe("sandbox", ["canaryErrno": Int(reason)])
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
            observe("closeCommand")
            window.performClose(nil)
        }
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
