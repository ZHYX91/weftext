import Foundation
import WebKit
import XCTest
#if os(macOS)
import AppKit
#elseif os(iOS)
import UIKit
#endif
@testable import WeftextAppleHost

/// OS bridge fixtures only: this port records bytes, not Core/business success or authorization.
@MainActor
private final class RecordingHost: AppleHostPort {
    struct Call {
        let bytes: Data
        let surface: UUID
        let generation: UUID
    }
    struct Issued {
        let surface: UUID
        let generation: UUID
        let contract: AppleLocalContract
        let ownerJSON: Data
    }
    private let ownerId = UUID()
    private let ownerGeneration = UUID()
    private(set) var issued: [Issued] = []
    private(set) var retired: [UUID] = []
    var issueFailure: AppleHostFailure?
    var calls: [Call] = []
    var hold = false
    var completed = 0
    private(set) var pending: [CheckedContinuation<Data, Error>] = []
    let reply = Data(" \r\n{\"fixture\":\"exact reply\"}\r\n".utf8)

    func issueDocument(physicalSurface: UUID, documentGeneration: UUID) throws -> any AppleHostDocument {
        if let issueFailure { throw issueFailure }
        let ownerMetadata = try JSONSerialization.data(withJSONObject: [
            "schemaVersion": 1,
            "binding": [
                "ownerId": ownerId.uuidString.lowercased(),
                "ownerGeneration": ownerGeneration.uuidString.lowercased(),
                "surfaceId": UUID().uuidString.lowercased(),
                "surfaceEpoch": UUID().uuidString.lowercased()
            ],
            "calls": [
                ["kind": "capabilities", "method": "get", "path": "/api/bootstrap"],
                ["kind": "open", "method": "post", "path": "/api/open"]
            ]
        ])
        let contract = try AppleLocalContract(ownerJSON: ownerMetadata)
        let issued = Issued(surface: physicalSurface, generation: documentGeneration,
                            contract: contract, ownerJSON: ownerMetadata)
        self.issued.append(issued)
        return RecordingDocument(host: self, issued: issued)
    }

    func noteRetired(_ generation: UUID) {
        retired.append(generation)
    }

    func dispatch(originalEnvelope: Data, document: Issued) async throws -> Data {
        print("WK fixture host dispatch admitted surface=\(document.surface) call=\(calls.count + 1)")
        calls.append(Call(bytes: originalEnvelope, surface: document.surface, generation: document.generation))
        defer {
            completed += 1
            print("WK fixture host dispatch completed count=\(completed)")
        }
        if hold {
            return try await withCheckedThrowingContinuation { pending.append($0) }
        }
        return reply
    }

    func finishPending() {
        let held = pending
        pending.removeAll()
        print("WK fixture host finishing pending=\(held.count)")
        for continuation in held { continuation.resume(returning: reply) }
    }
}

@MainActor
private final class RecordingDocument: AppleHostDocument {
    private let host: RecordingHost
    private let issued: RecordingHost.Issued
    private var retired = false

    init(host: RecordingHost, issued: RecordingHost.Issued) {
        self.host = host
        self.issued = issued
    }

    var localContract: AppleLocalContract { issued.contract }

    func dispatch(originalEnvelope: Data) async throws -> Data {
        guard !retired else { throw AppleHostFailure.retiredSurface }
        return try await host.dispatch(originalEnvelope: originalEnvelope, document: issued)
    }

    func retireDelivery() {
        retired = true
        host.noteRetired(issued.generation)
    }
}

/// A local test container owns the real window until the semantic assertions finish.
/// It does not alter the production WebView's scheduling policy or navigation delegate.
@MainActor
private final class HostedFixture {
    let surface: NativeWebSurface
    private let pack: TestAppleAssetPack
    let readinessDeadline = ProcessInfo.processInfo.systemUptime + 12
    #if os(macOS)
    private let window: NSWindow
    private let root: NSViewController
    #elseif os(iOS)
    private static var startedTrustedEntry = false
    private let window: UIWindow
    private let root: UIViewController
    #endif

