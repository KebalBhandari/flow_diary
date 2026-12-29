import { cleanCell, localDay, norm, readTable } from "./csvFormat";

const MAX_TRANSACTIONS = 50000;
const TRANSFER = "Transfer";

export const text = (v) => String(v ?? "").replace(/\s+/g, " ").trim();
export const code = (v) => text(v).toUpperCase();
export const joinText = (...parts) => [...new Set(parts.map(text).filter(Boolean))].join(" · ");
export const plainAmount = (n) => String(Number(Math.abs(n).toFixed(6)));
export const addMoney = (a, b) => Math.round((a + b) * 1e6) / 1e6;

export const checkCount = (rows) => {
  if (rows.length > MAX_TRANSACTIONS) {
    throw new Error(`This backup has more than ${MAX_TRANSACTIONS.toLocaleString()} transactions, which is too many to import at once.`);
  }
};

export const uniqueNames = () => {
  const taken = new Set();
  return (original) => {
    let name = original;
    for (let i = 2; taken.has(name.toLowerCase()); i++) name = `${original} ${i}`;
    taken.add(name.toLowerCase());
    return name;
  };
};

const pad = (n) => String(n).padStart(2, "0");
export const dayAndTime = (value) => {
  const d = new Date(value);
  return isNaN(d) ? { date: "", time: "" } : { date: localDay(d), time: `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}` };
};

export const splitDate = (input) => {
  const value = text(input);
  if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}.*(Z|[+-]\d{2}:?\d{2})$/i.test(value)) {
    const iso = value.replace(" ", "T").replace(/\s/g, "").replace(/([+-]\d{2})(\d{2})$/, "$1:$2");
    return { ...dayAndTime(iso), at: Date.parse(iso) };
  }
  const [, date = value, rest = ""] = value.match(/^(\S+?)[T ]\s*(\d{1,2}:.*)$/) || [];
  const time = rest.replace(/\.\d+/, "");
  const at = /^\d{4}-\d{2}-\d{2}$/.test(date) ? Date.parse(`${date}T${/^\d{2}:\d{2}(:\d{2})?$/.test(time) ? time : "12:00"}`) : NaN;
  return { date, time, at };
};

export const entry = (common, account, amount, category = "") => ({
  ...common,
  type: amount > 0 ? "income" : "expense",
  category,
  account: account.name,
  currency: account.currency,
  amount: plainAmount(amount),
});

export const transfer = (common, from, to) => ({
  ...common,
  type: "transfer",
  account: from.account.name,
  currency: from.account.currency,
  amount: plainAmount(from.amount),
  toAccount: to.account.name,
  toCurrency: to.account.currency,
  toAmount: plainAmount(to.amount),
});

const shared = (a, b) => (a === b ? a : "");

// Joins two-row transfers. A row without its pair stays as income or expense.
export const joinTransfers = (legs, within = 0) => {
  const groups = new Map();
  for (const leg of legs) {
    const id = `${leg.key ?? ""}|${Number.isFinite(leg.at) ? "" : leg.common.date}`;
    if (!groups.has(id)) groups.set(id, { out: [], in: [] });
    groups.get(id)[leg.amount > 0 ? "in" : "out"].push({ ...leg, at: Number.isFinite(leg.at) ? leg.at : 0 });
  }
  const rows = [];
  for (const group of groups.values()) {
    const used = new Set();
    for (const from of group.out) {
      let best = null;
      for (const to of group.in) {
        const gap = Math.abs(to.at - from.at);
        if (used.has(to) || gap > within || (best && gap >= Math.abs(best.at - from.at))) continue;
        if (to.account.name.toLowerCase() === from.account.name.toLowerCase()) continue;
        if (to.account.currency === from.account.currency && plainAmount(to.amount) !== plainAmount(from.amount)) continue;
        if ((from.other && from.other !== to.account.name) || (to.other && to.other !== from.account.name)) continue;
        best = to;
      }
      if (best) {
        used.add(best);
        rows.push(transfer({ ...from.common, description: shared(from.common.description, best.common.description) }, from, best));
      } else rows.push(entry(from.common, from.account, from.amount, TRANSFER));
    }
    for (const to of group.in) if (!used.has(to)) rows.push(entry(to.common, to.account, to.amount, TRANSFER));
  }
  return rows;
};

export const appTable = (input, app, needed) => {
  const { header, body } = readTable(input);
  const names = header.map(norm);
  const missing = needed.filter((name) => !names.includes(name));
  if (missing.length) throw new Error(`This does not look like a CSV file from ${app}. Missing columns: ${missing.join(", ")}.`);
  const at = new Map();
  names.forEach((name, i) => !at.has(name) && at.set(name, i));
  return body.map(({ line, cells }) => ({ line, cells: cells.map(cleanCell), get: (name) => cleanCell(cells[at.get(name)]) }));
};

export const ledger = (source, rows, problems = [], accounts = []) => {
  if (!rows.length && !accounts.length && !problems.length) throw new Error("This file has no accounts or transactions.");
  return { kind: "transactions", source, rows, problems, accounts };
};
