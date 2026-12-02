package org.weftext.android.host

import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test
import java.io.ByteArrayInputStream
import java.io.FileNotFoundException
import java.io.IOException
import java.security.MessageDigest

class BundledAssetsTest {
    private val origin = SurfaceGuard.ORIGIN
    private val entry = "entry".toByteArray()
    private val worker = "export const request = 1".toByteArray()
    private val font = byteArrayOf(0, 1, -125, 127)
    private val notice = "Allowed notice".toByteArray()

    @Test fun checksThePinBeforeReadingMembers() {
        val fixture = Fixture(manifest().toString().toByteArray())
        assertThrows(IllegalArgumentException::class.java) { fixture.pack("tokenFromPage") }
        assertEquals(emptyList<String>(), fixture.opened)
        assertThrows(IllegalArgumentException::class.java) { fixture.pack("0".repeat(64)) }
        assertEquals(listOf("weftext/manifest.json"), fixture.opened)
    }

    @Test fun deliversOnlyExactRecordedEntryWorkerFontAndNoticeBytes() {
        val fixture = Fixture(manifest().toString().toByteArray())
        val pack = fixture.pack()
        assertEquals(listOf("weftext/manifest.json"), fixture.opened)
        assertAsset(pack, ASSET_ENTRY, "text/html", entry, mainFrame = true)
        assertAsset(pack, "/", "text/html", entry)
        assertAsset(pack, "/assets/pdf.mjs", "text/javascript", worker)
        assertAsset(pack, "/fonts/Exact.woff2", "font/woff2", font)
        assertAsset(pack, "/fonts/NOTICE.txt", "text/plain; charset=utf-8", notice)
        assertEquals(
            listOf(
                "weftext/manifest.json", "weftext/index.html", "weftext/index.html",
                "weftext/assets/pdf.mjs", "weftext/fonts/Exact.woff2", "weftext/fonts/NOTICE.txt"
            ), fixture.opened
        )
        assertTrue(fixture.streams.all { it.closed })
        assertEquals(listOf(0, 1, 1, 1, 1, 1), fixture.streams.map { it.rewinds })
    }

    @Test fun deniesAlternateAddressesWithoutOpeningAnApkEntry() {
        val fixture = Fixture(manifest().toString().toByteArray())
        val pack = fixture.pack()
        for (path in listOf(
            "/manifest.json", "/assets/unlisted.mjs", "/fonts/exact.woff2", "/Fonts/Exact.woff2",
            "/fonts/%45xact.woff2", "/fonts/Exact.woff2?x=1", "/fonts/Exact.woff2#found",
            "//fonts/Exact.woff2", "/assets/../index.html", "/capture.html", "/hosted.html"
        )) assertNull(path, pack.open(origin + path, "GET", false))
        assertNull(pack.open(origin + "/", "GET", true))
        assertNull(pack.open(origin + "/assets/pdf.mjs", "GET", true))
        assertNull(pack.open(origin + ASSET_ENTRY, "POST", true))
        assertNull(pack.open(origin + ASSET_ENTRY, "HEAD", true))
        assertNull(pack.open("https://other.invalid/index.html", "GET", true))
        assertEquals(listOf("weftext/manifest.json"), fixture.opened)
    }

    @Test fun refusesCorruptTruncatedOversizedOrUnrewindableMembersBeforeDelivery() {
        val byteCases = listOf(worker.copyOf().also { it[0] = 0 }, worker.dropLast(1).toByteArray(), worker + byteArrayOf(0))
        for (changed in byteCases) {
            val fixture = Fixture(manifest().toString().toByteArray())
            fixture.data["weftext/assets/pdf.mjs"] = changed
            assertThrows(IOException::class.java) { fixture.pack().open(origin + "/assets/pdf.mjs", "GET", false) }
            assertTrue(fixture.streams.last().closed)
            assertEquals(0, fixture.streams.last().rewinds)
        }
        val broken = Fixture(manifest().toString().toByteArray())
        broken.ignoreRewind = true
        assertThrows(IOException::class.java) { broken.pack().open(origin + "/assets/pdf.mjs", "GET", false) }
        assertTrue(broken.streams.last().closed)
        assertEquals(1, broken.streams.last().rewinds)
    }

