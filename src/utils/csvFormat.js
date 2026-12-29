export const TRANSACTION_COLUMNS = [
  { key: "date", title: "Date", needed: true, help: "2026-12-24 is safest. 24/12/2026 and 12/24/2026 also work" },
  { key: "time", title: "Time", help: "14:30 or 2:30 PM. Midday if left out" },
  { key: "type", title: "Type", needed: true, help: "income, expense or transfer" },
  { key: "category", title: "Category", help: "A name, such as Groceries. New ones are created" },
  { key: "description", title: "Description", help: "Any text", aliases: ["note", "notes", "memo", "details"] },
  { key: "account", title: "Account", needed: true, help: "The account's name. New ones are created", aliases: ["from account", "account name"] },
  { key: "toAccount", title: "To account", help: "For transfers: where the money goes" },
  { key: "amount", title: "Amount", needed: true, help: "1250.50 or 1,250.50, without a minus" },
  { key: "currency", title: "Currency", help: "A code such as USD or NPR. The account's own if left out" },
  { key: "toAmount", title: "Received amount", help: "For transfers between two currencies" },
  { key: "toCurrency", title: "Received currency", help: "For transfers between two currencies" },
];

export const ACCOUNT_COLUMNS = [
  { key: "name", title: "Name", needed: true, help: "Each account needs its own name", aliases: ["account", "account name"] },
  { key: "type", title: "Type", help: "checking, savings, credit, investment or cash" },
  { key: "balance", title: "Balance", needed: true, help: "What is in it now, such as 1250.50. What you owe on a credit card has a minus, such as -300", aliases: ["current balance"] },
  { key: "currency", title: "Currency", help: "A code such as USD or NPR. Your main currency if left out" },
  { key: "description", title: "Description", help: "Any text", aliases: ["note", "notes"] },
];

const pad = (n) => String(n).padStart(2, "0");
export const localDay = (value) => {
  const d = new Date(value);
  return isNaN(d) ? "" : `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
export const localTime = (value) => {
  const d = new Date(value);
  return isNaN(d) ? "" : `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

// Quote every cell; text that a spreadsheet would run as a formula gets a ' in front.
const cell = (value) => {
  if (value === null || value === undefined) return '""';
  let s = String(value);
  if (typeof value !== "number" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};

export const toCsv = (columns, rows) =>
  `\uFEFF${[columns.map((c) => cell(c.title)), ...rows.map((r) => columns.map((c) => cell(r[c.key])))]
    .map((r) => r.join(","))
    .join("\r\n")}`;

export const sampleCsv = (kind, currency = "USD", now = new Date()) => {
  if (kind === "accounts") {
    return toCsv(ACCOUNT_COLUMNS, [
      { name: "Bank", type: "checking", balance: 2500, currency, description: "Everyday account" },
      { name: "Savings", type: "savings", balance: 10000, currency, description: "" },
      { name: "Wallet", type: "cash", balance: 120.5, currency, description: "" },
      { name: "Credit card", type: "credit", balance: -300, currency, description: "" },
    ]);
  }
  const day = (back) => {
    const d = new Date(now);
    d.setDate(d.getDate() - back);
    return localDay(d);
  };
  return toCsv(TRANSACTION_COLUMNS, [
    { date: day(3), time: "09:00", type: "income", category: "Salary", description: "Monthly salary", account: "Bank", amount: 2500, currency },
    { date: day(2), time: "18:45", type: "expense", category: "Groceries", description: "Weekly shop", account: "Bank", amount: 64.2, currency },
    { date: day(1), time: "11:15", type: "transfer", category: "Transfer", description: "Cash for the week", account: "Bank", toAccount: "Wallet", amount: 100, currency, toAmount: 100, toCurrency: currency },
    { date: day(0), time: "08:30", type: "expense", category: "Coffee & Snacks", description: "Coffee", account: "Wallet", amount: 4.5, currency },
  ]);
};

const parseLines = (text, delimiter) => {
  const rows = [];
  let row = [];
  let value = "";
  let quoted = false;
  let line = 1;
  let start = 1;
  const endRow = () => {
    row.push(value);
    if (row.some((v) => v.trim() !== "")) rows.push({ line: start, cells: row });
    row = [];
    value = "";
  };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === "\n") line += 1;
    if (quoted) {
      if (ch !== '"') value += ch;
      else if (text[i + 1] === '"') {
        value += '"';
        i += 1;
      } else quoted = false;
    } else if (ch === '"' && value.trim() === "") {
      quoted = true;
      value = "";
    } else if (ch === delimiter) {
      row.push(value);
      value = "";
    } else if (ch === "\n") {
      endRow();
      start = line;
    } else if (ch !== "\r") value += ch;
  }
  if (quoted) throw new Error("A quote mark in this file is never closed, so its rows cannot be read.");
  endRow();
  return rows;
};

export const norm = (s) => String(s || "").trim().toLowerCase().replace(/[_\s]+/g, " ");

const matchColumns = (columns, header) => {
  const names = header.map(norm);
  const found = {};
  for (const c of columns) {
    const at = [c.title, ...(c.aliases || [])].map((n) => names.indexOf(norm(n))).find((i) => i >= 0);
    if (at !== undefined) found[c.key] = at;
  }
  return { found, missing: columns.filter((c) => c.needed && found[c.key] === undefined).map((c) => c.title) };
};

