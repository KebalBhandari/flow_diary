import { useCallback, useState } from "react";
import { View, StyleSheet, ScrollView } from "react-native";
import { Text, Icon } from "react-native-paper";
import { useFocusEffect } from "@react-navigation/native";
import useTheme from "../store/themeStore";
import { useTabletType, useTwoColumns } from "../hooks/useLayout";
import { type } from "../config/theme";
import { PAGE_EDGE } from "../components/SectionHeader";
import { Column, Columns, StackHeader, Group, GroupLabel, Row, Button } from "../components/ui";
import { PasswordModal } from "../components/PasswordModal";
import { usePinCheck } from "../components/PinModal";
import { appAlert } from "../components/Dialog";
import { queryClient } from "../config/queryClient";
import { restoreBackup, inspectBackup } from "../services/exportService";
import { formatBytes } from "../services/storageService";
import {
  getAutoBackup,
  readAutoBackup,
  deleteAutoBackup,
  shareAutoBackup,
  getAutoBackupPassword,
  backupDate,
} from "../services/autoBackupService";

const CONTENTS = [
  { key: "transactions", label: "Transactions", icon: "swap-vertical" },
  { key: "accounts", label: "Accounts", icon: "bank-outline" },
  { key: "categories", label: "Categories", icon: "tag-multiple-outline" },
  { key: "budgets", label: "Budgets", icon: "chart-donut" },
  { key: "planned_payments", label: "Planned payments", icon: "calendar-clock-outline" },
  { key: "templates", label: "Templates", icon: "content-copy" },
];

const plural = (n, one, many) => `${(n || 0).toLocaleString()} ${n === 1 ? one : many}`;

