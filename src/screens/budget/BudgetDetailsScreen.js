import React, { useCallback, useEffect, useMemo, useState } from "react";
import { View, ScrollView, StyleSheet, Pressable, RefreshControl, TouchableOpacity } from "react-native";
import { Text, Icon } from "react-native-paper";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { LineChart, PieChart } from "react-native-gifted-charts";
import Svg, { Circle, Ellipse, Path } from "react-native-svg";
import { useRoute, useNavigation, useFocusEffect } from "@react-navigation/native";

import useTheme from "../../store/themeStore";
import { useTabletType } from "../../hooks/useLayout";
import usePrivacyStore from "../../store/privacyStore";
import { formatCurrency, getCurrencySymbol, shortParts, shortUnit } from "../../utils/formatters";
import { useBudget, useDeleteBudget } from "../../hooks/useCreateBudget";
import { useBudgetTransactions } from "../../hooks/useBudgetTransactions";
import { useCategories } from "../../hooks/useCategories";
import { useCountUp } from "../../hooks/useCountUp";
import { Column, Columns, StackHeader, Group, Row } from "../../components/ui";
import { SectionHeader, PAGE_EDGE } from "../../components/SectionHeader";
import { appAlert } from "../../components/Dialog";
import { saveStatus } from "../../components/SaveDialog";
import { type } from "../../config/theme";

const DAY = 24 * 60 * 60 * 1000;
const ease = Easing.bezier(0.22, 1, 0.36, 1);
const PANEL_AMBER = "#E0A84B";
const PREVIEW_COUNT = 6;

const PERIOD_LABELS = { DAILY: "Daily", WEEKLY: "Weekly", MONTHLY: "Monthly", QUARTERLY: "Quarterly", YEARLY: "Yearly" };
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const shortDate = (d) => d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
const amountOf = (t) => Math.abs(Number(t.convertedAmount ?? t.amount) || 0);

const splitAmount = (value, short) => {
  if (short) return shortParts(value, short);
  const [whole, cents] = Math.abs(value || 0)
    .toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    .split(".");
  return { whole, cents };
};

