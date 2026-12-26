import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";

const useDismissed = create(
  persist(
    (set) => ({
      ids: [],
      dismiss: (ids) => set((st) => ({ ids: [...new Set([...st.ids, ...ids])] })),
      clear: () => set({ ids: [] }),
    }),
    {
      name: "@dismissed_notifications",
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (st) => ({ ids: st.ids }),
    },
  ),
);

export default useDismissed;
