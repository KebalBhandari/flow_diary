import React, { useMemo, useState } from "react";
import { View, StyleSheet, FlatList, TextInput, Pressable, ActivityIndicator, RefreshControl } from "react-native";
import { Text, Icon } from "react-native-paper";

import { useBudgets } from "../../hooks/useBudgets";
import { useCategories } from "../../hooks/useCategories";
import { formatCurrency, getCurrencySymbol } from "../../utils/formatters";
import usePrivacyStore from "../../store/privacyStore";
import { useShortAmounts } from "../../store/amountStore";
import useTheme from "../../store/themeStore";
import { useTabletType } from "../../hooks/useLayout";
import { DashboardHeader } from "../../components/DashboardHeader";
import { Segmented, Button } from "../../components/ui";
import { PAGE_EDGE } from "../../components/SectionHeader";
import { type } from "../../config/theme";

const NEAR = 0.75;

const statusOf = (b) => {
  const allocated = Number(b.allocatedAmount) || 0;
  const used = allocated > 0 ? (Number(b.spentAmount) || 0) / allocated : 0;
  if (used > 1) return "over";
  if (used >= NEAR) return "near";
  return "ok";
};

const elapsedOf = (b) => {
  const start = new Date(b.periodStart);
  const end = new Date(b.periodEnd);
  if (isNaN(start) || isNaN(end) || end <= start) return null;
  return Math.min(1, Math.max(0, (Date.now() - start) / (end - start)));
};

const BudgetRow = ({ budget, categoryById, onPress, theme }) => {
  useShortAmounts();
  const s = useTabletType(getStyles(theme));
  const c = theme.colors;
  const currency = budget.currency || "USD";
  const hidden = usePrivacyStore((st) => st.hideAmounts);
  const money = (v) => (hidden ? `${getCurrencySymbol(currency)} ••••` : formatCurrency(v, currency, getCurrencySymbol(currency)));

  const allocated = Number(budget.allocatedAmount) || 0;
  const spent = Number(budget.spentAmount) || 0;
  const left = allocated - spent;
  const used = allocated > 0 ? spent / allocated : 0;
  const status = statusOf(budget);
  const tone = status === "over" ? c.error : status === "near" ? c.warning : c.primary;
  const elapsed = elapsedOf(budget);

  const ids = budget.categories || [];
  const first = categoryById[ids[0]];
  const categoryLabel = ids.length === 0 ? "No category" : `${first?.name || "Category"}${ids.length > 1 ? ` +${ids.length - 1}` : ""}`;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [s.row, pressed && { backgroundColor: c.surfaceVariant }]}
      accessibilityRole="button"
      accessibilityLabel={`${budget.name}, ${status === "over" ? `over by ${money(-left)}` : `${money(left)} left`} of ${money(allocated)}`}
    >
      <View style={s.rowTop}>
        <View style={s.pebble}>
          <Icon source={first?.icon || "chart-donut"} size={18} color={c.onSurfaceVariant} />
        </View>
        <View style={s.rowText}>
          <Text style={s.name} numberOfLines={1}>
            {budget.name}
          </Text>
          <Text style={s.meta} numberOfLines={1}>
            {categoryLabel}
          </Text>
        </View>
        <View style={s.rowRight}>
          <Text style={[s.left, status === "over" && { color: c.error }]} numberOfLines={1}>
            {money(Math.abs(left))}
          </Text>
          <Text style={s.leftLabel}>{status === "over" ? "over" : `left of ${money(allocated)}`}</Text>
        </View>
      </View>

      <View style={s.trackWrap}>
        <View style={s.track}>
          <View style={[s.fill, { width: `${Math.min(used, 1) * 100}%`, backgroundColor: tone }]} />
        </View>
        {elapsed != null && elapsed < 1 && <View style={[s.tick, { left: `${elapsed * 100}%` }]} />}
      </View>
      <View style={s.trackLegend}>
        <Text style={[s.legendText, status !== "ok" && { color: tone }]}>
          {status === "over" ? "Over budget" : status === "near" ? "Near limit" : "On track"}
        </Text>
        <Text style={s.legendText}>{Math.round(used * 100)}% used</Text>
      </View>
    </Pressable>
  );
};

