import { Platform } from "react-native";
import { File, Paths } from "expo-file-system";
import { StorageAccessFramework as SAF, getContentUriAsync, readAsStringAsync, writeAsStringAsync } from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import { appAlert, showDialog } from "../components/Dialog";

const askWhere = (name, pdf) =>
  new Promise((resolve) => {
    showDialog({
      title: pdf ? "PDF generated successfully" : "Save or share?",
      message: pdf ? `Do you want to save or share your PDF?\n${name}` : name,
      icon: pdf ? "check-circle-outline" : "file-download-outline",
      closeButton: true,
      onDismiss: () => resolve(null),
      actions: [
        { label: "Share", style: "secondary", icon: "share-variant-outline", onPress: () => resolve("share") },
        { label: "Save to device", icon: "content-save-outline", onPress: () => resolve("save") },
      ],
    });
  });

const viewPdf = async (file) => {
  try {
    const data = await getContentUriAsync(file.uri);
    // 1 lets the reader open this one file, and nothing else of the app's.
    await require("expo-intent-launcher").startActivityAsync("android.intent.action.VIEW", { data, type: "application/pdf", flags: 1 });
  } catch {
    try {
      await require("expo-print").printAsync({ uri: file.uri });
    } catch {
      appAlert("The PDF could not be opened", "It is saved. Open it from the Files app on your device.");
    }
  }
};

const saveToFolder = async (file, mimeType) => {
  // Opens in Documents: Android does not let apps use the Downloads folder itself.
  const folder = await SAF.requestDirectoryPermissionsAsync(SAF.getUriForDirectoryInRoot("Documents"));
  if (!folder.granted) return false;
  const uri = await SAF.createFileAsync(folder.directoryUri, file.name, mimeType);
  if (mimeType === "application/pdf") {
    await writeAsStringAsync(uri, await readAsStringAsync(file.uri, { encoding: "base64" }), { encoding: "base64" });
  } else {
    await writeAsStringAsync(uri, await file.text());
  }
  const place = decodeURIComponent(folder.directoryUri).split(":").pop();
  const message = place && !place.startsWith("//") ? `${file.name}\nin ${place}` : file.name;
  if (mimeType === "application/pdf") {
    showDialog({
      title: "PDF saved",
      message,
      icon: "check-circle-outline",
      closeButton: true,
      actions: [
        { label: "Done", style: "secondary", icon: "check" },
        { label: "View now", icon: "eye-outline", onPress: () => viewPdf(file) },
      ],
    });
  } else {
    appAlert("File saved", message);
  }
  return true;
};

export const deliverFile = async (file, mimeType, UTI) => {
  const where = Platform.OS === "android" ? await askWhere(file.name, mimeType === "application/pdf") : "share";
  if (!where) return false;
  if (where === "save") return saveToFolder(file, mimeType);
  if (!(await Sharing.isAvailableAsync())) throw new Error("Sharing is not available on this device");
  await Sharing.shareAsync(file.uri, { mimeType, UTI, dialogTitle: file.name });
  return true;
};

export const deliverText = async (filename, contents, mimeType, UTI) => {
  const file = new File(Paths.cache, filename);
  if (file.exists) file.delete();
  file.create();
  file.write(contents);
  return (await deliverFile(file, mimeType, UTI)) ? file.uri : null;
};
