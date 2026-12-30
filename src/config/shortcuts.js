export const MAX_SHORTCUTS = 8;

export const SHORTCUTS = [
  { key: "transfer", icon: "swap-horizontal", label: "Transfer", screen: "AddTransactionScreen", params: { prefill: { type: "transfer" } } },
  { key: "analytics", icon: "finance", label: "Analytics", screen: "AnalyticsScreen" },
  { key: "budgets", icon: "chart-donut", label: "Budgets", screen: "Plan", params: { tab: "budgets" } },
  { key: "templates", icon: "lightning-bolt-outline", label: "Templates", screen: "TransactionTemplatesScreen" },
  { key: "accounts", icon: "bank-outline", label: "Accounts", screen: "Accounts" },
  { key: "balanceSheet", icon: "scale-balance", label: "Net worth", screen: "BalanceSheetScreen" },
  { key: "planned", icon: "calendar-clock", label: "Planned", screen: "Plan", params: { tab: "payments" } },
  { key: "income", icon: "arrow-bottom-left", label: "Income", screen: "AddTransactionScreen", params: { prefill: { type: "income" } } },
  { key: "categories", icon: "tag-multiple-outline", label: "Categories", screen: "CategoryManagementScreen" },
  { key: "rates", icon: "currency-usd", label: "Rates", screen: "ExchangeRatesScreen" },
  { key: "export", icon: "file-export-outline", label: "Export", screen: "ExportScreen" },
  { key: "backup", icon: "backup-restore", label: "Backup", screen: "BackupRecovery" },
];

export const DEFAULT_SHORTCUTS = ["transfer", "analytics", "budgets", "templates"];
