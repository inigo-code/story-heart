package expo.modules.bookscan

import android.content.pm.PackageManager
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// Reads the barcode on a paper book (src/app/scan.tsx). The camera's pictures are looked at in memory, one at a time,
// and let go: none is kept, and none leaves the phone. Only the number is told to the app.
class BookScanModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("BookScan")

    Function("hasCamera") {
      appContext.reactContext?.packageManager?.hasSystemFeature(PackageManager.FEATURE_CAMERA_ANY) ?: false
    }

    View(BookScanView::class) {
      Events("onCode", "onLight", "onTrouble")

      Prop("active") { view: BookScanView, on: Boolean -> view.setActive(on) }
      Prop("torch") { view: BookScanView, on: Boolean -> view.setTorch(on) }

      OnViewDestroys { view: BookScanView -> view.close() }
    }
  }
}
