import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import useWidgetStore from "./widgetStore";

// The widget task runs without the app open and cannot read the encrypted database,
// so the app leaves a small snapshot of what the widgets show and asks them to redraw.
export const SNAPSHOT_KEY = "widget-snapshot";
export const WIDGET_NAMES = ["Balance", "QuickAdd"];

export const readSnapshot = async () => {
  try {
    const raw = await AsyncStorage.getItem(SNAPSHOT_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

let last = "";

export const saveWidgetSnapshot = async (data) => {
  if (Platform.OS !== "android") return;
  const settings = useWidgetStore.getState();
  const snapshot = {
    ...data,
    settings: { showAmounts: settings.showAmounts, showMonth: settings.showMonth, theme: settings.theme },
    updatedAt: new Date().toISOString(),
  };
  const key = JSON.stringify({ ...snapshot, updatedAt: undefined });
  if (key === last) return;
  last = key;
  await AsyncStorage.setItem(SNAPSHOT_KEY, JSON.stringify(snapshot));
  await refreshWidgets(snapshot);
};

export const clearWidgets = async () => {
  last = "";
  await refreshWidgets(null);
};

export const reapplyWidgetSettings = async () => {
  const snap = await readSnapshot();
  if (!snap) return refreshWidgets(null);
  last = "";
  const { settings, updatedAt, ...data } = snap;
  return saveWidgetSnapshot(data);
};

export const refreshWidgets = async (snapshot) => {
  if (Platform.OS !== "android") return;
  try {
    const { requestWidgetUpdate } = require("react-native-android-widget");
    const { renderWidgetByName } = require("./renderWidget");
    const snap = snapshot === undefined ? await readSnapshot() : snapshot;
    await Promise.all(
      WIDGET_NAMES.map((widgetName) =>
        requestWidgetUpdate({ widgetName, renderWidget: (info) => renderWidgetByName(widgetName, snap, info) }),
      ),
    );
  } catch (e) {
  }
};
