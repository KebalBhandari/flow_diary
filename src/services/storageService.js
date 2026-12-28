import { Directory, File, Paths } from "expo-file-system";
import { getStorageStats } from "./db";

const sizeOf = (entry) => {
  try {
    if (entry instanceof File) return entry.exists ? entry.size || 0 : 0;
    if (entry instanceof Directory) {
      if (!entry.exists) return 0;
      return entry.list().reduce((sum, child) => sum + sizeOf(child), 0);
    }
  } catch {}
  return 0;
};

const listSafe = (dir) => {
  try {
    return dir.exists ? dir.list() : [];
  } catch {
    return [];
  }
};

export const formatBytes = (bytes) => {
  if (!bytes) return "0 KB";
  const units = ["B", "KB", "MB", "GB"];
  let i = 0;
  let n = bytes;
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024;
    i += 1;
  }
  if (i === 0) return "1 KB";
  return `${n < 10 ? n.toFixed(1) : Math.round(n)} ${units[i]}`;
};

const EXPORT_FILE = /^flow-diary.*\.(csv|json|pdf)$/i;

export const measureStorage = async () => {
  const stats = await getStorageStats();

  let dbBytes = 0;
  let settingsBytes = 0;
  const dbDir = new Directory(`file://${stats.dbDirectory}`);
  for (const entry of listSafe(dbDir)) {
    const name = entry.name || "";
    if (name.startsWith(stats.dbName) || name.startsWith("flowdiary")) dbBytes += sizeOf(entry);
    else if (/^RKStorage/i.test(name) || /AsyncStorage/i.test(name)) settingsBytes += sizeOf(entry);
  }

  let photoBytes = 0;
  let photoCount = 0;
  for (const entry of listSafe(Paths.document)) {
    if (entry instanceof File && /^avatar-/.test(entry.name)) {
      photoBytes += sizeOf(entry);
      photoCount += 1;
    }
  }

  const autoDir = new Directory(Paths.document, "auto-backups");
  const autoFiles = listSafe(autoDir);
  const autoBytes = sizeOf(autoDir);

  let exportBytes = 0;
  let exportCount = 0;
  let cacheBytes = 0;
  for (const entry of listSafe(Paths.cache)) {
    const size = sizeOf(entry);
    if (entry instanceof File && EXPORT_FILE.test(entry.name)) {
      exportBytes += size;
      exportCount += 1;
    } else {
      cacheBytes += size;
    }
  }

  const receiptBytes = Math.min(stats.receiptBytes, dbBytes);
  const parts = [
    { key: "records", label: "Records", detail: describeRecords(stats.counts), bytes: Math.max(dbBytes - receiptBytes, 0) },
    {
      key: "receipts",
      label: "Receipt photos",
      detail: stats.receiptCount === 1 ? "1 photo" : `${stats.receiptCount} photos`,
      bytes: receiptBytes,
    },
    { key: "photos", label: "Profile picture", detail: photoCount ? "Saved on this phone" : "None", bytes: photoBytes },
    {
      key: "exports",
      label: "Exported files",
      detail: exportCount === 1 ? "1 file kept after sharing" : `${exportCount} files kept after sharing`,
      bytes: exportBytes,
      clearable: exportCount > 0,
    },
    {
      key: "autobackups",
      label: "Saved backups",
      detail: autoFiles.length === 1 ? "1 backup" : `${autoFiles.length} backups`,
      bytes: autoBytes,
    },
    { key: "settings", label: "Settings and rates", detail: "Preferences, saved exchange rates", bytes: settingsBytes },
    { key: "cache", label: "Temporary files", detail: "Images and data the phone can rebuild", bytes: cacheBytes, clearable: cacheBytes > 0 },
  ];

  return {
    total: parts.reduce((sum, p) => sum + p.bytes, 0),
    parts,
    counts: stats.counts,
    freeBytes: safe(() => Paths.availableDiskSpace),
    deviceBytes: safe(() => Paths.totalDiskSpace),
  };
};

const safe = (fn) => {
  try {
    return fn() || 0;
  } catch {
    return 0;
  }
};

const describeRecords = (c) => {
  const t = c.transactions || 0;
  const a = c.accounts || 0;
  return `${t.toLocaleString()} ${t === 1 ? "transaction" : "transactions"}, ${a} ${a === 1 ? "account" : "accounts"}`;
};

export const clearExports = () => {
  for (const entry of listSafe(Paths.cache)) {
    if (entry instanceof File && EXPORT_FILE.test(entry.name)) {
      try {
        entry.delete();
      } catch {}
    }
  }
};

export const deleteAllFiles = () => {
  clearExports();
  clearTemporary();
  for (const entry of listSafe(Paths.document)) {
    if (!(entry instanceof File) || !/^avatar-/.test(entry.name)) continue;
    try {
      entry.delete();
    } catch {}
  }
};

export const clearTemporary = () => {
  for (const entry of listSafe(Paths.cache)) {
    if (entry instanceof File && EXPORT_FILE.test(entry.name)) continue;
    try {
      entry.delete();
    } catch {}
  }
};
