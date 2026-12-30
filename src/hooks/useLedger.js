import { useQuery } from "@tanstack/react-query";
import { getTransactions } from "../services/dataService";
import useAuthStore from "../store/authStore";

const EMPTY = [];

export const useLedger = () => {
  const user = useAuthStore((st) => st.user);
  const { data, isPending, refetch } = useQuery({
    queryKey: ["transactions", user?.uid, "ledger"],
    queryFn: async () => (await getTransactions(user.uid, { limit: 100000, light: true })).transactions,
    enabled: !!user?.uid,
  });
  return { transactions: data || EMPTY, isLoading: isPending, refetch };
};
