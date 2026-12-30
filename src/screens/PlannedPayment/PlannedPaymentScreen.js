import React, { useState, useMemo } from "react";
import { useFocusEffect } from "@react-navigation/native";
import { View, StyleSheet, SectionList, TextInput, Pressable, ActivityIndicator } from "react-native";
import { Text, Icon } from "react-native-paper";
import { formatCurrency } from "../../utils/formatters";
import { useShortAmounts } from "../../store/amountStore";
import { usePlannedPayments } from "../../hooks/usePlannedPayments";
import { isFinished } from "../../utils/plannedPayments";
import { useCategories } from "../../hooks/useCategories";
import { DashboardHeader } from "../../components/DashboardHeader";
import { Segmented, Button } from "../../components/ui";
import { PAGE_EDGE } from "../../components/SectionHeader";
import usePrivacyStore from "../../store/privacyStore";
import useTheme from "../../store/themeStore";
import { useTabletType } from "../../hooks/useLayout";
import { type } from "../../config/theme";

const DAY = 24 * 60 * 60 * 1000;

const daysUntil = (dateString) => {
  const target = new Date(dateString);
  const today = new Date();
  target.setHours(0, 0, 0, 0);
  today.setHours(0, 0, 0, 0);
  return Math.round((target - today) / DAY);
};

const BUCKETS = [
  { key: "overdue", title: "Overdue", test: (d) => d < 0 },
  { key: "today", title: "Today", test: (d) => d === 0 },
  { key: "week", title: "Next 7 days", test: (d) => d > 0 && d <= 7 },
  { key: "month", title: "Next 30 days", test: (d) => d > 7 && d <= 30 },
  { key: "later", title: "Later", test: (d) => d > 30 },
  { key: "finished", title: "Finished" },
];

const repeatLabel = (item) => {
  if (item.paymentType !== "Recurring") return "One time";
  const n = Number(item.frequencyValue) || 1;
  const unit = (item.frequencyUnit || "Months").toLowerCase().replace(/s$/, "");
  if (n === 1) return { day: "Daily", week: "Weekly", month: "Monthly", year: "Yearly" }[unit] || `Every ${unit}`;
  return `Every ${n} ${unit}s`;
};

const dueLabel = (d) => {
  if (d < -1) return `${Math.abs(d)} days late`;
  if (d === -1) return "1 day late";
  if (d === 0) return "Due today";
  if (d === 1) return "Tomorrow";
  return `In ${d} days`;
};

const PaymentCard = ({ item, days, category, hidden, onPress, theme }) => {
  useShortAmounts();
  const s = useTabletType(getStyles(theme));
  const c = theme.colors;
  const income = item.type === "income";
  const date = new Date(item.date);
  const finished = isFinished(item);
  const late = !finished && days < 0;
  const soon = !finished && days >= 0 && days <= 1;
  const due = finished ? "Done" : dueLabel(days);

  const chipStyle = late
    ? { backgroundColor: c.errorContainer, color: c.error }
    : soon
      ? { backgroundColor: c.warningContainer || c.surfaceVariant, color: c.warning || c.onSurface }
      : { backgroundColor: "transparent", color: c.muted };

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [s.card, pressed && { opacity: 0.7 }]}
      accessibilityRole="button"
      accessibilityLabel={`${item.name}, ${income ? "income" : "expense"}${hidden ? "" : ` ${formatCurrency(item.amount, item.currency, item.symbol)}`}, ${due}`}
    >
      <View style={[s.leaf, late && { borderColor: c.error }]}>
        <Text style={[s.leafMonth, late && { color: c.error }]}>
          {date.toLocaleDateString("en-US", { month: "short" })}
        </Text>
        <Text style={s.leafDay}>{date.getDate()}</Text>
      </View>

      <View style={s.body}>
        <Text style={s.name} numberOfLines={1}>
          {item.name}
        </Text>
        <View style={s.metaRow}>
          <Icon source={category?.icon || "shape-outline"} size={14} color={c.muted} />
          <Text style={s.meta} numberOfLines={1}>
            {category?.name || "Uncategorized"} · {repeatLabel(item)}
          </Text>
        </View>
      </View>

      <View style={s.right}>
        <Text style={[s.amount, { color: income ? c.success : c.onSurface }]} numberOfLines={1}>
          {hidden ? "••••" : `${income ? "+" : "−"}${formatCurrency(item.amount, item.currency, item.symbol)}`}
        </Text>
        <View style={[s.chip, { backgroundColor: chipStyle.backgroundColor }, !late && !soon && s.chipQuiet]}>
          <Text style={[s.chipText, { color: chipStyle.color }]}>{due}</Text>
        </View>
      </View>
    </Pressable>
  );
};

