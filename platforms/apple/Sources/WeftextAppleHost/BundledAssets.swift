import CryptoKit
import Darwin
import Foundation

public struct AppleAsset: Sendable {
    public let bytes: Data
    public let mimeType: String
}

/// One digest-pinned product pack in the selected app bundle's resources.
public struct BundledAssets: Sendable {
    static let contentSecurityPolicy =
        "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; " +
        "connect-src 'none'; worker-src 'self' blob:; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'"

    private struct Member: Decodable, Sendable {
        let mediaType: String
        let byteLength: Int
        let sha256: String
    }

    private struct Manifest: Decodable {
        let schemaVersion: Int
        let productVersion: String
        let entry: String
        let aliases: [String: String]
        let contentSecurityPolicy: String
        let files: [String: Member]
    }

    private static let mediaTypes: Set<String> = [
        "text/html", "text/css", "text/javascript", "application/json", "application/wasm",
        "image/svg+xml", "image/png", "image/jpeg", "image/webp", "image/gif",
        "font/woff2", "font/ttf", "font/otf", "text/plain; charset=utf-8"
    ]
    private static let maximumManifestBytes = 2 * 1024 * 1024
    private static let maximumMemberBytes = 64 * 1024 * 1024
    public static let maximumTotalBytes = 512 * 1024 * 1024
    private static let entryPath = "/index.html"

    private let directory: AssetDirectory
    private let members: [String: Member]

    /// The expected digest comes from the same product build, outside the pack.
    public init(bundle: Bundle, expectedManifestSHA256: String) throws {
        guard let resources = bundle.resourceURL else { throw AppleHostFailure.missingAsset }
        let directory = try AssetDirectory(resources)
        let bytes = try directory.read("manifest.json", maximum: Self.maximumManifestBytes)
        guard Self.digest(bytes) == expectedManifestSHA256 else { throw AppleHostFailure.invalidAsset }
        let manifest = try JSONDecoder().decode(Manifest.self, from: bytes)
        guard manifest.schemaVersion == 1, !manifest.productVersion.isEmpty,
              manifest.entry == Self.entryPath, manifest.aliases == ["/": Self.entryPath],
              manifest.contentSecurityPolicy == Self.contentSecurityPolicy,
              manifest.files[Self.entryPath]?.mediaType == "text/html", manifest.files.count <= 4096,
              Set(manifest.files.keys.map { $0.lowercased() }).count == manifest.files.count else {
            throw AppleHostFailure.invalidAsset
        }

        var total = 0
        for (path, member) in manifest.files {
            guard AppleAppOrigin.validAssetPath(path), Self.mediaTypes.contains(member.mediaType),
                  path == Self.entryPath || member.mediaType != "text/html",
                  member.byteLength > 0, member.byteLength <= Self.maximumMemberBytes,
                  member.byteLength <= Self.maximumTotalBytes - total,
                  member.sha256.utf8.count == 64,
                  member.sha256.utf8.allSatisfy({ (48...57).contains($0) || (97...102).contains($0) }) else {
                throw AppleHostFailure.invalidAsset
            }
            total += member.byteLength
        }
        self.directory = directory
        members = manifest.files
    }

    public func asset(for url: URL) throws -> AppleAsset {
        let requested = try AppleAppOrigin.assetPath(url)
        let path = requested == "/" ? Self.entryPath : requested
        guard let member = members[path] else { throw AppleHostFailure.missingAsset }
        let bytes = try directory.read(String(path.dropFirst()), maximum: member.byteLength, requireExactLength: true)
        guard Self.digest(bytes) == member.sha256 else { throw AppleHostFailure.invalidAsset }
        return AppleAsset(bytes: bytes, mimeType: member.mediaType)
    }

    private static func digest(_ bytes: Data) -> String {
        SHA256.hash(data: bytes).map { String(format: "%02x", $0) }.joined()
    }
}

/// The retained descriptor is immutable. Each read opens its own relative file,
/// so callers cannot share a mutable file offset or substitute the original root.
private final class AssetDirectory: @unchecked Sendable {
    private let root: Int32
    private let device: dev_t
    private static let directoryFlags = O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC

    init(_ url: URL) throws {
        guard url.isFileURL else { throw AppleHostFailure.invalidAsset }
        let resources = url.withUnsafeFileSystemRepresentation { path in
            guard let path else { return Int32(-1) }
            return Darwin.open(path, Self.directoryFlags)
        }
        guard resources >= 0 else { throw AppleHostFailure.missingAsset }
        defer { Darwin.close(resources) }
        var resourcesInfo = stat()
        guard fstat(resources, &resourcesInfo) == 0 else { throw AppleHostFailure.invalidAsset }

        let descriptor = "WeftextWeb".withCString { openat(resources, $0, Self.directoryFlags) }
        guard descriptor >= 0 else { throw AppleHostFailure.missingAsset }
        var info = stat()
        guard fstat(descriptor, &info) == 0, info.st_dev == resourcesInfo.st_dev else {
            Darwin.close(descriptor)
            throw AppleHostFailure.invalidAsset
        }
        root = descriptor
        device = info.st_dev
    }

    deinit { Darwin.close(root) }

    /// Paths come only from a fixed internal filename or the validated manifest.
    func read(_ path: String, maximum: Int, requireExactLength: Bool = false) throws -> Data {
        let parts = path.split(separator: "/")
        guard let name = parts.last, parts.count <= 2 else { throw AppleHostFailure.invalidAsset }
        let parent: Int32
        if parts.count == 2 {
            parent = String(parts[0]).withCString { openat(root, $0, Self.directoryFlags) }
            guard parent >= 0 else { throw AppleHostFailure.missingAsset }
        } else {
            parent = root
        }
        defer { if parent != root { Darwin.close(parent) } }
        var directoryInfo = stat()
        guard fstat(parent, &directoryInfo) == 0, directoryInfo.st_dev == device else { throw AppleHostFailure.invalidAsset }

        let descriptor = String(name).withCString {
            openat(parent, $0, O_RDONLY | O_NOFOLLOW | O_NONBLOCK | O_CLOEXEC)
        }
        guard descriptor >= 0 else { throw AppleHostFailure.missingAsset }
        defer { Darwin.close(descriptor) }
        var info = stat()
        guard fstat(descriptor, &info) == 0, (info.st_mode & mode_t(S_IFMT)) == mode_t(S_IFREG),
              info.st_dev == device, info.st_nlink == 1, info.st_size > 0, info.st_size <= off_t(maximum),
              !requireExactLength || info.st_size == off_t(maximum) else { throw AppleHostFailure.invalidAsset }
        let file = FileHandle(fileDescriptor: descriptor, closeOnDealloc: false)
        let length = Int(info.st_size)
        guard let bytes = try file.read(upToCount: length + 1), bytes.count == length else {
            throw AppleHostFailure.invalidAsset
        }
        return bytes
    }
}
