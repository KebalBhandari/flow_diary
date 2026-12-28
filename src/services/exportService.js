import { File } from "expo-file-system";
import * as DocumentPicker from "expo-document-picker";
import * as Crypto from "expo-crypto";
import CryptoJS from "crypto-js";
import { readAllData, replaceAllData } from "./db";
import useAuthStore from "../store/authStore";
import { deliverFile, deliverText } from "./fileOut";
import { makePdf } from "./reportService";
import { logBackupEvent } from "../store/backupHistoryStore";
import { KDF_ITERATIONS, pbkdf2Hex } from "./nativeSecurity";
import { ACCOUNT_COLUMNS, TRANSACTION_COLUMNS, localDay, localTime, toCsv } from "../utils/csvFormat";
import { buildTransactionsReport } from "../utils/transactionsReport";

const BACKUP_FORMAT = "flow-diary-backup";
// 1: plain, or locked with the older, weaker key. 2: locked with the current one.
const BACKUP_VERSION = 2;
const KDF_LEGACY = "PBKDF2-SHA256";
const KDF_CURRENT = "PBKDF2-SHA256+HMAC";
const LEGACY_ITERATIONS = 10000;
const MAX_ITERATIONS = 2000000;

const stamp = () => localDay(new Date());

export const shareCsv = (filename, csv) => deliverText(filename, csv, "text/csv", "public.comma-separated-values-text");

export const findTransactions = async ({ type = "all", range = null } = {}) => {
  const { transactions, categories, accounts } = await readAllData();
  const categoryName = Object.fromEntries(categories.map((c) => [c.id, c.name]));
  const accountName = Object.fromEntries(accounts.map((a) => [a.id, a.name]));

  return transactions
    .filter((t) => t.active !== 0 && (type === "all" || t.type === type))
    .filter((t) => !range || (new Date(t.date) >= range.start && new Date(t.date) <= range.end))
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .map((t) => {
      const transfer = t.type === "transfer";
      return {
        date: localDay(t.date),
        time: localTime(t.date),
        type: t.type,
        category: transfer ? "Transfer" : categoryName[t.category] || t.categoryName || t.category,
        description: t.description,
        account: accountName[t.accountId] || t.accountName,
        toAccount: t.toAccountId ? accountName[t.toAccountId] || t.toAccountName : "",
        amount: Number(transfer ? t.fromAmount ?? t.amount : t.amount) || 0,
        currency: t.currency,
        toAmount: transfer && t.toAmount != null ? Number(t.toAmount) : "",
        toCurrency: t.toCurrency,
      };
    });
};

export const exportTransactionsCsv = async (rows) => {
  const uri = await shareCsv(`flow-diary-transactions-${stamp()}.csv`, toCsv(TRANSACTION_COLUMNS, rows));
  if (uri) logBackupEvent({ kind: "csv-transactions", rows: rows.length });
  return uri;
};

export const makeTransactionsPdf = (rows, description) =>
  makePdf(`flow-diary-transactions-${stamp()}.pdf`, buildTransactionsReport({ rows, period: description }));

export const deliverTransactionsPdf = async (file, count) => {
  if (await deliverFile(file, "application/pdf", "com.adobe.pdf")) logBackupEvent({ kind: "pdf-transactions", rows: count });
};

export const exportAccountsCsv = async () => {
  const { accounts } = await readAllData();
  const rows = accounts.map((a) => ({
    name: a.name,
    type: a.type,
    balance: Number(a.currentBalance) || 0,
    currency: a.currency,
    description: a.description,
  }));
  const uri = await shareCsv(`flow-diary-accounts-${stamp()}.csv`, toCsv(ACCOUNT_COLUMNS, rows));
  if (uri) logBackupEvent({ kind: "csv-accounts", rows: rows.length });
  return uri;
};

// Locked backups: PBKDF2-SHA256 -> separate AES-256-CBC and HMAC-SHA256 keys. The MAC covers salt, iv and data.

const randomWords = async (bytes) => {
  const b = await Crypto.getRandomBytesAsync(bytes);
  return CryptoJS.enc.Hex.parse(Array.from(b, (x) => x.toString(16).padStart(2, "0")).join(""));
};

const splitLegacyKey = (password, salt) => {
  const hex = CryptoJS.PBKDF2(password, salt, {
    keySize: 512 / 32,
    iterations: LEGACY_ITERATIONS,
    hasher: CryptoJS.algo.SHA256,
  }).toString(CryptoJS.enc.Hex);
  return { encKey: CryptoJS.enc.Hex.parse(hex.slice(0, 64)), macKey: CryptoJS.enc.Hex.parse(hex.slice(64)) };
};

const deriveKeys = async (password, salt, { kdf, iterations }) => {
  if (kdf === KDF_LEGACY) return splitLegacyKey(password, salt);
  // The count comes from the file: a huge one would hang the app.
  if (kdf !== KDF_CURRENT || !Number.isInteger(iterations) || iterations < 1 || iterations > MAX_ITERATIONS) {
    throw new Error("The backup file is damaged");
  }
  const master = CryptoJS.enc.Hex.parse(await pbkdf2Hex(password, salt.toString(CryptoJS.enc.Hex), iterations));
  return {
    encKey: CryptoJS.HmacSHA256("flow-diary/encrypt", master),
    macKey: CryptoJS.HmacSHA256("flow-diary/authenticate", master),
  };
};

