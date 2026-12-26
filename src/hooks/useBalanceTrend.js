import { useMemo } from "react";
import { useAccounts } from "./useAccounts";
import { useTransactions } from "./useTransactions";
import { calculateTotalBalance } from "../utils/formatters";
import { useExchangeRates } from "../utils/currencyConverter";
import useAuthStore from "../store/authStore";
import { convertCurrency } from "../utils/currencyConverter";

export const useBalanceTrend = () => {
  const baseCurrency = useAuthStore((st) => st.userProfile?.currency) || "USD";
  const { accounts } = useAccounts();
  const { transactions } = useTransactions();
  const { rates } = useExchangeRates();

  const balanceTrend = useMemo(() => {
    if (!accounts || !rates) return [];

    const today = new Date();
    today.setHours(23, 59, 59, 999);

    let currentBalance = 0;
    try {
      currentBalance = calculateTotalBalance(accounts, baseCurrency, rates) || 0;
    } catch (e) {
      console.warn("Error calculating total balance:", e);
      currentBalance = 0;
    }

    const trend = [];
    const dateMap = new Map();

    const safeTransactions = transactions || [];
    for (const t of safeTransactions) {
      if (!t.date) continue;
      const d = new Date(t.date).toISOString().slice(0, 10);
      if (!dateMap.has(d)) dateMap.set(d, []);
      dateMap.get(d).push(t);
    }

    for (let i = 0; i <= 90; i++) {
      const date = new Date(today);
      date.setDate(date.getDate() - i);
      const dateKey = date.toISOString().slice(0, 10);

      trend.unshift({
        x: i,
        y: Math.max(0, currentBalance),
        balance: currentBalance,
        date: dateKey,
        label:
          i === 0
            ? "Today"
            : date.toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
            }),
      });

      if (dateMap.has(dateKey)) {
        for (const t of dateMap.get(dateKey)) {
          if (!t.amount || isNaN(t.amount)) continue;

          const amountInBase = convertCurrency(
            t.amount,
            t.currency,
            baseCurrency,
            rates
          );

          if (t.type === "income") currentBalance -= amountInBase;
          else if (t.type === "expense") currentBalance += amountInBase;
        }
      }
    }

    return trend;
  }, [accounts, transactions, rates, baseCurrency]);

  return { balanceTrend };
};
