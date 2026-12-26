import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, BackHandler, ScrollView, StyleSheet, TouchableOpacity, View } from "react-native";
import { Icon, Text } from "react-native-paper";
import { useFocusEffect } from "@react-navigation/native";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import useTheme from "../store/themeStore";
import usePrivacyStore from "../store/privacyStore";
import { type } from "../config/theme";
import { useTabletType } from "../hooks/useLayout";
import { PAGE_EDGE } from "../components/SectionHeader";
import { Button, Group, GroupLabel, Pebble, StackHeader } from "../components/ui";
import { SearchField } from "../components/SearchField";
import { FilterDialog } from "../components/FilterDialog";
import { Pagination } from "../components/Pagination";
import { appAlert } from "../components/Dialog";
import { clearActivity, deleteActivity, getActivityIds, getActivityPage } from "../services/activityService";
import { ACTIVITY_FILTERS, ACTIVITY_KINDS } from "../utils/activity";
import { ALL_TIME, periodLabel, periodRange } from "../utils/dateRange";
import { formatCurrency } from "../utils/formatters";

const PAGE_SIZE = 20;
const TONES = { delete: "clay", warn: "amber", add: "moss" };
const ROUTES = {
  transaction: (id) => ["TransactionDetailsScreen", { transactionId: id }],
  account: (id) => ["AccountDetailsScreen", { accountId: id }],
  planned: (id) => ["PlannedPaymentDetailsScreen", { paymentId: id }],
};

const dayTitle = (date) => {
  const today = new Date();
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return "Today";
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return date.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" });
};

const byDay = (rows) => {
  const days = [];
  for (const row of rows) {
    const title = dayTitle(new Date(row.at));
    if (days[days.length - 1]?.title !== title) days.push({ title, rows: [] });
    days[days.length - 1].rows.push(row);
  }
  return days;
};

