import CryptoKit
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
    var authorClose: AppleAuthorCloseEndpoint? { get }
    func dispatch(originalEnvelope: Data) async throws -> Data
    func retireDelivery()
}

public extension AppleHostDocument {
    var authorClose: AppleAuthorCloseEndpoint? { nil }
}

/// The composition root supplies this only to the explicit bounded author.
public struct AppleAuthorCloseEndpoint {
    let operationId: String
    let prepare: @MainActor (Data) async throws -> Data
    let retire: @MainActor () async -> Bool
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
    private var authorAttempt: AuthorCloseAttempt?
    public var isPrivateAuthor: Bool { ownerDocument?.authorClose != nil }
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
        let authorScript = (ownerDocument?.authorClose).map { Self.authorScript(operationId: $0.operationId) } ?? ""
        let script = """
        (() => {
          const originalDocument = window.document;
          const localContract = JSON.parse(atob('\(contractBase64)'));
          Object.freeze(localContract.binding);
          for (const call of localContract.calls) Object.freeze(call);
          Object.freeze(localContract.calls);
          Object.freeze(localContract);
          const author = {};
          const authorGeneration = '\(generation.uuidString.lowercased())';
          \(authorScript)
          Object.defineProperty(window, 'weftextNative', { configurable: false, writable: false,
            value: Object.freeze({ ...author, localContract, call: (wireBase64) => new Promise((resolve, reject) => {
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
        authorAttempt = nil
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
        if let body = message.body as? [String: Any], let rpc = body["authorRPC"] as? String {
            receiveAuthor(body, rpc: rpc, reply: replyHandler)
            return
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

    public enum AuthorCloseRejection: String {
        case surfaceUnavailable
        case prepareControlUnavailable
        case prepareBlocked
        case ownerProofUnavailable
        case ownerProofInvalid
        case preparedReceiptMissing
        case prepareRevisionMissing
        case freezeControlUnavailable
        case freezeBlocked
        case freezeRevisionChanged
        case ownershipChanged
        case ownerRetirementRefused
    }

    private final class AuthorCloseAttempt {
        let id = UUID().uuidString.lowercased()
        var preparing = false
        var prepareRejection: AuthorCloseRejection?
        var receipt: Data?
    }

    /// Called while the actual toolkit window is still visible. The original
    /// frontend flushes and freezes its real editor before Rust retires it.
    public func confirmAuthorClose(
        onRejection: ((AuthorCloseRejection) -> Void)? = nil
    ) async -> Data? {
        guard loadState == .finished, webView.url == AppleAppOrigin.entry,
              let document = ownerDocument, let endpoint = document.authorClose,
              authorAttempt == nil else {
            onRejection?(.surfaceUnavailable)
            return nil
        }
        let attempt = AuthorCloseAttempt()
        authorAttempt = attempt
        let binding = document.localContract.binding
        let identity = ["closeAttemptId": attempt.id, "surfaceId": binding.surfaceId, "surfaceEpoch": binding.surfaceEpoch]
        defer { if authorAttempt === attempt { authorAttempt = nil } }

        @MainActor func reject(_ reason: AuthorCloseRejection) async -> Data? {
            var request = identity
            request["type"] = "close-cancelled"
            _ = await authorControl(request, document: document)
            onRejection?(reason)
            return nil
        }

        var request = identity
        request["type"] = "prepare-close"
        guard let prepared = await authorControl(request, document: document) else {
            return await reject(attempt.prepareRejection ?? .prepareControlUnavailable)
        }
        guard prepared["type"] as? String == "close-prepared" else {
            return await reject(attempt.prepareRejection ?? .prepareBlocked)
        }
        guard let receipt = attempt.receipt else { return await reject(.preparedReceiptMissing) }
        guard let revision = prepared["surfaceEditRevision"] as? Int else {
            return await reject(.prepareRevisionMissing)
        }

        request["type"] = "commit-close"
        guard let frozen = await authorControl(request, document: document) else {
            return await reject(.freezeControlUnavailable)
        }
        guard frozen["type"] as? String == "close-frozen" else { return await reject(.freezeBlocked) }
        guard frozen["surfaceEditRevision"] as? Int == revision else {
            return await reject(.freezeRevisionChanged)
        }
        guard ownerDocument === document, authorAttempt === attempt else {
            return await reject(.ownershipChanged)
        }
        guard await endpoint.retire() else { return await reject(.ownerRetirementRefused) }
        return receipt
    }

    private func authorControl(_ request: [String: String], document: any AppleHostDocument) async -> [String: Any]? {
        guard ownerDocument === document, webView.url == AppleAppOrigin.entry else { return nil }
        let script = "return await window.weftextNative?.acceptAuthorControl(request);"
        let result: [String: Any]? = await withCheckedContinuation { continuation in
            webView.callAsyncJavaScript(script, arguments: ["request": request], in: nil, in: .page) { incoming in
                continuation.resume(returning: (try? incoming.get()) as? [String: Any])
            }
        }
        guard let result, ownerDocument === document,
              request["type"] == "close-cancelled" || (
                result["closeAttemptId"] as? String == request["closeAttemptId"] &&
                result["surfaceId"] as? String == request["surfaceId"] &&
                result["surfaceEpoch"] as? String == request["surfaceEpoch"]
              )
        else { return nil }
        return result
    }

    private func receiveAuthor(_ body: [String: Any], rpc: String, reply: @escaping (Any?, String?) -> Void) {
        guard Set(body.keys) == ["generation", "authorRPC", "input"],
              let document = ownerDocument, let endpoint = document.authorClose,
              let generation = (body["generation"] as? String).flatMap(UUID.init(uuidString:)),
              body["generation"] as? String == generation.uuidString.lowercased()
        else { reply(nil, AppleHostFailure.invalidEnvelope.rawValue); return }
        let ticket: SurfaceTicket
        do { ticket = try gate.admit(generation: generation) }
        catch { reply(nil, failureCode(error)); return }
        if rpc == "sourceDigest", let text = body["input"] as? String, text.utf8.count <= 2 * 1024 * 1024 {
            let digest = SHA256.hash(data: Data(text.utf8)).map { String(format: "%02x", $0) }.joined()
            guard gate.finish(ticket) else { reply(nil, AppleHostFailure.retiredSurface.rawValue); return }
            reply(digest, nil)
            return
        }
        guard rpc == "prepareDocumentClose", let attempt = authorAttempt, !attempt.preparing,
              let input = body["input"] as? [String: String],
              Set(input.keys) == ["surfaceId", "surfaceEpoch", "closeAttemptId", "sessionId", "baseId", "inputId", "sourceDigest"],
              input["surfaceId"] == document.localContract.binding.surfaceId,
              input["surfaceEpoch"] == document.localContract.binding.surfaceEpoch,
              input["closeAttemptId"] == attempt.id,
              input.values.allSatisfy({ !$0.isEmpty && $0.utf8.count <= 128 }),
              let cut = try? JSONSerialization.data(withJSONObject: input.filter { ["sessionId", "baseId", "inputId", "sourceDigest"].contains($0.key) })
        else {
            _ = gate.finish(ticket)
            reply(nil, AppleHostFailure.invalidEnvelope.rawValue)
            return
        }
        attempt.preparing = true
        Task { @MainActor in
            let result = try? await endpoint.prepare(cut)
            guard gate.finish(ticket), authorAttempt === attempt, ownerDocument === document else {
                reply(nil, AppleHostFailure.retiredSurface.rawValue)
                return
            }
            guard let result else {
                attempt.prepareRejection = .ownerProofUnavailable
                reply(nil, AppleHostFailure.unknownCall.rawValue)
                return
            }
            guard let receipt = try? JSONSerialization.jsonObject(with: result) as? [String: Any] else {
                attempt.prepareRejection = .ownerProofInvalid
                reply(nil, AppleHostFailure.unknownCall.rawValue)
                return
            }
            attempt.receipt = result
            reply(receipt, nil)
        }
    }

    private static func authorScript(operationId: String) -> String {
        """
        const authorMessages = new EventTarget();
        let authorReply;
        const rpc = (authorRPC, input) => {
          if (window.document !== originalDocument) return Promise.reject(new Error("retired document"));
          return window.webkit.messageHandlers.weftext.postMessage({
            generation: authorGeneration, authorRPC, input
          });
        };
        Object.assign(author, {
          viewerRole: "applePrivateAuthor",
          saveOperationId: "\(operationId)",
          closePort: Object.freeze({
            addEventListener: (...args) => authorMessages.addEventListener(...args),
            postMessage: (message) => {
              if (message.type === "surface-ready") {
                authorMessages.dispatchEvent(new MessageEvent("message", { data: {
                  type: "surface-bound", surfaceId: localContract.binding.surfaceId,
                  surfaceEpoch: localContract.binding.surfaceEpoch
                } }));
                document.documentElement.dataset.weftextAppleAuthorReady = "true";
              }
              if (authorReply && ["close-prepared", "close-frozen", "close-blocked"].includes(message.type))
                authorReply(message);
            },
            prepareDocumentClose: input => rpc("prepareDocumentClose", input),
            sourceDigest: source => rpc("sourceDigest", source)
          }),
          acceptAuthorControl: message => {
            if (window.document !== originalDocument) return null;
            if (message.type === "close-cancelled") {
              authorMessages.dispatchEvent(new MessageEvent("message", { data: message }));
              return {};
            }
            if (authorReply) return null;
            return new Promise(resolve => {
              const finish = result => { clearTimeout(timer); authorReply = undefined; resolve(result); };
              const timer = setTimeout(() => finish(null), 8000);
              authorReply = response => {
                if (response.closeAttemptId === message.closeAttemptId) finish(response);
              };
              authorMessages.dispatchEvent(new MessageEvent("message", { data: message }));
            });
          }
        });
        """
    }

    private func failureCode(_ error: Error) -> String {
        if isPrivateAuthor, (error as? AppleRustTransportFailure)?.isOutOfScope == true {
            return "operationUnavailable"
        }
        return (error as? AppleHostFailure)?.rawValue ?? AppleHostFailure.unknownCall.rawValue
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
