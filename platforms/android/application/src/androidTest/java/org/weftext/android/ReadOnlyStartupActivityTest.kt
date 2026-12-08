package org.weftext.android

import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.ParcelFileDescriptor
import android.os.Process
import android.os.SystemClock
import android.system.Os
import android.system.OsConstants
import android.widget.Button
import android.widget.TextView
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.weftext.android.host.AndroidSelectedOriginal
import org.weftext.android.localhost.AndroidSettledHostFixture
import java.io.File
import java.nio.file.Files
import java.util.concurrent.atomic.AtomicBoolean

@RunWith(AndroidJUnit4::class)
class ReadOnlyStartupActivityTest {
    private val instrumentation = InstrumentationRegistry.getInstrumentation()
    private val context = instrumentation.targetContext

    @Test
    fun startupUsesOnlyTheAdmittedOriginalAndClosesItsActualOwner() {
        val noProfile = launch(Intent(Intent.ACTION_VIEW, Uri.parse("content://example.invalid/synthetic.typ"))
            .putExtra("ownerHandle", 1L))
        onMain {
            assertEquals(context.getString(R.string.no_admitted_profile), status(noProfile))
            assertEquals("", source(noProfile))
            noProfile.findViewById<Button>(R.id.startup_close).performClick()
        }
        waitFor("unconfigured Activity to exit") { noProfile.isDestroyed }

        System.loadLibrary("android_local_host_fixture")
        val root = Files.createTempDirectory(context.noBackupFilesDir.toPath(), "startup-qa-").toFile()
        val fd = Os.open(root.path, OsConstants.O_RDONLY or OsConstants.O_NOFOLLOW, 0)
        val closed = AtomicBoolean()
        try {
            assertTrue(OsConstants.S_ISDIR(Os.fstat(fd).st_mode))
            ParcelFileDescriptor.dup(fd).use { lease ->
                assertEquals(0, AndroidSettledHostFixture.seed(lease.fd))
                val owner = AndroidSettledHostFixture.open(lease.fd, root.path.encodeToByteArray(), 2)
                assertTrue("Original read-only owner", owner > 0)
                val library = File(root, "weftext-profile/library")
                val original = File(library, "original.typ")
                val exact = "= Original private source\nExact App-owned Typst bytes.\n"
                val originalInode = Os.stat(original.path).st_ino
                onMain {
                    (context.applicationContext as WeftextApplication).admitReadOnly(
                        owner, AndroidSelectedOriginal(original.path, library.path)
                    ) {
                        (AndroidSettledHostFixture.stop() == 0).also(closed::set)
                    }
                }
                val launcherIntent = checkNotNull(context.packageManager.getLaunchIntentForPackage(context.packageName))
                assertEquals(MainActivity::class.java.name, launcherIntent.component?.className)
                val ready = instrumentation.startActivitySync(launcherIntent) as MainActivity
                waitFor("verified source to become visible") { source(ready) == exact }
                onMain {
                    assertTrue(ready.findViewById<TextView>(R.id.startup_source).isShown)
                    ready.findViewById<Button>(R.id.startup_close).performClick()
                }
                waitFor("admitted Activity and owner to close") { ready.isDestroyed && closed.get() }
                assertEquals(0, AndroidSettledHostFixture.lock(lease.fd))
                assertEquals(originalInode, Os.stat(original.path).st_ino)
                assertTrue("Original bytes", original.readBytes().contentEquals(exact.encodeToByteArray()))
            }
        } finally {
            Os.close(fd)
        }
        val observed = JSONObject().apply {
            put("package", context.packageName)
            put("api", Build.VERSION.SDK_INT)
            put("abi", Build.SUPPORTED_ABIS.first())
            put("uid", Process.myUid())
            put("pid", Process.myPid())
            put("unadmittedIntentRefused", true)
            put("originalSourceVisible", true)
            put("originalOwnerClosed", true)
            put("originalLeaseReacquired", true)
            put("originalUnchanged", true)
        }
        instrumentation.sendStatus(2, Bundle().apply { putString("weftextAndroidLauncher", observed.toString()) })
    }

    private fun launch(intent: Intent): MainActivity =
        instrumentation.startActivitySync(intent.setClass(context, MainActivity::class.java)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) as MainActivity

    private fun status(activity: MainActivity): String =
        activity.findViewById<TextView>(R.id.startup_status).text.toString()

    private fun source(activity: MainActivity): String =
        activity.findViewById<TextView>(R.id.startup_source).text.toString()

    private fun waitFor(condition: String, observed: () -> Boolean) {
        val until = SystemClock.elapsedRealtime() + 15_000
        do {
            var passed = false
            onMain { passed = observed() }
            if (passed) return
            SystemClock.sleep(50)
        } while (SystemClock.elapsedRealtime() < until)
        error("Timed out waiting for $condition")
    }

    private fun onMain(action: () -> Unit) {
        var outcome: Result<Unit>? = null
        instrumentation.runOnMainSync { outcome = runCatching(action) }
        checkNotNull(outcome).getOrThrow()
    }
}
