import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  subscribeToUserCategories,
  getUserCategories,
  addCategory,
  updateCategory,
  deleteCategory,
} from "../services/categoryService";
import { useEffect, useState } from "react";
import useAuthStore from "../store/authStore";

export const useCategories = () => {
  const user = useAuthStore((st) => st.user);
  const [realTimeCategories, setRealTimeCategories] = useState([]);

  const query = useQuery({
    queryKey: ["categories", user?.uid],
    queryFn: () => {
      if (!user?.uid) throw new Error("User not authenticated");
      return getUserCategories(user.uid);
    },
    enabled: !!user?.uid,
    staleTime: 1000 * 60 * 5,
  });

  useEffect(() => {
    if (!user?.uid) {
      setRealTimeCategories([]);
      return;
    }

    const unsubscribe = subscribeToUserCategories(user.uid, (updatedCategories) => {
      setRealTimeCategories(updatedCategories);
    });

    return () => unsubscribe();
  }, [user?.uid]);

  const categories =
    realTimeCategories.length > 0 ? realTimeCategories : query.data || [];

  return {
    categories,
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
};

export const useCreateCategory = () => {
  const queryClient = useQueryClient();
  const user = useAuthStore((st) => st.user);

  return useMutation({
    mutationFn: async (categoryData) => {
      if (!user?.uid) throw new Error("User not authenticated");
      return await addCategory(user.uid, categoryData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["categories", user?.uid] });
    },
  });
};

export const useUpdateCategory = () => {
  const queryClient = useQueryClient();
  const user = useAuthStore((st) => st.user);

  return useMutation({
    mutationFn: async ({ categoryId, updates }) => {
      if (!user?.uid) throw new Error("User not authenticated");
      return await updateCategory(user.uid, categoryId, updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["categories", user?.uid] });
    },
  });
};

export const useDeleteCategory = () => {
  const queryClient = useQueryClient();
  const user = useAuthStore((st) => st.user);

  return useMutation({
    mutationFn: async (categoryId) => {
      if (!user?.uid) throw new Error("User not authenticated");
      return await deleteCategory(user.uid, categoryId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["categories", user?.uid] });
    },
  });
};
