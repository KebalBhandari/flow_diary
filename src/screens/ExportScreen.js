import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import useTheme from "../store/themeStore";
import { useTwoColumns } from "../hooks/useLayout";
import { Column, Columns, Group, GroupLabel, Row, StackHeader } from "../components/ui";
import { FilterDialog } from "../components/FilterDialog";
import { appAlert } from "../components/Dialog";
import { saveStatus } from "../components/SaveDialog";
import {
  deliverTransactionsPdf,
  exportAccountsCsv,
  exportTransactionsCsv,
  findTransactions,
  makeTransactionsPdf,
} from "../services/exportService";
import { explainPdfError } from "../services/reportService";
import { ALL_TIME, ANALYTICS_PERIODS, formatRange, periodRange } from "../utils/dateRange";

const TYPES = [
  { key: "all", label: "All" },
  { key: "income", label: "Income" },
  { key: "expense", label: "Expenses" },
  { key: "transfer", label: "Transfers" },
];
const FORMATS = {
  pdf: { title: "Export as PDF", applyLabel: "Export PDF", applyIcon: "file-pdf-box" },
  csv: { title: "Export as CSV", applyLabel: "Export CSV", applyIcon: "file-delimited-outline" },
};

const describeFilter = (type, period) => {
  const range = periodRange(period);
  const dates = range ? formatRange(range) : "All time";
  return type === "all" ? dates : `${TYPES.find((t) => t.key === type).label} · ${dates}`;
};

const ExportScreen = ({ navigation }) => {
  const { currentTheme: theme } = useTheme();
  const twoColumns = useTwoColumns();
  const [busy, setBusy] = useState(null);
  const [format, setFormat] = useState("pdf");
  const [choosing, setChoosing] = useState(false);
  const [type, setType] = useState("all");
  const [period, setPeriod] = useState(ALL_TIME);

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

  const choose = (next) => {
    setFormat(next);
    setChoosing(true);
  };

  const exportPdf = async (rows, description) => {
    let file;
    saveStatus.begin({ icon: "file-pdf-box", title: "Generating your PDF" });
    try {
      file = await makeTransactionsPdf(rows, description);
      saveStatus.fail();
    } catch (error) {
      console.warn("Transactions PDF failed:", error);
      saveStatus.fail();
      const { title, message } = explainPdfError(error);
      appAlert(title, message);
      return;
    }
    await deliverTransactionsPdf(file, rows.length);
  };

  const exportTransactions = (nextType, nextPeriod) => {
    setType(nextType);
    setPeriod(nextPeriod);
    run(format, async () => {
      const rows = await findTransactions({ type: nextType, range: periodRange(nextPeriod) });
      if (!rows.length) return appAlert("Nothing to export", "No transactions match this type and these dates.");
      return format === "pdf" ? exportPdf(rows, describeFilter(nextType, nextPeriod)) : exportTransactionsCsv(rows);
    });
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
                onPress={() => run("accounts", exportAccountsCsv)}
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
        types={TYPES}
        value={type}
        period={period}
        periods={ANALYTICS_PERIODS}
        onApply={exportTransactions}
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
