import { useState } from 'react';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { addBudget, getBudgetById, updateBudget } from '../services/budgetService';
import useAuthStore from '../store/authStore';

export const useCreateBudget = () => {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const queryClient = useQueryClient();
  const user = useAuthStore((st) => st.user);

  const mutation = useMutation({
    mutationFn: async (budgetData) => {
      if (!user) {
        throw new Error('User must be logged in to create a budget');
      }

      setIsLoading(true);
      setError(null);

      try {
        if (!budgetData.name?.trim()) {
          throw new Error('Budget name is required');
        }

        if (!budgetData.allocatedAmount || budgetData.allocatedAmount <= 0) {
          throw new Error('Valid allocated amount is required');
        }

        if (!budgetData.period) {
          throw new Error('Budget period is required');
        }

        if (!budgetData.categories || budgetData.categories.length === 0) {
          throw new Error('At least one category is required');
        }

        if (!budgetData.accountIds || budgetData.accountIds.length === 0) {
          throw new Error('At least one account is required');
        }

        const budgetPayload = {
          name: budgetData.name.trim(),
          period: budgetData.period,
          allocatedAmount: Number(budgetData.allocatedAmount),
          spentAmount: 0, 
          categories: budgetData.categories,
          accountIds: budgetData.accountIds,
          enableOverspendAlert: Boolean(budgetData.enableOverspendAlert),
          enable75PercentAlert: Boolean(budgetData.enable75PercentAlert),
          currency: budgetData.currency || 'USD',
          active: true,
          createdAt: new Date().toISOString(),
          periodStart: calculatePeriodStart(budgetData.period),
          periodEnd: calculatePeriodEnd(budgetData.period),
        };

        const result = await addBudget(budgetPayload);
        return { id: result.id, ...budgetPayload };
      } catch (err) {
        console.error('Error creating budget:', err);
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['budgets'] });
      queryClient.invalidateQueries({ queryKey: ['activeBudgets'] });
      queryClient.invalidateQueries({ queryKey: ['budgetOverview'] });
      
      queryClient.setQueryData(['budgets'], (oldData = []) => {
        return [...oldData, data];
      });

    },
    onError: (err) => {
      setError(err.message || 'Failed to create budget');
      console.error('Budget creation error:', err);
    },
  });

  const resetError = () => setError(null);

  return {
    mutate: mutation.mutate,
    mutateAsync: mutation.mutateAsync,
    isLoading: isLoading || mutation.isPending,
    isError: mutation.isError,
    error,
    isSuccess: mutation.isSuccess,
    data: mutation.data,
    resetError,
  };
};

