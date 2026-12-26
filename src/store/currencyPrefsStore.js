import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";

const useCurrencyPrefs = create(
  persist(
    (set, get) => ({
      favorites: [],
      compareTo: null,
      toggleFavorite: (code) =>
        set({
          favorites: get().favorites.includes(code) ? get().favorites.filter((c) => c !== code) : [...get().favorites, code],
        }),
      setCompareTo: (code) => set({ compareTo: code }),
    }),
    { name: "currency-prefs", storage: createJSONStorage(() => AsyncStorage) },
  ),
);

export default useCurrencyPrefs;
