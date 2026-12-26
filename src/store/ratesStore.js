import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { FALLBACK_RATES } from "../config/fallbackRates";

const RATES_URL = "https://api.exchangerate-api.com/v4/latest/USD";
const STALE_AFTER_MS = 12 * 60 * 60 * 1000;
const TIMEOUT_MS = 10000;

const combine = (fetched, overrides) => ({ ...FALLBACK_RATES, ...(fetched || {}), ...(overrides || {}) });

const useRatesStore = create(
  persist(
    (set, get) => ({
      fetchedRates: null,
      fetchedAt: null,
      overrides: {},
      effectiveRates: { ...FALLBACK_RATES },
      isOnline: true,
      status: "idle",
      error: null,

      setOnline: (isOnline) => set({ isOnline, status: isOnline ? get().status : "offline" }),

      isStale: () => {
        const at = get().fetchedAt;
        return !at || Date.now() - new Date(at).getTime() > STALE_AFTER_MS;
      },

      refresh: async ({ force = false } = {}) => {
        const { isOnline, status } = get();
        if (status === "loading") return { ok: false, reason: "busy" };
        if (!isOnline) {
          set({ status: "offline" });
          return { ok: false, reason: "offline" };
        }
        if (!force && !get().isStale()) return { ok: true, reason: "fresh" };

        set({ status: "loading", error: null });
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
        try {
          const response = await fetch(RATES_URL, { signal: controller.signal });
          if (!response.ok) throw new Error(`The rates service answered ${response.status}`);
          const data = await response.json();
          if (!data?.rates || typeof data.rates.USD !== "number") throw new Error("The rates service sent no rates");
          const fetchedAt = new Date().toISOString();
          set({
            fetchedRates: data.rates,
            fetchedAt,
            status: "ok",
            effectiveRates: combine(data.rates, get().overrides),
          });
          return { ok: true, reason: "updated" };
        } catch (err) {
          const message = err?.name === "AbortError" ? "The rates service took too long to answer" : err?.message;
          set({ status: "error", error: message || "Could not download rates" });
          return { ok: false, reason: "error", message };
        } finally {
          clearTimeout(timer);
        }
      },

      setOverride: (code, rate) => {
        const value = Number(rate);
        if (!code || !Number.isFinite(value) || value <= 0) return false;
        const overrides = { ...get().overrides, [code]: value };
        set({ overrides, effectiveRates: combine(get().fetchedRates, overrides) });
        return true;
      },

      clearOverride: (code) => {
        const overrides = { ...get().overrides };
        delete overrides[code];
        set({ overrides, effectiveRates: combine(get().fetchedRates, overrides) });
      },
    }),
    {
      name: "exchange-rates",
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (st) => ({ fetchedRates: st.fetchedRates, fetchedAt: st.fetchedAt, overrides: st.overrides }),
      merge: (persisted, current) => ({
        ...current,
        ...persisted,
        effectiveRates: combine(persisted?.fetchedRates, persisted?.overrides),
      }),
    },
  ),
);

export default useRatesStore;