    init(surface: NativeWebSurface, pack: TestAppleAssetPack) {
        self.surface = surface
        self.pack = pack
        let frame = CGRect(x: 0, y: 0, width: 640, height: 480)
        #if os(macOS)
        _ = NSApplication.shared
        let ownedRoot = NSViewController()
        let ownedWindow = NSWindow(contentRect: frame, styleMask: [.titled], backing: .buffered, defer: false)
        root = ownedRoot
        window = ownedWindow
        root.view = surface.webView
        window.isReleasedWhenClosed = false
        surface.webView.frame = frame
        surface.webView.autoresizingMask = [.width, .height]
        window.contentViewController = root
        window.makeKeyAndOrderFront(nil)
        root.view.layoutSubtreeIfNeeded()
        #elseif os(iOS)
        let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
        let ownedWindow: UIWindow
        if let scene = scenes.first(where: { $0.activationState == .foregroundActive }) ?? scenes.first {
            ownedWindow = UIWindow(windowScene: scene)
        } else {
            // An actual runner without a scene uses UIKit's public legacy window path.
            // The ready gate still requires real attachment/visibility; no foreground state is faked.
            ownedWindow = UIWindow(frame: frame)
        }
        let ownedRoot = UIViewController()
        window = ownedWindow
        root = ownedRoot
        window.frame = frame
        surface.webView.frame = frame
        surface.webView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        root.view = surface.webView
        window.rootViewController = root
        window.makeKeyAndVisible()
        window.layoutIfNeeded()
        root.view.layoutIfNeeded()
        #endif
        print(Self.snapshot(surface, phase: "host-created"))
    }

    var isReady: Bool {
        let view = surface.webView
        guard view.window === window, view.bounds.width > 0, view.bounds.height > 0,
              view.navigationDelegate === surface else { return false }
        #if os(macOS)
        return window.isVisible
        #elseif os(iOS)
        // Key/app/scene state is diagnostic: the XCTest runner may own the key window.
        return !window.isHidden && window.alpha > 0
        #endif
    }

    func loadTrustedEntry() throws -> TimeInterval {
        try surface.loadTrustedDocument()
        #if os(iOS)
        if !Self.startedTrustedEntry {
            // The first real Simulator navigation launches the WebKit processes.
            // Keep its deadline separate from the window, callbacks, and later documents.
            Self.startedTrustedEntry = true
            print(Self.snapshot(surface, phase: "first-simulator-trusted-entry-requested"))
            return ProcessInfo.processInfo.systemUptime + 40
        }
        #endif
        return readinessDeadline
    }

    static func snapshot(_ surface: NativeWebSurface, phase: String) -> String {
        let view = surface.webView
        let common = "WK fixture phase=\(phase) url=\(view.url?.absoluteString ?? "nil") navigation=\(surface.loadState) loading=\(view.isLoading) progress=\(view.estimatedProgress) bounds=\(view.bounds) attached=\(view.window != nil) originalDelegate=\(view.navigationDelegate === surface)"
        #if os(macOS)
        return common + " windowVisible=\(view.window?.isVisible ?? false) windowKey=\(view.window?.isKeyWindow ?? false)"
        #elseif os(iOS)
        let scene = (view.window?.windowScene).map { String($0.activationState.rawValue) } ?? "none"
        return common + " windowHidden=\(view.window?.isHidden ?? true) windowKey=\(view.window?.isKeyWindow ?? false) appState=\(UIApplication.shared.applicationState.rawValue) sceneState=\(scene)"
        #endif
    }

    func close() {
        surface.retire()
        print(Self.snapshot(surface, phase: "host-retired"))
        surface.webView.removeFromSuperview()
        #if os(macOS)
        window.orderOut(nil)
        window.contentViewController = nil
        window.close()
        #elseif os(iOS)
        window.isHidden = true
        window.rootViewController = nil
        #endif
    }
}

final class NativeWebSurfaceTests: XCTestCase {
    private enum Failure: Error { case timeout(String) }

