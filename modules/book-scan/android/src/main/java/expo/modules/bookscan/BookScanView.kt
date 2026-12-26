package expo.modules.bookscan

import android.content.Context
import android.os.SystemClock
import android.util.Size
import androidx.camera.core.Camera
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.ImageProxy
import androidx.camera.core.Preview
import androidx.camera.core.UseCaseGroup
import androidx.camera.core.resolutionselector.ResolutionSelector
import androidx.camera.core.resolutionselector.ResolutionStrategy
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.core.content.ContextCompat
import androidx.lifecycle.LifecycleOwner
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView
import java.util.concurrent.Executors

// The camera's picture in a window of the page, reading barcodes while `active`. It stops when the page is covered,
// the app is left or the view goes.
class BookScanView(context: Context, appContext: AppContext) : ExpoView(context, appContext) {
  private val onCode by EventDispatcher()
  private val onLight by EventDispatcher()
  private val onTrouble by EventDispatcher()

  private val preview = PreviewView(context).apply {
    // A texture, not a surface: it keeps to the window's round corners and slides with the page.
    implementationMode = PreviewView.ImplementationMode.COMPATIBLE
    scaleType = PreviewView.ScaleType.FILL_CENTER
  }
  private val worker = Executors.newSingleThreadExecutor()
  private val reader = BarcodeReader()
  private var provider: ProcessCameraProvider? = null
  private var uses: UseCaseGroup? = null
  private var camera: Camera? = null
  private var active = false
  private var torch = false
  private var closed = false
  private var starting = false

  // React Native lays out only its own views; the camera's is Android's.
  override val shouldUseAndroidLayout = true

  init {
    addView(preview, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT))
  }

  fun setActive(on: Boolean) {
    if (active == on) return
    active = on
    if (on) start() else stop()
  }

  fun setTorch(on: Boolean) {
    torch = on
    camera?.let { if (it.cameraInfo.hasFlashUnit()) it.cameraControl.enableTorch(on) }
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    start()
  }

  override fun onLayout(changed: Boolean, l: Int, t: Int, r: Int, b: Int) {
    super.onLayout(changed, l, t, r, b)
    if (changed) start()
  }

  override fun onDetachedFromWindow() {
    stop()
    super.onDetachedFromWindow()
  }

  fun close() {
    closed = true
    stop()
    worker.shutdown()
  }

  private fun start() {
    if (!active || closed || starting || uses != null || !isAttachedToWindow || width == 0 || height == 0) return
    starting = true
    val asked = ProcessCameraProvider.getInstance(context)
    asked.addListener({
      starting = false
      try {
        provider = asked.get()
        bind()
      } catch (_: Exception) {
        onTrouble(mapOf<String, Any>())
      }
    }, ContextCompat.getMainExecutor(context))
  }

  private fun bind() {
    val cameras = provider ?: return
    val owner = appContext.currentActivity as? LifecycleOwner ?: return
    if (!active || closed || uses != null || !isAttachedToWindow) return
    val seen = Preview.Builder().build().also { it.surfaceProvider = preview.surfaceProvider }
    val read = ImageAnalysis.Builder()
      .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
      .setResolutionSelector(
        ResolutionSelector.Builder()
          .setResolutionStrategy(ResolutionStrategy(Size(1280, 720), ResolutionStrategy.FALLBACK_RULE_CLOSEST_HIGHER_THEN_LOWER))
          .build()
      )
      .build()
    read.setAnalyzer(worker) { image -> image.use { look(it) } }
    val group = UseCaseGroup.Builder().addUseCase(seen).addUseCase(read)
    // Only what the window shows is read, never a barcode beside it.
    preview.viewPort?.let { group.setViewPort(it) }
    val built = group.build()
    val back = if (cameras.hasCamera(CameraSelector.DEFAULT_BACK_CAMERA)) CameraSelector.DEFAULT_BACK_CAMERA else CameraSelector.DEFAULT_FRONT_CAMERA
    val now = cameras.bindToLifecycle(owner, back, built)
    uses = built
    camera = now
    // A little closer: a barcode is small, and a phone can't focus on what's nearly touching it.
    now.cameraInfo.zoomState.value?.let { z -> now.cameraControl.setZoomRatio(1.5f.coerceIn(z.minZoomRatio, z.maxZoomRatio)) }
    onLight(mapOf("has" to now.cameraInfo.hasFlashUnit()))
    if (torch) setTorch(true)
  }

  private fun stop() {
    uses?.let { provider?.unbind(*it.useCases.toTypedArray()) }
    uses = null
    camera = null
  }

  private fun look(image: ImageProxy) {
    val plane = image.planes[0]
    val part = image.cropRect
    val w = part.width()
    val h = part.height()
    if (w <= 0 || h <= 0) return
    val from = plane.buffer
    val stride = plane.rowStride
    val pixels = ByteArray(w * h)
    for (y in 0 until h) {
      from.position((part.top + y) * stride + part.left)
      from.get(pixels, y * w, w)
    }
    val code = reader.read(pixels, w, h, SystemClock.elapsedRealtime()) ?: return
    post { if (active) onCode(mapOf("code" to code)) }
  }
}
