package org.weftext.android.host

import android.os.Bundle
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback

/** The Application composition root owns Core. Activity destruction never closes it. */
abstract class NativeHostActivity : ComponentActivity() {
    protected abstract fun attachOwner(restoredProcessView: Boolean): NativeSurfaceHost
    private var surface: NativeWebSurface? = null
    // API 30–34 require the explicit platform edge-to-edge switch; insets own keyboard layout.
    @Suppress("DEPRECATION")
    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        window.setDecorFitsSystemWindows(false)
        window.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_NOTHING)
        val current = NativeWebSurface(this, attachOwner(state != null))
        surface = current
        setContentView(current.view)
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                current.requestBack { finish() }
            }
        })
        current.load() // Never restore WebView history, native bridge objects or old Session IDs.
        if (state != null) current.view.post {
            current.restoreScroll(state.getInt("viewScrollX"), state.getInt("viewScrollY"))
        }
    }
    override fun onSaveInstanceState(state: Bundle) {
        surface?.view?.let { state.putInt("viewScrollX", it.scrollX); state.putInt("viewScrollY", it.scrollY) }
        // No authored source, cached permission, Core receipt or Session in the Android Bundle.
        super.onSaveInstanceState(state)
    }
    override fun onStop() { surface?.backgrounded(); super.onStop() }
    override fun onDestroy() {
        surface?.retire(); surface = null
        super.onDestroy()
    }
}
