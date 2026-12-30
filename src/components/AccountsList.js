import { View, StyleSheet, TouchableOpacity } from "react-native";
import { Text, Icon } from "react-native-paper";
import { accountTypeName, balanceText } from "../utils/liability";
import { type } from "../config/theme";
import { SectionHeader, PAGE_EDGE } from "./SectionHeader";
import { Pebble, Button } from "./ui";
import usePrivacyStore from "../store/privacyStore";

const ACCOUNT_ICONS = {
  checking: "bank-outline",
  savings: "piggy-bank-outline",
  credit: "credit-card-outline",
  investment: "chart-line",
  cash: "cash",
};

export const AccountsList = ({ accounts, total, onViewAll, onAddAccount, onAccountPress, theme }) => {
  const styles = getStyles(theme);
  const hidden = usePrivacyStore((st) => st.hideAmounts);

  return (
    <View style={styles.section}>
      <SectionHeader
        title="Accounts"
        meta={total > accounts.length ? `${accounts.length} of ${total}` : total || null}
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
        <View style={styles.card}>
          {accounts.map((item) => (
            <TouchableOpacity key={item.id} style={[styles.row, styles.rule]} onPress={() => onAccountPress?.(item)} activeOpacity={0.7} accessibilityRole="button">
              <Pebble icon={item.icon || ACCOUNT_ICONS[item.type] || "wallet-outline"} tone={item.type === "credit" ? "neutral" : "moss"} size={32} iconSize={17} />
              <View style={styles.names}>
                <Text style={styles.name} numberOfLines={1}>
                  {item.name}
                </Text>
                <Text style={styles.kind} numberOfLines={1}>
                  {accountTypeName(item.type)} · {item.currency}
                </Text>
              </View>
              <Text style={[styles.amount, Number(item.currentBalance) < 0 && { color: theme.colors.error }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
                {hidden ? `${item.symbol || item.currency} ••••` : balanceText(item)}
              </Text>
            </TouchableOpacity>
          ))}
          <TouchableOpacity style={[styles.row, styles.add]} onPress={onAddAccount} activeOpacity={0.7} accessibilityRole="button">
            <View style={styles.addIcon}>
              <Icon source="plus" size={18} color={theme.colors.primary} />
            </View>
            <Text style={[styles.name, { color: theme.colors.primary }]}>Add account</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

const getStyles = (theme) =>
  StyleSheet.create({
    section: { marginBottom: 28 },
    card: {
      marginHorizontal: PAGE_EDGE,
      borderRadius: 20,
      overflow: "hidden",
      backgroundColor: theme.colors.surface,
      borderWidth: theme.isDark ? StyleSheet.hairlineWidth : 0,
      borderColor: theme.colors.outline,
    },
    row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 56, paddingHorizontal: 12, paddingVertical: 8 },
    rule: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.colors.outline },
    names: { flex: 1, minWidth: 0 },
    name: { fontFamily: type.uiMedium, fontSize: 14, lineHeight: 20, color: theme.colors.onSurface },
    kind: { fontFamily: type.ui, fontSize: 12, lineHeight: 16, color: theme.colors.muted || theme.colors.onSurfaceVariant },
    amount: {
      maxWidth: "48%",
      fontFamily: type.monoMedium,
      fontSize: 14,
      lineHeight: 20,
      textAlign: "right",
      color: theme.colors.onSurface,
      fontVariant: ["tabular-nums"],
    },
    add: { minHeight: 48 },
    addIcon: { width: 32, alignItems: "center" },
    emptyState: {
      alignItems: "center",
      marginHorizontal: PAGE_EDGE,
      paddingVertical: 32,
      paddingHorizontal: 24,
      borderRadius: 20,
      backgroundColor: theme.colors.surface,
    },
    emptyTitle: { fontFamily: type.uiMedium, fontSize: 16, lineHeight: 24, marginTop: 12, color: theme.colors.onSurface },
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
