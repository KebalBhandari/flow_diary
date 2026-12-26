import { useState, useCallback, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getActiveUserBudgets } from '../services/budgetService';
import { useTransactions } from './useTransactions';
import { useAccounts } from './useAccounts';
import { useExchangeRates, convertCurrency } from '../utils/currencyConverter';

export const useBudgets = () => {
  const { transactions } = useTransactions();
  const { accounts } = useAccounts();
  const { rates } = useExchangeRates();
  const [searchQuery, setSearchQuery] = useState('');

  const { data: allBudgets = [], isLoading, error, refetch } = useQuery({
    queryKey: ['budgets'],
    queryFn: getActiveUserBudgets,
  });

  const parseDate = useCallback((date) => {
    if (!date) return null;
    if (date.toDate) return date.toDate();
    if (date instanceof Date) return date;
    return new Date(date);
  }, []);

  const calculateSpentAmount = useCallback((budget, txList, accountsList, exchangeRates) => {
    if (!txList || !budget?.categories?.length) return 0;
    if (!budget.periodStart || !budget.periodEnd) return 0;

    const budgetCurrency = budget.currency || 'USD';
    const start = parseDate(budget.periodStart);
    const end = parseDate(budget.periodEnd);

    if (!start || !end) return 0;

    const startNorm = new Date(start);
    const endNorm = new Date(end);
    startNorm.setHours(0, 0, 0, 0);
    endNorm.setHours(23, 59, 59, 999);

    const filtered = txList.filter(transaction => {
      const txDate = parseDate(transaction.date);
      if (!txDate) return false;
      const isInPeriod = txDate >= startNorm && txDate <= endNorm;
      const txCategory = transaction.category || "";
      const isInCategories = budget.categories.includes(txCategory);
      const isFromBudgetAccounts = !budget.accountIds?.length || budget.accountIds.includes(transaction.accountId);
      const isExpense = transaction.type === 'expense';
      return isInPeriod && isInCategories && isExpense && isFromBudgetAccounts;
    });

    return filtered.reduce((sum, transaction) => {
      const amount = Math.abs(Number(transaction.amount) || 0);
      const account = accountsList?.find(acc => acc.id === transaction.accountId);
      const txCurrency = account?.currency || budgetCurrency;

      if (exchangeRates && txCurrency !== budgetCurrency) {
        const convertedAmount = convertCurrency(amount, txCurrency, budgetCurrency, exchangeRates);
        return sum + convertedAmount;
      }
      return sum + amount;
    }, 0);
  }, [parseDate]);

  const budgetsWithSpent = useMemo(() => {
    if (!allBudgets.length) return [];
    return allBudgets.map(budget => ({
      ...budget,
      spentAmount: calculateSpentAmount(budget, transactions, accounts, rates)
    }));
  }, [allBudgets, transactions, accounts, rates, calculateSpentAmount]);

  const filteredBudgets = useMemo(() => {
    if (!searchQuery) {
      return budgetsWithSpent;
    }
    const lowercasedQuery = searchQuery.toLowerCase();
    return budgetsWithSpent.filter(budget =>
      budget.name.toLowerCase().includes(lowercasedQuery) ||
      (budget.categories && budget.categories.some(cat => cat.toLowerCase().includes(lowercasedQuery)))
    );
  }, [budgetsWithSpent, searchQuery]);

  const searchBudgets = useCallback((query) => {
    setSearchQuery(query);
  }, []);

  return {
    budgets: filteredBudgets,
    data: filteredBudgets,
    isLoading,
    error: error ? (error.message || "Failed to fetch budgets") : null,
    refreshBudgets: refetch,
    searchBudgets,
  };
};