    @Test fun rejectsInvalidManifestMembersAndPolicyEvenWithAnExplicitDigest() {
        val edits = listOf<(JSONObject) -> Unit>(
            { it.getJSONObject("files").getJSONObject("/assets/pdf.mjs").put("mediaType", "application/octet-stream") },
            { it.getJSONObject("files").getJSONObject("/assets/pdf.mjs").put("byteLength", 64L * 1024 * 1024 + 1) },
            { it.getJSONObject("files").getJSONObject("/assets/pdf.mjs").put("byteLength", worker.size.toString()) },
            { it.getJSONObject("files").getJSONObject("/assets/pdf.mjs").put("sha256", "X".repeat(64)) },
            { it.getJSONObject("files").put("/fonts/exact.woff2", member("font/woff2", font)) },
            { it.getJSONObject("files").put("/fonts/../outside.woff2", member("font/woff2", font)) },
            { it.getJSONObject("files").put("/fonts/COM1.woff2", member("font/woff2", font)) },
            { it.getJSONObject("files").put("/manifest.json", member("application/json", worker)) },
            { it.getJSONObject("files").remove(ASSET_ENTRY) },
            { it.getJSONObject("aliases").put("/", "/assets/pdf.mjs") },
            { it.put("contentSecurityPolicy", "default-src *") }
        )
        for (change in edits) {
            val altered = manifest().also(change).toString().toByteArray()
            val fixture = Fixture(altered)
            assertThrows(RuntimeException::class.java) { fixture.pack() }
            assertEquals(listOf("weftext/manifest.json"), fixture.opened)
        }
        val marked = manifest().toString().toByteArray() + " junk".toByteArray()
        assertThrows(RuntimeException::class.java) { Fixture(marked).pack() }
    }

    private fun assertAsset(pack: ApkAssetPack, url: String, type: String, bytes: ByteArray, mainFrame: Boolean = false) {
        val asset = requireNotNull(pack.open(origin + url, "GET", mainFrame))
        assertEquals(type, asset.mediaType)
        assertEquals(bytes.size, asset.byteLength)
        asset.body.use { assertArrayEquals(bytes, it.readBytes()) }
    }

    private fun manifest(): JSONObject = JSONObject()
        .put("schemaVersion", 1)
        .put("productVersion", "0.7.0-rc.11")
        .put("entry", ASSET_ENTRY)
        .put("aliases", JSONObject().put("/", ASSET_ENTRY))
        .put("contentSecurityPolicy", ASSET_POLICY)
        .put("files", JSONObject()
            .put(ASSET_ENTRY, member("text/html", entry))
            .put("/assets/pdf.mjs", member("text/javascript", worker))
            .put("/fonts/Exact.woff2", member("font/woff2", font))
            .put("/fonts/NOTICE.txt", member("text/plain; charset=utf-8", notice)))

    private fun member(type: String, bytes: ByteArray) = JSONObject()
        .put("mediaType", type).put("byteLength", bytes.size).put("sha256", digest(bytes))

    private fun digest(bytes: ByteArray) =
        MessageDigest.getInstance("SHA-256").digest(bytes).joinToString("") { "%02x".format(it.toInt() and 0xff) }

    private inner class Fixture(private val manifest: ByteArray) {
        val opened = mutableListOf<String>()
        val streams = mutableListOf<RecordingStream>()
        val data = mutableMapOf(
            "weftext/manifest.json" to manifest, "weftext/index.html" to entry,
            "weftext/assets/pdf.mjs" to worker, "weftext/fonts/Exact.woff2" to font,
            "weftext/fonts/NOTICE.txt" to notice, "weftext/assets/unlisted.mjs" to worker
        )
        var ignoreRewind = false

        fun pack(pin: String = digest(manifest)) = ApkAssetPack.load(pin) { path ->
            opened += path
            RecordingStream(data[path] ?: throw FileNotFoundException(path), ignoreRewind)
                .also { streams += it }
        }
    }

    private class RecordingStream(bytes: ByteArray, private val ignoreRewind: Boolean) : ByteArrayInputStream(bytes) {
        var rewinds = 0
        var closed = false
        override fun reset() {
            rewinds++
            if (!ignoreRewind) super.reset()
        }

        override fun close() { closed = true; super.close() }
    }
}
