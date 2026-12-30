import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";

const useAmountStore = create(
  persist(
    (set) => ({
      shortAmounts: true,
      setShortAmounts: (shortAmounts) => set({ shortAmounts }),
    }),
    { name: "amount-storage", storage: createJSONStorage(() => AsyncStorage) },
  ),
);

export const useShortAmounts = () => useAmountStore((st) => st.shortAmounts);

export default useAmountStore;
