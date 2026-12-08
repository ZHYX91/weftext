package org.weftext.android.host

import org.json.JSONArray
import org.json.JSONObject

/** Correlation values published by the actual Rust surface, never capability handles. */
data class NativeLocalBinding(
    val ownerId: String,
    val ownerGeneration: String,
    val surfaceId: String,
    val surfaceEpoch: String,
)

data class NativeLocalCall(val kind: String, val method: String, val path: String)

data class NativeLocalContract(
    val schemaVersion: Int,
    val binding: NativeLocalBinding,
    val calls: List<NativeLocalCall>,
)

/** Binding is read independently from the opaque surface issued by the Rust owner. */
data class NativeLocalSurface(
    val generation: String,
    val issuedBinding: NativeLocalBinding,
    val localContract: NativeLocalContract,
)

private val UUID_V4 = Regex("[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}")
private val CALL_KIND = Regex("[a-z][A-Za-z0-9]{0,63}")
private val CALL_PATH = Regex("/api/(?:[a-z-]+/)*[a-z-]+")
private const val MAX_CALLS = 64
private const val MAX_PATH_LENGTH = 512

internal fun requireLocalBinding(guard: SurfaceGuard, opened: NativeLocalSurface) {
    val contract = opened.localContract
    require(guard.current() && opened.generation == guard.generation && contract.schemaVersion == 1 &&
        contract.binding == opened.issuedBinding &&
        with(opened.issuedBinding) {
            listOf(ownerId, ownerGeneration, surfaceId, surfaceEpoch).all(UUID_V4::matches)
        }) { "nativeLocalBindingInvalid" }
}

internal class LocalContractPublication private constructor(
    val detailJson: String,
    private val readySignal: String,
) {
    val documentStartScript: String
        get() = """
            (() => {
                if (window.top !== window || location.href !== "${SurfaceGuard.ORIGIN}$ASSET_ENTRY") return;
                const original = document;
                const detail = $detailJson;
                const port = window[detail.objectName];
                if (!port || typeof port.postMessage !== "function") return;
                Object.freeze(detail.localContract.binding);
                for (const call of detail.localContract.calls) Object.freeze(call);
                Object.freeze(detail.localContract.calls);
                Object.freeze(detail.localContract);
                Object.freeze(detail);
                const eventType = CustomEvent;
                const dispatch = window.dispatchEvent.bind(window);
                window.addEventListener("$readySignal", () => {
                    if (window.document === original && window[detail.objectName] === port &&
                        location.href === "${SurfaceGuard.ORIGIN}$ASSET_ENTRY") {
                        dispatch(new eventType("weftext-native-surface", { detail }));
                    }
                }, { once: true });
            })();
        """.trimIndent()

    /** Triggered by the native owner only after the original entry was verified and loaded. */
    val publishScript: String
        get() = """window.dispatchEvent(new Event("$readySignal"));"""

    companion object {
        fun prepare(guard: SurfaceGuard, opened: NativeLocalSurface): LocalContractPublication {
            val contract = opened.localContract
            requireLocalBinding(guard, opened)

            val calls = contract.calls.toList()
            require(calls.size in 1..MAX_CALLS) { "nativeLocalCallsInvalid" }
            val paths = mutableSetOf<String>()
            val kinds = mutableSetOf<String>()
            val records = JSONArray()
            for (call in calls) {
                require(CALL_KIND.matches(call.kind) && kinds.add(call.kind) &&
                    (call.method == "get" || call.method == "post") &&
                    call.path.length <= MAX_PATH_LENGTH && CALL_PATH.matches(call.path) &&
                    paths.add(call.path)) { "nativeLocalCallInvalid" }
                records.put(JSONObject().put("kind", call.kind).put("method", call.method).put("path", call.path))
            }
            val binding = with(opened.issuedBinding) {
                JSONObject().put("ownerId", ownerId).put("ownerGeneration", ownerGeneration)
                    .put("surfaceId", surfaceId).put("surfaceEpoch", surfaceEpoch)
            }
            val detail = JSONObject().put("objectName", guard.objectName).put("generation", guard.generation)
                .put("localContract", JSONObject().put("schemaVersion", contract.schemaVersion)
                    .put("binding", binding).put("calls", records))
            return LocalContractPublication(detail.toString(), "weftext-publish-${guard.generation}")
        }
    }
}
