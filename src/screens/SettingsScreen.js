import { useCallback, useEffect, useState } from "react";
import { ScrollView, StyleSheet, Linking, View } from "react-native";
import useTheme from "../store/themeStore";
import { useTwoColumns } from "../hooks/useLayout";
import useAuthStore from "../store/authStore";
import { Group, GroupLabel, Row, Column, Columns, StackHeader } from "../components/ui";
import { getBiometricSupport, authenticateWithBiometrics } from "../services/securityService";
import { turnOffAppLock } from "../services/lockService";
import { getPermissionStatus, requestPermission, syncDailyReminder } from "../services/notificationService";
import { eraseAllData } from "../services/resetService";
import { isDatabaseEncrypted } from "../services/db";
import { PAGE_EDGE } from "../components/SectionHeader";
import { appAlert } from "../components/Dialog";
import { AppearancePicker } from "../components/AppearancePicker";
import { AutoLockDialog, AUTO_LOCK_OPTIONS } from "../components/AutoLockDialog";
import { PinExpiryDialog } from "../components/PinExpiryDialog";
import { PIN_EXPIRY_OPTIONS, isPinExpired, pinExpiresAt } from "../utils/pinExpiry";
import { useFocusEffect } from "@react-navigation/native";
import useAutoBackup from "../store/autoBackupStore";
import { FREQUENCIES } from "../services/autoBackupService";


