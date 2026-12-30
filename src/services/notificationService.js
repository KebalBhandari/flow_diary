import * as Notifications from "expo-notifications";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import { formatFullCurrency, getCurrencySymbol } from "../utils/formatters";

const CHANNEL_ID = "reminders";
const PAYMENT_PREFIX = "payment:";
const DAILY_ID = "daily-reminder";
const BUDGET_STATE_KEY = "@notified_budgets";
const MAX_SCHEDULED_PAYMENTS = 40; // iOS keeps at most 64 pending notifications per app
const REMIND_HOUR = 9;

let configured = false;

export const configureNotifications = async () => {
  if (configured) return;
  configured = true;

  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: "Reminders",
      description: "Upcoming planned payments, budget limits and the daily log reminder",
      importance: Notifications.AndroidImportance.DEFAULT,
      lightColor: "#3F6B4C",
    });
  }
};

export const getPermissionStatus = async () => (await Notifications.getPermissionsAsync()).status;

export const requestPermission = async () => {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const next = await Notifications.requestPermissionsAsync();
  return next.granted;
};

const atHour = (date, hour) => {
  const d = new Date(date);
  d.setHours(hour, 0, 0, 0);
  return d;
};

const schedule = (identifier, content, date) =>
  Notifications.scheduleNotificationAsync({
    identifier,
    content: { ...content, sound: false },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: CHANNEL_ID },
  });

const cancelWithPrefix = async (prefix) => {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((n) => n.identifier.startsWith(prefix))
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );
};

const money = (v, c) => formatFullCurrency(Number(v) || 0, c, getCurrencySymbol(c));

const paymentAmount = (p) =>
  `${p.type === "income" ? "+" : "-"}${formatFullCurrency(p.amount, p.currency, p.symbol || getCurrencySymbol(p.currency))}`;

export const syncPaymentReminders = async (payments = [], enabled = true) => {
  await cancelWithPrefix(PAYMENT_PREFIX);
  if (!enabled || !(await Notifications.getPermissionsAsync()).granted) return;

  const now = Date.now();
  const upcoming = payments
    .filter((p) => p?.date && p.active !== false && (!p.endDate || new Date(p.endDate) >= new Date(p.date)))
    .map((p) => ({ ...p, due: atHour(p.date, REMIND_HOUR) }))
    .filter((p) => p.due.getTime() > now)
    .sort((a, b) => a.due - b.due)
    .slice(0, MAX_SCHEDULED_PAYMENTS / 2);

  for (const p of upcoming) {
    const data = { screen: "PlannedPaymentDetailsScreen", params: { paymentId: p.id } };
    const dayBefore = new Date(p.due);
    dayBefore.setDate(dayBefore.getDate() - 1);

    if (dayBefore.getTime() > now) {
      await schedule(
        `${PAYMENT_PREFIX}${p.id}:before`,
        { title: `${p.name} is due tomorrow`, body: paymentAmount(p), data },
        dayBefore,
      );
    }
    await schedule(
      `${PAYMENT_PREFIX}${p.id}:due`,
      { title: `${p.name} is due today`, body: paymentAmount(p), data },
      p.due,
    );
  }
};

export const checkBudgetAlerts = async (budgets = [], enabled = true) => {
  if (!enabled || !(await Notifications.getPermissionsAsync()).granted) return;

  let state = {};
  try {
    state = JSON.parse((await AsyncStorage.getItem(BUDGET_STATE_KEY)) || "{}");
  } catch {}

  let changed = false;
  for (const b of budgets) {
    if (!b?.id || b.active === false) continue;
    const limit = Number(b.allocatedAmount) || 0;
    if (limit <= 0) continue;
    const ratio = (Number(b.spentAmount) || 0) / limit;

    let level = 0;
    if (ratio >= 1 && b.enableOverspendAlert !== false && b.enableOverspendAlert !== 0) level = 100;
    else if (ratio >= 0.75 && b.enable75PercentAlert !== false && b.enable75PercentAlert !== 0) level = 75;
    if (!level) continue;

    const period = b.periodEnd || b.periodStart || "current";
    const seen = state[b.id];
    if (seen && seen.period === period && seen.level >= level) continue;

    await Notifications.scheduleNotificationAsync({
      identifier: `budget:${b.id}:${period}:${level}`,
      content: {
        title: level === 100 ? `${b.name} is over budget` : `${b.name} is at ${Math.round(ratio * 100)}%`,
        body:
          level === 100
            ? `Spent ${money(b.spentAmount, b.currency)} of ${money(limit, b.currency)}`
            : `${money(Math.max(limit - b.spentAmount, 0), b.currency)} left this period`,
        data: { screen: "BudgetDetailScreen", params: { budget: b } },
      },
      trigger: Platform.OS === "android" ? { channelId: CHANNEL_ID } : null,
    });
    state[b.id] = { level, period };
    changed = true;
  }

  if (changed) await AsyncStorage.setItem(BUDGET_STATE_KEY, JSON.stringify(state));
};

export const syncDailyReminder = async (enabled) => {
  await Notifications.cancelScheduledNotificationAsync(DAILY_ID).catch(() => {});
  if (!enabled || !(await Notifications.getPermissionsAsync()).granted) return;
  await Notifications.scheduleNotificationAsync({
    identifier: DAILY_ID,
    content: {
      title: "Anything to log today?",
      body: "Add today's spending while you remember it",
      data: { screen: "AddTransactionScreen" },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: 20,
      minute: 0,
      channelId: CHANNEL_ID,
    },
  });
};

export const cancelAllNotifications = async () => {
  await Notifications.cancelAllScheduledNotificationsAsync();
  await AsyncStorage.removeItem(BUDGET_STATE_KEY);
};

export const addNotificationTapListener = (onOpen) => {
  const sub = Notifications.addNotificationResponseReceivedListener((response) => {
    const data = response?.notification?.request?.content?.data;
    if (data?.screen) onOpen(data.screen, data.params);
  });
  return () => sub.remove();
};

const SECURITY_CHANNEL_ID = "security";

export const notifySecurityChange = async (title, body) => {
  try {
    if (!(await Notifications.getPermissionsAsync()).granted) return false;
    await configureNotifications();
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync(SECURITY_CHANNEL_ID, {
        name: "Security",
        description: "Changes to the app lock, such as a new PIN",
        importance: Notifications.AndroidImportance.HIGH,
        lightColor: "#3F6B4C",
      });
    }
    await Notifications.scheduleNotificationAsync({
      content: { title, body, sound: false },
      trigger: Platform.OS === "android" ? { channelId: SECURITY_CHANNEL_ID } : null,
    });
    return true;
  } catch {
    return false;
  }
};