export const useCreateBudgetSimple = () => {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [isSuccess, setIsSuccess] = useState(false);

  const createBudget = async (budgetData) => {
    setIsLoading(true);
    setError(null);
    setIsSuccess(false);

    try {
      if (!budgetData.name?.trim()) {
        throw new Error('Budget name is required');
      }

      if (!budgetData.allocatedAmount || budgetData.allocatedAmount <= 0) {
        throw new Error('Valid allocated amount is required');
      }

      if (!budgetData.period) {
        throw new Error('Budget period is required');
      }

      if (!budgetData.categories || budgetData.categories.length === 0) {
        throw new Error('At least one category is required');
      }

      if (!budgetData.accountIds || budgetData.accountIds.length === 0) {
        throw new Error('At least one account is required');
      }

      const budgetPayload = {
        name: budgetData.name.trim(),
        period: budgetData.period,
        allocatedAmount: Number(budgetData.allocatedAmount),
        spentAmount: 0,
        categories: budgetData.categories,
        accountIds: budgetData.accountIds,
        enableOverspendAlert: Boolean(budgetData.enableOverspendAlert),
        enable75PercentAlert: Boolean(budgetData.enable75PercentAlert),
        currency: budgetData.currency || 'USD',
        active: true,
        createdAt: new Date().toISOString(),
        periodStart: calculatePeriodStart(budgetData.period),
        periodEnd: calculatePeriodEnd(budgetData.period),
      };

      const result = await addBudget(budgetPayload);
      setIsSuccess(true);
      return { id: result.id, ...budgetPayload };
    } catch (err) {
      const errorMessage = err.message || 'Failed to create budget';
      setError(errorMessage);
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const resetError = () => setError(null);
  const resetSuccess = () => setIsSuccess(false);

  return {
    createBudget,
    isLoading,
    error,
    isSuccess,
    resetError,
    resetSuccess,
  };
};

export const calculatePeriodStart = (period) => {
  const now = new Date();
  switch (period) {
    case 'WEEKLY':
      const startOfWeek = new Date(now);
      startOfWeek.setDate(now.getDate() - now.getDay());
      startOfWeek.setHours(0, 0, 0, 0);
      return startOfWeek.toISOString();
    
    case 'MONTHLY':
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      startOfMonth.setHours(0, 0, 0, 0);
      return startOfMonth.toISOString();
    
    case 'YEARLY':
      const startOfYear = new Date(now.getFullYear(), 0, 1);
      startOfYear.setHours(0, 0, 0, 0);
      return startOfYear.toISOString();
    
    case 'ONE_TIME':
      const startOfDay = new Date(now);
      startOfDay.setHours(0, 0, 0, 0);
      return startOfDay.toISOString();
    
    default:
      return now.toISOString();
  }
};

export const calculatePeriodEnd = (period) => {
  const now = new Date();
  switch (period) {
    case 'WEEKLY':
      const endOfWeek = new Date(now);
      endOfWeek.setDate(now.getDate() + (6 - now.getDay()));
      endOfWeek.setHours(23, 59, 59, 999);
      return endOfWeek.toISOString();
    
    case 'MONTHLY':
      const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      endOfMonth.setHours(23, 59, 59, 999);
      return endOfMonth.toISOString();
    
    case 'YEARLY':
      const endOfYear = new Date(now.getFullYear(), 11, 31);
      endOfYear.setHours(23, 59, 59, 999);
      return endOfYear.toISOString();
    
    case 'ONE_TIME':
      const farFuture = new Date(now.getFullYear() + 10, 11, 31);
      farFuture.setHours(23, 59, 59, 999);
      return farFuture.toISOString();
    
    default:
      const defaultEnd = new Date(now);
      defaultEnd.setFullYear(now.getFullYear() + 1);
      return defaultEnd.toISOString();
  }
};

export const useBudget = (budgetId, options = {}) => {
  return useQuery({
    queryKey: ['budget', budgetId],
    queryFn: () => getBudgetById(budgetId),
    enabled: !!budgetId && (options.enabled !== false),
    staleTime: 5 * 60 * 1000,
  });
};

export const useUpdateBudget = () => {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const queryClient = useQueryClient();
  const user = useAuthStore((st) => st.user);

  const mutation = useMutation({
    mutationFn: async ({ budgetId, updates }) => {
      if (!user) {
        throw new Error('User must be logged in to update a budget');
      }

      setIsLoading(true);
      setError(null);

      try {
        await updateBudget(budgetId, updates);
        return { id: budgetId, ...updates };
      } catch (err) {
        console.error('Error updating budget:', err);
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['budgets'] });
      queryClient.invalidateQueries({ queryKey: ['budget', data.id] });
      queryClient.invalidateQueries({ queryKey: ['activeBudgets'] });
      queryClient.invalidateQueries({ queryKey: ['budgetOverview'] });
      
    },
    onError: (err) => {
      setError(err.message || 'Failed to update budget');
      console.error('Budget update error:', err);
    },
  });

  const resetError = () => setError(null);

  return {
    mutate: mutation.mutate,
    mutateAsync: mutation.mutateAsync,
    isLoading: isLoading || mutation.isPending,
    isError: mutation.isError,
    error,
    isSuccess: mutation.isSuccess,
    data: mutation.data,
    resetError,
  };
};

export const useDeleteBudget = () => {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const queryClient = useQueryClient();
  const user = useAuthStore((st) => st.user);

  const mutation = useMutation({
    mutationFn: async (budgetId) => {
      if (!user) {
        throw new Error('User must be logged in to delete a budget');
      }

      setIsLoading(true);
      setError(null);

      try {
        const { deactivateBudget } = await import('../services/budgetService');
        await deactivateBudget(budgetId);
        return budgetId;
      } catch (err) {
        console.error('Error deleting budget:', err);
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    onSuccess: (budgetId) => {
      queryClient.invalidateQueries({ queryKey: ['budgets'] });
      queryClient.invalidateQueries({ queryKey: ['budget', budgetId] });
      queryClient.invalidateQueries({ queryKey: ['activeBudgets'] });
      queryClient.invalidateQueries({ queryKey: ['budgetOverview'] });
      
    },
    onError: (err) => {
      setError(err.message || 'Failed to delete budget');
      console.error('Budget deletion error:', err);
    },
  });

  const resetError = () => setError(null);

  return {
    mutate: mutation.mutate,
    mutateAsync: mutation.mutateAsync,
    isLoading: isLoading || mutation.isPending,
    isError: mutation.isError,
    error,
    isSuccess: mutation.isSuccess,
    data: mutation.data,
    resetError,
  };
};