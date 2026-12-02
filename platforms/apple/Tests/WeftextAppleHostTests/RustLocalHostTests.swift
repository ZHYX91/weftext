import CWeftextAppleLocalHost
import Foundation
import XCTest
@testable import WeftextAppleHost

private final class TransportProbe {
    struct Callback {
        let context: UnsafeMutableRawPointer?
        let finish: WeftextAppleHostReplyV1

        func reply(_ bytes: inout [UInt8]) {
            bytes.withUnsafeBufferPointer {
                finish(context, Int32(WEFTEXT_APPLE_HOST_OK), $0.baseAddress, $0.count)
            }
            bytes.replaceSubrange(bytes.indices, with: repeatElement(0, count: bytes.count))
        }
    }

    private final class Surface {
        let probe: TransportProbe
        let contract: UnsafeMutableBufferPointer<UInt8>

        init(probe: TransportProbe) {
            self.probe = probe
            let ordinal = probe.issued
            let bytes = Array("""
            {"schemaVersion":1,"binding":{
            "ownerId":"10000000-0000-4000-8000-000000000001",
            "ownerGeneration":"20000000-0000-4000-8000-000000000002",
            "surfaceId":"30000000-0000-4000-8000-00000000000\(ordinal)",
            "surfaceEpoch":"40000000-0000-4000-8000-00000000000\(ordinal)"
            },"calls":[{"kind":"capabilities","method":"get","path":"/api/capabilities"}]}
            """.utf8)
            contract = .allocate(capacity: bytes.count)
            bytes.withUnsafeBufferPointer {
                contract.baseAddress!.initialize(from: $0.baseAddress!, count: $0.count)
            }
        }

        deinit { contract.deallocate() }
    }

    var retains = 0
    var releases = 0
    var issued = 0
    var retired = 0
    var releasedSurfaces = 0
    var requests: [Data] = []
    var callbacks: [Callback] = []
    var synchronousReply: [UInt8]?
    var submissionStatus = Int32(WEFTEXT_APPLE_HOST_OK)
    var onAccept: (() -> Void)?

    @MainActor
    func port() throws -> RustAppleHostPort {
        let table = WeftextAppleLocalHostVTableV1(
            retain_owner: { handle in
                let retained = Unmanaged<TransportProbe>.fromOpaque(handle!).retain()
                retained.takeUnretainedValue().retains += 1
            },
            release_owner: { handle in
                let retained = Unmanaged<TransportProbe>.fromOpaque(handle!)
                retained.takeUnretainedValue().releases += 1
                retained.release()
            },
            issue_surface: { owner, handle, bytes in
                let probe = Unmanaged<TransportProbe>.fromOpaque(owner!).takeUnretainedValue()
                probe.issued += 1
                let surface = Surface(probe: probe)
                bytes!.pointee = WeftextAppleHostBytesV1(
                    data: UnsafePointer(surface.contract.baseAddress!), len: surface.contract.count
                )
                handle!.pointee = UnsafeRawPointer(Unmanaged.passRetained(surface).toOpaque())
                return Int32(WEFTEXT_APPLE_HOST_OK)
            },
            retire_surface: { handle in
                Unmanaged<Surface>.fromOpaque(handle!).takeUnretainedValue().probe.retired += 1
                return Int32(WEFTEXT_APPLE_HOST_OK)
            },
            release_surface: { handle in
                let surface = Unmanaged<Surface>.fromOpaque(handle!).takeRetainedValue()
                surface.probe.releasedSurfaces += 1
            },
            dispatch: { handle, bytes, count, context, callback in
                let probe = Unmanaged<Surface>.fromOpaque(handle!).takeUnretainedValue().probe
                probe.requests.append(Data(bytes: bytes!, count: count))
                guard probe.submissionStatus == Int32(WEFTEXT_APPLE_HOST_OK) else {
                    return probe.submissionStatus
                }
                let delivery = Callback(context: context, finish: callback!)
                if var synchronousReply = probe.synchronousReply {
                    delivery.reply(&synchronousReply)
                } else {
                    probe.callbacks.append(delivery)
                }
                probe.onAccept?()
                return Int32(WEFTEXT_APPLE_HOST_OK)
            }
        )
        return try withUnsafePointer(to: table) { pointer in
            let binding = WeftextAppleLocalHostBindingV1(
                abi_version: 1, owner: UnsafeRawPointer(Unmanaged.passUnretained(self).toOpaque()),
                functions: pointer
            )
            return try RustAppleHostPort(borrowing: binding)
        }
    }
}

