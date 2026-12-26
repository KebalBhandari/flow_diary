import * as SecureStore from "expo-secure-store";
import * as Crypto from "expo-crypto";
import SHA256 from "crypto-js/sha256";
import * as LocalAuthentication from "expo-local-authentication";
import { Platform } from "react-native";
import { PIN_LENGTH } from "../config/constants";
import { logActivity } from "./activityService";

const PIN_KEY = "flowdiary.pin";
const OPTS = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
const ROUNDS = 500;
const MAX_ATTEMPTS = 5;
// The wait after every 5 wrong tries grows, up to an hour.
const WAITS_MS = [30, 60, 300, 900, 3600].map((s) => s * 1000);
const TRIES_KEY = "flowdiary.pin.tries";

let tries = { failed: 0, until: 0 };

// Kept on the device, so closing the app does not give fresh tries.
const saveTries = async (next) => {
  tries = next;
  await SecureStore.setItemAsync(TRIES_KEY, JSON.stringify(next), OPTS);
};

const loadTries = async () => {
  const stored = await SecureStore.getItemAsync(TRIES_KEY, OPTS);
  if (!stored) return;
  try {
    const { failed, until } = JSON.parse(stored);
    if (failed >= tries.failed) tries = { failed, until };
  } catch {}
};

const clearTries = async () => {
  tries = { failed: 0, until: 0 };
  await SecureStore.deleteItemAsync(TRIES_KEY, OPTS).catch(() => {});
};

const waitFor = (failed) => WAITS_MS[Math.min(Math.floor(failed / MAX_ATTEMPTS), WAITS_MS.length) - 1] || 0;

const toHex = (bytes) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");

const hashPin = async (pin, salt, rounds = ROUNDS) => {
  let digest = `${salt}:${pin}`;
  for (let i = 0; i < rounds; i++) {
    // In JS on purpose: a native call per round made 500 trips and a noticeable wait. Same result.
    digest = SHA256(`${salt}${digest}`).toString();
    if (i % 125 === 124) await new Promise((resolve) => setTimeout(resolve, 0));
  }
  return digest;
};

// Constant-time comparison so timing does not reveal how many characters matched.
const safeEqual = (a, b) => {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
};

export const isValidPin = (pin) => /^\d+$/.test(pin) && pin.length === PIN_LENGTH;

export const hasPin = async () => !!(await SecureStore.getItemAsync(PIN_KEY, OPTS));

const readRecord = async () => {
  const stored = await SecureStore.getItemAsync(PIN_KEY, OPTS);
  if (!stored) return null;
  try {
    const record = JSON.parse(stored);
    return record?.salt && record?.hash ? record : null;
  } catch {
    return null;
  }
};

export const isCurrentPin = async (pin) => {
  const record = await readRecord();
  if (!record) return false;
  return safeEqual(await hashPin(pin, record.salt, record.rounds || ROUNDS), record.hash);
};

export class SamePinError extends Error {
  constructor() {
    super("The new PIN must be different from the current one");
    this.code = "SAME_PIN";
  }
}

export const setPin = async (pin, { mustDiffer = false } = {}) => {
  if (!isValidPin(pin)) throw new Error(`Use ${PIN_LENGTH} digits`);
  if (mustDiffer && (await isCurrentPin(pin))) throw new SamePinError();
  const salt = toHex(await Crypto.getRandomBytesAsync(16));
  const hash = await hashPin(pin, salt, ROUNDS);
  await SecureStore.setItemAsync(PIN_KEY, JSON.stringify({ salt, hash, rounds: ROUNDS, v: 2 }), OPTS);
  await clearTries();
};

export const removePin = async () => {
  await SecureStore.deleteItemAsync(PIN_KEY, OPTS);
  await clearTries();
};

// Never more than the current wait, in case the clock was turned back.
export const lockoutRemainingMs = () => Math.min(Math.max(0, tries.until - Date.now()), waitFor(tries.failed));

export const readLockout = async () => {
  await loadTries();
  return lockoutRemainingMs();
};

export const verifyPin = async (pin) => {
  const wait = await readLockout();
  if (wait > 0) return { ok: false, lockedForMs: wait, remaining: 0 };

  const stored = await SecureStore.getItemAsync(PIN_KEY, OPTS);
  if (!stored) return { ok: true };

  // Counted before the check, so closing the app halfway does not save a try.
  const failed = tries.failed + 1;
  const lockedForMs = failed % MAX_ATTEMPTS === 0 ? waitFor(failed) : 0;
  await saveTries({ failed, until: lockedForMs ? Date.now() + lockedForMs : 0 });

  const record = await readRecord();
  if (record && safeEqual(await hashPin(pin, record.salt, record.rounds || ROUNDS), record.hash)) {
    await clearTries();
    return { ok: true };
  }

  logActivity({
    kind: "security",
    action: "warn",
    title: "Wrong PIN entered",
    detail: lockedForMs ? `Locked for ${lockedForMs < 60000 ? "30 seconds" : lockedForMs === 60000 ? "1 minute" : `${lockedForMs / 60000} minutes`}` : null,
  });
  if (lockedForMs) return { ok: false, lockedForMs, remaining: 0 };
  return { ok: false, remaining: MAX_ATTEMPTS - (failed % MAX_ATTEMPTS) };
};

export const getBiometricSupport = async () => {
  try {
    const [hardware, enrolled, types] = await Promise.all([
      LocalAuthentication.hasHardwareAsync(),
      LocalAuthentication.isEnrolledAsync(),
      LocalAuthentication.supportedAuthenticationTypesAsync(),
    ]);
    let label = "Biometrics";
    if (types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) {
      label = Platform.OS === "ios" ? "Face ID" : "Face unlock";
    } else if (types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) {
      label = Platform.OS === "ios" ? "Touch ID" : "Fingerprint";
    }
    return { available: hardware && enrolled, label };
  } catch {
    return { available: false, label: "Biometrics" };
  }
};

export const authenticateWithBiometrics = async (promptMessage = "Unlock Flow Diary") => {
  try {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage,
      cancelLabel: "Use PIN",
      disableDeviceFallback: true,
    });
    if (result.success) await clearTries();
    return result.success;
  } catch {
    return false;
  }
};
