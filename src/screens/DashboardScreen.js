import { useMemo, useEffect, useState, useCallback, useRef } from "react";
import { useFocusEffect } from "@react-navigation/native";
import {
  View,
  StyleSheet,
  ScrollView,
  RefreshControl,
  Platform,
  StatusBar,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { FAB, Text, ActivityIndicator, IconButton } from "react-native-paper";
import { useAccounts } from "../hooks/useAccounts";
import {
  useTransactions,
  useDeleteTransaction,
} from "../hooks/useTransactions";
import {
  calculateTotalBalance,
  calculateTotalByType,
  getCurrencySymbol,
  formatCurrency,
} from "../utils/formatters";
import { totalOwed } from "../utils/liability";
import { useExchangeRates } from "../utils/currencyConverter";
import { TRANSACTION_TYPES } from "../config/constants";
import { DashboardHeader } from "../components/DashboardHeader";
import { ProfileIdentity } from "../components/ProfileIdentity";
import { OfflineNotice } from "../components/OfflineNotice";
import { AccountsList } from "../components/AccountsList";
import { CurrencyConverter } from "../components/CurrencyConverter";
import { RecentTransactions } from "../components/RecentTransactions";
import { BalanceTrend } from "../components/BalanceTrend";
import { BalanceCard } from "../components/BalanceCard";
import AlertCard from "../components/AlertCard";
import QuickLinks from "../components/QuickLinks";
import useAuthStore from "../store/authStore";
import useTheme from "../store/themeStore";
import { type } from "../config/theme";
import { useBalanceTrend } from "../hooks/useBalanceTrend";
import { useBudgets } from "../hooks/useBudgets";
import { usePlannedPayments } from "../hooks/usePlannedPayments";
import useNotifications from "../hooks/useNotifications";
import { useAutoRecordPayments } from "../hooks/useAutoRecordPayments";
import { useCategories } from "../hooks/useCategories";
import { useLayout, PAGE_MAX } from "../hooks/useLayout";
import { PAGE_EDGE } from "../components/SectionHeader";
import usePrivacyStore from "../store/privacyStore";
import { saveWidgetSnapshot } from "../widgets/widgetData";
import { setAvatarTarget, clearAvatarTarget } from "../utils/morphTarget";
import Animated, { FadeInDown } from "react-native-reanimated";
import { appAlert } from "../components/Dialog";

const enter = (i) => FadeInDown.duration(420).delay(60 * i);

const STATUSBAR_HEIGHT =
  Platform.OS === "ios" ? 44 : StatusBar.currentHeight || 0;

const Dashboard = ({ navigation, route }) => {
  const { currentTheme: theme } = useTheme();
  const profileCurrency = useAuthStore((st) => st.userProfile?.currency);
  const { twoColumns } = useLayout();
  const [refreshing, setRefreshing] = useState(false);
  const scrollRef = useRef(null);
  const hideAmounts = usePrivacyStore((st) => st.hideAmounts);
  const toggleHideAmounts = usePrivacyStore((st) => st.toggleHideAmounts);
  const [baseCurrency, setBaseCurrency] = useState(
    profileCurrency || "USD",
  );
  const [dismissedAlerts, setDismissedAlerts] = useState([]);
  const [alertsInitialized, setAlertsInitialized] = useState(false);
  const { unreadCount: notificationCount } = useNotifications();

  useAutoRecordPayments();

  useEffect(() => {
    const loadDismissedAlerts = async () => {
      try {
        const stored = await AsyncStorage.getItem(
          "@dismissed_dashboard_alerts",
        );
        if (stored) {
          setDismissedAlerts(JSON.parse(stored));
        }
      } catch (error) {
        console.error("Failed to load dismissed alerts:", error);
      } finally {
        setAlertsInitialized(true);
      }
    };
    loadDismissedAlerts();
  }, []);

  useEffect(() => {
    if (!alertsInitialized) return;
    const saveDismissedAlerts = async () => {
      try {
        await AsyncStorage.setItem(
          "@dismissed_dashboard_alerts",
          JSON.stringify(dismissedAlerts),
        );
      } catch (error) {
        console.error("Failed to save dismissed alerts:", error);
      }
    };
    saveDismissedAlerts();
  }, [dismissedAlerts, alertsInitialized]);

  const {
    accounts,
    isLoading: accountsLoading,
    error: accountsError,
    refetch: refetchAccounts,
  } = useAccounts();

  const favoriteAccounts = useMemo(() => accounts.filter((a) => a.favorite), [accounts]);
  const homeAccounts = favoriteAccounts.length ? favoriteAccounts : accounts;

  const {
    transactions,
    refetch: refetchTransactions,
    isLoading: transactionsLoading,
  } = useTransactions({ limit: 10 });

  const monthRange = useMemo(() => {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
    return { startDate: start.toISOString(), endDate: end.toISOString(), limit: 5000 };
  }, []);
  const {
    transactions: monthTransactions,
    refetch: refetchMonth,
    isLoading: monthLoading,
  } = useTransactions(monthRange);

  const { rates, isLoading: ratesLoading } = useExchangeRates();
  const { balanceTrend } = useBalanceTrend();
  const deleteTx = useDeleteTransaction();

  const { budgets } = useBudgets();
  const { plannedPayments } = usePlannedPayments();
  const { categories } = useCategories();

  const alerts = useMemo(() => {
    const alertsList = [];

    if (budgets && budgets.length > 0) {
      budgets.forEach((budget) => {
        const spentAmount = budget.spentAmount || 0;
        const allocatedAmount = budget.allocatedAmount || 0;
        const progress =
          allocatedAmount > 0 ? spentAmount / allocatedAmount : 0;

        if (
          spentAmount > allocatedAmount &&
          !dismissedAlerts.includes(`budget-over-${budget.id}`)
        ) {
          alertsList.push({
            id: `budget-over-${budget.id}`,
            type: "error",
            icon: "alert-circle-outline",
            title: `${budget.name} is over budget`,
            message: `Over by ${formatCurrency(
              spentAmount - allocatedAmount,
              budget.currency || baseCurrency,
              getCurrencySymbol(budget.currency || baseCurrency),
            )}`,
            actionText: "View budget",
            onPress: () => navigation.navigate("Plan", { tab: "budgets" }),
          });
        } else if (
          progress >= 0.75 &&
          progress < 1 &&
          !dismissedAlerts.includes(`budget-warn-${budget.id}`)
        ) {
          alertsList.push({
            id: `budget-warn-${budget.id}`,
            type: "warning",
            icon: "alert-outline",
            title: `${budget.name} is near its limit`,
            message: `${Math.round(progress * 100)}% of the budget used`,
            actionText: "View budget",
            onPress: () => navigation.navigate("Plan", { tab: "budgets" }),
          });
        }
      });
    }

    if (plannedPayments && plannedPayments.length > 0) {
      const now = new Date();
      now.setHours(0, 0, 0, 0);
      const threeDaysFromNow = new Date(now);
      threeDaysFromNow.setDate(now.getDate() + 3);

      plannedPayments.forEach((payment) => {
        if (!payment.showInDashboard || payment.active === false) return;

        const paymentDate = new Date(payment.date);
        paymentDate.setHours(0, 0, 0, 0);

        if (
          paymentDate <= threeDaysFromNow &&
          !dismissedAlerts.includes(`payment-${payment.id}`)
        ) {
          const isToday = paymentDate.toDateString() === now.toDateString();
          const isTomorrow =
            paymentDate.toDateString() ===
            new Date(now.getTime() + 24 * 60 * 60 * 1000).toDateString();

          let whenText = "";
          if (isToday) {
            whenText = "today";
          } else if (isTomorrow) {
            whenText = "tomorrow";
          } else {
            whenText = paymentDate.toLocaleDateString("en-US", {
              weekday: "short",
              month: "short",
              day: "numeric",
            });
          }

          const categoryName =
            categories?.find((c) => c.id === payment.category)?.name ||
            payment.category ||
            "Uncategorized";

          alertsList.push({
            id: `payment-${payment.id}`,
            type: "info",
            icon: "calendar-clock",
            title: `${payment.name} due ${whenText}`,
            message: `${payment.type === "expense" ? "-" : "+"}${formatCurrency(
              payment.amount,
              payment.currency,
              payment.symbol,
            )} · ${categoryName}`,
            actionText: "View payment",
            onPress: () =>
              navigation.navigate("PlannedPaymentDetailsScreen", {
                paymentId: payment.id,
              }),
          });
        }
      });
    }

    return alertsList.slice(0, 3);
  }, [budgets, plannedPayments, dismissedAlerts, baseCurrency, navigation]);

  const handleDismissAlert = (alertId) => {
    setDismissedAlerts((prev) => [...prev, alertId]);
  };

  const avatarRef = useRef(null);
  useFocusEffect(
    useCallback(() => {
      setAvatarTarget(avatarRef);
      return () => clearAvatarTarget(avatarRef);
    }, []),
  );

  useFocusEffect(
    useCallback(() => {
      const updateCurrency = async () => {
        const userDataString = await AsyncStorage.getItem("userData");
        if (userDataString) {
          const userData = JSON.parse(userDataString);
          if (userData.currency && userData.currency !== baseCurrency) {
            setBaseCurrency(userData.currency);
          }
        }
      };
      updateCurrency();
    }, []),
  );

  useEffect(() => {
    if (route.params?.refresh) {
      scrollRef.current?.scrollTo({ y: 0, animated: true });
      navigation.setParams({ refresh: false });
    }
  }, [route.params?.refresh]);

  useEffect(() => {
    if (accountsError) {
      appAlert(
        "Error",
        `Failed to load accounts: ${accountsError.message || "Unknown error"}`,
      );
    }
  }, [accountsError]);

  const total = useMemo(() => {
    if (!accounts?.length || !rates) return 0;
    return calculateTotalBalance(accounts, baseCurrency, rates);
  }, [accounts, baseCurrency, rates]);

  const owed = useMemo(() => totalOwed(accounts, baseCurrency, rates || {}), [accounts, baseCurrency, rates]);

  const income = useMemo(() => {
    if (!monthTransactions?.length || !rates || !baseCurrency) return 0;
    return calculateTotalByType(monthTransactions, TRANSACTION_TYPES.INCOME, baseCurrency, rates);
  }, [monthTransactions, baseCurrency, rates]);

  const expense = useMemo(() => {
    if (!monthTransactions?.length || !rates || !baseCurrency) return 0;
    return calculateTotalByType(monthTransactions, TRANSACTION_TYPES.EXPENSE, baseCurrency, rates);
  }, [monthTransactions, baseCurrency, rates]);

  useEffect(() => {
    if (accountsLoading || !rates) return;
    saveWidgetSnapshot({
      balance: total,
      income,
      expense,
      currency: baseCurrency,
      symbol: getCurrencySymbol(baseCurrency),
      hidden: hideAmounts,
    }).catch(() => {});
  }, [total, income, expense, baseCurrency, hideAmounts, accountsLoading, rates]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([refetchAccounts(), refetchTransactions(), refetchMonth()]);
    } catch (error) {
      console.error("Error refreshing data:", error);
    } finally {
      setRefreshing(false);
    }
  };

  const delTx = (id) => deleteTx.mutateAsync(id);

  const handleAddTransaction = () => {
    navigation.navigate("AddTransactionScreen");
  };

  const handleAddAccount = () => {
    navigation.navigate("AddAccountScreen");
  };

  const handleAccountPress = (account) => {
    navigation.navigate("AccountDetailsScreen", { accountId: account.id });
  };

  const styles = getStyles(theme);

  if (accountsLoading && !refreshing && accounts.length === 0) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="small" color={theme.colors.primary} />
        <Text style={styles.loadingText}>Loading accounts</Text>
      </View>
    );
  }

  const balanceCard = (
    <Animated.View entering={enter(0)}>
      <BalanceCard
        totalBalance={total}
        owed={owed}
        currency={baseCurrency}
        accountCount={accounts?.length || 0}
        income={income}
        expense={expense}
        monthLabel="This month"
        isLoading={monthLoading && !refreshing}
        hidden={hideAmounts}
        onToggleHidden={toggleHideAmounts}
        onCurrencyPress={() => navigation.navigate("ProfileScreen")}
        onMoneyInPress={() => navigation.navigate("Transaction")}
        onMoneyOutPress={() => navigation.navigate("Transaction")}
        theme={theme}
      />
    </Animated.View>
  );
  const quickLinks = (
    <Animated.View entering={enter(1)}>
      <QuickLinks navigation={navigation} />
    </Animated.View>
  );
  const alertCards = alerts.length > 0 && (
    <View style={styles.alertsSection}>
      {alerts.map((alert) => (
        <AlertCard
          key={alert.id}
          type={alert.type}
          icon={alert.icon}
          title={alert.title}
          message={alert.message}
          actionText={alert.actionText}
          onPress={alert.onPress}
          onDismiss={() => handleDismissAlert(alert.id)}
        />
      ))}
    </View>
  );
  const accountsGrid = (
    <Animated.View entering={enter(2)}>
      <AccountsList
        accounts={homeAccounts}
        title={favoriteAccounts.length ? "Favourite accounts" : "Accounts"}
        meta={favoriteAccounts.length ? `${favoriteAccounts.length} of ${accounts.length}` : undefined}
        isLoading={accountsLoading && !refreshing}
        onViewAll={() => navigation.navigate("Accounts")}
        onAddAccount={handleAddAccount}
        onAccountPress={handleAccountPress}
        baseCurrency={baseCurrency}
        exchangeRates={rates}
        theme={theme}
      />
    </Animated.View>
  );
  const recent = (
    <Animated.View entering={enter(3)}>
      <RecentTransactions
        transactions={transactions}
        isLoading={transactionsLoading && !refreshing}
        onViewAll={() => navigation.navigate("Transaction")}
        onTransactionPress={(transaction) =>
          navigation.navigate("TransactionDetailsScreen", {
            transactionId: transaction.id,
          })
        }
        onDeleteTransaction={delTx}
        baseCurrency={baseCurrency}
        exchangeRates={rates}
        theme={theme}
        categories={categories}
      />
    </Animated.View>
  );
  const trend = (
    <BalanceTrend
      data={balanceTrend}
      currency={baseCurrency}
      onViewMore={() =>
        navigation.navigate("BalanceTrendDetailsScreen", {
          currency: baseCurrency,
        })
      }
      theme={theme}
    />
  );
  const converter = <CurrencyConverter baseCurrency={baseCurrency} navigation={navigation} />;

  return (
    <View style={styles.container}>
      <View style={twoColumns && [styles.pageWide, styles.headerWide]}>
        <DashboardHeader
          title=""
          leading={<ProfileIdentity onPress={() => navigation.navigate("ProfileScreen")} avatarRef={avatarRef} />}
          onNotificationsPress={() => navigation.navigate("NotificationsScreen")}
          notificationCount={notificationCount}
        />
      </View>

      <ScrollView
        ref={scrollRef}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={[theme.colors.primary]}
            tintColor={theme.colors.primary}
          />
        }
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <View style={twoColumns && styles.pageWide}>
          <OfflineNotice onPress={() => navigation.navigate("ExchangeRatesScreen")} />
        </View>

        {twoColumns ? (
          <View style={[styles.pageWide, styles.columns]}>
            <View style={[styles.column, styles.columnLeft]}>
              {balanceCard}
              {quickLinks}
              {alertCards}
              {trend}
            </View>
            <View style={[styles.column, styles.columnRight]}>
              {accountsGrid}
              {recent}
              {converter}
            </View>
          </View>
        ) : (
          <>
            {balanceCard}
            {quickLinks}
            {alertCards}
            {accountsGrid}
            {recent}
            {trend}
            {converter}
          </>
        )}
      </ScrollView>

    </View>
  );
};

const WIDE_PAD = 12;

const getStyles = (theme) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    scrollContent: {
      paddingTop: 4,
      paddingBottom: 96,
    },
    pageWide: {
      width: "100%",
      maxWidth: PAGE_MAX,
      alignSelf: "center",
      paddingHorizontal: WIDE_PAD,
    },
    columns: {
      flexDirection: "row",
    },
    column: {
      flex: 1,
      minWidth: 0,
    },
    columnLeft: {
      marginRight: 12 - PAGE_EDGE,
    },
    columnRight: {
      marginLeft: 12 - PAGE_EDGE,
    },
    headerWide: {
      paddingRight: WIDE_PAD + 8,
    },
    alertsSection: {
      marginBottom: 20,
    },
    fab: {
      position: "absolute",
      right: 20,
      bottom: 20,
      backgroundColor: theme.colors.primary,
      borderRadius: 16,
      elevation: 2,
    },
    loadingContainer: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: theme.colors.background,
    },
    loadingText: {
      marginTop: 12,
      color: theme.colors.onSurfaceVariant,
      fontSize: 14,
    },
  });

export default Dashboard;