const MAX_ROWS = 20000;

export const readTable = (input) => {
  if (input.startsWith("PK")) throw new Error("This is an Excel workbook. In Excel, save it as CSV UTF-8 and choose that file.");
  if (input.includes("\uFFFD")) throw new Error("Some letters in this file cannot be read. Save it again as CSV UTF-8 and choose that file.");
  const text = input.replace(/^\uFEFF/, "").replace(/^sep=.\r?\n/i, "").replace(/\r\n?/g, "\n");
  const firstLine = text.split("\n").find((l) => l.trim()) || "";
  const delimiter = [",", ";", "\t"].sort((a, b) => firstLine.split(b).length - firstLine.split(a).length)[0];
  const [header, ...body] = parseLines(text, delimiter);
  if (!header) throw new Error("This file is empty.");
  if (!body.length) throw new Error("This file has column names but no rows under them.");
  if (body.length > MAX_ROWS) throw new Error(`This file has more than ${MAX_ROWS.toLocaleString()} rows. Split it into smaller files.`);
  return { header: header.cells, body };
};

export const cleanCell = (value) => (value || "").trim().replace(/^'(?=[=+\-@])/, "");

export const readCsv = (input) => {
  const { header, body } = readTable(input);

  const asTransactions = matchColumns(TRANSACTION_COLUMNS, header);
  const asAccounts = matchColumns(ACCOUNT_COLUMNS, header);
  let kind;
  if (!asTransactions.missing.length) kind = "transactions";
  else if (!asAccounts.missing.length) kind = "accounts";
  else {
    const closer = asAccounts.missing.length < asTransactions.missing.length ? asAccounts : asTransactions;
    throw new Error(
      `The first row must hold the column names. Missing for ${closer === asAccounts ? "accounts" : "transactions"}: ${closer.missing.join(", ")}.`,
    );
  }

  const { found } = kind === "transactions" ? asTransactions : asAccounts;
  const rows = body.map(({ line, cells }) => {
    const row = { line };
    for (const [key, at] of Object.entries(found)) row[key] = cleanCell(cells[at]);
    return row;
  });
  return { kind, rows };
};

export const parseAmount = (input) => {
  const text = String(input ?? "").trim();
  const digits = text.match(/\d(?:[\d.,'\s\u00A0\u202F]*\d)?/)?.[0];
  if (!digits) return null;
  if (/\d/.test(text.replace(digits, ""))) return null;
  let s = digits.replace(/['\s\u00A0\u202F]/g, "");
  const comma = s.lastIndexOf(",");
  const dot = s.lastIndexOf(".");
  if (comma >= 0 && dot >= 0) {
    s = comma > dot ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  } else if (comma >= 0) {
    s = /^\d+,\d{1,2}$/.test(s) ? s.replace(",", ".") : s.replace(/,/g, "");
  } else if (s.split(".").length > 2) {
    s = s.replace(/\./g, "");
  }
  if (/^[-(\s]*\.\d+[)\s]*$/.test(text)) s = `0.${s}`;
  const n = Number(s);
  if (!Number.isFinite(n)) return null;
  return /^\s*\(.*\)\s*$/.test(text) || /[-\u2212]/.test(text.slice(0, text.indexOf(digits))) ? -n : n;
};

const dateParts = (input) => {
  const s = String(input || "").trim();
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T\s].*)?$/);
  if (m) return { y: +m[1], a: +m[2], b: +m[3], yearFirst: true };
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})(?:\s.*)?$/);
  return m ? { y: m[3].length === 2 ? 2000 + +m[3] : +m[3], a: +m[1], b: +m[2] } : null;
};

// Works out from all the dates whether 03/04/2026 means 3 April or 4 March.
// "ask" when nothing in the file settles it.
export const dateOrder = (values) => {
  let day = false;
  let month = false;
  let any = false;
  for (const v of values) {
    const p = dateParts(v);
    if (!p || p.yearFirst) continue;
    any = true;
    if (p.a > 12) day = true;
    if (p.b > 12) month = true;
  }
  if (!any) return "none";
  if (day !== month) return day ? "day" : "month";
  return "ask";
};

export const parseDate = (dateText, timeText, dayFirst) => {
  const p = dateParts(dateText);
  if (!p) return null;
  const month = p.yearFirst || !dayFirst ? p.a : p.b;
  const day = p.yearFirst || !dayFirst ? p.b : p.a;
  let h = 12;
  let min = 0;
  if (timeText) {
    const t = timeText.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*([ap])?\.?m?\.?$/i);
    if (!t) return null;
    h = +t[1];
    min = +t[2];
    if (t[3]) {
      if (h < 1 || h > 12) return null;
      h = (h % 12) + (t[3].toLowerCase() === "p" ? 12 : 0);
    }
    if (h > 23 || min > 59) return null;
  }
  const d = new Date(p.y, month - 1, day, h, min);
  return p.y >= 1900 && d.getMonth() === month - 1 && d.getDate() === day ? d : null;
};
