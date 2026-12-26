import { File } from "expo-file-system";
import * as DocumentPicker from "expo-document-picker";
import * as Crypto from "expo-crypto";
import { importRecords, readAllData } from "./db";
import { shareCsv } from "./exportService";
import { readCsv, sampleCsv } from "../utils/csvFormat";
import { planImport } from "../utils/importPlan";
import { logBackupEvent } from "../store/backupHistoryStore";

const MAX_BYTES = 10 * 1024 * 1024;

export const pickCsvFile = async () => {
  const result = await DocumentPicker.getDocumentAsync({ type: "*/*", copyToCacheDirectory: true, multiple: false });
  const asset = !result.canceled && result.assets?.[0];
  if (!asset) return null;
  if (asset.size > MAX_BYTES) throw new Error("This file is larger than 10 MB. Split it into smaller files.");
  const copy = new File(asset.uri);
  try {
    return { name: asset.name, ...readCsv(await copy.text()), data: await readAllData() };
  } finally {
    // The copy holds financial records, so it does not stay in the cache.
    try {
      copy.delete();
    } catch {}
  }
};

export const previewImport = (file, options, baseCurrency) =>
  planImport(file, file.data, options, { makeId: () => Crypto.randomUUID(), baseCurrency });

export const applyImport = async (plan) => {
  if (plan.undecided) throw new Error("Choose where every account goes first.");
  // A merge can change an account the balance switch also changes; the merge is saved last.
  const balances = [...plan.balances, ...(plan.mergedBalances || []).filter((b) => b.to !== b.from)];
  await importRecords({ ...plan, balances });
  logBackupEvent({
    kind: `csv-import-${plan.kind}`,
    rows: plan.kind === "accounts" ? plan.accounts.length + balances.length : plan.transactions.length,
  });
};

export const shareSample = (kind, currency) => shareCsv(`flow-diary-sample-${kind}.csv`, sampleCsv(kind, currency));
