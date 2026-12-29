export const IMPORT_SOURCES = [
  {
    id: "csv",
    name: "Spreadsheet or Flow Diary CSV",
    icon: "file-delimited-outline",
    files: "CSV",
  },
  {
    id: "cashew",
    name: "Cashew",
    icon: "cash-multiple",
    files: "SQL, CSV",
    steps: ["In Cashew, open the settings and find Import & Export", "Tap Export Cashew Data File and save the .sql file", "Choose that file here"],
    best: "The data file is the better choice. Export CSV File works too, but it leaves out accounts without transactions.",
    brings: "Accounts, categories, income, expenses and transfers. Balance corrections go into the opening balance of a new account.",
    leaves: "Upcoming and unpaid transactions, budgets and goals",
  },
  {
    id: "bluecoins",
    name: "Bluecoins",
    icon: "alpha-b-circle-outline",
    files: "FYDB",
    steps: ["In Bluecoins, make a local backup", "Choose its .fydb file here"],
    brings: "Accounts, opening balances, categories, income, expenses and transfers",
    leaves: "Deleted transactions, reminders, budgets, labels and photos",
  },
  {
    id: "money-manager",
    name: "Money Manager (Realbyte)",
    icon: "notebook-outline",
    files: "MMBAK",
    steps: ["In Money Manager, open the backup settings and save a backup to your phone", "Choose its .mmbak file here"],
    best: "The Excel export is not read. Use the backup file.",
    brings: "Accounts, categories, income, expenses and transfers. Balance changes go into the opening balance of a new account.",
    leaves: "Deleted transactions, budgets, repeating entries and photos",
  },
  {
    id: "ivy-wallet",
    name: "Ivy Wallet",
    icon: "leaf",
    files: "ZIP, JSON, CSV",
    steps: ["In Ivy Wallet, open the settings", "Tap Backup data and save the .zip file", "Choose that file here"],
    best: "The backup is the better choice. Export to CSV works too, but it leaves out accounts without transactions.",
    brings: "Accounts, categories, income, expenses and transfers",
    leaves: "Planned payments, budgets, loans and tags",
  },
  {
    id: "wallet",
    name: "Wallet by BudgetBakers",
    icon: "wallet-outline",
    files: "CSV",
    steps: ["Sign in to Wallet on the web and open Records", "Export the records as CSV, not Excel", "Choose that file here"],
    csvOnly: true,
    leaves: "Labels, budgets and planned payments",
  },
  {
    id: "spendee",
    name: "Spendee",
    icon: "chart-donut",
    files: "CSV",
    steps: ["In Spendee, open More, then Export, and choose CSV", "Download the file from the email Spendee sends you", "Choose that file here"],
    csvOnly: true,
    leaves: "Labels, budgets and photos",
  },
  {
    id: "monefy",
    name: "Monefy",
    icon: "chart-pie",
    files: "CSV",
    steps: ["In Monefy, open the settings and tap Export to file", "Keep the character set on UTF-8 and the decimal separator on a point", "Choose that file here"],
    csvOnly: true,
    leaves: "Budgets and repeating entries",
  },
  {
    id: "1money",
    name: "1Money",
    icon: "numeric-1-circle-outline",
    files: "CSV",
    steps: ["In 1Money, export your data as a CSV file", "Choose that file here"],
    csvOnly: true,
    leaves: "Opening balances and budgets",
  },
];

export const CSV_SOURCE = IMPORT_SOURCES[0];
const APPS = IMPORT_SOURCES.slice(1);
const POPULAR = ["money-manager", "wallet", "monefy"];
export const POPULAR_APPS = POPULAR.map((id) => APPS.find((s) => s.id === id));
export const APP_COUNT = APPS.length;

export const searchApps = (query) => {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const sorted = [...POPULAR_APPS, ...APPS.filter((s) => !POPULAR.includes(s.id))];
  return sorted.filter((s) => words.every((w) => `${s.name} ${s.files}`.toLowerCase().includes(w)));
};

export const importSource = (id) => IMPORT_SOURCES.find((s) => s.id === id) || IMPORT_SOURCES[0];

const IMPORT_KIND = /^(.+)-import-(transactions|accounts)$/;

export const importedFrom = (kind) => {
  const [, id, what] = String(kind || "").match(IMPORT_KIND) || [];
  return id ? { name: id === "csv" ? null : importSource(id).name, what } : null;
};
