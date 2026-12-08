package org.weftext.android

import android.accessibilityservice.AccessibilityService
import android.accessibilityservice.AccessibilityServiceInfo
import android.content.ContentValues
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.os.Process
import android.os.SystemClock
import android.provider.MediaStore
import android.system.Os
import android.view.accessibility.AccessibilityNodeInfo
import android.webkit.MimeTypeMap
import android.widget.Button
import android.widget.TextView
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import java.io.File
import java.security.MessageDigest
import java.util.UUID

@RunWith(AndroidJUnit4::class)
class ReadOnlyStartupActivityTest {
    private val instrumentation = InstrumentationRegistry.getInstrumentation()
    private val context = instrumentation.targetContext
    private val automation = instrumentation.uiAutomation
    private val exact = "= Original Android Typst\r\nExact 字节 → 🐈.\r\n".encodeToByteArray()
    private val library = File(context.noBackupFilesDir, "weftext-profile/library")

    @Test
    fun importsThroughTheSystemPickerAndReopensTheSameOriginal() {
        automation.serviceInfo = automation.serviceInfo.apply {
            flags = flags or AccessibilityServiceInfo.FLAG_REPORT_VIEW_IDS
        }
        val profile = File(context.noBackupFilesDir, "weftext-profile")
        assertFalse(profile.exists())
        val forged = Intent(Intent.ACTION_VIEW, Uri.parse("content://example.invalid/synthetic.typ"))
            .setClass(context, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            .putExtra("ownerHandle", 1L)
        val initial = instrumentation.startActivitySync(forged) as MainActivity
        await("no profile") {
            onMain { status(initial) == context.getString(R.string.no_admitted_profile) && source(initial).isEmpty() }
        }
        assertFalse(profile.exists())
        clickAction(initial)
        await("profile ready") { onMain { status(initial) == context.getString(R.string.awaiting_original) } }
        assertTrue(profile.isDirectory)
        assertFalse(library.exists())

        clickAction(initial)
        await("system picker window") { pickerWindow() != null }
        assertTrue(automation.performGlobalAction(AccessibilityService.GLOBAL_ACTION_BACK))
        await("return from canceled picker") {
            onMain {
                initial.hasWindowFocus() && initial.findViewById<Button>(R.id.startup_action).isShown &&
                    source(initial).isEmpty()
            }
        }
        assertFalse(library.exists())

        val name = "Weftext-SAF-${UUID.randomUUID()}.typ"
        val downloads = "${Environment.DIRECTORY_DOWNLOADS}/"
        // MediaStore appends a default extension when the requested MIME disagrees with the name.
        val fixtureMime = MimeTypeMap.getSingleton().getMimeTypeFromExtension("typ") ?: "application/octet-stream"
        val resolver = context.contentResolver
        val document = checkNotNull(resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, ContentValues().apply {
            put(MediaStore.Downloads.DISPLAY_NAME, name)
            put(MediaStore.Downloads.RELATIVE_PATH, downloads)
            put(MediaStore.Downloads.MIME_TYPE, fixtureMime)
            put(MediaStore.Downloads.IS_PENDING, 1)
        }))
        val captured = try {
            checkNotNull(resolver.openOutputStream(document)).use { it.write(exact) }
            assertEquals(1, resolver.update(document, ContentValues().apply {
                put(MediaStore.Downloads.IS_PENDING, 0)
            }, null, null))
            verifyPickerFixture(document, name, downloads)
            clickAction(initial)
            selectDownload(name)
            val expected = exact.decodeToString(throwOnInvalidSequence = true)
            await("Core original visible") {
                onMain { initial.findViewById<TextView>(R.id.startup_source).isShown && source(initial) == expected }
            }
            val original = checkNotNull(library.listFiles()).single { it.extension == "typ" }
            val receipt = JSONObject(File(library, ".original-source").readText())
            val request = UUID.fromString(receipt.getString("request_id")).toString()
            assertEquals("$request.typ", original.name)
            assertEquals(exact.size, receipt.getInt("length"))
            val inode = Os.stat(original.path).st_ino
            assertTrue(original.readBytes().contentEquals(exact))
            assertFalse(File(context.noBackupFilesDir, "android-original-inputs").exists())
            assertTrue(resolver.persistedUriPermissions.isEmpty())
            val originalOwner = AndroidOriginalOwner.open(context, initialize = false, original = null)
            assertTrue(originalOwner > 0)
            await("the installed launcher has focus") {
                automation.rootInActiveWindow?.packageName?.toString() == context.packageName &&
                    onMain { initial.hasWindowFocus() }
            }
            assertTrue(automation.performGlobalAction(AccessibilityService.GLOBAL_ACTION_BACK))
            await("system Back closed the launcher") { onMain { initial.isDestroyed } }

            val launch = checkNotNull(context.packageManager.getLaunchIntentForPackage(context.packageName))
            val reopened = instrumentation.startActivitySync(launch) as MainActivity
            await("same Core source reopened") { onMain { source(reopened) == expected } }
            val reopenedOwner = AndroidOriginalOwner.open(context, initialize = false, original = null)
            assertTrue("A new owner took the original lease after system Back",
                reopenedOwner > 0 && reopenedOwner != originalOwner)
            assertEquals(inode, Os.stat(original.path).st_ino)
            assertTrue(original.readBytes().contentEquals(exact))
            checkNotNull(resolver.openInputStream(document)).use { assertTrue(it.readBytes().contentEquals(exact)) }
            close(reopened)
            originalEvidence()
        } finally {
            resolver.delete(document, null, null)
        }

        val observed = captured.apply {
            put("unadmittedIntentRefused", true)
            put("originalSourceVisible", true)
            put("originalOwnerClosed", true)
            put("systemBackClosedOwner", true)
            put("originalLeaseReacquired", true)
            put("originalUnchanged", true)
            put("systemPickerSelectedOriginal", true)
            put("canceledPickerPublishedNothing", true)
        }
        instrumentation.sendStatus(2, Bundle().apply { putString("weftextAndroidLauncher", observed.toString()) })
    }

