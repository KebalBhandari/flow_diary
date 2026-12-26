import AsyncStorage from "@react-native-async-storage/async-storage";
import { deleteAllAutoBackups } from "./autoBackupService";
import { eraseDatabase } from "./db";
import { removePin } from "./securityService";
import { cancelAllNotifications } from "./notificationService";
import { deleteAllFiles } from "./storageService";
import { clearWidgets } from "../widgets/widgetData";
import { queryClient } from "../config/queryClient";
import useAuthStore from "../store/authStore";
import useDismissed from "../store/dismissedStore";

export const eraseAllData = async () => {
  await deleteAllAutoBackups();
  await cancelAllNotifications().catch(() => {});
  await eraseDatabase();
  await removePin();
  deleteAllFiles();
  useDismissed.getState().clear();
  const keys = await AsyncStorage.getAllKeys();
  await AsyncStorage.multiRemove(keys.filter((k) => k !== "theme-storage"));
  await clearWidgets();
  queryClient.clear();
  await useAuthStore.getState().reset();
};
