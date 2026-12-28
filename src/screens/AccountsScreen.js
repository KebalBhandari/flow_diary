import { useMemo, useEffect, useState, useCallback } from "react";
import {
  View,
  StyleSheet,
  RefreshControl,
  Platform,
  StatusBar,
  FlatList,
  TouchableOpacity,
} from "react-native";
import {
  FAB,
  Text,
  ActivityIndicator,
  Icon,
} from "react-native-paper";
import { useFocusEffect } from "@react-navigation/native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useAccounts } from "../hooks/useAccounts";
import {
  useTransactions,
  useDeleteTransaction,
} from "../hooks/useTransactions";
import {
  calculateTotalBalance,
  calculateTotalByType,
  formatCurrency,
  getCurrencySymbol,
} from "../utils/formatters";
import { accountTypeName, balanceText, totalOwed } from "../utils/liability";
import { useExchangeRates } from "../utils/currencyConverter";
import { TRANSACTION_TYPES } from "../config/constants";
import { DashboardHeader } from "../components/DashboardHeader";
import useAuthStore from "../store/authStore";
import usePrivacyStore from "../store/privacyStore";
import useTheme from "../store/themeStore";
import { useLayout, useTabletType } from "../hooks/useLayout";

import { type } from "../config/theme";
import { appAlert } from "../components/Dialog";
import { AccountWatermark, FlowWaves } from "../components/CardArt";
const STATUSBAR_HEIGHT =
  Platform.OS === "ios" ? 44 : StatusBar.currentHeight || 0;