    @Test
    fun reopensPublishedOriginalFromFreshProcess() {
        val initial = originalEvidence()
        val launch = checkNotNull(context.packageManager.getLaunchIntentForPackage(context.packageName))
        val reopened = instrumentation.startActivitySync(launch) as MainActivity
        await("persisted Core original visible") {
            onMain { source(reopened) == exact.decodeToString(throwOnInvalidSequence = true) }
        }
        close(reopened)
        check(initial.toString() == originalEvidence().toString())
        instrumentation.sendStatus(2, Bundle().apply { putString("weftextAndroidLauncherReopen", initial.toString()) })
    }

    private fun originalEvidence(): JSONObject {
        val document = checkNotNull(library.listFiles()).single { it.extension == "typ" }
        val request = UUID.fromString(document.nameWithoutExtension).toString()
        val observed = document.readBytes()
        assertTrue(observed.contentEquals(exact))
        val digest = MessageDigest.getInstance("SHA-256").digest(observed).joinToString("") {
            "%02x".format(it.toInt() and 255)
        }
        return JSONObject().put("package", context.packageName).put("api", Build.VERSION.SDK_INT)
            .put("abi", Build.SUPPORTED_ABIS.first()).put("uid", Process.myUid()).put("pid", Process.myPid())
            .put("originalRequest", request).put("originalInode", Os.stat(document.path).st_ino)
            .put("originalSha256", digest).put("originalLength", observed.size)
    }

    private fun verifyPickerFixture(document: Uri, name: String, relativePath: String) {
        val resolver = context.contentResolver
        val columns = arrayOf(MediaStore.Downloads.DISPLAY_NAME, MediaStore.Downloads.RELATIVE_PATH,
            MediaStore.Downloads.MIME_TYPE)
        val observed = checkNotNull(resolver.query(document, columns, null, null, null)).use { cursor ->
            check(cursor.moveToFirst()) { "Published Downloads fixture missing" }
            assertEquals("Published Downloads display name", name, cursor.getString(0))
            assertEquals("Published Downloads relative path", relativePath, cursor.getString(1))
            JSONObject().put("displayName", cursor.getString(0)).put("relativePath", cursor.getString(1))
                .put("mimeType", cursor.getString(2)).put("authority", document.authority)
        }
        val bytes = checkNotNull(resolver.openInputStream(document)).use { it.readBytes() }
        assertTrue("Published Downloads fixture bytes changed", bytes.contentEquals(exact))
        instrumentation.sendStatus(2, Bundle().apply {
            putString("weftextAndroidLauncherFixture", observed.put("length", bytes.size).toString())
        })
    }

