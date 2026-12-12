package org.weftext.android

import android.app.Application
import android.content.Intent
import android.os.Handler
import android.os.Looper
import org.weftext.android.host.AndroidReadOnlyView
import org.weftext.android.host.PendingPicker
import org.weftext.android.host.SafDocuments
import java.util.concurrent.Executors

class WeftextApplication : Application() {
    internal sealed interface Startup {
        data object NoAdmittedProfile : Startup
        data object AwaitingOriginal : Startup
        data object ReadUnavailable : Startup
        data object SelectionUnavailable : Startup
        data class Available(val view: AndroidReadOnlyView) : Startup
    }

    private val main = Handler(Looper.getMainLooper())
    private val requests = Executors.newSingleThreadExecutor()
    private var owner = 0L // Accessed only by the request executor.

    internal fun readStartup(onResult: (Startup) -> Unit) = submit(onResult) { inspect(false, null) }

    internal fun initialize(onResult: (Startup) -> Unit) = submit(onResult) { inspect(true, null) }

    internal fun openSelection(picker: PendingPicker, resultCode: Int, intent: Intent?,
                               onResult: (Startup) -> Unit) = submit(onResult) {
        val saf = SafDocuments(this)
        val original = try {
            val selected = saf.selected(picker, resultCode, intent, persistPermission = false)
                ?: return@submit inspect(false, null)
            saf.readOriginal(selected, AndroidOriginalOwner.SOURCE_LIMIT).also {
                it.decodeToString(throwOnInvalidSequence = true)
            }
        } catch (_: Exception) {
            return@submit Startup.SelectionUnavailable
        }
        inspect(false, picker.id to original)
    }

    private fun inspect(initialize: Boolean, original: Pair<String, ByteArray>?): Startup {
        if (owner > 0 && (initialize || original != null)) return Startup.ReadUnavailable
        val admitted = AndroidOriginalOwner.open(this, initialize, original)
        return when {
            admitted > 0 -> {
                owner = admitted
                Startup.Available(AndroidOriginalOwner.read(this, admitted))
            }
            admitted == AndroidOriginalOwner.NO_PROFILE -> Startup.NoAdmittedProfile
            admitted == AndroidOriginalOwner.NO_ORIGINAL -> Startup.AwaitingOriginal
            else -> Startup.ReadUnavailable
        }
    }

    private fun submit(onResult: (Startup) -> Unit, action: () -> Startup) {
        requests.execute {
            val outcome = try { action() }
            catch (_: Exception) { Startup.ReadUnavailable }
            catch (_: LinkageError) { Startup.ReadUnavailable }
            main.post { onResult(outcome) }
        }
    }

    internal fun closeStartup(onClosed: (Boolean) -> Unit) {
        requests.execute {
            val closed = try { owner == 0L || AndroidOriginalOwner.close(owner) }
            catch (_: Exception) { false }
            catch (_: LinkageError) { false }
            if (closed) owner = 0
            main.post { onClosed(closed) }
        }
    }
}
