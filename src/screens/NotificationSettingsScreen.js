import { useEffect, useState } from "react";
import { AppState, Linking, ScrollView, StyleSheet, View } from "react-native";
import useTheme from "../store/themeStore";
import useAuthStore from "../store/authStore";
import { Group, GroupLabel, Row, StackHeader } from "../components/ui";
import { appAlert } from "../components/Dialog";
import { getPermissionStatus, requestPermission, syncDailyReminder } from "../services/notificationService";

const NotificationSettingsScreen = ({ navigation }) => {
  const { currentTheme: theme } = useTheme();
  const auth = useAuthStore();
  const [permission, setPermission] = useState("undetermined");
  const blocked = permission === "denied";

  useEffect(() => {
    const check = () => getPermissionStatus().then(setPermission).catch(() => {});
    check();
    const sub = AppState.addEventListener("change", (next) => next === "active" && check());
    return () => sub.remove();
  }, []);

  const ensurePermission = async () => {
    if (permission === "granted") return true;
    const granted = await requestPermission();
    setPermission(granted ? "granted" : "denied");
    if (!granted) {
      appAlert("Notifications are off", "Allow notifications for Flow Diary in your phone's settings to get reminders.", [
        { text: "Not now", style: "cancel" },
        { text: "Open settings", onPress: () => Linking.openSettings() },
      ]);
    }
    return granted;
  };

  const setNotify = async (key, on) => {
    if (on && !(await ensurePermission())) return;
    auth.setNotificationPrefs({ [key]: on });
    if (key === "notifyDailyReminder") syncDailyReminder(on);
  };

  return (
    <View style={[styles.screen, { backgroundColor: theme.colors.background }]}>
      <StackHeader title="Notifications" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <GroupLabel style={{ marginTop: 8 }}>Reminders</GroupLabel>
        <Group
          footer={
            blocked
              ? "Notifications are blocked for Flow Diary. Allow them in your phone's settings."
              : "Reminders are scheduled on this phone. Nothing is sent from a server."
          }
        >
          <Row
            icon="calendar-clock"
            tone="moss"
            label="Planned payments"
            detail="The day before and on the day, at 9:00"
            toggle={auth.notifyPayments && !blocked}
            onToggle={(on) => setNotify("notifyPayments", on)}
          />
          <Row
            icon="chart-donut"
            tone="moss"
            label="Budget limits"
            detail="At 75% and when a budget is over"
            toggle={auth.notifyBudgets && !blocked}
            onToggle={(on) => setNotify("notifyBudgets", on)}
          />
          <Row
            icon="pencil-outline"
            tone="moss"
            label="Daily reminder"
            detail="A nudge at 20:00 to log the day"
            toggle={auth.notifyDailyReminder && !blocked}
            onToggle={(on) => setNotify("notifyDailyReminder", on)}
          />
        </Group>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingTop: 8, paddingBottom: 48 },
});

export default NotificationSettingsScreen;
