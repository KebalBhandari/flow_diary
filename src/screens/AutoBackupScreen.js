import { useCallback, useState } from "react";
import { View, StyleSheet, ScrollView, Platform } from "react-native";
import { Text, Icon } from "react-native-paper";
import { useFocusEffect } from "@react-navigation/native";
import useTheme from "../store/themeStore";
import { useTwoColumns, useTabletType } from "../hooks/useLayout";
import useAutoBackup from "../store/autoBackupStore";
import { type } from "../config/theme";
import { PAGE_EDGE } from "../components/SectionHeader";
import { Column, Columns, StackHeader, Group, GroupLabel, Row, Segmented, Button } from "../components/ui";
import { PasswordModal } from "../components/PasswordModal";
import { appAlert } from "../components/Dialog";
import { formatBytes } from "../services/storageService";
import {
  FREQUENCIES,
  nextBackupAt,
  runAutoBackup,
  listAutoBackups,
  backupDate,
  setAutoBackupPassword,
  pickBackupFolder,
  forgetBackupFolder,
} from "../services/autoBackupService";

const KEEP_OPTIONS = [3, 5, 10];

const sameDay = (a, b) => a.toDateString() === b.toDateString();

const formatWhen = (date) => {
  const d = new Date(date);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  const tomorrow = new Date();
  tomorrow.setDate(today.getDate() + 1);
  const time = d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  if (sameDay(d, today)) return `Today, ${time}`;
  if (sameDay(d, yesterday)) return `Yesterday, ${time}`;
  if (sameDay(d, tomorrow)) return "Tomorrow";
  return d.toLocaleDateString(undefined, {
    weekday: Math.abs(d - today) < 7 * 864e5 ? "short" : undefined,
    month: "short",
    day: "numeric",
    year: d.getFullYear() === today.getFullYear() ? undefined : "numeric",
  });
};

