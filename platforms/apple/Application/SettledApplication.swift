import Foundation
import WebKit

@MainActor
final class PageObservation {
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
        const status = document.querySelector('#app [data-weftext-apple-profile-status]');
        if (!status || !status.getClientRects().length || getComputedStyle(status).visibility !== 'visible') return 'awaitingProfile';
        if (status.dataset.weftextAppleProfileStatus === 'verified' && status.dataset.weftextAppleProfilePlatform !== platform)
            return 'invalidResult';
        return status.getAttribute('data-weftext-apple-profile-status');
        """
        #if os(iOS)
        let platform = "ios"
        #else
        let platform = "macos"
        #endif
        webView.callAsyncJavaScript(source, arguments: ["entry": AppleAppOrigin.entry.absoluteString, "platform": platform],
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
final class ApplicationOwner {
    private var handle: UnsafeMutableRawPointer?

    init(support: AppleApplicationSupportRoot) throws {
        handle = support.withDescriptor { weftext_apple_application_open_v1($0) }
        guard handle != nil else { throw AppleHostFailure.fileAccessDenied }
    }

    func hostPort() throws -> RustAppleHostPort {
        guard let handle else { throw AppleHostFailure.retiredSurface }
        return try RustAppleHostPort(borrowing: weftext_apple_application_binding_v1(handle))
    }

    func drainCall() -> @Sendable () -> Bool {
        guard let handle else { return { true } }
        let closing = ClosingHandle(value: handle)
        return { weftext_apple_application_close_v1(closing.value) }
    }

    func confirmDrain() {
        handle = nil
    }

    func finish() async -> Bool {
        let drain = drainCall()
        let drained = await Task.detached { drain() }.value
        if drained { confirmDrain() }
        return drained
    }
}