    @MainActor
    private func makeFixture(_ host: RecordingHost, resources: [String: TestAppleAssetPack.Member] = [:],
                             head: String = "") throws -> HostedFixture {
        var members = resources
        members["/index.html"] = ("<!doctype html><html><head><meta charset=\"utf-8\">" + head +
                                  "</head><body>Bridge fixture</body></html>", "text/html")
        let pack = try TestAppleAssetPack(members)
        let surface = NativeWebSurface(host: host, assets: try pack.load(), dataStore: .nonPersistent())
        return HostedFixture(surface: surface, pack: pack)
    }

    /// Completion-handler form gives each real WebKit call its own XCTest deadline, including Promises.
    @MainActor
    private func javascript(_ body: String, arguments: [String: Any] = [:],
                            in surface: NativeWebSurface, phase: String = "action",
                            deadline outerDeadline: TimeInterval? = nil) async throws -> Any? {
        let deadline = WebKitCallbackWaiter.deadline(outer: outerDeadline)
        guard deadline > ProcessInfo.processInfo.systemUptime else { throw WebKitCallbackWaitFailure.timeout(phase) }
        let done = XCTestExpectation(description: "WebKit \(phase) \(UUID().uuidString)")
        var completed = false
        var value: Any?
        var failure: Error?
        print(HostedFixture.snapshot(surface, phase: "\(phase)-begin"))
        surface.webView.callAsyncJavaScript(body, arguments: arguments, in: nil, in: .page) { outcome in
            switch outcome {
            case .success(let result): value = result
            case .failure(let error): failure = error
            }
            completed = true
            done.fulfill()
        }
        do {
            try await WebKitCallbackWaiter.wait(for: done, deadline: deadline, phase: phase)
        } catch {
            print(HostedFixture.snapshot(surface, phase: "\(phase)-callback-failed: \(error)"))
            throw error
        }
        guard completed else { throw Failure.timeout("WebKit callback did not complete") }
        if let failure { throw failure }
        print(HostedFixture.snapshot(surface, phase: "\(phase)-completed"))
        return value
    }

    @MainActor
    private func until(_ description: String, deadline supplied: TimeInterval? = nil,
                       condition: (TimeInterval) async throws -> Bool) async throws {
        let deadline = supplied ?? ProcessInfo.processInfo.systemUptime + 12
        while ProcessInfo.processInfo.systemUptime < deadline {
            // Only a normal false result is retryable; callback errors/timeouts remain failures.
            if try await condition(deadline) { return }
            let remaining = deadline - ProcessInfo.processInfo.systemUptime
            if remaining > 0 { try await Task.sleep(nanoseconds: UInt64(min(0.02, remaining) * 1_000_000_000)) }
        }
        throw Failure.timeout(description)
    }

    @MainActor
    private func ready(_ fixture: HostedFixture) async throws {
        let surface = fixture.surface
        do {
            try await until("visible native test host", deadline: fixture.readinessDeadline) { _ in fixture.isReady }
            let deadline = try fixture.loadTrustedEntry()
            try await requireTrustedPage(fixture, deadline: deadline)
        } catch {
            print(HostedFixture.snapshot(surface, phase: "ready-failed: \(error)"))
            throw error
        }
    }

    @MainActor
    private func requireTrustedPage(_ fixture: HostedFixture, deadline: TimeInterval) async throws {
        let surface = fixture.surface
        try await until("trusted navigation completion", deadline: deadline) { _ in
            if case .failed(let failure) = surface.loadState { throw failure }
            return surface.loadState == .finished && surface.webView.url == AppleAppOrigin.entry
                && !surface.webView.isLoading && surface.webView.estimatedProgress >= 1
        }
        try await until("trusted entry readiness", deadline: deadline) { deadline in
            try await self.javascript("return document.readyState === 'complete' && typeof window.weftextNative === 'object';",
                                      in: surface, phase: "trusted-ready", deadline: deadline) as? Bool == true
        }
    }

