import useAuthStore from "../store/authStore";
import useThemeStore from "../store/themeStore";
import useAutoBackup from "../store/autoBackupStore";
import { PIN_EXPIRY_OPTIONS } from "../utils/pinExpiry";
import { logActivity } from "./activityService";

const onOff = (on) => (on ? "turned on" : "turned off");
const setting = (title, detail) => logActivity({ kind: "settings", action: "edit", title, detail, merge: true });
const security = (title, detail, action = "edit") => logActivity({ kind: "security", action, title, detail });

const REMINDERS = { notifyPayments: "Payment reminders", notifyBudgets: "Budget alerts", notifyDailyReminder: "Daily reminder" };
const THEMES = { system: "Same as the phone", light: "Light", dark: "Dark" };

const profileChanges = (now, before) => {
  const profile = (title, detail) => logActivity({ kind: "profile", action: "edit", title, detail, merge: true });
  if (now.displayName !== before.displayName) profile("Name changed", now.displayName);
  if (JSON.stringify(now.avatar) !== JSON.stringify(before.avatar)) profile("Profile picture changed");
  if (now.currency !== before.currency) profile("Main currency changed", `${before.currency} to ${now.currency}`);
};

const authChanges = (now, before) => {
  if (!useAuthStore.persist.hasHydrated() || !now.userProfile) return;
  if (!before.userProfile) {
    logActivity({ kind: "profile", action: "add", title: "Diary started", detail: now.userProfile.displayName });
    return;
  }
  if (now.userProfile !== before.userProfile) profileChanges(now.userProfile, before.userProfile);

  if (now.lockEnabled !== before.lockEnabled) security(`App lock ${onOff(now.lockEnabled)}`, null, now.lockEnabled ? "edit" : "warn");
  else if (now.lockEnabled) {
    if (now.pinChangedAt !== before.pinChangedAt && now.pinExpiryDays === before.pinExpiryDays) security("PIN changed");
    if (now.biometricEnabled !== before.biometricEnabled) security(`Biometric unlock ${onOff(now.biometricEnabled)}`);
    if (before.isLocked && !now.isLocked) security("Diary unlocked", null, "other");
  }
  if (now.autoLockSeconds !== before.autoLockSeconds) setting("Auto-lock time changed");
  if (now.pinExpiryDays !== before.pinExpiryDays) {
    setting("PIN expiry changed", PIN_EXPIRY_OPTIONS.find((o) => o.days === now.pinExpiryDays)?.label);
  }
  for (const [key, label] of Object.entries(REMINDERS)) {
    if (now[key] !== before[key]) setting(`${label} ${onOff(now[key])}`);
  }
};

export const startActivityWatcher = () => {
  globalThis.flowDiaryStopWatching?.();
  const stopAuth = useAuthStore.subscribe(authChanges);
  const stopTheme = useThemeStore.subscribe((now, before) => {
    if (useThemeStore.persist.hasHydrated() && now.mode !== before.mode) setting("Theme changed", THEMES[now.mode]);
  });
  const stopBackup = useAutoBackup.subscribe((now, before) => {
    if (!useAutoBackup.persist.hasHydrated()) return;
    if (now.enabled !== before.enabled) setting(`Automatic backup ${onOff(now.enabled)}`);
    else if (now.frequency !== before.frequency) setting("Automatic backup schedule changed", now.frequency[0].toUpperCase() + now.frequency.slice(1));
  });
  globalThis.flowDiaryStopWatching = () => [stopAuth, stopTheme, stopBackup].forEach((stop) => stop());
};
