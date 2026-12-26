package np.com.kebalbhandari.flowsecurity

import android.os.Build
import android.view.WindowManager
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class FlowSecurityModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("FlowSecurity")

    AsyncFunction("pbkdf2") { passwordHex: String, saltHex: String, iterations: Int ->
      pbkdf2Sha256(passwordHex.hexToBytes(), saltHex.hexToBytes(), iterations).toHex()
    }

    // Before Android 13 only FLAG_SECURE hides the preview, and it blocks screenshots too.
    AsyncFunction("setPreviewHidden") { hidden: Boolean ->
      val activity = appContext.currentActivity
      if (activity != null) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
          activity.setRecentsScreenshotEnabled(!hidden)
        } else if (hidden) {
          activity.window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        } else {
          activity.window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
        }
      }
    }.runOnQueue(Queues.MAIN)
  }
}
