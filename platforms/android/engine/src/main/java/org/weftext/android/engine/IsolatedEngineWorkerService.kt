package org.weftext.android.engine

import android.content.res.AssetManager
import android.os.Process
import org.weftext.android.host.FrozenWorkKind
import org.weftext.android.host.FrozenWorkerService
import java.nio.ByteBuffer

/** The concrete Engine role. The installed service must keep its isolated manifest. */
class IsolatedEngineWorkerService : FrozenWorkerService() {
    override fun executeFrozen(kind: FrozenWorkKind, exactWire: ByteBuffer): ByteArray {
        check(Process.myUid() != applicationInfo.uid) { "engineWorkerNotIsolated" }
        check(exactWire.isDirect && exactWire.isReadOnly && exactWire.position() == 0 &&
            exactWire.limit() == exactWire.capacity()) { "engineWorkerInputView" }
        return try {
            NativeEngine.execute(kind, exactWire, applicationContext.assets)
        } catch (error: LinkageError) {
            throw IllegalStateException("engineWorkerLibraryUnavailable", error)
        }
    }
}

private object NativeEngine {
    init { System.loadLibrary("weftext_frozen_worker_ffi") }

    fun execute(kind: FrozenWorkKind, exactWire: ByteBuffer, assets: AssetManager): ByteArray {
        val role = when (kind) {
            FrozenWorkKind.RENDER -> 1
            FrozenWorkKind.NOTES -> 2
        }
        return checkNotNull(nativeExecute(role, exactWire, assets)) { "engineWorkerExecutionFailed" }
    }

    private external fun nativeExecute(role: Int, exactWire: ByteBuffer, assets: AssetManager): ByteArray?
}
