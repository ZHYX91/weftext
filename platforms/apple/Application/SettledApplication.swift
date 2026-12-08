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

    func observe(_ webView: WKWebView, privateAuthor: Bool = false) {
        started = true
        let source = """
        const bridge = window.weftextNative;
        const calls = bridge?.localContract?.calls;
        if (privateAuthor) {
            if (location.href !== entry || bridge?.viewerRole !== "applePrivateAuthor"
                || typeof bridge?.closePort?.prepareDocumentClose !== "function"
                || !Array.isArray(calls) || calls.length !== 5
                || calls.map(call => call.kind).sort().join(",") !== "capabilities,draftPersist,draftResume,operationStatus,save")
                return "bridgeUnavailable";
            const source = document.querySelector("#app .cm-content[contenteditable=true]");
            if (!source || !source.getClientRects().length ||
                document.documentElement.dataset.weftextAppleAuthorReady !== "true") return "awaitingProfile";
            return "verified";
        }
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
        webView.callAsyncJavaScript(source, arguments: ["entry": AppleAppOrigin.entry.absoluteString, "platform": platform, "privateAuthor": privateAuthor],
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
    let privateAuthorOperation: String?

    init(support: AppleApplicationSupportRoot, privateAuthorOperation: String? = nil) throws {
        self.privateAuthorOperation = privateAuthorOperation
        #if WEFTEXT_APPLE_PRIVATE_AUTHOR_QUALIFICATION
        if let operation = privateAuthorOperation {
            handle = support.withDescriptor { fd in
                operation.withCString { weftext_apple_application_open_private_author_v1(fd, $0) }
            }
        } else {
            handle = support.withDescriptor { weftext_apple_application_open_v1($0) }
        }
        #else
        guard privateAuthorOperation == nil else { throw AppleHostFailure.fileAccessDenied }
        handle = support.withDescriptor { weftext_apple_application_open_v1($0) }
        #endif
        guard handle != nil else { throw AppleHostFailure.fileAccessDenied }
    }

    func hostPort() throws -> RustAppleHostPort {
        guard let handle else { throw AppleHostFailure.retiredSurface }
        let port = try RustAppleHostPort(borrowing: weftext_apple_application_binding_v1(handle))
        #if WEFTEXT_APPLE_PRIVATE_AUTHOR_QUALIFICATION
        if let operation = privateAuthorOperation { port.admitAuthor(application: handle, operationId: operation) }
        #endif
        return port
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
