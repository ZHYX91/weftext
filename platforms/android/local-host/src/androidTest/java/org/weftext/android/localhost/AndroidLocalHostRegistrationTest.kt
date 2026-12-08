package org.weftext.android.localhost

import android.os.Build
import android.os.Bundle
import android.os.ParcelFileDescriptor
import android.os.Process
import android.system.Os
import android.system.OsConstants
import android.util.Base64
import androidx.test.platform.app.InstrumentationRegistry
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.weftext.android.host.AndroidLocalSurfaceHost
import org.weftext.android.host.NativeLocalBinding
import org.weftext.android.host.NativeLocalCall
import org.weftext.android.host.SurfaceGuard
import java.io.File
import java.lang.reflect.InvocationTargetException
import java.util.UUID
import java.util.concurrent.CompletableFuture
import java.util.concurrent.Executor
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit

class AndroidLocalHostRegistrationTest {
    @Test fun registersRealBridgeAndRejectsUnissuedHandles() {
        val instrumentation = InstrumentationRegistry.getInstrumentation()
        val context = instrumentation.targetContext
        System.loadLibrary("android_local_host_fixture")
        val jni = Class.forName("org.weftext.android.host.AndroidLocalHostJni")
        val handle = Long.MAX_VALUE
        val issue = jni.getMethod("issue", Long::class.javaPrimitiveType).invoke(null, handle)
        val retire = jni.getMethod("retire", Long::class.javaPrimitiveType).invoke(null, handle)
        val metadata = jni.getMethod("metadata", Long::class.javaPrimitiveType, Boolean::class.javaPrimitiveType)
        val dispatch = jni.getMethod("dispatch", Long::class.javaPrimitiveType, ByteArray::class.java)
        val unissuedBinding = rejected { metadata.invoke(null, handle, false) }
        val unissuedContract = rejected { metadata.invoke(null, handle, true) }
        val unissuedCapabilities = rejected {
            dispatch.invoke(null, handle, """{"kind":"capabilities"}""".encodeToByteArray())
        }
        val unissuedSave = rejected {
            dispatch.invoke(null, handle, """{"kind":"save"}""".encodeToByteArray())
        }

        val adapter = AndroidLocalSurfaceHost(handle, "0".repeat(64), Executor { it.run() }, {}, {}, {})
        var hostFailure: Throwable? = null
        var closePermitted = false
        instrumentation.runOnMainSync {
            val guard = SurfaceGuard()
            hostFailure = runCatching { adapter.opened(guard.generation, guard.objectName) }.exceptionOrNull()
            adapter.requestClose { closePermitted = true }
        }
        val report = JSONObject()
            .put("package", context.packageName)
            .put("api", Build.VERSION.SDK_INT)
            .put("abi", Build.SUPPORTED_ABIS.first())
            .put("pid", Process.myPid())
            .put("uid", Process.myUid())
            .put("unissuedIssue", issue)
            .put("unissuedRetire", retire)
            .put("unissuedBinding", unissuedBinding)
            .put("unissuedContract", unissuedContract)
            .put("unissuedCapabilities", unissuedCapabilities)
            .put("unissuedSave", unissuedSave)
            .put("hostFailure", hostFailure?.message ?: JSONObject.NULL)
            .put("closePermitted", closePermitted)
        instrumentation.sendStatus(2, Bundle().apply { putString("weftextAndroidLocalHostJni", report.toString()) })
        assertEquals("org.weftext.android.localhost.test", context.packageName)
        assertEquals(context.applicationInfo.uid, Process.myUid())
        assertEquals(0L, issue)
        assertEquals(1, retire)
        assertEquals("androidLocalSurfaceUnavailable", unissuedBinding)
        assertEquals("androidLocalSurfaceUnavailable", unissuedContract)
        assertEquals("androidLocalSurfaceUnavailable", unissuedCapabilities)
        assertEquals("androidLocalIntentRejected", unissuedSave)
        assertTrue(hostFailure is IllegalStateException)
        assertEquals("androidLocalOwnerUnavailable", hostFailure?.message)
        assertEquals(false, closePermitted)
    }

    private fun rejected(run: () -> Any?): String {
        try { run() }
        catch (error: InvocationTargetException) {
            val original = error.targetException
            check(original is IllegalStateException)
            return checkNotNull(original.message)
        }
        error("JNI unexpectedly accepted an unissued surface")
    }

