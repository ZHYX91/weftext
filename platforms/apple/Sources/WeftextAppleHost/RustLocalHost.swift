import CWeftextAppleLocalHost
import Foundation

/// A transport failure from the versioned Rust ABI. Business failures arrive
/// as the unchanged reply bytes, with their original status and body.
public struct AppleRustTransportFailure: Error, Equatable, Sendable {
    public let status: Int32
    var isOutOfScope: Bool { status == Int32(WEFTEXT_APPLE_HOST_OPERATION_UNAVAILABLE) }
}

/// The application composition root supplies a binding borrowed from an already
/// admitted Rust NativeLocalHost and keeps its original runtime alive through drain.
@MainActor
public final class RustAppleHostPort: AppleHostPort {
    private let owner: RustOwnerLease
    #if WEFTEXT_APPLE_PRIVATE_AUTHOR_QUALIFICATION
    private var author: OriginalAuthorApplication?

    func admitAuthor(application: UnsafeRawPointer, operationId: String) {
        author = OriginalAuthorApplication(handle: application, operationId: operationId)
    }
    #endif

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
        let document = RustAppleHostDocument(surface: surface, contract: contract)
        #if WEFTEXT_APPLE_PRIVATE_AUTHOR_QUALIFICATION
        if let author { document.attachAuthor(author) }
        #endif
        return document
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
    var authorClose: AppleAuthorCloseEndpoint?
    private let surface: RustSurfaceLease
    private var canDeliver = true

    init(surface: RustSurfaceLease, contract: AppleLocalContract) {
        self.surface = surface
        localContract = contract
    }

    #if WEFTEXT_APPLE_PRIVATE_AUTHOR_QUALIFICATION
    fileprivate func attachAuthor(_ application: OriginalAuthorApplication) {
        let original = OriginalAuthorSurface(application: application, surface: surface)
        authorClose = AppleAuthorCloseEndpoint(
            operationId: application.operationId,
            prepare: { input in
                let receipt = await Task.detached { original.prepare(input) }.value
                guard let receipt else { throw AppleHostFailure.unknownCall }
                return receipt
            },
            retire: { await Task.detached { original.retire() }.value }
        )
    }
    #endif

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


#if WEFTEXT_APPLE_PRIVATE_AUTHOR_QUALIFICATION
/// The App's composition root holds this handle live until the close/drain
/// sequence returns. A background call also retains its original surface.
private struct OriginalAuthorApplication: @unchecked Sendable {
    let handle: UnsafeRawPointer
    let operationId: String
}

private struct OriginalAuthorSurface: @unchecked Sendable {
    let application: OriginalAuthorApplication
    let surface: RustSurfaceLease

    func prepare(_ input: Data) -> Data? {
        let result = AuthorReceiptSlot()
        let confirmed = input.withUnsafeBytes { bytes in
            weftext_apple_application_prepare_author_close_v1(
                application.handle, surface.handle, bytes.bindMemory(to: UInt8.self).baseAddress,
                bytes.count, Unmanaged.passUnretained(result).toOpaque(), collectAuthorReceipt
            )
        }
        return confirmed ? result.bytes : nil
    }

    func retire() -> Bool {
        weftext_apple_application_retire_author_v1(application.handle, surface.handle)
    }
}

private final class AuthorReceiptSlot {
    var bytes: Data?
}

private let collectAuthorReceipt: WeftextAppleHostReplyV1 = { context, status, bytes, count in
    guard let context, status == Int32(WEFTEXT_APPLE_HOST_OK),
          let bytes, count > 0, count <= 4096 else { return }
    Unmanaged<AuthorReceiptSlot>.fromOpaque(context).takeUnretainedValue().bytes = Data(bytes: bytes, count: count)
}
#endif
