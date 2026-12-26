import { AppState } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import useAuthStore from "../store/authStore";
import { isDialogOpen } from "../components/Dialog";
import { isSaveDialogOpen } from "../components/SaveDialog";
import { navigationRef } from "../navigation/navigationRef";

const KEY = "@storeReview";
const ASK_AFTER = 10;
const FIRST_LOOK_MS = 1800;
const LOOK_AGAIN_MS = 1000;
const LOOKS = 10;

const read = async () => {
  try {
    return JSON.parse(await AsyncStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
};

// Loaded when needed: a build made before this was added has no review module, and importing it
// at the top would stop the whole app from opening there.
const loadReview = () => {
  try {
    return require("expo-store-review");
  } catch {
    return null;
  }
};

const quiet = () =>
  AppState.currentState === "active" &&
  !useAuthStore.getState().isLocked &&
  !isDialogOpen() &&
  !isSaveDialogOpen() &&
  navigationRef.isReady() &&
  navigationRef.getCurrentRoute()?.name === "Dashboard";

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let waiting = false;

const ask = async () => {
  if (waiting) return;
  waiting = true;
  try {
    const review = loadReview();
    if (!review || !(await review.isAvailableAsync())) return;
    await pause(FIRST_LOOK_MS);
    for (let i = 0; i < LOOKS && !quiet(); i++) await pause(LOOK_AGAIN_MS);
    if (!quiet()) return;
    await review.requestReview();
    await AsyncStorage.setItem(KEY, JSON.stringify({ ...(await read()), asked: true }));
  } finally {
    waiting = false;
  }
};

export const countForReview = async () => {
  try {
    const state = await read();
    if (state.asked) return;
    const added = (state.added || 0) + 1;
    await AsyncStorage.setItem(KEY, JSON.stringify({ ...state, added }));
    if (added >= ASK_AFTER) await ask();
  } catch (e) {
    console.warn("Store review:", e?.message || e);
  }
};
