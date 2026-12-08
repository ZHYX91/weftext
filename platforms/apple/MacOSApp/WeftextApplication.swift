import AppKit
import CoreFoundation
import Dispatch
import Foundation
import OSLog
import WebKit

@main
@MainActor
private final class WeftextApplication: NSObject, NSApplicationDelegate, NSWindowDelegate {
    private let log = Logger(subsystem: "org.weftext.macos", category: "Application")
    private var window: NSWindow?
    private var surface: NativeWebSurface?
    private var owner: ApplicationOwner?
    private var startup: Task<Void, Never>?
    private var closing = false

    static func main() {
        #if WEFTEXT_MACOS_APP_QUALIFICATION
        AppQualification.beforeLaunch()
        #endif
        let application = NSApplication.shared
        let delegate = WeftextApplication()
        application.delegate = delegate
        application.setActivationPolicy(.regular)
        let menu = NSMenu()
        let item = NSMenuItem()
        let commands = NSMenu(title: "Weftext")
        commands.addItem(withTitle: NSLocalizedString("QuitWeftext", comment: "Quit menu item"),
                         action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        item.submenu = commands
        menu.addItem(item)
        application.mainMenu = menu
        withExtendedLifetime(delegate) { application.run() }
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        let contentRect = NSRect(x: 0, y: 0, width: 780, height: 550)
        let window = NSWindow(contentRect: contentRect,
                              styleMask: [.titled, .closable, .miniaturizable, .resizable],
                              backing: .buffered, defer: false)
        let content = NSView(frame: contentRect)
        window.contentView = content
        window.title = "Weftext"
        window.delegate = self
        window.isReleasedWhenClosed = false
        self.window = window
        showStatus(NSLocalizedString("OpeningProfile", comment: "Startup before profile qualification"))
        window.center()
        window.makeKeyAndOrderFront(nil)
        if #available(macOS 14.0, *) { NSApp.activate() }
        else { NSApp.activate(ignoringOtherApps: false) }

        guard let assets = try? BundledAssets(bundle: .main, expectedManifestSHA256: packagedManifestSHA256) else {
            log.error("The packaged WebKit assets did not pass verification")
            showStatus(NSLocalizedString("ResourcesUnavailable", comment: "Packaged assets unavailable"))
            #if WEFTEXT_MACOS_APP_QUALIFICATION
            AppQualification.failure("assets")
            #endif
            return
        }
        do {
            let support = try AppleApplicationSupportRoot.currentApplication()
            let owner = try ApplicationOwner(support: support)
            self.owner = owner
            let surface = NativeWebSurface(host: try owner.hostPort(), assets: assets, dataStore: .nonPersistent())
            surface.onNavigationRejected = { [log = self.log] _ in
                log.error("The WebKit surface refused a navigation request")
                #if WEFTEXT_MACOS_APP_QUALIFICATION
                AppQualification.observe("navigationRejected")
                #endif
            }
            self.surface = surface
            surface.webView.frame = content.bounds
            surface.webView.autoresizingMask = [.width, .height]
            content.subviews.forEach { $0.removeFromSuperview() }
            content.addSubview(surface.webView)
            content.layoutSubtreeIfNeeded()
            startup = Task { await openSurface(surface, in: window) }
        } catch {
            let details = error as NSError
            log.error("The local profile could not be opened: \(details.domain, privacy: .public) \(details.code)")
            showStatus(NSLocalizedString("ProfileUnavailable", comment: "Qualified local profile unavailable"))
            #if WEFTEXT_MACOS_APP_QUALIFICATION
            AppQualification.profileUnavailable(window, hasOwner: owner != nil)
            #endif
        }
    }

    private func openSurface(_ surface: NativeWebSurface, in window: NSWindow) async {
        let end = ProcessInfo.processInfo.systemUptime + 15
        let view = surface.webView
        while !Task.isCancelled && ProcessInfo.processInfo.systemUptime < end {
            if window.isVisible && view.window === window && view.superview === window.contentView &&
                !view.isHiddenOrHasHiddenAncestor && !view.bounds.isEmpty {
                #if WEFTEXT_MACOS_APP_QUALIFICATION
                AppQualification.observe("windowAttached", AppQualification.windowState(window, view: view))
                #endif
                do { try surface.loadTrustedDocument() }
                catch {
                    let details = error as NSError
                    log.error("Trusted navigation did not start: \(details.domain, privacy: .public) \(details.code)")
                    #if WEFTEXT_MACOS_APP_QUALIFICATION
                    AppQualification.failure("navigationStart", ["domain": details.domain, "code": details.code])
                    #endif
                    failSurface(surface)
                    return
                }
                await observeSurface(surface)
                return
            }
            try? await Task.sleep(nanoseconds: 100_000_000)
        }
        if !Task.isCancelled {
            log.error("The WebKit view never attached to the visible application window")
            #if WEFTEXT_MACOS_APP_QUALIFICATION
            AppQualification.failure("windowAttachment", AppQualification.windowState(window, view: view))
            #endif
            failSurface(surface)
        }
    }

    private func observeSurface(_ surface: NativeWebSurface) async {
        let end = ProcessInfo.processInfo.systemUptime + 20
        var previous: NativeWebSurface.LoadState?
        var previousPage: PageObservation.Outcome?
        var page = PageObservation()
        while !Task.isCancelled && ProcessInfo.processInfo.systemUptime < end {
            let state = surface.loadState
            if state != previous {
                previous = state
                log.notice("Original WebKit navigation: \(String(describing: state), privacy: .public)")
                #if WEFTEXT_MACOS_APP_QUALIFICATION
                AppQualification.observe("navigation", ["state": String(describing: state)])
                #endif
            }
            if case .failed = state {
                #if WEFTEXT_MACOS_APP_QUALIFICATION
                AppQualification.failure("navigationFailed")
                #endif
                failSurface(surface)
                return
            }
            if state == .finished {
                if let outcome = page.outcome {
                    #if WEFTEXT_MACOS_APP_QUALIFICATION
                    if outcome != previousPage {
                        AppQualification.observe("page", ["outcome": String(describing: outcome)])
                    }
                    #endif
                    switch outcome {
                    case .verified, .failed:
                        log.notice("The frontend reported the original Core profile: \(String(describing: outcome), privacy: .public)")
                        #if WEFTEXT_MACOS_APP_QUALIFICATION
                        if outcome == .verified, let window { AppQualification.verified(window, surface: surface) }
                        else { AppQualification.failure("frontendProfile") }
                        #endif
                        return
                    case .awaitingProfile:
                        if outcome != previousPage { log.notice("The trusted document exposed the Capabilities-only bridge") }
                    case .bridgeUnavailable:
                        if outcome != previousPage { log.error("The trusted document did not expose the expected Capabilities-only bridge") }
                    case .invalidResult:
                        if outcome != previousPage { log.error("Original WebKit page observation returned an invalid result") }
                    case .evaluationError(let domain, let code):
                        if outcome != previousPage { log.error("Original WebKit page observation failed: \(domain, privacy: .public) \(code)") }
                    }
                    previousPage = outcome
                    page = PageObservation()
                }
                if !page.started { page.observe(surface.webView) }
            }
            try? await Task.sleep(nanoseconds: 150_000_000)
        }
        if !Task.isCancelled {
            log.error("Profile startup timed out at native navigation state \(String(describing: surface.loadState), privacy: .public); JavaScript pending: \(page.started && page.outcome == nil)")
            #if WEFTEXT_MACOS_APP_QUALIFICATION
            AppQualification.failure("frontendTimeout", ["state": String(describing: surface.loadState),
                                                          "javaScriptPending": page.started && page.outcome == nil])
            #endif
            failSurface(surface)
        }
    }

    private func failSurface(_ surface: NativeWebSurface) {
        guard self.surface === surface, !closing else { return }
        surface.retire()
        self.surface = nil
        showStatus(NSLocalizedString("ResourcesUnavailable", comment: "Packaged page did not finish starting"))
    }

    func windowShouldClose(_ sender: NSWindow) -> Bool {
        if !closing { NSApp.terminate(nil) }
        return false
    }

    func applicationShouldTerminate(_ sender: NSApplication) -> NSApplication.TerminateReply {
        if closing { return .terminateLater }
        guard let owner else { return .terminateNow }
        closing = true
        #if WEFTEXT_MACOS_APP_QUALIFICATION
        AppQualification.observe("closeEntered")
        #endif
        startup?.cancel()
        surface?.retire()
        surface = nil
        showStatus(NSLocalizedString("ClosingProfile", comment: "Waiting for the original Core"))
        let drain = owner.drainCall()
        let modalMode = RunLoop.Mode.modalPanel.rawValue
        #if WEFTEXT_MACOS_APP_QUALIFICATION
        let reportDrain = AppQualification.drainObserver()
        AppQualification.observe("drainScheduled")
        #endif
        DispatchQueue.global(qos: .userInitiated).async {
            #if WEFTEXT_MACOS_APP_QUALIFICATION
            reportDrain?("drainStarted", nil)
            #endif
            let drained = drain()
            #if WEFTEXT_MACOS_APP_QUALIFICATION
            reportDrain?("drainReturned", drained)
            #endif
            // AppKit waits for the original reply in its modal panel run loop.
            let loop = CFRunLoopGetMain()
            CFRunLoopPerformBlock(loop, modalMode as CFString) {
                MainActor.assumeIsolated {
                    self.completeDrain(drained, owner: owner, application: sender)
                }
            }
            CFRunLoopWakeUp(loop)
        }
        return .terminateLater
    }

    private func completeDrain(_ drained: Bool, owner: ApplicationOwner, application: NSApplication) {
        if drained {
            owner.confirmDrain()
            self.owner = nil
            log.notice("The original Core stopped admission and drained")
        } else {
            log.error("The original Core did not confirm its drain; retaining the owner")
            showStatus(NSLocalizedString("CloseUnconfirmed", comment: "Core close did not drain"))
        }
        closing = false
        #if WEFTEXT_MACOS_APP_QUALIFICATION
        AppQualification.observe("drain", ["confirmed": drained,
                                          "runLoopMode": RunLoop.current.currentMode?.rawValue ?? "unknown"])
        #endif
        application.reply(toApplicationShouldTerminate: drained)
    }

    private func showStatus(_ text: String) {
        guard let view = window?.contentView else { return }
        view.subviews.forEach { $0.removeFromSuperview() }
        let label = NSTextField(wrappingLabelWithString: text)
        label.alignment = .center
        label.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(label)
        NSLayoutConstraint.activate([
            label.centerXAnchor.constraint(equalTo: view.centerXAnchor),
            label.centerYAnchor.constraint(equalTo: view.centerYAnchor),
            label.leadingAnchor.constraint(greaterThanOrEqualTo: view.leadingAnchor, constant: 24),
            label.trailingAnchor.constraint(lessThanOrEqualTo: view.trailingAnchor, constant: -24),
            label.widthAnchor.constraint(lessThanOrEqualToConstant: 490)
        ])
        view.layoutSubtreeIfNeeded()
    }
}

@MainActor
private final class PageObservation {
    enum Outcome: Equatable {
        case verified, failed, awaitingProfile, bridgeUnavailable, invalidResult
        case evaluationError(domain: String, code: Int)
    }
    private(set) var started = false
    private(set) var outcome: Outcome?