const AccountScreen = ({ navigation, route }) => {
  const getAccountIcon = (type) => {
    const icons = {
      checking: "bank",
      savings: "piggy-bank",
      credit: "credit-card",
      investment: "chart-line",
      cash: "cash",
    };
    return icons[type] || "wallet";
  };

  const { currentTheme: theme } = useTheme();
  const hidden = usePrivacyStore((st) => st.hideAmounts);
  const baseCurrency = useAuthStore((st) => st.userProfile?.currency) || "USD";
  const [refreshing, setRefreshing] = useState(false);
  const [scrollKey, setScrollKey] = useState(0);
  const columns = useLayout().twoColumns ? 2 : 1;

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

  const { rates, isLoading: ratesLoading } = useExchangeRates();

  const deleteTx = useDeleteTransaction();

  useFocusEffect(
    useCallback(() => {
      setScrollKey((prev) => prev + 1);
      handleRefresh();
    }, [])
  );

  useEffect(() => {
    if (route.params?.refresh) {
      handleRefresh();
      navigation.setParams({ refresh: false });
    }
  }, [route.params?.refresh]);

  useEffect(() => {
    if (accountsError) {
      appAlert(
        "Error",
        `Failed to load accounts: ${accountsError.message || "Unknown error"}`
      );
    }
  }, [accountsError]);

  const total = useMemo(
    () => calculateTotalBalance(accounts, baseCurrency, rates),
    [accounts, baseCurrency, rates]
  );
  const owed = useMemo(() => totalOwed(accounts, baseCurrency, rates), [accounts, baseCurrency, rates]);
  const income = useMemo(
    () =>
      calculateTotalByType(
        transactions,
        TRANSACTION_TYPES.INCOME,
        baseCurrency,
        rates
      ),
    [transactions, baseCurrency, rates]
  );
  const expense = useMemo(
    () =>
      calculateTotalByType(
        transactions,
        TRANSACTION_TYPES.EXPENSE,
        baseCurrency,
        rates
      ),
    [transactions, baseCurrency, rates]
  );
  const net = income - expense;

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([refetchAccounts(), refetchTransactions()]);
    } catch (error) {
      console.error("Error refreshing data:", error);
    } finally {
      setRefreshing(false);
    }
  };

  const handleAddAccount = () => {
    navigation.navigate("AddAccountScreen");
  };

  const handleAccountPress = (account) => {
    navigation.navigate("AccountDetailsScreen", { accountId: account.id });
  };

  const styles = useTabletType(getStyles(theme));
  const mainMoney = (amount) => {
    const symbol = getCurrencySymbol(baseCurrency);
    return hidden ? `${symbol} ••••` : formatCurrency(amount, baseCurrency, symbol);
  };

  if (accountsLoading && !refreshing && accounts.length === 0) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
        <Text style={styles.loadingText}>Loading your accounts...</Text>
      </View>
    );
  }

  const AccountItem = ({ item, index }) => (
    <View style={[styles.cardWrap, columns === 2 && (index % 2 ? styles.cardRight : styles.cardLeft)]}>
    <TouchableOpacity
      style={styles.accountCard}
      onPress={() => handleAccountPress(item)}
      activeOpacity={0.7}
    >
      <AccountWatermark
        kind={item.type}
        color={item.type === "credit" ? theme.colors.onSurfaceVariant : theme.colors.primary}
      />
      <View style={styles.accountCardContent}>
        <View style={styles.accountLeft}>
          <View
            style={[
              styles.accountIconContainer,
              { backgroundColor: theme.colors.primaryContainer },
            ]}
          >
            <Icon
              source={getAccountIcon(item.type)}
              size={20}
              color={theme.colors.primary}
            />
          </View>
          <View style={styles.accountInfo}>
            <Text style={styles.accountName} numberOfLines={1}>
              {item.name}
            </Text>
            <Text style={styles.accountType}>
              {accountTypeName(item.type)}
            </Text>
          </View>
        </View>

        <View style={styles.accountRight}>
          <Text style={styles.accountAmount}>
            {hidden ? `${item.symbol || item.currency} ••••` : balanceText(item)}
          </Text>
          <View
            style={[
              styles.currencyChip,
              { backgroundColor: theme.colors.surfaceVariant },
            ]}
          >
            <Text
              style={[styles.currencyText, { color: theme.colors.onSurface }]}
            >
              {item.currency}
            </Text>
          </View>
        </View>
      </View>

      <MaterialCommunityIcons
        name="chevron-right"
        size={20}
        color={theme.colors.onSurfaceVariant}
        style={styles.arrowIcon}
      />

    </TouchableOpacity>
    </View>
  );

  const renderListHeader = () => (
    <>
      <View style={styles.balanceCard}>
        <FlowWaves color={theme.colors.primary} />
        <View style={styles.balanceCardHeader}>
          <View
            style={[
              styles.balanceIconContainer,
              { backgroundColor: theme.colors.primaryContainer },
            ]}
          >
            <MaterialCommunityIcons
              name="wallet"
              size={20}
              color={theme.colors.primary}
            />
          </View>
          <Text style={styles.balanceLabel}>Total balance</Text>
        </View>
        <Text style={styles.balanceAmount}>
          {mainMoney(total)}
        </Text>
        {owed > 0 && (
          <View style={styles.splitRow}>
            <View style={styles.splitItem}>
              <Text style={styles.balanceLabel}>You have</Text>
              <Text style={styles.splitAmount}>{mainMoney(total + owed)}</Text>
            </View>
            <View style={styles.splitItem}>
              <Text style={styles.balanceLabel}>You owe on cards</Text>
              <Text style={[styles.splitAmount, { color: theme.colors.error }]}>{mainMoney(owed)}</Text>
            </View>
          </View>
        )}
        <View style={styles.balanceFooter}>
          <View style={styles.accountCountBadge}>
            <MaterialCommunityIcons
              name="bank"
              size={14}
              color={theme.colors.onSurfaceVariant}
            />
            <Text style={styles.accountCountText}>
              {accounts.length} {accounts.length === 1 ? "Account" : "Accounts"}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Your accounts</Text>
        <Text style={styles.sectionSubtitle}>
          Manage all your financial accounts
        </Text>
      </View>
    </>
  );

  const renderEmptyList = () => (
    <View style={styles.emptyContainer}>
      <View
        style={[
          styles.emptyIconContainer,
          { backgroundColor: theme.colors.surfaceVariant },
        ]}
      >
        <MaterialCommunityIcons
          name="bank-plus"
          size={40}
          color={theme.colors.onSurfaceVariant}
        />
      </View>
      <Text style={styles.emptyTitle}>No accounts yet</Text>
      <Text style={styles.emptySubtitle}>
        Add your first account to start tracking your finances
      </Text>
      <TouchableOpacity
        style={[styles.addButton, { backgroundColor: theme.colors.primary }]}
        onPress={handleAddAccount}
      >
        <MaterialCommunityIcons
          name="plus"
          size={18}
          color={theme.colors.onPrimary}
        />
        <Text style={[styles.addButtonText, { color: theme.colors.onPrimary }]}>
          Add account
        </Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <View style={styles.container}>
      <DashboardHeader
        title="Accounts"
        onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
        onNotificationsPress={() => navigation.navigate("NotificationsScreen")}
      />

      <FlatList
        key={`${scrollKey}-${columns}`}
        numColumns={columns}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={[theme.colors.primary]}
            tintColor={theme.colors.primary}
          />
        }
        data={accounts}
        keyExtractor={(item) => item.id}
        renderItem={({ item, index }) => <AccountItem item={item} index={index} />}
        ListHeaderComponent={renderListHeader()}
        ListEmptyComponent={renderEmptyList()}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      />

      <FAB
        icon="plus"
        style={[styles.fab, { backgroundColor: theme.colors.primary }]}
        onPress={handleAddAccount}
        color={theme.colors.onPrimary}
        size="medium"
      />
    </View>
  );
};