    @Test fun dispatchesCapabilitiesThroughOriginalSettledCore() {
        val instrumentation = InstrumentationRegistry.getInstrumentation()
        val context = instrumentation.targetContext
        assertEquals("org.weftext.android.localhost.test", context.packageName)
        assertEquals(context.applicationInfo.uid, Process.myUid())
        System.loadLibrary("android_local_host_fixture")
        val directory = context.noBackupFilesDir
        val coordinates = directory.path.encodeToByteArray()
        val fd = Os.open(directory.path, OsConstants.O_RDONLY or OsConstants.O_NOFOLLOW or
            OsConstants.O_CLOEXEC or OsConstants.O_NONBLOCK, 0)
        try {
            assertTrue(OsConstants.S_ISDIR(Os.fstat(fd).st_mode))
            ParcelFileDescriptor.dup(fd).use { root ->
                assertEquals(0, AndroidSettledHostFixture.seed(root.fd))
                val originalSource = AndroidSettledHostFixture.source(root.fd)
                assertEquals("Original source authority", 0, originalSource)
                val wrong = AndroidSettledHostFixture.open(root.fd, coordinates, 1)
                assertEquals(-20L, wrong)
                val preheld = AndroidSettledHostFixture.prelocked(root.fd, coordinates)
                assertEquals(-26L, preheld)
                val owner = AndroidSettledHostFixture.open(root.fd, coordinates, 0)
                assertTrue("Settled Core open returned $owner", owner > 0)
                val during = AndroidSettledHostFixture.lock(root.fd)
                assertEquals(OsConstants.EAGAIN, during)
                val observation = try { dispatchThroughSettledCore(owner) }
                    finally { assertEquals(0, AndroidSettledHostFixture.stop()) }

                val after = AndroidSettledHostFixture.lock(root.fd)
                assertEquals(0, after)
                val reopened = AndroidSettledHostFixture.open(root.fd, coordinates, 0)
                try { assertTrue("Reopen returned $reopened", reopened > owner) }
                finally { if (reopened > 0) assertEquals(0, AndroidSettledHostFixture.stop()) }
                val selected = AndroidSettledHostFixture.open(root.fd, coordinates, 2)
                assertTrue("Original source owner returned $selected", selected > reopened)
                val originalOpen = try {
                    assertEquals(OsConstants.EAGAIN, AndroidSettledHostFixture.lock(root.fd))
                    dispatchThroughOriginalSource(selected, File(directory, "weftext-profile"))
                } finally { assertEquals(0, AndroidSettledHostFixture.stop()) }
                assertEquals(0, AndroidSettledHostFixture.lock(root.fd))
                assertEquals(0, AndroidSettledHostFixture.fill(root.fd))
                val pending = AndroidSettledHostFixture.open(root.fd, coordinates, 0)
                assertEquals(-21L, pending)
                val report = observation
                    .put("package", context.packageName).put("api", Build.VERSION.SDK_INT)
                    .put("abi", Build.SUPPORTED_ABIS.first()).put("uid", Process.myUid()).put("pid", Process.myPid())
                    .put("wrongOriginalToken", wrong).put("preheldOriginalLock", preheld)
                    .put("activeOriginalLockErrno", during).put("releasedOriginalLock", after)
                    .put("originalReopened", reopened > owner).put("nonemptyJournal", pending)
                    .put("originalSourceRead", originalSource == 0)
                    .put("originalOpen", originalOpen)
                instrumentation.sendStatus(2, Bundle().apply { putString("weftextAndroidSettledCore", report.toString()) })

                val operationId = UUID.randomUUID().toString()
                val authorResult = AndroidSettledHostFixture.author(root.fd, operationId.encodeToByteArray())
                val authorReport = JSONObject()
                    .put("package", context.packageName).put("api", Build.VERSION.SDK_INT)
                    .put("abi", Build.SUPPORTED_ABIS.first()).put("uid", Process.myUid()).put("pid", Process.myPid())
                    .put("operationId", operationId).put("result", authorResult)
                instrumentation.sendStatus(2, Bundle().apply {
                    putString("weftextAndroidPrivateAuthor", authorReport.toString())
                })
                assertEquals("Private native author route and cold reopen", 0, authorResult)
            }
        } finally { Os.close(fd) }
    }

