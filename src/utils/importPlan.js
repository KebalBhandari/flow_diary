import { CURRENCY_OPTIONS } from "./currencyConverter";
import { transactionRef } from "./transactionRef";
import { dateOrder, localDay, parseAmount, parseDate } from "./csvFormat";

const ACCOUNT_TYPES = {
  checking: "checking", current: "checking", bank: "checking", debit: "checking",
  savings: "savings", saving: "savings",
  credit: "credit", "credit card": "credit",
  investment: "investment", investments: "investment",
  cash: "cash", wallet: "cash",
};
const ACCOUNT_ICONS = { checking: "bank", savings: "piggy-bank", credit: "credit-card", investment: "chart-line", cash: "cash" };

const key = (s) => String(s || "").trim().toLowerCase();
const round = (n) => Math.round(n * 1e6) / 1e6;
const currencyOf = (code) => CURRENCY_OPTIONS.find((c) => c.code === String(code || "").trim().toUpperCase());

const newAccount = (fields, { makeId, now }) => ({
  id: makeId(),
  description: null,
  icon: ACCOUNT_ICONS[fields.type],
  color: null,
  createdAt: now,
  updatedAt: now,
  active: 1,
  ...fields,
});

const accountMatcher = (data, options) => {
  const byName = new Map(data.accounts.map((a) => [key(a.name), a]));
  const matches = new Map();
  return {
    find: (name, currency) => {
      const same = byName.get(key(name));
      if (same) return same;
      const seen = matches.get(key(name));
      const choices = seen?.choices || data.accounts.filter((a) => a.currency === currency);
      if (!choices.length) return null;
      const choice = options.accountMap?.[key(name)] ?? null;
      if (!seen) matches.set(key(name), { key: key(name), name: name.trim(), currency, choices, choice, used: false });
      return choices.find((a) => a.id === choice) || null;
    },
    use: (name) => {
      const m = matches.get(key(name));
      if (m) m.used = true;
    },
    result: () => {
      const list = [...matches.values()].filter((m) => m.used);
      return { matches: list, undecided: list.filter((m) => !m.choice).length };
    },
  };
};

const planAccounts = (rows, data, options, ctx) => {
  const plan = { problems: [], accounts: [], categories: [], transactions: [], duplicates: 0, balances: [], existing: 0, merged: 0 };
  const known = new Map(data.accounts.map((a) => [key(a.name), a]));
  const matcher = accountMatcher(data, options);
  const mergeBalance = options.mergeBalance || "keep";
  const merged = new Map();
  const replaced = new Set();
  const seen = new Set();

  for (const row of rows) {
    const problem = (message) => plan.problems.push({ line: row.line, message });
    if (!row.name) { problem("The name is empty"); continue; }
    if (seen.has(key(row.name))) { problem(`"${row.name}" is in the file twice`); continue; }
    const balance = parseAmount(row.balance);
    if (balance === null) { problem(`"${row.balance}" is not an amount`); continue; }
    const currency = currencyOf(row.currency || ctx.baseCurrency);
    if (!currency) { problem(`"${row.currency}" is not a currency code we know`); continue; }
    seen.add(key(row.name));

    const existing = known.get(key(row.name));
    if (existing) {
      plan.existing += 1;
      if (existing.currency !== currency.code) problem(`"${existing.name}" is already here in ${existing.currency}, not ${currency.code}`);
      else if (round(existing.currentBalance) !== round(balance)) {
        plan.balances.push({ id: existing.id, name: existing.name, currency: existing.currency, symbol: existing.symbol, from: existing.currentBalance, to: balance });
      }
      continue;
    }

    const target = matcher.find(row.name, currency.code);
    matcher.use(row.name);
    if (target) {
      if (mergeBalance === "replace" && replaced.has(target.id)) {
        problem(`"${target.name}" already takes its balance from another row`);
        continue;
      }
      plan.merged += 1;
      replaced.add(target.id);
      const before = merged.get(target.id) ?? (Number(target.currentBalance) || 0);
      merged.set(target.id, mergeBalance === "keep" ? before : round(mergeBalance === "add" ? before + balance : balance));
      continue;
    }
    plan.accounts.push(
      newAccount(
        {
          name: row.name,
          type: ACCOUNT_TYPES[key(row.type)] || "checking",
          currency: currency.code,
          symbol: currency.symbol,
          currentBalance: balance,
          description: row.description || null,
        },
        ctx,
      ),
    );
  }
  plan.canChangeBalances = plan.balances.length > 0;
  plan.changeBalances = options.changeBalances ?? false;
  if (!plan.changeBalances) plan.balances = [];

  plan.mergeBalance = mergeBalance;
  plan.mergedBalances = [...merged].map(([id, to]) => {
    const a = data.accounts.find((x) => x.id === id);
    return { id, name: a.name, currency: a.currency, symbol: a.symbol, from: a.currentBalance, to };
  });
  return { ...plan, ...matcher.result() };
};

