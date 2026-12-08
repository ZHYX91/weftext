package org.weftext.android

import android.app.Activity
import android.content.Intent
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
import org.weftext.android.host.PendingPicker
import java.util.UUID

class MainActivity : Activity() {
    private lateinit var status: TextView
    private lateinit var source: TextView
    private lateinit var scroll: ScrollView
    private lateinit var close: Button
    private lateinit var action: Button
    private var picker: PendingPicker? = null
    private var removeBackCallback: (() -> Unit)? = null

    @Suppress("DEPRECATION")
    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        picker = state?.getBundle("pendingOriginal")?.let(PendingPicker::restore)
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
        action = Button(this).apply {
            id = R.id.startup_action
            visibility = View.GONE
        }
        column.addView(title)
        column.addView(status)
        column.addView(scroll, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f))
        column.addView(action)
        column.addView(close)
        setContentView(column)
        if (Build.VERSION.SDK_INT >= 33) {
            val callback = OnBackInvokedCallback { closeApp() }
            onBackInvokedDispatcher.registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, callback)
            removeBackCallback = { onBackInvokedDispatcher.unregisterOnBackInvokedCallback(callback) }
        }
        if (picker == null) (application as WeftextApplication).readStartup(::render)
    }

    private fun render(result: WeftextApplication.Startup) {
        if (isDestroyed || isFinishing || !close.isEnabled) return
        val view = (result as? WeftextApplication.Startup.Available)?.view
        status.text = when (result) {
            WeftextApplication.Startup.NoAdmittedProfile -> getString(R.string.no_admitted_profile)
            WeftextApplication.Startup.AwaitingOriginal -> getString(R.string.awaiting_original)
            WeftextApplication.Startup.SelectionUnavailable -> getString(R.string.selection_unavailable)
            WeftextApplication.Startup.ReadUnavailable -> getString(R.string.profile_read_unavailable)
            is WeftextApplication.Startup.Available -> getString(R.string.original_read_only, result.view.version)
        }
        source.text = view?.source.orEmpty()
        scroll.visibility = if (view?.source != null) View.VISIBLE else View.GONE
        action.visibility = View.GONE
        when (result) {
            WeftextApplication.Startup.NoAdmittedProfile -> showAction(R.string.setup_profile) {
                (application as WeftextApplication).initialize(::render)
            }
            WeftextApplication.Startup.AwaitingOriginal,
            WeftextApplication.Startup.SelectionUnavailable -> showAction(R.string.pick_original, ::pickOriginal)
            else -> Unit
        }
    }

    private fun showAction(label: Int, run: () -> Unit) {
        action.setText(label)
        action.visibility = View.VISIBLE
        action.setOnClickListener {
            action.visibility = View.GONE
            status.setText(R.string.checking_profile)
            run()
        }
    }

    @Suppress("DEPRECATION")
    private fun pickOriginal() {
        check(picker == null)
        val request = PendingPicker.open(UUID.randomUUID().toString(), "*/*")
        picker = request
        try {
            startActivityForResult(request.intent(), OPEN_ORIGINAL)
        } catch (_: android.content.ActivityNotFoundException) {
            picker = null
            render(WeftextApplication.Startup.SelectionUnavailable)
        }
    }

    @Deprecated("Activity delivers results from the system picker")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        @Suppress("DEPRECATION")
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode != OPEN_ORIGINAL) return
        val request = picker ?: return
        picker = null
        (application as WeftextApplication).openSelection(request, resultCode, data, ::render)
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        picker?.let { outState.putBundle("pendingOriginal", it.state()) }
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

    private companion object { const val OPEN_ORIGINAL = 1 }
}
