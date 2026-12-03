package expo.modules.pdfpages

import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.pdf.PdfRenderer
import android.net.Uri
import android.os.ParcelFileDescriptor
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.io.FileOutputStream

// PDFs in Story Heart's reader (src/lib/pdf.ts): Android's own PdfRenderer draws each page to a picture, kept in the
// cache, at the width the screen needs. No library and nothing leaves the phone. A locked (password) PDF says so.
class PdfPagesModule : Module() {
  private var openUri: String? = null
  private var fd: ParcelFileDescriptor? = null
  private var renderer: PdfRenderer? = null
  private val lock = Any()

  private fun rendererFor(uri: String): PdfRenderer {
    if (uri == openUri) renderer?.let { return it }
    close()
    val context = appContext.reactContext ?: throw CodedException("NO_CONTEXT", "No context", null)
    val parsed = Uri.parse(uri)
    val descriptor = if (parsed.scheme == "content") {
      context.contentResolver.openFileDescriptor(parsed, "r") ?: throw CodedException("NOT_FOUND", "Not found", null)
    } else {
      ParcelFileDescriptor.open(File(parsed.path ?: uri), ParcelFileDescriptor.MODE_READ_ONLY)
    }
    val r = try {
      PdfRenderer(descriptor)
    } catch (e: SecurityException) {
      descriptor.close()
      throw CodedException("LOCKED", "Locked", e)
    } catch (e: Exception) {
      descriptor.close()
      throw CodedException("UNREADABLE", "Unreadable", e)
    }
    fd = descriptor
    renderer = r
    openUri = uri
    return r
  }

  private fun close() {
    try { renderer?.close() } catch (_: Exception) {}
    try { fd?.close() } catch (_: Exception) {}
    renderer = null
    fd = null
    openUri = null
  }

  override fun definition() = ModuleDefinition {
    Name("PdfPages")

    OnDestroy { synchronized(lock) { close() } }

    // The number of pages and each one's height for a width of 1, so the reader can lay them out before drawing.
    AsyncFunction("open") { uri: String ->
      synchronized(lock) {
        val r = rendererFor(uri)
        val heights = (0 until r.pageCount).map { i ->
          r.openPage(i).use { p -> if (p.width > 0) p.height.toDouble() / p.width else 1.414 }
        }
        mapOf("pages" to r.pageCount, "heights" to heights)
      }
    }

    // One page as a picture `width` pixels wide, in the cache; resolves to its file address.
    AsyncFunction("render") { uri: String, page: Int, width: Int ->
      synchronized(lock) {
        val context = appContext.reactContext ?: throw CodedException("NO_CONTEXT", "No context", null)
        val dir = File(context.cacheDir, "pdf-pages").apply { mkdirs() }
        val w = width.coerceIn(200, 4096)
        val out = File(dir, "${uri.hashCode().toUInt()}-$page-$w.jpg")
        if (out.exists() && out.length() > 0) return@synchronized Uri.fromFile(out).toString()
        val r = rendererFor(uri)
        if (page < 0 || page >= r.pageCount) throw CodedException("NO_PAGE", "No such page", null)
        r.openPage(page).use { p ->
          val h = (w.toDouble() * p.height / p.width.coerceAtLeast(1)).toInt().coerceIn(1, 8192)
          val bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
          bmp.eraseColor(Color.WHITE)
          p.render(bmp, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
          FileOutputStream(out).use { bmp.compress(Bitmap.CompressFormat.JPEG, 88, it) }
          bmp.recycle()
        }
        Uri.fromFile(out).toString()
      }
    }

    Function("close") { synchronized(lock) { close() } }
  }
}
