---
source_language: zh-CN
translation_of: NATIVE-ASSETS.zh-CN.md
translation_status: synced
---

[简体中文](NATIVE-ASSETS.zh-CN.md)

# Native WebView assets

The native host serves its local document and static resources from one immutable product bundle. `weftext_app::native_assets::NativeAssetPack` reads the same embedded Vite build and the same Engine distribution bytes as the existing local App. It selects `/index.html`, Vite's flat `/assets/` directory, and the exact `/fonts/` members named by the Engine's native and browser font manifests, including their distribution notices. The index reads font lengths and digests from the Engine manifests. The Rust reader verifies a font on its first delivery. Complete staging verifies every font before it creates the output directory. The local HTTP App and native bundle share the Engine lookup and MIME types for fonts and notices. Vite's `.mjs` workers use the explicit JavaScript MIME type in the native bundle.

## Make and use the bundle

Build the pinned frontend on the same checkout that compiles the App, then stage the exact bytes with the optional build-only tool. Use a new directory in the build owner's output area.

```sh
npm --prefix app ci --ignore-scripts
npm --prefix app run build
cargo run --release --locked -p weftext-app --features native-asset-tool --bin weftext-native-assets -- <new-output-directory>
```

The tool takes no input or source path at runtime. It writes the static files, then `manifest.json`, and on success reports that manifest's SHA-256. Retain the printed digest in the native packaging inputs together with the checkout and product build evidence. From the build receipt, package only the staged members with the recorded lengths and hashes. The manifest has a schema version, product version, exact entry path, explicit aliases, restrictive CSP, and a path-keyed member table with `mediaType`, `byteLength` and `sha256`. The Rust entry point exposes the same manifest and static, borrowed member bytes to a native adapter without a staging copy.

The only read alias is `/` for `/index.html`. A native window still grants top-level navigation only to its exact deliberate `/index.html` URL. The adapter must independently validate scheme, real origin, method, navigation and frame. Serve only exact manifest keys, with the recorded response type and the fixed restrictive policy. Encoded paths, case aliases, query or fragment suffixes, other documents, and the build manifest have no resource entry. Static lookup cannot reach author folders or create a general HTTP proxy.

The host must keep network connections, frames, forms, objects and base URI changes blocked. It may load its own scripts, styles and fonts, local or inline images, and same-origin or blob-based workers, including the actual bundled PDF worker. Preserve `nosniff` and the existing surface ownership checks. Verify the platform loads the real scripts, CSS, workers and fonts at their origin-root URLs. A successful asset build establishes its byte inventory. Native WebView runtime and the [business transport](NATIVE-HOST.md) have separate acceptance.

## Android packaging

Stage the selected members and `manifest.json` at the root of the APK's `assets/weftext/` directory. The native application composition supplies the build-pinned digest through `NativeSurfaceHost.nativeAssetManifestSha256`. The reader first checks the bounded manifest against that digest. It then opens each requested APK member once, verifies its full SHA-256 and length in chunks, and rewinds that same `AssetInputStream` before handing it to WebView. A resource that cannot rewind, disagrees with the manifest or falls outside its exact origin and path produces a blocked response. Static loading does not pre-read the fonts. Access to the main-frame entry requires the original, explicitly scheduled load, and the bridge only opens after that entry's bytes pass verification. The application owner issues the real Rust surface through `NativeSurfaceHost.opened` and supplies that capability's binding separately from its advertised call contract. The Android host requires those bindings and the issued Android generation to match. The required AndroidX document-start script freezes the exact contract in the original main document. After the verified entry finishes loading, the existing `weftext-native-surface` event publishes that snapshot as `detail.localContract` with the randomized message object and original Android generation. The correlation data leaves authorization and dispatch with the original Rust owner. Actual packaged resource and bridge loading on Android hardware or the emulator are separate acceptance steps.

Platform owners and acceptance scope are described in [Apple](APPLE.md) and [Android](ANDROID.md).