    private fun dispatchThroughSettledCore(owner: Long): JSONObject {
        val executor = Executors.newSingleThreadExecutor()
        val jni = Class.forName("org.weftext.android.host.AndroidLocalHostJni")
        val issue = jni.getMethod("issue", Long::class.javaPrimitiveType)
        val retire = jni.getMethod("retire", Long::class.javaPrimitiveType)
        val metadata = jni.getMethod("metadata", Long::class.javaPrimitiveType, Boolean::class.javaPrimitiveType)
        try {
            val adapter = AndroidLocalSurfaceHost(owner, "0".repeat(64), executor,
                {}, { error(it) }, {})
            val guard = SurfaceGuard()
            val surface = onMain { adapter.opened(guard.generation, guard.objectName) }
            val binding = surface.issuedBinding
            assertEquals(surface.localContract.binding, binding)
            assertEquals(listOf(NativeLocalCall("capabilities", "get", "/api/bootstrap")), surface.localContract.calls)
            val request = UUID.randomUUID().toString()
            val original = wire(binding, request, "capabilities")
            val response = JSONObject(dispatch(adapter, original).getOrThrow().decodeToString(throwOnInvalidSequence = true))
            assertEquals(1, response.getInt("schemaVersion"))
            assertEquals(request, response.getString("requestId"))
            assertEquals(binding.ownerId, response.getString("ownerId"))
            assertEquals(binding.ownerGeneration, response.getString("ownerGeneration"))
            assertEquals(binding.surfaceId, response.getString("surfaceId"))
            assertEquals(binding.surfaceEpoch, response.getString("surfaceEpoch"))
            assertEquals(200, response.getInt("status"))
            val bootstrap = JSONObject(Base64.decode(response.getString("bodyBase64"), Base64.NO_WRAP)
                .decodeToString(throwOnInvalidSequence = true))
            assertEquals("android", bootstrap.getString("platform"))
            assertTrue(bootstrap.get("initialDocument") === JSONObject.NULL)
            assertTrue(bootstrap.get("initialDocumentError") === JSONObject.NULL)
            assertEquals(0, bootstrap.getJSONArray("recoveries").length())
            val flags = bootstrap.getJSONObject("capabilities")
            val capabilities = setOf("ordinaryFiles", "folderNodes", "sourceEditing", "boundedRichEditing", "nativeTypst",
                "serverSync", "officeExport", "localNoteTimeline", "embeddedQueryViews")
            assertEquals(capabilities, flags.keys().asSequence().toSet())
            assertTrue(capabilities.all { flags.get(it) == false })
            val saveFailure = dispatch(adapter, wire(binding, UUID.randomUUID().toString(), "save")).exceptionOrNull()
            assertEquals("androidLocalIntentRejected", saveFailure?.message)
            assertEquals("androidLocalIntentRejected",
                dispatch(adapter, wire(binding, UUID.randomUUID().toString(), "open")).exceptionOrNull()?.message)
            val staleBinding = binding.copy(surfaceEpoch = UUID.randomUUID().toString())
            assertEquals("androidLocalSurfaceUnavailable",
                dispatch(adapter, wire(staleBinding, UUID.randomUUID().toString(), "capabilities")).exceptionOrNull()?.message)
            var permitted = false
            onMain { adapter.requestClose { permitted = true } }
            assertTrue(permitted)

            val outstanding = issue.invoke(null, owner) as Long
            assertTrue(outstanding > 0L)
            assertTrue((metadata.invoke(null, outstanding, false) as ByteArray).isNotEmpty())
            assertEquals(0, AndroidSettledHostFixture.revoke())
            assertEquals(0L, issue.invoke(null, owner))
            val retiredAfterDrop = retire.invoke(null, outstanding)
            assertEquals(1, retiredAfterDrop)
            assertEquals("androidLocalSurfaceUnavailable", rejected { metadata.invoke(null, outstanding, false) })
            return JSONObject()
                .put("version", bootstrap.getString("version"))
                .put("actualAppStatus", response.getInt("status"))
                .put("boundReply", true).put("capabilityCount", capabilities.size)
                .put("ordinaryFileAuthority", flags.getBoolean("ordinaryFiles"))
                .put("writeAuthority", flags.getBoolean("sourceEditing"))
                .put("closePermitted", permitted).put("staleAfterBindingDrop", retiredAfterDrop)
        } finally { executor.shutdown() }
    }

