import Foundation
import UIKit
import WebKit

@main
@MainActor
final class WeftextApplication: UIResponder, UIApplicationDelegate {
    var window: UIWindow?
    private let content = UIView()
    private let action = UIButton(type: .system)
    private var owner: ApplicationOwner?
    private var surface: NativeWebSurface?
    private var startup: Task<Void, Never>?
    private var closing = false
    private var backgroundTask = UIBackgroundTaskIdentifier.invalid

    private enum CloseTrigger: String { case button, background }

    func application(_ application: UIApplication,
                     didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        let controller = UIViewController()
        controller.view.backgroundColor = .systemBackground
        action.setTitle(text("OpenProfile"), for: .normal)
        action.addTarget(self, action: #selector(toggleProfile), for: .touchUpInside)
        let layout = UIStackView(arrangedSubviews: [action, content])
        layout.axis = .vertical
        layout.translatesAutoresizingMaskIntoConstraints = false
        controller.view.addSubview(layout)
        let safeArea = controller.view.safeAreaLayoutGuide
        NSLayoutConstraint.activate([
            action.heightAnchor.constraint(greaterThanOrEqualToConstant: 44),
            layout.topAnchor.constraint(equalTo: safeArea.topAnchor),
            layout.bottomAnchor.constraint(equalTo: safeArea.bottomAnchor),
            layout.leadingAnchor.constraint(equalTo: safeArea.leadingAnchor),
            layout.trailingAnchor.constraint(equalTo: safeArea.trailingAnchor),
        ])
        let window = UIWindow(frame: UIScreen.main.bounds)
        window.rootViewController = controller
        self.window = window
        showStatus("OpeningProfile")
        window.makeKeyAndVisible()
        return true
    }

    func applicationDidBecomeActive(_ application: UIApplication) {
        if owner == nil { startProfile() }
    }

    func applicationDidEnterBackground(_ application: UIApplication) {
        startup?.cancel()
        guard owner != nil, backgroundTask == .invalid else { return }
        backgroundTask = application.beginBackgroundTask(withName: "Close Weftext profile") { [weak self] in
            Task { @MainActor in self?.endBackgroundTask() }
        }
        closeProfile(trigger: .background)
    }

    @objc private func toggleProfile() {
        if owner == nil { startProfile() }
        else { closeProfile(trigger: .button) }
    }

    private func startProfile() {
        guard owner == nil, startup == nil, !closing else { return }
        action.isEnabled = false
        showStatus("OpeningProfile")
        startup = Task {
            defer { startup = nil; action.isEnabled = !closing }
            guard !Task.isCancelled, UIApplication.shared.applicationState == .active else { return }
            await openProfile()
        }
    }

    private func openProfile() async {
        let assets: BundledAssets
        do { assets = try BundledAssets(bundle: .main, expectedManifestSHA256: packagedManifestSHA256) }
        catch { showStatus("ResourcesUnavailable"); reportFailure("assets"); return }

        do {
            let support = try AppleApplicationSupportRoot.currentApplication()
            #if WEFTEXT_APPLE_PRIVATE_AUTHOR_QUALIFICATION && targetEnvironment(simulator)
            let local = try ApplicationOwner(support: support,
                                             privateAuthorOperation: IOSApplicationQualification.authorOperation)
            #else
            let local = try ApplicationOwner(support: support)
            #endif
            owner = local
            action.setTitle(text("CloseProfile"), for: .normal)
            let surface = NativeWebSurface(host: try local.hostPort(), assets: assets, dataStore: .nonPersistent())
            self.surface = surface
            content.subviews.forEach { $0.removeFromSuperview() }
            let view = surface.webView
            view.frame = content.bounds
            view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
            content.addSubview(view)
            action.isEnabled = true
            try await openVisiblePage(surface)
        } catch {
            guard !Task.isCancelled else { return }
            if owner == nil {
                let status = showStatus("ProfileUnavailable")
                #if WEFTEXT_IOS_APP_QUALIFICATION
                IOSApplicationQualification.unavailable(window: window, label: status)
                #endif
            } else {
                surface?.retire()
                surface = nil
                showStatus("ResourcesUnavailable")
                reportFailure(String(describing: error))
            }
        }
    }

    private enum StartupFailure: Error {
        case windowAttachment
        case navigation(NativeWebSurface.LoadState)
        case frontend
        case deadline(NativeWebSurface.LoadState)
    }

    private func openVisiblePage(_ surface: NativeWebSurface) async throws {
        let view = surface.webView
        let attachDeadline = ProcessInfo.processInfo.systemUptime + 12
        while !visible(view) {
            guard ProcessInfo.processInfo.systemUptime < attachDeadline else { throw StartupFailure.windowAttachment }
            try await Task.sleep(nanoseconds: 100_000_000)
        }
        try Task.checkCancellation()
        try surface.loadTrustedDocument()
        let deadline = ProcessInfo.processInfo.systemUptime + 40
        var observation = PageObservation()
        while ProcessInfo.processInfo.systemUptime < deadline {
            try Task.checkCancellation()
            let state = surface.loadState
            if case .failed = state { throw StartupFailure.navigation(state) }
            if state == .finished && view.url == AppleAppOrigin.entry && !view.isLoading && visible(view) {
                switch observation.outcome {
                case .some(.verified):
                    #if WEFTEXT_IOS_APP_QUALIFICATION
                    if surface.isPrivateAuthor {
                        #if WEFTEXT_APPLE_PRIVATE_AUTHOR_QUALIFICATION && targetEnvironment(simulator)
                        IOSApplicationQualification.authorVerified(window: window, surface: surface, close: action)
                        #endif
                    } else {
                        IOSApplicationQualification.verified(window: window, surface: surface, close: action)
                    }
                    #endif
                    return
                case .some(.failed): throw StartupFailure.frontend
                case .some(_): observation = PageObservation()
                case .none: break
                }
                if !observation.started { observation.observe(view, privateAuthor: surface.isPrivateAuthor) }
            }
            try await Task.sleep(nanoseconds: 150_000_000)
        }
        throw StartupFailure.deadline(surface.loadState)
    }

    private func visible(_ view: UIView) -> Bool {
        guard let window else { return false }
        return UIApplication.shared.applicationState == .active && window.isKeyWindow && !window.isHidden
            && view.window === window && !view.isHidden && !view.bounds.isEmpty
    }

    private func closeProfile(trigger: CloseTrigger) {
        guard let owner, !closing else { return }
        closing = true
        startup?.cancel()
        action.isEnabled = false
        Task {
            let authorACK: Data?
            if owner.privateAuthorOperation != nil {
                // UIKit's button and background closure both require the
                // current WebKit author cut before detaching its delivery.
                var rejection: NativeWebSurface.AuthorCloseRejection = .surfaceUnavailable
                guard let surface, let receipt = await surface.confirmAuthorClose(onRejection: { rejection = $0 }) else {
                    closing = false
                    action.isEnabled = true
                    reportFailure("authorCloseUnconfirmed", closeStage: rejection, closeTrigger: trigger)
                    endBackgroundTask()
                    return
                }
                authorACK = receipt
            } else {
                authorACK = nil
            }
            surface?.retire()
            surface = nil
            showStatus("ClosingProfile")
            let drained = await owner.finish()
            if drained {
                self.owner = nil
                action.setTitle(text("OpenProfile"), for: .normal)
            }
            showStatus(drained ? "ProfileClosed" : "CloseUnconfirmed")
            closing = false
            action.isEnabled = true
            #if WEFTEXT_IOS_APP_QUALIFICATION
            var evidence: [String: Any] = ["confirmed": drained]
            if let authorACK { evidence["originalAckBase64"] = authorACK.base64EncodedString() }
            IOSApplicationQualification.report("drain", evidence)
            #endif
            endBackgroundTask()
        }
    }

    private func endBackgroundTask() {
        guard backgroundTask != .invalid else { return }
        UIApplication.shared.endBackgroundTask(backgroundTask)
        backgroundTask = .invalid
    }

    @discardableResult private func showStatus(_ key: String) -> UILabel {
        content.subviews.forEach { $0.removeFromSuperview() }
        let label = UILabel()
        label.text = text(key)
        label.textAlignment = .center
        label.textColor = .label
        label.numberOfLines = 0
        label.translatesAutoresizingMaskIntoConstraints = false
        content.addSubview(label)
        NSLayoutConstraint.activate([
            label.centerYAnchor.constraint(equalTo: content.centerYAnchor),
            label.leadingAnchor.constraint(equalTo: content.leadingAnchor, constant: 24),
            label.trailingAnchor.constraint(equalTo: content.trailingAnchor, constant: -24),
        ])
        window?.layoutIfNeeded()
        return label
    }

    private func text(_ key: String) -> String {
        NSLocalizedString(key, comment: "iOS local profile")
    }

    private func reportFailure(_ reason: String, closeStage: NativeWebSurface.AuthorCloseRejection? = nil,
                               closeTrigger: CloseTrigger? = nil) {
        NSLog("Weftext local profile failure: %@", reason)
        #if WEFTEXT_IOS_APP_QUALIFICATION
        var facts = ["reason": reason]
        if let closeStage { facts["closeStage"] = closeStage.rawValue }
        if let closeTrigger { facts["closeTrigger"] = closeTrigger.rawValue }
        IOSApplicationQualification.report("failure", facts)
        #endif
    }
}
