package org.weftext.android.engine

import android.annotation.TargetApi
import android.content.ComponentName
import android.graphics.pdf.PdfRenderer
import android.os.Bundle
import android.os.ParcelFileDescriptor
import android.os.Process
import android.os.SystemClock
import android.util.Base64
import androidx.test.filters.SdkSuppress
import androidx.test.platform.app.InstrumentationRegistry
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test
import org.weftext.android.host.FrozenWorkKind
import org.weftext.android.host.FrozenWorkerClient
import java.io.File
import java.security.MessageDigest
import java.util.concurrent.TimeUnit

private const val WORKER_BUDGET_MILLIS = 30_000L

class IsolatedEngineWorkerTest {
    private val instrumentation get() = InstrumentationRegistry.getInstrumentation()
    private val context get() = instrumentation.targetContext
    private val ownerPath get() = context.noBackupFilesDir

    private fun execute(case: String, kind: FrozenWorkKind, input: ByteArray): JSONObject {
        val client = FrozenWorkerClient(context,
            ComponentName(context.packageName, IsolatedEngineWorkerService::class.java.name))
        val startedAt = SystemClock.elapsedRealtime()
        val job = client.start(kind, input, WORKER_BUDGET_MILLIS)
        val receivedAt: Long
        val result = try {
            val received = job.result.get(40, TimeUnit.SECONDS)
            receivedAt = SystemClock.elapsedRealtime()
            assertEquals(job.identity.get(2, TimeUnit.SECONDS), received.identity)
            assertNotEquals(Process.myUid(), received.identity.uid)
            assertNotEquals(Process.myPid(), received.identity.pid)
            assertTrue(received.bytes.size in 1..24 * 1024 * 1024)
            received
        } finally {
            if (!job.result.isDone) job.cancel()
            job.terminated.get(10, TimeUnit.SECONDS)
        }
        val reapedAt = SystemClock.elapsedRealtime()
        val coldResultMillis = receivedAt - startedAt
        // The watchdog starts at admission. This observation also includes the cold bind.
        val facts = JSONObject().put("case", case).put("kind", kind.name)
            .put("ownerPid", Process.myPid()).put("ownerUid", Process.myUid())
            .put("workerPid", result.identity.pid).put("workerUid", result.identity.uid)
            .put("workerStartedElapsedRealtime", result.identity.startedElapsedRealtime)
            .put("terminated", true).put("bytes", result.bytes.size).put("sha256", hash(result.bytes))
            .put("workerBudgetMillis", WORKER_BUDGET_MILLIS)
            .put("coldResultMillis", coldResultMillis).put("coldReapedMillis", reapedAt - startedAt)
            .put("coldResultHeadroomMillis", WORKER_BUDGET_MILLIS - coldResultMillis)
        instrumentation.sendStatus(2, Bundle().apply { putString("weftextEngineWorker", facts.toString()) })
        return JSONObject(result.bytes.toString(Charsets.UTF_8))
    }

    private fun execute(case: String, kind: FrozenWorkKind, input: JSONObject): JSONObject =
        execute(case, kind, input.toString().toByteArray(Charsets.UTF_8))

    private fun path(leaf: String) = File(ownerPath, leaf).absolutePath
    private fun encoded(bytes: ByteArray) = Base64.encodeToString(bytes, Base64.NO_WRAP)
    private fun hash(bytes: ByteArray) = MessageDigest.getInstance("SHA-256")
        .digest(bytes).joinToString("") { "%02x".format(it.toInt() and 0xff) }
    private fun sourceHash(source: String) = hash(source.toByteArray(Charsets.UTF_8))

    @Test fun frozenRenderAndQueryUseOnlyOriginalBytes() {
        val source = "#let dependency = \"frozen.typ\"\n#include dependency"
        val included = "FrozenAndroidWitness 中文😀"
        val frozen = JSONObject().put("frozen.typ", encoded(included.toByteArray(Charsets.UTF_8)))
        val request = JSONObject().put("root", ownerPath.absolutePath).put("path", path("render.typ"))
            .put("source", source).put("frozen_files", frozen)
        val rendered = execute("render-admitted", FrozenWorkKind.RENDER, request)
        assertTrue(rendered.toString(), rendered.getBoolean("ok"))
        assertTrue(rendered.getString("html").contains("FrozenAndroidWitness"))
        val absent = execute("render-unavailable", FrozenWorkKind.RENDER, request.put("frozen_files", JSONObject()))
        assertFalse(absent.getBoolean("ok"))
        val query = JSONObject().put("root", ownerPath.absolutePath).put("frozenFiles", frozen)
            .put("querySources", JSONArray().put(JSONObject().put("path", path("query.typ")).put("source", source)))
        val row = execute("query-admitted", FrozenWorkKind.RENDER, query).getJSONArray("queryProducts").getJSONObject(0)
            .getJSONObject("Ok").getJSONObject("products")
        assertTrue(row.getString("body").contains("FrozenAndroidWitness"))
    }

