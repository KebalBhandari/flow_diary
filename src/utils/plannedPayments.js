const pad = (n) => String(n).padStart(2, "0");
const startOfDay = (value) => {
  const d = new Date(value);
  d.setHours(0, 0, 0, 0);
  return d;
};

export const isFinished = (payment) => payment?.active === false;

export const isDue = (payment, now = new Date()) => !isFinished(payment) && startOfDay(payment.date) <= startOfDay(now);

const pastEnd = (payment, date) => !!payment.endDate && startOfDay(date) > startOfDay(payment.endDate);

// Months and years stop at the last day of a shorter month: 31 Jan is followed by 28 Feb, not 3 Mar.
const addMonths = (date, months) => {
  const d = new Date(date);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + months);
  d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  return d;
};

export const nextDate = (payment) => {
  const every = Math.max(1, parseInt(payment.frequencyValue, 10) || 1);
  const d = new Date(payment.date);
  switch (payment.frequencyUnit) {
    case "Weeks":
      d.setDate(d.getDate() + every * 7);
      return d;
    case "Months":
      return addMonths(d, every);
    case "Years":
      return addMonths(d, every * 12);
    default:
      d.setDate(d.getDate() + every);
      return d;
  }
};

export const afterRecording = (payment) => {
  if (payment.paymentType !== "Recurring") return { active: false };
  const next = nextDate(payment);
  return { date: next.toISOString(), active: !pastEnd(payment, next) };
};

// One fixed transaction id per payment and due day, so the same one can never be recorded twice.
export const occurrenceId = (payment) => {
  const d = new Date(payment.date);
  return `${payment.id}-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
};

export const transactionFor = (payment, { date, prefix }) => ({
  type: payment.type,
  amount: parseFloat(payment.amount),
  description: payment.description || `${prefix}: ${payment.name}`,
  category: payment.category,
  accountId: payment.accountId,
  currency: payment.currency,
  symbol: payment.symbol,
  date: date.toISOString(),
  plannedPaymentId: payment.id,
});
