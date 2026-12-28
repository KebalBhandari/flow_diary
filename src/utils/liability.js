import { convertCurrency } from "./currencyConverter";
import { formatCurrency } from "./formatters";

export const isLiability = (account) => account?.type === "credit";

export const accountTypeName = (type) => (type === "credit" ? "Credit card" : type ? type.charAt(0).toUpperCase() + type.slice(1) : "");

// A card's balance is stored below zero while money is owed, so totals and transfers need no special case.
export const cardStatus = (account) => {
  const balance = Number(account?.currentBalance) || 0;
  if (balance < 0) return { label: "You owe", suffix: "owed", amount: -balance };
  if (balance > 0) return { label: "In credit", suffix: "in credit", amount: balance };
  return { label: "Nothing owed", suffix: "owed", amount: 0 };
};

export const balanceText = (account) => {
  if (!isLiability(account)) return formatCurrency(account.currentBalance, account.currency, account.symbol);
  const { amount, suffix } = cardStatus(account);
  return `${formatCurrency(amount, account.currency, account.symbol)} ${suffix}`;
};

export const totalOwed = (accounts = [], baseCurrency = "USD", rates = {}) =>
  accounts
    .filter((a) => isLiability(a) && a.currentBalance < 0)
    .reduce((sum, a) => sum + convertCurrency(-a.currentBalance, a.currency, baseCurrency, rates), 0);
