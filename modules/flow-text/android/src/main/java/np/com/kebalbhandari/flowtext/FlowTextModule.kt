package np.com.kebalbhandari.flowtext

import android.net.Uri
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File

class LockedPdfException : CodedException("ERR_PDF_LOCKED", "This PDF is locked with a password", null)

class FlowTextModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("FlowText")

    AsyncFunction("readLines") { uri: String, isPdf: Boolean ->
      val file = File(requireNotNull(Uri.parse(uri).path))
      try {
        if (isPdf) TextReader.readPdf(file) else TextReader.readImage(file)
      } catch (e: SecurityException) {
        throw LockedPdfException()
      }
    }
  }
}
