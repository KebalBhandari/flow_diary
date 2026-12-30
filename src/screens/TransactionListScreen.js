import React, { useEffect, useState, useMemo, useCallback, useRef } from "react";
import {
  View,
  StyleSheet,
  Dimensions,
  RefreshControl,
  TouchableOpacity,
  Platform,
  StatusBar,
  FlatList,
  TextInput,
  Animated,
} from "react-native";
import {
  ActivityIndicator,
  FAB,
  Text,
  Button,
} from "react-native-paper";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import useTheme from "../store/themeStore";
import { useLayout, usePageWidth, COLUMN_MAX, PageCap } from "../hooks/useLayout";
import { Segmented } from "../components/ui";
import TransactionDetailsScreen from "./TransactionDetailsScreen";
import { formatCurrency } from "../utils/formatters";
import { categoryNameOf } from "../utils/categoryTree";
import usePrivacyStore from "../store/privacyStore";
import { useShortAmounts } from "../store/amountStore";
import { localDay } from "../utils/csvFormat";
import { ALL_TIME, periodLabel, periodRange } from "../utils/dateRange";
import { FilterDialog } from "../components/FilterDialog";
import { ExportDialog, useTransactionExport } from "../components/ExportDialog";
import { useTransactions } from "../hooks/useTransactions";
import { useCategories } from "../hooks/useCategories";
import { DashboardHeader } from "../components/DashboardHeader";
import { ProfileIdentity } from "../components/ProfileIdentity";

import { type } from "../config/theme";
const { width: SCREEN_WIDTH } = Dimensions.get("window");
const STATUSBAR_HEIGHT =
  Platform.OS === "ios" ? 44 : StatusBar.currentHeight || 0;

const getTransactionIcon = (type, category) => {
  if (type === "income") return "arrow-up";
  if (type === "expense") return "arrow-down";
  if (type === "transfer") return "swap-horizontal";

  const categoryIcons = {
    food: "food",
    shopping: "shopping",
    transportation: "car",
    entertainment: "movie",
    healthcare: "hospital",
    bills: "file-document",
    salary: "cash",
    investment: "chart-line",
    groceries: "cart",
    dining: "silverware-fork-knife",
    travel: "airplane",
    education: "school",
    gift: "gift",
    other: "cash",
  };
  return categoryIcons[category] || "cash";
};

const getTransactionColor = (type, theme) => {
  if (type === "income") return theme.colors.success;
  if (type === "expense") return theme.colors.error;
  return theme.colors.primary;
};

const groupTransactionsByDate = (transactions) => {
  const groups = {};
  transactions?.forEach((transaction) => {
    try {
      const date = new Date(transaction.date);
      if (isNaN(date.getTime())) return;

      const amount =
        parseFloat(transaction.displayAmount || transaction.amount) || 0;
      if (isNaN(amount)) return;

      const dateKey = localDay(date);
      const formattedDate = date.toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      });

      if (!groups[dateKey]) {
        groups[dateKey] = {
          title: formattedDate,
          data: [],
          total: 0,
          date: date,
        };
      }
      groups[dateKey].data.push(transaction);
      groups[dateKey].total += amount;
    } catch (error) {
      console.warn("Invalid transaction:", transaction, error);
    }
  });

  return Object.values(groups)
    .sort((a, b) => b.date - a.date)
    .map((group) => ({
      ...group,
      data: group.data.sort((a, b) => new Date(b.date) - new Date(a.date)),
    }));
};

const SIDE_BY_SIDE = 900;

