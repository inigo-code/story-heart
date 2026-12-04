package expo.modules.volumekeys

import android.media.AudioManager
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// The reader turns pages with the volume keys while it is open and the reader wants it (src/lib/volumeKeys.ts). The
// keys reach the app through VolumeKeysPackage's handler, which hands them here as "next" and "prev". While a book is
// read aloud the keys pass through and set the media volume (the phone's voice speaks on it), even between sentences,
// when nothing is sounding and Android would otherwise change the ringer.
class VolumeKeysModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("VolumeKeys")
    Events("onKey")

    OnCreate { instance = this@VolumeKeysModule }
    OnDestroy {
      if (instance === this@VolumeKeysModule) instance = null
      enabled = false
    }

    Function("setEnabled") { on: Boolean -> enabled = on }

    Function("setMediaVolume") { on: Boolean ->
      val activity = appContext.currentActivity ?: return@Function
      activity.runOnUiThread {
        activity.volumeControlStream = if (on) AudioManager.STREAM_MUSIC else AudioManager.USE_DEFAULT_STREAM_TYPE
      }
    }
  }

  internal fun emit(key: String) = sendEvent("onKey", mapOf("key" to key))

  companion object {
    @Volatile internal var enabled = false
    @Volatile internal var instance: VolumeKeysModule? = null
  }
}
