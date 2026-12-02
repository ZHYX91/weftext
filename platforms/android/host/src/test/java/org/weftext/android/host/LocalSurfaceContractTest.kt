package org.weftext.android.host

import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test

class LocalSurfaceContractTest {
    private val binding = NativeLocalBinding(
        "00000000-0000-4000-8000-000000000001",
        "00000000-0000-4000-8000-000000000002",
        "00000000-0000-4000-8000-000000000003",
        "00000000-0000-4000-8000-000000000004",
    )
    private val capabilities = NativeLocalCall("capabilities", "get", "/api/capabilities")
    private val save = NativeLocalCall("save", "post", "/api/save")

    @Test fun publishesExactOwnerContractAndOriginalPlatformIdentity() {
        val guard = SurfaceGuard()
        val calls = mutableListOf(capabilities, save)
        val prepared = LocalContractPublication.prepare(guard, surface(guard, calls = calls))
        calls.clear()

        val detail = JSONObject(prepared.detailJson)
        assertEquals(setOf("objectName", "generation", "localContract"), detail.fieldNames())
        assertEquals(guard.objectName, detail.getString("objectName"))
        assertEquals(guard.generation, detail.getString("generation"))
        assertNotEquals(guard.generation, binding.surfaceEpoch)

        val snapshot = detail.getJSONObject("localContract")
        assertEquals(setOf("schemaVersion", "binding", "calls"), snapshot.fieldNames())
        assertEquals(1, snapshot.getInt("schemaVersion"))
        val issued = snapshot.getJSONObject("binding")
        assertEquals(setOf("ownerId", "ownerGeneration", "surfaceId", "surfaceEpoch"), issued.fieldNames())
        assertEquals(binding.ownerId, issued.getString("ownerId"))
        assertEquals(binding.ownerGeneration, issued.getString("ownerGeneration"))
        assertEquals(binding.surfaceId, issued.getString("surfaceId"))
        assertEquals(binding.surfaceEpoch, issued.getString("surfaceEpoch"))

        val publishedCalls = snapshot.getJSONArray("calls")
        assertEquals(2, publishedCalls.length())
        for ((index, expected) in listOf(capabilities, save).withIndex()) {
            val call = publishedCalls.getJSONObject(index)
            assertEquals(setOf("kind", "method", "path"), call.fieldNames())
            assertEquals(expected.kind, call.getString("kind"))
            assertEquals(expected.method, call.getString("method"))
            assertEquals(expected.path, call.getString("path"))
        }
    }

    @Test fun requiresAllFourFieldsFromThisIssuedSurfaceAndTheExpectedVersion() {
        val guard = SurfaceGuard()
        val other = "00000000-0000-4000-8000-000000000005"
        for (wrong in listOf(
            binding.copy(ownerId = other), binding.copy(ownerGeneration = other),
            binding.copy(surfaceId = other), binding.copy(surfaceEpoch = other)
        )) {
            assertThrows(IllegalArgumentException::class.java) {
                LocalContractPublication.prepare(guard, surface(guard, contractBinding = wrong))
            }
        }

        for (bad in listOf(
            binding.copy(ownerId = "arbitrary-json"),
            binding.copy(surfaceEpoch = "AAAAAAAA-0000-4000-8000-000000000005"),
            binding.copy(surfaceId = "00000000-0000-3000-8000-000000000005"),
            binding.copy(ownerGeneration = "00000000-0000-4000-0000-000000000005"),
        )) {
            assertThrows(IllegalArgumentException::class.java) {
                LocalContractPublication.prepare(guard, surface(guard, issued = bad, contractBinding = bad))
            }
        }
        assertThrows(IllegalArgumentException::class.java) {
            LocalContractPublication.prepare(guard, surface(guard, schemaVersion = 2))
        }
        val stale = surface(SurfaceGuard())
        assertThrows(IllegalArgumentException::class.java) {
            LocalContractPublication.prepare(guard, stale)
        }
        guard.retire()
        assertThrows(IllegalArgumentException::class.java) {
            LocalContractPublication.prepare(guard, surface(guard))
        }
    }

    @Test fun rejectsMalformedAmbiguousAndOverbudgetCallsBeforeAnyScriptIsProduced() {
        val guard = SurfaceGuard()
        val cases = listOf(
            emptyList(),
            List(65) { capabilities },
            listOf(save, capabilities.copy(path = save.path)),
            listOf(save, save.copy(path = "/api/another")),
            listOf(save.copy(method = "POST")),
            listOf(save.copy(kind = "send-message")),
            listOf(save.copy(kind = "s" + "v".repeat(64))),
            listOf(save.copy(path = "https://elsewhere.invalid")),
            listOf(save.copy(path = "/api/../save")),
            listOf(save.copy(path = "/api//save")),
            listOf(save.copy(path = "/api/save?previous=other")),
            listOf(save.copy(path = "/api/save#later")),
            listOf(save.copy(path = "/api/%73ave")),
            listOf(save.copy(path = "/api/" + "a".repeat(508))),
        )
        for (invalid in cases) {
            assertThrows(IllegalArgumentException::class.java) {
                LocalContractPublication.prepare(guard, surface(guard, calls = invalid))
            }
        }
    }

    @Test fun documentStartCarriesFrozenMetadataAndPublisherDoesNotCarryNewAuthority() {
        val first = SurfaceGuard()
        val prepared = LocalContractPublication.prepare(first, surface(first))
        val next = SurfaceGuard()
        val replacement = LocalContractPublication.prepare(next, surface(next))
        val code = prepared.documentStartScript
        assertTrue(code.contains("window.top !== window"))
        assertTrue(code.contains("window.document === original"))
        assertTrue(code.contains("window[detail.objectName] === port"))
        assertTrue(code.contains("Object.freeze(detail.localContract.binding)"))
        assertTrue(code.contains("Object.freeze(call)"))
        assertTrue(code.contains("Object.freeze(detail.localContract.calls)"))
        assertTrue(code.contains("Object.freeze(detail.localContract)"))
        assertTrue(code.contains("Object.freeze(detail)"))
        assertTrue(code.contains("{ once: true }"))
        assertTrue(code.contains("weftext-native-surface"))
        assertTrue(code.contains(prepared.detailJson))
        assertTrue(prepared.publishScript.contains(first.generation))
        assertFalse(prepared.publishScript.contains(binding.surfaceEpoch))
        assertNotEquals(prepared.publishScript, replacement.publishScript)
    }

    private fun surface(
        guard: SurfaceGuard,
        issued: NativeLocalBinding = binding,
        contractBinding: NativeLocalBinding = binding,
        calls: List<NativeLocalCall> = listOf(capabilities, save),
        schemaVersion: Int = 1,
    ) = NativeLocalSurface(guard.generation, issued, NativeLocalContract(schemaVersion, contractBinding, calls))

    private fun JSONObject.fieldNames() = keys().asSequence().toSet()
}
