package expo.modules.volumekeys

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// The reader turns pages with the volume keys while it is open and the reader wants it (src/lib/volumeKeys.ts). The
// keys reach the app through VolumeKeysPackage's handler, which hands them here as "next" and "prev".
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
  }

  internal fun emit(key: String) = sendEvent("onKey", mapOf("key" to key))

  companion object {
    @Volatile internal var enabled = false
    @Volatile internal var instance: VolumeKeysModule? = null
  }
}
