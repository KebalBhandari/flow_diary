import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";

const usePrivacyStore = create(
  persist(
    (set) => ({
      hideAmounts: false,
      toggleHideAmounts: () => set((s) => ({ hideAmounts: !s.hideAmounts })),
    }),
    { name: "privacy-storage", storage: createJSONStorage(() => AsyncStorage) },
  ),
);

export default usePrivacyStore;