const getStyles = (theme) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    scrollContent: {
      paddingBottom: 100,
      flexGrow: 1,
    },
    fab: {
      position: "absolute",
      right: 20,
      bottom: 20,
      borderRadius: 16,
    },
    loadingContainer: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: theme.colors.background,
    },
    loadingText: {
      marginTop: 16,
      color: theme.colors.onSurfaceVariant,
      fontSize: 14,
    },

    balanceCard: {
      overflow: "hidden",
      marginHorizontal: 16,
      marginTop: 12,
      marginBottom: 24,
      padding: 20,
      backgroundColor: theme.colors.surface,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: theme.colors.outline + "30",
    },
    balanceCardHeader: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: 12,
      gap: 12,
    },
    balanceIconContainer: {
      width: 36,
      height: 36,
      borderRadius: 10,
      justifyContent: "center",
      alignItems: "center",
    },
    balanceLabel: {
      fontSize: 13,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurfaceVariant,
    },
    balanceAmount: {
      fontSize: 32,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
      marginBottom: 12,
    },
    splitRow: {
      flexDirection: "row",
      gap: 16,
      marginBottom: 16,
    },
    splitItem: {
      flex: 1,
    },
    splitAmount: {
      fontSize: 16,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
      marginTop: 4,
    },
    balanceFooter: {
      flexDirection: "row",
      alignItems: "center",
    },
    accountCountBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      backgroundColor: theme.colors.surfaceVariant,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 20,
    },
    accountCountText: {
      fontSize: 12,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurfaceVariant,
    },

    sectionHeader: {
      paddingHorizontal: 20,
      marginBottom: 16,
    },
    sectionTitle: {
      fontSize: 16,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
      marginBottom: 4,
    },
    sectionSubtitle: {
      fontSize: 12,
      color: theme.colors.onSurfaceVariant,
    },

    cardLeft: { width: "50%", marginHorizontal: 0, paddingLeft: 16, paddingRight: 6 },
    cardRight: { width: "50%", marginHorizontal: 0, paddingLeft: 6, paddingRight: 16 },
    accountCard: {
      overflow: "hidden",
      flexDirection: "row",
      alignItems: "center",
      padding: 16,
      backgroundColor: theme.colors.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: theme.colors.outline + "20",
    },
    accountCardContent: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    accountLeft: {
      flexDirection: "row",
      alignItems: "center",
      flex: 1,
    },
    accountIconContainer: {
      width: 44,
      height: 44,
      borderRadius: 12,
      justifyContent: "center",
      alignItems: "center",
      marginRight: 12,
    },
    accountInfo: {
      flex: 1,
    },
    accountName: {
      fontSize: 14,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
      marginBottom: 2,
    },
    accountType: {
      fontSize: 11,
      color: theme.colors.onSurfaceVariant,
      fontFamily: type.uiMedium,
    },
    accountRight: {
      alignItems: "flex-end",
    },
    accountAmount: {
      fontSize: 15,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
      marginBottom: 4,
    },
    currencyChip: {
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 6,
    },
    currencyText: {
      fontSize: 10,
      fontFamily: type.uiMedium,
    },
    arrowIcon: {
      marginLeft: 8,
    },
    cardWrap: {
      marginHorizontal: 16,
      marginBottom: 12,
    },

    emptyContainer: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: 40,
      paddingTop: 40,
    },
    emptyIconContainer: {
      width: 80,
      height: 80,
      borderRadius: 24,
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 20,
    },
    emptyTitle: {
      fontSize: 18,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
      marginBottom: 8,
    },
    emptySubtitle: {
      fontSize: 13,
      color: theme.colors.onSurfaceVariant,
      textAlign: "center",
      marginBottom: 24,
      lineHeight: 20,
    },
    addButton: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      paddingHorizontal: 20,
      paddingVertical: 12,
      borderRadius: 12,
    },
    addButtonText: {
      fontSize: 14,
      fontFamily: type.uiMedium,
    },
  });

export default AccountScreen;
