---
source_language: zh-CN
translation_of: NATIVE-HOST.zh-CN.md
translation_status: synced
---

[简体中文](NATIVE-HOST.zh-CN.md)

# Local native business transport

`weftext_app::local_service::native::NativeLocalHost` opens the actual local Core from an explicit product state directory. It shares the local service's AppState, business routes and strict request parser. It holds the original Core exclusively and dispatches calls in-process without a TCP listener. Windows HTTP keeps its existing asset delivery, address and token checks, and shutdown procedure. Other platforms still require a qualified backend before they can open a local Core.

The trusted platform host obtains a Rust capability with `issue_surface` and binds it to the actual window, WebView, main document and document generation. It submits the capability and original bytes only after checking the platform origin and document identity. The owner and surface UUIDs exposed to the page correlate requests and replies. Rust checks the issued capability independently. The request contains `schemaVersion` 1, a canonical lowercase v4 `requestId`, and the exact original `ownerId`, `ownerGeneration`, `surfaceId` and `surfaceEpoch`. Its remaining fields are `kind` and `bodyBase64`, which carries the original business body in canonical standard base64. Startup status takes an empty body. An unknown or duplicate envelope field, mismatched binding or noncanonical encoding is rejected.

The permitted calls are `capabilities`, `libraryInspect`, `libraryCreate`, `noteCreate`, `open`, `sessionRelease`, `save` and `operationStatus`. The existing Rust call registry supplies methods and routes. The input carries no URL, HTTP method, headers or platform token. The host checks the opaque capability and envelope binding before decoding the body. The existing `RequestJson` validates original JSON at the same business entry, including duplicate keys. Native creation and save requests must carry their original business `operationId` before their first mutation. Replies echo the original binding and carry the original business `status`, `contentType` and `bodyBase64`. Successful and rejected business results both retain their original status and bytes.

`sessionRelease` takes the exact `sessionId` of a disposable local session and acknowledges that same ID. It releases the Core session and cached App projections. Saved author files, durable Drafts and operation facts stay intact. The platform's author-input close still requires its own input freeze and Draft verification.

The complete encoded input and reply limits are 96 MiB and 256 MiB. The owner bounds concurrent requests, aggregate input bytes and wire replies retained for delivery. Each business route still has its own processing budgets. A transport `requestId` cannot be reused until its request and reply have been released. After loss of an accepted reply, inspect the original operation ID from the business body. Exceeding the reply budget yields `resultUnknown` and gives no authority to submit a new operation.

Retiring a surface stops its new requests and reply delivery. Accepted work continues on the Tokio runtime used to open the host. The composition root keeps that runtime alive through drain. Shutdown drains this owner's accepted requests and their registered nested work. It still owns the original Core after draining and only the actual author-input close can establish draft retention. Actual [Apple](APPLE.md) and [Android](ANDROID.md) surfaces still need their persistent backends, workers, input freeze and Core draft verification.

## Linux controlled local business

A trusted composition root can call `NativeLocalHost::open_controlled` with the exact administrator enrollment, private profile and worker policy. It uses the same real service UID, root writer lease and sealed broker image as the controlled service. The fixed `render` operation reuses the local `/api/render` route, Core's frozen inputs and the original worker completion receipt. Bootstrap reports ordinary files as unavailable. Existing native local owners retain their original operation scope.

The GitHub controlled deployment job verifies read-only Hosted operations and the original Hosted shutdown first. The in-process pilot then opens the enrolled source on the same profile and broker, renders the exact synthetic text, and rejects a competing writer and an ordinary file outside the root. It releases the rendered session and verifies that a later Render and reattach Open under the old ID return errors with no author output. A fresh session opens and renders the same saved bytes through the broker. From that session it submits one native Save with an explicit operation ID, retires the surface, and abandons the reply after acceptance. After draining and releasing the Core, it reopens the enrolled profile, reads the original committed receipt by ID, and verifies the exact saved bytes in both the note and the retained history. The original seed save and the one native save remain distinct. The pilot makes no second Save request. The supervisor verifies the expected source digest independently and checks broker and cgroup closeout. The composition root also reads the same sealed asset bundle.

GTK4/WebKitGTK still needs real-window evidence of messages from the original committed document, main frame and active generation, as well as WebKit process isolation and write-preserving shutdown. The generic WebKitGTK reply signal exposes a value and reply object. The current window URL cannot establish the originating frame. [WebKitGTK message callback source](https://github.com/WebKit/WebKit/blob/main/Source/WebKit/UIProcess/API/glib/WebKitUserContentManager.cpp)

## Frozen compiler work

`weftext_app::frozen_worker::run` is the App entry for a platform's isolated Engine worker. It accepts the original frozen bytes with the externally selected Render or Notes role. Render handles flow rendering, paged rendering and batch Query products. Notes executes the original dependency-qualified note edit. The worker uses the frozen file map and bundled fonts. The input limit is 96 MiB and the writer limit is 24 MiB.

The caller must enforce the actual isolation and confirm the original worker's terminal result. A returned error invalidates any partial bytes already written. The existing typed Render failure envelope is sent only before output starts. Notes keeps its original failure behavior. Windows and the controlled Linux service continue to use their existing process supervision and share the same product execution.

The [versioned C ABI header](../crates/weftext-frozen-worker-ffi/include/weftext_frozen_worker_v1.h) exposes this worker-side execution to native process adapters. The caller keeps the frozen input readable and immutable across a synchronous invocation. Each output chunk is borrowed only for its callback. The worker retains neither the callback nor its context. A nonzero ABI status invalidates the collected output. Successful delivery still requires the caller's own job and process observations. [Android](ANDROID.md) binds the ABI to its isolated Service through one registered JNI method. Apple XPC and iOS worker integration still require their actual platform isolation and build receipts.