const BudgetOverviewScreen = ({ navigation, route }) => {
  const { budgets = [], isLoading, error, refreshBudgets } = useBudgets();
  const { categories = [] } = useCategories();
  const { currentTheme: theme } = useTheme();
  const s = useTabletType(getStyles(theme));
  const c = theme.colors;

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [refreshing, setRefreshing] = useState(false);

  const categoryById = useMemo(() => Object.fromEntries(categories.map((cat) => [cat.id, cat])), [categories]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return budgets
      .filter((b) => filter === "all" || statusOf(b) === filter)
      .filter((b) => {
        if (!q) return true;
        const names = (b.categories || []).map((id) => categoryById[id]?.name || "").join(" ");
        return `${b.name} ${names}`.toLowerCase().includes(q);
      });
  }, [budgets, filter, query, categoryById]);


  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshBudgets();
    } finally {
      setRefreshing(false);
    }
  };

  const addBudget = () => navigation.navigate("CreateBudgetScreen");

  const empty = (
    <View style={s.empty}>
      <View style={s.emptyTile}>
        <Icon source="chart-donut" size={28} color={c.primary} />
      </View>
      <Text style={s.emptyTitle}>{budgets.length === 0 ? "No budgets yet" : "No matches"}</Text>
      <Text style={s.emptyText}>
        {budgets.length === 0
          ? "Set a monthly limit for groceries, eating out or anything else, and see how much is left as you spend"
          : "Try a different name or filter"}
      </Text>
      {budgets.length === 0 && <Button label="Create budget" icon="plus" onPress={addBudget} style={{ marginTop: 20, alignSelf: "stretch" }} />}
    </View>
  );


  return (
    <View style={s.container}>
      {!route?.params?.embedded && (
        <DashboardHeader title="Budgets" onNotificationsPress={() => navigation.navigate("NotificationsScreen")} />
      )}

      <View style={s.controls}>
        <View style={s.search}>
          <Icon source="magnify" size={18} color={c.muted} />
          <TextInput
            style={s.searchInput}
            placeholder="Search"
            value={query}
            onChangeText={setQuery}
            placeholderTextColor={c.muted}
            returnKeyType="search"
          />
          {!!query && (
            <Pressable onPress={() => setQuery("")} hitSlop={8} accessibilityLabel="Clear search">
              <Icon source="close-circle" size={16} color={c.muted} />
            </Pressable>
          )}
        </View>
        <Segmented
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "All" },
            { value: "ok", label: "On track" },
            { value: "near", label: "Near" },
            { value: "over", label: "Over" },
          ]}
        />
      </View>

      {isLoading && !budgets.length ? (
        <ActivityIndicator style={{ marginTop: 48 }} color={c.primary} />
      ) : error ? (
        <Text style={s.errorText}>Budgets could not be loaded. Pull down to try again</Text>
      ) : (
        <FlatList
          data={visible}
          keyExtractor={(item) => item.id}
          contentContainerStyle={s.list}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.primary} colors={[c.primary]} />}
          ListEmptyComponent={empty}
          renderItem={({ item, index }) => (
            <View
              style={[
                s.rowWrap,
                index === 0 && s.rowFirst,
                index === visible.length - 1 && s.rowLast,
                index > 0 && s.rowDivider,
              ]}
            >
              <BudgetRow
                budget={item}
                categoryById={categoryById}
                theme={theme}
                onPress={() => navigation.navigate("BudgetDetailScreen", { budget: item })}
              />
            </View>
          )}
        />
      )}

      {budgets.length > 0 && (
        <Pressable
          style={({ pressed }) => [s.fab, pressed && { transform: [{ scale: 0.96 }] }]}
          onPress={addBudget}
          accessibilityRole="button"
          accessibilityLabel="Create budget"
        >
          <Icon source="plus" size={24} color={c.onPrimary} />
        </Pressable>
      )}
    </View>
  );
};