const fingerprint = (t) =>
  [localDay(t.date), t.type, key(t.accountName), key(t.toAccountName), round(t.amount), key(t.description)].join("|");

const planTransactions = (rows, data, options, ctx) => {
  const plan = { problems: [...ctx.problems], accounts: [], categories: [], transactions: [], duplicates: 0, balances: [], existing: 0, merged: 0 };
  plan.dateOrder = dateOrder(rows.map((r) => r.date));
  plan.dayFirst = plan.dateOrder === "ask" ? options.dayFirst ?? true : plan.dateOrder === "day";

  const accounts = new Map(data.accounts.map((a) => [key(a.name), a]));
  const matcher = accountMatcher(data, options);
  const accountById = new Map(data.accounts.map((a) => [a.id, a]));
  const categoryKey = (type, name) => `${type}|${key(name)}`;
  const categories = new Map(data.categories.map((c) => [categoryKey(c.type, c.name), c]));
  let order = Math.max(0, ...data.categories.map((c) => Number(c.order) || 0));

  const categoryFor = (type, name) => {
    const wanted = name || data.categories.find((c) => c.type === type && /^(other|misc)/i.test(c.name))?.name || "Other";
    const found = categories.get(categoryKey(type, wanted));
    if (found) return found;
    order += 1;
    const made = { id: ctx.makeId(), name: wanted, type, icon: "shape-outline", color: null, isDefault: 0, defaultKey: null, createdAt: ctx.now, updatedAt: ctx.now, order };
    categories.set(categoryKey(type, wanted), made);
    plan.categories.push(made);
    return made;
  };

  const here = new Map();
  for (const t of data.transactions) {
    if (t.active === 0) continue;
    const f = fingerprint({
      ...t,
      accountName: accountById.get(t.accountId)?.name || t.accountName,
      toAccountName: t.type === "transfer" ? accountById.get(t.toAccountId)?.name || t.toAccountName : "",
      amount: Number(t.type === "transfer" ? t.fromAmount ?? t.amount : t.amount) || 0,
    });
    here.set(f, (here.get(f) || 0) + 1);
  }

  const change = new Map();
  const move = (account, by) => change.set(account.id, (change.get(account.id) || 0) + by);

  const known = new Map(ctx.accounts.map((a) => [key(a.name), a]));
  const accountFor = (name, code) => {
    const existing = accounts.get(key(name));
    if (existing) {
      if (code && String(code).trim().toUpperCase() !== existing.currency) return { error: `"${existing.name}" is in ${existing.currency}, not ${code}` };
      return { account: existing };
    }
    const currency = currencyOf(code || ctx.baseCurrency);
    if (!currency) return { error: `"${code}" is not a currency code we know` };
    const target = matcher.find(name, currency.code);
    if (target) return { account: target };
    const type = known.get(key(name))?.type || (/\b(cash|wallet)\b/i.test(name) ? "cash" : "checking");
    return { account: newAccount({ name: name.trim(), type, currency: currency.code, symbol: currency.symbol, currentBalance: 0 }, ctx), isNew: true };
  };
  const addAccount = (account) => {
    accounts.set(key(account.name), account);
    plan.accounts.push(account);
    const opening = known.get(key(account.name))?.opening;
    if (opening) move(account, opening);
  };

  for (const a of ctx.accounts) {
    const place = accountFor(a.name, a.currency);
    if (place.error) plan.problems.push({ line: a.name, where: "Account", message: place.error });
    else if (place.isNew) addAccount(place.account);
    else matcher.use(a.name);
  }

  for (const row of rows) {
    const problem = (message) => plan.problems.push({ line: row.line, where: row.where, message });
    const type = key(row.type);
    if (!["income", "expense", "transfer"].includes(type)) { problem(row.type ? `"${row.type}" is not income, expense or transfer` : "The type is empty"); continue; }
    const date = parseDate(row.date, row.time, plan.dayFirst);
    if (!date) { problem(`"${[row.date, row.time].filter(Boolean).join(" ")}" is not a date we can read`); continue; }
    const read = parseAmount(row.amount);
    const amount = read !== null && type !== "income" ? Math.abs(read) : read;
    if (amount === null) { problem(row.amount ? `"${row.amount}" is not an amount` : "The amount is empty"); continue; }
    if (amount <= 0) { problem("The amount must be more than 0"); continue; }
    if (!row.account) { problem("The account is empty"); continue; }

    const from = accountFor(row.account, row.currency);
    if (from.error) { problem(from.error); continue; }

    let to = null;
    let toAmount = null;
    if (type === "transfer") {
      if (!row.toAccount) { problem("A transfer needs a To account"); continue; }
      if (key(row.toAccount) === key(row.account)) { problem("A transfer needs two different accounts"); continue; }
      to = accountFor(row.toAccount, row.toCurrency || (accounts.has(key(row.toAccount)) ? "" : from.account.currency));
      if (to.error) { problem(to.error); continue; }
      if (to.account.id === from.account.id) { problem(`Both sides of this transfer go into "${from.account.name}"`); continue; }
      toAmount = row.toAmount ? parseAmount(row.toAmount) : null;
      if (row.toAmount && !(toAmount > 0)) { problem(`"${row.toAmount}" is not an amount`); continue; }
      if (toAmount === null) {
        if (to.account.currency !== from.account.currency) { problem("A transfer between two currencies needs a Received amount"); continue; }
        toAmount = amount;
      }
    }

    matcher.use(row.account);
    if (to) matcher.use(row.toAccount);
    for (const side of [from, to]) {
      if (side?.isNew) addAccount(side.account);
    }

    const categoryName = type === "transfer" ? "Transfer" : row.category || "";
    const base = {
      type,
      date: date.toISOString(),
      accountName: from.account.name,
      toAccountName: to?.account.name || null,
      amount,
      description: row.description || categoryName || (type === "income" ? "Income" : "Expense"),
    };
    const f = fingerprint(base);
    if (here.get(f) > 0) {
      here.set(f, here.get(f) - 1);
      plan.duplicates += 1;
      continue;
    }

    const category = type === "transfer" ? null : categoryFor(type, row.category);
    const id = ctx.makeId();
    plan.transactions.push({
      id,
      ...base,
      accountId: from.account.id,
      category: category ? category.id : "TRANSFER",
      categoryName: category ? category.name : null,
      currency: from.account.currency,
      symbol: from.account.symbol,
      createdAt: ctx.now,
      updatedAt: ctx.now,
      active: 1,
      reference: transactionRef({ id, type, date: base.date }, category?.name),
      ...(to && {
        toAccountId: to.account.id,
        fromAmount: amount,
        toAmount,
        exchangeRate: toAmount / amount,
        toCurrency: to.account.currency,
        toSymbol: to.account.symbol,
      }),
    });
    move(from.account, type === "income" ? amount : -amount);
    if (to) move(to.account, toAmount);
  }

  for (const a of plan.accounts) a.currentBalance = round(change.get(a.id) || 0);

  const touched = data.accounts.filter((a) => change.has(a.id));
  plan.canChangeBalances = touched.length > 0;
  const used = new Set(data.transactions.filter((t) => t.active !== 0).flatMap((t) => [t.accountId, t.toAccountId]));
  plan.changeBalances = options.changeBalances ?? touched.some((a) => used.has(a.id));
  if (plan.changeBalances) {
    plan.balances = touched.map((a) => ({
      id: a.id, name: a.name, currency: a.currency, symbol: a.symbol,
      from: a.currentBalance, to: round((Number(a.currentBalance) || 0) + change.get(a.id)),
    }));
  }
  return { ...plan, ...matcher.result() };
};

export const planImport = (file, data, options, { makeId, baseCurrency = "USD", now = new Date().toISOString() }) => ({
  kind: file.kind,
  ...(file.kind === "accounts" ? planAccounts : planTransactions)(file.rows, data, options, {
    makeId,
    baseCurrency,
    now,
    accounts: file.accounts || [],
    problems: file.problems || [],
  }),
});