final class RustLocalHostTests: XCTestCase {
    func testContractBindingRequiresCanonicalVersionFourAndRFCVariant() throws {
        let names = ["ownerId", "ownerGeneration", "surfaceId", "surfaceEpoch"]
        let values = [
            "00112233-4455-4677-8899-aabbccddeeff",
            "00112233-4455-4677-9899-aabbccddeeff",
            "00112233-4455-4677-a899-aabbccddeeff",
            "00112233-4455-4677-b899-aabbccddeeff"
        ]
        let original = Dictionary(uniqueKeysWithValues: zip(names, values))
        func contract(_ binding: [String: String]) throws -> AppleLocalContract {
            let body: [String: Any] = [
                "schemaVersion": 1, "binding": binding,
                "calls": [["kind": "capabilities", "method": "get", "path": "/api/capabilities"]]
            ]
            return try AppleLocalContract(ownerJSON: JSONSerialization.data(withJSONObject: body))
        }

        XCTAssertEqual(try contract(original).binding.surfaceEpoch, values[3])
        for name in names {
            for rejected in [
                "00112233-4455-1677-a899-aabbccddeeff",
                "00112233-4455-4677-7899-aabbccddeeff",
                "00112233-4455-4677-c899-aabbccddeeff",
                "00112233-4455-4677-A899-AABBCCDDEEFF"
            ] {
                var binding = original
                binding[name] = rejected
                XCTAssertThrowsError(try contract(binding)) { error in
                    XCTAssertEqual(error as? AppleHostFailure, .invalidEnvelope)
                }
            }
        }
    }

    @MainActor
    func testSynchronousCallbackCopiesOriginalBytesAndBalancesOwnerAndSurfaceRetains() async throws {
        let probe = TransportProbe()
        let input = Data([0, 128, 255, 13, 10])
        let reply = [255, 128, 0, 10, 13] as [UInt8]
        probe.synchronousReply = reply
        var port: RustAppleHostPort? = try probe.port()
        var document: (any AppleHostDocument)? = try port!.issueDocument(
            physicalSurface: UUID(), documentGeneration: UUID()
        )
        XCTAssertEqual(document?.localContract.calls.first?.kind, "capabilities")
        port = nil
        XCTAssertEqual(probe.retains, 1)
        XCTAssertEqual(probe.releases, 0)
        let delivered = try await document!.dispatch(originalEnvelope: input)
        XCTAssertEqual(delivered, Data(reply))
        XCTAssertEqual(probe.requests, [input])
        document?.retireDelivery()
        document?.retireDelivery()
        XCTAssertEqual(probe.retired, 1)
        document = nil
        XCTAssertEqual(probe.releasedSurfaces, 1)
        XCTAssertEqual(probe.releases, 1)
    }

    @MainActor
    func testRejectedSubmissionAndCancelledAcceptedTaskHaveDifferentCallbackOwnership() async throws {
        let probe = TransportProbe()
        let port = try probe.port()
        let document = try port.issueDocument(physicalSurface: UUID(), documentGeneration: UUID())
        probe.submissionStatus = Int32(WEFTEXT_APPLE_HOST_ENVELOPE_INVALID)
        do {
            _ = try await document.dispatch(originalEnvelope: Data([1]))
            XCTFail("Expected the original transport rejection")
        } catch let failure as AppleRustTransportFailure {
            XCTAssertEqual(failure.status, probe.submissionStatus)
        }
        XCTAssertTrue(probe.callbacks.isEmpty)

        probe.submissionStatus = Int32(WEFTEXT_APPLE_HOST_OK)
        let accepted = expectation(description: "one accepted request")
        probe.onAccept = { accepted.fulfill() }
        let task = Task { try await document.dispatch(originalEnvelope: Data([2])) }
        await fulfillment(of: [accepted], timeout: 2)
        let callback = try XCTUnwrap(probe.callbacks.popLast())
        task.cancel()
        var bytes: [UInt8] = [3]
        callback.reply(&bytes)
        do {
            _ = try await task.value
            XCTFail("Cancelled UI delivery must not return Rust bytes")
        } catch is CancellationError {}
        XCTAssertEqual(probe.requests, [Data([1]), Data([2])])
        XCTAssertTrue(probe.callbacks.isEmpty)
    }

    @MainActor
    func testHistoricalCallbackRemainsOnRetiredSurfaceAfterNewDocumentIssue() async throws {
        let probe = TransportProbe()
        let port = try probe.port()
        let surface = UUID()
        let original = try port.issueDocument(physicalSurface: surface, documentGeneration: UUID())
        let accepted = expectation(description: "original document accepted one call")
        probe.onAccept = { accepted.fulfill() }
        let pending = Task { try await original.dispatch(originalEnvelope: Data([4])) }
        await fulfillment(of: [accepted], timeout: 2)
        let historical = try XCTUnwrap(probe.callbacks.popLast())
        original.retireDelivery()
        let current = try port.issueDocument(physicalSurface: surface, documentGeneration: UUID())
        XCTAssertNotEqual(original.localContract.binding.surfaceId, current.localContract.binding.surfaceId)
        probe.onAccept = nil
        probe.synchronousReply = [6]
        var bytes: [UInt8] = [5]
        historical.reply(&bytes)
        do {
            _ = try await pending.value
            XCTFail("Retired delivery must not publish historical bytes")
        } catch AppleHostFailure.retiredSurface {}
        let currentReply = try await current.dispatch(originalEnvelope: Data([7]))
        XCTAssertEqual(currentReply, Data([6]))
        XCTAssertEqual(probe.requests, [Data([4]), Data([7])])
    }
}
