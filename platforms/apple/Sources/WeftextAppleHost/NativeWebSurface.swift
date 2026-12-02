import CoreFoundation
import Foundation
import WebKit

/// Correlation metadata from the trusted native owner. The opaque owner-issued
/// document capability stays in the composition root and is never given to JavaScript.
public struct AppleLocalContract: Encodable, Sendable {
    public struct Binding: Encodable, Sendable {
        public let ownerId: String
        public let ownerGeneration: String
        public let surfaceId: String
        public let surfaceEpoch: String

        fileprivate init?(_ fields: [String: String]) {
            guard fields.count == 4, let ownerId = fields["ownerId"],
                  let ownerGeneration = fields["ownerGeneration"], let surfaceId = fields["surfaceId"],
                  let surfaceEpoch = fields["surfaceEpoch"] else { return nil }
            let identifiers = [ownerId, ownerGeneration, surfaceId, surfaceEpoch]
            guard identifiers.allSatisfy(Self.isCanonicalVersionFour) else { return nil }
            self.ownerId = ownerId
            self.ownerGeneration = ownerGeneration
            self.surfaceId = surfaceId
            self.surfaceEpoch = surfaceEpoch
        }

        private static func isCanonicalVersionFour(_ value: String) -> Bool {
            guard let parsed = UUID(uuidString: value),
                  parsed.uuidString.lowercased() == value else { return false }
            let octets = parsed.uuid
            let version = octets.6 >> 4
            let variant = octets.8 >> 6
            return version == 4 && variant == 2
        }
    }

    public enum Method: String, Encodable, Sendable { case get, post }

    public struct Call: Encodable, Sendable {
        public let kind: String
        public let method: Method
        public let path: String

        fileprivate init?(_ fields: [String: String]) {
            guard fields.count == 3, let kind = fields["kind"], let path = fields["path"],
                  let method = fields["method"].flatMap(Method.init(rawValue:)),
                  kind.utf8.count <= 128, path.utf8.count <= 256,
                  kind.range(of: #"\A[a-z][A-Za-z0-9]*\z"#, options: .regularExpression) != nil,
                  path.range(of: #"\A/api/(?:[a-z-]+/)*[a-z-]+\z"#, options: .regularExpression) != nil
            else { return nil }
            self.kind = kind
            self.method = method
            self.path = path
        }
    }

    public let schemaVersion = 1
    public let binding: Binding
    public let calls: [Call]

    /// Decode the metadata produced by the real Rust owner's surface contract.
    /// This parser is separate from the byte-preserving business transport.
    public init(ownerJSON: Data) throws {
        guard ownerJSON.count <= 64 * 1024,
              let fields = try JSONSerialization.jsonObject(with: ownerJSON) as? [String: Any],
              fields.count == 3, let version = fields["schemaVersion"] as? NSNumber,
              CFGetTypeID(version) != CFBooleanGetTypeID(), version.doubleValue == 1,
              let bindingFields = fields["binding"] as? [String: String], let binding = Binding(bindingFields),
              let callFields = fields["calls"] as? [[String: String]],
              !callFields.isEmpty, callFields.count <= 64 else { throw AppleHostFailure.invalidEnvelope }
        let calls = callFields.compactMap(Call.init)
        guard calls.count == callFields.count, Set(calls.map(\.path)).count == calls.count else {
            throw AppleHostFailure.invalidEnvelope
        }
        self.binding = binding
        self.calls = calls
    }
}

/// An adapter holds this document's original Rust NativeSurface and retains
/// accepted work independently of UI delivery. The owner supplies the call catalog.
@MainActor
public protocol AppleHostDocument: AnyObject {
    var localContract: AppleLocalContract { get }
    func dispatch(originalEnvelope: Data) async throws -> Data
    func retireDelivery()
}

/// Required composition-root port into the single Rust Host. Document issuance
/// ties the real owner's capability and catalog to the actual physical view and generation.
@MainActor
public protocol AppleHostPort: AnyObject {
    func issueDocument(physicalSurface: UUID, documentGeneration: UUID) throws -> any AppleHostDocument
}

/// Main-thread owned WKWebView surface, common to AppKit and UIKit containers.
@MainActor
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
    private var ownerDocument: (any AppleHostDocument)?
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
        let generation = gate.beginDocument()
        let contractBase64: String
        do {
            let issued = try host.issueDocument(physicalSurface: gate.surface, documentGeneration: generation)
            ownerDocument = issued
            contractBase64 = try JSONEncoder().encode(issued.localContract).base64EncodedString()
        } catch {
            stopDelivery()
            throw error
        }
        loadState = .requested
        let controller = webView.configuration.userContentController
        controller.removeScriptMessageHandler(forName: Self.handler, contentWorld: .page)
        controller.removeAllUserScripts()
        controller.addScriptMessageHandler(self, contentWorld: .page, name: Self.handler)
        let script = """
        (() => {
          const originalDocument = window.document;
          const localContract = JSON.parse(atob('\(contractBase64)'));
          Object.freeze(localContract.binding);
          for (const call of localContract.calls) Object.freeze(call);
          Object.freeze(localContract.calls);
          Object.freeze(localContract);
          Object.defineProperty(window, 'weftextNative', { configurable: false, writable: false,
            value: Object.freeze({ localContract, call: (wireBase64) => new Promise((resolve, reject) => {
              // WindowProxy can refer to a replacement document even while an
              // original Promise callback is still runnable. Fence both paths.
              if (window.document !== originalDocument) return;
              window.webkit.messageHandlers.weftext.postMessage({
                generation: '\(generation.uuidString.lowercased())', wireBase64 }).then(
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
        let retired = ownerDocument
        ownerDocument = nil
        let controller = webView.configuration.userContentController
        controller.removeScriptMessageHandler(forName: Self.handler, contentWorld: .page)
        controller.removeAllUserScripts()
        webView.stopLoading()
        retired?.retireDelivery()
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
        guard let document = ownerDocument else {
            replyHandler(nil, AppleHostFailure.retiredSurface.rawValue); return
        }
        let ticket: SurfaceTicket
        do { ticket = try gate.admit(generation: generation) }
        catch { replyHandler(nil, failureCode(error)); return }
        // Keep this original document port for the call, including when a new page opens.
        Task { @MainActor [weak self] in
            let outcome: Result<Data, Error>
            do { outcome = .success(try await document.dispatch(originalEnvelope: bytes)) }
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
                "Content-Security-Policy": BundledAssets.contentSecurityPolicy
            ])!
            urlSchemeTask.didReceive(response)
            urlSchemeTask.didReceive(asset.bytes)
            urlSchemeTask.didFinish()
        } catch { urlSchemeTask.didFailWithError(error) }
    }
    func webView(_ webView: WKWebView, stop urlSchemeTask: WKURLSchemeTask) {}
}
