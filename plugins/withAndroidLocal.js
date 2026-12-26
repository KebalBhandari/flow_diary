const fs = require("fs");
const os = require("os");
const path = require("path");
const {
  withAppBuildGradle,
  withDangerousMod,
  withGradleProperties,
} = require("expo/config-plugins");

// `expo prebuild --clean` deletes android/, including the upload key setup and the SDK path.
// This puts them back on every prebuild. The passwords come from credentials.json, which is
// not in git; without that file (EAS signs builds itself) signing is left as the template has it.
const KEYSTORE = "keystore.jks";

function readKeystore(projectRoot) {
  const file = path.join(projectRoot, "credentials.json");
  if (!fs.existsSync(file)) return null;
  const keystore = JSON.parse(fs.readFileSync(file, "utf8")).android?.keystore;
  if (!keystore) return null;
  return { ...keystore, source: path.resolve(projectRoot, keystore.keystorePath) };
}

const signingConfig = (name) => `        ${name} {
            if (project.hasProperty("MYAPP_UPLOAD_STORE_FILE")) {
                storeFile = file(MYAPP_UPLOAD_STORE_FILE)
                storePassword = MYAPP_UPLOAD_STORE_PASSWORD
                keyAlias = MYAPP_UPLOAD_KEY_ALIAS
                keyPassword = MYAPP_UPLOAD_KEY_PASSWORD
            }
        }
`;

const TEMPLATE_SIGNING = /        debug \{\n\s+storeFile file\('debug\.keystore'\)\n[^}]*\}\n/;
const TEMPLATE_RELEASE = /(buildTypes \{[\s\S]*?\n        release \{\n)[\s\S]*?            signingConfig signingConfigs\.debug\n/;

function addSigning(gradle) {
  if (gradle.includes("MYAPP_UPLOAD_STORE_FILE")) return gradle;
  const text = gradle.replace(/\r\n/g, "\n");
  // Stop the prebuild rather than quietly produce a release signed with the debug key.
  if (!TEMPLATE_SIGNING.test(text) || !TEMPLATE_RELEASE.test(text)) {
    throw new Error("withAndroidLocal: the app/build.gradle template changed, update the plugin");
  }
  return text
    .replace(TEMPLATE_SIGNING, signingConfig("debug") + signingConfig("release"))
    .replace(
      TEMPLATE_RELEASE,
      "$1            signingConfig = signingConfigs.release\n            debuggable false\n",
    );
}

function withSigningGradle(config) {
  return withAppBuildGradle(config, (cfg) => {
    if (readKeystore(cfg.modRequest.projectRoot)) {
      cfg.modResults.contents = addSigning(cfg.modResults.contents);
    }
    return cfg;
  });
}

function withSigningProperties(config) {
  return withGradleProperties(config, (cfg) => {
    const keystore = readKeystore(cfg.modRequest.projectRoot);
    if (!keystore) return cfg;
    const properties = {
      MYAPP_UPLOAD_STORE_FILE: KEYSTORE,
      MYAPP_UPLOAD_KEY_ALIAS: keystore.keyAlias,
      MYAPP_UPLOAD_STORE_PASSWORD: keystore.keystorePassword,
      MYAPP_UPLOAD_KEY_PASSWORD: keystore.keyPassword,
    };
    cfg.modResults = cfg.modResults.filter(
      (item) => !(item.type === "property" && item.key in properties),
    );
    for (const [key, value] of Object.entries(properties)) {
      cfg.modResults.push({ type: "property", key, value });
    }
    return cfg;
  });
}

function defaultSdk() {
  if (process.platform === "win32") return path.join(process.env.LOCALAPPDATA || "", "Android", "Sdk");
  if (process.platform === "darwin") return path.join(os.homedir(), "Library", "Android", "sdk");
  return path.join(os.homedir(), "Android", "Sdk");
}

function withLocalFiles(config) {
  return withDangerousMod(config, [
    "android",
    (cfg) => {
      const { projectRoot, platformProjectRoot } = cfg.modRequest;
      const keystore = readKeystore(projectRoot);
      if (keystore) {
        fs.copyFileSync(keystore.source, path.join(platformProjectRoot, "app", KEYSTORE));
      }
      const localProperties = path.join(platformProjectRoot, "local.properties");
      const sdk = process.env.ANDROID_HOME || defaultSdk();
      if (!fs.existsSync(localProperties) && fs.existsSync(sdk)) {
        const escaped = sdk.replace(/\\/g, "\\\\").replace(/:/g, "\\:");
        fs.writeFileSync(localProperties, `sdk.dir=${escaped}\n`);
      }
      return cfg;
    },
  ]);
}

module.exports = (config) =>
  withLocalFiles(withSigningProperties(withSigningGradle(config)));
