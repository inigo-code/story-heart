package expo.modules.shareintake

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// What was last shared to the app (ShareIntakePackage), for src/lib/shareIntake.ts: `take` hands it over once, and
// "onShare" says a share came while the app was open.
class ShareIntakeModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("ShareIntake")
    Events("onShare")

    OnCreate { instance = this@ShareIntakeModule }
    OnDestroy { if (instance === this@ShareIntakeModule) instance = null }

    Function("take") {
      val p = pending
      pending = null
      p
    }
  }

  internal fun emit() = sendEvent("onShare", mapOf<String, Any>())

  companion object {
    @Volatile internal var pending: Map<String, String>? = null
    @Volatile internal var instance: ShareIntakeModule? = null
  }
}
