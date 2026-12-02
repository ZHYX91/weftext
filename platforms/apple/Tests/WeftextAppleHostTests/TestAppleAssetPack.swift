import CryptoKit
import Foundation
@testable import WeftextAppleHost

final class TestAppleAssetPack {
    typealias Member = (bytes: String, mediaType: String)

    private let fixtureRoot: URL
    private let directory: URL
    let manifest: Data

    init(_ members: [String: Member], omitting: Set<String> = []) throws {
        let identity = UUID().uuidString
        let root = FileManager.default.temporaryDirectory.appendingPathComponent(identity + ".bundle", isDirectory: true)
        fixtureRoot = root
        #if os(macOS)
        let metadata = root.appendingPathComponent("Contents", isDirectory: true)
        let resources = metadata.appendingPathComponent("Resources", isDirectory: true)
        #else
        let metadata = root
        let resources = root
        #endif
        directory = resources.appendingPathComponent("WeftextWeb", isDirectory: true)
        let files: [String: [String: Any]] = members.mapValues { member in
            let bytes = Data(member.bytes.utf8)
            return ["mediaType": member.mediaType, "byteLength": bytes.count, "sha256": Self.digest(bytes)]
        }
        manifest = try JSONSerialization.data(withJSONObject: [
            "schemaVersion": 1, "productVersion": "0.0.0-fixture", "entry": "/index.html",
            "aliases": ["/": "/index.html"], "contentSecurityPolicy": BundledAssets.contentSecurityPolicy,
            "files": files
        ], options: [.sortedKeys])
        let manager = FileManager.default
        try manager.createDirectory(at: fixtureRoot, withIntermediateDirectories: false)
        do {
            try manager.createDirectory(at: directory, withIntermediateDirectories: true)
            let info = try PropertyListSerialization.data(fromPropertyList: [
                "CFBundleIdentifier": "org.weftext.tests." + identity, "CFBundlePackageType": "BNDL",
                "CFBundleName": "WeftextAssetFixture", "CFBundleVersion": "1"
            ], format: .xml, options: 0)
            try info.write(to: metadata.appendingPathComponent("Info.plist"))
            try manager.createDirectory(at: memberURL("/assets"), withIntermediateDirectories: false)
            try FileManager.default.createDirectory(at: memberURL("/fonts"), withIntermediateDirectories: false)
            for (name, member) in members where !omitting.contains(name) {
                try write(member.bytes, to: name)
            }
            try manifest.write(to: memberURL("/manifest.json"))
        } catch {
            try? manager.removeItem(at: fixtureRoot)
            throw error
        }
    }

    deinit { try? FileManager.default.removeItem(at: fixtureRoot) }

    func load(expectedManifestSHA256: String? = nil) throws -> BundledAssets {
        guard let bundle = Bundle(url: fixtureRoot) else { throw AppleHostFailure.missingAsset }
        return try BundledAssets(bundle: bundle, expectedManifestSHA256: expectedManifestSHA256 ?? Self.digest(manifest))
    }

    func memberURL(_ path: String) -> URL {
        directory.appendingPathComponent(String(path.dropFirst()))
    }

    func write(_ bytes: String, to path: String) throws {
        try Data(bytes.utf8).write(to: memberURL(path))
    }

    static func digest(_ bytes: Data) -> String {
        SHA256.hash(data: bytes).map { String(format: "%02x", $0) }.joined()
    }
}