    @Test
    @SdkSuppress(minSdkVersion = 35)
    @TargetApi(35)
    fun frozenPagedRendersChineseWithTheDistributedFont() {
        val first = "正文汉字简繁體"
        val second = "第二页漢字"
        val source = """
            #set text(font: "Noto Serif CJK SC", fallback: false, lang: "zh", region: "CN")
            $first
            #pagebreak()
            $second
        """.trimIndent()
        val input = JSONObject().put("root", ownerPath.absolutePath).put("path", path("paged.typ"))
            .put("source", source).put("frozen_files", JSONObject()).put("paged", true)
        val rendered = execute("paged-cjk", FrozenWorkKind.RENDER, input)
        assertTrue(rendered.toString(), rendered.optBoolean("ok"))
        assertEquals("paged", rendered.getString("target"))
        assertEquals(2, rendered.getInt("pageCount"))
        val pdf = Base64.decode(rendered.getString("pdfBase64"), Base64.DEFAULT)
        val pdfObjects = pdf.toString(Charsets.ISO_8859_1)
        assertTrue(pdfObjects.startsWith("%PDF-"))
        assertTrue(Regex("""/BaseFont\s*/[A-Z]{6}\+NotoSerifCJKsc-Regular\b""").containsMatchIn(pdfObjects))

        val file = File.createTempFile("weftext-paged-", ".pdf", context.cacheDir)
        try {
            file.writeBytes(pdf)
            PdfRenderer(ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY)).use { document ->
                assertEquals(2, document.pageCount)
                listOf(first, second).forEachIndexed { index, marker ->
                    document.openPage(index).use { page ->
                        val text = page.textContents.joinToString("") { it.text }.filterNot(Char::isWhitespace)
                        assertTrue("Page ${index + 1} text: $text", text.contains(marker))
                    }
                }
            }
        } finally {
            file.delete()
        }
    }

    @Test fun notesUsesTheExactPackagedCompilerModule() {
        val source = "#metadata((id:\"8f3fe32e-e7ce-47f7-a731-dda1eb15480f\",types:())) <weftext>\n正文"
        val module = instrumentation.context.assets.open("weftext-endnotes.typ").use { it.readBytes() }
        val style = instrumentation.context.assets.open("default-style.typ").bufferedReader().use { it.readText() }
        val length = source.toByteArray(Charsets.UTF_8).size
        val frozen = JSONObject().put("note.typ", encoded(source.toByteArray(Charsets.UTF_8)))
            .put("weftext-endnotes.typ", encoded(module))
        val input = JSONObject().put("root", ownerPath.absolutePath).put("path", path("note.typ"))
            .put("source", source).put("frozen_files", frozen)
            .put("style", JSONObject().put("path", "default-style.typ").put("source", style)
                .put("enabled", true).put("entryFunction", "library-style"))
        val at = JSONObject().put("from", length).put("to", length).put("utf16From", source.length)
            .put("utf16To", source.length).put("raw", "").put("writable", true)
        val action = JSONObject().put("kind", "insertEndnote").put("at", at)
            .put("body", JSONObject().put("mode", "source").put("value", "中文 *强调*\n\n第二段"))
        val request = JSONObject().put("sourceHash", sourceHash(source))
            .put("intent", JSONObject().put("kind", "nativeNote").put("action", action))
        val result = execute("notes-module", FrozenWorkKind.NOTES, JSONObject().put("input", input).put("request", request))
        val edit = result.getJSONObject("edit")
        val edited = edit.getString("source")
        assertTrue(edited.contains("#box[#endnote(id:"))
        assertEquals(sourceHash(edited), edit.getString("sourceHash"))
        val dependencies = result.getJSONArray("dependencies")
        assertTrue((0 until dependencies.length()).map(dependencies::getJSONObject).any {
            it.getString("path") == "weftext-endnotes.typ" && it.getString("status") == "loaded"
        })
        assertFalse(File(ownerPath, "note.typ").exists())
    }

    @Test fun typedRenderFailureReturnsThroughTheSameIsolatedPipe() {
        val result = execute("render-typed-failure", FrozenWorkKind.RENDER, "{".toByteArray(Charsets.UTF_8))
        val failure = result.getJSONObject("weftextRenderWorkerFailure")
        assertEquals(2, failure.getInt("version"))
        assertEquals("product_error", failure.getString("code"))
    }
}
