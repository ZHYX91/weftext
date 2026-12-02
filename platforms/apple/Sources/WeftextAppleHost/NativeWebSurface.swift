import Foundation
import WebKit

/// Required composition-root port into the single Rust Host. No default/local HTTP executor exists.
/// The implementation validates the canonical shared envelope and fixed call registry, authorizes
/// before body decoding and returns the exact typed reply bytes. UI retirement is not cancellation.
public protocol AppleHostPort: AnyObject {
    func dispatch(originalEnvelope: Data, surface: UUID) async throws -> Data
}

/// Main-thread owned WKWebView surface, common to AppKit and UIKit containers.
public final class NativeWebSurface: NSObject, WKScriptMessageHandlerWithReply, WKNavigationDelegate {
    public enum LoadFailure: Error, Equatable {
        case notStarted
        case beforeCommit(domain: String, code: Int)
        case afterCommit(domain: String, code: Int)
        case contentProcessTerminated
    }

    public enum LoadState: Equatable {
        case idle, requested, provisional, committed, finished, retired
        case failed(LoadFailure)
    }

    public let webView: WKWebView
    /// Native navigation state for this document only. Finished does not establish author readiness.
    public private(set) var loadState: LoadState = .idle
    private(set) var trustedNavigation: WKNavigation?
    /// The composition root may offer its real input-close workflow after a denied reload/navigation.
    /// The callback itself grants no replacement-document or author-input permission.
    public var onNavigationRejected: ((URL?) -> Void)?
    private let host: AppleHostPort
    private let assets: AssetSchemeHandler
    private var gate = SurfaceGate()
    private static let handler = "weftext"
    private static let maximumWire = 96 * 1024 * 1024
    private static let maximumReply = 256 * 1024 * 1024

    public init(host: AppleHostPort, assets: BundledAssets, dataStore: WKWebsiteDataStore) {
        precondition(Thread.isMainThread)
        self.host = host
        let handler = AssetSchemeHandler(assets)
        self.assets = handler
        let config = WKWebViewConfiguration()
        config.websiteDataStore = dataStore
        config.defaultWebpagePreferences.allowsContentJavaScript = true
        config.preferences.javaScriptCanOpenWindowsAutomatically = false
        config.setURLSchemeHandler(handler, forURLScheme: AppleAppOrigin.scheme)
        webView = WKWebView(frame: .zero, configuration: config)
        super.init()
        webView.navigationDelegate = self
    }

    /// The caller must first obtain the actual Core input-close proof before replacing a live document.
    public func loadTrustedDocument() throws {
        precondition(Thread.isMainThread)
        guard loadState == .idle || loadState == .failed(.notStarted) else {
            throw AppleHostFailure.documentAlreadyActive
        }
        loadState = .requested
        let generation = gate.beginDocument().uuidString.lowercased()
        let controller = webView.configuration.userContentController
        controller.removeScriptMessageHandler(forName: Self.handler, contentWorld: .page)
        controller.removeAllUserScripts()
        controller.addScriptMessageHandler(self, contentWorld: .page, name: Self.handler)
        let script = """
        (() => {
          const originalDocument = window.document;
          Object.defineProperty(window, 'weftextNative', { configurable: false, writable: false,
            value: Object.freeze({ call: (wireBase64) => new Promise((resolve, reject) => {
              // WindowProxy can refer to a replacement document even while an
              // original Promise callback is still runnable. Fence both paths.
              if (window.document !== originalDocument) return;
              window.webkit.messageHandlers.weftext.postMessage({
                generation: '\(generation)', wireBase64 }).then(
                  value => { if (window.document === originalDocument) resolve(value); },
                  error => { if (window.document === originalDocument) reject(error); });
            }) }) });
        })();
        """
        controller.addUserScript(WKUserScript(source: script, injectionTime: .atDocumentStart,
                                               forMainFrameOnly: true, in: .page))
        guard let navigation = webView.load(URLRequest(url: AppleAppOrigin.entry)) else {
            loadState = .failed(.notStarted)
            stopDelivery()
            throw LoadFailure.notStarted
        }
        trustedNavigation = navigation
    }

    /// Detaches UI delivery. This cannot release the Core owner or prove any pending write stopped.
    public func retire() {
        precondition(Thread.isMainThread)
        switch loadState {
        case .idle, .finished, .failed(.notStarted):
            loadState = .idle
        default:
            // WebKit's action-policy callback does not identify its WKNavigation.
            // An interrupted load's late action cannot share a fresh admission on this view.
            loadState = .retired
        }
        stopDelivery()
    }

    private func stopDelivery() {
        trustedNavigation = nil
        gate.retire()
        let controller = webView.configuration.userContentController
        controller.removeScriptMessageHandler(forName: Self.handler, contentWorld: .page)
        controller.removeAllUserScripts()
        webView.stopLoading()
    }

