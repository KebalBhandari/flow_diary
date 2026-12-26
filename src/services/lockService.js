import { removePin } from "./securityService";
import { notifySecurityChange } from "./notificationService";
import useAuthStore from "../store/authStore";

export const turnOffAppLock = async () => {
  await removePin();
  useAuthStore.getState().setLockEnabled(false);
  const when = new Date().toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
  notifySecurityChange("App lock is off", `Flow Diary opens without a PIN. Turned off ${when}. If this wasn't you, turn it on again in Settings.`);
};
