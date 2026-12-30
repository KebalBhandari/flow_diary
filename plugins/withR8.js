const fs = require("fs");
const path = require("path");
const {
  withDangerousMod,
  withGradleProperties,
} = require("expo/config-plugins");

const PROPERTIES = {
  "android.enableMinifyInReleaseBuilds": "true",
  // R8 runs out of memory with the template's 2 GB heap.
  "org.gradle.jvmargs": "-Xmx4096m -XX:MaxMetaspaceSize=1024m",
};

const RULES_MARKER = "# withR8 rules";
const RULES = `${RULES_MARKER}
# expo-image-picker looks these up by name to theme the crop screen
-keepclassmembers class com.canhub.cropper.CropImageActivity {
  *** cropImageOptions;
  *** setCustomizations(...);
}

# Keep line numbers so Play Console can deobfuscate crashes with mapping.txt
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile
`;

function withR8Properties(config) {
  return withGradleProperties(config, (cfg) => {
    for (const [key, value] of Object.entries(PROPERTIES)) {
      cfg.modResults = cfg.modResults.filter(
        (item) => !(item.type === "property" && item.key === key),
      );
      cfg.modResults.push({ type: "property", key, value });
    }
    return cfg;
  });
}

function withR8Rules(config) {
  return withDangerousMod(config, [
    "android",
    (cfg) => {
      const file = path.join(
        cfg.modRequest.platformProjectRoot,
        "app",
        "proguard-rules.pro",
      );
      const current = fs.readFileSync(file, "utf8");
      if (!current.includes(RULES_MARKER)) {
        fs.writeFileSync(file, `${current.trimEnd()}\n\n${RULES}`);
      }
      return cfg;
    },
  ]);
}

module.exports = (config) =>
  withR8Rules(withR8Properties(config));
