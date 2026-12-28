import React, { useState, useRef, useMemo } from "react";
import {
  View,
  StyleSheet,
  FlatList,
  Dimensions,
  RefreshControl,
  TouchableOpacity,
  ScrollView,
} from "react-native";
import {
  Text,
  FAB,
  Divider,
  IconButton,
  Chip,
  Modal,
  Portal,
  List,
  Icon,
  ActivityIndicator,
} from "react-native-paper";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import useTheme from "../store/themeStore";
import { useDialogWidth, useTabletType, useTwoColumns } from "../hooks/useLayout";
import { formatCurrency } from "../utils/formatters";
import { accountTypeName, cardStatus, isLiability } from "../utils/liability";
import { useTransactionsByAccount } from "../hooks/useTransactions";
import { useAccount, useDeleteAccount, useToggleFavoriteAccount } from "../hooks/useAccounts";
import { useCategories } from "../hooks/useCategories";
import { LOCAL_USER } from "../store/authStore";
import AppLoader from "../components/AppLoader";
import { saveStatus } from "../components/SaveDialog";

import { type } from "../config/theme";
import { appAlert } from "../components/Dialog";
import { FlowWaves } from "../components/CardArt";
const { width: SCREEN_WIDTH } = Dimensions.get("window");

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

      const dateKey = date.toISOString().split("T")[0];
      const formattedDate = date.toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      });

      if (!groups[dateKey]) {
        groups[dateKey] = {
          title: formattedDate,
          data: [],
          date: date,
        };
      }
      groups[dateKey].data.push(transaction);
    } catch (error) {
      console.warn("Invalid transaction:", transaction, error);
    }
  });

  return Object.values(groups).sort((a, b) => b.date - a.date);
};