const encryptPayload = async (plaintext, password) => {
  const salt = await randomWords(16);
  const iv = await randomWords(16);
  const { encKey, macKey } = await deriveKeys(password, salt, { kdf: KDF_CURRENT, iterations: KDF_ITERATIONS });
  const ciphertext = CryptoJS.AES.encrypt(plaintext, encKey, { iv }).ciphertext;
  const parts = [salt, iv, ciphertext].map((w) => w.toString(CryptoJS.enc.Base64));
  const mac = CryptoJS.HmacSHA256(parts.join("."), macKey).toString(CryptoJS.enc.Base64);
  return {
    kdf: KDF_CURRENT,
    iterations: KDF_ITERATIONS,
    cipher: "AES-256-CBC",
    salt: parts[0],
    iv: parts[1],
    data: parts[2],
    mac,
  };
};

const decryptPayload = async (enc, password) => {
  const salt = CryptoJS.enc.Base64.parse(enc.salt);
  const { encKey, macKey } = await deriveKeys(password, salt, enc);
  const expected = CryptoJS.HmacSHA256([enc.salt, enc.iv, enc.data].join("."), macKey).toString(
    CryptoJS.enc.Base64,
  );
  if (expected !== enc.mac) {
    const error = new Error("Wrong password, or the backup file is damaged");
    error.code = "bad-password";
    throw error;
  }
  const plain = CryptoJS.AES.decrypt(
    { ciphertext: CryptoJS.enc.Base64.parse(enc.data) },
    encKey,
    { iv: CryptoJS.enc.Base64.parse(enc.iv) },
  );
  return plain.toString(CryptoJS.enc.Utf8);
};

export const buildBackup = async (password) => {
  const { userProfile } = useAuthStore.getState();
  const payload = JSON.stringify({
    profile: userProfile
      ? { displayName: userProfile.displayName, currency: userProfile.currency, symbol: userProfile.symbol }
      : null,
    data: await readAllData(),
  });

  const envelope = {
    format: BACKUP_FORMAT,
    version: password ? BACKUP_VERSION : 1,
    exportedAt: new Date().toISOString(),
    encrypted: !!password,
    ...(password ? { payload: await encryptPayload(payload, password) } : { payload: JSON.parse(payload) }),
  };
  const data = JSON.parse(payload).data;
  return {
    text: JSON.stringify(envelope, null, password ? 0 : 2),
    counts: { transactions: data.transactions?.length || 0, accounts: data.accounts?.length || 0 },
  };
};

export const exportBackup = async (password) => {
  const { text, counts } = await buildBackup(password);
  const uri = await deliverText(
    `flow-diary-backup-${stamp()}${password ? ".locked" : ""}.json`,
    text,
    "application/json",
    "public.json",
  );
  if (uri) logBackupEvent({ kind: "backup", locked: !!password, ...counts });
  return uri;
};

export const parseBackup = (text) => {
  let envelope;
  try {
    envelope = JSON.parse(text);
  } catch {
    throw new Error("This file is not a Flow Diary backup");
  }
  if (envelope?.format !== BACKUP_FORMAT) throw new Error("This file is not a Flow Diary backup");
  if (envelope.version > BACKUP_VERSION) throw new Error("This backup was made by a newer version of the app");
  return envelope;
};

export const pickBackupFile = async () => {
  const result = await DocumentPicker.getDocumentAsync({
    type: ["application/json", "application/octet-stream", "*/*"],
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled || !result.assets?.length) return null;

  const text = await new File(result.assets[0].uri).text();
  return parseBackup(text);
};

export const inspectBackup = async (envelope, password) => {
  let payload;
  try {
    payload = envelope.encrypted ? JSON.parse(await decryptPayload(envelope.payload, password || "")) : envelope.payload;
  } catch {
    return null;
  }
  const data = payload?.data || {};
  const counts = Object.fromEntries(Object.entries(data).map(([table, rows]) => [table, Array.isArray(rows) ? rows.length : 0]));
  return { counts, profile: payload?.profile || null };
};

export const restoreBackup = async (envelope, password) => {
  const payload = envelope.encrypted
    ? JSON.parse(await decryptPayload(envelope.payload, password || ""))
    : envelope.payload;

  if (!payload?.data || typeof payload.data !== "object") {
    throw new Error("The backup has no records");
  }

  await replaceAllData(payload.data);

  if (payload.profile) {
    useAuthStore.getState().setUserProfile(payload.profile);
  }

  const counts = Object.fromEntries(
    Object.entries(payload.data).map(([table, rows]) => [table, Array.isArray(rows) ? rows.length : 0]),
  );
  logBackupEvent({
    kind: "restore",
    locked: !!envelope.encrypted,
    transactions: counts.transactions || 0,
    accounts: counts.accounts || 0,
    backupFrom: envelope.exportedAt || null,
  });
  return counts;
};
