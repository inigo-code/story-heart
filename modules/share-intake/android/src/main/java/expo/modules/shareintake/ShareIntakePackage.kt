package expo.modules.shareintake

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.os.Bundle
import expo.modules.core.interfaces.Package
import expo.modules.core.interfaces.ReactActivityLifecycleListener

// A page shared to Story Heart from a browser or any app (Android's share sheet, "Save to Story Heart"): the app is
// opened with a SEND intent holding the page's address as text. Kept here until the app's code takes it
// (ShareIntakeModule), whether the share started the app or reached it while it was open.
class ShareIntakePackage : Package {
  override fun createReactActivityLifecycleListeners(activityContext: Context?): List<ReactActivityLifecycleListener> =
    listOf(object : ReactActivityLifecycleListener {
      override fun onCreate(activity: Activity?, savedInstanceState: Bundle?) {
        // Not again when the activity is only re-made (turned sideways) with the same intent.
        if (savedInstanceState == null) take(activity?.intent)
      }

      override fun onNewIntent(intent: Intent?): Boolean {
        take(intent)
        return false
      }
    })

  private fun take(intent: Intent?) {
    if (intent?.action != Intent.ACTION_SEND) return
    val text = intent.getStringExtra(Intent.EXTRA_TEXT) ?: return
    val subject = intent.getStringExtra(Intent.EXTRA_SUBJECT) ?: ""
    ShareIntakeModule.pending = mapOf("text" to text, "subject" to subject)
    // So it isn't taken again when the activity comes back.
    intent.action = Intent.ACTION_MAIN
    ShareIntakeModule.instance?.emit()
  }
}
