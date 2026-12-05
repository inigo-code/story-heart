package expo.modules.networkkind

import android.content.Context
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// What kind of connection the phone has, for downloads that should wait for Wi-Fi (src/lib/autoDownload.ts):
// "none", "metered" (mobile data, or a hotspot the phone knows is metered) or "unmetered" (Wi-Fi, a cable).
// ACCESS_NETWORK_STATE is a normal permission, granted without asking.
class NetworkKindModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("NetworkKind")

    Function("kind") {
      val cm = appContext.reactContext?.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
        ?: return@Function "none"
      val caps = cm.getNetworkCapabilities(cm.activeNetwork) ?: return@Function "none"
      if (!caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)) return@Function "none"
      if (caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_NOT_METERED)) "unmetered" else "metered"
    }
  }
}
