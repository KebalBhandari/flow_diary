export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export const HEAT_WEEKS = 16;
const TIMES = [
  { key: "morning", label: "Morning", hours: "5 am to noon", from: 5 },
  { key: "afternoon", label: "Afternoon", hours: "Noon to 5 pm", from: 12 },
  { key: "evening", label: "Evening", hours: "5 to 10 pm", from: 17 },
  { key: "night", label: "Night", hours: "10 pm to 5 am", from: 22 },
];

const day = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const keyOf = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
const weekday = (d) => (d.getDay() + 6) % 7;
const sum = (list) => list.reduce((n, x) => n + x.value, 0);
const timeOf = (d) => {
  const h = d.getHours();
  return h >= 22 || h < 5 ? 3 : h >= 17 ? 2 : h >= 12 ? 1 : 0;
};

const mondayOf = (d) => addDays(d, -weekday(d));

const daysBetween = (from, to) => Math.round((day(to) - day(from)) / 864e5) + 1;

const spanOf = (range, first, now) => {
  const today = day(now);
  const end = range && day(range.end) < today ? day(range.end) : today;
  const start = range ? day(range.start) : first;
  return { start, end, days: Math.max(1, daysBetween(start, end)) };
};

export const analyticsFrom = (range, now = new Date()) => {
  if (!range) return new Date(0);
  const { start, end, days } = spanOf(range, null, now);
  return new Date(Math.min(addDays(start, -days), new Date(now.getFullYear(), now.getMonth() - 1, 1), addDays(mondayOf(end), -7 * (HEAT_WEEKS - 1))));
};

const unitFor = (days) => (days <= 31 ? "day" : days <= 120 ? "week" : days <= 1100 ? "month" : "year");
const bucketStart = (d, unit) =>
  unit === "day" ? d : unit === "week" ? mondayOf(d) : new Date(d.getFullYear(), unit === "month" ? d.getMonth() : 0, 1);
const bucketNames = (d, unit) => {
  const text = (options) => d.toLocaleDateString("en-US", options);
  if (unit === "day") return { label: String(d.getDate()), title: text({ weekday: "short", month: "short", day: "numeric" }) };
  if (unit === "week") return { label: text({ month: "short", day: "numeric" }), title: `Week of ${text({ month: "short", day: "numeric" })}` };
  if (unit === "month") return { label: text({ month: "short" }), title: text({ month: "long", year: "numeric" }) };
  return { label: String(d.getFullYear()), title: String(d.getFullYear()) };
};
const PACE_POINTS = 120;

