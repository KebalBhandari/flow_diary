import { useCallback, useState } from "react";
import { ScrollView, StyleSheet, View, TouchableOpacity } from "react-native";
import { Text, Icon } from "react-native-paper";
import { type } from "../config/theme";
import { PAGE_EDGE } from "../components/SectionHeader";
import useBackupHistory from "../store/backupHistoryStore";
import useAutoBackup from "../store/autoBackupStore";
import { FREQUENCIES, keepManualCopy, listSavedBackups } from "../services/autoBackupService";
import { useFocusEffect } from "@react-navigation/native";
import useTheme from "../store/themeStore";
import { useTwoColumns, useTabletType } from "../hooks/useLayout";
import { Group, GroupLabel, Row, Column, Columns, StackHeader } from "../components/ui";
import { PasswordModal } from "../components/PasswordModal";
import {
  exportTransactionsCsv,
  exportAccountsCsv,
  exportBackup,
  pickBackupFile,
  restoreBackup,
} from "../services/exportService";
import { queryClient } from "../config/queryClient";
import { appAlert } from "../components/Dialog";

const HISTORY_META = {
  backup: { icon: "archive-arrow-down-outline", title: (e) => (e.locked ? "Locked backup" : "Backup") },
  "auto-backup": { icon: "calendar-sync-outline", title: (e) => (e.locked ? "Automatic backup, locked" : "Automatic backup") },
  restore: { icon: "archive-arrow-up-outline", title: () => "Restored" },
  "csv-transactions": { icon: "file-delimited-outline", title: () => "Transactions CSV" },
  "csv-accounts": { icon: "file-table-outline", title: () => "Accounts CSV" },
  "csv-import-transactions": { icon: "file-import-outline", title: () => "Imported transactions" },
  "csv-import-accounts": { icon: "file-import-outline", title: () => "Imported accounts" },
};

const plural = (n, one, many) => `${(n || 0).toLocaleString()} ${n === 1 ? one : many}`;

const historyDetail = (e) => {
  if (e.kind === "csv-transactions") return plural(e.rows, "row", "rows");
  if (e.kind === "csv-import-transactions") return plural(e.rows, "transaction", "transactions");
  if (e.kind === "csv-accounts" || e.kind === "csv-import-accounts") return plural(e.rows, "account", "accounts");
  const base = `${plural(e.transactions, "transaction", "transactions")}, ${plural(e.accounts, "account", "accounts")}`;
  if (e.kind === "restore" && e.backupFrom) {
    return `${base} · from ${new Date(e.backupFrom).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}`;
  }
  return base;
};

const formatWhen = (iso) => {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  const time = d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  if (d.toDateString() === today.toDateString()) return `Today, ${time}`;
  if (d.toDateString() === yesterday.toDateString()) return `Yesterday, ${time}`;
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: d.getFullYear() === today.getFullYear() ? undefined : "numeric" });
};