    public func userContentController(_ userContentController: WKUserContentController,
        didReceive message: WKScriptMessage, replyHandler: @escaping (Any?, String?) -> Void) {
        precondition(Thread.isMainThread)
        let origin = message.frameInfo.securityOrigin
        guard message.name == Self.handler, message.webView === webView, message.frameInfo.isMainFrame,
              origin.protocol == AppleAppOrigin.scheme, origin.host == AppleAppOrigin.host, origin.port == 0,
              let frameURL = message.frameInfo.request.url, AppleAppOrigin.accepts(frameURL) else {
            replyHandler(nil, AppleHostFailure.invalidOrigin.rawValue); return
        }
        guard let body = message.body as? [String: Any], Set(body.keys) == ["generation", "wireBase64"],
              let generationString = body["generation"] as? String,
              let generation = UUID(uuidString: generationString),
              generation.uuidString.lowercased() == generationString,
              let base64 = body["wireBase64"] as? String,
              base64.utf8.count <= (Self.maximumWire + 2) / 3 * 4,
              let bytes = Data(base64Encoded: base64), !bytes.isEmpty,
              bytes.count <= Self.maximumWire, bytes.base64EncodedString() == base64 else {
            replyHandler(nil, AppleHostFailure.invalidEnvelope.rawValue); return
        }
        let ticket: SurfaceTicket
        do { ticket = try gate.admit(generation: generation) }
        catch { replyHandler(nil, failureCode(error)); return }
        // Keep the accepted Host operation alive independently of this surface's delivery lease.
        let host = self.host
        Task { @MainActor [weak self] in
            let outcome: Result<Data, Error>
            do { outcome = .success(try await host.dispatch(originalEnvelope: bytes, surface: ticket.surface)) }
            catch { outcome = .failure(error) }
            guard let self, self.gate.finish(ticket) else {
                replyHandler(nil, AppleHostFailure.retiredSurface.rawValue); return
            }
            switch outcome {
            case .success(let reply):
                guard reply.count <= Self.maximumReply else {
                    replyHandler(nil, AppleHostFailure.replyBudget.rawValue); return
                }
                replyHandler(reply.base64EncodedString(), nil)
            case .failure(let error): replyHandler(nil, self.failureCode(error))
            }
        }
    }

    private func failureCode(_ error: Error) -> String {
        (error as? AppleHostFailure)?.rawValue ?? AppleHostFailure.unknownCall.rawValue
    }

    public func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                        decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        precondition(Thread.isMainThread)
        guard navigationAction.targetFrame?.isMainFrame == true,
              navigationAction.navigationType == .other,
              let url = navigationAction.request.url,
              gate.consumeDocumentNavigation(url) else {
            decisionHandler(.cancel)
            onNavigationRejected?(navigationAction.request.url)
            return
        }
        decisionHandler(.allow)
    }

    private func ownsNavigation(_ navigation: WKNavigation?, in webView: WKWebView) -> Bool {
        precondition(Thread.isMainThread)
        guard let navigation else { return false }
        return webView === self.webView && navigation === trustedNavigation
    }

    public func webView(_ webView: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) {
        guard ownsNavigation(navigation, in: webView) else { return }
        loadState = .provisional
    }

    public func webView(_ webView: WKWebView, didCommit navigation: WKNavigation!) {
        guard ownsNavigation(navigation, in: webView) else { return }
        loadState = .committed
    }

    public func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        guard ownsNavigation(navigation, in: webView) else { return }
        trustedNavigation = nil
        loadState = .finished
    }

    public func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!,
                        withError error: Error) {
        guard ownsNavigation(navigation, in: webView) else { return }
        let details = error as NSError
        loadState = .failed(.beforeCommit(domain: details.domain, code: details.code))
        stopDelivery()
    }

    public func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        guard ownsNavigation(navigation, in: webView) else { return }
        let details = error as NSError
        loadState = .failed(.afterCommit(domain: details.domain, code: details.code))
        stopDelivery()
    }

    public func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        precondition(Thread.isMainThread)
        guard webView === self.webView, gate.active else { return }
        loadState = .failed(.contentProcessTerminated)
        stopDelivery()
    }
}

private final class AssetSchemeHandler: NSObject, WKURLSchemeHandler {
    private let assets: BundledAssets
    init(_ assets: BundledAssets) { self.assets = assets }
    func webView(_ webView: WKWebView, start urlSchemeTask: WKURLSchemeTask) {
        do {
            guard urlSchemeTask.request.httpMethod == "GET", let url = urlSchemeTask.request.url else {
                throw AppleHostFailure.invalidAsset
            }
            let asset = try assets.asset(for: url)
            let response = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: [
                "Content-Type": asset.mimeType,
                "Content-Length": String(asset.bytes.count),
                "X-Content-Type-Options": "nosniff",
                "Content-Security-Policy": "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'none'; worker-src 'self' blob:; frame-src 'none'; base-uri 'none'; form-action 'none'"
            ])!
            urlSchemeTask.didReceive(response)
            urlSchemeTask.didReceive(asset.bytes)
            urlSchemeTask.didFinish()
        } catch { urlSchemeTask.didFailWithError(error) }
    }
    func webView(_ webView: WKWebView, stop urlSchemeTask: WKURLSchemeTask) {}
}
