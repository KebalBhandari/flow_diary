const day = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const mondayOf = (d) => addDays(d, -((d.getDay() + 6) % 7));
const text = (d, options) => d.toLocaleDateString("en-US", options);
const daysIn = (start, next) => Math.round((next - start) / 864e5);
const monthDays = (d) => new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();

const SPANS = {
  day: { start: day, step: (d, n) => addDays(d, n) },
  week: { start: mondayOf, step: (d, n) => addDays(d, 7 * n) },
  month: { start: (d) => new Date(d.getFullYear(), d.getMonth(), 1), step: (d, n) => new Date(d.getFullYear(), d.getMonth() + n, 1) },
  year: { start: (d) => new Date(d.getFullYear(), 0, 1), step: (d, n) => new Date(d.getFullYear() + n, 0, 1) },
};

const periodFrom = (unit, start, now) => {
  const { start: startOf, step } = SPANS[unit];
  const next = step(start, 1);
  const back = +start === +startOf(now) ? 0 : +next === +startOf(now) ? 1 : 2;
  const date = text(start, { month: "short", day: "numeric" });
  const names = {
    day: [text(start, { weekday: "short" }), ["Today", "Yesterday", text(start, { weekday: "long", month: "short", day: "numeric" })][back]],
    week: [date, ["This week", "Last week", `Week of ${date}`][back]],
    month: [text(start, { month: "short" }), text(start, { month: "long", year: "numeric" })],
    year: [String(start.getFullYear()), String(start.getFullYear())],
  };
  const [label, title] = names[unit];
  return { start, next, label, title };
};

const effectsOf = (tx) => {
  const amount = Number(tx.amount) || 0;
  if (tx.type === "income") return [[tx.accountId, amount]];
  if (tx.type === "expense") return [[tx.accountId, -amount]];
  if (tx.type !== "transfer") return [];
  return [
    [tx.accountId, -(Number(tx.fromAmount) || amount)],
    [tx.toAccountId, Number(tx.toAmount) || Number(tx.convertedAmount) || amount],
  ];
};

// Works back from the balances saved now, undoing each transaction dated after a period ends.
const workBack = ({ accounts, transactions, periods, toBase, now }) => {
  const known = new Map(
    accounts.map((a) => {
      const created = new Date(a.createdAt || NaN).getTime();
      return [a.id, { account: a, balance: Number(a.currentBalance) || 0, since: isNaN(created) ? Infinity : created, moves: [] }];
    }),
  );
  for (const tx of transactions) {
    const at = new Date(tx.date).getTime();
    if (isNaN(at)) continue;
    for (const [id, delta] of effectsOf(tx)) {
      const entry = known.get(id);
      if (!entry) continue;
      entry.moves.push({ at, delta });
      entry.since = Math.min(entry.since, at);
    }
  }
  const entries = [...known.values()];
  for (const e of entries) e.moves.sort((a, b) => a.at - b.at);

  const sheets = [];
  for (const period of periods) {
    const live = period.next > now;
    const balances = {};
    let assets = 0;
    let liabilities = 0;
    for (const e of entries) {
      while (!live && e.moves.length && e.moves[e.moves.length - 1].at >= period.next.getTime()) e.balance -= e.moves.pop().delta;
      if (!live && e.since >= period.next.getTime()) continue;
      const balance = Math.round(e.balance * 100) / 100;
      balances[e.account.id] = balance;
      const value = toBase(balance, e.account.currency);
      if (value >= 0) assets += value;
      else liabilities -= value;
    }
    if (!live && !Object.keys(balances).length) break;
    sheets.unshift({ ...period, balances, assets, liabilities, net: assets - liabilities });
  }
  return sheets;
};

export const buildBalanceSheet = ({ accounts, transactions, unit = "month", count = 12, toBase, now = new Date() }) => {
  const { start, step } = SPANS[unit];
  const periods = Array.from({ length: count }, (_, back) => {
    const from = step(start(now), -back);
    return { key: `${unit}-${from.getTime()}`, ...periodFrom(unit, from, now) };
  });
  return workBack({ accounts, transactions, periods, toBase, now });
};

