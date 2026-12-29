import { ScrollView, StyleSheet, View } from "react-native";
import useTheme from "../store/themeStore";
import { useTwoColumns } from "../hooks/useLayout";
import { Column, Columns, Group, GroupLabel, Row, StackHeader } from "../components/ui";
import { FileHistory, isImport, isImportOrExport } from "../components/FileHistory";
import { ImportSourceRow } from "../components/ImportSourceRow";
import { canReadReceipts } from "../services/receiptService";
import { APP_COUNT, CSV_SOURCE, POPULAR_APPS } from "../utils/importSources";

const FILTERS = [
  { key: "import", label: "Imports", test: isImport },
  { key: "export", label: "Exports", test: (e) => !isImport(e) },
];

const ImportExportScreen = ({ navigation }) => {
  const { currentTheme: theme } = useTheme();
  const twoColumns = useTwoColumns();

  return (
    <View style={[styles.screen, { backgroundColor: theme.colors.background }]}>
      <StackHeader title="Import and export" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content}>
        <Columns>
          <Column>
            <GroupLabel style={{ marginTop: 8 }}>Export</GroupLabel>
            <Group>
              <Row
                icon="file-export-outline"
                tone="moss"
                label="Export my records"
                detail="Transactions, accounts and reports"
                value="PDF, CSV"
                onPress={() => navigation.navigate("ExportScreen")}
              />
            </Group>

            <GroupLabel>Import a file</GroupLabel>
            <Group footer={canReadReceipts ? "Receipts are read on your phone. Made for eSewa, Khalti and bank payment receipts." : undefined}>
              <ImportSourceRow source={CSV_SOURCE} navigation={navigation} />
              {canReadReceipts && (
                <Row
                  icon="receipt-text-outline"
                  tone="moss"
                  label="Payment receipt"
                  detail="Fills in one transaction for you"
                  value="Photo, PDF"
                  onPress={() => navigation.navigate("AddTransactionScreen", { scan: true })}
                />
              )}
            </Group>

            <GroupLabel>Import from another app</GroupLabel>
            <Group footer="Importing adds to what you have. You see what will be added before anything is saved.">
              {POPULAR_APPS.map((source) => (
                <ImportSourceRow key={source.id} source={source} navigation={navigation} />
              ))}
              <Row icon="magnify" label="View all" value={`${APP_COUNT} apps`} onPress={() => navigation.navigate("ImportSources")} />
            </Group>

            <GroupLabel>Have a Flow Diary backup?</GroupLabel>
            <Group>
              <Row
                icon="backup-restore"
                tone="amber"
                label="Backup and recovery"
                detail="Restore a backup made in Flow Diary"
                onPress={() => navigation.navigate("BackupRecovery")}
              />
            </Group>
          </Column>
          <Column>
            <FileHistory only={isImportOrExport} filters={FILTERS} empty="Imported and exported files show up here" first={twoColumns} />
          </Column>
        </Columns>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingTop: 8, paddingBottom: 48 },
});

export default ImportExportScreen;
