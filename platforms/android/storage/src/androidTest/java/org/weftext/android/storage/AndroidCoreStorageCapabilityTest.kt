package org.weftext.android.storage

import android.os.Build
import android.os.Bundle
import android.os.ParcelFileDescriptor
import android.os.Process
import android.system.Os
import android.system.OsConstants
import androidx.test.platform.app.InstrumentationRegistry
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Test

/** Runs in the disposable instrumentation package's ordinary application UID. */
class AndroidCoreStorageCapabilityTest {
    @Test fun qualifiesTheFrameworkRootAndFixturePublication() {
        val instrumentation = InstrumentationRegistry.getInstrumentation()
        val context = instrumentation.targetContext
        assertEquals("org.weftext.android.storage.test", context.packageName)
        assertEquals(context.applicationInfo.uid, Process.myUid())
        val fd = Os.open(context.noBackupFilesDir.path, OsConstants.O_RDONLY or OsConstants.O_NOFOLLOW or
            OsConstants.O_CLOEXEC or OsConstants.O_NONBLOCK, 0)
        val (result, publication) = try {
            check(OsConstants.S_ISDIR(Os.fstat(fd).st_mode)) { "appPrivateRootNotDirectory" }
            ParcelFileDescriptor.dup(fd).use { root ->
                val readback = NativeCoreStorageCapability.exercise(root.fd)
                val publish = if (hardLinkOutcome(readback) == null) null
                    else NativeCoreStorageCapability.exercisePublication(root.fd)
                Pair(readback, publish)
            }
        } finally { Os.close(fd) }
        val hardLinkOutcome = hardLinkOutcome(result)
        val publicationStage = publication?.div(4096)
        val publicationOutcome = when {
            publication == null -> "notStarted"
            publication == 0 -> "verified"
            publicationStage == 36 -> "fileSyncFailedOriginalsPreserved"
            publicationStage == 37 -> "publicationRejected"
            publicationStage == 40 -> "publicationUnconfirmed"
            publicationStage != null && publicationStage in 60..68 -> "originalJournalFixtureFailed"
            publicationStage != null && publicationStage in 70..78 -> "originalDraftFixtureFailed"
            publicationStage != null && publicationStage in 80..88 -> "orderedSaveFixtureFailed"
            else -> "failed"
        }
        val report = JSONObject()
            .put("result", if (hardLinkOutcome == null) result else 0)
            .put("hardLinkOutcome", hardLinkOutcome ?: JSONObject.NULL)
            .put("hardLinkErrno", if (hardLinkOutcome == null) JSONObject.NULL else result)
            .put("publicationOutcome", publicationOutcome)
            .put("publicationResult", publication ?: JSONObject.NULL)
            .put("package", context.packageName)
            .put("api", Build.VERSION.SDK_INT)
            .put("abi", Build.SUPPORTED_ABIS.first())
            .put("pid", Process.myPid())
            .put("uid", Process.myUid())
        instrumentation.sendStatus(2, Bundle().apply { putString("weftextAndroidCoreCapability", report.toString()) })
        assertEquals("Core capability returned stage ${result / 4096}, errno ${result % 4096}",
            0, report.getInt("result"))
        assertEquals("Publication outcome $publicationOutcome at stage $publicationStage, errno ${publication?.rem(4096)}",
            0, report.getInt("publicationResult"))
    }

    private fun hardLinkOutcome(result: Int): String? = when (result) {
        0 -> "coreRejected"
        OsConstants.EACCES, OsConstants.EPERM -> "platformDenied"
        else -> null
    }
}

private object NativeCoreStorageCapability {
    init { System.loadLibrary("android_storage_capability") }
    external fun exercise(rootFd: Int): Int
    external fun exercisePublication(rootFd: Int): Int
}
