package expo.modules.volumekeys

import android.content.Context
import android.view.KeyEvent
import expo.modules.core.interfaces.Package
import expo.modules.core.interfaces.ReactActivityHandler

// While the reader has asked for them, volume down turns forward and volume up back, and the volume stays as it was.
// Otherwise the keys pass through untouched. A sheet over the reader (a dialog) gets the keys first, so there they
// change the volume as usual.
class VolumeKeysPackage : Package {
  override fun createReactActivityHandlers(activityContext: Context?): List<ReactActivityHandler> =
    listOf(object : ReactActivityHandler {
      override fun onKeyDown(keyCode: Int, event: KeyEvent?): Boolean {
        val key = keyOf(keyCode) ?: return false
        if (!VolumeKeysModule.enabled) return false
        // Held down, the key repeats: one page per press.
        if ((event?.repeatCount ?: 0) == 0) VolumeKeysModule.instance?.emit(key)
        return true
      }

      override fun onKeyUp(keyCode: Int, event: KeyEvent): Boolean =
        VolumeKeysModule.enabled && keyOf(keyCode) != null
    })

  private fun keyOf(keyCode: Int): String? =
    when (keyCode) {
      KeyEvent.KEYCODE_VOLUME_DOWN -> "next"
      KeyEvent.KEYCODE_VOLUME_UP -> "prev"
      else -> null
    }
}
