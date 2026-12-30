import { useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, TouchableOpacity, View } from "react-native";
import { Icon, Text } from "react-native-paper";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import useTheme from "../store/themeStore";
import useAuthStore from "../store/authStore";
import usePrivacyStore from "../store/privacyStore";
import { type } from "../config/theme";
import { TRANSACTION_CATEGORIES } from "../config/constants";
import { useTabletType, useTwoColumns } from "../hooks/useLayout";
import { useAccounts } from "../hooks/useAccounts";
import { useCategories } from "../hooks/useCategories";
import { PAGE_EDGE } from "../components/SectionHeader";
import { Button, Column, Columns, Group, GroupLabel, Pebble, Row, StackHeader } from "../components/ui";
import { KeptBars, PaceChart, RingCard, SidewaysBars, SpendingBars, StatCard } from "../components/AnalyticsCharts";
import { FlowWaves } from "../components/CardArt";
import { showDialog } from "../components/Dialog";
import { FilterDialog } from "../components/FilterDialog";
import { saveStatus } from "../components/SaveDialog";
import { getTransactions } from "../services/dataService";
import { deliverPdf, explainPdfError, makePdf } from "../services/reportService";
import { convertCurrency, useExchangeRates } from "../utils/currencyConverter";
import { formatCurrency, formatFullCurrency, getCurrencySymbol } from "../utils/formatters";
import { WEEKDAYS, analyticsFrom, buildAnalytics, compare, describeChange, donutSlices, findInsights } from "../utils/analytics";
import { buildAnalyticsReport } from "../utils/analyticsReport";
import { localDay } from "../utils/csvFormat";
import { ANALYTICS_PERIODS, formatRange, periodLabel, periodRange } from "../utils/dateRange";

const START = { key: "30d" };
const COLUMN_HEIGHT = 120;
const STEPS = [0, 0.25, 0.45, 0.7, 1];

const shortDay = (d) => d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
const times = (n) => `${n.toLocaleString()} ${n === 1 ? "time" : "times"}`;

