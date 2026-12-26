import { useState, useEffect, useCallback, useMemo } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useBudgets } from "./useBudgets";
import { usePlannedPayments } from "./usePlannedPayments";

const DISMISSED_NOTIFICATIONS_KEY = "@dismissed_notifications";

export const useNotifications = () => {
    const { budgets = [], isLoading: budgetsLoading } = useBudgets();
    const { plannedPayments = [], loading: paymentsLoading } = usePlannedPayments();
    const [dismissedIds, setDismissedIds] = useState([]);
    const [isInitialized, setIsInitialized] = useState(false);

    useEffect(() => {
        const loadDismissedIds = async () => {
            try {
                const stored = await AsyncStorage.getItem(DISMISSED_NOTIFICATIONS_KEY);
                if (stored) {
                    setDismissedIds(JSON.parse(stored));
                }
            } catch (error) {
                console.error("Failed to load dismissed notifications:", error);
            } finally {
                setIsInitialized(true);
            }
        };
        loadDismissedIds();
    }, []);

    useEffect(() => {
        if (!isInitialized) return;
        const saveDismissedIds = async () => {
            try {
                await AsyncStorage.setItem(
                    DISMISSED_NOTIFICATIONS_KEY,
                    JSON.stringify(dismissedIds)
                );
            } catch (error) {
                console.error("Failed to save dismissed notifications:", error);
            }
        };
        saveDismissedIds();
    }, [dismissedIds, isInitialized]);

    const notifications = useMemo(() => {
        const notifs = [];
        const now = new Date();
        now.setHours(0, 0, 0, 0);

        const parseDate = (date) => {
            if (!date) return null;
            if (date.toDate) return date.toDate();
            if (date instanceof Date) return date;
            return new Date(date);
        };

        budgets.forEach((budget) => {
            if (!budget || budget.active === false) return;

            const spent = Number(budget.spentAmount) || 0;
            const limit = Number(budget.allocatedAmount) || 0;

            if (limit <= 0) return;

            const percentage = (spent / limit) * 100;

            if (percentage >= 100) {
                notifs.push({
                    id: `budget-exceeded-${budget.id}`,
                    type: "budget",
                    severity: "error",
                    title: `${budget.name} is over budget`,
                    message: `${budget.name} is over limit by ${(percentage - 100).toFixed(0)}%`,
                    icon: "chart-pie",
                    screen: "BudgetDetailScreen",
                    params: { budget },
                    timestamp: parseDate(budget.periodEnd) || now,
                });
            } else if (percentage >= 80) {
                notifs.push({
                    id: `budget-warning-${budget.id}`,
                    type: "budget",
                    severity: "warning",
                    title: `${budget.name} is nearly used`,
                    message: `${budget.name} is at ${percentage.toFixed(0)}% of limit`,
                    icon: "chart-pie",
                    screen: "BudgetDetailScreen",
                    params: { budget },
                    timestamp: parseDate(budget.updatedAt) || now,
                });
            }
        });

        plannedPayments.forEach((payment) => {
            if (payment.active === false) return;

            const dueDate = parseDate(payment.nextDueDate || payment.date);
            if (!dueDate) return;

            const dueDay = new Date(dueDate);
            dueDay.setHours(0, 0, 0, 0);

            const diffTime = dueDay.getTime() - now.getTime();
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

            if (diffDays < 0) {
                notifs.push({
                    id: `payment-overdue-${payment.id}`,
                    type: "payment",
                    severity: "error",
                    title: `${payment.name} is overdue`,
                    message: `${payment.name} was due ${Math.abs(diffDays)} days ago`,
                    icon: "calendar-clock",
                    screen: "PlannedPaymentDetailsScreen",
                    params: { paymentId: payment.id },
                    timestamp: dueDate,
                });
            } else if (diffDays <= 3 && diffDays >= 0) {
                notifs.push({
                    id: `payment-due-soon-${payment.id}`,
                    type: "payment",
                    severity: "warning",
                    title: `${payment.name} is due soon`,
                    message: `${payment.name} is due ${diffDays === 0 ? "today" : `in ${diffDays} day${diffDays !== 1 ? "s" : ""}`}`,
                    icon: "calendar-clock",
                    screen: "PlannedPaymentDetailsScreen",
                    params: { paymentId: payment.id },
                    timestamp: dueDate,
                });
            }
        });

        return notifs
            .filter((n) => !dismissedIds.includes(n.id))
            .sort((a, b) => {
                const severityOrder = { error: 0, warning: 1, info: 2 };
                if (a.severity !== b.severity) return severityOrder[a.severity] - severityOrder[b.severity];
                return b.timestamp - a.timestamp;
            });
    }, [budgets, plannedPayments, dismissedIds]);

    const dismissNotification = useCallback((id) => {
        setDismissedIds((prev) => [...prev, id]);
    }, []);

    const dismissAll = useCallback(() => {
        setDismissedIds(notifications.map((n) => n.id));
    }, [notifications]);

    const unreadCount = notifications.length;

    return {
        notifications,
        unreadCount,
        isLoading: budgetsLoading || paymentsLoading,
        dismissNotification,
        dismissAll,
    };
};

export default useNotifications;