const TransactionItem = React.memo(({ item, categories, onPress, selected, theme, styles }) => {
  useShortAmounts();
  const hidden = usePrivacyStore((st) => st.hideAmounts);
  const displayType = item.displayType || item.type;
  const displayAmount = item.displayAmount || item.amount || 0;
  const isTransfer = item.isTransfer || item.type === "transfer";

  const categoryInfo = categories?.find(c => c.id === item.category) || {};

  const iconColor = getTransactionColor(displayType, theme);
  const icon = categoryInfo.icon || getTransactionIcon(displayType, item.category);
  const isPositive = displayType === "income";

  const getCurrencyInfo = () => {
    if (isTransfer && item.isSourceAccount === false) {
      return {
        currency: item.toCurrency || item.currency,
        symbol: item.toSymbol || item.symbol,
      };
    }
    return {
      currency: item.currency,
      symbol: item.symbol,
    };
  };

  const getDisplayDescription = () => {
    if (isTransfer) {
      if (item.isSourceAccount === false) {
        return `From ${item.accountName || "Another account"}`;
      }
      return `To ${item.toAccountName || "Another account"}`;
    }
    return item.description || "No description";
  };

  const getDisplayTitle = () => {
    if (isTransfer) {
      return "Transfer";
    }
    return categoryNameOf(categories, item);
  };

  const { currency, symbol } = getCurrencyInfo();
  const absoluteAmount = Math.abs(displayAmount);

  return (
    <TouchableOpacity
      style={[styles.transactionItem, selected && { backgroundColor: theme.colors.primaryContainer }]}
      onPress={() => onPress(item.id)}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      activeOpacity={0.7}
    >
      <View style={styles.transactionLeft}>
        <View
          style={[
            styles.transactionIcon,
            { backgroundColor: iconColor + "15" },
          ]}
        >
          <MaterialCommunityIcons name={icon} size={18} color={iconColor} />
        </View>
        <View style={styles.transactionInfo}>
          <Text style={styles.transactionTitle} numberOfLines={1}>
            {getDisplayTitle()}
          </Text>
          <Text style={styles.transactionDescription} numberOfLines={1}>
            {getDisplayDescription()}
          </Text>
        </View>
      </View>
      <View style={styles.transactionRight}>
        <Text
          style={[
            styles.transactionAmount,
            { color: isPositive ? theme.colors.success : theme.colors.error },
          ]}
        >
          {isPositive ? "+" : "-"}{" "}
          {hidden ? `${symbol || ""} ••••` : formatCurrency(absoluteAmount, currency, symbol)}
        </Text>
        <Text style={styles.transactionDate}>
          {new Date(item.date).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
          })}
        </Text>
      </View>
    </TouchableOpacity>
  );
});

const ActiveFilter = ({ label, onClear, theme, styles }) => (
  <TouchableOpacity
    style={[styles.activeFilterChip, { backgroundColor: theme.colors.primaryContainer }]}
    onPress={onClear}
    accessibilityRole="button"
    accessibilityLabel={`Remove filter: ${label}`}
  >
    <Text style={[styles.activeFilterText, { color: theme.colors.primary }]} numberOfLines={1}>
      {label}
    </Text>
    <MaterialCommunityIcons name="close" size={14} color={theme.colors.primary} />
  </TouchableOpacity>
);

