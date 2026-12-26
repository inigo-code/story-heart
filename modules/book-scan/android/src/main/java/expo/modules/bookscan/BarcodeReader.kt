package expo.modules.bookscan

import com.google.zxing.ReaderException
import com.google.zxing.common.BitArray
import com.google.zxing.oned.EAN13Reader

// Finds an EAN-13 (the barcode on a book) in one of the camera's pictures: its brightness alone. ZXing knows the
// digits; telling the bars from the paper is done here, since ZXing's own cut between dark and light takes a white label
// on a dark cover for all dark, and misses bars that are a little out of focus. Each line is a few rows averaged, so
// grain fades; dark and light are judged beside their neighbours; and an edge is placed to a third of a pixel.
class BarcodeReader {
  private val reader = EAN13Reader()
  private var way = 0
  private var last: String? = null
  private var lastAt = 0L

  private var line = FloatArray(0)
  private var low = FloatArray(0)
  private var high = FloatArray(0)
  private var queue = IntArray(0)

  /** The same number in two pictures close together, or null: one picture alone can be misread. */
  fun read(pixels: ByteArray, width: Int, height: Int, now: Long): String? {
    // Across, then down (a book held sideways), then both between the lines read before. The way that worked is kept.
    val code = find(pixels, width, height, down = way and 1 == 1, between = way and 2 == 2)
    if (code == null) {
      way = (way + 1) % 4
      return null
    }
    val sure = code == last && now - lastAt < 1500
    last = code
    lastAt = now
    return if (sure) code else null
  }

  private fun find(pixels: ByteArray, width: Int, height: Int, down: Boolean, between: Boolean): String? {
    val long = if (down) height else width
    val lines = if (down) width else height
    if (long < 100 || lines < ROWS) return null
    if (line.size != long) {
      line = FloatArray(long)
      low = FloatArray(long)
      high = FloatArray(long)
      queue = IntArray(long)
    }
    val bits = BitArray((long - 1) * FINER)
    val gap = lines.toFloat() / LINES
    for (i in 0 until LINES) {
      // From the middle outwards: that's where the barcode is held.
      val from = (if (i and 1 == 0) i / 2 else -(i + 1) / 2) + if (between) 0.5f else 0f
      val top = (lines / 2 + from * gap).toInt() - ROWS / 2
      if (top < 0 || top + ROWS > lines) continue
      average(pixels, width, top, down)
      val darkest = line.min()
      val range = line.max() - darkest
      if (range < 30) continue
      for (span in SPANS) {
        cut(bits, span, maxOf(20f, range * 0.25f))
        code(bits)?.let { return it }
      }
    }
    return null
  }

  private fun average(pixels: ByteArray, width: Int, top: Int, down: Boolean) {
    for (x in line.indices) {
      var sum = 0
      for (r in top until top + ROWS) sum += pixels[if (down) x * width + r else r * width + x].toInt() and 255
      line[x] = sum.toFloat() / ROWS
    }
  }

  /** Marks what's darker than halfway between the darkest and lightest within `span`; where they hardly differ, it's paper. */
  private fun cut(bits: BitArray, span: Int, least: Float) {
    extremes(low, span, -1f)
    extremes(high, span, 1f)
    bits.clear()
    for (x in 0 until line.size - 1) {
      for (k in 0 until FINER) {
        val b = (k + 0.5f) / FINER
        val a = 1 - b
        val lo = low[x] * a + low[x + 1] * b
        val hi = high[x] * a + high[x + 1] * b
        if (hi - lo >= least && line[x] * a + line[x + 1] * b < (lo + hi) / 2) bits.set(x * FINER + k)
      }
    }
  }

  /** The largest (sign 1) or smallest (-1) of the line within `span` of each place, in one pass. */
  private fun extremes(out: FloatArray, span: Int, sign: Float) {
    var head = 0
    var tail = 0
    var next = 0
    for (x in line.indices) {
      while (next < line.size && next <= x + span) {
        while (tail > head && sign * line[queue[tail - 1]] <= sign * line[next]) tail--
        queue[tail++] = next++
      }
      while (queue[head] < x - span) head++
      out[x] = line[queue[head]]
    }
  }

  /** The number, read forwards, then backwards for a book held upside down. */
  private fun code(bits: BitArray): String? {
    for (back in 0..1) {
      if (back == 1) bits.reverse()
      try {
        return reader.decodeRow(0, bits, null).text
      } catch (_: ReaderException) {
        // No number on this line.
      }
    }
    return null
  }

  private companion object {
    const val LINES = 48
    const val ROWS = 5
    const val FINER = 3
    /** How far to look for the darkest and lightest, for a barcode that's far, near, or very near. */
    val SPANS = intArrayOf(14, 28, 56)
  }
}
