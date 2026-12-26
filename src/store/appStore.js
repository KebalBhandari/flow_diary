import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import * as SecureStore from "expo-secure-store";
import { DEFAULT_CURRENCY } from "../config/constants";

const secureStorage = {
  getItem: async (name) => {
    try {
      const value = await SecureStore.getItemAsync(name);
      return value ? JSON.parse(value) : null;
    } catch (error) {
      console.error("Error reading from SecureStore:", error);
      return null;
    }
  },
  setItem: async (name, value) => {
    try {
      await SecureStore.setItemAsync(name, JSON.stringify(value));
    } catch (error) {
      console.error("Error writing to SecureStore:", error);
    }
  },
  removeItem: async (name) => {
    try {
      await SecureStore.deleteItemAsync(name);
    } catch (error) {
      console.error("Error removing from SecureStore:", error);
    }
  },
};

const useAppStore = create(
  persist(
    (set) => ({
      currency: DEFAULT_CURRENCY,
      isLoading: false,

      setCurrency: (currency) => {
        set({ currency });
      },

      setLoading: (loading) => {
        set({ isLoading: loading });
      },
    }),
    {
      name: "app-storage",
      storage: createJSONStorage(() => secureStorage),
    }
  )
);

export default useAppStore;
