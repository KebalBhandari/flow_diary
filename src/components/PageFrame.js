import { View, StyleSheet } from "react-native";
import useTheme from "../store/themeStore";
import { PageCap, COLUMN_MAX, PAGE_MAX, SETTINGS_MAX } from "../hooks/useLayout";

const CAPS = {
  Main: null,
  Dashboard: null,
  Plan: PAGE_MAX,
  Accounts: PAGE_MAX,
  Transaction: PAGE_MAX,
  More: SETTINGS_MAX,
  SettingsScreen: SETTINGS_MAX,
  NotificationSettings: SETTINGS_MAX,
  ImportExport: SETTINGS_MAX,
  ImportSources: SETTINGS_MAX,
  BackupRecovery: SETTINGS_MAX,
  ExportScreen: SETTINGS_MAX,
  ImportScreen: SETTINGS_MAX,
  AutoBackup: SETTINGS_MAX,
  StorageScreen: SETTINGS_MAX,
  WidgetSettings: SETTINGS_MAX,
  ExchangeRatesScreen: SETTINGS_MAX,
  CategoryManagementScreen: SETTINGS_MAX,
  HelpSupport: SETTINGS_MAX,
  NotificationsScreen: SETTINGS_MAX,
  About: SETTINGS_MAX,
  ProfileScreen: SETTINGS_MAX,
  AccountDetailsScreen: SETTINGS_MAX,
  TransactionDetailsScreen: SETTINGS_MAX,
  PlannedPaymentDetailsScreen: SETTINGS_MAX,
  BudgetDetailScreen: SETTINGS_MAX,
  BalanceTrendDetailsScreen: SETTINGS_MAX,
  AnalyticsScreen: SETTINGS_MAX,
  BalanceSheetScreen: SETTINGS_MAX,
  BackupDetails: SETTINGS_MAX,
  AddTransactionScreen: SETTINGS_MAX,
  AddPlannedPaymentScreen: SETTINGS_MAX,
  CreateBudgetScreen: SETTINGS_MAX,
  CreateTemplateScreen: SETTINGS_MAX,
  TransactionTemplatesScreen: PAGE_MAX,
};

const PageFrame = ({ name, children }) => {
  const { currentTheme: theme } = useTheme();
  const cap = name in CAPS ? CAPS[name] : COLUMN_MAX;

  return (
    <PageCap.Provider value={cap}>
      <View style={[styles.outer, { backgroundColor: theme.colors.background }]}>
        <View style={[styles.page, cap != null && { maxWidth: cap }]}>{children}</View>
      </View>
    </PageCap.Provider>
  );
};

export const framePage = ({ route, children }) => <PageFrame name={route.name}>{children}</PageFrame>;

const styles = StyleSheet.create({
  outer: { flex: 1, alignItems: "center" },
  page: { flex: 1, width: "100%" },
});
