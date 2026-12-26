import { useCallback, useEffect, useRef } from "react";
import { AppState } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { usePlannedPayments } from "./usePlannedPayments";
import { useCreateTransaction } from "./useTransactions";
import { recordDuePayments } from "../services/autoRecordService";
import useAuthStore from "../store/authStore";
import { appAlert } from "../components/Dialog";

export const useAutoRecordPayments = () => {
  const queryClient = useQueryClient();
  const { plannedPayments, loading } = usePlannedPayments();
  const { mutateAsync: createTransaction } = useCreateTransaction();
  const user = useAuthStore((st) => st.user);
  const isLocked = useAuthStore((st) => st.isLocked);
  const running = useRef(false);
  const ready = !!user?.uid && !isLocked && !loading;

  const run = useCallback(async () => {
    if (!ready || running.current) return;
    running.current = true;
    try {
      const names = await recordDuePayments(createTransaction);
      if (names.length === 0) return;
      queryClient.invalidateQueries({ queryKey: ["plannedPayments"] });
      const unique = [...new Set(names)];
      appAlert(
        names.length === 1 ? "Payment recorded" : `${names.length} payments recorded`,
        `${unique.slice(0, 3).join(", ")}${unique.length > 3 ? ` and ${unique.length - 3} more` : ""} ${names.length === 1 ? "was" : "were"} due and added to your transactions.`,
      );
    } catch (error) {
      console.error("Error recording planned payments:", error);
    } finally {
      running.current = false;
    }
  }, [ready, createTransaction, queryClient]);

  useEffect(() => {
    run();
  }, [run, plannedPayments]);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (next) => next === "active" && run());
    return () => sub.remove();
  }, [run]);
};
