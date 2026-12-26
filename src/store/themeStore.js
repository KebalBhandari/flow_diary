import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Appearance } from "react-native";
import { themeFor } from "../config/theme";

export const THEME_MODES = ["system", "light", "dark"];

const systemIsDark = () => Appearance.getColorScheme() === "dark";
const resolve = (mode, systemDark) => (mode === "system" ? systemDark : mode === "dark");

const derive = (mode, systemDark) => {
  const isDark = resolve(mode, systemDark);
  return { mode, systemDark, isDarkMode: isDark, currentTheme: themeFor(isDark) };
};

const useTheme = create(
  persist(
    (set, get) => ({
      ...derive("system", systemIsDark()),

      setMode: (mode) => {
        if (!THEME_MODES.includes(mode)) return;
        set(derive(mode, get().systemDark));
      },

      setSystemScheme: (scheme) => set(derive(get().mode, scheme === "dark")),

      toggleTheme: () => set(derive(get().isDarkMode ? "light" : "dark", get().systemDark)),
      setTheme: (isDark) => set(derive(isDark ? "dark" : "light", get().systemDark)),
    }),
    {
      name: "theme-storage",
      version: 2,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ mode: state.mode }),
      // v1 stored { isDarkMode }; carry that choice over as an explicit mode.
      migrate: (persisted, version) => {
        if (version < 2 && persisted && typeof persisted.isDarkMode === "boolean") {
          return { mode: persisted.isDarkMode ? "dark" : "light" };
        }
        return persisted;
      },
      merge: (persisted, current) => ({
        ...current,
        ...derive(persisted?.mode || "system", systemIsDark()),
      }),
    },
  ),
);

Appearance.addChangeListener(({ colorScheme }) => {
  useTheme.getState().setSystemScheme(colorScheme);
});

export default useTheme;