const BudgetDetailScreen = () => {
  const { currentTheme: theme } = useTheme();
  const c = theme.colors;
  const styles = useTabletType(useMemo(() => getStyles(theme), [theme]));
  const navigation = useNavigation();
  const { budget: opened } = useRoute().params;
  const { data: latest } = useBudget(opened.id);
  const budget = latest || opened;
  const hidden = usePrivacyStore((st) => st.hideAmounts);

  const [refreshing, setRefreshing] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [chartWidth, setChartWidth] = useState(0);
  const [focusedCat, setFocusedCat] = useState(-1);

  const { mutate: deleteBudget } = useDeleteBudget();
  const { transactions = [], spentAmount = 0, refetch } = useBudgetTransactions(budget);
  const { categories: allCategories = [] } = useCategories();

  useFocusEffect(
    useCallback(() => {
      refetch();
    }, [refetch]),
  );

  const currency = budget.currency || "USD";
  const symbol = getCurrencySymbol(currency);
  const money = useCallback((v) => (hidden ? `${symbol} ••••` : formatCurrency(v, currency, symbol)), [currency, symbol, hidden]);

  const period = useMemo(() => {
    const start = new Date(budget.periodStart);
    const end = new Date(budget.periodEnd);
    const now = new Date();
    const valid = !isNaN(start) && !isNaN(end) && end > start;
    const span = valid ? end - start : 1;
    return {
      start,
      end,
      valid,
      ended: valid && now > end,
      totalDays: valid ? Math.max(1, Math.ceil(span / DAY)) : 1,
      daysLeft: valid && now <= end ? Math.max(1, Math.ceil((end - now) / DAY)) : 0,
      elapsed: valid ? clamp((now - start) / span, 0, 1) : 1,
    };
  }, [budget.periodStart, budget.periodEnd]);

  const allocated = Number(budget.allocatedAmount) || 0;
  const spent = spentAmount || 0;
  const remaining = allocated - spent;
  const used = allocated > 0 ? spent / allocated : 0;
  const isOver = spent > allocated && allocated > 0;
  const expectedByNow = allocated * period.elapsed;
  const projected = period.elapsed >= 0.05 ? spent / period.elapsed : null;
  const perDayLeft = remaining > 0 && period.daysLeft > 0 ? remaining / period.daysLeft : 0;

  const status = isOver
    ? { label: "Over budget", icon: "alert-circle", tone: c.panelOut }
    : used >= 0.75
      ? { label: "Near limit", icon: "alert", tone: PANEL_AMBER }
      : !period.ended && spent > expectedByNow * 1.1 && spent > 0
        ? { label: "Spending fast", icon: "speedometer", tone: PANEL_AMBER }
        : { label: "On track", icon: "check-circle", tone: c.panelIn };

  const categoryById = useMemo(() => Object.fromEntries(allCategories.map((cat) => [cat.id, cat])), [allCategories]);
  const series = useMemo(() => c.series || [c.primary], [c.series, c.primary]);
  const colorFor = useCallback(
    (id = "") => {
      let hash = 0;
      for (let i = 0; i < id.length; i++) hash = (id.charCodeAt(i) + ((hash << 5) - hash)) | 0;
      return series[Math.abs(hash) % series.length];
    },
    [series],
  );

  const categoryRows = useMemo(() => {
    const totals = {};
    const counts = {};
    transactions.forEach((t) => {
      totals[t.category] = (totals[t.category] || 0) + amountOf(t);
      counts[t.category] = (counts[t.category] || 0) + 1;
    });
    return Object.keys(totals)
      .filter((id) => totals[id] > 0)
      .map((id) => ({
        id,
        name: categoryById[id]?.name || "Uncategorized",
        icon: categoryById[id]?.icon || "shape-outline",
        color: colorFor(id),
        amount: totals[id],
        count: counts[id],
      }))
      .sort((a, b) => b.amount - a.amount);
  }, [transactions, categoryById, colorFor]);
  const topCategory = categoryRows[0]?.amount || 0;
  const focused = categoryRows[focusedCat] || null;
  const donutData = useMemo(
    () =>
      categoryRows.map((r, i) => ({
        value: r.amount,
        color: r.color,
        focused: i === focusedCat,
        onPress: () => setFocusedCat((cur) => (cur === i ? -1 : i)),
      })),
    [categoryRows, focusedCat],
  );

  const trend = useMemo(() => {
    if (!period.valid || !transactions.length) return null;
    const bucketDays = period.totalDays > 62 ? 7 : 1;
    const buckets = Math.max(2, Math.ceil(period.totalDays / bucketDays));
    const perBucket = new Array(buckets).fill(0);
    transactions.forEach((t) => {
      const i = Math.floor((new Date(t.date) - period.start) / (bucketDays * DAY));
      if (i >= 0 && i < buckets) perBucket[i] += amountOf(t);
    });
    const todayIndex = clamp(Math.floor((Date.now() - period.start) / (bucketDays * DAY)), 0, buckets - 1);
    const labelAt = new Set([0, Math.floor((buckets - 1) / 2), buckets - 1]);
    const label = (i) => (labelAt.has(i) ? shortDate(new Date(period.start.getTime() + i * bucketDays * DAY)) : "");

    let running = 0;
    const actual = perBucket.slice(0, todayIndex + 1).map((v, i) => {
      running += v;
      return { value: running, label: label(i) };
    });
    const pace = perBucket.map((_, i) => ({ value: (allocated * (i + 1)) / buckets, label: label(i) }));
    actual.forEach((p) => delete p.label);
    return { actual, pace, buckets, max: Math.max(allocated, running, 1) };
  }, [transactions, period, allocated]);

  const fill = useSharedValue(0);
  useEffect(() => {
    fill.value = withTiming(clamp(used, 0, 1), { duration: 800, easing: ease });
  }, [used]);
  const fillStyle = useAnimatedStyle(() => ({ width: `${fill.value * 100}%` }));
  const shown = useCountUp(Math.abs(remaining));
  const { whole, cents } = splitAmount(shown, shortUnit(remaining));

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await refetch();
    } finally {
      setRefreshing(false);
    }
  };

  const addExpense = () =>
    navigation.navigate("AddTransactionScreen", {
      prefill: {
        type: "expense",
        ...(budget.categories?.length === 1 ? { category: budget.categories[0] } : {}),
        ...(budget.accountIds?.length === 1 ? { accountId: budget.accountIds[0] } : {}),
      },
    });

  const editBudget = () => navigation.navigate("CreateBudgetScreen", { budgetId: budget.id, budgetData: budget });

  const confirmDelete = () =>
    saveStatus.confirm({
      icon: "trash-can-outline",
      tone: "clay",
      title: "Delete this budget?",
      body: `${budget.name}. Your transactions stay, only the budget is removed`,
      confirm: { label: "Delete", icon: "trash-can-outline" },
      onConfirm: () => {
        saveStatus.begin({ title: "Deleting budget" });
        deleteBudget(budget.id, {
          onSuccess: () => {
            saveStatus.succeed({ title: "Budget deleted", body: budget.name });
            navigation.goBack();
          },
          onError: (error) => {
            saveStatus.fail();
            appAlert("Couldn't delete the budget", error?.message || "Try again");
          },
        });
      },
    });

  const insight = (() => {
    if (period.ended) {
      return { icon: "calendar-check", tone: "neutral", text: `This budget ended on ${shortDate(period.end)}` };
    }
    if (isOver) {
      return { icon: "alert-circle-outline", tone: "clay", text: `${money(spent - allocated)} over the limit, with ${period.daysLeft} day${period.daysLeft !== 1 ? "s" : ""} to go` };
    }
    if (spent === 0) {
      return { icon: "sprout-outline", tone: "moss", text: `Nothing spent yet. About ${money(allocated / period.totalDays)} a day keeps you on track` };
    }
    if (projected != null && projected > allocated) {
      return { icon: "trending-up", tone: "amber", text: `At this pace you'll spend ${money(projected)} by ${shortDate(period.end)}, ${money(projected - allocated)} over` };
    }
    if (projected != null) {
      return { icon: "leaf", tone: "moss", text: `At this pace you'll finish with about ${money(allocated - projected)} to spare` };
    }
    return { icon: "leaf", tone: "moss", text: `You've used ${Math.round(used * 100)}% so far. Plenty of room left` };
  })();
  const insightTones = {
    moss: [c.primaryContainer, c.primary],
    amber: [c.warningContainer, c.warning],
    clay: [c.errorContainer, c.error],
    neutral: [c.surfaceVariant, c.onSurfaceVariant],
  };
  const [insightBg, insightFg] = insightTones[insight.tone];

  const sortedTx = useMemo(() => [...transactions].sort((a, b) => new Date(b.date) - new Date(a.date)), [transactions]);
  const visibleTx = showAll ? sortedTx : sortedTx.slice(0, PREVIEW_COUNT);

  return (
    <View style={styles.container}>
      <StackHeader
        title="Budget"
        onBack={() => navigation.goBack()}
        right={
          <TouchableOpacity onPress={editBudget} style={styles.headerButton} accessibilityRole="button" accessibilityLabel="Edit budget" activeOpacity={0.6}>
            <Icon source="pencil-outline" size={20} color={c.onSurface} />
          </TouchableOpacity>
        }
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.primary} colors={[c.primary]} />}
      >
        <Columns>
          <Column>
            <View style={styles.hero}>
              <HeroRings color={c.onPanel} />
              <View style={styles.heroTop}>
                <View style={styles.periodChip}>
                  <Icon source="calendar-blank-outline" size={14} color={c.onPanel} />
                  <Text style={styles.periodText} numberOfLines={1}>
                    {PERIOD_LABELS[budget.period] || "Budget"}
                    {period.valid ? ` · ${shortDate(period.start)} – ${shortDate(period.end)}` : ""}
                  </Text>
                </View>
                <View style={styles.statusPill} accessibilityLabel={`Status: ${status.label}`}>
                  <Icon source={status.icon} size={14} color={status.tone} />
                  <Text style={styles.statusText}>{status.label}</Text>
                </View>
              </View>

              <Text style={styles.heroName} numberOfLines={2} accessibilityRole="header">
                {budget.name}
              </Text>

              <Text style={styles.heroLabel}>{isOver ? "Over by" : "Left to spend"}</Text>
              <View style={styles.amountRow} accessible accessibilityLabel={`${isOver ? "Over by" : "Left to spend"} ${money(Math.abs(remaining))}`}>
                <Text style={styles.amountSymbol}>{symbol}</Text>
                <Text style={[styles.amount, isOver && { color: c.panelOut }]} numberOfLines={1} adjustsFontSizeToFit>
                  {hidden ? "••••" : whole}
                  {!hidden && <Text style={shortUnit(remaining) ? null : styles.cents}>.{cents}</Text>}
                </Text>
              </View>
              <Text style={styles.heroSub}>
                Spent <Text style={styles.heroSubStrong}>{money(spent)}</Text> of {money(allocated)}
              </Text>

              <View style={styles.trackWrap}>
                <View style={styles.track}>
                  <Animated.View style={[styles.trackFill, { backgroundColor: status.tone }, fillStyle]} />
                </View>
                {!period.ended && period.valid && (
                  <View style={[styles.paceMarker, { left: `${period.elapsed * 100}%` }]} accessibilityLabel="Today's even pace" />
                )}
              </View>
              <View style={styles.trackLegend}>
                <Text style={styles.trackLegendText}>{Math.round(used * 100)}% used</Text>
                <Text style={styles.trackLegendText}>
                  {period.ended ? "Period ended" : `${period.daysLeft} day${period.daysLeft !== 1 ? "s" : ""} left`}
                </Text>
              </View>

              {!period.ended && (
                <Pressable
                  onPress={addExpense}
                  style={({ pressed }) => [styles.cta, pressed && { opacity: 0.85 }]}
                  accessibilityRole="button"
                  accessibilityLabel="Add an expense to this budget"
                >
                  <Icon source="plus" size={18} color={c.panel} />
                  <Text style={styles.ctaText}>Add expense</Text>
                </Pressable>
              )}
            </View>

            <View style={styles.stats}>
              <Stat
                styles={styles}
                label="Per day left"
                value={period.ended || isOver ? "—" : money(perDayLeft)}
                art={<CoinStack color={c.primary} />}
              />
              <Stat
                styles={styles}
                art={<FinishFlag color={projected != null && !period.ended && projected > allocated ? c.warning : c.primary} />}
                label="Projected spend"
                value={projected != null && !period.ended ? money(projected) : "—"}
                tone={projected != null && !period.ended && projected > allocated ? c.warning : undefined}
              />
            </View>

            <View style={[styles.insight, { backgroundColor: insightBg }]}>
              <Icon source={insight.icon} size={20} color={insightFg} />
              <Text style={styles.insightText}>{insight.text}</Text>
            </View>
          </Column>
          <Column top={-20}>
            {categoryRows.length > 0 && (
              <View style={styles.section}>
                <SectionHeader title="Where it went" meta={`${categoryRows.length} ${categoryRows.length === 1 ? "category" : "categories"}`} theme={theme} />
                <View style={styles.card}>
                  <View style={styles.donutWrap} accessibilityLabel="Share of spending by category. Tap a slice to see it.">
                    <PieChart
                      data={donutData}
                      donut
                      radius={84}
                      innerRadius={62}
                      extraRadius={6}
                      innerCircleColor={c.surface}
                      strokeWidth={categoryRows.length > 1 ? 2 : 0}
                      strokeColor={c.surface}
                      isAnimated
                      centerLabelComponent={() => (
                        <View style={styles.donutCenter}>
                          <Text style={styles.donutCenterLabel} numberOfLines={1}>
                            {focused ? focused.name : "Spent"}
                          </Text>
                          <Text style={styles.donutCenterValue} numberOfLines={1} adjustsFontSizeToFit>
                            {money(focused ? focused.amount : spent)}
                          </Text>
                          <Text style={styles.donutCenterMeta}>
                            {focused ? `${Math.round((focused.amount / spent) * 100)}% of spending` : `${Math.round(used * 100)}% of budget`}
                          </Text>
                        </View>
                      )}
                    />
                  </View>
                  {categoryRows.map((r, i) => {
                    const share = spent > 0 ? r.amount / spent : 0;
                    return (
                      <TouchableOpacity
                        key={r.id}
                        style={[styles.catRow, styles.catRowDivider, i === focusedCat && { backgroundColor: r.color + "12" }]}
                        activeOpacity={0.7}
                        onPress={() => setFocusedCat((cur) => (cur === i ? -1 : i))}
                        accessibilityRole="button"
                        accessibilityState={{ selected: i === focusedCat }}
                      >
                        <View style={[styles.catIcon, { backgroundColor: r.color + "22" }]}>
                          <Icon source={r.icon} size={18} color={r.color} />
                        </View>
                        <View style={styles.catBody}>
                          <View style={styles.catTop}>
                            <Text style={styles.catName} numberOfLines={1}>
                              {r.name}
                            </Text>
                            <Text style={styles.catAmount}>{money(r.amount)}</Text>
                          </View>
                          <View style={styles.catTrack}>
                            <View style={[styles.catFill, { width: `${(r.amount / topCategory) * 100}%`, backgroundColor: r.color }]} />
                          </View>
                          <Text style={styles.catMeta}>
                            {Math.round(share * 100)}% of spending · {r.count} transaction{r.count !== 1 ? "s" : ""}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}

            {trend && (
              <View style={styles.section}>
                <SectionHeader title="Spending pace" meta={period.totalDays > 62 ? "by week" : "by day"} theme={theme} />
                <View style={styles.card} onLayout={(e) => setChartWidth(e.nativeEvent.layout.width)}>
                  <View style={styles.chartLegend}>
                    <LegendDot color={c.primary} label="Spent so far" styles={styles} />
                    <LegendDot color={c.muted} label="Even pace" dashed styles={styles} />
                  </View>
                  {chartWidth > 0 && (
                    <LineChart
                      data={trend.pace}
                      data2={trend.actual}
                      width={chartWidth - 48}
                      height={160}
                      initialSpacing={8}
                      endSpacing={8}
                      spacing={Math.max(4, (chartWidth - 64) / (trend.buckets - 1))}
                      maxValue={trend.max * 1.1}
                      noOfSections={4}
                      areaChart
                      curved
                      isAnimated
                      animationDuration={900}
                      thickness1={1.5}
                      thickness2={3}
                      color1={c.muted}
                      color2={c.primary}
                      strokeDashArray1={[5, 5]}
                      startOpacity1={0}
                      endOpacity1={0}
                      startFillColor2={c.primary}
                      endFillColor2={c.primary}
                      startOpacity2={0.22}
                      endOpacity2={0.02}
                      hideDataPoints
                      hideYAxisText
                      yAxisThickness={0}
                      xAxisThickness={StyleSheet.hairlineWidth}
                      xAxisColor={c.outline}
                      rulesType="dashed"
                      rulesColor={c.hairline}
                      xAxisLabelTextStyle={styles.chartLabel}
                    />
                  )}
                </View>
              </View>
            )}

            <View style={styles.section}>
              <SectionHeader title="Transactions" meta={transactions.length ? String(transactions.length) : null} theme={theme} />
              {sortedTx.length === 0 ? (
                <View style={[styles.card, styles.empty]}>
                  <View style={styles.emptyIcon}>
                    <Icon source="receipt-text-outline" size={24} color={c.primary} />
                  </View>
                  <Text style={styles.emptyTitle}>No spending yet</Text>
                  <Text style={styles.emptyText}>Expenses in this budget's categories show up here</Text>
                </View>
              ) : (
                <View style={styles.card}>
                  {visibleTx.map((t, i) => {
                    const color = colorFor(t.category);
                    const d = new Date(t.date);
                    const foreign = t.originalCurrency && t.originalCurrency !== currency;
                    return (
                      <TouchableOpacity
                        key={t.id}
                        style={[styles.txRow, i > 0 && styles.catRowDivider]}
                        activeOpacity={0.7}
                        onPress={() => navigation.navigate("TransactionDetailsScreen", { transactionId: t.id })}
                        accessibilityRole="button"
                      >
                        <View style={[styles.catIcon, { backgroundColor: color + "22" }]}>
                          <Icon source={categoryById[t.category]?.icon || "shape-outline"} size={18} color={color} />
                        </View>
                        <View style={styles.catBody}>
                          <Text style={styles.catName} numberOfLines={1}>
                            {t.description?.trim() || categoryById[t.category]?.name || "Expense"}
                          </Text>
                          <Text style={styles.catMeta} numberOfLines={1}>
                            {categoryById[t.category]?.name || "Uncategorized"} · {shortDate(d)}
                          </Text>
                        </View>
                        <View style={styles.txAmountCol}>
                          <Text style={styles.txAmount}>-{money(amountOf(t))}</Text>
                          {foreign && !hidden && (
                            <Text style={styles.txForeign}>
                              {formatCurrency(Math.abs(t.originalAmount ?? t.amount), t.originalCurrency, getCurrencySymbol(t.originalCurrency))}
                            </Text>
                          )}
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                  {sortedTx.length > PREVIEW_COUNT && (
                    <TouchableOpacity style={styles.showAll} onPress={() => setShowAll((v) => !v)} activeOpacity={0.6} accessibilityRole="button">
                      <Text style={styles.showAllText}>{showAll ? "Show fewer" : `Show all ${sortedTx.length}`}</Text>
                      <Icon source={showAll ? "chevron-up" : "chevron-down"} size={18} color={c.primary} />
                    </TouchableOpacity>
                  )}
                </View>
              )}
            </View>

            <Group style={styles.dangerGroup} footer="Deleting a budget keeps every transaction">
              <Row icon="delete-outline" label="Delete budget" danger onPress={confirmDelete} chevron={false} />
            </Group>
          </Column>
        </Columns>
      </ScrollView>
    </View>
  );
};

const HeroRings = ({ color }) => (
  <Svg style={StyleSheet.absoluteFill} viewBox="0 0 360 420" preserveAspectRatio="xMaxYMin slice" pointerEvents="none">
    {[56, 100, 148, 200, 256, 316].map((r, i) => (
      <Circle key={r} cx={352} cy={-8} r={r} stroke={color} strokeOpacity={0.09 - i * 0.012} strokeWidth={1.5} fill="none" />
    ))}
    <Circle cx={352} cy={-8} r={40} fill={color} fillOpacity={0.05} />
  </Svg>
);

const CoinStack = ({ color }) => (
  <Svg style={StyleSheet.absoluteFill} viewBox="0 0 160 80" preserveAspectRatio="xMaxYMax slice" pointerEvents="none">
    {[0, 1, 2, 3].map((i) => {
      const y = 70 - i * 9;
      return (
        <Path
          key={i}
          d={`M110 ${y} a22 7 0 0 0 44 0 v-6 a22 7 0 0 0 -44 0 z`}
          fill={color}
          fillOpacity={0.06 + i * 0.02}
          stroke={color}
          strokeOpacity={0.18}
          strokeWidth={1}
        />
      );
    })}
    <Ellipse cx={132} cy={37} rx={22} ry={7} fill={color} fillOpacity={0.14} stroke={color} strokeOpacity={0.22} strokeWidth={1} />
  </Svg>
);

const FinishFlag = ({ color }) => (
  <Svg style={StyleSheet.absoluteFill} viewBox="0 0 160 80" preserveAspectRatio="xMaxYMax slice" pointerEvents="none">
    <Path d="M70 76 C96 74 104 60 124 56 S140 46 142 40" stroke={color} strokeOpacity={0.24} strokeWidth={1.5} strokeDasharray="2 5" strokeLinecap="round" fill="none" />
    <Path d="M142 40 V12" stroke={color} strokeOpacity={0.28} strokeWidth={1.5} strokeLinecap="round" />
    <Path d="M142 12 C148 10 152 16 158 14 V26 C152 28 148 22 142 24 Z" fill={color} fillOpacity={0.16} />
    <Circle cx={142} cy={40} r={3} fill={color} fillOpacity={0.24} />
  </Svg>
);

const Stat = ({ styles, label, value, tone, art }) => (
  <View style={styles.stat} accessible accessibilityLabel={`${label} ${value}`}>
    {art}
    <Text style={styles.statLabel}>{label}</Text>
    <Text style={[styles.statValue, tone && { color: tone }]} numberOfLines={1} adjustsFontSizeToFit>
      {value}
    </Text>
  </View>
);

const LegendDot = ({ color, label, dashed, styles }) => (
  <View style={styles.legendItem}>
    <View style={[styles.legendSwatch, dashed ? { borderColor: color, borderWidth: 1.5, borderStyle: "dashed", backgroundColor: "transparent" } : { backgroundColor: color }]} />
    <Text style={styles.legendText}>{label}</Text>
  </View>
);

const getStyles = (theme) => {
  const c = theme.colors;
  const muted = c.muted || c.onSurfaceVariant;
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: c.background },
    content: { paddingBottom: 40 },
    headerButton: {
      width: 40,
      height: 40,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: c.outline,
    },

    hero: {
      overflow: "hidden",
      marginHorizontal: PAGE_EDGE,
      marginTop: 8,
      padding: 20,
      paddingTop: 16,
      borderRadius: 24,
      backgroundColor: c.panel,
    },
    heroTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
    periodChip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      height: 28,
      paddingHorizontal: 10,
      borderRadius: 14,
      backgroundColor: c.panelTrack,
      flexShrink: 1,
    },
    periodText: { fontFamily: type.uiMedium, fontSize: 12, color: c.onPanel, flexShrink: 1 },
    statusPill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      height: 28,
      paddingHorizontal: 10,
      borderRadius: 14,
      backgroundColor: c.panelTrack,
    },
    statusText: { fontFamily: type.uiMedium, fontSize: 12, color: c.onPanel },
    heroName: { fontFamily: type.uiSemiBold, fontSize: 20, lineHeight: 26, color: c.onPanel, marginTop: 16 },
    heroLabel: { fontFamily: type.ui, fontSize: 14, lineHeight: 20, color: c.onPanelMuted, marginTop: 12 },
    amountRow: { flexDirection: "row", alignItems: "flex-start", marginTop: 2 },
    amountSymbol: { fontFamily: type.uiMedium, fontSize: 20, lineHeight: 28, marginTop: 6, marginRight: 6, color: c.onPanelMuted },
    amount: {
      flexShrink: 1,
      fontFamily: type.uiSemiBold,
      fontSize: 44,
      lineHeight: 52,
      color: c.onPanel,
      fontVariant: ["tabular-nums"],
      includeFontPadding: false,
    },
    cents: { fontFamily: type.uiMedium, fontSize: 24, color: c.onPanelMuted },
    heroSub: { fontFamily: type.ui, fontSize: 14, lineHeight: 20, color: c.onPanelMuted, marginTop: 4 },
    heroSubStrong: { fontFamily: type.monoMedium, color: c.onPanel },
    trackWrap: { marginTop: 20, height: 16, justifyContent: "center" },
    track: { height: 8, borderRadius: 4, overflow: "hidden", backgroundColor: c.panelTrack },
    trackFill: { height: 8, borderRadius: 4 },
    paceMarker: {
      position: "absolute",
      top: 0,
      width: 2,
      height: 16,
      marginLeft: -1,
      borderRadius: 1,
      backgroundColor: c.onPanel,
    },
    trackLegend: { flexDirection: "row", justifyContent: "space-between", marginTop: 6 },
    trackLegendText: { fontFamily: type.mono, fontSize: 12, color: c.onPanelMuted, fontVariant: ["tabular-nums"] },
    cta: {
      marginTop: 16,
      height: 48,
      borderRadius: 14,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      backgroundColor: c.onPanel,
    },
    ctaText: { fontFamily: type.uiSemiBold, fontSize: 15, color: c.panel },

    stats: { flexDirection: "row", gap: 12, marginHorizontal: PAGE_EDGE, marginTop: 12 },
    stat: {
      overflow: "hidden",
      minHeight: 72,
      flex: 1,
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderRadius: 16,
      backgroundColor: c.surface,
      borderWidth: theme.isDark ? StyleSheet.hairlineWidth : 0,
      borderColor: c.outline,
    },
    statLabel: { fontFamily: type.ui, fontSize: 12, lineHeight: 16, color: muted },
    statValue: { fontFamily: type.monoMedium, fontSize: 17, lineHeight: 24, marginTop: 4, color: c.onSurface, fontVariant: ["tabular-nums"] },

    insight: {
      marginHorizontal: PAGE_EDGE,
      marginTop: 12,
      padding: 16,
      borderRadius: 16,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    insightText: { flex: 1, fontFamily: type.ui, fontSize: 14, lineHeight: 20, color: c.onSurface },

    section: { marginTop: 28 },
    card: {
      marginHorizontal: PAGE_EDGE,
      borderRadius: 16,
      backgroundColor: c.surface,
      borderWidth: theme.isDark ? StyleSheet.hairlineWidth : 0,
      borderColor: c.outline,
      overflow: "hidden",
    },
    donutWrap: { alignItems: "center", paddingTop: 20, paddingBottom: 8 },
    donutCenter: { width: 112, alignItems: "center" },
    donutCenterLabel: { fontFamily: type.ui, fontSize: 12, lineHeight: 16, color: muted },
    donutCenterValue: { fontFamily: type.monoMedium, fontSize: 17, lineHeight: 22, color: c.onSurface, marginTop: 2, fontVariant: ["tabular-nums"] },
    donutCenterMeta: { fontFamily: type.ui, fontSize: 11, lineHeight: 14, color: muted, marginTop: 2 },
    catRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
    catRowDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.outline },
    catIcon: { width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center" },
    catBody: { flex: 1, minWidth: 0 },
    catTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
    catName: { flexShrink: 1, fontFamily: type.uiMedium, fontSize: 15, lineHeight: 20, color: c.onSurface },
    catAmount: { fontFamily: type.monoMedium, fontSize: 14, color: c.onSurface, fontVariant: ["tabular-nums"] },
    catTrack: { height: 4, borderRadius: 2, backgroundColor: c.surfaceVariant, marginTop: 8, overflow: "hidden" },
    catFill: { height: 4, borderRadius: 2 },
    catMeta: { fontFamily: type.ui, fontSize: 12, lineHeight: 16, color: muted, marginTop: 4 },

    chartLegend: { flexDirection: "row", gap: 16, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 4 },
    legendItem: { flexDirection: "row", alignItems: "center", gap: 6 },
    legendSwatch: { width: 12, height: 4, borderRadius: 2 },
    legendText: { fontFamily: type.ui, fontSize: 12, color: c.onSurfaceVariant },
    chartLabel: { fontFamily: type.mono, fontSize: 10, color: muted },

    txRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12, minHeight: 64 },
    txAmountCol: { alignItems: "flex-end" },
    txAmount: { fontFamily: type.monoMedium, fontSize: 14, color: c.expense || c.error, fontVariant: ["tabular-nums"] },
    txForeign: { fontFamily: type.mono, fontSize: 11, color: muted, marginTop: 2 },
    showAll: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 4,
      height: 48,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: c.outline,
    },
    showAllText: { fontFamily: type.uiMedium, fontSize: 14, color: c.primary },
    empty: { alignItems: "center", paddingVertical: 28, paddingHorizontal: 24 },
    emptyIcon: {
      width: 48,
      height: 48,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.primaryContainer,
    },
    emptyTitle: { fontFamily: type.uiMedium, fontSize: 15, color: c.onSurface, marginTop: 12 },
    emptyText: { fontFamily: type.ui, fontSize: 13, lineHeight: 18, color: muted, marginTop: 4, textAlign: "center" },

    dangerGroup: { marginTop: 28 },
  });
};

export default BudgetDetailScreen;
