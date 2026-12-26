import { Platform } from "react-native";
import { Directory, File, Paths } from "expo-file-system";
import { StorageAccessFramework as SAF, writeAsStringAsync, deleteAsync } from "expo-file-system/legacy";
import * as SecureStore from "expo-secure-store";
import { deliverFile } from "./fileOut";
import { buildBackup, parseBackup } from "./exportService";
import useAutoBackup from "../store/autoBackupStore";
import { logBackupEvent } from "../store/backupHistoryStore";

const PASSWORD_KEY = "auto-backup-password";
const PREFIX = "flow-diary-auto-";
const MANUAL_PREFIX = "flow-diary-manual-";
const MANUAL_KEEP = 10;
const DAY = 24 * 60 * 60 * 1000;
const SLACK = 2 * 60 * 60 * 1000; // so a daily backup at 20:05 still runs the next evening at 19:30

export const FREQUENCIES = {
  daily: { label: "Daily", every: DAY },
  weekly: { label: "Weekly", every: 7 * DAY },
  monthly: { label: "Monthly", every: 30 * DAY },
};

export const backupDir = () => new Directory(Paths.document, "auto-backups");

const pad = (n) => String(n).padStart(2, "0");
const fileStamp = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`;

export const setAutoBackupPassword = async (password) => {
  if (password) await SecureStore.setItemAsync(PASSWORD_KEY, password);
  else await SecureStore.deleteItemAsync(PASSWORD_KEY);
  useAutoBackup.getState().set({ locked: !!password });
};

export const getAutoBackupPassword = () => SecureStore.getItemAsync(PASSWORD_KEY);

export const nextBackupAt = (state = useAutoBackup.getState()) => {
  if (!state.enabled) return null;
  if (!state.lastRunAt) return new Date();
  const every = (FREQUENCIES[state.frequency] || FREQUENCIES.weekly).every;
  return new Date(new Date(state.lastRunAt).getTime() + every);
};

export const isBackupDue = (state = useAutoBackup.getState()) => {
  const next = nextBackupAt(state);
  return !!next && next.getTime() - SLACK <= Date.now();
};

export const listSavedBackups = () => {
  const dir = backupDir();
  try {
    if (!dir.exists) return [];
    return dir
      .list()
      .filter((f) => f instanceof File && (f.name.startsWith(PREFIX) || f.name.startsWith(MANUAL_PREFIX)))
      .map((f) => {
        let modified = null;
        try {
          modified = f.modificationTime ? new Date(f.modificationTime) : null;
        } catch {}
        const b = {
          file: f,
          name: f.name,
          uri: f.uri,
          size: f.size || 0,
          locked: f.name.includes(".locked"),
          kind: f.name.startsWith(MANUAL_PREFIX) ? "manual" : "auto",
          at: modified,
        };
        b.date = backupDate(b);
        return b;
      })
      .sort((a, b) => (b.date?.getTime() || 0) - (a.date?.getTime() || 0));
  } catch {
    return [];
  }
};

export const listAutoBackups = () => listSavedBackups().filter((b) => b.kind === "auto");

const pruneLocal = (keep, kind = "auto") => {
  listSavedBackups()
    .filter((b) => b.kind === kind)
    .slice(keep)
    .forEach((b) => {
      try {
        b.file.delete();
      } catch {}
    });
};

export const keepManualCopy = (sourceUri, locked) => {
  try {
    const dir = backupDir();
    if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
    const dest = new File(dir, `${MANUAL_PREFIX}${fileStamp(new Date())}${locked ? ".locked" : ""}.json`);
    if (dest.exists) dest.delete();
    new File(sourceUri).copy(dest);
    pruneLocal(MANUAL_KEEP, "manual");
  } catch {}
};

export const deleteSavedBackups = (backups) => {
  for (const b of backups) {
    try {
      b.file.delete();
    } catch {}
  }
};

const pruneFolder = async (folderUri, keep) => {
  const uris = await SAF.readDirectoryAsync(folderUri);
  const ours = uris
    .map((uri) => ({ uri, name: decodeURIComponent(uri).split("/").pop() || "" }))
    .filter((f) => f.name.startsWith(PREFIX))
    .sort((a, b) => (a.name < b.name ? 1 : -1));
  for (const f of ours.slice(keep)) {
    try {
      await deleteAsync(f.uri, { idempotent: true });
    } catch {}
  }
};

export const backupDate = (backup) => {
  const m = backup?.name?.match(/(\d{4})-(\d{2})-(\d{2})-(\d{2})(\d{2})/);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  return backup?.at || null;
};

export const getAutoBackup = (name) => listSavedBackups().find((b) => b.name === name) || null;

export const deleteAutoBackup = (backup) => {
  backup.file.delete();
};

export const deleteAllAutoBackups = async () => {
  try {
    const dir = backupDir();
    if (dir.exists) dir.delete();
  } catch {}
  try {
    await SecureStore.deleteItemAsync(PASSWORD_KEY);
  } catch {}
  useAutoBackup.getState().set({ enabled: false, locked: false, folderUri: null, folderName: null, lastRunAt: null, lastError: null });
};

export const shareAutoBackup = (backup) => deliverFile(backup.file, "application/json", "public.json");

export const readAutoBackup = async (backup) => parseBackup(await backup.file.text());

export const folderLabel = (uri) => {
  if (!uri) return null;
  const tail = decodeURIComponent(uri).split("/tree/").pop() || "";
  const path = tail.split(":").pop();
  return path || "Chosen folder";
};

export const pickBackupFolder = async () => {
  if (Platform.OS !== "android") return null;
  const res = await SAF.requestDirectoryPermissionsAsync();
  if (!res.granted) return null;
  useAutoBackup.getState().set({ folderUri: res.directoryUri, folderName: folderLabel(res.directoryUri) });
  return res.directoryUri;
};

export const forgetBackupFolder = () => useAutoBackup.getState().set({ folderUri: null, folderName: null });

let running = null;

export const runAutoBackup = () => {
  if (running) return running;
  running = (async () => {
    const state = useAutoBackup.getState();
    try {
      const password = state.locked ? await getAutoBackupPassword() : null;
      const { text, counts } = await buildBackup(password || null);
      const now = new Date();
      const base = `${PREFIX}${fileStamp(now)}${password ? ".locked" : ""}`;

      const dir = backupDir();
      if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
      const file = new File(dir, `${base}.json`);
      if (file.exists) file.delete();
      file.create();
      file.write(text);
      pruneLocal(state.keep);

      // The copy outside the app is a bonus: if the folder went away, keep the local backup and say so.
      let folderError = null;
      if (Platform.OS === "android" && state.folderUri) {
        try {
          const uri = await SAF.createFileAsync(state.folderUri, base, "application/json");
          await writeAsStringAsync(uri, text);
          await pruneFolder(state.folderUri, state.keep);
        } catch {
          folderError = "Could not write to the chosen folder. Choose it again.";
        }
      }

      useAutoBackup.getState().set({ lastRunAt: now.toISOString(), lastError: folderError });
      logBackupEvent({ kind: "auto-backup", locked: !!password, ...counts });
      return { name: file.name, folderError };
    } catch (error) {
      useAutoBackup.getState().set({ lastError: error?.message || "The backup could not be made" });
      throw error;
    } finally {
      running = null;
    }
  })();
  return running;
};

export const maybeRunAutoBackup = async () => {
  const state = useAutoBackup.getState();
  if (!state.enabled || !isBackupDue(state)) return null;
  try {
    return await runAutoBackup();
  } catch {
    return null;
  }
};
