import { View, StyleSheet, TouchableOpacity } from "react-native";
import { Text } from "react-native-paper";
import Animated, { FadeIn, FadeOut, LayoutAnimationConfig, LinearTransition } from "react-native-reanimated";
import { formatCurrency } from "../utils/formatters";
import { categoryNameOf } from "../utils/categoryTree";
import usePrivacyStore from "../store/privacyStore";
import { TRANSACTION_TYPES } from "../config/constants";
import { type } from "../config/theme";
import { SectionHeader, PAGE_EDGE } from "./SectionHeader";
import { Pebble } from "./ui";

const shortDate = (date) => {
  const d = new Date(date);
  if (isNaN(d.getTime())) return "";
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
};

const TransactionItem = ({ transaction, onPress, theme, categories, isLast }) => {
  const styles = getStyles(theme);

  const getDisplayType = () => {
    if (transaction.displayType) return transaction.displayType;
    if (transaction.type === TRANSACTION_TYPES.TRANSFER) {
      return transaction.isSourceAccount === false ? "income" : "expense";
    }
    return transaction.type;
  };

  const getDisplayAmount = () => {
    if (transaction.displayAmount !== undefined && transaction.displayAmount !== null) {
      const amount = parseFloat(transaction.displayAmount);
      if (!isNaN(amount)) return amount;
    }

    if (transaction.type === TRANSACTION_TYPES.TRANSFER) {
      if (transaction.isSourceAccount === false) {
        const toAmount = parseFloat(transaction.toAmount);
        if (!isNaN(toAmount)) return toAmount;
      } else {
        const fromAmount = parseFloat(transaction.fromAmount);
        if (!isNaN(fromAmount)) return -fromAmount;
      }

      const amount = parseFloat(transaction.amount);
      if (!isNaN(amount)) return transaction.isSourceAccount === false ? amount : -amount;
    }

    const amount = parseFloat(transaction.amount);
    if (!isNaN(amount)) return amount;

    console.warn("Invalid amount for transaction:", transaction.id);
    return 0;
  };

  const isIncome = getDisplayType() === TRANSACTION_TYPES.INCOME;
  const isTransfer = transaction.isTransfer || transaction.type === TRANSACTION_TYPES.TRANSFER;

  const getCurrencyInfo = () => {
    if (isTransfer && transaction.isSourceAccount === false) {
      return {
        currency: transaction.toCurrency || transaction.currency,
        symbol: transaction.toSymbol || transaction.symbol,
      };
    }
    return { currency: transaction.currency, symbol: transaction.symbol };
  };

  const getDescription = () => {
    if (isTransfer) {
      return transaction.isSourceAccount === false
        ? `From ${transaction.accountName || "another account"}`
        : `To ${transaction.toAccountName || "another account"}`;
    }
    return transaction.description || "";
  };

  const category = categories?.find((c) => c.id === transaction.category);

  const getTitle = () => {
    if (isTransfer) return "Transfer";
    return categoryNameOf(categories, transaction);
  };

  const { currency, symbol } = getCurrencyInfo();
  const hidden = usePrivacyStore((st) => st.hideAmounts);
  const amount = hidden ? `${symbol || currency || ""} ••••` : formatCurrency(Math.abs(getDisplayAmount()), currency, symbol);
  const description = getDescription();

  const amountColor = isTransfer
    ? theme.colors.onSurfaceVariant
    : isIncome
      ? theme.colors.success
      : theme.colors.onSurface;

  return (
    <TouchableOpacity
      style={[styles.row, !isLast && styles.rowRule]}
      onPress={() => onPress?.(transaction)}
      activeOpacity={0.6}
    >
      <Pebble
        icon={isTransfer ? "swap-horizontal" : category?.icon || (isIncome ? "arrow-bottom-left" : "shopping-outline")}
        tone={isIncome && !isTransfer ? "moss" : "neutral"}
        size={40}
        iconSize={20}
      />
      <View style={styles.details}>
        <Text style={styles.title} numberOfLines={1}>
          {getTitle()}
        </Text>
        <Text style={styles.description} numberOfLines={1}>
          {[description, shortDate(transaction.date)].filter(Boolean).join(" · ")}
        </Text>
      </View>
      <Text style={[styles.amount, { color: amountColor }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
        {isIncome ? "+" : "-"}
        {amount}
      </Text>
    </TouchableOpacity>
  );
};

export const RecentTransactions = ({
  transactions,
  onViewAll,
  onTransactionPress,
  isLoading = false,
  theme,
  categories,
}) => {
  const styles = getStyles(theme);
  const items = (transactions || []).slice(0, 5);

  return (
    <View style={styles.section}>
      <SectionHeader
        title="Recent transactions"
        onAction={items.length > 0 ? onViewAll : undefined}
        theme={theme}
      />

      <View style={styles.ledger}>
        {items.length === 0 ? (
          <Text style={styles.placeholder}>{isLoading ? "Loading" : "Transactions you add will be listed here"}</Text>
        ) : (
          <LayoutAnimationConfig skipEntering>
            {items.map((transaction, i) => (
              <Animated.View
                key={transaction.id}
                entering={FadeIn.duration(260)}
                exiting={FadeOut.duration(180)}
                layout={LinearTransition.duration(260)}
              >
                <TransactionItem
                  transaction={transaction}
                  onPress={onTransactionPress}
                  theme={theme}
                  categories={categories}
                  isLast={i === items.length - 1}
                />
              </Animated.View>
            ))}
          </LayoutAnimationConfig>
        )}
      </View>
    </View>
  );
};

const getStyles = (theme) =>
  StyleSheet.create({
    section: {
      marginBottom: 32,
    },
    ledger: {
      marginHorizontal: PAGE_EDGE,
      paddingHorizontal: 12,
      paddingVertical: 4,
      borderRadius: 20,
      backgroundColor: theme.colors.surface,
      borderWidth: theme.isDark ? StyleSheet.hairlineWidth : 0,
      borderColor: theme.colors.outline,
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      minHeight: 64,
      paddingVertical: 12,
    },
    rowRule: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.outline,
    },
    details: {
      flex: 1,
    },
    title: {
      fontFamily: type.uiMedium,
      fontSize: 14,
      lineHeight: 20,
      color: theme.colors.onSurface,
    },
    description: {
      fontFamily: type.ui,
      fontSize: 12,
      lineHeight: 16,
      marginTop: 2,
      color: theme.colors.onSurfaceVariant,
    },
    amount: {
      maxWidth: "55%",
      fontFamily: type.monoMedium,
      fontSize: 14,
      lineHeight: 20,
      textAlign: "right",
      fontVariant: ["tabular-nums"],
    },
    placeholder: {
      fontFamily: type.ui,
      fontSize: 13,
      lineHeight: 20,
      paddingVertical: 20,
      paddingHorizontal: 4,
      color: theme.colors.onSurfaceVariant,
    },
  });
