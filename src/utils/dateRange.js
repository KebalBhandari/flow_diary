export const ALL_TIME = { key: "all" };

const dayStart = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const dayEnd = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
const daysBack = (now, n) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - n);
const monthsBack = (now, n) => {
  const lastDay = new Date(now.getFullYear(), now.getMonth() - n + 1, 0).getDate();
  return new Date(now.getFullYear(), now.getMonth() - n, Math.min(now.getDate(), lastDay));
};

export const PERIODS = [
  { key: "all", label: "All time" },
  { key: "7d", label: "Last 7 days", days: (now) => [daysBack(now, 6), now] },
  { key: "30d", label: "Last 30 days", days: (now) => [daysBack(now, 29), now] },
  { key: "month", label: "This month", days: (now) => [new Date(now.getFullYear(), now.getMonth(), 1), new Date(now.getFullYear(), now.getMonth() + 1, 0)] },
  { key: "lastMonth", label: "Last month", days: (now) => [new Date(now.getFullYear(), now.getMonth() - 1, 1), new Date(now.getFullYear(), now.getMonth(), 0)] },
  { key: "3m", label: "Last 3 months", days: (now) => [monthsBack(now, 3), now] },
  { key: "6m", label: "Last 6 months", days: (now) => [monthsBack(now, 6), now] },
  { key: "year", label: "This year", days: (now) => [new Date(now.getFullYear(), 0, 1), new Date(now.getFullYear(), 11, 31)] },
];

export const ANALYTICS_PERIODS = [
  ...PERIODS,
  { key: "12m", label: "Last 12 months", days: (now) => [monthsBack(now, 12), now] },
  { key: "lastYear", label: "Last year", days: (now) => [new Date(now.getFullYear() - 1, 0, 1), new Date(now.getFullYear() - 1, 11, 31)] },
];

export const periodRange = (period, now = new Date()) => {
  const days = period.key === "custom" ? [period.from, period.to] : ANALYTICS_PERIODS.find((p) => p.key === period.key)?.days?.(now);
  return days ? { start: dayStart(days[0]), end: dayEnd(days[1]) } : null;
};

export const formatRange = ({ start, end }) => {
  const day = (d, year) => d.toLocaleDateString("en-US", { month: "short", day: "numeric", ...(year && { year: "numeric" }) });
  if (start.toDateString() === end.toDateString()) return day(start, true);
  return `${day(start, start.getFullYear() !== end.getFullYear())} – ${day(end, true)}`;
};

export const periodLabel = (period, now) =>
  period.key === "custom" ? formatRange(periodRange(period, now)) : ANALYTICS_PERIODS.find((p) => p.key === period.key)?.label || "All time";
