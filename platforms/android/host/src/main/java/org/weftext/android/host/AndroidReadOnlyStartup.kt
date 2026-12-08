package org.weftext.android.host

import android.os.Looper
import android.util.Base64
import org.json.JSONObject
import java.util.UUID

/** Coordinates come from the same trusted owner that opened the private profile. */
data class AndroidSelectedOriginal(val path: String, val root: String)

data class AndroidReadOnlyView(val version: String, val source: String?)

/** The native Activity's bounded read of an already-admitted App owner. */
object AndroidReadOnlyStartup {
    fun read(ownerHandle: Long, original: AndroidSelectedOriginal?): AndroidReadOnlyView {
        check(Looper.myLooper() != Looper.getMainLooper()) { "androidLocalMainThreadDispatch" }
        val handle = AndroidLocalHostJni.issue(ownerHandle)
        check(handle > 0) { "androidLocalOwnerUnavailable" }
        var failure: Exception? = null
        try {
            val guard = SurfaceGuard()
            val surface = readLocalSurface(guard.generation, handle)
            requireLocalBinding(guard, surface)
            val routes = surface.localContract.calls.toSet()
            val capabilities = NativeLocalCall("capabilities", "get", "/api/bootstrap")
            val open = NativeLocalCall("open", "post", "/api/open")
            val expected = if (original == null) setOf(capabilities) else setOf(capabilities, open)
            check(routes == expected && surface.localContract.calls.size == expected.size) {
                "androidLocalContractInvalid"
            }
            val bootstrap = call(handle, surface.issuedBinding, capabilities)
            val flags = bootstrap.getJSONObject("capabilities")
            check(bootstrap.get("platform") == "android" && bootstrap.isNull("initialDocument") &&
                bootstrap.isNull("initialDocumentError") && bootstrap.getJSONArray("recoveries").length() == 0 &&
                flags.keys().asSequence().toSet() == READ_ONLY_CAPABILITIES &&
                flags.keys().asSequence().all { flags.get(it) == false }) { "androidLocalBootstrapInvalid" }
            val version = bootstrap.get("version") as String
            val source = original?.let {
                val selected = call(handle, surface.issuedBinding, open, JSONObject().put("path", it.path).put("root", it.root))
                check(selected.get("kind") == "ordinary" && selected.get("path") == it.path && selected.get("root") == it.root &&
                    !selected.has("workspaceId") && !selected.has("nodeId") && !selected.has("recoveredDraft") &&
                    selected.get("recoveredDraftConflict") == false &&
                    selected.getJSONArray("recoveredDraftVariants").length() == 0) { "androidLocalOriginalInvalid" }
                for (key in listOf("sessionId", "baseId", "viewInputId")) {
                    val id = selected.get(key) as String
                    check(UUID.fromString(id).toString() == id) { "androidLocalOriginalInvalid" }
                }
                selected.get("source") as String
            }
            return AndroidReadOnlyView(version, source)
        } catch (error: Exception) {
            failure = error
            throw error
        } finally {
            val stopped = AndroidLocalHostJni.retire(handle)
            if (stopped != RETIRED && stopped != INACTIVE) {
                val error = IllegalStateException("androidLocalRetirementUnconfirmed")
                if (failure == null) throw error
                failure.addSuppressed(error)
            }
        }
    }

    private fun call(handle: Long, binding: NativeLocalBinding, call: NativeLocalCall, body: JSONObject? = null): JSONObject {
        val coordinates = mapOf("ownerId" to binding.ownerId, "ownerGeneration" to binding.ownerGeneration,
            "surfaceId" to binding.surfaceId, "surfaceEpoch" to binding.surfaceEpoch,
            "requestId" to UUID.randomUUID().toString())
        val envelope = JSONObject(coordinates)
            .put("schemaVersion", 1).put("kind", call.kind)
            .put("bodyBase64", body?.let { Base64.encodeToString(it.toString().encodeToByteArray(), Base64.NO_WRAP) } ?: "")
        val reply = JSONObject(strictText(AndroidLocalHostJni.dispatch(handle, envelope.toString().encodeToByteArray())))
        check(reply.get("schemaVersion") == 1 && reply.get("status") == 200 &&
            reply.get("contentType") == "application/json" && coordinates.all { (key, value) -> reply.get(key) == value }) {
            "androidLocalReplyInvalid"
        }
        return JSONObject(strictText(Base64.decode(reply.get("bodyBase64") as String, Base64.NO_WRAP)))
    }

    private val READ_ONLY_CAPABILITIES = setOf("ordinaryFiles", "folderNodes", "sourceEditing", "boundedRichEditing",
        "nativeTypst", "serverSync", "officeExport", "localNoteTimeline", "embeddedQueryViews")
}
