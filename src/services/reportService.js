import { File, Paths } from "expo-file-system";
import { moveAsync } from "expo-file-system/legacy";
import { deliverFile } from "./fileOut";
import { logActivity } from "./activityService";

// Loaded when needed: a build made before PDF reports were added has no print module, and
// importing it at the top would stop the whole app from opening there.
const loadPrint = () => {
  try {
    return require("expo-print");
  } catch {
    throw Object.assign(new Error("No print module in this build"), { code: "old-app" });
  }
};

const GIVE_UP_MS = 60000;

// Android's print system can go quiet without failing, and the person would be left waiting.
const withTimeout = (promise) => {
  let timer;
  const late = new Promise((_, reject) => {
    timer = setTimeout(() => reject(Object.assign(new Error("Printing took too long"), { code: "timeout" })), GIVE_UP_MS);
  });
  return Promise.race([promise, late]).finally(() => clearTimeout(timer));
};

export const explainPdfError = (error) => {
  if (error?.code === "old-app") {
    return { title: "Update needed", message: "This version of the app can't generate PDFs yet. Install the latest version of Flow Diary, then try again.", retry: false };
  }
  if (error?.code === "timeout") {
    return { title: "This is taking too long", message: "The PDF wasn't generated. Try again, or choose a shorter period.", retry: true };
  }
  if (/ENOSPC|no space|not enough (space|storage)|disk.*full/i.test(error?.message || "")) {
    return { title: "Not enough storage", message: "There isn't enough free space to generate the PDF. Free up some space, then try again.", retry: true };
  }
  return { title: "PDF not generated", message: "Something went wrong while generating your PDF. Your records are safe. Please try again.", retry: true };
};

export const makePdf = async (filename, html) => {
  const { printToFileAsync } = loadPrint();
  const { uri } = await withTimeout(printToFileAsync({ html, width: 595, height: 842, margins: { top: 45, bottom: 45, left: 40, right: 40 } }));
  const file = new File(Paths.cache, filename);
  if (file.exists) file.delete();
  await moveAsync({ from: uri, to: file.uri });
  if (!file.exists || !file.size) throw new Error("The PDF came out empty");
  return file;
};

export const deliverPdf = async (file, period) => {
  const done = await deliverFile(file, "application/pdf", "com.adobe.pdf");
  if (done) logActivity({ kind: "data", action: "add", title: "Spending report saved as PDF", detail: period });
  return done;
};
