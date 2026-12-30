import { generateName } from "../utils/nameGenerator";
import { randomAvatar } from "../utils/avatars";
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { LOCAL_USER_ID } from "../services/db";
import { PIN_LENGTH } from "../config/constants";

const OPTS = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };

const secureStorage = {
  getItem: async (name) => {
    try {
      return await SecureStore.getItemAsync(name, OPTS);
    } catch (error) {
      console.error("Error reading profile:", error);
      return null;
    }
  },
  setItem: async (name, value) => {
    try {
      await SecureStore.setItemAsync(name, value, OPTS);
    } catch (error) {
      console.error("Error writing profile:", error);
    }
  },
  removeItem: async (name) => {
    try {
      await SecureStore.deleteItemAsync(name, OPTS);
    } catch {}
  },
};

export const LOCAL_USER = { uid: LOCAL_USER_ID };

// Some older screens read the currency from AsyncStorage "userData"; keep that mirror in step.
const mirrorUserData = (profile) => {
  if (!profile) return AsyncStorage.removeItem("userData");
  return AsyncStorage.setItem(
    "userData",
    JSON.stringify({
      uid: LOCAL_USER_ID,
      displayName: profile.displayName,
      currency: profile.currency,
      symbol: profile.symbol,
    }),
  );
};

const useAuthStore = create(
  persist(
    (set, get) => ({
      user: null,
      userProfile: null,
      isAuthenticated: false,
      isLoading: false,
      isInitializing: false,
      hasHydrated: false,

      lockEnabled: false,
      pinLength: PIN_LENGTH,
      biometricEnabled: false,
      autoLockSeconds: 30,
      pinExpiryDays: 0,
      pinChangedAt: null,
      pinExpiryAskedOn: null,
      isLocked: false,

      notifyPayments: true,
      notifyBudgets: true,
      notifyDailyReminder: false,

      storageMode: "local",
      isPremium: true,

      completeSetup: (profile) => {
        const userProfile = {
          uid: LOCAL_USER_ID,
          displayName: profile.displayName?.trim() || generateName(),
          currency: profile.currency || "USD",
          symbol: profile.symbol || "$",
          avatar: profile.avatar || randomAvatar(),
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          storageMode: "local",
        };
        mirrorUserData(userProfile);
        set({ user: LOCAL_USER, userProfile, isAuthenticated: true });
      },

      setUserProfile: (profile) => {
        if (profile && "displayName" in profile && !profile.displayName?.trim()) {
          profile = { ...profile, displayName: generateName() };
        }
        const userProfile = profile
          ? { ...get().userProfile, ...profile, uid: LOCAL_USER_ID, updatedAt: new Date().toISOString() }
          : null;
        mirrorUserData(userProfile);
        set({ userProfile });
      },

      setLockEnabled: (lockEnabled) => set({ lockEnabled, ...(lockEnabled ? {} : { biometricEnabled: false }) }),
      setPinLength: (pinLength) => set({ pinLength }),
      setBiometricEnabled: (biometricEnabled) => set({ biometricEnabled }),
      setAutoLockSeconds: (autoLockSeconds) => set({ autoLockSeconds }),
      setPinExpiryDays: (pinExpiryDays) =>
        set({ pinExpiryDays, pinChangedAt: get().pinChangedAt || new Date().toISOString(), pinExpiryAskedOn: null }),
      lock: () => {
        if (get().lockEnabled) set({ isLocked: true });
      },
      unlock: () => set({ isLocked: false }),

      setNotificationPrefs: (prefs) => set(prefs),

      setUser: () => {},
      setLoading: () => {},
      setError: () => {},
      setStorageMode: () => {},
      setIsPremium: () => {},
      initializeAuth: () => () => {},

      reset: async () => {
        await mirrorUserData(null);
        set({
          user: null,
          userProfile: null,
          isAuthenticated: false,
          lockEnabled: false,
          biometricEnabled: false,
          autoLockSeconds: 30,
          notifyPayments: true,
          notifyBudgets: true,
          notifyDailyReminder: false,
          pinExpiryDays: 0,
          pinChangedAt: null,
          pinExpiryAskedOn: null,
          isLocked: false,
        });
      },
      logout: async () => get().reset(),
    }),
    {
      name: "flowdiary-profile",
      storage: createJSONStorage(() => secureStorage),
      partialize: (state) => ({
        userProfile: state.userProfile,
        lockEnabled: state.lockEnabled,
        pinLength: state.pinLength,
        biometricEnabled: state.biometricEnabled,
        autoLockSeconds: state.autoLockSeconds,
        pinExpiryDays: state.pinExpiryDays,
        pinChangedAt: state.pinChangedAt,
        pinExpiryAskedOn: state.pinExpiryAskedOn,
        notifyPayments: state.notifyPayments,
        notifyBudgets: state.notifyBudgets,
        notifyDailyReminder: state.notifyDailyReminder,
      }),
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        const hasProfile = !!state.userProfile;
        if (hasProfile && !state.userProfile.displayName?.trim()) {
          state.userProfile = { ...state.userProfile, displayName: generateName() };
          useAuthStore.setState({ userProfile: state.userProfile });
        }
        if (hasProfile && !state.userProfile.avatar) {
          state.userProfile = { ...state.userProfile, avatar: randomAvatar() };
          useAuthStore.setState({ userProfile: state.userProfile });
        }
        useAuthStore.setState({
          hasHydrated: true,
          user: hasProfile ? LOCAL_USER : null,
          isAuthenticated: hasProfile,
          isLocked: hasProfile && state.lockEnabled,
        });
        if (hasProfile) mirrorUserData(state.userProfile);
      },
    },
  ),
);

export default useAuthStore;