const AnalyticsScreen = ({ navigation }) => {
  const { currentTheme: theme } = useTheme();
  const c = theme.colors;
  const s = useTabletType(getStyles(theme));
  const twoColumns = useTwoColumns();
  const user = useAuthStore((st) => st.user);
  const base = useAuthStore((st) => st.userProfile?.currency) || "USD";
  const hidden = usePrivacyStore((st) => st.hideAmounts);
  const { rates } = useExchangeRates();
  const { accounts } = useAccounts();
  const { categories } = useCategories();
  const [period, setPeriod] = useState(START);
  const [choosing, setChoosing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pickedDay, setPickedDay] = useState(null);
  const [pickedDate, setPickedDate] = useState(null);

  const symbol = getCurrencySymbol(base);
  const money = (v) => (hidden ? `${symbol} ••••` : formatCurrency(v, base, symbol));

  const range = periodRange(period);
  const rangeKey = range ? `${range.start.toISOString()}/${range.end.toISOString()}` : "all";

  const { data, isPending, isError } = useQuery({
    queryKey: ["transactions", user?.uid, "analytics", rangeKey, new Date().toDateString()],
    queryFn: async () => {
      const end = new Date();
      end.setHours(23, 59, 59, 999);
      const [recent, oldest] = await Promise.all([
        getTransactions(user.uid, { startDate: analyticsFrom(range).toISOString(), endDate: end.toISOString(), limit: 100000, light: true }),
        getTransactions(user.uid, { sortOrder: "asc", limit: 1, light: true }),
      ]);
      return { range, rangeKey, transactions: recent.transactions, firstDate: oldest.transactions[0]?.date };
    },
    enabled: !!user?.uid,
    placeholderData: keepPreviousData,
  });

  const a = useMemo(() => {
    if (!data) return null;
    const currencyOf = Object.fromEntries(accounts.map((x) => [x.id, x.currency]));
    return buildAnalytics({
      ...data,
      toBase: (tx) => {
        const amount = Number(tx.amount) || 0;
        const from = tx.currency || currencyOf[tx.accountId] || base;
        return from === base ? amount : convertCurrency(amount, from, base, rates);
      },
    });
  }, [data, accounts, rates, base]);

  const categoryById = useMemo(() => Object.fromEntries(categories.map((x) => [x.id, x])), [categories]);
  const categoryOf = (id) => categoryById[id] || TRANSACTION_CATEGORIES[id] || { name: "Other", icon: "shape-outline" };
  const categoryName = (id) => (id === null ? "Everything else" : categoryOf(id).name);
  const accountName = (id) => accounts.find((x) => x.id === id)?.name || "Deleted account";

  const header = (
    <>
      <StackHeader
        title="Analytics"
        onBack={() => navigation.goBack()}
        right={
          <>
            {!!a?.count && (
              <TouchableOpacity style={s.headerButton} onPress={() => savePdf()} disabled={saving || data.rangeKey !== rangeKey} accessibilityRole="button" accessibilityLabel="Save as PDF">
                <Icon source="content-save-outline" size={22} color={c.onSurface} />
              </TouchableOpacity>
            )}
            <TouchableOpacity style={s.headerButton} onPress={() => setChoosing(true)} accessibilityRole="button" accessibilityLabel={`Dates: ${periodLabel(period)}. Change`}>
              <Icon source="filter-variant" size={22} color={c.onSurface} />
              {period.key !== START.key && <View style={s.badge} />}
            </TouchableOpacity>
          </>
        }
      />
      <FilterDialog
        visible={choosing}
        title="Choose dates"
        applyLabel="Show analytics"
        period={period}
        periods={ANALYTICS_PERIODS}
        resetTo={START}
        onApply={(_kind, dates) => {
          setPeriod(dates);
          setPickedDay(null);
          setPickedDate(null);
        }}
        onClose={() => setChoosing(false)}
      />
    </>
  );
  if (isPending || isError || !a) {
    return (
      <View style={s.screen}>
        {header}
        <View style={s.empty}>{isError ? <Text style={s.emptyText}>Your records could not be read. Go back and open this again</Text> : <ActivityIndicator color={c.primary} />}</View>
      </View>
    );
  }

  const covered = formatRange({ start: a.start > a.end ? a.end : a.start, end: a.end });
  if (!a.count) {
    return (
      <View style={s.screen}>
        {header}
        <View style={s.empty}>
          <Pebble icon="chart-box-outline" tone="neutral" size={64} />
          <Text style={s.emptyTitle}>No spending in these dates</Text>
          <Text style={s.emptyText}>{`${period.key === "custom" ? covered : periodLabel(period)}. Add expenses, or choose other dates at the top right`}</Text>
        </View>
      </View>
    );
  }

  const change = describeChange(a.spent, a.spentBefore);
  const monthChange = a.month && describeChange(a.month.spent, a.month.before);
  const insights = findInsights(a, { money, categoryName });
  const loading = data.rangeKey !== rangeKey;

  const topDay = a.weekdays.reduce((best, w, i) => (w.value > a.weekdays[best].value ? i : best), 0);
  const shownDay = pickedDay ?? topDay;
  const dayMax = a.weekdays[topDay].value || 1;
  const pickedCell = pickedDate && a.weeks.flat().find((d) => d.key === pickedDate);
  const firstLabel = twoColumns && { marginTop: 8 };

  const facts = [
    { kind: "daily", label: "A day on average", value: money(a.daily) },
    { kind: "typical", label: "Typical purchase", value: money(a.typical) },
    { kind: "quiet", label: "Days without spending", value: `${a.quietDays} of ${a.dayCount}` },
    {
      kind: "kept",
      share: hidden ? 0 : a.saved,
      label: a.saved !== null && a.saved < 0 ? "Spent beyond income" : "Income you kept",
      value: a.saved === null ? "No income" : hidden ? "••••" : `${Math.round(Math.abs(a.saved) * 100)}%`,
    },
  ];

  const slices = donutSlices(a.categories).map((x) => {
    if (x.id === null) return { key: "rest", label: categoryName(null), value: x.value, color: c.neutral[400] };
    const cat = a.categories.find((y) => y.id === x.id);
    const moved = a.comparable ? describeChange(cat.value, cat.before) || "new" : null;
    return { key: x.id, label: categoryName(x.id), value: x.value, detail: [times(cat.count), moved].filter(Boolean).join(" · ") };
  });
  const flowCenter =
    a.saved === null || hidden ? { label: "In and out", value: "" } : { label: a.saved < 0 ? "Overspent" : "Kept", value: `${Math.round(Math.abs(a.saved) * 100)}%` };

  const makeReport = async () => {
    setSaving(true);
    saveStatus.begin({ icon: "file-pdf-box", title: "Generating your PDF" });
    try {
      const amount = (v) => formatFullCurrency(v, base, symbol);
      const html = buildAnalyticsReport({ a, period: covered, currency: base, symbol, money: amount, categoryName, accountName, insights: findInsights(a, { money: amount, categoryName }) });
      const file = await makePdf(`flow-diary-report-${localDay(a.start)}-to-${localDay(a.end)}.pdf`, html);
      saveStatus.fail();
      sendReport(file);
    } catch (error) {
      console.warn("PDF report failed:", error);
      saveStatus.fail();
      const { title, message, retry } = explainPdfError(error);
      showDialog({
        title,
        message,
        icon: "file-alert-outline",
        tone: "clay",
        closeButton: true,
        actions: [retry ? { label: "Try again", icon: "refresh", onPress: makeReport } : { label: "OK", icon: "check" }],
      });
    } finally {
      setSaving(false);
    }
  };
  const sendReport = async (file) => {
    try {
      await deliverPdf(file, covered);
    } catch (error) {
      console.warn("PDF report was not handed over:", error);
      showDialog({
        title: "PDF not saved or shared",
        message: "Your PDF was generated, but it couldn't be saved or shared. Try again, or choose another folder.",
        icon: "file-alert-outline",
        tone: "clay",
        closeButton: true,
        actions: [{ label: "Try again", icon: "refresh", onPress: () => sendReport(file) }],
      });
    }
  };
  function savePdf() {
    saveStatus.confirm({
      icon: "file-pdf-box",
      title: "Save as PDF?",
      body: `A report with charts and tables for ${covered}.${hidden ? " Amounts are hidden in the app, but the PDF will show them." : ""}`,
      confirm: { label: "Generate PDF", icon: "file-pdf-box" },
      onConfirm: makeReport,
    });
  }

  return (
    <View style={s.screen}>
      {header}
      <ScrollView contentContainerStyle={s.content} style={loading && { opacity: 0.5 }} showsVerticalScrollIndicator={false}>
        <Columns>
          <Column>
            <View style={s.panel}>
              <FlowWaves color={c.onPanel} />
              <Text style={s.panelText}>{`Spent · ${period.key === "custom" || loading ? covered : periodLabel(period)}`}</Text>
              <Text style={s.hero} numberOfLines={1} adjustsFontSizeToFit>
                {money(a.spent)}
              </Text>
              <Text style={s.panelText}>
                {change
                  ? `${change[0].toUpperCase()}${compare(change).slice(1)} the ${a.days} days before`
                  : `${a.count.toLocaleString()} ${a.count === 1 ? "purchase" : "purchases"}${a.partial ? ` since ${shortDay(a.start)}` : ""}`}
              </Text>
            </View>
            <View style={s.facts}>
              {facts.map((f) => (
                <StatCard key={f.kind} {...f} theme={theme} />
              ))}
            </View>

            {insights.length > 0 && (
              <>
                <GroupLabel>What stands out</GroupLabel>
                <Group>
                  {insights.map((x) => (
                    <View key={x.icon} style={s.insight}>
                      <Pebble icon={x.icon} size={32} iconSize={18} />
                      <Text style={s.insightText}>{x.text}</Text>
                    </View>
                  ))}
                </Group>
              </>
            )}

            {a.pace.length > 1 && (
              <>
                <GroupLabel>How spending added up</GroupLabel>
                <PaceChart key={data.rangeKey} pace={a.pace} days={a.days} money={money} symbol={symbol} hidden={hidden} theme={theme} />
              </>
            )}

            {a.buckets.length > 1 && (
              <>
                <GroupLabel>{`Spending by ${a.unit}`}</GroupLabel>
                <SpendingBars key={data.rangeKey} buckets={a.buckets} unit={a.unit} money={money} symbol={symbol} hidden={hidden} theme={theme} />
              </>
            )}

            <GroupLabel>Money in and out</GroupLabel>
            <RingCard
              key={`flow-${data.rangeKey}`}
              items={[
                { key: "in", label: "In", value: a.income, color: c.primary },
                { key: "out", label: "Out", value: a.spent, color: c.neutral[400] },
              ]}
              center={flowCenter}
              shares={false}
              money={money}
              theme={theme}
            />

            {a.income > 0 && (a.unit === "month" || a.unit === "year") && a.buckets.length > 1 && (
              <>
                <GroupLabel>What was left of your income</GroupLabel>
                <KeptBars key={data.rangeKey} buckets={a.buckets} money={money} theme={theme} />
              </>
            )}

            {a.month && (
              <>
                <GroupLabel>This month so far</GroupLabel>
                <Group>
                  <Row icon="calendar-month-outline" tone="moss" label="Spent this month" detail={monthChange && `${monthChange[0].toUpperCase()}${compare(monthChange).slice(1)} last month by this day`} value={money(a.month.spent)} />
                  {a.month.before !== null && <Row icon="calendar-arrow-left" label="Last month by this day" value={money(a.month.before)} />}
                </Group>
              </>
            )}

            <GroupLabel>Days of the week</GroupLabel>
            <View style={s.card}>
              <Text style={s.quiet}>{`${a.weekdays[shownDay].label}, on average`}</Text>
              <Text style={s.figure}>{money(a.weekdays[shownDay].value)}</Text>
              <View style={s.columns}>
                {a.weekdays.map((w, i) => (
                  <Pressable
                    key={w.label}
                    style={s.columnSlot}
                    onPress={() => setPickedDay(i)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: i === shownDay }}
                    accessibilityLabel={`${w.label}, ${money(w.value)} on average`}
                  >
                    <View style={s.columnTrack}>
                      <View style={[s.column, { height: Math.max(w.value ? 3 : 1, (w.value / dayMax) * COLUMN_HEIGHT) }, i === shownDay && { backgroundColor: c.primary }]} />
                    </View>
                    <Text style={[s.tick, i === shownDay && s.tickOn]}>{w.label.slice(0, 3)}</Text>
                  </Pressable>
                ))}
              </View>
            </View>

            <GroupLabel>Time of day</GroupLabel>
            <RingCard
              key={`time-${data.rangeKey}`}
              items={a.times.map((t) => ({ key: t.key, label: t.label, value: t.value, detail: `${t.hours} · ${times(t.count)}` }))}
              footer="Goes by the time on each transaction."
              money={money}
              theme={theme}
            />
          </Column>

          <Column>
            <GroupLabel style={firstLabel}>Top categories</GroupLabel>
            <RingCard key={`categories-${data.rangeKey}`} items={slices} footer={a.comparable ? `Compared with the ${a.days} days before.` : null} money={money} theme={theme} />

            <GroupLabel>Spending calendar</GroupLabel>
            <View style={s.card}>
              <Text style={s.quiet}>{pickedCell ? shortDay(pickedCell.date) : `${a.weeks.length} weeks up to ${shortDay(a.end)}`}</Text>
              <Text style={s.figure}>{pickedCell ? (pickedCell.value ? money(pickedCell.value) : "Nothing spent") : "Tap a day"}</Text>
              <View style={s.calendar}>
                <View style={s.calendarDays}>
                  {WEEKDAYS.map((w, i) => (
                    <View key={w} style={s.calendarDay}>
                      <Text style={s.calendarText}>{i % 2 === 0 ? w[0] : ""}</Text>
                    </View>
                  ))}
                </View>
                {a.weeks.map((week) => (
                  <View key={week[0].key} style={s.week}>
                    {week.map((d) =>
                      d.off ? (
                        <View key={d.key} style={s.cell} />
                      ) : (
                        <Pressable
                          key={d.key}
                          style={[s.cell, s.cellOn, d.key === pickedDate && { borderColor: c.onSurface }]}
                          onPress={() => setPickedDate(d.key === pickedDate ? null : d.key)}
                          accessibilityRole="button"
                          accessibilityLabel={`${shortDay(d.date)}, ${d.value ? money(d.value) : "nothing spent"}`}
                        >
                          {d.step > 0 && <View style={[StyleSheet.absoluteFill, { backgroundColor: c.primary, opacity: STEPS[d.step] }]} />}
                        </Pressable>
                      ),
                    )}
                  </View>
                ))}
              </View>
              <View style={s.legend}>
                <Text style={s.calendarText}>Less</Text>
                {STEPS.map((o) => (
                  <View key={o} style={s.legendCell}>
                    {o > 0 && <View style={[StyleSheet.absoluteFill, { backgroundColor: c.primary, opacity: o }]} />}
                  </View>
                ))}
                <Text style={s.calendarText}>More</Text>
              </View>
            </View>

            <GroupLabel>Accounts you pay from</GroupLabel>
            <SidewaysBars
              items={a.accounts.slice(0, 6).map((x) => ({ key: x.id, label: accountName(x.id), value: x.value, detail: `${times(x.count)}${a.spent ? ` · ${Math.round((x.value / a.spent) * 100)}%` : ""}` }))}
              money={money}
              symbol={symbol}
              hidden={hidden}
              theme={theme}
            />

            {a.repeats.length > 0 && (
              <>
                <GroupLabel>What you buy most often</GroupLabel>
                <Group>
                  {a.repeats.slice(0, 5).map((r) => (
                    <Row key={r.name} icon="repeat" tone="moss" label={r.name} detail={times(r.count)} value={money(r.value)} />
                  ))}
                </Group>
              </>
            )}

            <GroupLabel>Biggest purchases</GroupLabel>
            <Group>
              {a.biggest.slice(0, 5).map(({ tx, at, value }) => (
                <Row
                  key={tx.id}
                  icon={categoryOf(tx.category).icon || "shape-outline"}
                  label={tx.description || categoryOf(tx.category).name}
                  detail={shortDay(at)}
                  value={money(value)}
                  onPress={() => navigation.navigate("TransactionDetailsScreen", { transactionId: tx.id })}
                />
              ))}
            </Group>

            <GroupLabel>Your diary habit</GroupLabel>
            <Group footer="Transfers between your accounts are not counted as spending. Other currencies are converted to your main currency at the rates saved now.">
              <Row icon="pencil-outline" tone="moss" label="Days with an entry" value={`${a.enteredDays} of ${a.dayCount}`} />
              <Row icon="fire" tone="amber" label="Longest run of days" value={`${a.longestRun} ${a.longestRun === 1 ? "day" : "days"}`} />
              <Row icon="format-list-bulleted" label="Transactions recorded" value={a.entries.toLocaleString()} />
            </Group>
            <Button label="Save as PDF" icon="content-save-outline" onPress={savePdf} disabled={saving || loading} style={s.save} />
          </Column>
        </Columns>
      </ScrollView>
    </View>
  );
};

