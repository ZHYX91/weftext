import Foundation

/// OS/transport failures only. Core's typed reply remains an uninterpreted byte sequence.
public enum AppleHostFailure: String, Error, Sendable {
    case invalidEnvelope, invalidOrigin, retiredSurface, documentAlreadyActive, tooManyCalls, unknownCall
    case invalidAsset, missingAsset, replyBudget, fileAccessDenied, staleBookmark
    case notRegularFile, inputBudget, fileReadFailed, coordinationFailed
}

public struct SurfaceTicket: Equatable, Hashable, Sendable {
    public let surface: UUID
    public let generation: UUID
    public let call: UUID
}

/// A UI delivery lease; this does not prove Core authorization, persistence or safe closure.
public struct SurfaceGate: Sendable {
    public let surface: UUID
    public private(set) var generation: UUID
    public private(set) var active = false
    private var documentNavigationPending = false
    private var calls: Set<UUID> = []
    public static let maximumCalls = 64

    public init(surface: UUID = UUID()) {
        self.surface = surface
        generation = UUID()
    }

    /// Called only when the composition root deliberately loads the trusted entry document.
    public mutating func beginDocument() -> UUID {
        generation = UUID()
        calls.removeAll()
        active = true
        documentNavigationPending = true
        return generation
    }

    public mutating func retire() {
        active = false
        documentNavigationPending = false
        calls.removeAll()
    }

    /// One scheduled entry navigation only. Reload/back/JS navigation cannot retire author input.
    public mutating func consumeDocumentNavigation(_ url: URL) -> Bool {
        guard active, documentNavigationPending, url == AppleAppOrigin.entry else { return false }
        documentNavigationPending = false
        return true
    }

    public mutating func admit(generation: UUID) throws -> SurfaceTicket {
        guard active, self.generation == generation else { throw AppleHostFailure.retiredSurface }
        guard calls.count < Self.maximumCalls else { throw AppleHostFailure.tooManyCalls }
        let id = UUID()
        calls.insert(id)
        return SurfaceTicket(surface: surface, generation: generation, call: id)
    }

    /// Consumes delivery once. A rejected late reply never cancels an accepted Core operation.
    public mutating func finish(_ ticket: SurfaceTicket) -> Bool {
        guard active, ticket.surface == surface, ticket.generation == generation else { return false }
        return calls.remove(ticket.call) != nil
    }
}

public enum AppleAppOrigin {
    public static let scheme = "weftext-bundle"
    public static let host = "app"
    public static let entry = URL(string: "weftext-bundle://app/index.html")!

    public static func accepts(_ url: URL) -> Bool {
        guard let parts = URLComponents(url: url, resolvingAgainstBaseURL: false) else { return false }
        return parts.scheme == scheme && parts.percentEncodedHost == host && parts.port == nil &&
            parts.user == nil && parts.password == nil
    }

    public static func assetPath(_ url: URL) throws -> String {
        guard accepts(url), let parts = URLComponents(url: url, resolvingAgainstBaseURL: false),
              parts.query == nil, parts.fragment == nil else { throw AppleHostFailure.invalidOrigin }
        let path = parts.percentEncodedPath
        guard url.absoluteString == "\(scheme)://\(host)\(path)",
              path == "/" || validAssetPath(path) else { throw AppleHostFailure.invalidAsset }
        return path
    }

    static func validAssetPath(_ path: String) -> Bool {
        if path == "/index.html" { return true }
        guard path.first == "/" else { return false }
        let parts = path.dropFirst().split(separator: "/", omittingEmptySubsequences: false)
        guard parts.count == 2, parts[0] == "assets" || parts[0] == "fonts" else { return false }
        let leaf = parts[1]
        return !leaf.isEmpty && leaf.utf8.count <= 255 && leaf.first != "." && leaf.last != "." &&
            leaf.utf8.allSatisfy {
                (48...57).contains($0) || (65...90).contains($0) || (97...122).contains($0) ||
                    $0 == 46 || $0 == 95 || $0 == 45
            }
    }
}