const getStyles = (theme) => {
  const c = theme.colors;
  const muted = c.muted || c.onSurfaceVariant;
  const edge = theme.isDark ? StyleSheet.hairlineWidth : 0;
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: c.background },
    controls: { paddingHorizontal: PAGE_EDGE, paddingTop: 8, paddingBottom: 4, gap: 12 },
    search: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      height: 44,
      paddingHorizontal: 12,
      borderRadius: 12,
      backgroundColor: c.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: c.outline,
    },
    searchInput: { flex: 1, fontFamily: type.ui, fontSize: 15, color: c.onSurface, paddingVertical: 0 },
    errorText: { fontFamily: type.ui, fontSize: 15, color: c.onSurfaceVariant, textAlign: "center", marginTop: 48, paddingHorizontal: PAGE_EDGE },
    list: { paddingHorizontal: PAGE_EDGE, paddingTop: 16, paddingBottom: 120, flexGrow: 1 },


    rowWrap: { backgroundColor: c.surface, borderLeftWidth: edge, borderRightWidth: edge, borderColor: c.outline, overflow: "hidden" },
    rowFirst: { borderTopLeftRadius: 16, borderTopRightRadius: 16, borderTopWidth: edge },
    rowLast: { borderBottomLeftRadius: 16, borderBottomRightRadius: 16, borderBottomWidth: edge },
    rowDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.outline },
    row: { paddingHorizontal: 16, paddingVertical: 16 },
    rowTop: { flexDirection: "row", alignItems: "center", gap: 12 },
    pebble: { width: 36, height: 36, borderRadius: 12, backgroundColor: c.surfaceVariant, alignItems: "center", justifyContent: "center" },
    rowText: { flex: 1, minWidth: 0 },
    name: { fontFamily: type.uiMedium, fontSize: 15, lineHeight: 20, color: c.onSurface },
    meta: { fontFamily: type.ui, fontSize: 13, lineHeight: 18, color: c.onSurfaceVariant, marginTop: 2 },
    rowRight: { alignItems: "flex-end", maxWidth: "48%" },
    left: { fontFamily: type.monoMedium, fontSize: 15, lineHeight: 20, color: c.onSurface, fontVariant: ["tabular-nums"] },
    leftLabel: { fontFamily: type.ui, fontSize: 12, lineHeight: 16, color: muted, marginTop: 2 },
    trackWrap: { height: 12, justifyContent: "center", marginTop: 12 },
    track: { height: 6, borderRadius: 3, backgroundColor: c.surfaceVariant, overflow: "hidden" },
    fill: { height: 6, borderRadius: 3 },
    tick: { position: "absolute", top: 0, width: 2, height: 12, marginLeft: -1, borderRadius: 1, backgroundColor: c.onSurfaceVariant },
    trackLegend: { flexDirection: "row", justifyContent: "space-between", marginTop: 4 },
    legendText: { fontFamily: type.ui, fontSize: 12, lineHeight: 16, color: muted, fontVariant: ["tabular-nums"] },

    empty: { alignItems: "center", paddingHorizontal: 24, paddingTop: 48 },
    emptyTile: { width: 64, height: 64, borderRadius: 20, backgroundColor: c.primaryContainer, alignItems: "center", justifyContent: "center", marginBottom: 16 },
    emptyTitle: { fontFamily: type.uiSemiBold, fontSize: 18, color: c.onSurface },
    emptyText: { fontFamily: type.ui, fontSize: 14, lineHeight: 20, color: c.onSurfaceVariant, textAlign: "center", marginTop: 8, maxWidth: 300 },

    fab: {
      position: "absolute",
      right: PAGE_EDGE,
      bottom: 24,
      width: 56,
      height: 56,
      borderRadius: 16,
      backgroundColor: c.primary,
      alignItems: "center",
      justifyContent: "center",
    },
  });
};

export default BudgetOverviewScreen;