export const AccountDetailsScreen = ({ navigation, route }) => {
  const { currentTheme: theme } = useTheme();
  const dialogWidth = useDialogWidth();
  const twoColumns = useTwoColumns();
  const { accountId } = route.params;
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [filter, setFilter] = useState("all");

  const styles = useTabletType(getStyles(theme));

  const user = LOCAL_USER;

  const {
    data: account,
    isLoading: accountLoading,
    refetch: refetchAccount,
  } = useAccount(accountId);
  const { mutate: toggleFavorite } = useToggleFavoriteAccount();

  const {
    transactions = [],
    isLoading: transactionsLoading,
    refetch: refetchTransactions,
  } = useTransactionsByAccount(accountId);

  const { mutate: deleteAccount } = useDeleteAccount();
  const { categories } = useCategories();
  const [isDeleting, setIsDeleting] = useState(false);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([refetchAccount(), refetchTransactions()]);
    setRefreshing(false);
  };

  const handleDeleteAccount = () => {
    if (!user) {
      appAlert("Error", "You must be logged in to delete an account.");
      return;
    }
    saveStatus.confirm({
      icon: "trash-can-outline",
      tone: "clay",
      title: "Delete this account?",
      body: `${account?.name ? account.name + ". " : ""}All its transactions are deleted too. This can't be undone`,
      confirm: { label: "Delete", icon: "trash-can-outline" },
      onConfirm: () => {
            setIsDeleting(true);
            saveStatus.begin({ icon: "trash-can-outline", title: "Deleting account" });
            deleteAccount(
              { accountId, userId: user.uid },
              {
                onSuccess: () => {
                  saveStatus.succeed({ title: "Account deleted", body: account?.name || "" });
                  navigation.goBack();
                  setIsDeleting(false);
                },
                onError: (error) => {
                  setIsDeleting(false);
                  saveStatus.fail();
                  appAlert(
                    "Error",
                    `Failed to delete account: ${error.message}`
                  );
                },
              }
            );
          },
    });
  };

  const filteredTransactions = useMemo(() => {
    return (
      transactions?.filter((transaction) => {
        if (filter === "all") return true;
        if (filter === "income") return transaction.type === "income";
        if (filter === "expense") return transaction.type === "expense";
        if (filter === "transfer") return transaction.type === "transfer";
        return true;
      }) || []
    );
  }, [transactions, filter]);

  const groupedTransactions = useMemo(
    () => groupTransactionsByDate(filteredTransactions),
    [filteredTransactions]
  );

  const incomeTotal = useMemo(
    () =>
      transactions
        ?.filter((t) => t.type === "income")
        .reduce((sum, t) => sum + t.amount, 0) || 0,
    [transactions]
  );

  const expenseTotal = useMemo(
    () =>
      transactions
        ?.filter((t) => t.type === "expense")
        .reduce((sum, t) => sum + t.amount, 0) || 0,
    [transactions]
  );

  const transactionCount = transactions?.length || 0;

  const TransactionItem = React.memo(({ item, account, navigation, categories }) => {
    const iconColor = getTransactionColor(item.type, theme);
    const icon = getTransactionIcon(item.type, item.category);

    const getCategoryDisplayName = () => {
      if (item.categoryName) return item.categoryName;
      if (item.category) {
        const cat = categories?.find(c => c.id === item.category);
        return cat?.name || item.category;
      }
      return "Untitled transaction";
    };

    let amount, isPositive, currency, symbol;

    if (item.type === "transfer") {
      const isSource = item.accountId === account?.id;
      isPositive = !isSource;
      amount = isPositive ? item.toAmount : item.fromAmount;
      currency = isPositive ? item.toCurrency : item.currency;
      symbol = isPositive ? item.toSymbol : item.symbol;
    } else {
      isPositive = item.type === "income";
      amount = item.amount;
      currency = account?.currency;
      symbol = account?.symbol;
    }

    const amountColor = isPositive ? theme.colors.success : theme.colors.error;

    return (
      <TouchableOpacity
        style={styles.transactionItem}
        onPress={() =>
          navigation.navigate("TransactionDetailsScreen", {
            transactionId: item.id,
          })
        }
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
              {getCategoryDisplayName()}
            </Text>
            <Text style={styles.transactionCategory} numberOfLines={1}>
              {item.description || "No description"}
            </Text>
          </View>
        </View>
        <View style={styles.transactionRight}>
          <Text style={[styles.transactionAmount, { color: amountColor }]}>
            {isPositive ? "+" : "-"}{" "}
            {formatCurrency(Math.abs(amount), currency, symbol)}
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

  const card = isLiability(account) ? cardStatus(account) : null;

  const BalanceHeader = () => (
    <View style={styles.accountCard}>
      <FlowWaves color={theme.colors.primary} />
      <View style={styles.accountInfoRow}>
        <View
          style={[
            styles.accountIconContainer,
            { backgroundColor: theme.colors.primaryContainer },
          ]}
        >
          <Icon
            source={getAccountIcon(account?.type)}
            size={22}
            color={theme.colors.primary}
          />
        </View>
        <View style={styles.accountInfo}>
          <Text style={styles.accountName} numberOfLines={1}>
            {account?.name}
          </Text>
          <Text style={styles.accountType}>
            {accountTypeName(account?.type)}
          </Text>
        </View>
        <View
          style={[
            styles.currencyBadge,
            { backgroundColor: theme.colors.surfaceVariant },
          ]}
        >
          <Text
            style={[styles.currencyText, { color: theme.colors.onSurface }]}
          >
            {account?.currency}
          </Text>
        </View>
      </View>

      <View style={styles.balanceSection}>
        <Text style={styles.balanceLabel}>{card ? card.label : "Current balance"}</Text>
        <Text style={styles.balanceAmount}>
          {formatCurrency(
            card ? card.amount : account?.currentBalance,
            account?.currency,
            account?.symbol
          )}
        </Text>
      </View>

      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <View
            style={[
              styles.statIconContainer,
              { backgroundColor: theme.colors.successContainer },
            ]}
          >
            <MaterialCommunityIcons
              name="arrow-up"
              size={14}
              color={theme.colors.success}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.statLabel}>Income</Text>
            <Text
              style={[styles.statValue, { color: theme.colors.success }]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {formatCurrency(incomeTotal, account?.currency, account?.symbol)}
            </Text>
          </View>
        </View>

        <View style={styles.statCard}>
          <View
            style={[
              styles.statIconContainer,
              { backgroundColor: theme.colors.errorContainer },
            ]}
          >
            <MaterialCommunityIcons
              name="arrow-down"
              size={14}
              color={theme.colors.error}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.statLabel}>Expenses</Text>
            <Text
              style={[styles.statValue, { color: theme.colors.error }]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {formatCurrency(expenseTotal, account?.currency, account?.symbol)}
            </Text>
          </View>
        </View>

        <View style={styles.statCard}>
          <View
            style={[
              styles.statIconContainer,
              { backgroundColor: theme.colors.primaryContainer },
            ]}
          >
            <MaterialCommunityIcons
              name="swap-horizontal"
              size={14}
              color={theme.colors.primary}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.statLabel} numberOfLines={1} adjustsFontSizeToFit>Transactions</Text>
            <Text
              style={[styles.statValue, { color: theme.colors.primary }]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {transactionCount}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );

  const FilterSection = () => (
    <View style={styles.filterSection}>
      <Text style={styles.sectionTitle}>Transactions</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterChips}
      >
        {[
          { key: "all", label: "All" },
          { key: "income", label: "Income" },
          { key: "expense", label: "Expenses" },
          { key: "transfer", label: "Transfer" },
        ].map((item) => (
          <TouchableOpacity
            key={item.key}
            style={[
              styles.filterChip,
              filter === item.key && styles.filterChipActive,
              {
                backgroundColor:
                  filter === item.key
                    ? theme.colors.primary
                    : theme.colors.surfaceVariant,
              },
            ]}
            onPress={() => setFilter(item.key)}
          >
            <Text
              style={[
                styles.filterChipText,
                {
                  color:
                    filter === item.key
                      ? theme.colors.onPrimary
                      : theme.colors.onSurfaceVariant,
                },
              ]}
            >
              {item.label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );

  if (accountLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
        <Text style={styles.loadingText}>Loading account...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {isDeleting && (
        <AppLoader message="Deleting the account and its transactions" />
      )}

      <Portal>
        <Modal
          visible={modalVisible}
          onDismiss={() => setModalVisible(false)}
          contentContainerStyle={[styles.modalContainer, dialogWidth]}
        >
          <Text style={styles.modalTitle}>Account options</Text>
          <TouchableOpacity
            style={styles.modalOption}
            onPress={() => {
              setModalVisible(false);
              navigation.navigate("AddAccountScreen", {
                accountId: account.id,
                accountData: account,
              });
            }}
          >
            <View
              style={[
                styles.modalOptionIcon,
                { backgroundColor: theme.colors.primaryContainer },
              ]}
            >
              <MaterialCommunityIcons
                name="pencil"
                size={18}
                color={theme.colors.primary}
              />
            </View>
            <Text style={styles.modalOptionText}>Edit account</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.modalOption}
            onPress={() => {
              setModalVisible(false);
              handleDeleteAccount();
            }}
          >
            <View
              style={[
                styles.modalOptionIcon,
                { backgroundColor: theme.colors.errorContainer },
              ]}
            >
              <MaterialCommunityIcons
                name="delete"
                size={18}
                color={theme.colors.error}
              />
            </View>
            <Text style={[styles.modalOptionText, { color: theme.colors.error }]}>
              Delete account
            </Text>
          </TouchableOpacity>
        </Modal>
      </Portal>

      <View style={styles.header}>
        <View style={styles.headerContent}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <MaterialCommunityIcons
              name="arrow-left"
              size={22}
              color={theme.colors.onSurface}
            />
          </TouchableOpacity>
          <View style={styles.titleContainer}>
            <Text style={styles.headerTitle}>Account details</Text>
          </View>
          <TouchableOpacity
            style={[styles.menuButton, styles.starButton, account?.favorite && styles.starButtonOn]}
            onPress={() => account && toggleFavorite({ accountId: account.id, favorite: !account.favorite })}
            disabled={!account}
            accessibilityRole="button"
            accessibilityState={{ selected: !!account?.favorite }}
            accessibilityLabel={account?.favorite ? "Remove from favourites" : "Add to favourites"}
          >
            <MaterialCommunityIcons
              name={account?.favorite ? "star" : "star-outline"}
              size={22}
              color={account?.favorite ? theme.colors.warning : theme.colors.onSurface}
            />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.menuButton}
            onPress={() => setModalVisible(true)}
          >
            <MaterialCommunityIcons
              name="dots-vertical"
              size={22}
              color={theme.colors.onSurface}
            />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.panes}>
        {twoColumns && (
          <ScrollView style={styles.pane} contentContainerStyle={styles.listContent} showsVerticalScrollIndicator={false}>
            <BalanceHeader />
          </ScrollView>
        )}
        <FlatList
          style={styles.pane}
          data={groupedTransactions}
          renderItem={({ item: group }) => (
            <View style={styles.groupContainer}>
              <Text style={styles.groupTitle}>{group.title}</Text>
              {group.data.map((item, index) => (
                <React.Fragment key={item.id}>
                  <TransactionItem
                    item={item}
                    account={account}
                    navigation={navigation}
                    categories={categories}
                  />
                  {index < group.data.length - 1 && (
                    <View style={styles.itemDivider} />
                  )}
                </React.Fragment>
              ))}
            </View>
          )}
          keyExtractor={(item, index) => `${item.title}-${index}`}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[theme.colors.primary]}
              tintColor={theme.colors.primary}
            />
          }
          contentContainerStyle={[styles.listContent, twoColumns && { paddingTop: 8 }]}
          ListHeaderComponent={
            <>
              {!twoColumns && <BalanceHeader />}
              <FilterSection />
            </>
          }
          ListEmptyComponent={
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
              <Text style={styles.emptyTitle}>No transactions</Text>
              <Text style={styles.emptyDescription}>
                {filter === "all"
                  ? "Add your first transaction to get started"
                  : `No ${filter} transactions found`}
              </Text>
            </View>
          }
          showsVerticalScrollIndicator={false}
        />
      </View>

      <FAB
        icon="plus"
        style={[styles.fab, { backgroundColor: theme.colors.primary }]}
        onPress={() =>
          navigation.navigate("AddTransactionScreen", { accountId })
        }
        color={theme.colors.onPrimary}
      />
    </View>
  );
};

