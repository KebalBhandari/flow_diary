import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  subscribeToTransactions,
  getTransactions,
  getTransaction,
  getTransactionsSummary,
  createTransaction,
  updateTransaction,
  deleteTransaction,
  getAccount,
  createAccount,
  updateAccount,
  deleteAccount,
  subscribeToTransactionsByAccount,
  getTransactionsByAccount,
  getAccountWithUser,
} from "../services/dataService";
import { useEffect, useMemo, useState } from "react";

const EMPTY = [];
import useAuthStore from "../store/authStore";

const normalizeError = (error) => {
  if (!error) return null;

  if (typeof error === "string") {
    return { message: error };
  }

  try {
    return {
      message: error.message || error.code || "An error occurred",
      code: error.code || null,
      name: error.name || "Error",
    };
  } catch {
    return { message: "An unknown error occurred" };
  }
};

export const useTransactions = (options = {}, { keepPrevious = false } = {}) => {
  const user = useAuthStore((st) => st.user);

  const {
    data,
    error,
    fetchNextPage,
    hasNextPage,
    isFetching,
    isPending,
    isFetchingNextPage,
    refetch,
  } = useInfiniteQuery({
    queryKey: ["transactions", user?.uid, options],
    queryFn: async ({ pageParam }) => {
      const result = await getTransactions(user.uid, {
        ...options,
        startAfter: pageParam,
      });
      return result;
    },
    getNextPageParam: (lastPage) => {
      return lastPage.cursor;
    },
    placeholderData: keepPrevious ? keepPreviousData : undefined,
    enabled: !!user?.uid,
  });

  const transactions = useMemo(() => data?.pages.flatMap((page) => page.transactions) ?? EMPTY, [data]);

  return {
    transactions,
    isLoading: isPending && isFetching,
    isRefreshing: isFetching && !isPending && !isFetchingNextPage,
    error: normalizeError(error),
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  };
};

export const useCreateTransaction = () => {
  const queryClient = useQueryClient();
  const user = useAuthStore((st) => st.user);

  return useMutation({
    mutationFn: (transactionData) => {
      if (!user?.uid) throw new Error("User not authenticated");
      return createTransaction(user.uid, transactionData);
    },
    // Object form: react-query v5 ignores the old positional array form's key,
    // which would invalidate every query in the app on each new transaction.
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["transactions", user?.uid] });
      queryClient.invalidateQueries({ queryKey: ["accounts", user?.uid] });
      queryClient.invalidateQueries({ queryKey: ["account", variables.accountId] });
      if (variables.toAccountId) queryClient.invalidateQueries({ queryKey: ["account", variables.toAccountId] });
      queryClient.invalidateQueries({ queryKey: ["dashboard", user?.uid] });
    },
  });
};

export const useUpdateTransaction = () => {
  const queryClient = useQueryClient();
  const user = useAuthStore((st) => st.user);

  return useMutation({
    mutationFn: async ({ transactionId, updates }) => {
      try {
        if (!user?.uid) throw new Error("User ID required");
        return await updateTransaction(transactionId, { ...updates, userId: user.uid });
      } catch (error) {
        throw normalizeError(error);
      }
    },
    onSuccess: (_result, { transactionId }) => {
      queryClient.invalidateQueries({ queryKey: ["transaction", transactionId] });
      queryClient.invalidateQueries({ queryKey: ["transactions", user?.uid] });
      queryClient.invalidateQueries({ queryKey: ["accounts", user?.uid] });
      queryClient.invalidateQueries({ queryKey: ["account"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard", user?.uid] });
    },
  });
};

export const useDeleteTransaction = () => {
  const queryClient = useQueryClient();
  const user = useAuthStore((st) => st.user);

  return useMutation({
    mutationFn: async (transactionId) => {
      try {
        if (!user?.uid) throw new Error("User ID required");
        return await deleteTransaction(transactionId, user.uid);
      } catch (error) {
        throw normalizeError(error);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["transactions", user?.uid] });
      queryClient.invalidateQueries({ queryKey: ["accounts", user?.uid] });
      queryClient.invalidateQueries({ queryKey: ["account"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard", user?.uid] });
    },
  });
};

export const useTransaction = (transactionId) => {
  const user = useAuthStore((st) => st.user);

  return useQuery({
    queryKey: ["transaction", transactionId],
    queryFn: async () => {
      try {
        return await getTransaction(transactionId, user.uid);
      } catch (error) {
        throw normalizeError(error);
      }
    },
    enabled: !!transactionId && !!user?.uid,
  });
};

export const useTransactionsSummary = (startDate, endDate) => {
  const user = useAuthStore((st) => st.user);

  return useQuery({
    queryKey: ["transactionsSummary", user?.uid, startDate, endDate],
    queryFn: async () => {
      try {
        return await getTransactionsSummary(user.uid, startDate, endDate);
      } catch (error) {
        throw normalizeError(error);
      }
    },
    enabled: !!user?.uid && !!startDate && !!endDate,
  });
};

export const useTransactionsByAccount = (accountId, options = {}) => {
  const user = useAuthStore((st) => st.user);

  const { data, error, isLoading, refetch } = useQuery({
    queryKey: ["transactions", user?.uid, accountId, options],
    queryFn: async () => {
      const result = await getTransactionsByAccount(user.uid, accountId, true, options);
      return result;
    },
    enabled: !!user?.uid && !!accountId,
  });

  return {
    transactions: data ?? EMPTY,
    isLoading,
    error: normalizeError(error),
    refetch,
  };
};

export const useCreateAccount = () => {
  const queryClient = useQueryClient();
  const user = useAuthStore((st) => st.user);

  return useMutation({
    mutationFn: async (accountData) => {
      if (!user?.uid) throw new Error("User not authenticated");
      try {
        return await createAccount(user.uid, accountData);
      } catch (error) {
        throw normalizeError(error);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["accounts", user?.uid] });
      queryClient.invalidateQueries({ queryKey: ["dashboard", user?.uid] });
    },
  });
};

export const useUpdateAccount = () => {
  const queryClient = useQueryClient();
  const user = useAuthStore((st) => st.user);

  return useMutation({
    mutationFn: async ({ accountId, updates }) => {
      try {
        return await updateAccount(accountId, updates);
      } catch (error) {
        throw normalizeError(error);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["accounts", user?.uid] });
      queryClient.invalidateQueries({ queryKey: ["dashboard", user?.uid] });
    },
  });
};

export const useDeleteAccount = () => {
  const queryClient = useQueryClient();
  const user = useAuthStore((st) => st.user);

  return useMutation({
    mutationFn: async ({ accountId, userId }) => {
      try {
        if (!accountId) throw new Error("Account ID is required");
        if (!userId) throw new Error("User ID is required");
        return await deleteAccount(accountId, userId);
      } catch (error) {
        throw normalizeError(error);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["accounts", user?.uid] });
      queryClient.invalidateQueries({ queryKey: ["dashboard", user?.uid] });
    },
  });
};

export const useAccount = (accountId) => {
  const user = useAuthStore((st) => st.user);

  return useQuery({
    queryKey: ["account", accountId],
    queryFn: async () => {
      try {
        return await getAccountWithUser(user?.uid, accountId);
      } catch (error) {
        throw normalizeError(error);
      }
    },
    enabled: !!accountId && !!user?.uid,
  });
};
