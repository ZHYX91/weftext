import Foundation
import XCTest
@testable import WeftextAppleHost

final class SurfaceGateTests: XCTestCase {
    func testRetiredAndReopenedSurfaceNeverAdoptsOldReply() throws {
        var gate = SurfaceGate()
        let first = gate.beginDocument()
        let old = try gate.admit(generation: first)
        gate.retire()
        XCTAssertFalse(gate.finish(old))
        let second = gate.beginDocument()
        XCTAssertNotEqual(first, second)
        XCTAssertThrowsError(try gate.admit(generation: first))
        let current = try gate.admit(generation: second)
        XCTAssertFalse(gate.finish(old))
        XCTAssertTrue(gate.finish(current))
        XCTAssertFalse(gate.finish(current))
    }

    func testCallCapacityIsBoundedAndActualCompletionReleasesOneSlot() throws {
        var gate = SurfaceGate()
        let generation = gate.beginDocument()
        var tickets: [SurfaceTicket] = []
        for _ in 0..<SurfaceGate.maximumCalls { tickets.append(try gate.admit(generation: generation)) }
        XCTAssertThrowsError(try gate.admit(generation: generation))
        XCTAssertTrue(gate.finish(tickets[0]))
        _ = try gate.admit(generation: generation)
        XCTAssertThrowsError(try gate.admit(generation: generation))
    }

    func testSurfaceIdentityDoesNotAliasOtherSurface() throws {
        var first = SurfaceGate(), second = SurfaceGate()
        let a = first.beginDocument(), b = second.beginDocument()
        let ticket = try first.admit(generation: a)
        _ = try second.admit(generation: b)
        XCTAssertFalse(second.finish(ticket))
        XCTAssertTrue(first.finish(ticket))
    }

    func testOnlyOneExplicitEntryNavigationCanReplaceTheDocument() {
        var gate = SurfaceGate()
        XCTAssertFalse(gate.consumeDocumentNavigation(AppleAppOrigin.entry))
        _ = gate.beginDocument()
        XCTAssertFalse(gate.consumeDocumentNavigation(URL(string: "weftext-bundle://app/")!))
        XCTAssertFalse(gate.consumeDocumentNavigation(URL(string: "weftext-bundle://app/index.html?x")!))
        XCTAssertFalse(gate.consumeDocumentNavigation(URL(string: "weftext-bundle://app/index.html#x")!))
        XCTAssertTrue(gate.consumeDocumentNavigation(AppleAppOrigin.entry))
        XCTAssertFalse(gate.consumeDocumentNavigation(AppleAppOrigin.entry))
        gate.retire()
        XCTAssertFalse(gate.consumeDocumentNavigation(AppleAppOrigin.entry))
        _ = gate.beginDocument()
        XCTAssertTrue(gate.consumeDocumentNavigation(AppleAppOrigin.entry))
    }

    func testAssetOriginAndExactManifestRejectPathEscapes() throws {
        let pack = try TestAppleAssetPack([
            "/index.html": ("entry", "text/html"), "/assets/module.mjs": ("module", "text/javascript"),
            "/fonts/Notice.txt": ("notice", "text/plain; charset=utf-8")
        ])
        let assets = try pack.load()
        XCTAssertEqual(try assets.asset(for: AppleAppOrigin.entry).bytes, Data("entry".utf8))
        XCTAssertEqual(try assets.asset(for: URL(string: "weftext-bundle://app/")!).mimeType, "text/html")
        XCTAssertEqual(try assets.asset(for: URL(string: "weftext-bundle://app/assets/module.mjs")!).mimeType,
                       "text/javascript")
        XCTAssertEqual(try assets.asset(for: URL(string: "weftext-bundle://app/fonts/Notice.txt")!).mimeType,
                       "text/plain; charset=utf-8")
        for bad in ["file:///index.html", "https://app/index.html", "weftext-bundle://other/index.html",
                    "weftext-bundle://app:42/index.html", "weftext-bundle://user@app/index.html",
                    "weftext-bundle://app/%2e%2e/private", "weftext-bundle://app/%69ndex.html",
                    "weftext-bundle://app/index.html?private", "weftext-bundle://app/index.html#replace",
                    "weftext-bundle://app/manifest.json", "weftext-bundle://app/assets/Module.mjs",
                    "weftext-bundle://app/missing.html"] {
            XCTAssertThrowsError(try assets.asset(for: URL(string: bad)!), bad)
        }
        var manifest = try XCTUnwrap(JSONSerialization.jsonObject(with: pack.manifest) as? [String: Any])
        manifest["contentSecurityPolicy"] = "default-src *"
        let changed = try JSONSerialization.data(withJSONObject: manifest)
        try changed.write(to: pack.memberURL("/manifest.json"))
        XCTAssertThrowsError(try pack.load()) // The original manifest pin forbids altered bytes.
        XCTAssertThrowsError(try pack.load(expectedManifestSHA256: TestAppleAssetPack.digest(changed)))
    }

    func testAssetReadsOnlyTheRequestedRegularMemberAndChecksExactBytes() throws {
        let font = "/fonts/Font.ttf"
        let pack = try TestAppleAssetPack(["/index.html": ("entry", "text/html"), font: ("exact", "font/ttf")],
                                          omitting: [font])
        let assets = try pack.load()
        let url = URL(string: "weftext-bundle://app" + font)!
        XCTAssertEqual(try assets.asset(for: AppleAppOrigin.entry).bytes, Data("entry".utf8))
        XCTAssertThrowsError(try assets.asset(for: url))
        try pack.write("exact", to: font)
        XCTAssertEqual(try assets.asset(for: url).bytes, Data("exact".utf8))
        try pack.write("forge", to: font)
        XCTAssertThrowsError(try assets.asset(for: url))
        try pack.write("exact but longer", to: font)
        XCTAssertThrowsError(try assets.asset(for: url))

        let manager = FileManager.default
        let member = pack.memberURL(font)
        let outsideMember = pack.memberURL("/outside-member")
        try pack.write("exact", to: "/outside-member")
        try manager.removeItem(at: member)
        try manager.createSymbolicLink(at: member, withDestinationURL: outsideMember)
        XCTAssertThrowsError(try assets.asset(for: url))
        try manager.removeItem(at: member)
        try manager.linkItem(at: outsideMember, to: member)
        XCTAssertThrowsError(try assets.asset(for: url))
        try manager.removeItem(at: member)
        try pack.write("exact", to: font)
        let directory = pack.memberURL("/fonts")
        let movedDirectory = pack.memberURL("/outside-fonts")
        try manager.moveItem(at: directory, to: movedDirectory)
        try manager.createSymbolicLink(at: directory, withDestinationURL: movedDirectory)
        XCTAssertThrowsError(try assets.asset(for: url))
    }
}