const ActivityScreen = ({ navigation }) => {
  const { currentTheme: theme } = useTheme();
  const c = theme.colors;
  const s = useTabletType(getStyles(theme));
  const hidden = usePrivacyStore((st) => st.hideAmounts);
  const scroll = useRef(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [period, setPeriod] = useState(ALL_TIME);
  const [filterOpen, setFilterOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const selecting = !!selected;

  const range = periodRange(period);
  const narrowed = filter !== "all" || !!range;
  const options = {
    filter,
    search: search.trim(),
    startDate: range?.start.toISOString(),
    endDate: range?.end.toISOString(),
    page,
    pageSize: PAGE_SIZE,
  };
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["activity", options],
    queryFn: () => getActivityPage(options),
    placeholderData: keepPreviousData,
    staleTime: 0,
  });
  const rows = data?.rows || [];
  const total = data?.total || 0;

  useFocusEffect(
    useCallback(() => {
      refetch();
    }, [refetch]),
  );

  const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE));
  useEffect(() => {
    if (data && page > lastPage) setPage(lastPage);
  }, [data, page, lastPage]);

  const goTo = (n) => {
    setPage(n);
    scroll.current?.scrollTo({ y: 0, animated: false });
  };
  const narrow = (change) => {
    change();
    setSelected(null);
    goTo(1);
  };

  useFocusEffect(
    useCallback(() => {
      if (!selecting) return;
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        setSelected(null);
        return true;
      });
      return () => sub.remove();
    }, [selecting]),
  );

  const toggle = (id) =>
    setSelected((now) => {
      const next = new Set(now);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const allSelected = selecting && total > 0 && selected.size >= total;
  const toggleAll = async () => {
    if (allSelected) return setSelected(new Set());
    try {
      setSelected(new Set(await getActivityIds(options)));
    } catch (error) {
      appAlert("Something went wrong", error?.message || "Please try again");
    }
  };

  const confirmDelete = () => {
    const n = selected.size;
    appAlert(
      n === 1 ? "Delete this event?" : `Delete ${n.toLocaleString()} events?`,
      "They are removed from this list only. Your transactions, accounts and everything else stay as they are.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteActivity([...selected]);
              setSelected(null);
              await refetch();
            } catch (error) {
              appAlert("Something went wrong", error?.message || "Please try again");
            }
          },
        },
      ],
    );
  };

  const confirmClear = () =>
    appAlert("Clear history?", "Only this list is removed. Your transactions, accounts and everything else stay as they are.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Clear history",
        style: "destructive",
        onPress: async () => {
          try {
            await clearActivity();
            goTo(1);
            await refetch();
          } catch (error) {
            appAlert("Something went wrong", error?.message || "Please try again");
          }
        },
      },
    ]);

  const event = (row) => {
    const checked = selecting && selected.has(row.id);
    const route = row.found ? ROUTES[row.kind]?.(row.refId) : null;
    const time = new Date(row.at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
    return (
      <TouchableOpacity
        key={row.id}
        style={[s.event, checked && s.eventOn]}
        onPress={() => (selecting ? toggle(row.id) : route && navigation.navigate(...route))}
        onLongPress={() => toggle(row.id)}
        activeOpacity={selecting || route ? 0.6 : 1}
        accessibilityRole={selecting ? "checkbox" : route ? "button" : "text"}
        accessibilityState={selecting ? { checked } : undefined}
        accessibilityHint={selecting ? undefined : "Hold to select"}
      >
        {selecting ? (
          <View style={s.check}>
            <Icon source={checked ? "checkbox-marked-circle" : "checkbox-blank-circle-outline"} size={24} color={checked ? c.primary : c.onSurfaceVariant} />
          </View>
        ) : (
          <Pebble icon={ACTIVITY_KINDS[row.kind] || "history"} tone={TONES[row.action] || "neutral"} />
        )}
        <View style={s.eventText}>
          <Text style={s.eventTitle} numberOfLines={1}>
            {row.title}
          </Text>
          {!!row.detail && (
            <Text style={s.eventDetail} numberOfLines={2}>
              {row.detail}
            </Text>
          )}
        </View>
        <View style={s.eventRight}>
          {row.amount != null && (
            <Text style={s.eventAmount} numberOfLines={1}>
              {hidden ? "••••" : formatCurrency(row.amount, row.currency, row.symbol)}
            </Text>
          )}
          <Text style={s.eventTime}>{time}</Text>
        </View>
        {!!route && !selecting && <Icon source="chevron-right" size={18} color={c.onSurfaceVariant} />}
      </TouchableOpacity>
    );
  };

  const tag = (label, onClear) => (
    <TouchableOpacity key={label} style={s.tag} onPress={onClear} accessibilityRole="button" accessibilityLabel={`Remove filter: ${label}`}>
      <Text style={s.tagText} numberOfLines={1}>
        {label}
      </Text>
      <Icon source="close" size={14} color={c.primary} />
    </TouchableOpacity>
  );

  return (
    <View style={s.screen}>
      <StackHeader
        title={selecting ? `${selected.size.toLocaleString()} selected` : "History"}
        onBack={() => (selecting ? setSelected(null) : navigation.goBack())}
        right={
          selecting ? (
            <TouchableOpacity style={s.selectAll} onPress={toggleAll} accessibilityRole="button">
              <Text style={s.selectAllText}>{allSelected ? "Select none" : "Select all"}</Text>
            </TouchableOpacity>
          ) : (
            <>
              {total > 0 && (
                <TouchableOpacity style={s.headerButton} onPress={() => setSelected(new Set())} accessibilityRole="button" accessibilityLabel="Select events">
                  <Icon source="checkbox-multiple-marked-outline" size={22} color={c.onSurface} />
                </TouchableOpacity>
              )}
              {(total > 0 || narrowed || !!options.search) && (
                <TouchableOpacity style={s.headerButton} onPress={confirmClear} accessibilityRole="button" accessibilityLabel="Clear history">
                  <Icon source="delete-sweep-outline" size={22} color={c.error} />
                </TouchableOpacity>
              )}
            </>
          )
        }
      />

      <View style={s.tools}>
        <SearchField value={search} onChangeText={(text) => narrow(() => setSearch(text))} placeholder="Search history" style={{ flex: 1 }} />
        <TouchableOpacity style={s.filterButton} onPress={() => setFilterOpen(true)} accessibilityRole="button" accessibilityLabel="Filter history">
          <Icon source="filter-variant" size={20} color={c.onSurface} />
          {narrowed && <View style={s.dot} />}
        </TouchableOpacity>
      </View>
      {narrowed && (
        <View style={s.tags}>
          {filter !== "all" && tag(ACTIVITY_FILTERS.find((f) => f.key === filter)?.label, () => narrow(() => setFilter("all")))}
          {!!range && tag(periodLabel(period), () => narrow(() => setPeriod(ALL_TIME)))}
        </View>
      )}

      <ScrollView ref={scroll} style={{ flex: 1 }} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        {isPending ? (
          <ActivityIndicator style={s.empty} color={c.primary} />
        ) : rows.length === 0 ? (
          <View style={s.empty}>
            <Pebble icon={isError ? "alert-circle-outline" : "history"} tone="neutral" size={64} />
            <Text style={s.emptyTitle}>
              {isError ? "History could not be opened" : narrowed || options.search ? "Nothing found" : "Nothing here yet"}
            </Text>
            <Text style={s.emptyText}>
              {isError
                ? "Go back and open it again"
                : narrowed || options.search
                  ? "Try other dates, or change your search or filter"
                  : "What you add, change or delete shows up here"}
            </Text>
          </View>
        ) : (
          byDay(rows).map((day) => (
            <View key={day.title}>
              <GroupLabel>{day.title}</GroupLabel>
              <Group>{day.rows.map(event)}</Group>
            </View>
          ))
        )}
      </ScrollView>

      <Pagination page={Math.min(page, lastPage)} pageSize={PAGE_SIZE} total={total} onChange={goTo} />

      {selecting && (
        <View style={s.actions}>
          <Button label="Cancel" variant="secondary" icon={null} onPress={() => setSelected(null)} style={{ flex: 1 }} />
          <Button
            label={selected.size ? `Delete ${selected.size.toLocaleString()}` : "Delete"}
            variant="danger"
            icon="delete-outline"
            onPress={confirmDelete}
            disabled={!selected.size}
            style={{ flex: 1 }}
          />
        </View>
      )}

      <FilterDialog
        visible={filterOpen}
        title="Filter history"
        typeLabel="About"
        applyLabel="Show history"
        types={ACTIVITY_FILTERS}
        value={filter}
        period={period}
        onApply={(nextFilter, nextPeriod) =>
          narrow(() => {
            setFilter(nextFilter);
            setPeriod(nextPeriod);
          })
        }
        onClose={() => setFilterOpen(false)}
      />
    </View>
  );
};