const getStyles = (theme) => {
  const c = theme.colors;
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.background },
    headerButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
    badge: { position: "absolute", top: 10, right: 9, width: 8, height: 8, borderRadius: 4, backgroundColor: c.primary },
    save: { marginHorizontal: PAGE_EDGE, marginTop: 28 },
    content: { paddingTop: 8, paddingBottom: 48 },
    empty: { flex: 1, alignItems: "center", justifyContent: "center", padding: 40 },
    emptyTitle: { fontFamily: type.uiMedium, fontSize: 16, lineHeight: 24, color: c.onSurface, marginTop: 16 },
    emptyText: { fontFamily: type.ui, fontSize: 14, lineHeight: 20, color: c.onSurfaceVariant, textAlign: "center", marginTop: 4 },
    card: {
      marginHorizontal: PAGE_EDGE,
      padding: 16,
      borderRadius: 16,
      backgroundColor: c.surface,
      borderWidth: theme.isDark ? StyleSheet.hairlineWidth : 0,
      borderColor: c.outline,
    },
    quiet: { fontFamily: type.ui, fontSize: 13, lineHeight: 18, color: c.onSurfaceVariant },
    panel: { marginHorizontal: PAGE_EDGE, padding: 20, borderRadius: 24, overflow: "hidden", backgroundColor: c.panel },
    panelText: { fontFamily: type.ui, fontSize: 14, lineHeight: 20, color: c.onPanelMuted },
    hero: { fontFamily: type.uiSemiBold, fontSize: 36, lineHeight: 46, color: c.onPanel },
    figure: { fontFamily: type.uiSemiBold, fontSize: 20, lineHeight: 28, color: c.onSurface },
    facts: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 10, marginTop: 10, marginHorizontal: PAGE_EDGE },
    insight: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
    insightText: { flex: 1, fontFamily: type.ui, fontSize: 14, lineHeight: 20, color: c.onSurface },
    columns: { flexDirection: "row", marginTop: 16 },
    columnSlot: { flex: 1, alignItems: "center" },
    columnTrack: { height: COLUMN_HEIGHT, alignSelf: "stretch", alignItems: "center", justifyContent: "flex-end", borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.outline },
    column: { width: 24, borderTopLeftRadius: 4, borderTopRightRadius: 4, backgroundColor: c.neutral[400] },
    tick: { fontFamily: type.ui, fontSize: 12, lineHeight: 16, color: c.onSurfaceVariant, marginTop: 8 },
    tickOn: { fontFamily: type.uiMedium, color: c.onSurface },
    calendar: { flexDirection: "row", marginTop: 16, marginHorizontal: -1 },
    calendarDays: { width: 16 },
    calendarDay: { flex: 1, justifyContent: "center" },
    calendarText: { fontFamily: type.ui, fontSize: 11, lineHeight: 14, color: c.onSurfaceVariant },
    week: { flex: 1 },
    cell: { aspectRatio: 1, margin: 1 },
    cellOn: { borderRadius: 4, overflow: "hidden", backgroundColor: c.surfaceVariant, borderWidth: 1, borderColor: "transparent" },
    legend: { flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 4, marginTop: 12 },
    legendCell: { width: 12, height: 12, borderRadius: 3, overflow: "hidden", backgroundColor: c.surfaceVariant },
  });
};

export default AnalyticsScreen;
