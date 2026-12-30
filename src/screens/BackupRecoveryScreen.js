import { useCallback, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import useBackupHistory from "../store/backupHistoryStore";
import useAutoBackup from "../store/autoBackupStore";
import { FREQUENCIES, keepManualCopy, listSavedBackups } from "../services/autoBackupService";
import { useFocusEffect } from "@react-navigation/native";
import useTheme from "../store/themeStore";
import { useTwoColumns } from "../hooks/useLayout";
import { FileHistory, formatWhen, isImportOrExport } from "../components/FileHistory";
import { Group, GroupLabel, Row, Column, Columns, StackHeader } from "../components/ui";
import { PasswordModal } from "../components/PasswordModal";
import { usePinCheck } from "../components/PinModal";
import {
  exportBackup,
  pickBackupFile,
  restoreBackup,
} from "../services/exportService";
import { queryClient } from "../config/queryClient";
import { appAlert } from "../components/Dialog";

const isBackup = (e) => !isImportOrExport(e);
const FILTERS = [
  { key: "backup", label: "Backups", test: (e) => e.kind.endsWith("backup") },
  { key: "restore", label: "Restores", test: (e) => e.kind === "restore" },
];

const BackupRecoveryScreen = ({ navigation }) => {
  const { currentTheme: theme } = useTheme();
  const twoColumns = useTwoColumns();
  const [busy, setBusy] = useState(null);
  const [modal, setModal] = useState(null);
  const [pendingBackup, setPendingBackup] = useState(null);
  const { askPin, pinModal } = usePinCheck("Restoring replaces everything on this phone.");
  const history = useBackupHistory((st) => st.entries);
  const lastBackup = history.find((e) => e.kind.endsWith("backup"));
  const auto = useAutoBackup();
  const [savedCount, setSavedCount] = useState(0);
  useFocusEffect(useCallback(() => setSavedCount(listSavedBackups().length), []));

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
          run("pin", async () => {
            if (!(await askPin())) return setPendingBackup(null);
            setBusy("restore");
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
      <StackHeader title="Backup and recovery" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content}>
        <Columns>
          <Column>
            <GroupLabel style={{ marginTop: 8 }}>Backup</GroupLabel>
            <Group footer="A backup holds every record and setting. A copy of each one is kept on this phone, and the file you share can be restored on another phone.">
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
            </Group>

            <GroupLabel>Recovery</GroupLabel>
            <Group footer="Restoring replaces what is on this phone now. To add records from another app and keep yours, use Import and export.">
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
              <Row icon="swap-vertical" tone="moss" label="Import and export" onPress={() => navigation.navigate("ImportExport")} />
            </Group>
          </Column>
          <Column>
            <FileHistory only={isBackup} filters={FILTERS} empty="Backups and restores show up here" first={twoColumns} />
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
      {pinModal}
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingTop: 8, paddingBottom: 48 },
});

export default BackupRecoveryScreen;
