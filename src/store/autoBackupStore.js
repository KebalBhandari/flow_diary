import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";

// Settings for automatic backups. The password itself lives in SecureStore, never here.
// frequency: "daily" | "weekly" | "monthly"
const useAutoBackup = create(
  persist(
    (set) => ({
      enabled: false,
      frequency: "weekly",
      keep: 5,
      locked: false,
      folderUri: null,
      folderName: null,
      lastRunAt: null,
      lastError: null,
      set: (patch) => set(patch),
    }),
    {
      name: "auto-backup",
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ set: _set, ...rest }) => rest,
    },
  ),
);

export default useAutoBackup;
