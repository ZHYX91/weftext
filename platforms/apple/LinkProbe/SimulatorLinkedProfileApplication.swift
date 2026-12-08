import CWeftextAppleLocalHost
import Darwin
import Foundation
import UIKit

@main
@MainActor
final class SimulatorLinkedProfileApplication: UIResponder, UIApplicationDelegate {
    private enum Rejected: Error {
        case invalidRefusal
        case unissuedSurface
        case profile(String)
        case contract
        case reply
        case saveAccepted
        case ownerDidNotDrain
    }

    var window: UIWindow?
    private var observed = false

    func application(_ application: UIApplication,
                     didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        let window = UIWindow(frame: UIScreen.main.bounds)
        window.rootViewController = UIViewController()
        self.window = window
        window.makeKeyAndVisible()
        return true
    }

    func applicationDidBecomeActive(_ application: UIApplication) {
        let arguments = CommandLine.arguments.dropFirst().suffix(2)
        guard !observed, arguments.first == "--weftext-linked-profile-probe",
              let nonce = arguments.last, UUID(uuidString: nonce) != nil,
              let bundle = Bundle.main.bundleIdentifier,
              let executable = Bundle.main.executableURL else { return }
        observed = true
        Task { @MainActor in
            await observeInstalledProfile(application, bundle: bundle, executable: executable, nonce: nonce)
        }
    }

    private func observeInstalledProfile(_ application: UIApplication, bundle: String,
                                         executable: URL, nonce: String) async {
        do {
            let support = try FileManager.default.url(for: .applicationSupportDirectory, in: .userDomainMask,
                                                       appropriateFor: nil, create: true)
            let receipt = support.appendingPathComponent("linked-profile-probe.json", isDirectory: false)
            var facts: [String: Any] = [
                "bundle": bundle, "executable": executable.path, "nonce": nonce, "pid": getpid(),
                "appActive": application.applicationState == .active,
            ]
            do {
                let descriptor = try AppleApplicationSupportRoot.currentApplication()
                try descriptor.withDescriptor { fd in
                    let flags = fcntl(fd, F_GETFL)
                    guard flags >= 0, flags & O_ACCMODE == O_RDONLY else {
                        throw AppleHostFailure.fileAccessDenied
                    }
                }
                facts["applicationSupportReadOnly"] = true
                try verifyOriginalLinkedProfileRefusal()
                facts["originalCoreError"] = "controlledRootRequired"
                facts["profileUnchanged"] = true
                facts["settledCore"] = try await verifySettledCore(descriptor)
                facts["appActive"] = application.applicationState == .active
            } catch {
                facts["failure"] = String(describing: error)
            }
            try JSONSerialization.data(withJSONObject: facts, options: .sortedKeys)
                .write(to: receipt, options: .atomic)
        } catch {
            NSLog("Weftext linked profile receipt unavailable: %@", String(describing: error))
        }
    }

    private func verifyOriginalLinkedProfileRefusal() throws {
        let evidence = weftext_apple_linked_profile_probe_v1()
        guard evidence.binding_bytes == MemoryLayout<WeftextAppleLocalHostBindingV1>.size,
              evidence.outcome == UInt32(WEFTEXT_APPLE_LINK_PROBE_ORIGINAL_BACKEND_REFUSAL) else {
            throw Rejected.invalidRefusal
        }
        do {
            _ = try RustAppleHostPort(borrowing: WeftextAppleLocalHostBindingV1())
            throw Rejected.unissuedSurface
        } catch AppleHostFailure.invalidEnvelope {}
    }

    private func verifySettledCore(_ anchor: AppleApplicationSupportRoot) async throws -> [String: Any] {
        var diagnostic = [UInt8](repeating: 0, count: 2048)
        let original = anchor.withDescriptor { fd in
            diagnostic.withUnsafeMutableBufferPointer {
                weftext_apple_settled_probe_open_v1(fd, $0.baseAddress, $0.count)
            }
        }
        guard let fixture = original else {
            throw Rejected.profile(String(decoding: diagnostic.prefix(while: { $0 != 0 }), as: UTF8.self))
        }
        var closed = false
        defer {
            if !closed { _ = weftext_apple_settled_probe_close_v1(fixture) }
        }
        let (request, reply) = try await capabilities(weftext_apple_settled_probe_binding_v1(fixture))
        closed = true
        guard weftext_apple_settled_probe_close_v1(fixture) else { throw Rejected.ownerDidNotDrain }
        return ["requestBase64": request.base64EncodedString(), "replyBase64": reply.base64EncodedString(),
                "saveRejectedBeforeDecode": true, "ownerDrainedAndLeaseReacquired": true]
    }

    private func capabilities(_ binding: WeftextAppleLocalHostBindingV1) async throws -> (Data, Data) {
        let port = try RustAppleHostPort(borrowing: binding)
        let document = try port.issueDocument(physicalSurface: UUID(), documentGeneration: UUID())
        defer { document.retireDelivery() }
        let contract = document.localContract
        guard contract.calls.count == 1, let call = contract.calls.first,
              call.kind == "capabilities", call.method == .get, call.path == "/api/bootstrap" else {
            throw Rejected.contract
        }
        let surface = contract.binding
        let coordinates = ["ownerId": surface.ownerId, "ownerGeneration": surface.ownerGeneration,
                           "surfaceId": surface.surfaceId, "surfaceEpoch": surface.surfaceEpoch]
        let requestID = UUID().uuidString.lowercased()
        var envelope = coordinates as [String: Any]
        envelope["schemaVersion"] = 1
        envelope["requestId"] = requestID
        envelope["kind"] = call.kind
        envelope["bodyBase64"] = ""
        let request = try JSONSerialization.data(withJSONObject: envelope, options: .sortedKeys)
        let reply = try await document.dispatch(originalEnvelope: request)
        guard let fields = try JSONSerialization.jsonObject(with: reply) as? [String: Any],
              fields["schemaVersion"] as? Int == 1, fields["requestId"] as? String == requestID,
              fields["status"] as? Int == 200,
              coordinates.allSatisfy({ fields[$0.key] as? String == $0.value }) else {
            throw Rejected.reply
        }
        envelope["requestId"] = UUID().uuidString.lowercased()
        envelope["kind"] = "save"
        envelope["bodyBase64"] = "not base64!"
        let disallowed = try JSONSerialization.data(withJSONObject: envelope, options: .sortedKeys)
        do {
            _ = try await document.dispatch(originalEnvelope: disallowed)
            throw Rejected.saveAccepted
        } catch let error as AppleRustTransportFailure where error.status == Int32(WEFTEXT_APPLE_HOST_OPERATION_UNAVAILABLE) {
            // The restricted catalog must reject Save before decoding its body.
        }
        return (request, reply)
    }
}
