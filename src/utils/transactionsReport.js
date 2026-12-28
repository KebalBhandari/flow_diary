import { fullDay, n, reportPage, section, t, table } from "./reportPage";

const number = (v) => v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const SIGN = { income: "+", expense: "-", transfer: "" };

const amountOf = (r) => {
  const sent = `${SIGN[r.type] ?? ""}${number(r.amount)} ${r.currency}`;
  const converted = r.type === "transfer" && r.toCurrency && r.toCurrency !== r.currency && r.toAmount !== "";
  return converted ? `${sent} to ${number(r.toAmount)} ${r.toCurrency}` : sent;
};

const totalsByCurrency = (rows) => {
  const totals = new Map();
  for (const r of rows) {
    if (r.type === "transfer") continue;
    const sum = totals.get(r.currency) || { income: 0, expense: 0, count: 0 };
    sum[r.type] += r.amount;
    sum.count += 1;
    totals.set(r.currency, sum);
  }
  return [...totals].sort(([, a], [, b]) => b.count - a.count);
};

export const buildTransactionsReport = ({ rows, period, madeOn = new Date() }) => {
  const totals = totalsByCurrency(rows);
  return reportPage({
    title: "Transactions",
    period,
    about: `Flow Diary · ${rows.length.toLocaleString("en-US")} ${rows.length === 1 ? "transaction" : "transactions"} · made on ${fullDay(madeOn)}`,
    body: [
      totals.length
        ? section(
            "Totals",
            table(
              [t("Currency"), n("In"), n("Out"), n("Left")],
              totals.map(([currency, x]) => [currency, number(x.income), number(x.expense), number(x.income - x.expense)]),
            ),
          )
        : "",
      section(
        "All transactions",
        table(
          [t("Date"), t("Description"), t("Category"), t("Account"), n("Amount")],
          rows.map((r) => [r.date, r.description, r.category, r.toAccount ? `${r.account} → ${r.toAccount}` : r.account, amountOf(r)]),
        ),
      ),
    ].join("\n"),
    footer: "Transfers between accounts are listed but not counted in the totals.",
  });
};
