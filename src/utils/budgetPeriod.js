export const calculatePeriodStart = (period, now = new Date()) => {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (period === "WEEKLY") start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  if (period === "MONTHLY") start.setDate(1);
  if (period === "YEARLY") start.setMonth(0, 1);
  return start.toISOString();
};

export const calculatePeriodEnd = (period, now = new Date()) => {
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  if (period === "WEEKLY") end.setDate(end.getDate() + ((7 - end.getDay()) % 7));
  else if (period === "MONTHLY") end.setMonth(end.getMonth() + 1, 0);
  else if (period === "YEARLY") end.setMonth(11, 31);
  else if (period === "ONE_TIME") end.setFullYear(end.getFullYear() + 10, 11, 31);
  else end.setFullYear(end.getFullYear() + 1);
  return end.toISOString();
};

const REPEATING = ["WEEKLY", "MONTHLY", "YEARLY"];

export const inCurrentPeriod = (budget, now = new Date()) => {
  if (!budget || !REPEATING.includes(budget.period)) return budget;
  return { ...budget, periodStart: calculatePeriodStart(budget.period, now), periodEnd: calculatePeriodEnd(budget.period, now) };
};
