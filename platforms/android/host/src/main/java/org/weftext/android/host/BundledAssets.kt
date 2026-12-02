package org.weftext.android.host

import android.content.res.AssetManager
import android.webkit.WebResourceResponse
import org.json.JSONObject
import org.json.JSONTokener
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.IOException
import java.io.InputStream
import java.security.MessageDigest

/** APK assets only, verified from the manifest pinned by the product composition. */
class BundledAssets(assets: AssetManager, expectedManifestSha256: String) {
    private val bundle = ApkAssetPack.load(expectedManifestSha256) { name ->
        val stream = assets.open(name, AssetManager.ACCESS_STREAMING)
        if (stream !is AssetManager.AssetInputStream) {
            stream.close()
            throw IOException("assetStreamUnavailable")
        }
        stream
    }

    fun response(url: String, method: String, mainFrame: Boolean): WebResourceResponse {
        val asset = try { bundle.open(url, method, mainFrame) } catch (_: Exception) { null }
            ?: return denied()
        val type = asset.mediaType.substringBefore(';')
        val charset = if (asset.mediaType == TEXT_NOTICE) "UTF-8" else null
        return try {
            val headers = HEADERS + mapOf(
                "Content-Type" to asset.mediaType, "Content-Length" to asset.byteLength.toString()
            )
            WebResourceResponse(type, charset, 200, "OK", headers, asset.body)
        } catch (error: RuntimeException) {
            try { asset.body.close() } catch (cleanup: Exception) { error.addSuppressed(cleanup) }
            throw error
        }
    }

    companion object {
        private val HEADERS = mapOf(
            "Content-Security-Policy" to ASSET_POLICY,
            "X-Content-Type-Options" to "nosniff", "Cache-Control" to "no-store",
            "Referrer-Policy" to "no-referrer"
        )
        internal fun denied() = WebResourceResponse("text/plain", "UTF-8", 403, "Blocked", HEADERS,
            ByteArrayInputStream(ByteArray(0)))
    }
}

internal const val ASSET_ENTRY = "/index.html"
internal const val ASSET_POLICY = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; " +
    "img-src 'self' data: blob:; font-src 'self'; connect-src 'none'; worker-src 'self' blob:; " +
    "frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'"

private const val APK_ASSETS = "weftext"
private const val TEXT_NOTICE = "text/plain; charset=utf-8"
private const val MAX_MANIFEST_BYTES = 2 * 1024 * 1024
private const val MAX_FILES = 4096
private const val MAX_FILE_BYTES = 64 * 1024 * 1024
private const val MAX_TOTAL_BYTES = 512L * 1024 * 1024
private val SHA256_HEX = Regex("[0-9a-f]{64}")
private val DEVICE_LEAF = Regex("(?:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])")

