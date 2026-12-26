export const ACTIVITY_KINDS = {
  transaction: "swap-vertical",
  account: "wallet-outline",
  budget: "chart-donut",
  planned: "calendar-clock",
  category: "shape-outline",
  template: "file-document-outline",
  data: "database-outline",
  security: "shield-lock-outline",
  profile: "account-outline",
  settings: "cog-outline",
};

export const ACTIVITY_FILTERS = [
  { key: "all", label: "All" },
  { key: "transactions", label: "Transactions", kinds: ["transaction"] },
  { key: "accounts", label: "Accounts", kinds: ["account"] },
  { key: "plans", label: "Plans", kinds: ["budget", "planned"] },
  { key: "categories", label: "Categories", kinds: ["category", "template"] },
  { key: "data", label: "Backups", kinds: ["data"] },
  { key: "security", label: "Security", kinds: ["security"] },
  { key: "settings", label: "Settings", kinds: ["profile", "settings"] },
];

const plain = (v) => {
  if (v === null || v === undefined) return "";
  if (typeof v === "boolean") return v ? "1" : "0";
  if (typeof v === "object") return JSON.stringify(v);
  const text = String(v);
  return /^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(text) ? text.slice(0, 16) : text;
};

export const describeChanges = (before, updates, labels) => {
  const names = [];
  for (const [field, label] of Object.entries(labels)) {
    if (!(field in updates) || plain(before?.[field]) === plain(updates[field])) continue;
    if (!names.includes(label)) names.push(label);
  }
  if (!names.length) return null;
  return `Changed ${names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names[0]}`;
};

export const pageButtons = (page, pages) => {
  if (pages <= 5) return Array.from({ length: pages }, (_, i) => i + 1);
  if (page <= 3) return [1, 2, 3, "…", pages];
  if (page >= pages - 2) return [1, "…", pages - 2, pages - 1, pages];
  return [1, "…", page, "…", pages];
};
