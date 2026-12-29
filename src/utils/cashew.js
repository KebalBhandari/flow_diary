import { parseAmount } from "./csvFormat";
import { addMoney, appTable, checkCount, code, dayAndTime, entry, joinText, joinTransfers, ledger, splitDate, text, transfer, uniqueNames } from "./importKit";

const CORRECTION_ID = "0";
const CORRECTION_NAME = "balance correction";
const TRANSFER_GAP_MS = 2000;

export const CASHEW_TABLES = ["wallets", "transactions", "categories"];

const isTransferNote = (note) => /\n.*[→←]/.test(String(note ?? "").replace(/\r\n?/g, "\n"));

export const readCashew = (tables) => {
  checkCount(tables.transactions);
  const unique = uniqueNames();
  const accounts = new Map(
    tables.wallets.map((w) => [String(w.wallet_pk), { name: unique(text(w.name) || "Account"), currency: code(w.currency), opening: 0 }]),
  );
  const categories = new Map(tables.categories.map((c) => [String(c.category_pk), text(c.name)]));
  const rows = [];
  const problems = [];
  const corrections = new Map();

  tables.transactions.forEach((t, i) => {
    if (t.paid !== null && t.paid !== undefined && !Number(t.paid)) return;
    const at = Number(t.date_created) * 1000;
    const { date, time } = dayAndTime(at);
    const line = i + 1;
    const account = accounts.get(String(t.wallet_fk));
    const amount = Number(t.amount);
    if (!account) return problems.push({ line, where: date, message: "Its account is not in the backup" });
    if (!Number.isFinite(amount)) return problems.push({ line, where: date, message: "The amount cannot be read" });

    const common = { line, where: date, date, time };
    if (String(t.category_fk) === CORRECTION_ID) {
      const pair = t.paired_transaction_fk ? String(t.paired_transaction_fk) : null;
      corrections.set(String(t.transaction_pk), { id: String(t.transaction_pk), pair, note: String(t.note ?? ""), at, account, amount, common: { ...common, description: text(t.name) } });
      return;
    }
    const sub = categories.get(String(t.sub_category_fk));
    rows.push(entry({ ...common, description: joinText(t.name || sub, t.note) }, account, amount, categories.get(String(t.category_fk)) || ""));
  });

  const done = new Set();
  for (const leg of corrections.values()) {
    const other = leg.pair && corrections.get(leg.pair);
    if (!other || done.has(leg.id) || done.has(other.id) || leg.account === other.account || leg.amount * other.amount >= 0) continue;
    done.add(leg.id).add(other.id);
    const [from, to] = leg.amount < 0 ? [leg, other] : [other, leg];
    const title = from.common.description === to.common.description ? from.common.description : "";
    rows.push(transfer({ ...from.common, description: title }, from, to));
  }
  const left = [...corrections.values()].filter((leg) => !done.has(leg.id));
  rows.push(...joinTransfers(left.filter((leg) => isTransferNote(leg.note)).map((leg) => ({ ...leg, key: leg.note })), TRANSFER_GAP_MS));
  for (const leg of left) if (!isTransferNote(leg.note)) leg.account.opening = addMoney(leg.account.opening, leg.amount);

  return ledger("cashew", rows, problems, [...accounts.values()]);
};

export const readCashewCsv = (input) => {
  const rows = [];
  const legs = [];
  const problems = [];
  const accounts = new Map();
  for (const r of appTable(input, "Cashew", ["account", "amount", "currency", "title", "note", "date", "income", "category name"])) {
    const { date, time, at } = splitDate(r.get("date"));
    const note = r.get("note");
    const account = { name: r.get("account"), currency: code(r.get("currency")) };
    const amount = parseAmount(r.get("amount"));
    const common = { line: r.line, date, time };
    if (amount === null) {
      problems.push({ line: r.line, message: `"${r.get("amount")}" is not an amount` });
      continue;
    }
    if (isTransferNote(note)) legs.push({ key: note, at, account, amount, common: { ...common, description: r.get("title") } });
    else if (r.get("category name").toLowerCase() === CORRECTION_NAME && account.name) {
      const id = account.name.toLowerCase();
      if (!accounts.has(id)) accounts.set(id, { ...account, opening: 0 });
      accounts.get(id).opening = addMoney(accounts.get(id).opening, amount);
    } else {
      const description = joinText(r.get("title") || r.get("subcategory name"), note);
      rows.push(entry({ ...common, description }, account, amount, r.get("category name")));
    }
  }
  rows.push(...joinTransfers(legs, TRANSFER_GAP_MS));
  return ledger("cashew", rows, problems, [...accounts.values()]);
};