    func observe(_ webView: WKWebView) {
        started = true
        let source = """
        const bridge = window.weftextNative;
        const calls = bridge?.localContract?.calls;
        if (location.href !== entry || typeof bridge?.call !== 'function' || !Array.isArray(calls)
            || calls.length !== 1 || calls[0].kind !== 'capabilities'
            || calls[0].method !== 'get' || calls[0].path !== '/api/bootstrap') return 'bridgeUnavailable';
        const status = document.querySelector('#app [data-weftext-macos-profile-status]');
        if (!status || !status.getClientRects().length || getComputedStyle(status).visibility !== 'visible') return 'awaitingProfile';
        return status.getAttribute('data-weftext-macos-profile-status');
        """
        webView.callAsyncJavaScript(source, arguments: ["entry": AppleAppOrigin.entry.absoluteString],
                                    in: nil, in: .page) { result in
            switch result {
            case .success(let value):
                switch value as? String {
                case .some("verified"): self.outcome = .verified
                case .some("failed"): self.outcome = .failed
                case .some("awaitingProfile"): self.outcome = .awaitingProfile
                case .some("bridgeUnavailable"): self.outcome = .bridgeUnavailable
                default: self.outcome = .invalidResult
                }
            case .failure(let error):
                let details = error as NSError
                self.outcome = .evaluationError(domain: details.domain, code: details.code)
            }
        }
    }
}

private struct ClosingHandle: @unchecked Sendable {
    let value: UnsafeMutableRawPointer
}

@MainActor
private final class ApplicationOwner {
    private var handle: UnsafeMutableRawPointer?

    init(support: AppleApplicationSupportRoot) throws {
        handle = support.withDescriptor { weftext_macos_application_open_v1($0) }
        guard handle != nil else { throw AppleHostFailure.fileAccessDenied }
    }

    func hostPort() throws -> RustAppleHostPort {
        guard let handle else { throw AppleHostFailure.retiredSurface }
        return try RustAppleHostPort(borrowing: weftext_macos_application_binding_v1(handle))
    }

    func drainCall() -> @Sendable () -> Bool {
        guard let handle else { return { true } }
        let closing = ClosingHandle(value: handle)
        return { weftext_macos_application_close_v1(closing.value) }
    }

    func confirmDrain() {
        handle = nil
    }
}
