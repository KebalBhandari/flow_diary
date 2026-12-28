import { File } from "expo-file-system";
import * as DocumentPicker from "expo-document-picker";
import * as Crypto from "expo-crypto";
import { importRecords, readAllData } from "./db";
import { isSQLiteFile, readBluecoinsFile } from "./bluecoinsService";
import { shareCsv } from "./exportService";
import { readCsv, sampleCsv } from "../utils/csvFormat";
import { planImport } from "../utils/importPlan";
import { logBackupEvent } from "../store/backupHistoryStore";

const MB = 1024 * 1024;
const MAX_CSV_BYTES = 10 * MB;
const MAX_BACKUP_BYTES = 50 * MB;

const readImport = async (file) => {
  if (isSQLiteFile(file)) {
    if (file.size > MAX_BACKUP_BYTES) throw new Error("This backup is larger than 50 MB, which is too large to import.");
    return readBluecoinsFile(file);
  }
  if (file.size > MAX_CSV_BYTES) throw new Error("This file is larger than 10 MB. Split it into smaller files.");
  return readCsv(await file.text());
};

export const pickImportFile = async () => {
  const result = await DocumentPicker.getDocumentAsync({ type: "*/*", copyToCacheDirectory: true, multiple: false });
  const asset = !result.canceled && result.assets?.[0];
  if (!asset) return null;
  const copy = new File(asset.uri);
  try {
    copy.rename(`import-${Crypto.randomUUID()}`);
    return { name: asset.name, ...(await readImport(copy)), data: await readAllData() };
  } finally {
    // The copy holds financial records, so it does not stay in the cache.
    try {
      copy.delete();
    } catch {}
  }
};

export const previewImport = (file, options, baseCurrency) =>
  planImport(file, file.data, options, { makeId: () => Crypto.randomUUID(), baseCurrency });

export const applyImport = async (plan, source = "csv") => {
  if (plan.undecided) throw new Error("Choose where every account goes first.");
  // A merge can change an account the balance switch also changes; the merge is saved last.
  const balances = [...plan.balances, ...(plan.mergedBalances || []).filter((b) => b.to !== b.from)];
  await importRecords({ ...plan, balances });
  logBackupEvent({
    kind: `${source}-import-${plan.kind}`,
    rows: plan.kind === "accounts" ? plan.accounts.length + balances.length : plan.transactions.length,
  });
};

export const shareSample = (kind, currency) => shareCsv(`flow-diary-sample-${kind}.csv`, sampleCsv(kind, currency));