    @MainActor
    func testTrustedMainFramePreservesExactEnvelopeAndReplyBytes() async throws {
        let host = RecordingHost()
        let fixture = try makeFixture(host)
        let surface = fixture.surface
        defer { host.finishPending(); fixture.close() }
        try await ready(fixture)
        let request = Data(" \r\n{\"source\":\"\\uD800\\u0000𠮷\"}\r\n".utf8)
        let reply = try await javascript("return await window.weftextNative.call(wire);",
                                         arguments: ["wire": request.base64EncodedString()], in: surface)
        XCTAssertEqual(reply as? String, host.reply.base64EncodedString())
        XCTAssertEqual(host.calls.count, 1)
        XCTAssertEqual(host.calls.first?.bytes, request)
        XCTAssertEqual(host.completed, 1)
        XCTAssertEqual(surface.webView.url, AppleAppOrigin.entry)
    }

    @MainActor
    func testOwnerContractExistsAtDocumentStartAndItsEntireMetadataIsImmutable() async throws {
        let host = RecordingHost()
        let fixture = try makeFixture(host, resources: [
            "/assets/owner-contract.js": (
                "window.originalOwnerContract = window.weftextNative?.localContract;", "text/javascript"
            )
        ], head: #"<script src="/assets/owner-contract.js"></script>"#)
        defer { fixture.close() }
        try await ready(fixture)
        let issued = try XCTUnwrap(host.issued.first)
        let result = try await javascript("""
            const port = window.weftextNative;
            const contract = window.originalOwnerContract;
            const descriptor = Object.getOwnPropertyDescriptor(window, 'weftextNative');
            if (!contract || contract !== port.localContract || descriptor.configurable || descriptor.writable ||
                !Object.isFrozen(port) || !Object.isFrozen(contract) || !Object.isFrozen(contract.binding) ||
                !Object.isFrozen(contract.calls) || !contract.calls.every(call => Object.isFrozen(call))) {
              return '';
            }
            return JSON.stringify(contract);
            """, in: fixture.surface)
        let json = try XCTUnwrap(result as? String)
        let observed = try XCTUnwrap(JSONSerialization.jsonObject(with: Data(json.utf8)) as? NSDictionary)
        let expected = try XCTUnwrap(JSONSerialization.jsonObject(with: issued.ownerJSON) as? NSDictionary)
        XCTAssertEqual(observed, expected)
        XCTAssertTrue(host.calls.isEmpty)
    }

    @MainActor
    func testOwnerContractRejectsWrongShapeAndAmbiguousRoutes() throws {
        let host = RecordingHost()
        _ = try host.issueDocument(physicalSurface: UUID(), documentGeneration: UUID())
        let ownerJSON = try XCTUnwrap(host.issued.first?.ownerJSON)
        let raw = try XCTUnwrap(JSONSerialization.jsonObject(with: ownerJSON) as? [String: Any])
        var invalid = raw
        invalid["schemaVersion"] = true
        XCTAssertThrowsError(try AppleLocalContract(ownerJSON: JSONSerialization.data(withJSONObject: invalid)))
        invalid = raw
        invalid["other"] = "unexpected"
        XCTAssertThrowsError(try AppleLocalContract(ownerJSON: JSONSerialization.data(withJSONObject: invalid)))
        let calls = try XCTUnwrap(raw["calls"] as? [[String: String]])
        let call = try XCTUnwrap(calls.first)
        invalid = raw
        invalid["calls"] = [call, call]
        XCTAssertThrowsError(try AppleLocalContract(ownerJSON: JSONSerialization.data(withJSONObject: invalid)))
        invalid["calls"] = [["kind": "open", "method": "post", "path": "/api/open?alternate"]]
        XCTAssertThrowsError(try AppleLocalContract(ownerJSON: JSONSerialization.data(withJSONObject: invalid)))
    }

    @MainActor
    func testOwnerIssuanceFailureLeavesTrustedNavigationUnstarted() throws {
        let host = RecordingHost()
        host.issueFailure = .unknownCall
        let fixture = try makeFixture(host)
        defer { fixture.close() }
        XCTAssertThrowsError(try fixture.surface.loadTrustedDocument())
        XCTAssertEqual(fixture.surface.loadState, .idle)
        XCTAssertNil(fixture.surface.webView.url)
        XCTAssertTrue(fixture.surface.webView.configuration.userContentController.userScripts.isEmpty)
        XCTAssertTrue(host.issued.isEmpty)
    }

    @MainActor
    func testOriginalNavigationFailureRequiresExplicitRetirementBeforeRetry() async throws {
        let host = RecordingHost()
        let original: WKNavigation
        do {
            let fixture = try makeFixture(host)
            let surface = fixture.surface
            defer { fixture.close() }
            try await until("visible native test host", deadline: fixture.readinessDeadline) { _ in fixture.isReady }
            try surface.loadTrustedDocument()
            original = try XCTUnwrap(surface.trustedNavigation)

            // Inject failures through the real delegate with WebKit's actual navigation identity.
            let error = NSError(domain: "WeftextTests.Navigation", code: 17)
            surface.webView(surface.webView, didFailProvisionalNavigation: original, withError: error)
            let expected: NativeWebSurface.LoadState = .failed(.beforeCommit(domain: error.domain, code: error.code))
            XCTAssertEqual(surface.loadState, expected)
            XCTAssertThrowsError(try surface.loadTrustedDocument())
            surface.webView(surface.webView, didFinish: original)
            XCTAssertEqual(surface.loadState, expected)

            surface.retire()
            XCTAssertEqual(surface.loadState, .retired)
            XCTAssertThrowsError(try surface.loadTrustedDocument())
        }

        let fixture = try makeFixture(host)
        let surface = fixture.surface
        defer { host.finishPending(); fixture.close() }
        try await until("visible fresh native test host", deadline: fixture.readinessDeadline) { _ in fixture.isReady }
        let deadline = try fixture.loadTrustedEntry()
        let replacement = try XCTUnwrap(surface.trustedNavigation)
        XCTAssertFalse(replacement === original)
        surface.webView(surface.webView, didFail: original, withError: NSError(domain: "WeftextTests.Navigation", code: 17))
        XCTAssertTrue(surface.trustedNavigation === replacement)
        do {
            try await requireTrustedPage(fixture, deadline: deadline)
        } catch {
            print(HostedFixture.snapshot(surface, phase: "fresh-trusted-entry-failed: \(error)"))
            throw error
        }

        surface.webViewWebContentProcessDidTerminate(surface.webView)
        XCTAssertEqual(surface.loadState, .failed(.contentProcessTerminated))
        surface.retire()
        XCTAssertEqual(surface.loadState, .retired)
        XCTAssertThrowsError(try surface.loadTrustedDocument())
        XCTAssertTrue(host.calls.isEmpty)
    }

    @MainActor
    func testInvalidEnvelopeAndWrongGenerationNeverReachTheHost() async throws {
        let host = RecordingHost()
        let fixture = try makeFixture(host)
        let surface = fixture.surface
        defer { host.finishPending(); fixture.close() }
        try await ready(fixture)
        let malformed = try await javascript("""
            try { await window.weftextNative.call('bad_'); return 'unexpected success'; }
            catch (error) { return String(error); }
            """, in: surface) as? String
        XCTAssertTrue(malformed?.contains("invalidEnvelope") == true, malformed ?? "missing rejection")
        let stale = try await javascript("""
            try {
              await window.webkit.messageHandlers.weftext.postMessage({
                generation: '00000000-0000-4000-8000-000000000000', wireBase64: 'e30='
              });
              return 'unexpected success';
            } catch (error) { return String(error); }
            """, in: surface) as? String
        XCTAssertTrue(stale?.contains("retiredSurface") == true, stale ?? "missing rejection")
        XCTAssertTrue(host.calls.isEmpty)
    }

    @MainActor
    func testReloadAndNewDocumentNavigationsKeepTheLiveDocument() async throws {
        let host = RecordingHost()
        let fixture = try makeFixture(host)
        let surface = fixture.surface
        defer { host.finishPending(); fixture.close() }
        try await ready(fixture)
        let witness = UUID().uuidString
        _ = try await javascript("window.documentWitness = witness; return true;",
                                 arguments: ["witness": witness], in: surface)
        var denied: [URL?] = []
        surface.onNavigationRejected = { denied.append($0) }
        surface.webView.reload()
        try await until("native reload rejection") { _ in !denied.isEmpty }
        let afterReload = try await javascript("return window.documentWitness;", in: surface) as? String
        XCTAssertEqual(afterReload, witness)
        for target in [AppleAppOrigin.entry.absoluteString,
                       "weftext-bundle://app/index.html?new-document",
                       "weftext-bundle://app/other.html", "https://example.invalid/"] {
            let before = denied.count
            _ = try await javascript("window.location.assign(target); return true;",
                                     arguments: ["target": target], in: surface)
            try await until("navigation rejection \(target)") { _ in denied.count > before }
            let afterNavigation = try await javascript("return window.documentWitness;", in: surface) as? String
            XCTAssertEqual(afterNavigation, witness)
            XCTAssertEqual(surface.loadState, .finished)
        }
        XCTAssertThrowsError(try surface.loadTrustedDocument())
        XCTAssertTrue(host.calls.isEmpty)
    }

    @MainActor
    func testRetiredSurfaceRejectsReplyInTheStillObservableOriginalDocument() async throws {
        let host = RecordingHost()
        host.hold = true
        let fixture = try makeFixture(host)
        let surface = fixture.surface
        defer { host.finishPending(); fixture.close() }
        try await ready(fixture)
        _ = try await javascript("""
            window.originalReply = 'waiting';
            window.weftextNative.call('e30=').then(
              value => { window.originalReply = 'success:' + value; },
              error => { window.originalReply = String(error); });
            return true;
            """, in: surface)
        try await until("original held admission") { _ in host.calls.count == 1 && host.pending.count == 1 }
        // Keep the old DOM observable: losing its JS context must not be the rejection oracle.
        surface.retire()
        host.finishPending()
        try await until("explicit retired delivery rejection") { deadline in
            try await self.javascript("return window.originalReply !== 'waiting';", in: surface,
                                      phase: "retired-delivery", deadline: deadline) as? Bool == true
        }
        let rejection = try await javascript("return window.originalReply;", in: surface) as? String
        XCTAssertTrue(rejection?.contains("retiredSurface") == true, rejection ?? "missing original rejection")
        XCTAssertFalse(rejection?.hasPrefix("success:") == true)
        XCTAssertEqual(host.calls.count, 1)
        XCTAssertEqual(host.completed, 1)
    }

    @MainActor
    func testAcceptedHostWorkFinishesAfterRetirementWithoutEnteringNewDocument() async throws {
        let host = RecordingHost()
        host.hold = true
        let fixture = try makeFixture(host)
        let surface = fixture.surface
        defer { host.finishPending(); fixture.close() }
        try await ready(fixture)
        _ = try await javascript("""
            window.documentWitness = witness;
            window.oldDelivery = 'waiting';
            window.weftextNative.call('e30=').then(
              value => { window.oldDelivery = value; },
              error => { window.oldDelivery = String(error); });
            return true;
            """, arguments: ["witness": UUID().uuidString], in: surface)
        try await until("original host admission") { _ in host.calls.count == 1 && host.pending.count == 1 }
        let originalSurface = host.calls[0].surface
        let originalGeneration = host.calls[0].generation
        let originalEpoch = try XCTUnwrap(host.issued.first?.contract.binding.surfaceEpoch)
        surface.retire()
        XCTAssertEqual(host.retired, [originalGeneration])
        // This fixture has no author input; the production caller still needs its actual close proof.
        try surface.loadTrustedDocument()
        // load() is asynchronous. The old complete document also has weftextNative until commit.
        // Require observable replacement of its JS global before using the new document as an oracle.
        try await until("replacement document commit") { deadline in
            if case .failed(let failure) = surface.loadState { throw failure }
            guard surface.loadState == .finished, !surface.webView.isLoading else { return false }
            return try await self.javascript("""
                return typeof window.documentWitness === 'undefined' &&
                  document.readyState === 'complete' && typeof window.weftextNative === 'object';
                """, in: surface, phase: "replacement-commit", deadline: deadline) as? Bool == true
        }
        let beforeCompletion = try await javascript("return typeof window.oldDelivery;", in: surface) as? String
        XCTAssertEqual(beforeCompletion, "undefined")
        host.finishPending()
        try await until("accepted original work completion") { _ in host.completed == 1 }
        let afterCompletion = try await javascript("return typeof window.oldDelivery;", in: surface) as? String
        XCTAssertEqual(afterCompletion, "undefined")
        XCTAssertEqual(host.calls.count, 1)
        host.hold = false
        let reply = try await javascript("return await window.weftextNative.call('e30=');", in: surface) as? String
        XCTAssertEqual(reply, host.reply.base64EncodedString())
        XCTAssertEqual(host.calls.count, 2)
        XCTAssertEqual(host.calls[1].surface, originalSurface)
        XCTAssertNotEqual(host.calls[1].generation, originalGeneration)
        let epoch = try await javascript("return window.weftextNative.localContract.binding.surfaceEpoch;",
                                         in: surface) as? String
        XCTAssertNotEqual(epoch, originalEpoch)
        XCTAssertEqual(epoch, host.issued.last?.contract.binding.surfaceEpoch)
    }

    @MainActor
    func testActualSubframeCannotDispatchIntoTheHost() async throws {
        let host = RecordingHost()
        let fixture = try makeFixture(host)
        let surface = fixture.surface
        defer { host.finishPending(); fixture.close() }
        try await ready(fixture)
        let result = try await javascript("""
            const frame = document.createElement('iframe');
            document.body.append(frame);
            try {
              await frame.contentWindow.webkit.messageHandlers.weftext.postMessage({});
              return 'unexpected success';
            } catch (error) { return String(error); }
            """, in: surface, phase: "actual-subframe-rejection") as? String
        // Missing payload would be invalidEnvelope in the main frame. This proves the actual frame gate.
        XCTAssertTrue(result?.contains("invalidOrigin") == true, result ?? "missing subframe rejection")
        XCTAssertTrue(host.calls.isEmpty)
    }

    @MainActor
    func testActualWebKitLoadsManifestModuleAndStyleFromOriginRoot() async throws {
        let host = RecordingHost()
        let fixture = try makeFixture(host, resources: [
            "/assets/main.mjs": ("import { value } from './part.mjs'; window.packResult = value;", "text/javascript"),
            "/assets/part.mjs": ("export const value = 'pack module';", "text/javascript"),
            "/assets/pack.css": ("body { color: rgb(11, 22, 33); }", "text/css")
        ], head: """
        <link rel="stylesheet" crossorigin href="/assets/pack.css">
        <script type="module" crossorigin src="/assets/main.mjs"></script>
        """)
        defer { host.finishPending(); fixture.close() }
        try await ready(fixture)
        let witness = try await javascript("return [window.packResult ?? '', getComputedStyle(document.body).color];",
                                           in: fixture.surface) as? [String]
        XCTAssertEqual(witness, ["pack module", "rgb(11, 22, 33)"])
        XCTAssertTrue(host.calls.isEmpty)
    }

    @MainActor
    func testActualWebKitEnforcesTheBundledConnectPolicy() async throws {
        let host = RecordingHost()
        let fixture = try makeFixture(host)
        let surface = fixture.surface
        defer { host.finishPending(); fixture.close() }
        try await ready(fixture)
        _ = try await javascript("""
            window.blockedDirectives = [];
            window.addEventListener('securitypolicyviolation', event => {
              window.blockedDirectives.push(event.effectiveDirective);
            });
            window.fetch('https://example.invalid/weftext-policy-test').catch(() => {});
            return true;
            """, in: surface)
        try await until("actual connect-src CSP violation") { deadline in
            try await self.javascript("return window.blockedDirectives.includes('connect-src');", in: surface,
                                      phase: "actual-connect-src", deadline: deadline) as? Bool == true
        }
        XCTAssertTrue(host.calls.isEmpty)
    }
}