// Balances and money in and out for the chosen dates. A null range means everything on record.
export const buildRangeSheet = ({ accounts, transactions, range, toBase, now = new Date() }) => {
  const tomorrow = addDays(now, 1);
  const end = range && range.end < tomorrow ? addDays(range.end, 1) : tomorrow;
  let first = Infinity;
  for (const a of accounts) first = Math.min(first, new Date(a.createdAt || NaN).getTime() || Infinity);
  for (const t of transactions) first = Math.min(first, new Date(t.date).getTime() || Infinity);
  const recorded = day(first === Infinity ? now : new Date(first));
  const start = range && range.start > recorded ? range.start : recorded;
  if (start >= end) return { periods: [], before: null, unit: "day", start, end };

  const days = daysIn(start, end);
  const unit = days <= 31 ? "day" : days <= 120 ? "week" : days <= 1100 ? "month" : "year";

  const spans = SPANS[unit];
  const slots = [];
  for (let from = spans.start(addDays(end, -1)); ; from = spans.step(from, -1)) {
    const slot = periodFrom(unit, from, now);
    const clipped = { ...slot, start: from < start ? start : from, next: slot.next > end && end < tomorrow ? end : slot.next };
    clipped.partial = +clipped.start !== +slot.start || +clipped.next !== +slot.next;
    slots.push({ key: `${unit}-${from.getTime()}`, ...clipped });
    if (from <= start) break;
  }
  if (unit === "day" && slots.length > 7) for (const p of slots) p.label = text(p.start, { month: "short", day: "numeric" });
  if (unit === "month" && slots.length > 12) for (const p of slots) p.label = `${text(p.start, { month: "short" })} \u2019${String(p.start.getFullYear()).slice(2)}`;

  const eve = { key: "before", start: addDays(start, -1), next: start, title: text(addDays(start, -1), { month: "short", day: "numeric", year: "numeric" }) };
  const sheets = workBack({ accounts, transactions, periods: [...slots, eve], toBase, now });
  const before = sheets[0]?.key === "before" ? sheets.shift() : null;

  const currencyOf = Object.fromEntries(accounts.map((a) => [a.id, a.currency]));
  const periods = sheets.map((p) => ({ ...p, income: 0, expense: 0 }));
  for (const t of transactions) {
    if ((t.type !== "income" && t.type !== "expense") || !(t.accountId in currencyOf)) continue;
    const at = new Date(t.date);
    const period = periods.find((p) => at >= p.start && (at < p.next || p.next > now));
    if (period) period[t.type] += toBase(Math.abs(Number(t.amount) || 0), currencyOf[t.accountId] || t.currency);
  }
  return { periods, before, unit, start, end: addDays(end, -1) };
};

export const accountSlices = ({ accounts, periods, at, side, toBase, count = 5 }) => {
  const valueAt = (a, p) => {
    const v = toBase(p.balances[a.id] || 0, a.currency);
    return Math.max(0, side === "debts" ? -v : v);
  };
  const ranked = accounts
    .map((a) => ({ a, most: periods.reduce((most, p) => Math.max(most, valueAt(a, p)), 0) }))
    .filter((x) => x.most > 0)
    .sort((x, y) => y.most - x.most)
    .map((x) => x.a);
  const named = ranked.slice(0, count).map((a) => ({ key: a.id, label: a.name, value: valueAt(a, periods[at]) }));
  const others = ranked.slice(count);
  return { named, rest: others.length ? others.reduce((sum, a) => sum + valueAt(a, periods[at]), 0) : null };
};

export const homeNetWorth = (options) => {
  const months = buildBalanceSheet({ ...options, unit: "month" });
  if (months.length > 2) return { unit: "month", points: months };
  const weeks = buildBalanceSheet({ ...options, unit: "week" });
  if (weeks.length > 3) return { unit: "week", points: weeks };
  return { unit: "day", points: buildBalanceSheet({ ...options, unit: "day", count: 7 }) };
};

