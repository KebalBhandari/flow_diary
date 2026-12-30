import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  subscribeToAccounts,
  getAccounts,
  createAccount,
  updateAccount,
  deleteAccount,
  getAccount,
  getAccountWithUser,
} from "../services/dataService";
import { useEffect, useState } from "react";
import useAuthStore from "../store/authStore";

export const useAccounts = () => {
  const user = useAuthStore((st) => st.user);
  const [realTimeAccounts, setRealTimeAccounts] = useState([]);

  const query = useQuery({
    queryKey: ["accounts", user?.uid],
    queryFn: () => {
      if (!user?.uid) throw new Error("User not authenticated");
      return getAccounts(user.uid);
    },
    enabled: !!user?.uid,
    staleTime: 1000 * 60 * 5,
  });

  useEffect(() => {
    if (!user?.uid) {
      setRealTimeAccounts([]);
      return;
    }

    const unsubscribe = subscribeToAccounts(user.uid, (updatedAccounts) => {
      setRealTimeAccounts(updatedAccounts);
    });

    return () => unsubscribe();
  }, [user?.uid]);

  const accounts =
    realTimeAccounts.length > 0 ? realTimeAccounts : query.data || [];

  return {
    accounts,
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
};

export const useCreateAccount = () => {
  const queryClient = useQueryClient();
  const user = useAuthStore((st) => st.user);

  return useMutation({
    mutationFn: ({ accountData, isUserAccount = true }) => {
      const userId = isUserAccount ? user?.uid : null;
      if (isUserAccount && !userId) {
        throw new Error("User not authenticated for user-specific account");
      }
      return createAccount(userId, accountData);
    },
    onSuccess: (data) => {
      if (data.userId) {
        queryClient.invalidateQueries({
          queryKey: ["accounts", data.userId],
        });
      } else {
        queryClient.invalidateQueries({ queryKey: ["accounts"] });
      }
    },
    onError: (error) => {
      console.error("Error creating account:", error);
    },
  });
};

export const useUpdateAccount = () => {
  const queryClient = useQueryClient();
  const user = useAuthStore((st) => st.user);

  return useMutation({
    mutationFn: ({ accountId, updates }) => {
      if (!accountId) throw new Error("Account ID is required");
      return updateAccount(accountId, updates);
    },
    onSuccess: (updated, { accountId }) => {
      if (updated) queryClient.setQueryData(["account", accountId], updated);
      queryClient.invalidateQueries({ queryKey: ["accounts", user?.uid] });
      queryClient.invalidateQueries({ queryKey: ["account", accountId] });
      queryClient.invalidateQueries({ queryKey: ["transactions", user?.uid] });
    },
    onError: (error) => {
      console.error("Error updating account:", error);
    },
  });
};

export const useToggleFavoriteAccount = () => {
  const queryClient = useQueryClient();
  const user = useAuthStore((st) => st.user);
  const key = ["accounts", user?.uid];

  return useMutation({
    mutationFn: ({ accountId, favorite }) => updateAccount(accountId, { favorite }),
    onMutate: async ({ accountId, favorite }) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData(key);
      queryClient.setQueryData(key, (list) => (list || []).map((a) => (a.id === accountId ? { ...a, favorite } : a)));
      const previousOne = queryClient.getQueryData(["account", accountId]);
      if (previousOne) queryClient.setQueryData(["account", accountId], { ...previousOne, favorite });
      return { previous, previousOne };
    },
    onError: (_e, { accountId }, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(key, ctx.previous);
      if (ctx?.previousOne) queryClient.setQueryData(["account", accountId], ctx.previousOne);
    },
    onSettled: (_d, _e, { accountId }) => {
      queryClient.invalidateQueries({ queryKey: key });
      queryClient.invalidateQueries({ queryKey: ["account", accountId] });
    },
  });
};

export const useDeleteAccount = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ accountId, userId }) => {
      if (!accountId) throw new Error("Account ID is required");
      if (!userId) throw new Error("User ID is required");
      return deleteAccount(accountId, userId);
    },
    onSuccess: (_result, { accountId }) => {
      queryClient.invalidateQueries({ predicate: ({ queryKey }) => !(queryKey[0] === "account" && queryKey[1] === accountId) });
    },
    onError: (error) => {
      console.error("Error deleting account:", error);
    },
  });
};

export const useAccount = (accountId) => {
  const user = useAuthStore((st) => st.user);

  return useQuery({
    queryKey: ["account", accountId],
    queryFn: () => {
      if (!accountId) throw new Error("Account ID is required");
      if (!user?.uid) throw new Error("User ID is required");
      return getAccountWithUser(user.uid, accountId);
    },
    enabled: !!accountId && !!user?.uid,
  });
};
