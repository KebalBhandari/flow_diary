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
import { isLiability, totalOwed } from "../utils/liability";
import { homeNetWorth, lastDays, mainAccounts } from "../utils/balanceSheet";
import { convertCurrency, useExchangeRates } from "../utils/currencyConverter";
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
import { CreditCardSummary } from "../components/CreditCards";
import { NetWorthChart, WeekBars } from "../components/AnalyticsCharts";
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
import { PAGE_EDGE, SectionHeader } from "../components/SectionHeader";
import usePrivacyStore from "../store/privacyStore";
import { categoryNameOf } from "../utils/categoryTree";
import { useShortAmounts } from "../store/amountStore";
import useHomeLayout, { HOME_SECTIONS } from "../store/homeLayoutStore";
import { useLedger } from "../hooks/useLedger";
import { saveWidgetSnapshot } from "../widgets/widgetData";
import { setAvatarTarget, clearAvatarTarget } from "../utils/morphTarget";
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import { appAlert } from "../components/Dialog";

const Enter = ({ index, children }) => {
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withDelay(60 * index, withTiming(1, { duration: 420 }));
  }, []);
  const style = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ translateY: 25 * (1 - progress.value) }],
  }));
  return <Animated.View style={style}>{children}</Animated.View>;
};

const STATUSBAR_HEIGHT =
  Platform.OS === "ios" ? 44 : StatusBar.currentHeight || 0;

const Dashboard = ({ navigation, route }) => {
  const { currentTheme: theme } = useTheme();
  const profileCurrency = useAuthStore((st) => st.userProfile?.currency);
  const { twoColumns } = useLayout();
  const [refreshing, setRefreshing] = useState(false);
  const scrollRef = useRef(null);
  const hideAmounts = usePrivacyStore((st) => st.hideAmounts);
  useShortAmounts();
  const toggleHideAmounts = usePrivacyStore((st) => st.toggleHideAmounts);
  const baseCurrency = profileCurrency || "USD";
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
  const { transactions: ledger, refetch: refetchLedger } = useLedger();
  const homeAccounts = useMemo(() => mainAccounts(accounts, ledger), [accounts, ledger]);
  const { order, hidden: hiddenSections } = useHomeLayout();
  const cards = useMemo(() => accounts.filter(isLiability), [accounts]);
  const today = new Date().toDateString();
  const toBase = useCallback(
    (amount, from) => (!from || from === baseCurrency ? amount : convertCurrency(amount, from, baseCurrency, rates)),
    [baseCurrency, rates],
  );
  const week = useMemo(() => lastDays({ transactions: ledger, toBase, count: 14 }), [ledger, toBase, today]);
  const worth = useMemo(() => homeNetWorth({ accounts, transactions: ledger, toBase }), [accounts, ledger, toBase, today]);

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
            message: hideAmounts ? "Spending is over the limit" : `Over by ${formatCurrency(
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

          const categoryName = categoryNameOf(categories, payment);

          alertsList.push({
            id: `payment-${payment.id}`,
            type: "info",
            icon: "calendar-clock",
            title: `${payment.name} due ${whenText}`,
            message: hideAmounts ? categoryName : `${payment.type === "expense" ? "-" : "+"}${formatCurrency(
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
      await Promise.all([refetchAccounts(), refetchTransactions(), refetchMonth(), refetchLedger()]);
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
    <Enter index={0}>
      <BalanceCard
        totalBalance={total}
        owed={owed}
        currency={baseCurrency}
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
    </Enter>
  );
  const quickLinks = (
    <Enter index={1}>
      <QuickLinks navigation={navigation} />
    </Enter>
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
    <Enter index={2}>
      <AccountsList
        accounts={homeAccounts}
        total={accounts.length}
        onViewAll={() => navigation.navigate("Accounts")}
        onAddAccount={handleAddAccount}
        onAccountPress={handleAccountPress}
        theme={theme}
      />
    </Enter>
  );
  const recent = (
    <Enter index={3}>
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
    </Enter>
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
  const symbol = getCurrencySymbol(baseCurrency);
  const money = (v) => (hideAmounts ? `${symbol} ••••` : formatCurrency(v, baseCurrency, symbol));
  const chartProps = { money, symbol, hidden: hideAmounts, theme };

  const sections = {
    alerts: alertCards,
    accounts: accountsGrid,
    cards: cards.length > 0 && (
      <CreditCardSummary
        accounts={cards}
        toBase={toBase}
        onOpen={handleAccountPress}
        onSetLimit={(account) => navigation.navigate("AddAccountScreen", { accountId: account.id, accountData: account })}
        theme={theme}
      />
    ),
    week: (
      <View style={styles.chartSection}>
        <SectionHeader title="Last 7 days" actionLabel="Analytics" onAction={() => navigation.navigate("AnalyticsScreen")} theme={theme} />
        {week.slice(-7).some((d) => d.expense > 0) ? (
          <WeekBars days={week} {...chartProps} />
        ) : (
          <View style={styles.quietCard}>
            <Text style={styles.nothingText}>No spending in the last 7 days</Text>
          </View>
        )}
      </View>
    ),
    recent,
    netWorth: accounts.length > 0 && worth.points.length > 0 && (
      <View style={styles.chartSection}>
        <SectionHeader title="Net worth" actionLabel="Balance sheet" onAction={() => navigation.navigate("BalanceSheetScreen")} theme={theme} />
        <NetWorthChart points={worth.points} unit={worth.unit} {...chartProps} />
      </View>
    ),
    trend,
    convert: <CurrencyConverter baseCurrency={baseCurrency} navigation={navigation} />,
  };
  const shown = order.filter((key) => !hiddenSections.includes(key));
  const sideOf = Object.fromEntries(HOME_SECTIONS.map((x) => [x.key, x.side]));
  const renderSections = (side) => shown.filter((key) => sections[key] && (!side || sideOf[key] === side)).map((key) => <View key={key}>{sections[key]}</View>);
  const bothSides = twoColumns && ["left", "right"].every((side) => shown.some((key) => sections[key] && sideOf[key] === side));
  const fixedTop = (
    <>
      <View style={styles.balanceSection}>{balanceCard}</View>
      {quickLinks}
    </>
  );

  return (
    <View style={styles.container}>
      <View style={twoColumns && styles.pageWide}>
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

        {bothSides ? (
          <View style={[styles.pageWide, styles.columns]}>
            <View style={[styles.column, styles.columnLeft]}>
              {fixedTop}
              {renderSections("left")}
            </View>
            <View style={[styles.column, styles.columnRight]}>
              {renderSections("right")}
            </View>
          </View>
        ) : (
          <>
            {fixedTop}
            {renderSections()}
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
    balanceSection: {
      marginBottom: 20,
    },
    chartSection: {
      marginBottom: 28,
    },
    quietCard: {
      marginHorizontal: PAGE_EDGE,
      padding: 20,
      borderRadius: 20,
      backgroundColor: theme.colors.surface,
    },
    nothingText: {
      fontFamily: type.ui,
      fontSize: 14,
      color: theme.colors.onSurfaceVariant,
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