const SettingsScreen = ({ navigation }) => {
  const { currentTheme: theme, mode, setMode } = useTheme();
  const s = getStyles(theme);
  const twoColumns = useTwoColumns();
  const auth = useAuthStore();
  const autoBackup = useAutoBackup();
  const { userProfile, lockEnabled, biometricEnabled, autoLockSeconds } = auth;

  const [bio, setBio] = useState({ available: false, label: "Biometrics" });
  const [permission, setPermission] = useState("undetermined");
  const [busy, setBusy] = useState(null);

  useEffect(() => {
    getBiometricSupport().then(setBio);
  }, []);

  useFocusEffect(
    useCallback(() => {
      getPermissionStatus().then(setPermission).catch(() => {});
    }, []),
  );

  const run = async (key, fn) => {
    setBusy(key);
    try {
      await fn();
    } catch (error) {
      appAlert("Something went wrong", error?.message || "Please try again");
    } finally {
      setBusy(null);
    }
  };

  const confirmTurnOff = async () => {
    if (biometricEnabled && bio.available && (await authenticateWithBiometrics("Turn off app lock"))) {
      return run("lock", turnOffAppLock);
    }
    navigation.navigate("PinSetupScreen", { mode: "off" });
  };

  const toggleLock = (on) => {
    if (on) return navigation.navigate("PinSetupScreen", { mode: "create" });
    appAlert("Turn off app lock?", "Anyone holding this phone could open your diary.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Turn off",
        style: "destructive",
        onPress: confirmTurnOff,
      },
    ]);
  };

  const toggleBiometrics = async (on) => {
    if (!on) return auth.setBiometricEnabled(false);
    if (await authenticateWithBiometrics(`Turn on ${bio.label} for Flow Diary`)) {
      auth.setBiometricEnabled(true);
    }
  };

  const [autoLockOpen, setAutoLockOpen] = useState(false);
  const chooseAutoLock = () => setAutoLockOpen(true);

  const [expiryOpen, setExpiryOpen] = useState(false);
  const expiresAt = pinExpiresAt(auth);
  const expiryDetail = !expiresAt
    ? "Get a reminder to change it"
    : isPinExpired(auth)
      ? "Expired. Change your PIN"
      : `Next change ${expiresAt.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}`;

  const ensurePermission = async () => {
    if (permission === "granted") return true;
    const granted = await requestPermission();
    setPermission(granted ? "granted" : "denied");
    if (!granted) {
      appAlert(
        "Notifications are off",
        "Allow notifications for Flow Diary in your phone's settings to get reminders.",
        [
          { text: "Not now", style: "cancel" },
          { text: "Open settings", onPress: () => Linking.openSettings() },
        ],
      );
    }
    return granted;
  };

  const setNotify = async (key, on) => {
    if (on && !(await ensurePermission())) return;
    auth.setNotificationPrefs({ [key]: on });
    if (key === "notifyDailyReminder") syncDailyReminder(on);
  };

  const eraseEverything = () =>
    appAlert(
      "Erase all data?",
      "Every account, transaction, budget and setting on this phone is deleted, along with the encryption key. This cannot be undone. Automatic backups kept inside the app are deleted too. Export a backup first if you might need it.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Erase everything", style: "destructive", onPress: () => run("erase", eraseAllData) },
      ],
    );

  const notificationsBlocked = permission === "denied";
  const autoLockLabel = AUTO_LOCK_OPTIONS.find((o) => o.seconds === autoLockSeconds)?.label || "After 30 seconds";

  return (
    <View style={s.screen}>
      <StackHeader title="Settings" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        <Columns>
          <Column>
            <GroupLabel style={{ marginTop: 8 }}>Appearance</GroupLabel>
            <View style={s.appearance}>
              <AppearancePicker mode={mode} onChange={setMode} theme={theme} />
            </View>

            <GroupLabel>Currency</GroupLabel>
            <Group>
              <Row icon="cash" tone="moss" label="Main currency" value={userProfile?.currency || "USD"} onPress={() => navigation.navigate("ProfileScreen")} />
            </Group>

            <GroupLabel>Security</GroupLabel>
            <Group
              footer={
                isDatabaseEncrypted()
                  ? "Records are stored in an encrypted database. Its key is kept in the phone's secure hardware and never leaves this device."
                  : "This build cannot encrypt the database yet. Install the latest version of the app to turn encryption on."
              }
            >
              <Row icon="lock-outline" tone="moss" label="App lock" detail="Ask for a PIN when the app opens" toggle={lockEnabled} onToggle={toggleLock} />
              {lockEnabled && (
                <Row
                  icon={bio.label.includes("Face") ? "face-recognition" : "fingerprint"}
                  label={`Unlock with ${bio.label}`}
                  detail={bio.available ? null : "Not set up on this phone"}
                  toggle={biometricEnabled}
                  onToggle={toggleBiometrics}
                  disabled={!bio.available}
                />
              )}
              {lockEnabled && <Row icon="timer-outline" label="Auto-lock" value={autoLockLabel} onPress={chooseAutoLock} />}
              {lockEnabled && (
                <Row icon="dialpad" label="Change PIN" onPress={() => navigation.navigate("PinSetupScreen", { mode: "change" })} />
              )}
              {lockEnabled && (
                <Row
                  icon="lock-clock"
                  label="PIN expiry"
                  detail={expiryDetail}
                  value={PIN_EXPIRY_OPTIONS.find((o) => o.days === auth.pinExpiryDays)?.label || "Never"}
                  onPress={() => setExpiryOpen(true)}
                />
              )}
            </Group>
          </Column>
          <Column>
            <GroupLabel style={twoColumns && { marginTop: 8 }}>Notifications</GroupLabel>
            <Group
              footer={
                notificationsBlocked
                  ? "Notifications are blocked for Flow Diary. Allow them in your phone's settings."
                  : "Reminders are scheduled on this phone. Nothing is sent from a server."
              }
            >
              <Row
                icon="calendar-clock"
                label="Planned payments"
                detail="The day before and on the day, at 9:00"
                toggle={auth.notifyPayments && !notificationsBlocked}
                onToggle={(on) => setNotify("notifyPayments", on)}
              />
              <Row
                icon="chart-donut"
                label="Budget limits"
                detail="At 75% and when a budget is over"
                toggle={auth.notifyBudgets && !notificationsBlocked}
                onToggle={(on) => setNotify("notifyBudgets", on)}
              />
              <Row
                icon="pencil-outline"
                label="Daily reminder"
                detail="A nudge at 20:00 to log the day"
                toggle={auth.notifyDailyReminder && !notificationsBlocked}
                onToggle={(on) => setNotify("notifyDailyReminder", on)}
              />
              {notificationsBlocked && <Row icon="cog-outline" label="Open phone settings" onPress={() => Linking.openSettings()} />}
            </Group>

            <GroupLabel>Your data</GroupLabel>
            <Group>
              <Row icon="swap-vertical" label="Import and export" onPress={() => navigation.navigate("ImportExport")} />
              <Row icon="backup-restore" label="Backup and recovery" onPress={() => navigation.navigate("BackupRecovery")} />
              <Row icon="calendar-sync-outline" label="Automatic backup" detail={autoBackup.enabled ? FREQUENCIES[autoBackup.frequency]?.label : "Off"} onPress={() => navigation.navigate("AutoBackup")} />
            </Group>

            <GroupLabel>Start over</GroupLabel>
            <Group>
              <Row icon="delete-outline" label="Erase all data" detail="Deletes every record and the encryption key" danger onPress={eraseEverything} disabled={!!busy} />
            </Group>
          </Column>
        </Columns>

      </ScrollView>

      <AutoLockDialog
        visible={autoLockOpen}
        value={autoLockSeconds}
        onSave={(seconds) => auth.setAutoLockSeconds(seconds)}
        onClose={() => setAutoLockOpen(false)}
      />
      <PinExpiryDialog
        visible={expiryOpen}
        value={auth.pinExpiryDays}
        onSave={auth.setPinExpiryDays}
        onClose={() => setExpiryOpen(false)}
      />
    </View>
  );
};

const getStyles = (theme) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    content: {
      paddingTop: 8,
      paddingBottom: 48,
    },
    appearance: {
      marginHorizontal: PAGE_EDGE,
    },
  });

export default SettingsScreen;