export const TransactionListScreen = ({ navigation }) => {
  const { currentTheme: theme } = useTheme();
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [user, setUser] = useState(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const { busy: exporting, exportTransactions } = useTransactionExport();
  const [period, setPeriod] = useState(ALL_TIME);
  const range = periodRange(period);
  const filtered = !!range || filter !== "all";
  const {
    transactions = [],
    isLoading,
    isRefreshing,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    refetch,
    error,
  } = useTransactions(
    {
      limit: filtered ? 50 : 10,
      ...(filter !== "all" && { type: filter }),
      ...(range && { startDate: range.start.toISOString(), endDate: range.end.toISOString() }),
    },
    { keepPrevious: true },
  );

  const { categories } = useCategories();

  useEffect(() => {
    loadUserData();
  }, []);

  const loadUserData = async () => {
    try {
      const data = await AsyncStorage.getItem("userData");
      if (data) setUser(JSON.parse(data));
    } catch (error) {
      console.error("Error loading user data:", error);
    }
  };

  const { isTablet } = useLayout();
  const wide = usePageWidth() >= SIDE_BY_SIDE;
  const styles = getStyles(theme, isTablet);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refetch();
    } catch (error) {
      console.error("Error refreshing transactions:", error);
    } finally {
      setRefreshing(false);
    }
  }, [refetch]);

  const loadMore = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage && !isLoading && !isRefreshing) {
      fetchNextPage();
    }
  }, [hasNextPage, isFetchingNextPage, isLoading, isRefreshing, fetchNextPage]);

  const searchingRange = !!range && !!searchQuery.trim();
  useEffect(() => {
    if (searchingRange) loadMore();
  }, [searchingRange, loadMore]);

  const filteredTransactions = useMemo(() => {
    return (transactions || []).filter((transaction) => {
      const matchesFilter =
        filter === "all" ||
        (transaction.displayType || transaction.type) === filter;

      if (!matchesFilter) return false;

      if (!searchQuery) return true;

      const query = searchQuery.toLowerCase().trim();
      return (
        transaction.description?.toLowerCase().includes(query) ||
        transaction.category?.toLowerCase().includes(query) ||
        (transaction.displayAmount || transaction.amount)
          ?.toString()
          .includes(query) ||
        transaction.toAccountName?.toLowerCase().includes(query) ||
        transaction.accountName?.toLowerCase().includes(query)
      );
    });
  }, [transactions, filter, searchQuery]);

  const groupedTransactions = useMemo(
    () => groupTransactionsByDate(filteredTransactions),
    [filteredTransactions]
  );

  const split = wide && (transactions.length > 0 || filtered);
  const [pickedId, setPickedId] = useState(null);
  const firstId = groupedTransactions[0]?.data[0]?.id;
  const openId = filteredTransactions.some((t) => t.id === pickedId) ? pickedId : firstId;

  const openTransaction = (id) =>
    split ? setPickedId(id) : navigation.navigate("TransactionDetailsScreen", { transactionId: id });

  const renderGroup = ({ item: group }) => (
    <View style={styles.groupContainer}>
      <Text style={styles.groupTitle}>{group.title}</Text>
      {group.data.map((transaction, index) => (
        <React.Fragment key={`${transaction.id}-${index}`}>
          <TransactionItem
            item={transaction}
            categories={categories}
            onPress={openTransaction}
            selected={split && transaction.id === openId}
            theme={theme}
            styles={styles}
          />
          {index < group.data.length - 1 && <View style={styles.itemDivider} />}
        </React.Fragment>
      ))}
    </View>
  );

  const ListFooter = () => {
    if (isFetchingNextPage) {
      return (
        <ActivityIndicator animating={true} style={{ marginVertical: 20 }} />
      );
    }
    if (hasNextPage) {
      return (
        <TouchableOpacity
          style={[styles.loadMoreButton, { borderColor: theme.colors.primary }]}
          onPress={loadMore}
          accessibilityRole="button"
        >
          <MaterialCommunityIcons name="chevron-double-down" size={18} color={theme.colors.primary} />
          <Text
            style={[styles.loadMoreButtonText, { color: theme.colors.primary }]}
          >
            Load more
          </Text>
        </TouchableOpacity>
      );
    }
    if (!hasNextPage && transactions.length > 0) {
      return <Text style={styles.endOfListText}>{filtered ? "That's everything for this filter" : "That's every transaction"}</Text>;
    }
    return null;
  };

  const EmptyState = () => (
    <View style={styles.emptyState}>
      <View
        style={[
          styles.emptyIconContainer,
          { backgroundColor: theme.colors.surfaceVariant },
        ]}
      >
        <MaterialCommunityIcons
          name="receipt"
          size={40}
          color={theme.colors.onSurfaceVariant}
        />
      </View>
      <Text style={styles.emptyTitle}>
        {searchQuery || filtered ? "No transactions found" : "No transactions"}
      </Text>
      <Text style={styles.emptyDescription}>
        {searchQuery || filtered
          ? "Try other dates, or change your search or filter"
          : "Add your first transaction to get started"}
      </Text>
    </View>
  );

  const filterOptions = [
    { key: "all", label: "All", icon: "format-list-bulleted" },
    { key: "income", label: "Income", icon: "arrow-up" },
    { key: "expense", label: "Expenses", icon: "arrow-down" },
    { key: "transfer", label: "Transfer", icon: "swap-horizontal" },
  ];

  if (isLoading && !refreshing && transactions.length === 0) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
        <Text style={styles.loadingText}>Loading transactions...</Text>
      </View>
    );
  }

  if (error && transactions.length === 0) {
    return (
      <View style={styles.errorContainer}>
        <View
          style={[
            styles.errorIconContainer,
            { backgroundColor: theme.colors.errorContainer },
          ]}
        >
          <MaterialCommunityIcons
            name="alert-circle"
            size={40}
            color={theme.colors.error}
          />
        </View>
        <Text style={styles.errorTitle}>Failed to load transactions</Text>
        <Text style={styles.errorDescription}>
          Please check your connection and try again
        </Text>
        <TouchableOpacity
          style={[styles.retryButton, { backgroundColor: theme.colors.primary }]}
          onPress={onRefresh}
        >
          <MaterialCommunityIcons
            name="refresh"
            size={18}
            color={theme.colors.onPrimary}
          />
          <Text style={[styles.retryButtonText, { color: theme.colors.onPrimary }]}>
            Retry
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FilterDialog
        visible={modalVisible}
        title="Filter transactions"
        applyLabel="Show transactions"
        types={filterOptions}
        value={filter}
        period={period}
        onApply={(nextFilter, nextPeriod) => {
          setFilter(nextFilter);
          setPeriod(nextPeriod);
        }}
        onClose={() => setModalVisible(false)}
      />
      <ExportDialog visible={exportOpen} type={filter} period={period} onExport={exportTransactions} onClose={() => setExportOpen(false)} />

      <View style={[isTablet && styles.headerTablet, !split && styles.single]}>
        <DashboardHeader
          title=""
          leading={<ProfileIdentity onPress={() => navigation.navigate("ProfileScreen")} />}
          onExportPress={() => setExportOpen(true)}
          exporting={exporting}
        />
      </View>

      <View style={styles.panes}>
        <View style={[styles.listPane, !split && styles.listAlone]}>

        <View style={styles.searchRow}>
          <View
            style={[
              styles.searchContainer,
              { backgroundColor: theme.colors.surface },
            ]}
          >
            <MaterialCommunityIcons
              name="magnify"
              size={20}
              color={theme.colors.onSurfaceVariant}
            />
            <TextInput
              style={[styles.searchInput, { color: theme.colors.onSurface }]}
              placeholder="Search transactions..."
              placeholderTextColor={theme.colors.onSurfaceVariant}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {searchQuery ? (
              <TouchableOpacity onPress={() => setSearchQuery("")}>
                <MaterialCommunityIcons
                  name="close"
                  size={18}
                  color={theme.colors.onSurfaceVariant}
                />
              </TouchableOpacity>
            ) : null}
          </View>

          <TouchableOpacity
            style={[
              styles.filterButton,
              { backgroundColor: theme.colors.surface },
            ]}
            onPress={() => setModalVisible(true)}
            accessibilityRole="button"
            accessibilityLabel="Filter transactions"
          >
            <MaterialCommunityIcons
              name="filter-variant"
              size={20}
              color={theme.colors.onSurface}
            />
            {filtered && <View style={styles.filterBadge} />}
          </TouchableOpacity>
        </View>

        {isTablet && (
          <Segmented
            options={filterOptions.map((o) => ({ value: o.key, label: o.label }))}
            value={filter}
            onChange={setFilter}
            style={styles.filterTabs}
          />
        )}

        {(!!range || (!isTablet && filter !== "all")) && (
          <View style={styles.activeFiltersRow}>
            {!isTablet && filter !== "all" && (
              <ActiveFilter label={filterOptions.find((f) => f.key === filter)?.label} onClear={() => setFilter("all")} theme={theme} styles={styles} />
            )}
            {!!range && <ActiveFilter label={periodLabel(period)} onClear={() => setPeriod(ALL_TIME)} theme={theme} styles={styles} />}
          </View>
        )}

        <FlatList
          data={groupedTransactions}
          keyExtractor={(item, index) => `${item.title}-${index}`}
          renderItem={renderGroup}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[theme.colors.primary]}
              tintColor={theme.colors.primary}
            />
          }
          ListFooterComponent={ListFooter}
          contentContainerStyle={[
            styles.listContent,
            groupedTransactions.length === 0 && styles.emptyListContainer,
          ]}
          ListEmptyComponent={<EmptyState />}
          showsVerticalScrollIndicator={false}
          initialNumToRender={10}
          maxToRenderPerBatch={10}
          windowSize={21}
        />
        </View>

        {split && (
          <View style={styles.detailPane}>
            <PageCap.Provider value={COLUMN_MAX}>
              {openId ? (
                <TransactionDetailsScreen
                  key={openId}
                  navigation={navigation}
                  route={{ params: { transactionId: openId, embedded: true } }}
                />
              ) : (
                <View style={styles.detailEmpty}>
                  <Text style={styles.emptyDescription}>Pick a transaction to see it here</Text>
                </View>
              )}
            </PageCap.Provider>
          </View>
        )}
      </View>

    </View>
  );
};

