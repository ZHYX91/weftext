package org.weftext.android

import android.accessibilityservice.AccessibilityService
import android.accessibilityservice.AccessibilityServiceInfo
import android.content.ContentUris
import android.content.ContentValues
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Rect
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.os.Process
import android.os.SystemClock
import android.provider.DocumentsContract
import android.provider.MediaStore
import android.system.Os
import android.util.Base64
import android.view.accessibility.AccessibilityNodeInfo
import android.widget.Button
import android.widget.TextView
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import java.io.ByteArrayOutputStream
import java.io.DataInputStream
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
        assertEquals("org.weftext.android", context.packageName)
        assertEquals(context.applicationInfo.uid, Process.myUid())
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

        val name = "weftext-${UUID.randomUUID().toString().replace("-", "").take(12)}.typ"
        val directory = "${Environment.DIRECTORY_DOWNLOADS}/"
        val resolver = context.contentResolver
        val downloads = MediaStore.Downloads.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
        val document = checkNotNull(resolver.insert(downloads, ContentValues().apply {
            put(MediaStore.Downloads.DISPLAY_NAME, name)
            // Android can append a MIME extension when the requested name and MIME do not agree.
            put(MediaStore.Downloads.MIME_TYPE, "application/octet-stream")
            put(MediaStore.Downloads.RELATIVE_PATH, directory)
            put(MediaStore.Downloads.IS_PENDING, 1)
        }))
        val documentId = "msf:${ContentUris.parseId(document)}"
        val providerUri = DocumentsContract.buildDocumentUri("com.android.providers.downloads.documents", documentId)
        val picker = JSONObject().put("package", context.packageName).put("uid", Process.myUid())
            .put("pid", Process.myPid()).put("expectedName", name).put("mediaStoreUri", document.toString())
            .put("documentId", documentId).put("documentUri", providerUri.toString()).put("phase", "publish")
        val captured = try {
            checkNotNull(resolver.openOutputStream(document)).use { it.write(exact) }
            assertEquals(1, resolver.update(document, ContentValues().apply {
                put(MediaStore.Downloads.IS_PENDING, 0)
            }, null, null))
            verifyPublishedDownload(document, name, directory, picker)
            val grantedBeforeSelection = hasReadGrant(providerUri)
            picker.put("grantedBeforeSelection", grantedBeforeSelection)
            assertFalse(grantedBeforeSelection)

            picker.put("phase", "select")
            clickAction(initial)
            selectDownload(name, picker)
            picker.put("phase", "grant").put("grantedAfterSelection", false)
            await("explicit read grant for the exact synthetic Downloads document") { hasReadGrant(providerUri) }
            picker.put("grantedAfterSelection", true)
            picker.put("grantedSha256", sha256(readSyntheticSource(providerUri)))
            picker.put("phase", "coreOpen")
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
            readSyntheticSource(document)
            close(reopened)
            val observed = originalEvidence()
            picker.put("phase", "verified")
            reportPicker(picker)
            observed
        } catch (failure: Throwable) {
            runCatching { reportPickerFailure(picker, failure) }.exceptionOrNull()?.let(failure::addSuppressed)
            throw failure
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
        return JSONObject().put("package", context.packageName).put("api", Build.VERSION.SDK_INT)
            .put("abi", Build.SUPPORTED_ABIS.first()).put("uid", Process.myUid()).put("pid", Process.myPid())
            .put("originalRequest", request).put("originalInode", Os.stat(document.path).st_ino)
            .put("originalSha256", sha256(observed)).put("originalLength", observed.size)
    }

    private fun pickerWindow(): AccessibilityNodeInfo? =
        automation.rootInActiveWindow?.takeIf { it.packageName?.toString()?.endsWith(".documentsui") == true }

    private fun selectDownload(name: String, trace: JSONObject) {
        var requestedRoots = false
        await("Downloads in the picker roots list") {
            val picker = pickerWindow() ?: return@await false
            // The toolbar can also say Downloads. Only the roots list changes the active root.
            val roots = findNode(picker) { it.viewIdResourceName?.endsWith(":id/roots_list") == true }
            if (clickNode(roots) { it.text?.toString() == "Downloads" }) return@await true
            if (!requestedRoots) {
                requestedRoots = clickNode(picker) { it.contentDescription?.toString() == "Show roots" }
            }
            false
        }
        trace.put("downloadsRootSelected", true)
        await("original row inside Downloads") {
            clickNode(pickerWindow()) { it.text?.toString() == name }
        }
    }

    private fun verifyPublishedDownload(uri: Uri, name: String, path: String, trace: JSONObject) {
        val resolver = context.contentResolver
        val columns = arrayOf(MediaStore.Downloads.DISPLAY_NAME, MediaStore.Downloads.RELATIVE_PATH,
            MediaStore.Downloads.IS_PENDING, MediaStore.Downloads.SIZE)
        checkNotNull(resolver.query(uri, columns, null, null, null)).use { cursor ->
            check(cursor.moveToFirst())
            val displayName = cursor.getString(0)
            val relativePath = cursor.getString(1)
            val pending = cursor.getInt(2)
            trace.put("displayName", displayName).put("relativePath", relativePath).put("pending", pending)
                .put("reportedSize", cursor.getLong(3)).put("mime", resolver.getType(uri))
            assertEquals(name, displayName)
            assertEquals(path, relativePath)
            assertEquals(0, pending)
        }
        val bytes = readSyntheticSource(uri)
        trace.put("mediaStoreLength", bytes.size).put("mediaStoreSha256", sha256(bytes))
    }

    private fun hasReadGrant(uri: Uri): Boolean =
        context.checkUriPermission(uri, Process.myPid(), Process.myUid(), Intent.FLAG_GRANT_READ_URI_PERMISSION) ==
            PackageManager.PERMISSION_GRANTED

    private fun readSyntheticSource(uri: Uri): ByteArray {
        val bytes = ByteArray(exact.size)
        DataInputStream(checkNotNull(context.contentResolver.openInputStream(uri))).use { input ->
            input.readFully(bytes)
            assertEquals(-1, input.read())
        }
        assertTrue(bytes.contentEquals(exact))
        return bytes
    }

    private fun sha256(bytes: ByteArray): String =
        MessageDigest.getInstance("SHA-256").digest(bytes).joinToString("") {
            "%02x".format(it.toInt() and 255)
        }

    private fun reportPicker(trace: JSONObject) {
        instrumentation.sendStatus(2, Bundle().apply { putString("weftextAndroidPickerEvidence", trace.toString()) })
    }

    private fun reportPickerFailure(trace: JSONObject, error: Throwable) {
        trace.put("failure", error.message?.take(240) ?: error.javaClass.simpleName)
        val root = automation.rootInActiveWindow
        trace.put("activeWindowPackage", root?.packageName?.toString() ?: JSONObject.NULL)
        if (root == null || pickerWindow()?.windowId != root.windowId) {
            reportPicker(trace)
            return
        }
        val controls = JSONArray()
        collectControls(root, controls, 0)
        trace.put("controls", controls)
        reportPicker(trace)
        capturePickerImage(root.windowId)?.let { bytes ->
            instrumentation.sendStatus(2, Bundle().apply {
                putString("weftextAndroidPickerImage", Base64.encodeToString(bytes, Base64.NO_WRAP))
            })
        }
    }

    private fun collectControls(node: AccessibilityNodeInfo, controls: JSONArray, depth: Int) {
        if (!node.isVisibleToUser || depth > 14 || controls.length() >= 96) return
        val bounds = Rect().also(node::getBoundsInScreen)
        controls.put(JSONObject().put("depth", depth).put("bounds", bounds.flattenToString())
            .put("id", node.viewIdResourceName).put("class", node.className?.toString())
            .put("text", node.text?.toString()?.take(100)).put("label", node.contentDescription?.toString()?.take(100))
            .put("enabled", node.isEnabled).put("clickable", node.isClickable).put("scrollable", node.isScrollable))
        for (index in 0 until node.childCount) {
            if (controls.length() >= 96) return
            node.getChild(index)?.let { collectControls(it, controls, depth + 1) }
        }
    }

    private fun capturePickerImage(windowId: Int): ByteArray? {
        if (pickerWindow()?.windowId != windowId) return null
        val image = automation.takeScreenshot() ?: return null
        try {
            if (pickerWindow()?.windowId != windowId) return null
            val scale = minOf(1.0, 960.0 / maxOf(image.width, image.height))
            val frame = Bitmap.createScaledBitmap(image, (image.width * scale).toInt(),
                (image.height * scale).toInt(), true)
            try {
                val jpeg = ByteArrayOutputStream()
                if (!frame.compress(Bitmap.CompressFormat.JPEG, 70, jpeg) || jpeg.size() > 96 * 1024) return null
                return jpeg.toByteArray()
            } finally {
                if (frame !== image) frame.recycle()
            }
        } finally {
            image.recycle()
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

    private fun await(condition: String, observed: () -> Boolean) {
        val until = SystemClock.elapsedRealtime() + 20_000
        do {
            if (observed()) return
            SystemClock.sleep(100)
        } while (SystemClock.elapsedRealtime() < until)
        error("Timed out waiting for $condition")
    }

    private fun <T> onMain(action: () -> T): T {
        var outcome: Result<T>? = null
        instrumentation.runOnMainSync { outcome = runCatching(action) }
        return checkNotNull(outcome).getOrThrow()
    }
}