    private fun pickerDetails(name: String): String {
        val root = pickerWindow() ?: return "DocumentsUI window absent"
        val matches = listOf(name.removeSuffix(".typ"), "Downloads", "Recent", "Show roots").flatMap { term ->
            root.findAccessibilityNodeInfosByText(term).take(3).map { node ->
                val label = (node.text ?: node.contentDescription)?.toString()?.take(80)
                "${node.viewIdResourceName ?: node.className} $label"
            }
        }.distinct()
        return "${root.packageName} picker matches: $matches"
    }

    private fun pickerWindow(): AccessibilityNodeInfo? =
        automation.rootInActiveWindow?.takeIf { it.packageName?.toString()?.endsWith(".documentsui") == true }

    private fun selectDownload(name: String) {
        var selected = false
        var requestedRoots = false
        await("original row or Downloads in the picker roots list") {
            val picker = pickerWindow() ?: return@await false
            selected = clickNode(picker) { it.text?.toString() == name }
            if (selected) return@await true

            // The toolbar can also say Downloads. Only the roots list changes the active root.
            val roots = findNode(picker) { it.viewIdResourceName?.endsWith(":id/roots_list") == true }
            if (clickNode(roots) { it.text?.toString() == "Downloads" }) return@await true
            if (!requestedRoots) {
                requestedRoots = clickNode(picker) { it.contentDescription?.toString() == "Show roots" }
            }
            false
        }
        if (!selected) {
            await("original row inside Downloads", { pickerDetails(name) }) {
                clickNode(pickerWindow()) { it.text?.toString() == name }
            }
        }
    }

    private fun clickNode(root: AccessibilityNodeInfo?, matches: (AccessibilityNodeInfo) -> Boolean): Boolean {
        var node = findNode(root, matches)
        while (node != null) {
            if (node.isClickable && node.performAction(AccessibilityNodeInfo.ACTION_CLICK)) return true
            if (node == root) break
            node = node.parent
        }
        return false
    }

    private fun findNode(root: AccessibilityNodeInfo?, matches: (AccessibilityNodeInfo) -> Boolean): AccessibilityNodeInfo? {
        if (root == null || !root.isVisibleToUser) return null
        if (matches(root)) return root
        for (index in 0 until root.childCount) {
            findNode(root.getChild(index), matches)?.let { return it }
        }
        return null
    }

    private fun clickAction(activity: MainActivity) =
        onMain { assertTrue(activity.findViewById<Button>(R.id.startup_action).performClick()) }

    private fun close(activity: MainActivity) {
        onMain { assertTrue(activity.findViewById<Button>(R.id.startup_close).performClick()) }
        await("owner closed and Activity exited") { onMain { activity.isDestroyed } }
    }

    private fun status(activity: MainActivity): String =
        activity.findViewById<TextView>(R.id.startup_status).text.toString()

    private fun source(activity: MainActivity): String =
        activity.findViewById<TextView>(R.id.startup_source).text.toString()

    private fun await(condition: String, details: (() -> String)? = null, observed: () -> Boolean) {
        val until = SystemClock.elapsedRealtime() + 20_000
        do {
            if (observed()) return
            SystemClock.sleep(100)
        } while (SystemClock.elapsedRealtime() < until)
        val diagnosis = details?.invoke()?.let { " ($it)" }.orEmpty()
        error("Timed out waiting for $condition$diagnosis")
    }

    private fun <T> onMain(action: () -> T): T {
        var outcome: Result<T>? = null
        instrumentation.runOnMainSync { outcome = runCatching(action) }
        return checkNotNull(outcome).getOrThrow()
    }
}
