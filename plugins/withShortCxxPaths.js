const { withGradleProperties, withProjectBuildGradle } = require("expo/config-plugins");

// Windows only. The C++ libraries (worklets, reanimated) are compiled with a Ninja that cannot
// open paths over 260 characters, and their default build folder inside node_modules goes past
// that. This moves the C++ scratch files to a short folder at the top of the project's drive.
const MARKER = "// withShortCxxPaths";
const BLOCK = `${MARKER}: keep C++ build paths under the Windows limit of 260 characters.
// Must stay above the root plugins below, which start evaluating the subprojects.
if (System.getProperty("os.name").toLowerCase().contains("windows")) {
  subprojects { sub ->
    sub.afterEvaluate {
      def cmake = sub.extensions.findByName("android")?.externalNativeBuild?.cmake
      if (cmake != null && (cmake.path != null || sub.path == ":app")) {
        def id = Integer.toHexString((rootDir.path + sub.path).hashCode()).take(5)
        cmake.buildStagingDirectory = new File(rootDir.toPath().root.toFile(), ".c/\${id}")
      }
    }
  }
}

`;
// CMake can shorten long object names itself, but Expo raises its limit to 1024 characters, which
// turns that off. This Expo property brings it back under what Ninja can open.
const PATH_MAX = { key: "expo.android.cmakeObjectPathMax", value: "240" };

const ANCHOR = 'apply plugin: "expo-root-project"';

function addShortCxxPaths(gradle) {
  if (gradle.includes(MARKER)) return gradle;
  if (!gradle.includes(ANCHOR)) {
    throw new Error("withShortCxxPaths: the build.gradle template changed, update the plugin");
  }
  return gradle.replace(ANCHOR, () => BLOCK + ANCHOR);
}

const withShortFolder = (config) =>
  withProjectBuildGradle(config, (cfg) => {
    cfg.modResults.contents = addShortCxxPaths(cfg.modResults.contents);
    return cfg;
  });

const withPathMax = (config) =>
  withGradleProperties(config, (cfg) => {
    if (process.platform !== "win32") return cfg;
    cfg.modResults = cfg.modResults.filter(
      (item) => !(item.type === "property" && item.key === PATH_MAX.key),
    );
    cfg.modResults.push({ type: "property", ...PATH_MAX });
    return cfg;
  });

module.exports = (config) => withPathMax(withShortFolder(config));
module.exports.addShortCxxPaths = addShortCxxPaths;
