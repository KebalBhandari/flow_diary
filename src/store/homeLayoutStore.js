import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { DEFAULT_SHORTCUTS, MAX_SHORTCUTS, SHORTCUTS } from "../config/shortcuts";

export const HOME_SECTIONS = [
  { key: "alerts", label: "Alerts", icon: "bell-outline", side: "left" },
  { key: "accounts", label: "Accounts", icon: "bank-outline", side: "right" },
  { key: "cards", label: "Credit cards", icon: "credit-card-outline", side: "right" },
  { key: "week", label: "Last 7 days", icon: "chart-bar", side: "left" },
  { key: "recent", label: "Recent transactions", icon: "format-list-bulleted", side: "right" },
  { key: "netWorth", label: "Net worth", icon: "scale-balance", side: "left" },
  { key: "trend", label: "Balance trend", icon: "chart-line", side: "left" },
  { key: "convert", label: "Currency converter", icon: "swap-horizontal", side: "right" },
];

const DEFAULT_ORDER = HOME_SECTIONS.map((x) => x.key);
const SHORTCUT_ORDER = SHORTCUTS.map((x) => x.key);

const completeOrder = (saved, all = DEFAULT_ORDER) => {
  const order = Array.isArray(saved) ? saved.filter((k, i) => all.includes(k) && saved.indexOf(k) === i) : [];
  all.forEach((key, i) => {
    if (!order.includes(key)) order.splice(i, 0, key);
  });
  return order;
};

const validShortcuts = (saved) => (Array.isArray(saved) ? SHORTCUT_ORDER.filter((k) => saved.includes(k)).slice(0, MAX_SHORTCUTS) : DEFAULT_SHORTCUTS);

const useHomeLayout = create(
  persist(
    (set) => ({
      order: DEFAULT_ORDER,
      hidden: [],
      setOrder: (order) => set({ order: completeOrder(order) }),
      toggle: (key) => set((st) => ({ hidden: st.hidden.includes(key) ? st.hidden.filter((k) => k !== key) : [...st.hidden, key] })),
      reset: () => set({ order: DEFAULT_ORDER, hidden: [] }),
      shortcutOrder: SHORTCUT_ORDER,
      shortcuts: DEFAULT_SHORTCUTS,
      setShortcutOrder: (order) => set({ shortcutOrder: completeOrder(order, SHORTCUT_ORDER) }),
      toggleShortcut: (key) =>
        set(({ shortcuts }) => {
          if (shortcuts.includes(key)) return { shortcuts: shortcuts.filter((k) => k !== key) };
          return shortcuts.length < MAX_SHORTCUTS ? { shortcuts: [...shortcuts, key] } : {};
        }),
      resetShortcuts: () => set({ shortcutOrder: SHORTCUT_ORDER, shortcuts: DEFAULT_SHORTCUTS }),
    }),
    {
      name: "home-layout",
      storage: createJSONStorage(() => AsyncStorage),
      merge: (saved, current) => ({
        ...current,
        order: completeOrder(saved?.order),
        hidden: Array.isArray(saved?.hidden) ? saved.hidden : [],
        shortcutOrder: completeOrder(saved?.shortcutOrder, SHORTCUT_ORDER),
        shortcuts: validShortcuts(saved?.shortcuts),
      }),
    },
  ),
);

export default useHomeLayout;