const ExportBackupScreen = ({ navigation }) => {
  const { currentTheme: theme } = useTheme();
  const twoColumns = useTwoColumns();
  const styles = useTabletType(baseStyles);
  const [busy, setBusy] = useState(null);
  const [modal, setModal] = useState(null);
  const [pendingBackup, setPendingBackup] = useState(null);
  const history = useBackupHistory((st) => st.entries);
  const clearHistory = useBackupHistory((st) => st.clear);
  const [filter, setFilter] = useState("all");
  const [showAll, setShowAll] = useState(false);
  const c = theme.colors;
  const filtered = history.filter((e) =>
    filter === "all" ? true : filter === "csv" ? e.kind.startsWith("csv") : filter === "backup" ? e.kind.endsWith("backup") : e.kind === filter,
  );
  const shown = showAll ? filtered : filtered.slice(0, 6);
  const lastBackup = history.find((e) => e.kind.endsWith("backup"));
  const auto = useAutoBackup();
  const [savedCount, setSavedCount] = useState(0);
  useFocusEffect(useCallback(() => setSavedCount(listSavedBackups().length), []));

  const confirmClearHistory = () =>
    appAlert("Clear history?", "Only this list is removed. Backup files you saved stay where they are.", [
      { text: "Cancel", style: "cancel" },
      { text: "Clear history", style: "destructive", onPress: clearHistory },
    ]);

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

  const startRestore = () =>
    run("restore", async () => {
      const envelope = await pickBackupFile();
      if (!envelope) return;
      setPendingBackup(envelope);
      if (envelope.encrypted) return setModal("restore");
      confirmRestore(envelope);
    });

  const confirmRestore = (envelope, password) => {
    const when = envelope.exportedAt ? new Date(envelope.exportedAt).toLocaleString() : "an unknown date";
    appAlert("Replace all records?", `Everything currently on this phone will be replaced with the backup from ${when}.`, [
      { text: "Cancel", style: "cancel", onPress: () => setPendingBackup(null) },
      {
        text: "Replace",
        style: "destructive",
        onPress: () =>
          run("restore", async () => {
            const counts = await restoreBackup(envelope, password);
            await queryClient.invalidateQueries();
            setPendingBackup(null);
            appAlert("Backup restored", `${counts.accounts || 0} accounts and ${counts.transactions || 0} transactions are back.`);
          }),
      },
    ]);
  };

  return (
    <View style={[styles.screen, { backgroundColor: theme.colors.background }]}>
      <StackHeader title="Export and backup" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content}>
        <Columns>
          <Column>
            <GroupLabel style={{ marginTop: 8 }}>Spreadsheet files</GroupLabel>
            <Group footer="CSV files open in Excel, Google Sheets, Numbers and any other spreadsheet app. Import reads the same files, and has samples to start from.">
              <Row
                icon="file-delimited-outline"
                tone="moss"
                label="Export transactions"
                value={busy === "csv" ? "Preparing" : "CSV"}
                onPress={() => run("csv", exportTransactionsCsv)}
                disabled={!!busy}
              />
              <Row
                icon="file-table-outline"
                tone="moss"
                label="Export accounts"
                value={busy === "accounts" ? "Preparing" : "CSV"}
                onPress={() => run("accounts", exportAccountsCsv)}
                disabled={!!busy}
              />
              <Row
                icon="file-import-outline"
                tone="moss"
                label="Import accounts or transactions"
                value="CSV"
                onPress={() => navigation.navigate("ImportScreen")}
                disabled={!!busy}
              />
            </Group>

            <GroupLabel>Backup</GroupLabel>
            <Group footer="A backup holds every record and setting. A copy of each one is kept on this phone, and the file you share can be restored on another phone. Restoring replaces what is on this phone now.">
              <Row
                icon="archive-arrow-down-outline"
                tone="moss"
                label="Back up everything"
                detail={lastBackup ? `Last backup ${formatWhen(lastBackup.at).toLowerCase()}` : "No backup yet"}
                value={busy === "backup" ? "Preparing" : "JSON"}
                onPress={() => setModal("backup")}
                disabled={!!busy}
              />
              <Row
                icon="calendar-sync-outline"
                tone="moss"
                label="Automatic backup"
                detail={auto.enabled ? `${FREQUENCIES[auto.frequency]?.label || "Weekly"}, kept on this phone` : "Off"}
                onPress={() => navigation.navigate("AutoBackup")}
              />
              <Row
                icon="format-list-bulleted"
                tone="moss"
                label="Saved backups"
                detail={savedCount ? `${savedCount} on this phone, ready to restore` : "None on this phone yet"}
                onPress={() => navigation.navigate("BackupList")}
              />
              <Row
                icon="archive-arrow-up-outline"
                tone="amber"
                label="Restore from a file"
                value={busy === "restore" ? "Restoring" : null}
                onPress={startRestore}
                disabled={!!busy}
              />
            </Group>
          </Column>
          <Column>
            <View style={[styles.historyHead, twoColumns && { marginTop: 8 }]}>
              <Text style={[styles.historyTitle, { color: c.onSurfaceVariant }]}>History</Text>
              {history.length > 0 && (
                <TouchableOpacity onPress={confirmClearHistory} style={styles.clearBtn} accessibilityRole="button" hitSlop={8}>
                  <Icon source="delete-sweep-outline" size={16} color={c.error} />
                  <Text style={[styles.clearText, { color: c.error }]}>Clear</Text>
                </TouchableOpacity>
              )}
            </View>

            {history.length > 0 && (
              <View style={styles.filters}>
                {[
                  { key: "all", label: "All" },
                  { key: "backup", label: "Backups" },
                  { key: "restore", label: "Restores" },
                  { key: "csv", label: "CSV" },
                ].map((f) => {
                  const active = filter === f.key;
                  return (
                    <TouchableOpacity
                      key={f.key}
                      onPress={() => setFilter(f.key)}
                      style={[
                        styles.chip,
                        { borderColor: active ? c.primary : c.outline, backgroundColor: active ? c.primaryContainer : "transparent" },
                      ]}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                    >
                      <Text style={[styles.chipText, { color: active ? c.primary : c.onSurfaceVariant }]}>{f.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            {filtered.length === 0 ? (
              <View style={[styles.empty, { backgroundColor: c.surface, borderColor: c.outline }]}>
                <Icon source="history" size={20} color={c.muted} />
                <Text style={[styles.emptyText, { color: c.onSurfaceVariant }]}>
                  {history.length === 0 ? "Backups, restores and CSV files show up here" : "Nothing of this kind yet"}
                </Text>
              </View>
            ) : (
              <Group>
                {shown.map((e) => {
                  const meta = HISTORY_META[e.kind] || HISTORY_META.backup;
                  return (
                    <Row
                      key={e.id}
                      icon={meta.icon}
                      tone={e.kind === "restore" ? "amber" : "neutral"}
                      label={meta.title(e)}
                      detail={historyDetail(e)}
                      value={formatWhen(e.at)}
                      chevron={false}
                    />
                  );
                })}
              </Group>
            )}

            {filtered.length > 6 && (
              <TouchableOpacity onPress={() => setShowAll((v) => !v)} style={styles.more} accessibilityRole="button">
                <Text style={[styles.moreText, { color: c.primary }]}>{showAll ? "Show less" : `Show all ${filtered.length}`}</Text>
                <Icon source={showAll ? "chevron-up" : "chevron-down"} size={18} color={c.primary} />
              </TouchableOpacity>
            )}
          </Column>
        </Columns>
      </ScrollView>

      <PasswordModal
        visible={modal === "backup"}
        title="Lock the backup?"
        message="With a password, the file is encrypted and only opens with it. Leave it empty for a plain file anyone with it can read."
        confirm
        allowEmpty
        submitLabel="Export"
        onCancel={() => setModal(null)}
        onSubmit={(password) => {
          setModal(null);
          run("backup", async () => {
            const uri = await exportBackup(password || null);
            if (!uri) return;
            keepManualCopy(uri, !!password);
            setSavedCount(listSavedBackups().length);
          });
        }}
      />

      <PasswordModal
        visible={modal === "restore"}
        title="Backup password"
        message="This backup is locked. Enter the password it was exported with."
        submitLabel="Unlock"
        onCancel={() => {
          setModal(null);
          setPendingBackup(null);
        }}
        onSubmit={(password) => {
          setModal(null);
          if (pendingBackup) confirmRestore(pendingBackup, password);
        }}
      />
    </View>
  );
};

const baseStyles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingTop: 8, paddingBottom: 48 },
  historyHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: PAGE_EDGE + 4,
    marginTop: 24,
    marginBottom: 8,
  },
  historyTitle: { fontFamily: type.uiMedium, fontSize: 13 },
  clearBtn: { flexDirection: "row", alignItems: "center", gap: 4 },
  clearText: { fontFamily: type.uiMedium, fontSize: 13 },
  filters: { flexDirection: "row", gap: 8, paddingHorizontal: PAGE_EDGE, marginBottom: 12 },
  chip: { paddingHorizontal: 12, height: 32, borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, justifyContent: "center" },
  chipText: { fontFamily: type.uiMedium, fontSize: 13 },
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
  more: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, paddingVertical: 12 },
  moreText: { fontFamily: type.uiMedium, fontSize: 14 },
});

export default ExportBackupScreen;