    private fun dispatchThroughOriginalSource(owner: Long, profile: File): JSONObject {
        val executor = Executors.newSingleThreadExecutor()
        try {
            val adapter = AndroidLocalSurfaceHost(owner, "0".repeat(64), executor, {}, { error(it) }, {})
            val guard = SurfaceGuard()
            val surface = onMain { adapter.opened(guard.generation, guard.objectName) }
            val binding = surface.issuedBinding
            assertEquals(binding, surface.localContract.binding)
            assertEquals(setOf(NativeLocalCall("capabilities", "get", "/api/bootstrap"), NativeLocalCall("open", "post", "/api/open")),
                surface.localContract.calls.toSet())
            assertEquals(2, surface.localContract.calls.size)
            val library = File(profile, "library")
            val source = File(library, "original.typ")
            val replacement = File(library, "substitute.typ")
            val expected = "= Original private source\nExact App-owned Typst bytes.\n"
            val marker = File(profile, "original-draft-marker")
            val originalInode = Os.stat(source.path).st_ino
            val markerInode = Os.stat(marker.path).st_ino
            assertEquals(expected, replacement.readText())
            val openSource = JSONObject().put("path", source.path).put("root", library.path)
            fun call(body: JSONObject): Pair<Int, JSONObject> {
                val request = UUID.randomUUID().toString()
                val reply = JSONObject(dispatch(adapter, wire(binding, request, "open", body))
                    .getOrThrow().decodeToString(throwOnInvalidSequence = true))
                assertEquals(1, reply.getInt("schemaVersion"))
                assertEquals(request, reply.getString("requestId"))
                assertEquals(binding.ownerId, reply.getString("ownerId"))
                assertEquals(binding.ownerGeneration, reply.getString("ownerGeneration"))
                assertEquals(binding.surfaceId, reply.getString("surfaceId"))
                assertEquals(binding.surfaceEpoch, reply.getString("surfaceEpoch"))
                return reply.getInt("status") to JSONObject(Base64.decode(reply.getString("bodyBase64"), Base64.NO_WRAP)
                    .decodeToString(throwOnInvalidSequence = true))
            }
            val (status, document) = call(openSource)
            assertEquals(200, status)
            assertEquals(source.path, document.getString("path"))
            assertEquals(library.path, document.getString("root"))
            assertEquals("ordinary", document.getString("kind"))
            assertEquals(expected, document.getString("source"))
            for (key in listOf("sessionId", "baseId", "viewInputId")) UUID.fromString(document.getString(key))
            assertEquals(false, document.getBoolean("recoveredDraftConflict"))
            assertEquals(0, document.getJSONArray("recoveredDraftVariants").length())
            for (key in listOf("recoveredDraft", "recoveredDraftWitness", "nodeId", "workspaceId")) {
                assertTrue(!document.has(key))
            }
            val denials = JSONObject()
            val session = JSONObject().put("sessionId", document.getString("sessionId"))
            for ((reason, payload) in listOf(
                "sameBytesAlternatePath" to JSONObject().put("path", replacement.path).put("root", library.path),
                "foreignRoot" to JSONObject().put("path", source.path).put("root", profile.path),
                "missingRoot" to JSONObject().put("path", source.path),
                "pathAlias" to JSONObject().put("path", library.path + "//original.typ").put("root", library.path),
                "sessionReopen" to session,
            )) {
                val (denied, error) = call(payload)
                assertEquals(reason, 409, denied)
                val code = error.getJSONObject("error").getString("code")
                assertEquals(reason, "outsideRoot", code)
                denials.put(reason, code)
            }
            val write = JSONObject().put("sessionId", document.getString("sessionId"))
                .put("baseId", document.getString("baseId")).put("source", "do not persist")
                .put("operationId", UUID.randomUUID().toString())
            for (kind in listOf("save", "draftPersist")) {
                val failure = dispatch(adapter, wire(binding, UUID.randomUUID().toString(), kind, write)).exceptionOrNull()
                assertEquals(kind, "androidLocalIntentRejected", failure?.message)
                denials.put(kind, failure?.message)
            }
            var permitted = false
            onMain { adapter.requestClose { permitted = true } }
            assertTrue(permitted)
            assertEquals(originalInode, Os.stat(source.path).st_ino)
            assertEquals(expected, source.readText())
            assertEquals(markerInode, Os.stat(marker.path).st_ino)
            assertEquals("Existing synthetic Draft evidence.\n", marker.readText())
            for (leaf in listOf("journal", "drafts", "draft-history")) {
                assertTrue("Occupied $leaf", checkNotNull(File(profile, leaf).list()).isEmpty())
            }
            return JSONObject().put("appStatus", status).put("boundSession", true)
                .put("originalBytesRetained", true).put("draftEvidenceRetained", true)
                .put("closePermitted", permitted).put("denials", denials)
        } finally { executor.shutdown() }
    }

    private fun wire(binding: NativeLocalBinding, request: String, kind: String, body: JSONObject? = null): ByteArray = JSONObject()
        .put("schemaVersion", 1).put("requestId", request)
        .put("ownerId", binding.ownerId).put("ownerGeneration", binding.ownerGeneration)
        .put("surfaceId", binding.surfaceId).put("surfaceEpoch", binding.surfaceEpoch)
        .put("kind", kind).put("bodyBase64", body?.let {
            Base64.encodeToString(it.toString().encodeToByteArray(), Base64.NO_WRAP)
        } ?: "").toString().encodeToByteArray()

    private fun dispatch(adapter: AndroidLocalSurfaceHost, bytes: ByteArray): Result<ByteArray> {
        val completion = CompletableFuture<Result<ByteArray>>()
        onMain { adapter.dispatch(bytes) { completion.complete(it) } }
        return completion.get(10, TimeUnit.SECONDS)
    }

    private fun <T> onMain(action: () -> T): T {
        var result: Result<T>? = null
        InstrumentationRegistry.getInstrumentation().runOnMainSync { result = runCatching(action) }
        return checkNotNull(result).getOrThrow()
    }
}
