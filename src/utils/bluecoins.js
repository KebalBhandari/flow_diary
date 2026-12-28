const UNIT = 1e6;
const KEPT = 6;
const OPENING = [1, 2];
const EXPENSE = 3;
const INCOME = 4;
const TRANSFER = 5;
const LIABILITY_GROUP = 2;
const MAX_TRANSACTIONS = 50000;

const ACCOUNT_TYPES = { 4: "cash", 5: "investment", 8: "credit", 16: "investment" };

export const BLUECOINS_TABLES = [
  "ACCOUNTSTABLE",
  "TRANSACTIONSTABLE",
  "ACCOUNTTYPETABLE",
  "CHILDCATEGORYTABLE",
  "ITEMTABLE",
  "SETTINGSTABLE",
];
export const BLUECOINS_REQUIRED = BLUECOINS_TABLES.slice(0, 2);

const text = (v) => String(v ?? "").replace(/\s+/g, " ").trim();
const code = (v) => text(v).toUpperCase();
const cents = (v) => Math.round(v * 100) / 100;
const key = (name) => name.toLowerCase();

const readAccounts = (tables, base) => {
  const groupOf = new Map(tables.ACCOUNTTYPETABLE.map((r) => [r.accountTypeTableID, r.accountingGroupID]));
  const taken = new Set();
  const accounts = new Map();
  for (const r of tables.ACCOUNTSTABLE) {
    const original = text(r.accountName);
    if (!(r.accountsTableID > 0) || !r.accountTypeID || !original) continue;
    let name = original;
    for (let i = 2; taken.has(key(name)); i++) name = `${original} ${i}`;
    taken.add(key(name));
    accounts.set(r.accountsTableID, {
      name,
      type: ACCOUNT_TYPES[r.accountTypeID] || (groupOf.get(r.accountTypeID) === LIABILITY_GROUP ? "credit" : "checking"),
      currency: code(r.accountCurrency) || base,
      rate: Number(r.accountConversionRateNew) || null,
      opening: 0,
    });
  }
  return accounts;
};

const baseCurrency = (tables) =>
  code(tables.SETTINGSTABLE.find((r) => r.settingsTableID === 1)?.defaultSettings) ||
  code(tables.ACCOUNTSTABLE.find((r) => r.accountsTableID > 0 && r.accountConversionRateNew === 1)?.accountCurrency);

// Bluecoins stores every amount in the backup's main currency, next to the rate it was entered at.
const amountIn = (account, row, base) => {
  const value = Number(row.amount) / UNIT;
  if (account.currency === base) return cents(value);
  const rate = code(row.transactionCurrency) === account.currency ? Number(row.conversionRateNew) : account.rate;
  return rate > 0 ? cents(value * rate) : NaN;
};

const pairLegs = (legs) => {
  const groups = new Map();
  for (const leg of legs) {
    const id = leg.row.transferGroupID
      ? `group ${leg.row.transferGroupID}`
      : `pair ${[leg.row.transactionsTableID, leg.row.uidPairID].sort((a, b) => a - b).join(" ")}`;
    groups.set(id, [...(groups.get(id) || []), leg]);
  }
  return [...groups.values()];
};

export const readBluecoins = (tables) => {
  if (tables.TRANSACTIONSTABLE.length > MAX_TRANSACTIONS) {
    throw new Error(`This backup has more than ${MAX_TRANSACTIONS.toLocaleString()} transactions, which is too many to import at once.`);
  }
  const base = baseCurrency(tables);
  if (!base) throw new Error("This backup does not say which currency it uses, so its amounts cannot be read.");

  const accounts = readAccounts(tables, base);
  const items = new Map(tables.ITEMTABLE.map((r) => [r.itemTableID, text(r.itemName)]));
  const categories = new Map(
    tables.CHILDCATEGORYTABLE.map((r) => [r.categoryTableID, text(r.childCategoryName)]).filter(([, name]) => !/^\(.*\)$/.test(name)),
  );
  const rows = [];
  const problems = [];
  const legs = [];

  tables.TRANSACTIONSTABLE.forEach((row, i) => {
    if ((row.deletedTransaction ?? KEPT) !== KEPT || row.reminderTransaction) return;
    const [date = "", time = ""] = text(row.date).split(/[ T]/);
    const line = i + 1;
    const problem = (message) => problems.push({ line, where: date, message });
    const account = accounts.get(row.accountID);
    const type = row.transactionTypeID;
    if (!account) return problem("Its account is not in the backup");
    if (![...OPENING, EXPENSE, INCOME, TRANSFER].includes(type)) return problem("This kind of transaction cannot be read");

    const amount = amountIn(account, row, base);
    if (!Number.isFinite(amount)) return problem(`The exchange rate for "${account.name}" is missing`);
    if (OPENING.includes(type)) {
      account.opening = cents(account.opening + amount);
      return;
    }

    const description = [items.get(row.itemID), text(row.notes)].filter(Boolean).join(" · ");
    const common = { line, where: date, date, time: time.slice(0, 8), description };
    if (type === TRANSFER) {
      legs.push({ row, account, amount, common });
      return;
    }
    const income = amount === 0 ? type === INCOME : amount > 0;
    const usual = income === (type === INCOME);
    rows.push({
      ...common,
      type: income ? "income" : "expense",
      category: usual ? categories.get(row.categoryID) || "" : income ? "Refund" : "",
      account: account.name,
      currency: account.currency,
      amount: String(Math.abs(amount)),
    });
  });

  for (const pair of pairLegs(legs)) {
    const from = pair.find((leg) => leg.amount < 0);
    const to = pair.find((leg) => leg.amount > 0);
    if (pair.length !== 2 || !from || !to) {
      const { line, where } = pair[0].common;
      problems.push({ line, where, message: `One side of a transfer with "${pair[0].account.name}" is missing` });
      continue;
    }
    rows.push({
      ...from.common,
      type: "transfer",
      account: from.account.name,
      currency: from.account.currency,
      amount: String(-from.amount),
      toAccount: to.account.name,
      toCurrency: to.account.currency,
      toAmount: String(to.amount),
    });
  }

  if (!rows.length && !accounts.size) throw new Error("This backup has no accounts or transactions.");
  return {
    kind: "transactions",
    source: "bluecoins",
    rows,
    problems,
    accounts: [...accounts.values()].map(({ name, type, currency, opening }) => ({ name, type, currency, opening })),
  };
};
