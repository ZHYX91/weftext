import Darwin
import Foundation
import UIKit

/// Linked into the disposable Simulator bundle only. The close signal sends
/// the same button action a user sends on the production screen.
@MainActor
enum IOSApplicationQualification {
    private struct Control {
        let bundle: String
        let executable: String
        let nonce: String
        let support: URL

        func file(_ event: String) -> URL {
            support.appendingPathComponent("weftext-ios-\(nonce)-\(event).json", isDirectory: false)
        }
    }

    private static let control: Control? = {
        let args = Array(CommandLine.arguments.dropFirst().suffix(2))
        guard args.count == 2, args[0] == "--weftext-ios-qualification",
              let id = UUID(uuidString: args[1]), id.uuidString.lowercased() == args[1],
              let bundle = Bundle.main.bundleIdentifier, bundle.hasPrefix("org.weftext.qa.ios."),
              let executable = Bundle.main.executableURL,
              let support = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first
        else { return nil }
        return Control(bundle: bundle, executable: executable.resolvingSymlinksInPath().path,
                       nonce: args[1], support: support)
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
            let deadline = ProcessInfo.processInfo.systemUptime + 30
            while ProcessInfo.processInfo.systemUptime < deadline {
                if (try? Data(contentsOf: control.file("close"), options: .mappedIfSafe)) == Data(control.nonce.utf8) {
                    close.sendActions(for: .touchUpInside)
                    return
                }
                try? await Task.sleep(nanoseconds: 100_000_000)
            }
            report("failure", ["reason": "closeSignalMissing"])
        }
    }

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
