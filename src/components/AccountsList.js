import { View, StyleSheet, TouchableOpacity } from "react-native";
import { Text, Icon } from "react-native-paper";
import { AccountArt } from "./CardArt";
import { formatCurrency } from "../utils/formatters";
import { type } from "../config/theme";
import { SectionHeader, PAGE_EDGE } from "./SectionHeader";
import { Pebble, Button } from "./ui";
import usePrivacyStore from "../store/privacyStore";
import { useLayout, PAGE_MAX } from "../hooks/useLayout";

const CARD_MIN = 156;
const GAP = 8;

const ACCOUNT_ICONS = {
  checking: "bank-outline",
  savings: "piggy-bank-outline",
  credit: "credit-card-outline",
  investment: "chart-line",
  cash: "cash",
};

const capitalize = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : "");

export const AccountsList = ({ accounts, title = "Accounts", meta, onViewAll, onAddAccount, onAccountPress, theme }) => {
  const styles = getStyles(theme);
  const muted = theme.colors.muted || theme.colors.onSurfaceVariant;
  const hidden = usePrivacyStore((st) => st.hideAmounts);

  const { width, twoColumns } = useLayout();
  const space = (twoColumns ? Math.min(width, PAGE_MAX) / 2 : width) - PAGE_EDGE * 2;
  const perRow = Math.min(3, Math.max(2, Math.floor((space + GAP) / (CARD_MIN + GAP))));
  const rows = [];
  for (let i = 0; i <= accounts.length; i += perRow) rows.push(accounts.slice(i, i + perRow));

  const renderAccount = (item) => {
    const negative = Number(item.currentBalance) < 0;
    return (
      <View key={item.id} style={styles.cell}>
        <TouchableOpacity
          style={styles.card}
          onPress={() => onAccountPress?.(item)}
          activeOpacity={0.7}
          accessibilityRole="button"
        >
          <AccountArt
            kind={item.type}
            color={item.type === "credit" ? theme.colors.onSurfaceVariant : theme.colors.primary}
          />
          <Pebble
            icon={item.icon || ACCOUNT_ICONS[item.type] || "wallet-outline"}
            tone={item.type === "credit" ? "neutral" : "moss"}
            size={36}
            iconSize={18}
          />
          <Text style={styles.accountName} numberOfLines={1}>
            {item.name}
          </Text>
          <Text style={styles.accountType} numberOfLines={1}>
            {capitalize(item.type)} · {item.currency}
          </Text>
          <Text
            style={[styles.accountAmount, negative && { color: theme.colors.error }]}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {hidden ? `${item.symbol || item.currency} ••••` : formatCurrency(item.currentBalance, item.currency, item.symbol)}
          </Text>
        </TouchableOpacity>
      </View>
    );
  };

  const renderAdd = (span) => {
    const alone = span === perRow;
    return (
      <View key="add" style={{ flexGrow: span, flexShrink: 1, flexBasis: (span - 1) * GAP }}>
        <TouchableOpacity
          style={[styles.card, styles.addCard, alone && styles.addBar]}
          onPress={onAddAccount}
          activeOpacity={0.7}
          accessibilityRole="button"
        >
          <View style={styles.addPebble}>
            <Icon source="plus" size={18} color={theme.colors.primary} />
          </View>
          <View>
            <Text style={[styles.accountName, alone && { marginTop: 0 }]}>Add account</Text>
            <Text style={styles.accountType} numberOfLines={2}>
              Bank, card or cash
            </Text>
          </View>
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <View style={styles.section}>
      <SectionHeader
        title={title}
        meta={meta !== undefined ? meta : accounts.length > 0 ? String(accounts.length) : null}
        onAction={accounts.length > 0 ? onViewAll : undefined}
        theme={theme}
      />

      {accounts.length === 0 ? (
        <View style={styles.emptyState}>
          <Pebble icon="wallet-outline" size={48} iconSize={24} />
          <Text style={styles.emptyTitle}>No accounts yet</Text>
          <Text style={styles.emptyDescription}>Add a bank account, card or cash to start your diary</Text>
          <Button label="Add account" icon="plus" onPress={onAddAccount} />
        </View>
      ) : (
        <View style={styles.grid}>
          {rows.map((row, i) => (
            <View key={i} style={styles.row}>
              {row.map(renderAccount)}
              {i === rows.length - 1 && renderAdd(perRow - row.length)}
            </View>
          ))}
        </View>
      )}
    </View>
  );
};

const getStyles = (theme) =>
  StyleSheet.create({
    section: {
      marginBottom: 28,
    },
    grid: {
      gap: GAP,
      paddingHorizontal: PAGE_EDGE,
    },
    row: {
      flexDirection: "row",
      gap: GAP,
    },
    cell: {
      flexGrow: 1,
      flexShrink: 1,
      flexBasis: 0,
    },
    card: {
      flexGrow: 1,
      minHeight: 144,
      overflow: "hidden",
      padding: 16,
      borderRadius: 20,
      backgroundColor: theme.colors.surface,
      borderWidth: theme.isDark ? StyleSheet.hairlineWidth : 0,
      borderColor: theme.colors.outline,
    },
    accountName: {
      fontFamily: type.uiMedium,
      fontSize: 14,
      lineHeight: 20,
      marginTop: 12,
      color: theme.colors.onSurface,
    },
    accountType: {
      fontFamily: type.ui,
      fontSize: 12,
      lineHeight: 16,
      color: theme.colors.muted || theme.colors.onSurfaceVariant,
    },
    accountAmount: {
      fontFamily: type.monoMedium,
      fontSize: 16,
      lineHeight: 24,
      marginTop: 8,
      color: theme.colors.onSurface,
      fontVariant: ["tabular-nums"],
    },
    addCard: {
      backgroundColor: "transparent",
      borderWidth: 1.5,
      borderStyle: "dashed",
      borderColor: theme.colors.outline,
    },
    addBar: {
      minHeight: 0,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    addPebble: {
      width: 36,
      height: 36,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.colors.primaryContainer,
    },
    emptyState: {
      alignItems: "center",
      marginHorizontal: PAGE_EDGE,
      paddingVertical: 32,
      paddingHorizontal: 24,
      borderRadius: 20,
      backgroundColor: theme.colors.surface,
    },
    emptyTitle: {
      fontFamily: type.uiMedium,
      fontSize: 16,
      lineHeight: 24,
      marginTop: 12,
      color: theme.colors.onSurface,
    },
    emptyDescription: {
      fontFamily: type.ui,
      fontSize: 13,
      lineHeight: 20,
      marginTop: 4,
      marginBottom: 20,
      textAlign: "center",
      color: theme.colors.onSurfaceVariant,
    },
  });
