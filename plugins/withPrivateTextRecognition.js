const { AndroidConfig, withAndroidManifest } = require("expo/config-plugins");

// Stops ML Kit from sending usage data to Google.
const SERVICE = "com.google.android.datatransport.runtime.backends.TransportBackendDiscovery";

module.exports = (config) =>
  withAndroidManifest(config, (cfg) => {
    AndroidConfig.Manifest.ensureToolsAvailable(cfg.modResults);
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(cfg.modResults);
    app.service = (app.service || []).filter((s) => s.$["android:name"] !== SERVICE);
    app.service.push({ $: { "android:name": SERVICE, "tools:node": "remove" } });
    return cfg;
  });
