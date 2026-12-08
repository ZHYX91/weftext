package org.weftext.android

import android.app.Application
import android.os.Handler
import android.os.Looper
import org.weftext.android.host.AndroidReadOnlyStartup
import org.weftext.android.host.AndroidReadOnlyView
import org.weftext.android.host.AndroidSelectedOriginal
import java.util.concurrent.Executors

class WeftextApplication : Application() {
    private data class Admission(val ownerHandle: Long, val original: AndroidSelectedOriginal?, val close: () -> Boolean)
    internal sealed interface Startup {
        data object NoAdmittedProfile : Startup
        data object ReadUnavailable : Startup
        data class Available(val view: AndroidReadOnlyView) : Startup
    }

    private val main = Handler(Looper.getMainLooper())
    private val requests = Executors.newSingleThreadExecutor()
    private var admission: Admission? = null
    private var closing = false

    /** Called in-process by the owner that retained the real Rust runtime and original private profile. */
    internal fun admitReadOnly(ownerHandle: Long, original: AndroidSelectedOriginal?, close: () -> Boolean) {
        check(Looper.myLooper() == Looper.getMainLooper())
        check(ownerHandle > 0 && admission == null && !closing)
        admission = Admission(ownerHandle, original, close)
    }

    internal fun readStartup(onResult: (Startup) -> Unit) {
        val current = admission
        if (current == null) {
            onResult(Startup.NoAdmittedProfile)
            return
        }
        if (closing) {
            onResult(Startup.ReadUnavailable)
            return
        }
        requests.execute {
            val result = try {
                Startup.Available(AndroidReadOnlyStartup.read(current.ownerHandle, current.original))
            } catch (_: Exception) {
                Startup.ReadUnavailable
            } catch (_: LinkageError) {
                Startup.ReadUnavailable
            }
            main.post {
                onResult(when {
                    admission === current && !closing -> result
                    admission == null -> Startup.NoAdmittedProfile
                    else -> Startup.ReadUnavailable
                })
            }
        }
    }

    internal fun closeStartup(onClosed: (Boolean) -> Unit) {
        val current = admission
        if (current == null) {
            onClosed(true)
            return
        }
        if (closing) {
            onClosed(false)
            return
        }
        closing = true
        requests.execute {
            val closed = try {
                current.close()
            } catch (_: Exception) {
                false
            } catch (_: LinkageError) {
                false
            }
            main.post {
                if (closed) admission = null
                closing = false
                onClosed(closed)
            }
        }
    }
}