const getStyles = (theme) =>
  StyleSheet.create({
    panes: { flex: 1, flexDirection: "row" },
    pane: { flex: 1, minWidth: 0 },
    container: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    header: {
      backgroundColor: theme.colors.background,
      paddingTop: 8,
      paddingBottom: 12,
    },
    headerContent: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 12,
    },
    backButton: {
      width: 40,
      height: 40,
      borderRadius: 12,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: theme.colors.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.colors.outline,
    },
    titleContainer: {
      flex: 1,
      alignItems: "center",
    },
    headerTitle: {
      fontSize: 17,
      fontFamily: type.uiSemiBold,
      color: theme.colors.onSurface,
      textAlign: "center",
    },
    headerSubtitle: {
      fontSize: 17,
      color: theme.colors.onSurfaceVariant,
      marginTop: 2,
      textAlign: "center",
    },
    menuButton: {
      width: 40,
      height: 40,
      borderRadius: 12,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: theme.colors.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.colors.outline,
    },
    starButton: { marginRight: 8 },
    starButtonOn: { backgroundColor: theme.colors.warningContainer },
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

    accountCard: {
      overflow: "hidden",
      marginHorizontal: 16,
      marginTop: 8,
      marginBottom: 20,
      padding: 20,
      backgroundColor: theme.colors.surface,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: theme.colors.outline + "30",
    },
    accountInfoRow: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: 20,
    },
    accountIconContainer: {
      width: 48,
      height: 48,
      borderRadius: 16,
      justifyContent: "center",
      alignItems: "center",
      marginRight: 16,
    },
    accountInfo: {
      flex: 1,
    },
    accountName: {
      fontSize: 16,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
      marginBottom: 2,
    },
    accountType: {
      fontSize: 12,
      color: theme.colors.onSurfaceVariant,
      fontFamily: type.uiMedium,
    },
    currencyBadge: {
      paddingHorizontal: 12,
      paddingVertical: 4,
      borderRadius: 8,
    },
    currencyText: {
      fontSize: 11,
      fontFamily: type.uiMedium,
    },
    balanceSection: {
      marginBottom: 20,
    },
    balanceLabel: {
      fontSize: 12,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurfaceVariant,
      marginBottom: 8,
    },
    balanceAmount: {
      fontSize: 28,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
    },
    statsRow: {
      flexDirection: "row",
      gap: 8,
    },
    statCard: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      padding: 8,
      backgroundColor: theme.colors.surfaceVariant + "60",
      borderRadius: 12,
    },
    statIconContainer: {
      width: 28,
      height: 28,
      borderRadius: 8,
      justifyContent: "center",
      alignItems: "center",
    },
    statLabel: {
      fontSize: 9,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurfaceVariant,
    },
    statValue: {
      fontSize: 12,
      fontFamily: type.uiMedium,
    },

    filterSection: {
      marginBottom: 16,
    },
    sectionTitle: {
      fontSize: 16,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
      marginBottom: 12,
      paddingHorizontal: 20,
    },
    filterChips: {
      paddingHorizontal: 16,
      gap: 8,
    },
    filterChip: {
      paddingHorizontal: 16,
      paddingVertical: 8,
      borderRadius: 20,
    },
    filterChipActive: {},
    filterChipText: {
      fontSize: 12,
      fontFamily: type.uiMedium,
    },

    listContent: {
      paddingBottom: 100,
      flexGrow: 1,
    },
    groupContainer: {
      marginHorizontal: 16,
      marginBottom: 12,
      backgroundColor: theme.colors.surface,
      borderRadius: 16,
      overflow: "hidden",
      borderWidth: 1,
      borderColor: theme.colors.outline + "20",
    },
    groupTitle: {
      fontSize: 12,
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
      paddingVertical: 12,
    },
    transactionLeft: {
      flexDirection: "row",
      alignItems: "center",
      flex: 1,
    },
    transactionIcon: {
      width: 40,
      height: 40,
      borderRadius: 12,
      justifyContent: "center",
      alignItems: "center",
      marginRight: 12,
    },
    transactionInfo: {
      flex: 1,
    },
    transactionTitle: {
      fontSize: 13,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
      marginBottom: 4,
      textTransform: "capitalize",
    },
    transactionCategory: {
      fontSize: 11,
      color: theme.colors.onSurfaceVariant,
    },
    transactionRight: {
      alignItems: "flex-end",
    },
    transactionAmount: {
      fontSize: 13,
      fontFamily: type.uiMedium,
      marginBottom: 4,
    },
    transactionDate: {
      fontSize: 10,
      color: theme.colors.onSurfaceVariant,
      fontFamily: type.uiMedium,
    },
    itemDivider: {
      height: 1,
      backgroundColor: theme.colors.outline + "15",
      marginHorizontal: 16,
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

    modalContainer: {
      backgroundColor: theme.colors.surface,
      padding: 20,
      marginHorizontal: 20,
      borderRadius: 20,
    },
    modalTitle: {
      fontSize: 16,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
      marginBottom: 16,
    },
    modalOption: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: 12,
      gap: 16,
    },
    modalOptionIcon: {
      width: 40,
      height: 40,
      borderRadius: 12,
      justifyContent: "center",
      alignItems: "center",
    },
    modalOptionText: {
      fontSize: 14,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
    },

    fab: {
      position: "absolute",
      right: 20,
      bottom: 20,
      borderRadius: 16,
    },
  });

export default AccountDetailsScreen; 