import { requireOptionalNativeModule } from "expo";
import * as Crypto from "expo-crypto";
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import { File } from "expo-file-system";
import { readAllData } from "./db";
import { headOf } from "./importFiles";
import { kindOf } from "../utils/fileKind";
import { hasReference, readReceipt } from "../utils/receipt";
import { receiptPhoto } from "../utils/receiptPhoto";

// modules/flow-text, Android only.
const Native = requireOptionalNativeModule("FlowText");
const MAX_BYTES = 20 * 1024 * 1024;
const MIN_REFERENCE = 5;

export const canReadReceipts = !!Native;

const PICKERS = {
  camera: async () => {
    const { granted } = await ImagePicker.requestCameraPermissionsAsync();
    if (!granted) throw new Error("Allow camera access in the phone's settings to scan a receipt.");
    return ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 1 });
  },
  photo: () => ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 1 }),
  file: () => DocumentPicker.getDocumentAsync({ type: ["image/*", "application/pdf"], copyToCacheDirectory: true, multiple: false }),
};

const linesOf = async (file, kind) => {
  try {
    return await Native.readLines(file.uri, kind === "pdf");
  } catch (error) {
    if (error?.code === "ERR_PDF_LOCKED") {
      throw new Error("This PDF is locked with a password. Take a screenshot of the receipt and choose that.");
    }
    throw new Error("This file could not be read. It may be damaged.");
  }
};

export const scanReceipt = async (from, myName) => {
  const result = await PICKERS[from]();
  const asset = !result.canceled && result.assets?.[0];
  if (!asset) return null;
  const copy = new File(asset.uri);
  try {
    copy.rename(`receipt-${Crypto.randomUUID()}`);
    if (!copy.size) throw new Error("This file is empty.");
    if (copy.size > MAX_BYTES) throw new Error("This file is larger than 20 MB. Choose a smaller one.");
    const kind = kindOf(headOf(copy));
    if (kind !== "pdf" && kind !== "image") throw new Error("Choose a JPG or PNG picture, or a PDF.");

    const receipt = readReceipt(await linesOf(copy, kind), { myName });
    const { transactions, accounts } = await readAllData();
    const usable = accounts.filter((a) => a.active !== 0 && a.currency === receipt.currency);
    return {
      ...receipt,
      accountId: usable.length === 1 ? usable[0].id : undefined,
      repeated: receipt.reference.length >= MIN_REFERENCE && transactions.some((t) => hasReference(t.description, receipt.reference)),
      receiptImage: kind === "image" ? await receiptPhoto(copy.uri) : null,
    };
  } finally {
    // Private data: do not leave it in the cache.
    try {
      copy.delete();
    } catch {}
  }
};
