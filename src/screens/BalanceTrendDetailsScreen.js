import React, { useState, useMemo, useEffect } from "react";
import { View, StyleSheet, ScrollView, Pressable, ActivityIndicator, TouchableOpacity } from "react-native";
import { PieChart } from "react-native-gifted-charts";
import { Text, Icon } from "react-native-paper";
import Svg, { Path, Line, Circle, Defs, LinearGradient, Stop, Rect } from "react-native-svg";
import * as d3 from "d3";
import { GestureDetector, Gesture } from "react-native-gesture-handler";
import { useQuery } from "@tanstack/react-query";
import { formatCurrency, getCurrencySymbol, calculateTotalBalance } from "../utils/formatters";
import { convertCurrency, useExchangeRates } from "../utils/currencyConverter";
import { getTransactions } from "../services/dataService";
import useTheme from "../store/themeStore";
import { useTabletType } from "../hooks/useLayout";
import useAuthStore from "../store/authStore";
import usePrivacyStore from "../store/privacyStore";
import { useAccounts } from "../hooks/useAccounts";
import { useCategories } from "../hooks/useCategories";
import { TRANSACTION_CATEGORIES } from "../config/constants";
import { Column, Columns, StackHeader, Segmented } from "../components/ui";
import { PAGE_EDGE } from "../components/SectionHeader";
import { type } from "../config/theme";

const RANGES = [
  { value: "7D", label: "1W", days: 7, since: "a week ago", bucket: "day" },
  { value: "1M", label: "1M", days: 30, since: "a month ago", bucket: "day" },
  { value: "3M", label: "3M", days: 90, since: "3 months ago", bucket: "week" },
  { value: "6M", label: "6M", days: 180, since: "6 months ago", bucket: "month" },
  { value: "1Y", label: "1Y", days: 365, since: "a year ago", bucket: "month" },
];

const VIEWS = [
  { value: "flow", label: "In and out" },
  { value: "categories", label: "Categories" },
  { value: "accounts", label: "Accounts" },
];

const CHART_HEIGHT = 180;
const FLOW_HEIGHT = 140;
const DAY = 24 * 60 * 60 * 1000;

const dayKey = (d) => {
  const x = new Date(d);
  return `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`;
};

