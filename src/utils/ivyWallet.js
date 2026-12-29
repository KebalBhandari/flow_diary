import { parseAmount } from "./csvFormat";
import { appTable, checkCount, code, dayAndTime, entry, joinText, ledger, splitDate, text, transfer, uniqueNames } from "./importKit";

const list = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === "object" && !x.isDeleted) : []);

export const readIvyBackup = (input) => {
  let data;
  try {
    data = JSON.parse(input.replace(/^\uFEFF/, ""));
  } catch {
    throw new Error("This backup is damaged and cannot be read. Make a new one in Ivy Wallet and choose that file.");
  }
  if (!Array.isArray(data?.accounts) || !Array.isArray(data?.transactions)) throw new Error("This is not an Ivy Wallet backup.");
  checkCount(data.transactions);

  const base = code(list(data.settings)[0]?.currency);
  const unique = uniqueNames();
  const accounts = new Map(list(data.accounts).map((a) => [a.id, { name: unique(text(a.name) || "Account"), currency: code(a.currency) || base, opening: 0 }]));
  const categories = new Map(list(data.categories).map((c) => [c.id, text(c.name)]));
  const rows = [];
  const problems = [];

  list(data.transactions).forEach((t, i) => {
    if (!t.dateTime) return;
    const { date, time } = dayAndTime(t.dateTime);
    const common = { line: i + 1, where: date, date, time, description: joinText(t.title, t.description) };
    const problem = (message) => problems.push({ line: i + 1, where: date, message });
    const account = accounts.get(t.accountId);
    const amount = Math.abs(Number(t.amount));
    if (!account) return problem("Its account is not in the backup");
    if (!Number.isFinite(amount)) return problem("The amount cannot be read");
    if (t.type === "INCOME") return rows.push({ ...entry(common, account, amount, categories.get(t.categoryId)), type: "income" });
    if (t.type === "EXPENSE") return rows.push(entry(common, account, -amount, categories.get(t.categoryId)));
    if (t.type !== "TRANSFER") return problem("This kind of transaction cannot be read");
    const other = accounts.get(t.toAccountId);
    if (!other) return problem(`One side of a transfer with "${account.name}" is missing`);
    const received = Math.abs(Number(t.toAmount)) || (other.currency === account.currency ? amount : 0);
    if (!received) return problem(`The amount "${other.name}" received is missing`);
    rows.push(transfer(common, { account, amount }, { account: other, amount: received }));
  });

  return ledger("ivy-wallet", rows, problems, [...accounts.values()]);
};

export const readIvyCsv = (input) => {
  const rows = [];
  for (const r of appTable(input, "Ivy Wallet", ["date", "title", "category", "account", "amount", "type", "transfer amount", "to account"])) {
    if (!r.get("date") && r.get("due date")) continue;
    const { date, time } = splitDate(r.get("date"));
    const type = r.get("type").toLowerCase();
    const moved = type === "transfer";
    const read = (name) => {
      const n = parseAmount(r.get(name));
      return n === null ? r.get(name) : String(Math.abs(n));
    };
    rows.push({
      line: r.line,
      date,
      time,
      type,
      description: joinText(r.get("title"), r.get("description")),
      category: r.get("category"),
      account: r.get("account"),
      currency: code(r.get("currency")),
      amount: read(moved ? "transfer amount" : "amount"),
      ...(moved && { toAccount: r.get("to account"), toCurrency: code(r.get("receive currency")), toAmount: read("receive amount") }),
    });
  }
  return ledger("ivy-wallet", rows);
};
