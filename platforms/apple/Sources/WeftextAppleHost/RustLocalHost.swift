import CWeftextAppleLocalHost
import Foundation

/// A transport failure from the versioned Rust ABI. Business failures arrive
/// as the unchanged reply bytes, with their original status and body.
public struct AppleRustTransportFailure: Error, Equatable, Sendable {
    public let status: Int32
}

/// The application composition root supplies a binding borrowed from an already
/// admitted Rust NativeLocalHost and keeps its original runtime alive through drain.
@MainActor
public final class RustAppleHostPort: AppleHostPort {
    private let owner: RustOwnerLease

    /// Retains the real owner during this call, before the Rust borrow can end.
    public init(borrowing binding: WeftextAppleLocalHostBindingV1) throws {
        owner = try RustOwnerLease(borrowing: binding)
    }

    public func issueDocument(physicalSurface _: UUID, documentGeneration _: UUID) throws -> any AppleHostDocument {
        // NativeWebSurface holds the result for this exact physical view and
        // document generation. Every issue obtains a fresh opaque Rust surface.
        var handle: UnsafeRawPointer?
        var bytes = WeftextAppleHostBytesV1()
        let status = owner.issueSurface(owner.handle, &handle, &bytes)
        guard status == Int32(WEFTEXT_APPLE_HOST_OK) else { throw AppleRustTransportFailure(status: status) }
        guard let handle else { throw AppleHostFailure.invalidEnvelope }
        let surface = RustSurfaceLease(handle: handle, owner: owner)
        guard let data = bytes.data, bytes.len > 0, bytes.len <= 64 * 1024 else {
            throw AppleHostFailure.invalidEnvelope
        }
        let contract = try AppleLocalContract(ownerJSON: Data(bytes: data, count: bytes.len))
        return RustAppleHostDocument(surface: surface, contract: contract)
    }
}

private final class RustOwnerLease {
    let handle: UnsafeRawPointer
    let releaseOwner: WeftextAppleHostOwnerRefV1
    let issueSurface: WeftextAppleHostIssueV1
    let retireSurface: WeftextAppleHostRetireV1
    let releaseSurface: WeftextAppleHostReleaseV1
    let dispatch: WeftextAppleHostDispatchV1

    init(borrowing binding: WeftextAppleLocalHostBindingV1) throws {
        guard binding.abi_version == 1, let handle = binding.owner,
              let table = binding.functions?.pointee, let retainOwner = table.retain_owner,
              let releaseOwner = table.release_owner, let issueSurface = table.issue_surface,
              let retireSurface = table.retire_surface, let releaseSurface = table.release_surface,
              let dispatch = table.dispatch else { throw AppleHostFailure.invalidEnvelope }
        self.handle = handle
        self.releaseOwner = releaseOwner
        self.issueSurface = issueSurface
        self.retireSurface = retireSurface
        self.releaseSurface = releaseSurface
        self.dispatch = dispatch
        retainOwner(handle)
    }

    deinit { releaseOwner(handle) }
}

private final class RustSurfaceLease {
    let handle: UnsafeRawPointer
    let owner: RustOwnerLease

    init(handle: UnsafeRawPointer, owner: RustOwnerLease) {
        self.handle = handle
        self.owner = owner
    }

    deinit { owner.releaseSurface(handle) }
}

@MainActor
private final class RustAppleHostDocument: AppleHostDocument {
    let localContract: AppleLocalContract
    private let surface: RustSurfaceLease
    private var canDeliver = true

    init(surface: RustSurfaceLease, contract: AppleLocalContract) {
        self.surface = surface
        localContract = contract
    }

    func dispatch(originalEnvelope: Data) async throws -> Data {
        guard canDeliver else { throw AppleHostFailure.retiredSurface }
        try Task.checkCancellation()
        let result = await withCheckedContinuation { continuation in
            let reply = Unmanaged.passRetained(RustPendingReply(continuation: continuation))
            let status = originalEnvelope.withUnsafeBytes { original in
                surface.owner.dispatch(surface.handle, original.bindMemory(to: UInt8.self).baseAddress,
                                       original.count, reply.toOpaque(), completeRustReply)
            }
            if status != Int32(WEFTEXT_APPLE_HOST_OK) {
                reply.release()
                continuation.resume(returning: .failure(AppleRustTransportFailure(status: status)))
            }
        }
        guard canDeliver else { throw AppleHostFailure.retiredSurface }
        try Task.checkCancellation()
        return try result.get()
    }

    func retireDelivery() {
        guard canDeliver else { return }
        canDeliver = false
        _ = surface.owner.retireSurface(surface.handle)
    }
}

private final class RustPendingReply {
    let continuation: CheckedContinuation<Result<Data, Error>, Never>

    init(continuation: CheckedContinuation<Result<Data, Error>, Never>) {
        self.continuation = continuation
    }
}

private let completeRustReply: WeftextAppleHostReplyV1 = { context, status, bytes, count in
    // Rust accepts exactly one callback context. It may complete before
    // dispatch returns, or after the Swift task was cancelled or retired.
    guard let context else { return }
    let reply = Unmanaged<RustPendingReply>.fromOpaque(context).takeRetainedValue()
    guard status == Int32(WEFTEXT_APPLE_HOST_OK) else {
        reply.continuation.resume(returning: .failure(AppleRustTransportFailure(status: status)))
        return
    }
    guard let bytes, count > 0 else {
        reply.continuation.resume(returning: .failure(AppleHostFailure.invalidEnvelope))
        return
    }
    reply.continuation.resume(returning: .success(Data(bytes: bytes, count: count)))
}
