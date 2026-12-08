package org.weftext.android.host

import android.net.Uri
import android.os.Looper
import org.json.JSONObject
import java.util.concurrent.Executor
import java.util.concurrent.atomic.AtomicReference

/** Binds an Activity to the Application's already-admitted Rust read owner.
 * The Application first loads the same library that holds its owner binding.
 */
class AndroidLocalSurfaceHost(
    private val ownerHandle: Long,
    override val nativeAssetManifestSha256: String,
    private val requests: Executor,
    private val onBackgrounded: () -> Unit,
    private val onTransportFailure: (String) -> Unit,
    private val onExternalLink: (Uri) -> Unit,
) : NativeSurfaceHost {
    private data class Active(val generation: String, val handle: Long)

    private val active = AtomicReference<Active?>()

    override fun opened(generation: String, messageObject: String): NativeLocalSurface {
        check(Looper.myLooper() == Looper.getMainLooper()) { "androidLocalOpenThread" }
        check(active.get() == null) { "androidLocalSurfaceAlreadyOpen" }
        val handle = try {
            AndroidLocalHostJni.issue(ownerHandle)
        } catch (error: LinkageError) {
            throw IllegalStateException("androidLocalLibraryUnavailable", error)
        }
        check(handle > 0L) { "androidLocalOwnerUnavailable" }
        val activeSurface = Active(generation, handle)
        active.set(activeSurface)
        try {
            return readLocalSurface(generation, handle)
        } catch (error: Exception) {
            try { detach(activeSurface) }
            catch (retirement: Exception) { error.addSuppressed(retirement) }
            throw error
        }
    }

    override fun dispatch(message: ByteArray, reply: (Result<ByteArray>) -> Unit) {
        val issued = checkNotNull(active.get()) { "androidLocalSurfaceUnavailable" }
        requests.execute {
            val result = runCatching {
                check(Looper.myLooper() != Looper.getMainLooper()) { "androidLocalMainThreadDispatch" }
                check(active.get() === issued) { "androidLocalSurfaceUnavailable" }
                AndroidLocalHostJni.dispatch(issued.handle, message)
            }
            reply(result)
        }
    }

    override fun requestClose(onPermitted: () -> Unit) {
        val issued = active.get() ?: return
        if (detach(issued)) onPermitted()
    }

    override fun retired(generation: String) {
        val issued = active.get()
        if (issued?.generation == generation) detach(issued)
    }

    override fun backgrounded() = onBackgrounded()
    override fun transportFailure(code: String) = onTransportFailure(code)
    override fun externalLink(uri: Uri) = onExternalLink(uri)

    private fun detach(issued: Active): Boolean {
        if (active.get() !== issued) return false
        return when (AndroidLocalHostJni.retire(issued.handle)) {
            RETIRED, INACTIVE -> active.compareAndSet(issued, null)
            else -> {
                transportFailure("androidLocalRetirementUnconfirmed")
                false
            }
        }
    }
}

internal fun readLocalSurface(generation: String, handle: Long): NativeLocalSurface {
    val issued = readBinding(metadata(handle, false))
    val contract = metadata(handle, true)
    val calls = contract.getJSONArray("calls")
    check(calls.length() in 1..64) { "androidLocalContractInvalid" }
    val routes = (0 until calls.length()).map {
        val call = calls.getJSONObject(it)
        NativeLocalCall(call.get("kind") as String, call.get("method") as String, call.get("path") as String)
    }
    val model = NativeLocalContract(contract.get("schemaVersion") as Int,
        readBinding(contract.getJSONObject("binding")), routes)
    return NativeLocalSurface(generation, issued, model)
}

private fun metadata(handle: Long, contract: Boolean): JSONObject {
    val bytes = AndroidLocalHostJni.metadata(handle, contract)
    check(bytes.size in 1..65_536) { "androidLocalContractInvalid" }
    return JSONObject(strictText(bytes))
}

private fun readBinding(value: JSONObject) = NativeLocalBinding(
    value.get("ownerId") as String,
    value.get("ownerGeneration") as String,
    value.get("surfaceId") as String,
    value.get("surfaceEpoch") as String,
)

/** The opaque numbers originate in the linked Rust owner table, outside WebView. */
internal object AndroidLocalHostJni {
    @JvmStatic external fun issue(owner: Long): Long
    @JvmStatic external fun retire(surface: Long): Int
    @JvmStatic external fun metadata(surface: Long, contract: Boolean): ByteArray
    @JvmStatic external fun dispatch(surface: Long, original: ByteArray): ByteArray
}

internal const val RETIRED = 0
internal const val INACTIVE = 1
