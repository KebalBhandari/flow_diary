package np.com.kebalbhandari.flowtext

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Color
import android.graphics.pdf.PdfRenderer
import android.media.ExifInterface
import android.os.ParcelFileDescriptor
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import java.io.File
import java.util.concurrent.TimeUnit
import kotlin.math.max
import kotlin.math.min

object TextReader {
  private const val MAX_SIDE = 3000
  private const val SMALL_SIDE = 1000
  private const val PDF_SIDE = 2000
  private const val TIMEOUT_SECONDS = 30L

  fun readImage(file: File): List<Map<String, Any>> {
    val size = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeFile(file.path, size)
    require(size.outWidth > 0 && size.outHeight > 0) { "The image could not be opened" }

    var sample = 1
    while (max(size.outWidth, size.outHeight) / sample > MAX_SIDE) sample *= 2
    val bitmap = requireNotNull(
      BitmapFactory.decodeFile(file.path, BitmapFactory.Options().apply { inSampleSize = sample })
    ) { "The image could not be opened" }
    val small = max(bitmap.width, bitmap.height) < SMALL_SIDE
    val readable = if (small) Bitmap.createScaledBitmap(bitmap, bitmap.width * 2, bitmap.height * 2, true) else bitmap
    return recognize(readable, rotationOf(file))
  }

  fun readPdf(file: File): List<Map<String, Any>> =
    ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY).use { descriptor ->
      PdfRenderer(descriptor).use { pdf ->
        require(pdf.pageCount > 0) { "The PDF has no pages" }
        pdf.openPage(0).use { page ->
          val scale = PDF_SIDE.toFloat() / max(page.width, page.height)
          val bitmap = Bitmap.createBitmap(
            min(PDF_SIDE, max(32, (page.width * scale).toInt())),
            min(PDF_SIDE, max(32, (page.height * scale).toInt())),
            Bitmap.Config.ARGB_8888
          )
          bitmap.eraseColor(Color.WHITE)
          page.render(bitmap, null, null, PdfRenderer.Page.RENDER_MODE_FOR_PRINT)
          recognize(bitmap, 0)
        }
      }
    }

  private fun rotationOf(file: File): Int =
    when (ExifInterface(file.path).getAttributeInt(ExifInterface.TAG_ORIENTATION, 0)) {
      ExifInterface.ORIENTATION_ROTATE_90 -> 90
      ExifInterface.ORIENTATION_ROTATE_180 -> 180
      ExifInterface.ORIENTATION_ROTATE_270 -> 270
      else -> 0
    }

  private fun recognize(bitmap: Bitmap, rotation: Int): List<Map<String, Any>> {
    val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
    try {
      val text = Tasks.await(
        recognizer.process(InputImage.fromBitmap(bitmap, rotation)),
        TIMEOUT_SECONDS,
        TimeUnit.SECONDS
      )
      return text.textBlocks.flatMap { it.lines }.mapNotNull { line ->
        line.boundingBox?.let {
          mapOf(
            "text" to line.text,
            "x" to it.left,
            "y" to it.top,
            "width" to it.width(),
            "height" to it.height(),
            "angle" to line.angle
          )
        }
      }
    } finally {
      recognizer.close()
    }
  }
}