const PlannedPaymentScreen = ({ navigation, route }) => {
  const [filter, setFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const { plannedPayments, loading, error, refetch } = usePlannedPayments();
  const { categories } = useCategories();
  const hidden = usePrivacyStore((st) => st.hideAmounts);
  const { currentTheme: theme } = useTheme();
  const s = useTabletType(getStyles(theme));
  const c = theme.colors;

  useFocusEffect(
    React.useCallback(() => {
      refetch?.();
    }, [refetch]),
  );

  const categoryById = useMemo(() => Object.fromEntries((categories || []).map((cat) => [cat.id, cat])), [categories]);

  const sections = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const rows = (plannedPayments || [])
      .filter((p) => filter === "all" || p.type === filter)
      .filter((p) => {
        if (!q) return true;
        const catName = categoryById[p.category]?.name || p.category || "";
        return p.name?.toLowerCase().includes(q) || catName.toLowerCase().includes(q);
      })
      .map((p) => ({ ...p, days: daysUntil(p.date) }))
      .sort((a, b) => new Date(a.date) - new Date(b.date));

    return BUCKETS.map((b) => ({ key: b.key, title: b.title, data: rows.filter((r) => (isFinished(r) ? b.key === "finished" : b.test?.(r.days))) })).filter(
      (sec) => sec.data.length > 0,
    );
  }, [plannedPayments, filter, searchQuery, categoryById]);

  const total = (plannedPayments || []).length;
  const overdue = sections.find((sec) => sec.key === "overdue")?.data.length || 0;

  if (error) {
    return (
      <View style={s.container}>
        <Text style={s.errorText}>Planned payments could not be loaded. Pull down to try again.</Text>
      </View>
    );
  }

  const empty = (
    <View style={s.empty}>
      <View style={s.emptyTile}>
        <Icon source="calendar-clock-outline" size={28} color={c.primary} />
      </View>
      <Text style={s.emptyTitle}>{total === 0 ? "Nothing planned yet" : "No matches"}</Text>
      <Text style={s.emptyText}>
        {total === 0
          ? "Add rent, salary or subscriptions and Flow Diary reminds you before each one is due."
          : "Try a different name or filter."}
      </Text>
      {total === 0 && (
        <Button
          label="Add planned payment"
          icon="plus"
          onPress={() => navigation.navigate("AddPlannedPaymentScreen")}
          style={{ marginTop: 20, alignSelf: "stretch" }}
        />
      )}
    </View>
  );

  return (
    <View style={s.container}>
      {!route?.params?.embedded && (
        <DashboardHeader
          title="Planned payments"
          onBack={() => navigation.goBack()}
          onNotificationsPress={() => navigation.navigate("NotificationsScreen")}
        />
      )}

      <View style={s.controls}>
        <View style={s.search}>
          <Icon source="magnify" size={18} color={c.muted} />
          <TextInput
            style={s.searchInput}
            placeholder="Search"
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholderTextColor={c.muted}
            returnKeyType="search"
          />
          {!!searchQuery && (
            <Pressable onPress={() => setSearchQuery("")} hitSlop={8} accessibilityLabel="Clear search">
              <Icon source="close-circle" size={16} color={c.muted} />
            </Pressable>
          )}
        </View>
        <Segmented
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "All" },
            { value: "expense", label: "Expenses" },
            { value: "income", label: "Income" },
          ]}
        />
        {overdue > 0 && (
          <View style={s.notice}>
            <Icon source="alert-circle-outline" size={16} color={c.error} />
            <Text style={s.noticeText}>
              {overdue === 1 ? "1 payment is past its date" : `${overdue} payments are past their date`}
            </Text>
          </View>
        )}
      </View>

      {loading ? (
        <ActivityIndicator style={{ marginTop: 48 }} color={c.primary} />
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(item) => item.id}
          stickySectionHeadersEnabled={false}
          contentContainerStyle={s.list}
          renderSectionHeader={({ section }) => (
            <View style={s.sectionHead}>
              <Text style={[s.sectionTitle, section.key === "overdue" && { color: c.error }]}>{section.title}</Text>
              <Text style={s.sectionCount}>{section.data.length}</Text>
            </View>
          )}
          renderItem={({ item, index, section }) => (
            <View
              style={[
                s.rowWrap,
                index === 0 && s.rowFirst,
                index === section.data.length - 1 && s.rowLast,
                index > 0 && s.rowDivider,
              ]}
            >
              <PaymentCard
                item={item}
                days={item.days}
                category={categoryById[item.category]}
                hidden={hidden}
                theme={theme}
                onPress={() => navigation.navigate("PlannedPaymentDetailsScreen", { paymentId: item.id })}
              />
            </View>
          )}
          ListEmptyComponent={empty}
        />
      )}

      {total > 0 && (
        <Pressable
          style={({ pressed }) => [s.fab, pressed && { transform: [{ scale: 0.96 }] }]}
          onPress={() => navigation.navigate("AddPlannedPaymentScreen")}
          accessibilityRole="button"
          accessibilityLabel="Add planned payment"
        >
          <Icon source="plus" size={24} color={c.onPrimary} />
        </Pressable>
      )}
    </View>
  );
};

