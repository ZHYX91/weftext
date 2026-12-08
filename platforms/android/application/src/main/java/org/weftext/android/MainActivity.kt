package org.weftext.android

import android.app.Activity
import android.graphics.Typeface
import android.os.Build
import android.os.Bundle
import android.view.View
import android.view.WindowInsets
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.window.OnBackInvokedCallback
import android.window.OnBackInvokedDispatcher

class MainActivity : Activity() {
    private lateinit var status: TextView
    private lateinit var source: TextView
    private lateinit var scroll: ScrollView
    private lateinit var close: Button
    private var removeBackCallback: (() -> Unit)? = null

    @Suppress("DEPRECATION")
    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        window.setDecorFitsSystemWindows(false)
        val padding = (20 * resources.displayMetrics.density).toInt()
        val column = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(padding, padding, padding, padding)
            setOnApplyWindowInsetsListener { view, insets ->
                val safe = insets.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout())
                view.setPadding(padding + safe.left, padding + safe.top, padding + safe.right, padding + safe.bottom)
                insets
            }
        }
        val title = TextView(this).apply {
            text = getString(R.string.app_name)
            textSize = 26f
            isAccessibilityHeading = true
        }
        status = TextView(this).apply {
            id = R.id.startup_status
            text = getString(R.string.checking_profile)
            accessibilityLiveRegion = View.ACCESSIBILITY_LIVE_REGION_POLITE
        }
        source = TextView(this).apply {
            id = R.id.startup_source
            typeface = Typeface.MONOSPACE
            setTextIsSelectable(true)
            isSaveEnabled = false
        }
        scroll = ScrollView(this).apply {
            isSaveEnabled = false
            visibility = View.GONE
            addView(source)
        }
        close = Button(this).apply {
            id = R.id.startup_close
            text = getString(R.string.close_app)
            setOnClickListener { closeApp() }
        }
        column.addView(title)
        column.addView(status)
        column.addView(scroll, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f))
        column.addView(close)
        setContentView(column)
        if (Build.VERSION.SDK_INT >= 33) {
            val callback = OnBackInvokedCallback { closeApp() }
            onBackInvokedDispatcher.registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, callback)
            removeBackCallback = { onBackInvokedDispatcher.unregisterOnBackInvokedCallback(callback) }
        }
        (application as WeftextApplication).readStartup { result ->
            if (isDestroyed || isFinishing || !close.isEnabled) return@readStartup
            val view = (result as? WeftextApplication.Startup.Available)?.view
            status.text = when {
                view?.source != null -> getString(R.string.original_read_only, view.version)
                view != null -> getString(R.string.profile_read_only, view.version)
                result is WeftextApplication.Startup.NoAdmittedProfile -> getString(R.string.no_admitted_profile)
                else -> getString(R.string.profile_read_unavailable)
            }
            source.text = view?.source.orEmpty()
            scroll.visibility = if (view?.source != null) View.VISIBLE else View.GONE
        }
    }

    private fun closeApp() {
        if (!close.isEnabled) return
        close.isEnabled = false
        (application as WeftextApplication).closeStartup { closed ->
            if (isDestroyed) return@closeStartup
            if (closed) {
                finish()
            } else {
                status.text = getString(R.string.close_unconfirmed)
                close.isEnabled = true
            }
        }
    }

    @Deprecated("Platform callback on API 30–32; newer Android uses OnBackInvokedDispatcher")
    override fun onBackPressed() { closeApp() }

    override fun onDestroy() {
        removeBackCallback?.invoke()
        removeBackCallback = null
        super.onDestroy()
    }
}