export const buildAnalytics = ({ transactions, range, firstDate, toBase, now = new Date() }) => {
  const today = day(now);
  const tomorrow = addDays(today, 1);
  const first = firstDate ? day(new Date(firstDate)) : today;
  const { start: periodStart, end, days } = spanOf(range, first, now);
  const afterEnd = addDays(end, 1);
  const start = first > periodStart ? first : periodStart;
  const previousStart = addDays(periodStart, -days);
  const comparable = !!range && first <= previousStart;

  const rows = transactions
    .map((tx) => ({ tx, at: new Date(tx.date) }))
    .filter((x) => !isNaN(x.at) && x.at < tomorrow)
    .map((x) => ({ ...x, value: x.tx.type === "transfer" ? 0 : toBase(x.tx) }));
  const inPeriod = rows.filter((x) => x.at >= start && x.at < afterEnd);
  const spending = rows.filter((x) => x.tx.type === "expense");
  const current = inPeriod.filter((x) => x.tx.type === "expense");
  const before = comparable ? spending.filter((x) => x.at >= previousStart && x.at < periodStart) : [];

  const spent = sum(current);
  const income = sum(inPeriod.filter((x) => x.tx.type === "income"));

  const spentOn = new Map();
  for (const x of spending) spentOn.set(keyOf(x.at), (spentOn.get(keyOf(x.at)) || 0) + x.value);
  const earnedOn = new Map();
  for (const x of inPeriod) if (x.tx.type === "income") earnedOn.set(keyOf(x.at), (earnedOn.get(keyOf(x.at)) || 0) + x.value);
  const entered = new Set(inPeriod.map((x) => keyOf(x.at)));
  const weekdays = WEEKDAYS.map((label) => ({ label, total: 0, days: 0 }));
  let dayCount = 0;
  let quietDays = 0;
  let run = 0;
  let longestRun = 0;
  const unit = unitFor(daysBetween(start, end));
  const buckets = [];
  const pace = [];
  let soFar = 0;
  let soFarBefore = 0;
  for (let d = start; d <= end; d = addDays(d, 1)) {
    const value = spentOn.get(keyOf(d)) || 0;
    const from = bucketStart(d, unit);
    if (buckets[buckets.length - 1]?.key !== keyOf(from)) buckets.push({ key: keyOf(from), ...bucketNames(from, unit), expense: 0, income: 0 });
    const bucket = buckets[buckets.length - 1];
    bucket.expense += value;
    bucket.income += earnedOn.get(keyOf(d)) || 0;
    soFar += value;
    if (comparable) soFarBefore += spentOn.get(keyOf(addDays(previousStart, dayCount))) || 0;
    pace.push({ date: d, value: soFar, before: comparable ? soFarBefore : null });
    dayCount += 1;
    if (!value) quietDays += 1;
    weekdays[weekday(d)].total += value;
    weekdays[weekday(d)].days += 1;
    run = entered.has(keyOf(d)) ? run + 1 : 0;
    longestRun = Math.max(longestRun, run);
  }

  const times = TIMES.map((t) => ({ ...t, value: 0, count: 0 }));
  const categories = new Map();
  const repeats = new Map();
  const accounts = new Map();
  for (const x of current) {
    const t = times[timeOf(x.at)];
    t.value += x.value;
    t.count += 1;
    const id = x.tx.category || "other_expense";
    const cat = categories.get(id) || { id, value: 0, count: 0, before: 0 };
    cat.value += x.value;
    cat.count += 1;
    categories.set(id, cat);
    const name = (x.tx.description || "").trim();
    if (name) {
      const r = repeats.get(name.toLowerCase()) || { name, value: 0, count: 0 };
      r.value += x.value;
      r.count += 1;
      repeats.set(name.toLowerCase(), r);
    }
    const acc = accounts.get(x.tx.accountId) || { id: x.tx.accountId, value: 0, count: 0 };
    acc.value += x.value;
    acc.count += 1;
    accounts.set(x.tx.accountId, acc);
  }
  for (const x of before) {
    const cat = categories.get(x.tx.category || "other_expense");
    if (cat) cat.before += x.value;
  }

  const sizes = current.map((x) => x.value).sort((a, b) => a - b);
  const mid = Math.floor(sizes.length / 2);
  const typical = !sizes.length ? 0 : sizes.length % 2 ? sizes[mid] : (sizes[mid - 1] + sizes[mid]) / 2;

  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
  const lastMonthStart = new Date(today.getFullYear(), today.getMonth() - 1, 1);
  const lastMonthEnd = new Date(Math.min(addDays(lastMonthStart, today.getDate()), monthStart));

  const heatStart = addDays(mondayOf(end), -7 * (HEAT_WEEKS - 1));
  const amounts = [...spending.filter((x) => x.at >= heatStart && x.at < afterEnd).reduce((m, x) => m.set(keyOf(x.at), spentOn.get(keyOf(x.at))), new Map()).values()].sort((a, b) => a - b);
  const stepOf = (v) => (v > 0 ? 1 + Math.min(3, Math.floor((amounts.filter((a) => a < v).length / amounts.length) * 4)) : 0);
  const weeks = Array.from({ length: HEAT_WEEKS }, (_, w) =>
    Array.from({ length: 7 }, (_x, i) => {
      const date = addDays(heatStart, w * 7 + i);
      const value = spentOn.get(keyOf(date)) || 0;
      return { key: keyOf(date), date, value, step: stepOf(value), off: date > end || date < first };
    }),
  );

  return {
    start,
    end,
    days,
    dayCount,
    unit,
    buckets,
    pace: pace.filter((_, i) => (pace.length - 1 - i) % Math.ceil(pace.length / PACE_POINTS) === 0),
    partial: start > periodStart,
    comparable,
    count: current.length,
    entries: inPeriod.length,
    spent,
    spentBefore: comparable ? sum(before) : null,
    income,
    saved: income > 0 ? (income - spent) / income : null,
    daily: spent / Math.max(1, dayCount),
    typical,
    quietDays,
    enteredDays: entered.size,
    longestRun,
    weekdays: weekdays.map((w) => ({ ...w, value: w.days ? w.total / w.days : 0 })),
    weekendShare: spent ? (weekdays[5].total + weekdays[6].total) / spent : 0,
    times,
    categories: [...categories.values()].sort((a, b) => b.value - a.value),
    repeats: [...repeats.values()].filter((r) => r.count > 1).sort((a, b) => b.count - a.count || b.value - a.value),
    biggest: [...current].sort((a, b) => b.value - a.value).slice(0, 10),
    accounts: [...accounts.values()].sort((a, b) => b.value - a.value),
    month: end < today ? null : {
      spent: sum(spending.filter((x) => x.at >= monthStart)),
      before: first <= lastMonthStart ? sum(spending.filter((x) => x.at >= lastMonthStart && x.at < lastMonthEnd)) : null,
    },
    weeks,
  };
};