internal class ApkAssetPack private constructor(
    private val members: Map<String, Member>,
    private val read: (String) -> InputStream,
) {
    private data class Member(val mediaType: String, val byteLength: Int, val sha256: String)
    internal data class VerifiedAsset(val mediaType: String, val byteLength: Int, val body: InputStream)

    /** Rewind the exact verified APK stream. Never verify one open and publish a different open. */
    fun open(url: String, method: String, mainFrame: Boolean): VerifiedAsset? {
        if (method != "GET") return null
        val requested = SurfaceGuard.assetPath(url) ?: return null
        if (mainFrame && requested != ASSET_ENTRY) return null
        val path = if (requested == "/") ASSET_ENTRY else requested
        val member = members[path] ?: return null
        val stream = read(APK_ASSETS + path)
        try {
            if (!stream.markSupported()) throw IOException("assetRewindUnavailable")
            stream.mark(member.byteLength + 1)
            val digest = MessageDigest.getInstance("SHA-256")
            val buffer = ByteArray(DEFAULT_BUFFER_SIZE)
            var remaining = member.byteLength
            while (remaining > 0) {
                val count = stream.read(buffer, 0, minOf(remaining, buffer.size))
                if (count <= 0) throw IOException("assetLengthMismatch")
                digest.update(buffer, 0, count)
                remaining -= count
            }
            if (stream.read() != -1) throw IOException("assetLengthMismatch")
            if (digest.digest().hex() != member.sha256) throw IOException("assetDigestMismatch")
            stream.reset()
            // AssetInputStream reports the native handle's exact remaining length.
            if (stream.available() != member.byteLength) throw IOException("assetRewindUnavailable")
            return VerifiedAsset(member.mediaType, member.byteLength, stream)
        } catch (error: Exception) {
            try { stream.close() } catch (cleanup: Exception) { error.addSuppressed(cleanup) }
            throw error
        }
    }

    companion object {
        fun load(expectedManifestSha256: String, read: (String) -> InputStream): ApkAssetPack {
            require(SHA256_HEX.matches(expectedManifestSha256)) { "assetManifestPinInvalid" }
            val bytes = read("$APK_ASSETS/manifest.json").use(::readManifest)
            require(MessageDigest.getInstance("SHA-256").digest(bytes).hex() == expectedManifestSha256) {
                "assetManifestDigestMismatch"
            }
            return ApkAssetPack(parseManifest(strictText(bytes)), read)
        }

        private fun parseManifest(source: String): Map<String, Member> {
            val json = JSONTokener(source)
            val manifest = json.nextValue() as? JSONObject ?: error("assetManifestInvalid")
            require(json.nextClean() == '\u0000' && manifest.length() == 6 &&
                manifest.integer("schemaVersion") == 1L &&
                manifest.string("productVersion").length in 1..64 &&
                manifest.string("entry") == ASSET_ENTRY &&
                manifest.string("contentSecurityPolicy") == ASSET_POLICY) { "assetManifestInvalid" }
            val aliases = manifest.getJSONObject("aliases")
            require(aliases.length() == 1 && aliases.string("/") == ASSET_ENTRY) { "assetAliasInvalid" }
            val files = manifest.getJSONObject("files")
            require(files.length() in 1..MAX_FILES) { "assetCountInvalid" }
            val result = mutableMapOf<String, Member>()
            val caseNames = mutableSetOf<String>()
            var total = 0L
            for (path in files.keys()) {
                val type = requiredMediaType(path)
                require(type != null && caseNames.add(path.lowercase())) { "assetPathInvalid" }
                val record = files.getJSONObject(path)
                val length = record.integer("byteLength")
                val sha256 = record.string("sha256")
                require(record.length() == 3 && record.string("mediaType") == type &&
                    length in 1..MAX_FILE_BYTES.toLong() && SHA256_HEX.matches(sha256)) { "assetMemberInvalid" }
                total += length
                require(total <= MAX_TOTAL_BYTES) { "assetTotalInvalid" }
                result[path] = Member(type, length.toInt(), sha256)
            }
            require(result.containsKey(ASSET_ENTRY)) { "assetEntryMissing" }
            return result
        }

        private fun requiredMediaType(path: String): String? {
            if (path == ASSET_ENTRY) return "text/html"
            if (SurfaceGuard.assetPath(SurfaceGuard.ORIGIN + path) != path) return null
            val namespaceEnd = path.indexOf('/', startIndex = 1)
            if (namespaceEnd <= 1) return null
            val leaf = path.substring(namespaceEnd + 1)
            if (leaf.length !in 1..255 || '/' in leaf || leaf.startsWith('.') || leaf.endsWith('.') ||
                DEVICE_LEAF.matches(leaf.substringBefore('.').uppercase())) return null
            val ext = leaf.substringAfterLast('.', "")
            return when (path.substring(1, namespaceEnd)) {
                "assets" -> when (ext) {
                    "js", "mjs" -> "text/javascript"
                    "css" -> "text/css"
                    "json" -> "application/json"
                    "wasm" -> "application/wasm"
                    "svg" -> "image/svg+xml"
                    "png" -> "image/png"
                    "jpg", "jpeg" -> "image/jpeg"
                    "webp" -> "image/webp"
                    "gif" -> "image/gif"
                    "woff2", "ttf", "otf" -> "font/$ext"
                    else -> null
                }
                "fonts" -> when (ext) {
                    "woff2", "ttf", "otf" -> "font/$ext"
                    "txt" -> TEXT_NOTICE
                    else -> null
                }
                else -> null
            }
        }
    }
}

private fun readManifest(stream: InputStream): ByteArray {
    val buffer = ByteArray(DEFAULT_BUFFER_SIZE)
    val output = ByteArrayOutputStream()
    while (true) {
        val count = stream.read(buffer)
        if (count == -1) return output.toByteArray()
        if (count <= 0 || count > MAX_MANIFEST_BYTES - output.size()) throw IOException("assetManifestBudget")
        output.write(buffer, 0, count)
    }
}

private fun JSONObject.string(name: String): String = get(name) as? String ?: error("assetManifestInvalid")

private fun JSONObject.integer(name: String): Long = when (val value = get(name)) {
    is Int -> value.toLong()
    is Long -> value
    else -> error("assetManifestInvalid")
}

private fun ByteArray.hex(): String {
    val hex = "0123456789abcdef"
    return buildString(size * 2) {
        for (byte in this@hex) {
            val value = byte.toInt() and 0xff
            append(hex[value ushr 4])
            append(hex[value and 0xf])
        }
    }
}
