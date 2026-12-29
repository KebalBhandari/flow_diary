import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import useTheme from "../store/themeStore";
import { useTwoColumns } from "../hooks/useLayout";
import { Column, Columns, Group, GroupLabel, Row, StackHeader } from "../components/ui";
import { EXPORT_TYPES, useTransactionExport } from "../components/ExportDialog";
import { FilterDialog } from "../components/FilterDialog";
import { appAlert } from "../components/Dialog";
import { exportAccountsCsv } from "../services/exportService";
import { ALL_TIME, ANALYTICS_PERIODS } from "../utils/dateRange";

const FORMATS = {
  pdf: { title: "Export as PDF", applyLabel: "Export PDF", applyIcon: "file-pdf-box" },
  csv: { title: "Export as CSV", applyLabel: "Export CSV", applyIcon: "file-delimited-outline" },
};

const ExportScreen = ({ navigation }) => {
  const { currentTheme: theme } = useTheme();
  const twoColumns = useTwoColumns();
  const { busy: exporting, exportTransactions } = useTransactionExport();
  const [accountsBusy, setAccountsBusy] = useState(false);
  const [format, setFormat] = useState("pdf");
  const [choosing, setChoosing] = useState(false);
  const [type, setType] = useState("all");
  const [period, setPeriod] = useState(ALL_TIME);

  const busy = accountsBusy ? "accounts" : exporting ? format : null;

  const exportAccounts = async () => {
    setAccountsBusy(true);
    try {
      await exportAccountsCsv();
    } catch (error) {
      appAlert("Something went wrong", error?.message || "Please try again");
    } finally {
      setAccountsBusy(false);
    }
  };

  const choose = (next) => {
    setFormat(next);
    setChoosing(true);
  };

  const start = (nextType, nextPeriod) => {
    setType(nextType);
    setPeriod(nextPeriod);
    exportTransactions(nextType, nextPeriod, format);
  };

  return (
    <View style={[styles.screen, { backgroundColor: theme.colors.background }]}>
      <StackHeader title="Export" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content}>
        <Columns>
          <Column>
            <GroupLabel style={styles.firstLabel}>Transactions</GroupLabel>
            <Group footer="You choose the type and dates first. A PDF is for reading or printing. A CSV file opens in Excel, Google Sheets or Numbers, and can be imported again.">
              <Row
                icon="file-pdf-box"
                tone="moss"
                label="Transactions as PDF"
                value={busy === "pdf" ? "Preparing" : "PDF"}
                onPress={() => choose("pdf")}
                disabled={!!busy}
              />
              <Row
                icon="file-delimited-outline"
                tone="moss"
                label="Transactions as a spreadsheet"
                value={busy === "csv" ? "Preparing" : "CSV"}
                onPress={() => choose("csv")}
                disabled={!!busy}
              />
            </Group>
          </Column>
          <Column>
            <GroupLabel style={twoColumns && styles.firstLabel}>Accounts and reports</GroupLabel>
            <Group footer="Exported files are not encrypted. Anyone who has one can read it.">
              <Row
                icon="file-table-outline"
                tone="moss"
                label="Accounts as a spreadsheet"
                value={busy === "accounts" ? "Preparing" : "CSV"}
                onPress={exportAccounts}
                disabled={!!busy}
              />
              <Row
                icon="chart-box-outline"
                tone="moss"
                label="Spending report"
                detail="Choose dates in Analytics, then save it"
                value="PDF"
                onPress={() => navigation.navigate("AnalyticsScreen")}
                disabled={!!busy}
              />
            </Group>
          </Column>
        </Columns>
      </ScrollView>

      <FilterDialog
        visible={choosing}
        {...FORMATS[format]}
        types={EXPORT_TYPES}
        value={type}
        period={period}
        periods={ANALYTICS_PERIODS}
        onApply={start}
        onClose={() => setChoosing(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingTop: 8, paddingBottom: 48 },
  firstLabel: { marginTop: 8 },
});

export default ExportScreen;