export const describeChange = (value, before) => {
  if (before === null || before === undefined || !before) return null;
  if (value >= before * 3) return `${Math.round(value / before)} times as much`;
  const pct = Math.round((Math.abs(value - before) / before) * 100);
  return pct < 2 ? "about the same" : `${pct}% ${value > before ? "more" : "less"}`;
};

export const compare = (change) => `${change} ${/ (more|less)$/.test(change) ? "than" : "as"}`;

const topOf = (list) => list.reduce((best, x) => (x.value > best.value ? x : best), list[0]);

export const findInsights = (a, { money, categoryName }) => {
  const out = [];
  if (a.count >= 10) {
    const dayTop = topOf(a.weekdays);
    const others = a.weekdays.filter((w) => w !== dayTop && w.days);
    const usual = others.reduce((n, w) => n + w.total, 0) / Math.max(1, others.reduce((n, w) => n + w.days, 0));
    if (a.dayCount >= 14 && dayTop.value > usual * 1.25) {
      out.push({ icon: "calendar-star", text: `${dayTop.label} is your biggest spending day, about ${money(dayTop.value)} on average.` });
    }
    if (a.dayCount >= 14 && a.weekendShare >= 0.4) {
      out.push({ icon: "sofa-outline", text: `Weekends take ${Math.round(a.weekendShare * 100)}% of your spending.` });
    }
    const time = topOf(a.times);
    if (time.value / a.spent >= 0.4) {
      out.push({ icon: "clock-outline", text: `${Math.round((time.value / a.spent) * 100)}% of your spending happens in the ${time.key === "night" ? "late evening and night" : time.key}.` });
    }
  }
  if (a.comparable) {
    const moved = a.categories
      .filter((c) => c.before > 0 && c.count >= 2 && Math.abs(c.value - c.before) >= a.spent * 0.05)
      .sort((x, y) => Math.abs(y.value - y.before) - Math.abs(x.value - x.before))[0];
    const change = moved && describeChange(moved.value, moved.before);
    if (change) {
      out.push({
        icon: moved.value > moved.before ? "trending-up" : "trending-down",
        text: `${categoryName(moved.id)} changed the most: ${money(moved.value)}, ${compare(change)} the period before.`,
      });
    }
  }
  if (a.categories.length > 1 && a.categories[0].value / a.spent >= 0.3) {
    out.push({ icon: "chart-donut", text: `${categoryName(a.categories[0].id)} is ${Math.round((a.categories[0].value / a.spent) * 100)}% of everything you spent.` });
  }
  if (a.dayCount >= 14 && a.quietDays > 0) {
    out.push({ icon: "leaf", text: `You spent nothing on ${a.quietDays} of ${a.dayCount} days.` });
  }
  return out.slice(0, 5);
};

export const donutSlices = (categories, max = 5) => {
  if (categories.length <= max + 1) return categories.map((x) => ({ id: x.id, value: x.value }));
  return [...categories.slice(0, max).map((x) => ({ id: x.id, value: x.value })), { id: null, value: sum(categories.slice(max)) }];
};