const AutoBackupScreen = ({ navigation }) => {
  const { currentTheme: theme } = useTheme();
  const c = theme.colors;
  const s = useTabletType(getStyles(theme));
  const twoColumns = useTwoColumns();
  const settings = useAutoBackup();
  const update = settings.set;
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(null);
  const [modal, setModal] = useState(null);

  const refresh = useCallback(() => setFiles(listAutoBackups()), []);
  useFocusEffect(refresh);

  const run = async (key, fn) => {
    setBusy(key);
    try {
      await fn();
    } catch (error) {
      appAlert("Something went wrong", error?.message || "Please try again");
    } finally {
      setBusy(null);
      refresh();
    }
  };

  const backUpNow = () =>
    run("now", async () => {
      const res = await runAutoBackup();
      if (res?.folderError) appAlert("Saved on this phone only", res.folderError);
    });

  const toggleEnabled = (on) => {
    update({ enabled: on, lastError: null });
    if (on && !settings.lastRunAt) backUpNow();
  };

  const toggleLock = (on) => {
    if (on) return setModal("lock");
    appAlert(
      "Stop locking backups?",
      "New automatic backups will be plain files that anyone with the file can read. Backups already saved keep their password.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Stop locking", style: "destructive", onPress: () => run("lock", () => setAutoBackupPassword(null)) },
      ],
    );
  };

  const chooseFolder = () =>
    run("folder", async () => {
      const uri = await pickBackupFolder();
      if (uri && settings.enabled) await runAutoBackup();
    });

  const next = nextBackupAt(settings);
  const due = next && next.getTime() <= Date.now();
  const status = !settings.enabled
    ? "Off"
    : busy === "now"
      ? "Backing up"
      : due
        ? "Due now"
        : `Next ${formatWhen(next).toLowerCase().replace(/^(mon|tue|wed|thu|fri|sat|sun)/, (d) => d[0].toUpperCase() + d.slice(1))}`;

  return (
    <View style={s.screen}>
      <StackHeader title="Automatic backup" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        <Columns>
          <Column>
            <View style={s.hero}>
              <View style={[s.heroIcon, { backgroundColor: settings.enabled ? c.primaryContainer : c.surfaceVariant }]}>
                <Icon source={settings.enabled ? "backup-restore" : "archive-off-outline"} size={24} color={settings.enabled ? c.primary : c.onSurfaceVariant} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.heroTitle}>{status}</Text>
                <Text style={s.heroDetail}>
                  {settings.lastRunAt ? `Last backup ${formatWhen(settings.lastRunAt).toLowerCase()}` : "No automatic backup yet"}
                  {settings.enabled ? ` · ${FREQUENCIES[settings.frequency]?.label.toLowerCase()}` : ""}
                </Text>
              </View>
            </View>

            {!!settings.lastError && settings.enabled && (
              <View style={[s.notice, { backgroundColor: c.warningContainer }]}>
                <Icon source="alert-outline" size={18} color={c.warning} />
                <Text style={[s.noticeText, { color: c.onSurface }]}>{settings.lastError}</Text>
              </View>
            )}

            <Group
              style={{ marginTop: 16 }}
              footer="Backups are made when you open the app and one is due. Nothing leaves your phone."
            >
              <Row
                icon="calendar-sync-outline"
                tone="moss"
                label="Back up automatically"
                toggle={settings.enabled}
                onToggle={toggleEnabled}
              />
            </Group>

            {settings.enabled && (
              <>
                <GroupLabel>How often</GroupLabel>
                <View style={s.segmentWrap}>
                  <Segmented
                    value={settings.frequency}
                    onChange={(v) => update({ frequency: v })}
                    options={Object.entries(FREQUENCIES).map(([value, f]) => ({ value, label: f.label }))}
                  />
                </View>

                <GroupLabel>Keep the latest</GroupLabel>
                <View style={s.segmentWrap}>
                  <Segmented
                    value={settings.keep}
                    onChange={(v) => update({ keep: v })}
                    options={KEEP_OPTIONS.map((n) => ({ value: n, label: `${n} backups` }))}
                  />
                  <Text style={s.hint}>Older automatic backups are removed when a new one is made</Text>
                </View>

                <GroupLabel>Protection</GroupLabel>
                <Group
                  footer={
                    settings.locked
                      ? "The password is kept in this phone's secure storage, so restoring here does not ask for it. On another phone you will need it."
                      : "Without a password, anyone who gets a backup file can read it."
                  }
                >
                  <Row
                    icon="lock-outline"
                    tone="moss"
                    label="Lock with a password"
                    toggle={settings.locked}
                    onToggle={toggleLock}
                    disabled={busy === "lock"}
                  />
                  {settings.locked && <Row icon="key-outline" label="Change password" onPress={() => setModal("lock")} />}
                </Group>

                {Platform.OS === "android" && (
                  <>
                    <GroupLabel>Copy outside the app</GroupLabel>
                    <Group footer="Backups inside the app are removed if the app is uninstalled. A folder such as Documents keeps a copy.">
                      <Row
                        icon="folder-outline"
                        tone="moss"
                        label={settings.folderUri ? "Folder" : "Also save to a folder"}
                        detail={settings.folderUri ? settings.folderName : "Only inside the app now"}
                        value={busy === "folder" ? "Saving" : settings.folderUri ? "Change" : null}
                        onPress={chooseFolder}
                        disabled={!!busy}
                      />
                      {!!settings.folderUri && (
                        <Row icon="folder-remove-outline" label="Stop copying to this folder" chevron={false} onPress={forgetBackupFolder} />
                      )}
                    </Group>
                  </>
                )}

                <View style={s.buttonWrap}>
                  <Button label="Back up now" icon="backup-restore" onPress={backUpNow} loading={busy === "now"} disabled={!!busy && busy !== "now"} />
                </View>
              </>
            )}
          </Column>
          <Column>
            <GroupLabel style={twoColumns && { marginTop: 8 }}>Latest automatic backups</GroupLabel>
            {files.length === 0 ? (
              <View style={[s.empty, { backgroundColor: c.surface, borderColor: c.outline }]}>
                <Icon source="archive-outline" size={20} color={c.muted} />
                <Text style={[s.emptyText, { color: c.onSurfaceVariant }]}>Automatic backups appear here once one is made</Text>
              </View>
            ) : (
              <Group>
                {files.slice(0, 3).map((f) => (
                  <Row
                    key={f.name}
                    icon={f.locked ? "archive-lock-outline" : "archive-outline"}
                    tone="neutral"
                    label={formatWhen(backupDate(f) || Date.now())}
                    detail={f.locked ? "Locked" : "Not locked"}
                    value={formatBytes(f.size)}
                    onPress={() => navigation.navigate("BackupDetails", { name: f.name })}
                    disabled={!!busy}
                  />
                ))}
              </Group>
            )}
            <Group style={{ marginTop: 12 }}>
              <Row
                icon="format-list-bulleted"
                tone="moss"
                label="All saved backups"
                detail="Automatic and manual, with details"
                onPress={() => navigation.navigate("BackupList")}
              />
            </Group>
          </Column>
        </Columns>
      </ScrollView>

      <PasswordModal
        visible={modal === "lock"}
        title={settings.locked ? "New backup password" : "Lock automatic backups"}
        message="Use at least 8 characters. Keep it somewhere safe: a locked backup cannot be opened without it on another phone."
        confirm
        submitLabel="Save"
        onCancel={() => setModal(null)}
        onSubmit={(password) => {
          setModal(null);
          run("lock", () => setAutoBackupPassword(password));
        }}
      />

    </View>
  );
};

const getStyles = (theme) => {
  const c = theme.colors;
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.background },
    content: { paddingTop: 8, paddingBottom: 48 },
    hero: {
      flexDirection: "row",
      alignItems: "center",
      gap: 16,
      marginHorizontal: PAGE_EDGE,
      padding: 16,
      borderRadius: 16,
      backgroundColor: c.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: c.outline,
    },
    heroIcon: { width: 48, height: 48, borderRadius: 16, alignItems: "center", justifyContent: "center" },
    heroTitle: { fontFamily: type.uiSemiBold, fontSize: 18, lineHeight: 24, color: c.onSurface },
    heroDetail: { fontFamily: type.ui, fontSize: 13, lineHeight: 18, color: c.onSurfaceVariant, marginTop: 2 },
    notice: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      marginHorizontal: PAGE_EDGE,
      marginTop: 12,
      padding: 12,
      borderRadius: 12,
    },
    noticeText: { flex: 1, fontFamily: type.ui, fontSize: 13, lineHeight: 18 },
    segmentWrap: { paddingHorizontal: PAGE_EDGE },
    hint: { fontFamily: type.ui, fontSize: 12, lineHeight: 16, color: c.muted, marginTop: 8, paddingHorizontal: 4 },
    buttonWrap: { paddingHorizontal: PAGE_EDGE, marginTop: 24 },
    empty: {
      marginHorizontal: PAGE_EDGE,
      padding: 16,
      borderRadius: 16,
      borderWidth: StyleSheet.hairlineWidth,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    emptyText: { flex: 1, fontFamily: type.ui, fontSize: 14, lineHeight: 20 },
  });
};

export default AutoBackupScreen;
