import { useMemo } from 'react';
import { useTransactions } from './useTransactions';
import { useAccounts } from './useAccounts';
import { useExchangeRates, convertCurrency } from '../utils/currencyConverter';

export const useBudgetTransactions = (budget) => {
  const { transactions, isLoading: transactionsLoading, refetch } = useTransactions({
    startDate: budget?.periodStart,
    endDate: budget?.periodEnd,
    limit: 5000,
  });
  const { accounts } = useAccounts();
  const { rates } = useExchangeRates();

  const result = useMemo(() => {
    if (!transactions || !budget?.categories?.length) {
      return { transactions: [], spentAmount: 0, convertedTransactions: [] };
    }

    const periodStart = new Date(budget.periodStart);
    const periodEnd = new Date(budget.periodEnd);
    const budgetCurrency = budget.currency || 'USD';

    const filtered = transactions.filter(transaction => {
      const transactionDate = new Date(transaction.date);
      const isInPeriod = transactionDate >= periodStart && transactionDate <= periodEnd;
      const isInCategories = budget.categories.includes(transaction.category);
      const isExpense = transaction.type === 'expense';
      const isFromBudgetAccounts = !budget.accountIds?.length || budget.accountIds.includes(transaction.accountId);

      return isInPeriod && isInCategories && isExpense && isFromBudgetAccounts;
    });

    let totalSpentConverted = 0;
    const convertedTransactions = filtered.map(transaction => {
      const account = accounts.find(acc => acc.id === transaction.accountId);
      const transactionCurrency = account?.currency || budgetCurrency;

      const convertedAmount = rates && transactionCurrency !== budgetCurrency
        ? convertCurrency(Math.abs(transaction.amount), transactionCurrency, budgetCurrency, rates)
        : Math.abs(transaction.amount);

      totalSpentConverted += convertedAmount;

      return {
        ...transaction,
        originalAmount: transaction.amount,
        originalCurrency: transactionCurrency,
        convertedAmount,
        displayCurrency: budgetCurrency,
      };
    });

    return {
      transactions: convertedTransactions,
      spentAmount: totalSpentConverted,
    };
  }, [
    transactions,
    accounts,
    rates,
    budget?.id,
    budget?.currency,
    budget?.categories?.join(','),
    budget?.accountIds?.join(','),
    budget?.periodStart,
    budget?.periodEnd,
  ]);

  return {
    ...result,
    isLoading: transactionsLoading,
    refetch,
  };
};