const BackupDetailsScreen = ({ navigation, route }) => {
  const { currentTheme: theme } = useTheme();
  const c = theme.colors;
  const s = useTabletType(getStyles(theme));
  const twoColumns = useTwoColumns();
  const name = route.params?.name;

  const [backup, setBackup] = useState(null);
  const [envelope, setEnvelope] = useState(null);
  const [password, setPassword] = useState(null);
  const [info, setInfo] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(null);
  const [askPassword, setAskPassword] = useState(null);
  const { askPin, pinModal } = usePinCheck("Restoring replaces everything on this phone.");

  const load = useCallback(() => {
    let cancelled = false;
    (async () => {
      const b = getAutoBackup(name);
      if (!b) {
        setError("This backup is no longer on this phone.");
        return;
      }
      setBackup(b);
      try {
        const env = await readAutoBackup(b);
        if (cancelled) return;
        setEnvelope(env);
        const saved = env.encrypted ? await getAutoBackupPassword() : null;
        if (env.encrypted && !saved) return;
        if (saved) setBusy("open");
        const opened = await inspectBackup(env, saved);
        if (cancelled) return;
        if (opened) {
          setInfo(opened);
          setPassword(saved);
        }
      } catch (e) {
        if (!cancelled) setError(e?.message || "The file could not be read");
      } finally {
        if (!cancelled) setBusy(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [name]);
  useFocusEffect(load);

  const made = backup ? backupDate(backup) : null;
  const counts = info?.counts;

  const doRestore = (pw) =>
    appAlert(
      "Replace all records?",
      `Everything on this phone now is replaced with this backup${
        counts ? ` (${plural(counts.transactions, "transaction", "transactions")}, ${plural(counts.accounts, "account", "accounts")})` : ""
      }. Anything added after ${made ? made.toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "it was made"} is lost. This cannot be undone.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Replace",
          style: "destructive",
          onPress: async () => {
            setBusy("pin");
            try {
              if (!(await askPin())) return;
              setBusy("restore");
              const restored = await restoreBackup(envelope, pw);
              await queryClient.invalidateQueries();
              appAlert("Backup restored", `${restored.accounts || 0} accounts and ${restored.transactions || 0} transactions are back.`);
            } catch (e) {
              appAlert("Something went wrong", e?.message || "Please try again");
            } finally {
              setBusy(null);
            }
          },
        },
      ],
    );

  const startRestore = () => {
    if (!envelope) return;
    if (envelope.encrypted && !password) return setAskPassword("restore");
    doRestore(password);
  };

  const share = async () => {
    setBusy("share");
    try {
      await shareAutoBackup(backup);
    } catch (e) {
      appAlert("Something went wrong", e?.message || "Please try again");
    } finally {
      setBusy(null);
    }
  };

  const confirmDelete = () =>
    appAlert(
      "Delete this backup?",
      "It is removed from this phone. Copies you shared or saved to a folder are not affected.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            try {
              deleteAutoBackup(backup);
              navigation.goBack();
            } catch (e) {
              appAlert("Something went wrong", e?.message || "The backup could not be deleted");
            }
          },
        },
      ],
    );

  const onPassword = async (pw) => {
    const mode = askPassword;
    setAskPassword(null);
    setBusy("open");
    const opened = await inspectBackup(envelope, pw);
    setBusy(null);
    if (!opened) {
      appAlert("Wrong password", "That password does not open this backup.");
      return;
    }
    setPassword(pw);
    setInfo(opened);
    if (mode === "restore") doRestore(pw);
  };

  if (error) {
    return (
      <View style={s.screen}>
        <StackHeader title="Backup" onBack={() => navigation.goBack()} />
        <View style={[s.notice, { backgroundColor: c.warningContainer }]}>
          <Icon source="alert-outline" size={18} color={c.warning} />
          <Text style={[s.noticeText, { color: c.onSurface }]}>{error}</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={s.screen}>
      <StackHeader title="Backup" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        <Columns>
          <Column>
            <View style={s.hero}>
              <View style={[s.heroIcon, { backgroundColor: c.primaryContainer }]}>
                <Icon source={backup?.locked ? "archive-lock-outline" : "archive-outline"} size={28} color={c.primary} />
              </View>
              <Text style={s.heroDate}>
                {made ? made.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" }) : " "}
              </Text>
              <Text style={s.heroTime}>{made ? made.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }) : " "}</Text>
              <View style={s.chips}>
                <View style={s.chip}>
                  <Icon source={backup?.kind === "manual" ? "hand-back-right-outline" : "calendar-sync-outline"} size={14} color={c.onSurfaceVariant} />
                  <Text style={s.chipText}>{backup?.kind === "manual" ? "Manual" : "Automatic"}</Text>
                </View>
                <View style={s.chip}>
                  <Icon source={backup?.locked ? "lock-outline" : "lock-open-variant-outline"} size={14} color={c.onSurfaceVariant} />
                  <Text style={s.chipText}>{backup?.locked ? "Locked" : "Not locked"}</Text>
                </View>
                <View style={s.chip}>
                  <Text style={[s.chipText, { fontFamily: type.mono }]}>{backup ? formatBytes(backup.size) : ""}</Text>
                </View>
              </View>
            </View>

            <GroupLabel>What is inside</GroupLabel>
            {counts ? (
              <Group footer={info?.profile?.displayName ? `Profile: ${info.profile.displayName}, totals in ${info.profile.currency}` : undefined}>
                {CONTENTS.map((row) => (
                  <Row key={row.key} icon={row.icon} tone="neutral" label={row.label} value={(counts[row.key] || 0).toLocaleString()} />
                ))}
              </Group>
            ) : envelope?.encrypted && busy !== "open" ? (
              <View style={[s.locked, { backgroundColor: c.surface, borderColor: c.outline }]}>
                <Icon source="lock-outline" size={20} color={c.muted} />
                <Text style={[s.lockedText, { color: c.onSurfaceVariant }]}>
                  This backup was locked with a password that is no longer saved. Enter it to see what is inside.
                </Text>
                <Button label="Unlock" icon="lock-open-variant-outline" variant="secondary" onPress={() => setAskPassword("inspect")} style={s.unlockBtn} />
              </View>
            ) : (
              <Text style={[s.loading, { color: c.muted }]}>{envelope?.encrypted ? "Opening the locked backup" : "Reading the backup"}</Text>
            )}
          </Column>
          <Column>
            <GroupLabel style={twoColumns && { marginTop: 0 }}>Actions</GroupLabel>
            <Group footer="Restoring asks for confirmation and your PIN, if you use one, and replaces what is on this phone now. Make a new backup first if you might need today's records.">
              <Row
                icon="archive-arrow-up-outline"
                tone="amber"
                label="Restore this backup"
                value={busy === "restore" ? "Restoring" : null}
                onPress={startRestore}
                disabled={!!busy || !envelope}
              />
              <Row
                icon="share-variant-outline"
                tone="moss"
                label="Share or save a copy"
                value={busy === "share" ? "Opening" : null}
                onPress={share}
                disabled={!!busy || !backup}
              />
              <Row icon="delete-outline" label="Delete backup" danger onPress={confirmDelete} disabled={!!busy || !backup} chevron={false} />
            </Group>

            {!!backup && (
              <Text style={s.fileName} selectable>
                {backup.name}
              </Text>
            )}
          </Column>
        </Columns>
      </ScrollView>

      <PasswordModal
        visible={!!askPassword}
        title="Backup password"
        message="Enter the password this backup was locked with."
        submitLabel="Unlock"
        onCancel={() => setAskPassword(null)}
        onSubmit={onPassword}
      />
      {pinModal}
    </View>
  );
};

const getStyles = (theme) => {
  const c = theme.colors;
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.background },
    content: { paddingTop: 8, paddingBottom: 48 },
    hero: {
      alignItems: "center",
      marginHorizontal: PAGE_EDGE,
      paddingVertical: 24,
      paddingHorizontal: 16,
      borderRadius: 16,
      backgroundColor: c.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: c.outline,
    },
    heroIcon: { width: 56, height: 56, borderRadius: 18, alignItems: "center", justifyContent: "center" },
    heroDate: { fontFamily: type.uiSemiBold, fontSize: 18, lineHeight: 24, color: c.onSurface, marginTop: 16, textAlign: "center" },
    heroTime: { fontFamily: type.mono, fontSize: 13, color: c.onSurfaceVariant, marginTop: 4 },
    chips: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8, marginTop: 16 },
    chip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      height: 28,
      paddingHorizontal: 10,
      borderRadius: 10,
      backgroundColor: c.surfaceVariant,
    },
    chipText: { fontFamily: type.uiMedium, fontSize: 12, color: c.onSurfaceVariant },
    locked: {
      marginHorizontal: PAGE_EDGE,
      padding: 16,
      borderRadius: 16,
      borderWidth: StyleSheet.hairlineWidth,
      alignItems: "center",
      gap: 12,
    },
    lockedText: { fontFamily: type.ui, fontSize: 14, lineHeight: 20, textAlign: "center" },
    unlockBtn: { alignSelf: "stretch" },
    loading: { fontFamily: type.ui, fontSize: 14, paddingHorizontal: PAGE_EDGE + 4 },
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
    fileName: { fontFamily: type.mono, fontSize: 11, color: c.muted, textAlign: "center", marginTop: 24, paddingHorizontal: PAGE_EDGE },
  });
};

export default BackupDetailsScreen;