const getStyles = (theme) => {
  const c = theme.colors;
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: c.background },
    errorText: { fontFamily: type.ui, fontSize: 15, color: c.onSurfaceVariant, textAlign: "center", marginTop: 48, paddingHorizontal: PAGE_EDGE },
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
    notice: { flexDirection: "row", alignItems: "center", gap: 8 },
    noticeText: { fontFamily: type.uiMedium, fontSize: 13, color: c.error },
    list: { paddingHorizontal: PAGE_EDGE, paddingBottom: 120, flexGrow: 1 },
    sectionHead: { flexDirection: "row", alignItems: "baseline", gap: 8, marginTop: 20, marginBottom: 8, paddingHorizontal: 4 },
    sectionTitle: { fontFamily: type.uiMedium, fontSize: 13, color: c.onSurfaceVariant },
    sectionCount: { fontFamily: type.mono, fontSize: 12, color: c.muted },
    rowWrap: {
      backgroundColor: c.surface,
      borderLeftWidth: theme.isDark ? StyleSheet.hairlineWidth : 0,
      borderRightWidth: theme.isDark ? StyleSheet.hairlineWidth : 0,
      borderColor: c.outline,
    },
    rowFirst: {
      borderTopLeftRadius: 16,
      borderTopRightRadius: 16,
      borderTopWidth: theme.isDark ? StyleSheet.hairlineWidth : 0,
    },
    rowLast: {
      borderBottomLeftRadius: 16,
      borderBottomRightRadius: 16,
      borderBottomWidth: theme.isDark ? StyleSheet.hairlineWidth : 0,
    },
    rowDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.outline },
    card: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
    leaf: {
      width: 44,
      height: 48,
      borderRadius: 12,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: c.outline,
      backgroundColor: c.background,
      alignItems: "center",
      justifyContent: "center",
    },
    leafMonth: { fontFamily: type.uiMedium, fontSize: 11, lineHeight: 14, color: c.primary },
    leafDay: { fontFamily: type.monoMedium, fontSize: 18, lineHeight: 22, color: c.onSurface },
    body: { flex: 1, minWidth: 0 },
    name: { fontFamily: type.uiMedium, fontSize: 15, lineHeight: 20, color: c.onSurface },
    metaRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2 },
    meta: { flex: 1, fontFamily: type.ui, fontSize: 13, lineHeight: 18, color: c.onSurfaceVariant },
    right: { alignItems: "flex-end", gap: 4, maxWidth: "42%" },
    amount: { fontFamily: type.monoMedium, fontSize: 15, lineHeight: 20, fontVariant: ["tabular-nums"] },
    chip: { paddingHorizontal: 8, height: 20, borderRadius: 6, justifyContent: "center" },
    chipQuiet: { paddingHorizontal: 0 },
    chipText: { fontFamily: type.uiMedium, fontSize: 11 },
    empty: { alignItems: "center", paddingHorizontal: 24, paddingTop: 48 },
    emptyTile: {
      width: 64,
      height: 64,
      borderRadius: 20,
      backgroundColor: c.primaryContainer,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 16,
    },
    emptyTitle: { fontFamily: type.uiSemiBold, fontSize: 18, color: c.onSurface },
    emptyText: { fontFamily: type.ui, fontSize: 14, lineHeight: 20, color: c.onSurfaceVariant, textAlign: "center", marginTop: 6, maxWidth: 300 },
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

export default PlannedPaymentScreen;
