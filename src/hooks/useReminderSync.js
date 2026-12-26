import { useEffect } from "react";
import useAuthStore from "../store/authStore";
import { usePlannedPayments } from "./usePlannedPayments";
import { useBudgets } from "./useBudgets";
import { syncPaymentReminders, checkBudgetAlerts, syncDailyReminder } from "../services/notificationService";

export const useReminderSync = () => {
  const notifyPayments = useAuthStore((st) => st.notifyPayments);
  const notifyBudgets = useAuthStore((st) => st.notifyBudgets);
  const notifyDailyReminder = useAuthStore((st) => st.notifyDailyReminder);
  const { plannedPayments } = usePlannedPayments();
  const { budgets } = useBudgets();

  useEffect(() => {
    syncPaymentReminders(plannedPayments || [], notifyPayments).catch((e) => console.warn("Reminders:", e));
  }, [plannedPayments, notifyPayments]);

  useEffect(() => {
    checkBudgetAlerts(budgets || [], notifyBudgets).catch((e) => console.warn("Budget alerts:", e));
  }, [budgets, notifyBudgets]);

  useEffect(() => {
    syncDailyReminder(notifyDailyReminder).catch(() => {});
  }, [notifyDailyReminder]);
};