const getStyles = (theme, isTablet) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    headerTablet: { paddingHorizontal: 8 },
    single: { width: "100%", maxWidth: COLUMN_MAX, alignSelf: "center" },
    panes: { flex: 1, flexDirection: "row", justifyContent: "center" },
    listPane: { flex: 1, minWidth: 0 },
    listAlone: { maxWidth: COLUMN_MAX },
    detailPane: {
      flex: 1,
      minWidth: 0,
      borderLeftWidth: StyleSheet.hairlineWidth,
      borderLeftColor: theme.colors.outline,
    },
    detailEmpty: { flex: 1, alignItems: "center", justifyContent: "center" },
    filterTabs: { marginHorizontal: 20, marginBottom: 16 },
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
    errorContainer: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: theme.colors.background,
      paddingHorizontal: 40,
    },
    errorIconContainer: {
      width: 80,
      height: 80,
      borderRadius: 24,
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 20,
    },
    errorTitle: {
      fontSize: 16,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
      marginBottom: 8,
    },
    errorDescription: {
      fontSize: 13,
      color: theme.colors.onSurfaceVariant,
      textAlign: "center",
      marginBottom: 24,
    },
    retryButton: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      paddingHorizontal: 20,
      paddingVertical: 12,
      borderRadius: 12,
    },
    retryButtonText: {
      fontSize: 14,
      fontFamily: type.uiMedium,
    },

    searchRow: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: isTablet ? 20 : 16,
      paddingVertical: 12,
      gap: 12,
    },
    searchContainer: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 16,
      height: isTablet ? 52 : 46,
      borderRadius: 16,
      gap: 12,
      borderWidth: 1,
      borderColor: theme.colors.outline + "30",
    },
    searchInput: {
      flex: 1,
      fontSize: isTablet ? 16 : 14,
      fontFamily: type.uiMedium,
    },
    filterButton: {
      width: isTablet ? 52 : 46,
      height: isTablet ? 52 : 46,
      borderRadius: 16,
      justifyContent: "center",
      alignItems: "center",
      borderWidth: 1,
      borderColor: theme.colors.outline + "30",
    },
    filterBadge: {
      position: "absolute",
      top: 10,
      right: 10,
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: theme.colors.primary,
    },

    activeFiltersRow: {
      flexDirection: "row",
      paddingHorizontal: isTablet ? 20 : 16,
      paddingBottom: 12,
      gap: 8,
    },
    activeFilterChip: {
      flexShrink: 1,
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 20,
    },
    activeFilterText: {
      flexShrink: 1,
      fontSize: 12,
      fontFamily: type.uiMedium,
    },

    listContent: {
      paddingBottom: 100,
    },
    emptyListContainer: {
      flexGrow: 1,
    },
    groupContainer: {
      marginHorizontal: isTablet ? 20 : 16,
      marginBottom: 12,
      backgroundColor: theme.colors.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: theme.colors.outline + "20",
      overflow: "hidden",
    },
    groupTitle: {
      fontSize: isTablet ? 14 : 12,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurfaceVariant,
      paddingHorizontal: 16,
      paddingTop: 16,
      paddingBottom: 12,
    },
    transactionItem: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 16,
      paddingVertical: isTablet ? 14 : 12,
    },
    transactionLeft: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
    },
    transactionIcon: {
      width: isTablet ? 44 : 40,
      height: isTablet ? 44 : 40,
      borderRadius: 12,
      justifyContent: "center",
      alignItems: "center",
      marginRight: 12,
    },
    transactionInfo: {
      flex: 1,
      marginRight: 8,
    },
    transactionTitle: {
      fontSize: isTablet ? 16 : 13,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
      marginBottom: 4,
      textTransform: "capitalize",
    },
    transactionDescription: {
      fontSize: isTablet ? 14 : 11,
      color: theme.colors.onSurfaceVariant,
    },
    transactionRight: {
      alignItems: "flex-end",
    },
    transactionAmount: {
      fontSize: isTablet ? 16 : 13,
      fontFamily: type.uiMedium,
      marginBottom: 4,
    },
    transactionDate: {
      fontSize: isTablet ? 13 : 10,
      color: theme.colors.onSurfaceVariant,
      fontFamily: type.uiMedium,
    },
    itemDivider: {
      height: 1,
      backgroundColor: theme.colors.outline + "15",
      marginHorizontal: 16,
    },

    loadMoreButton: {
      marginHorizontal: 20,
      marginVertical: 20,
      paddingVertical: 12,
      borderRadius: 12,
      borderWidth: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
    },
    loadMoreButtonText: {
      fontFamily: type.uiMedium,
      fontSize: 13,
    },
    endOfListText: {
      textAlign: "center",
      paddingVertical: 20,
      color: theme.colors.onSurfaceVariant,
      fontSize: 12,
    },

    emptyState: {
      alignItems: "center",
      paddingHorizontal: 40,
      paddingVertical: 60,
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
      fontSize: 16,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
      marginBottom: 8,
    },
    emptyDescription: {
      fontSize: 13,
      color: theme.colors.onSurfaceVariant,
      textAlign: "center",
      lineHeight: 20,
    },

    fab: {
      position: "absolute",
      right: 20,
      bottom: 20,
      borderRadius: 16,
    },
  });

export default TransactionListScreen;