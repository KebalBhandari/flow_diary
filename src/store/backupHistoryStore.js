import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { logActivity } from "../services/activityService";
import { importedFrom } from "../utils/importSources";

const MAX_ENTRIES = 50;

const useBackupHistory = create(
  persist(
    (set) => ({
      entries: [],
      add: (entry) =>
        set((state) => ({
          entries: [{ id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, at: new Date().toISOString(), ...entry }, ...state.entries].slice(
            0,
            MAX_ENTRIES,
          ),
        })),
      clear: (only) => set((state) => ({ entries: only ? state.entries.filter((e) => !only(e)) : [] })),
    }),
    { name: "backup-history", storage: createJSONStorage(() => AsyncStorage) },
  ),
);

const TITLES = {
  backup: "Backup made",
  "auto-backup": "Automatic backup made",
  restore: "Backup restored",
  "csv-transactions": "Transactions exported",
  "csv-accounts": "Accounts exported",
  "pdf-transactions": "Transactions saved as PDF",
};
const titleOf = (kind) => {
  const from = importedFrom(kind);
  if (!from) return TITLES[kind] || "Backup";
  if (from.name) return `Imported from ${from.name}`;
  return from.what === "accounts" ? "Accounts imported" : "Transactions imported";
};
const count = (n = 0, one) => `${n.toLocaleString()} ${n === 1 ? one : `${one}s`}`;

export const logBackupEvent = (entry) => {
  try {
    useBackupHistory.getState().add(entry);
  } catch {}
  logActivity({
    kind: "data",
    action: entry.kind === "restore" ? "warn" : "add",
    title: titleOf(entry.kind),
    detail:
      entry.rows !== undefined
        ? count(entry.rows, entry.kind.endsWith("accounts") ? "account" : "transaction")
        : `${count(entry.transactions, "transaction")}, ${count(entry.accounts, "account")}`,
  });
};

export default useBackupHistory;
