import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";

const useWidgetStore = create(
  persist(
    (set) => ({
      showAmounts: true,
      showMonth: true,
      theme: "system",
      set: (patch) => set(patch),
    }),
    { name: "widget-settings", storage: createJSONStorage(() => AsyncStorage) },
  ),
);

export default useWidgetStore;
