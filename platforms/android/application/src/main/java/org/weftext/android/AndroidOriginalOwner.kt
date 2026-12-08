package org.weftext.android

import android.content.Context
import android.os.ParcelFileDescriptor
import android.system.Os
import android.system.OsConstants
import org.weftext.android.host.AndroidReadOnlyStartup
import org.weftext.android.host.AndroidReadOnlyView
import org.weftext.android.host.AndroidSelectedOriginal
import java.io.File
import java.util.UUID

internal object AndroidOriginalOwner {
    const val SOURCE_LIMIT = 2L * 1024 * 1024
    const val NO_PROFILE = 0L
    const val NO_ORIGINAL = -2L

    init { System.loadLibrary("weftext_android_application") }

    fun open(context: Context, initialize: Boolean, original: Pair<String, ByteArray>?): Long {
        val root = context.noBackupFilesDir
        val fd = Os.open(root.path, OsConstants.O_RDONLY or OsConstants.O_NOFOLLOW or OsConstants.O_CLOEXEC, 0)
        try {
            check(OsConstants.S_ISDIR(Os.fstat(fd).st_mode)) { "appStorageRoot" }
            ParcelFileDescriptor.dup(fd).use {
                return openOriginal(it.fd, root.absolutePath.encodeToByteArray(), initialize,
                    original?.first?.encodeToByteArray(), original?.second)
            }
        } finally {
            Os.close(fd)
        }
    }

    fun read(context: Context, owner: Long): AndroidReadOnlyView {
        val id = checkNotNull(originalId(owner)).decodeToString(throwOnInvalidSequence = true)
        check(UUID.fromString(id).toString() == id) { "originalRequest" }
        val library = File(context.noBackupFilesDir, "weftext-profile/library")
        return AndroidReadOnlyStartup.read(owner, AndroidSelectedOriginal(File(library, "$id.typ").path, library.path))
    }

    fun close(owner: Long): Boolean = closeOriginal(owner) == 0

    @JvmStatic private external fun openOriginal(fd: Int, path: ByteArray, initialize: Boolean,
        request: ByteArray?, bytes: ByteArray?): Long
    @JvmStatic private external fun originalId(owner: Long): ByteArray?
    @JvmStatic private external fun closeOriginal(owner: Long): Int
}
