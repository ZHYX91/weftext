package org.weftext.android.host

import android.annotation.SuppressLint
import android.app.Activity
import android.net.Uri
import android.os.Looper
import android.view.ViewGroup
import android.view.WindowInsets
import android.webkit.PermissionRequest
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.webkit.ScriptHandler
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicInteger

/** The composition root must supply the real shared owner; there is no default handler. */
interface NativeSurfaceHost {
    /** Trusted package input from the exact App asset export; never read from the WebView. */
    val nativeAssetManifestSha256: String
    /** Issues the exact Rust surface for this platform document and reads its actual contract. */
    fun opened(generation: String, messageObject: String): NativeLocalSurface
    /** Exact UTF-8, never JNI modified-UTF8 String or a normalized/reencoded Core body. */
    fun dispatch(message: ByteArray, reply: (Result<ByteArray>) -> Unit)
    /** Call permitted only after the real owner has retained/qualified its current draft. */
    fun requestClose(onPermitted: () -> Unit)
    fun backgrounded()
    fun retired(generation: String)
    fun transportFailure(code: String)
    fun externalLink(uri: Uri)
}

@SuppressLint("SetJavaScriptEnabled")
class NativeWebSurface(private val activity: Activity, private val host: NativeSurfaceHost) {
    private val bundled = BundledAssets(activity.assets, host.nativeAssetManifestSha256)
    val view = WebView(activity)
    private val guard = SurfaceGuard()
    private val inflight = AtomicInteger()
    private val entryPending = AtomicBoolean()
    private val entryVerified = AtomicBoolean()
    private var publication: LocalContractPublication? = null
    private var documentScript: ScriptHandler? = null
    private var loadRequested = false
    private var ownerRequested = false
    private var loaded = false
    private var pendingScroll: Pair<Int, Int>? = null
    init {
        check(Looper.myLooper() == Looper.getMainLooper()) { "webViewMainThread" }
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER))
            throw IllegalStateException("webMessageListenerUnavailable")
        WebView.setWebContentsDebuggingEnabled(false)
        view.settings.apply {
            javaScriptEnabled = true; domStorageEnabled = true
            allowFileAccess = false; allowContentAccess = false
            mixedContentMode = android.webkit.WebSettings.MIXED_CONTENT_NEVER_ALLOW
            setSupportMultipleWindows(false); javaScriptCanOpenWindowsAutomatically = false
            mediaPlaybackRequiresUserGesture = true; builtInZoomControls = true; displayZoomControls = false
        }
        view.webChromeClient = object : WebChromeClient() {
            override fun onPermissionRequest(request: PermissionRequest) { request.deny() }
        }
        view.setDownloadListener { _, _, _, _, _ -> host.transportFailure("unrequestedWebDownload") }
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
          WebViewCompat.addWebMessageListener(view, guard.objectName, setOf(SurfaceGuard.ORIGIN)) {
                _, message, origin, mainFrame, reply ->
            if (!entryVerified.get() || !guard.accepts(origin.toString(), mainFrame)) return@addWebMessageListener
            val text = try { message.data } catch (_: Exception) { null }
                ?: return@addWebMessageListener
            if (text.length > SurfaceGuard.MAX_MESSAGE_BYTES) {
                host.transportFailure("bridgeInputBudget"); return@addWebMessageListener
            }
            val payload = try { strictUtf8(text) } catch (_: Exception) {
                host.transportFailure("bridgeInputUnicode"); return@addWebMessageListener
            }
            if (payload.size > SurfaceGuard.MAX_MESSAGE_BYTES) {
                host.transportFailure("bridgeInputBudget"); return@addWebMessageListener
            }
            if (inflight.incrementAndGet() > 8) {
                inflight.decrementAndGet(); host.transportFailure("bridgeBusy"); return@addWebMessageListener
            }
            val completed = java.util.concurrent.atomic.AtomicBoolean()
            try {
                host.dispatch(payload) { delivered ->
                    if (!completed.compareAndSet(false, true)) return@dispatch
                    inflight.decrementAndGet()
                    view.post {
                        if (guard.current()) {
                            val response = delivered.getOrElse {
                                host.transportFailure("bridgeDispatchFailed")
                                return@post
                            }
                            if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
                                host.transportFailure("webMessageListenerUnavailable"); return@post
                            }
                            if (response.size > SurfaceGuard.MAX_REPLY_BYTES)
                                host.transportFailure("bridgeReplyBudget")
                            else if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER))
                                try { reply.postMessage(strictText(response)) }
                            catch (_: Exception) { host.transportFailure("bridgeReplyUnicode") }
                        }
                    }
                }
            } catch (_: Exception) {
                if (completed.compareAndSet(false, true)) inflight.decrementAndGet()
                host.transportFailure("bridgeDispatchFailed")
            }
          }
        } else throw IllegalStateException("webMessageListenerUnavailable")
        view.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(v: WebView, request: WebResourceRequest): WebResourceResponse {
                val url = request.url.toString()
                if (!guard.current()) return BundledAssets.denied()
                val entry = request.isForMainFrame
                if (entry && (request.method != "GET" || SurfaceGuard.assetPath(url) != ASSET_ENTRY ||
                        !entryPending.compareAndSet(true, false))) return BundledAssets.denied()
                val response = bundled.response(url, request.method, entry)
                if (entry) {
                    val verified = response.statusCode == 200
                    entryVerified.set(verified)
                    if (!verified) v.post { if (guard.current()) host.transportFailure("bundleEntryUnavailable") }
                }
                return response
            }
            override fun shouldOverrideUrlLoading(v: WebView, request: WebResourceRequest): Boolean {
                if (request.isForMainFrame && request.hasGesture() && request.url.scheme == "https" &&
                    !request.url.host.isNullOrEmpty() && request.url.host != "appassets.androidplatform.net" &&
                    request.url.userInfo == null)
                    host.externalLink(request.url)
                return true // No navigation can carry the privileged bridge elsewhere.
            }
            override fun onPageFinished(v: WebView, url: String) {
                if (loaded || !guard.current() || !entryVerified.get() || SurfaceGuard.assetPath(url) != ASSET_ENTRY)
                    return
                loaded = true
                pendingScroll?.let { (x, y) -> view.scrollTo(x, y) }; pendingScroll = null
                publication?.let { v.evaluateJavascript(it.publishScript, null) }
                removeDocumentScript()
            }
            override fun onRenderProcessGone(v: WebView, detail: RenderProcessGoneDetail): Boolean {
                retire(); host.transportFailure(if (detail.didCrash()) "webContentCrashed" else "webContentKilled")
                return true
            }
        }
        view.setOnApplyWindowInsetsListener { v, insets ->
            val bars = insets.getInsets(WindowInsets.Type.systemBars())
            val ime = insets.getInsets(WindowInsets.Type.ime())
            v.setPadding(bars.left, bars.top, bars.right, maxOf(bars.bottom, ime.bottom)); insets
        }
    }
    fun load() {
        check(Looper.myLooper() == Looper.getMainLooper())
        check(guard.current() && !loadRequested)
        loadRequested = true
        try {
            if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
                ownerRequested = true
                val contract = LocalContractPublication.prepare(guard, host.opened(guard.generation, guard.objectName))
                documentScript = WebViewCompat.addDocumentStartJavaScript(view, contract.documentStartScript,
                    setOf(SurfaceGuard.ORIGIN))
                publication = contract
            } else {
                throw IllegalStateException("webDocumentStartUnavailable")
            }
            entryPending.set(true)
            view.loadUrl(SurfaceGuard.ORIGIN + ASSET_ENTRY)
        } catch (error: Exception) {
            try { host.transportFailure("nativeLocalContractUnavailable") }
            catch (notification: Exception) { error.addSuppressed(notification) }
            try { retire() } catch (cleanup: Exception) { error.addSuppressed(cleanup) }
            throw error
        }
    }
    fun requestBack(onPermitted: () -> Unit) {
        if (!guard.current()) return
        host.requestClose {
            view.post {
                if (guard.current()) {
                    try { retire() }
                    finally { onPermitted() }
                }
            }
        }
    }
    fun backgrounded() { if (guard.current()) host.backgrounded() }
    fun restoreScroll(x: Int, y: Int) {
        if (!guard.current()) return
        if (loaded) view.scrollTo(x, y) else pendingScroll = Pair(x, y)
    }
    private fun removeDocumentScript() {
        val installed = documentScript ?: return
        documentScript = null
        runCatching {
            if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
                installed.remove()
            }
        }
    }
    fun retire() {
        if (!guard.current()) return
        guard.retire() // retire before removing listeners or notifying the owner.
        entryPending.set(false)
        entryVerified.set(false)
        publication = null
        removeDocumentScript()
        try {
            runCatching {
                if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER))
                    WebViewCompat.removeWebMessageListener(view, guard.objectName)
            }
            if (ownerRequested) host.retired(guard.generation)
        } finally { // accepted Core work is not cancelled.
            (view.parent as? ViewGroup)?.removeView(view)
            runCatching { view.stopLoading() }; view.destroy()
        }
    }
}