const BUDGET_DAYS = { DAILY: () => 1, WEEKLY: () => 7, MONTHLY: monthDays, QUARTERLY: () => 365 / 4, YEARLY: () => 365 };

export const budgetLimit = (budget, unit, period) => {
  const amount = Number(budget.allocatedAmount) || 0;
  const span = unit === "year" && budget.period === "MONTHLY" ? () => 365 / 12 : BUDGET_DAYS[budget.period];
  if (!span || (!period.partial && ((unit === "week" && budget.period === "WEEKLY") || (unit === "month" && budget.period === "MONTHLY")))) return amount;
  return (amount / span(period.start)) * daysIn(period.start, period.next);
};

export const budgetUse = ({ budget, transactions, accounts, periods, unit, convert }) => {
  const currencyOf = Object.fromEntries(accounts.map((a) => [a.id, a.currency]));
  const wanted = new Set(budget.categories);
  const from = new Set(budget.accountIds || []);
  const rows = transactions.filter((t) => t.type === "expense" && wanted.has(t.category) && (!from.size || from.has(t.accountId)));
  return periods.map((p) => {
    const categories = Object.fromEntries(budget.categories.map((id) => [id, 0]));
    let spent = 0;
    for (const t of rows) {
      const at = new Date(t.date);
      if (at < p.start || at >= p.next) continue;
      const value = convert(Math.abs(Number(t.amount) || 0), currencyOf[t.accountId] || t.currency, budget.currency);
      categories[t.category] += value;
      spent += value;
    }
    const limit = budgetLimit(budget, unit, p);
    return { spent, limit, share: limit > 0 ? spent / limit : 0, categories };
  });
};

export const mainAccounts = (accounts, transactions, count = 3) => {
  const used = {};
  for (const t of transactions) for (const id of [t.accountId, t.toAccountId]) if (id) used[id] = (used[id] || 0) + 1;
  return [...accounts].sort((a, b) => !!b.favorite - !!a.favorite || (used[b.id] || 0) - (used[a.id] || 0)).slice(0, count);
};

export const lastDays = ({ transactions, toBase, count = 7, now = new Date() }) => {
  const buckets = Array.from({ length: count }, (_, i) => {
    const date = addDays(day(now), i - count + 1);
    return {
      key: date.toDateString(),
      label: text(date, { weekday: "short" }),
      title: i === count - 1 ? "Today" : text(date, { weekday: "long", month: "short", day: "numeric" }),
      expense: 0,
    };
  });
  const byKey = Object.fromEntries(buckets.map((b) => [b.key, b]));
  for (const t of transactions) {
    const bucket = t.type === "expense" && byKey[new Date(t.date).toDateString()];
    if (bucket) bucket.expense += toBase(Number(t.amount) || 0, t.currency);
  }
  return buckets;
};

const clampedDay = (year, month, dayOfMonth) => new Date(year, month, Math.min(dayOfMonth, new Date(year, month + 1, 0).getDate()));

export const cardUsage = (account, now = new Date()) => {
  const used = Math.max(0, -(Number(account.currentBalance) || 0));
  const limit = Number(account.creditLimit) || 0;
  const statementDay = Number(account.statementDay) || 0;
  let cycle = null;
  if (statementDay >= 1 && statementDay <= 31) {
    const today = day(now);
    const thisMonth = clampedDay(today.getFullYear(), today.getMonth(), statementDay);
    const ahead = thisMonth >= today ? 0 : 1;
    const closes = clampedDay(today.getFullYear(), today.getMonth() + ahead, statementDay);
    const opened = clampedDay(today.getFullYear(), today.getMonth() + ahead - 1, statementDay);
    cycle = { daysLeft: daysIn(today, closes), elapsed: daysIn(opened, today) / daysIn(opened, closes), today: text(today, { month: "short", day: "numeric" }) };
  }
  return { used, limit, share: limit > 0 ? used / limit : null, left: limit - used, cycle };
};
