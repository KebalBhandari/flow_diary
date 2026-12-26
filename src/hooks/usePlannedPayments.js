import { useQuery } from "@tanstack/react-query";
import { getPlannedPayments } from "../services/plannedPaymentService";
import useAuthStore from "../store/authStore";

export const usePlannedPayments = () => {
  const user = useAuthStore((st) => st.user);

  const {
    data: plannedPayments = [],
    isLoading: loading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["plannedPayments", user?.uid],
    queryFn: () => getPlannedPayments(user?.uid),
    enabled: !!user?.uid,
  });

  return { plannedPayments, loading, error, refetch };
};
