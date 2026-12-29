import { parseAmount } from "./csvFormat";
import { appTable, code, entry, joinText, joinTransfers, ledger, splitDate, text } from "./importKit";

const SPENDEE_GAP_MS = 3 * 60 * 1000;
const badAmount = (line, value) => ({ line, message: value ? `"${value}" is not an amount` : "The amount is empty" });
const badType = (line, value) => ({ line, message: value ? `"${value}" is not income, expense or transfer` : "The type is empty" });

const readRows = (source, table, within, readRow) => {
  const rows = [];
  const legs = [];
  const problems = [];
  const accounts = new Map();
  for (const r of table) readRow(r, { rows, legs, problems, accounts });
  return ledger(source, [...rows, ...joinTransfers(legs, within)], problems, [...accounts.values()]);
};

export const readWalletCsv = (input) => {
  const table = appTable(input, "Wallet by BudgetBakers", ["account", "category", "currency", "amount", "type", "note", "date", "transfer"]);
  return readRows("wallet", table, 0, (r, { rows, legs, problems }) => {
    const { date, time, at } = splitDate(r.get("date"));
    const read = parseAmount(r.get("amount"));
    const type = r.get("type").toLowerCase();
    if (read === null) return problems.push(badAmount(r.line, r.get("amount")));
    if (!/^(income|expenses?)$/.test(type)) return problems.push(badType(r.line, r.get("type")));
    const amount = type === "income" ? Math.abs(read) : -Math.abs(read);
    const account = { name: r.get("account"), currency: code(r.get("currency")) };
    const common = { line: r.line, date, time, description: joinText(r.get("payee"), r.get("note")) };
    if (r.get("transfer").toLowerCase() === "true") legs.push({ at, account, amount, common });
    else rows.push(entry(common, account, amount, r.get("category")));
  });
};

export const readSpendeeCsv = (input) => {
  const table = appTable(input, "Spendee", ["date", "wallet", "type", "category name", "amount", "currency", "note"]);
  return readRows("spendee", table, SPENDEE_GAP_MS, (r, { rows, legs, problems }) => {
    const { date, time, at } = splitDate(r.get("date"));
    const read = parseAmount(r.get("amount"));
    const type = r.get("type").toLowerCase();
    if (read === null) return problems.push(badAmount(r.line, r.get("amount")));
    if (!/^(income|expense|((incoming|outgoing) )?transfer)$/.test(type)) return problems.push(badType(r.line, r.get("type")));
    const amount = type === "transfer" ? read : /^inc/.test(type) ? Math.abs(read) : -Math.abs(read);
    const account = { name: r.get("wallet"), currency: code(r.get("currency")) };
    const common = { line: r.line, date, time, description: text(r.get("note")) };
    if (type.endsWith("transfer")) legs.push({ at, account, amount, common });
    else rows.push(entry(common, account, amount, r.get("category name")));
  });
};

export const readMonefyCsv = (input) => {
  const table = appTable(input, "Monefy", ["date", "account", "category", "amount", "currency", "converted amount", "description"]);
  return readRows("monefy", table, 0, (r, { rows, legs, problems, accounts }) => {
    const { date, time, at } = splitDate(r.get("date"));
    const amount = parseAmount(r.get("amount"));
    if (amount === null) return problems.push(badAmount(r.line, r.get("amount")));
    const account = { name: r.get("account"), currency: code(r.get("currency")) };
    const category = r.get("category");
    const common = { line: r.line, date, time, description: r.get("description") };
    const other = category.match(/^(?:to|from) '(.+)'$/i)?.[1];
    if (other) legs.push({ at, other, account, amount, common });
    else if (/^initial balance\b/i.test(category) && account.name) {
      const id = account.name.toLowerCase();
      accounts.set(id, { ...account, opening: (accounts.get(id)?.opening || 0) + amount });
    } else rows.push(entry(common, account, amount, category));
  });
};

const ONE_MONEY_TYPES = ["income", "expense", "transfer"];

export const readOneMoneyCsv = (input) => {
  const table = appTable(input, "1Money", ["date", "type", "from account", "to account / to category", "amount", "currency", "amount 2", "currency 2"]);
  return readRows("1money", table, 0, (r, { rows, problems, accounts }) => {
    const type = r.get("type").toLowerCase();
    if (!ONE_MONEY_TYPES.includes(type)) {
      const [name, , currency] = r.cells;
      const isAccountList = r.cells.slice(3).every((c) => !c);
      if (!isAccountList) problems.push(badType(r.line, r.get("type")));
      else if (name && /^[A-Z]{3}$/i.test(currency || "")) accounts.set(name.toLowerCase(), { name, currency: code(currency), opening: 0 });
      return;
    }
    const amount = parseAmount(r.get("amount"));
    if (amount === null) return problems.push(badAmount(r.line, r.get("amount")));
    const { date, time } = splitDate(r.get("date"));
    const common = { line: r.line, date, time, description: joinText(r.get("notes"), r.get("tags")) };
    const account = { name: r.get("from account"), currency: code(r.get("currency")) };
    const target = r.get("to account / to category");
    if (type !== "transfer") return rows.push({ ...entry(common, account, amount, target), type });
    rows.push({
      ...entry(common, account, amount),
      type,
      toAccount: target,
      toCurrency: code(r.get("currency 2")),
      toAmount: String(Math.abs(parseAmount(r.get("amount 2")) ?? amount)),
    });
  });
};