const BalanceTrendDetailsScreen = ({ navigation, route }) => {
  const { currentTheme: theme } = useTheme();
  const s = useTabletType(getStyles(theme));
  const c = theme.colors;
  const user = useAuthStore((st) => st.user);
  const profileCurrency = useAuthStore((st) => st.userProfile?.currency);
  const base = route.params?.currency || profileCurrency || "USD";
  const symbol = getCurrencySymbol(base);
  const hidden = usePrivacyStore((st) => st.hideAmounts);
  const { rates } = useExchangeRates();
  const { accounts = [] } = useAccounts();
  const { categories = [] } = useCategories();

  const [rangeKey, setRangeKey] = useState("1M");
  const [view, setView] = useState("flow");
  const [width, setWidth] = useState(0);
  const [scrub, setScrub] = useState(null);
  const [focusedCat, setFocusedCat] = useState(-1);
  useEffect(() => setFocusedCat(-1), [rangeKey]);

  const range = RANGES.find((r) => r.value === rangeKey);

  const start = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - (range.days - 1));
    return d;
  }, [range.days]);

  const { data: txs = [], isLoading } = useQuery({
    queryKey: ["transactions", user?.uid, "trend", rangeKey],
    queryFn: async () => {
      const end = new Date();
      end.setHours(23, 59, 59, 999);
      const res = await getTransactions(user.uid, {
        startDate: start.toISOString(),
        endDate: end.toISOString(),
        limit: 100000,
        sortOrder: "asc",
      });
      return res.transactions || [];
    },
    enabled: !!user?.uid,
  });

  const accountById = useMemo(() => Object.fromEntries(accounts.map((a) => [a.id, a])), [accounts]);

  const inBase = (tx) => {
    const from = tx.currency || accountById[tx.accountId]?.currency || base;
    return from === base ? Number(tx.amount) || 0 : convertCurrency(Number(tx.amount) || 0, from, base, rates);
  };

  const model = useMemo(() => {
    let income = 0;
    let expense = 0;
    const perDay = new Map();
    const perCategory = {};
    const perCategoryCount = {};
    const perAccount = {};

    for (const tx of txs) {
      if (tx.type !== "income" && tx.type !== "expense") continue;
      const v = inBase(tx);
      const k = dayKey(tx.date);
      const day = perDay.get(k) || { income: 0, expense: 0 };
      if (tx.type === "income") {
        income += v;
        day.income += v;
      } else {
        expense += v;
        day.expense += v;
        const cat = tx.category || "other_expense";
        perCategory[cat] = (perCategory[cat] || 0) + v;
        perCategoryCount[cat] = (perCategoryCount[cat] || 0) + 1;
      }
      perDay.set(k, day);
      const acc = (perAccount[tx.accountId] = perAccount[tx.accountId] || { income: 0, expense: 0, count: 0 });
      acc[tx.type] += v;
      acc.count += 1;
    }

    const current = rates ? calculateTotalBalance(accounts, base, rates) || 0 : 0;
    const series = [];
    let running = current;
    for (let i = 0; i < range.days; i++) {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - i);
      const day = perDay.get(dayKey(d)) || { income: 0, expense: 0 };
      series.unshift({ date: d, value: running, ...day });
      running -= day.income - day.expense;
    }

    const buckets = [];
    const index = new Map();
    for (const p of series) {
      let key;
      let label;
      if (range.bucket === "day") {
        key = dayKey(p.date);
        label = p.date.getDate().toString();
      } else if (range.bucket === "week") {
        const monday = new Date(p.date);
        monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
        key = dayKey(monday);
        label = monday.toLocaleDateString("en-US", { month: "short", day: "numeric" });
      } else {
        key = `${p.date.getFullYear()}-${p.date.getMonth()}`;
        label = p.date.toLocaleDateString("en-US", { month: "short" });
      }
      if (!index.has(key)) {
        index.set(key, buckets.length);
        buckets.push({ key, label, income: 0, expense: 0 });
      }
      const b = buckets[index.get(key)];
      b.income += p.income;
      b.expense += p.expense;
    }

    const catList = Object.entries(perCategory)
      .sort(([, a], [, b]) => b - a)
      .map(([id, value], i) => {
        const obj = categories.find((cat) => cat.id === id);
        const def = TRANSACTION_CATEGORIES?.[id];
        return {
          id,
          value,
          amount: value,
          count: perCategoryCount[id] || 0,
          label: obj?.name || def?.name || "Other",
          icon: obj?.icon || def?.icon || "shape-outline",
          color: c.series[i % c.series.length],
        };
      });

    const accList = Object.entries(perAccount)
      .map(([id, v]) => ({ id, name: accountById[id]?.name || "Deleted account", ...v, net: v.income - v.expense }))
      .sort((a, b) => b.income + b.expense - (a.income + a.expense));

    return { income, expense, net: income - expense, series, buckets, catList, accList, current, startValue: series[0]?.value ?? current };
  }, [txs, rates, accounts, categories, range, base]);

  const money = (v, signed = false) => {
    if (hidden) return `${symbol} ••••`;
    const text = formatCurrency(Math.abs(v), base, symbol);
    if (!signed) return v < 0 ? `−${text}` : text;
    return `${v >= 0 ? "+" : "−"}${text}`;
  };

  const chart = useMemo(() => {
    const pts = model.series;
    if (pts.length < 2 || width === 0) return null;
    const values = pts.map((p) => p.value);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const pad = (max - min || Math.abs(max) || 1) * 0.15;
    const x = d3.scaleLinear().domain([0, pts.length - 1]).range([0, width]);
    const y = d3.scaleLinear().domain([min - pad, max + pad]).range([CHART_HEIGHT - 8, 8]);
    const curve = d3.curveMonotoneX;
    const line = d3.line().x((_, i) => x(i)).y((p) => y(p.value)).curve(curve)(pts) || "";
    const area = d3.area().x((_, i) => x(i)).y0(CHART_HEIGHT).y1((p) => y(p.value)).curve(curve)(pts) || "";
    return { x, y, line, area, startY: y(pts[0].value) };
  }, [model.series, width]);

  const pickIndex = (px) => {
    if (!chart) return;
    const n = model.series.length;
    const i = Math.round((Math.min(Math.max(px, 0), width) / (width || 1)) * (n - 1));
    setScrub(i);
  };

  const pan = Gesture.Pan()
    .runOnJS(true)
    .activeOffsetX([-6, 6])
    .failOffsetY([-14, 14])
    .onBegin((e) => pickIndex(e.x))
    .onUpdate((e) => pickIndex(e.x))
    .onFinalize(() => setScrub(null));

  const active = scrub != null ? model.series[scrub] : null;
  const headlineValue = active ? active.value : model.current;
  const change = model.current - model.startValue;
  const changePct = model.startValue ? (change / Math.abs(model.startValue)) * 100 : 0;
  const up = change >= 0;

  const flowWidth = width - 32;

  const flow = useMemo(() => {
    const b = model.buckets;
    if (!b.length || flowWidth <= 0) return null;
    const maxV = Math.max(1, ...b.map((x) => Math.max(x.income, x.expense)));
    const slot = flowWidth / b.length;
    const barW = Math.max(2, Math.min(18, slot * 0.6));
    const half = FLOW_HEIGHT / 2;
    return b.map((x, i) => ({
      ...x,
      cx: slot * i + slot / 2,
      barW,
      hIn: (x.income / maxV) * (half - 4),
      hOut: (x.expense / maxV) * (half - 4),
      half,
    }));
  }, [model.buckets, flowWidth]);

  const labelEvery = flow ? Math.ceil(flow.length / 6) : 1;
  const catTotal = model.catList.reduce((n, x) => n + x.value, 0);
  const topCategory = model.catList[0]?.value || 1;
  const focused = model.catList[focusedCat] || null;
  const donutData = useMemo(
    () =>
      model.catList.map((cat, i) => ({
        value: cat.value,
        color: cat.color,
        focused: i === focusedCat,
        onPress: () => setFocusedCat((cur) => (cur === i ? -1 : i)),
      })),
    [model.catList, focusedCat],
  );

  return (
    <View style={s.screen}>
      <StackHeader title="Balance trend" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        <Columns>
          <Column>
            <View style={s.hero}>
              <Text style={s.heroLabel}>
                {active ? active.date.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }) : `Total balance · ${base}`}
              </Text>
              <Text style={s.heroValue} numberOfLines={1} adjustsFontSizeToFit>
                {money(headlineValue)}
              </Text>
              {active ? (
                <Text style={s.heroMeta}>
                  {hidden ? "In ••••  Out ••••" : `In ${money(active.income)}   Out ${money(active.expense)}`}
                </Text>
              ) : (
                <View style={s.changeRow}>
                  <Icon source={up ? "trending-up" : "trending-down"} size={16} color={up ? c.success : c.error} />
                  <Text style={[s.changeText, { color: up ? c.success : c.error }]}>
                    {hidden ? "••••" : `${money(change, true)}${model.startValue ? ` (${Math.abs(changePct).toFixed(1)}%)` : ""}`}
                  </Text>
                  <Text style={s.changeSince}>vs {range.since}</Text>
                </View>
              )}

              <View style={s.chartBox} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
                {isLoading ? (
                  <ActivityIndicator color={c.primary} style={{ height: CHART_HEIGHT }} />
                ) : chart ? (
                  <GestureDetector gesture={pan}>
                    <View>
                      <Svg width={width} height={CHART_HEIGHT}>
                        <Defs>
                          <LinearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1">
                            <Stop offset="0" stopColor={c.primary} stopOpacity={0.18} />
                            <Stop offset="1" stopColor={c.primary} stopOpacity={0} />
                          </LinearGradient>
                        </Defs>
                        {[0.25, 0.5, 0.75].map((t) => (
                          <Line key={t} x1={0} x2={width} y1={CHART_HEIGHT * t} y2={CHART_HEIGHT * t} stroke={c.outline} strokeWidth={StyleSheet.hairlineWidth} />
                        ))}
                        <Line x1={0} x2={width} y1={chart.startY} y2={chart.startY} stroke={c.muted} strokeDasharray="3 4" strokeWidth={1} opacity={0.6} />
                        <Path d={chart.area} fill="url(#trendFill)" />
                        <Path d={chart.line} stroke={c.primary} strokeWidth={2.5} fill="none" strokeLinecap="round" />
                        {active ? (
                          <>
                            <Line x1={chart.x(scrub)} x2={chart.x(scrub)} y1={0} y2={CHART_HEIGHT} stroke={c.onSurfaceVariant} strokeWidth={1} opacity={0.5} />
                            <Circle cx={chart.x(scrub)} cy={chart.y(active.value)} r={5} fill={c.surface} stroke={c.primary} strokeWidth={2.5} />
                          </>
                        ) : (
                          <Circle
                            cx={chart.x(model.series.length - 1)}
                            cy={chart.y(model.series[model.series.length - 1].value)}
                            r={4}
                            fill={c.primary}
                          />
                        )}
                      </Svg>
                    </View>
                  </GestureDetector>
                ) : null}
              </View>
              <View style={s.axis}>
                <Text style={s.axisText}>{model.series[0]?.date.toLocaleDateString("en-US", { month: "short", day: "numeric" })}</Text>
                <Text style={s.axisText}>Hold and drag to see a day</Text>
                <Text style={s.axisText}>Today</Text>
              </View>

              <View style={s.ranges}>
                {RANGES.map((r) => {
                  const on = r.value === rangeKey;
                  return (
                    <Pressable
                      key={r.value}
                      onPress={() => setRangeKey(r.value)}
                      style={[s.rangeBtn, on && s.rangeBtnOn]}
                      accessibilityRole="button"
                      accessibilityState={{ selected: on }}
                    >
                      <Text style={[s.rangeText, on && s.rangeTextOn]}>{r.label}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={s.totals}>
              {[
                { label: "Money in", value: model.income, color: c.success, icon: "arrow-bottom-left" },
                { label: "Money out", value: model.expense, color: c.onSurface, icon: "arrow-top-right" },
                { label: "Net", value: model.net, color: model.net >= 0 ? c.success : c.error, icon: "plus-minus-variant", signed: true },
              ].map((t) => (
                <View key={t.label} style={s.total}>
                  <View style={s.totalHead}>
                    <Icon source={t.icon} size={14} color={c.muted} />
                    <Text style={s.totalLabel}>{t.label}</Text>
                  </View>
                  <Text style={[s.totalValue, { color: t.color }]} numberOfLines={1} adjustsFontSizeToFit>
                    {money(t.value, t.signed)}
                  </Text>
                </View>
              ))}
            </View>
          </Column>
          <Column top={-24}>
            <View style={s.viewSwitch}>
              <Segmented value={view} onChange={setView} options={VIEWS} />
            </View>

            {view === "flow" && (
              <View style={s.card}>
                <View style={s.cardHead}>
                  <Text style={s.cardTitle}>In and out</Text>
                  <Text style={s.cardMeta}>per {range.bucket}</Text>
                </View>
                {flow && (
                  <Svg width={flowWidth} height={FLOW_HEIGHT}>
                    <Line x1={0} x2={flowWidth} y1={FLOW_HEIGHT / 2} y2={FLOW_HEIGHT / 2} stroke={c.outline} strokeWidth={1} />
                    {flow.map((b) => (
                      <React.Fragment key={b.key}>
                        {b.hIn > 0 && <Rect x={b.cx - b.barW / 2} y={b.half - b.hIn} width={b.barW} height={b.hIn} rx={Math.min(3, b.barW / 2)} fill={c.primary} />}
                        {b.hOut > 0 && <Rect x={b.cx - b.barW / 2} y={b.half + 1} width={b.barW} height={b.hOut} rx={Math.min(3, b.barW / 2)} fill={c.muted} opacity={0.55} />}
                      </React.Fragment>
                    ))}
                  </Svg>
                )}
                {flow && (
                  <View style={[s.flowLabels, { width: flowWidth }]}>
                    {flow.map((b, i) =>
                      i % labelEvery === 0 ? (
                        <Text key={b.key} style={[s.axisText, s.flowLabel, { left: b.cx - 24 }]}>
                          {b.label}
                        </Text>
                      ) : null,
                    )}
                  </View>
                )}
                <View style={s.legend}>
                  <View style={s.legendItem}>
                    <View style={[s.legendDot, { backgroundColor: c.primary }]} />
                    <Text style={s.legendText}>Money in</Text>
                  </View>
                  <View style={s.legendItem}>
                    <View style={[s.legendDot, { backgroundColor: c.muted, opacity: 0.55 }]} />
                    <Text style={s.legendText}>Money out</Text>
                  </View>
                </View>
              </View>
            )}

            {view === "categories" && (
              <View style={[s.card, s.clip]}>
                <View style={s.cardHead}>
                  <Text style={s.cardTitle}>Where money went</Text>
                  <Text style={s.cardMeta}>{money(catTotal)}</Text>
                </View>
                {model.catList.length === 0 ? (
                  <Text style={s.empty}>No spending in this period</Text>
                ) : (
                  <>
                    <View style={s.donutWrap} accessibilityLabel="Share of spending by category. Tap a slice to see it.">
                      <PieChart
                        data={donutData}
                        donut
                        radius={84}
                        innerRadius={62}
                        extraRadius={6}
                        innerCircleColor={c.surface}
                        strokeWidth={model.catList.length > 1 ? 2 : 0}
                        strokeColor={c.surface}
                        isAnimated
                        centerLabelComponent={() => (
                          <View style={s.donutCenter}>
                            <Text style={s.donutCenterLabel} numberOfLines={1}>
                              {focused ? focused.label : "Spent"}
                            </Text>
                            <Text style={s.donutCenterValue} numberOfLines={1} adjustsFontSizeToFit>
                              {money(focused ? focused.value : catTotal)}
                            </Text>
                            <Text style={s.donutCenterMeta} numberOfLines={1}>
                              {focused
                                ? `${Math.round((focused.value / catTotal) * 100)}% of spending`
                                : `${model.catList.length} ${model.catList.length === 1 ? "category" : "categories"}`}
                            </Text>
                          </View>
                        )}
                      />
                    </View>
                    {model.catList.map((cat, i) => {
                      const share = catTotal ? cat.value / catTotal : 0;
                      return (
                        <TouchableOpacity
                          key={cat.id}
                          style={[s.catRow, s.catRowDivider, i === focusedCat && { backgroundColor: cat.color + "12" }]}
                          activeOpacity={0.7}
                          onPress={() => setFocusedCat((cur) => (cur === i ? -1 : i))}
                          accessibilityRole="button"
                          accessibilityState={{ selected: i === focusedCat }}
                        >
                          <View style={[s.catIcon, { backgroundColor: cat.color + "22" }]}>
                            <Icon source={cat.icon} size={18} color={cat.color} />
                          </View>
                          <View style={s.catBody}>
                            <View style={s.catTop}>
                              <Text style={s.catName} numberOfLines={1}>
                                {cat.label}
                              </Text>
                              <Text style={s.catValue}>{money(cat.value)}</Text>
                            </View>
                            <View style={s.catTrack}>
                              <View style={[s.catFill, { width: `${(cat.value / topCategory) * 100}%`, backgroundColor: cat.color }]} />
                            </View>
                            <Text style={s.catMeta}>
                              {Math.round(share * 100)}% of spending · {cat.count} transaction{cat.count !== 1 ? "s" : ""}
                            </Text>
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </>
                )}
              </View>
            )}

            {view === "accounts" && (
              <View style={s.card}>
                <View style={s.cardHead}>
                  <Text style={s.cardTitle}>By account</Text>
                  <Text style={s.cardMeta}>in {base}</Text>
                </View>
                {model.accList.length === 0 ? (
                  <Text style={s.empty}>No activity in this period</Text>
                ) : (
                  model.accList.map((a, i) => (
                    <View key={a.id} style={[s.accRow, i > 0 && s.accDivider]}>
                      <View style={{ flex: 1 }}>
                        <Text style={s.catName} numberOfLines={1}>
                          {a.name}
                        </Text>
                        <Text style={s.accMeta}>
                          {a.count} {a.count === 1 ? "entry" : "entries"}
                        </Text>
                      </View>
                      <View style={s.accNums}>
                        <Text style={[s.accIn]}>{hidden ? "••••" : `+${formatCurrency(a.income, base, symbol)}`}</Text>
                        <Text style={s.accOut}>{hidden ? "••••" : `−${formatCurrency(a.expense, base, symbol)}`}</Text>
                      </View>
                      <Text style={[s.accNet, { color: a.net >= 0 ? c.success : c.error }]}>{money(a.net, true)}</Text>
                    </View>
                  ))
                )}
              </View>
            )}

            <Text style={s.footnote}>
              Amounts in other currencies are converted to {base} with your current rates. Transfers between your accounts are left out.
            </Text>
          </Column>
        </Columns>
      </ScrollView>
    </View>
  );
};

const getStyles = (theme) => {
  const c = theme.colors;
  const card = {
    marginHorizontal: PAGE_EDGE,
    padding: 16,
    borderRadius: 20,
    backgroundColor: c.surface,
    borderWidth: theme.isDark ? StyleSheet.hairlineWidth : 0,
    borderColor: c.outline,
  };
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.background },
    content: { paddingTop: 8, paddingBottom: 48 },
    hero: { ...card, paddingHorizontal: 0, paddingBottom: 12 },
    heroLabel: { fontFamily: type.ui, fontSize: 14, color: c.onSurfaceVariant, paddingHorizontal: 16 },
    heroValue: {
      fontFamily: type.uiSemiBold,
      fontSize: 34,
      lineHeight: 42,
      color: c.onSurface,
      marginTop: 4,
      paddingHorizontal: 16,
      fontVariant: ["tabular-nums"],
    },
    heroMeta: { fontFamily: type.mono, fontSize: 13, color: c.onSurfaceVariant, marginTop: 4, paddingHorizontal: 16, height: 20 },
    changeRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4, paddingHorizontal: 16, height: 20 },
    changeText: { fontFamily: type.monoMedium, fontSize: 13 },
    changeSince: { fontFamily: type.ui, fontSize: 13, color: c.muted },
    chartBox: { marginTop: 16, height: CHART_HEIGHT },
    axis: { flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 16, marginTop: 6 },
    axisText: { fontFamily: type.mono, fontSize: 11, color: c.muted },
    ranges: { flexDirection: "row", gap: 4, paddingHorizontal: 12, marginTop: 12 },
    rangeBtn: { flex: 1, height: 32, borderRadius: 10, alignItems: "center", justifyContent: "center" },
    rangeBtnOn: { backgroundColor: c.primaryContainer },
    rangeText: { fontFamily: type.monoMedium, fontSize: 12, color: c.onSurfaceVariant },
    rangeTextOn: { color: c.primary },
    totals: { flexDirection: "row", gap: 8, marginHorizontal: PAGE_EDGE, marginTop: 12 },
    total: {
      flex: 1,
      padding: 12,
      borderRadius: 16,
      backgroundColor: c.surface,
      borderWidth: theme.isDark ? StyleSheet.hairlineWidth : 0,
      borderColor: c.outline,
    },
    totalHead: { flexDirection: "row", alignItems: "center", gap: 4 },
    totalLabel: { fontFamily: type.ui, fontSize: 12, color: c.onSurfaceVariant },
    totalValue: { fontFamily: type.monoMedium, fontSize: 15, marginTop: 6, fontVariant: ["tabular-nums"] },
    viewSwitch: { marginHorizontal: PAGE_EDGE, marginTop: 24, marginBottom: 12 },
    card,
    clip: { overflow: "hidden" },
    cardHead: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginBottom: 16 },
    cardTitle: { fontFamily: type.uiSemiBold, fontSize: 16, color: c.onSurface },
    cardMeta: { fontFamily: type.mono, fontSize: 12, color: c.muted },
    flowLabels: { height: 16, marginTop: 6 },
    flowLabel: { position: "absolute", width: 48, textAlign: "center" },
    legend: { flexDirection: "row", gap: 16, marginTop: 12 },
    legendItem: { flexDirection: "row", alignItems: "center", gap: 6 },
    legendDot: { width: 10, height: 10, borderRadius: 3 },
    legendText: { fontFamily: type.ui, fontSize: 12, color: c.onSurfaceVariant },
    empty: { fontFamily: type.ui, fontSize: 14, color: c.onSurfaceVariant, textAlign: "center", paddingVertical: 24 },
    donutWrap: { alignItems: "center", paddingTop: 4, paddingBottom: 12 },
    donutCenter: { width: 112, alignItems: "center" },
    donutCenterLabel: { fontFamily: type.ui, fontSize: 12, lineHeight: 16, color: c.muted },
    donutCenterValue: { fontFamily: type.monoMedium, fontSize: 17, lineHeight: 22, color: c.onSurface, marginTop: 2, fontVariant: ["tabular-nums"] },
    donutCenterMeta: { fontFamily: type.ui, fontSize: 11, lineHeight: 14, color: c.muted, marginTop: 2 },
    catRow: { flexDirection: "row", alignItems: "center", gap: 12, marginHorizontal: -16, paddingHorizontal: 16, paddingVertical: 12 },
    catRowDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.outline },
    catIcon: { width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center" },
    catBody: { flex: 1, minWidth: 0 },
    catTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
    catName: { flexShrink: 1, fontFamily: type.uiMedium, fontSize: 15, lineHeight: 20, color: c.onSurface },
    catValue: { fontFamily: type.monoMedium, fontSize: 14, color: c.onSurface, fontVariant: ["tabular-nums"] },
    catTrack: { height: 4, borderRadius: 2, backgroundColor: c.surfaceVariant, marginTop: 8, overflow: "hidden" },
    catFill: { height: 4, borderRadius: 2 },
    catMeta: { fontFamily: type.ui, fontSize: 12, lineHeight: 16, color: c.muted, marginTop: 4 },
    accRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 },
    accDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.outline },
    accMeta: { fontFamily: type.mono, fontSize: 11, color: c.muted, marginTop: 2 },
    accNums: { alignItems: "flex-end" },
    accIn: { fontFamily: type.mono, fontSize: 12, color: c.success },
    accOut: { fontFamily: type.mono, fontSize: 12, color: c.onSurfaceVariant },
    accNet: { width: 96, textAlign: "right", fontFamily: type.monoMedium, fontSize: 14 },
    footnote: { fontFamily: type.ui, fontSize: 12, lineHeight: 18, color: c.muted, marginHorizontal: PAGE_EDGE + 4, marginTop: 16 },
  });
};

export default BalanceTrendDetailsScreen;