const getStyles = (theme) => {
  const c = theme.colors;
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.background },
    headerButton: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
    selectAll: { height: 40, paddingHorizontal: 8, alignItems: "center", justifyContent: "center" },
    selectAllText: { fontFamily: type.uiMedium, fontSize: 14, lineHeight: 20, color: c.primary },
    actions: { flexDirection: "row", gap: 8, paddingHorizontal: PAGE_EDGE, paddingTop: 8, paddingBottom: 12, backgroundColor: c.background },
    tools: { flexDirection: "row", gap: 12, marginHorizontal: PAGE_EDGE, marginTop: 8, marginBottom: 12 },
    filterButton: {
      width: 48,
      height: 48,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.isDark ? c.surfaceVariant : c.surface,
      borderWidth: 1,
      borderColor: c.outline,
    },
    dot: { position: "absolute", top: 10, right: 10, width: 8, height: 8, borderRadius: 4, backgroundColor: c.primary },
    tags: { flexDirection: "row", gap: 8, marginHorizontal: PAGE_EDGE, marginBottom: 4 },
    tag: {
      flexShrink: 1,
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 20,
      backgroundColor: c.primaryContainer,
    },
    tagText: { flexShrink: 1, fontFamily: type.uiMedium, fontSize: 12, color: c.primary },
    content: { paddingBottom: 24, flexGrow: 1 },
    event: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 64, paddingHorizontal: 16, paddingVertical: 10 },
    eventOn: { backgroundColor: c.primaryContainer },
    check: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
    eventText: { flex: 1, minWidth: 0 },
    eventTitle: { fontFamily: type.uiMedium, fontSize: 15, lineHeight: 21, color: c.onSurface },
    eventDetail: { fontFamily: type.ui, fontSize: 13, lineHeight: 18, color: c.onSurfaceVariant },
    eventRight: { alignItems: "flex-end", maxWidth: "38%" },
    eventAmount: { fontFamily: type.mono, fontSize: 13, lineHeight: 20, color: c.onSurface },
    eventTime: { fontFamily: type.ui, fontSize: 12, lineHeight: 18, color: c.onSurfaceVariant },
    empty: { flex: 1, alignItems: "center", justifyContent: "center", padding: 40 },
    emptyTitle: { fontFamily: type.uiMedium, fontSize: 16, lineHeight: 24, color: c.onSurface, marginTop: 16 },
    emptyText: { fontFamily: type.ui, fontSize: 14, lineHeight: 20, color: c.onSurfaceVariant, textAlign: "center", marginTop: 4 },
  });
};

export default ActivityScreen;
