import { useMemo, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, TouchableOpacity, View } from "react-native";
import { Icon, Text } from "react-native-paper";
import useTheme from "../store/themeStore";
import useAuthStore from "../store/authStore";
import usePrivacyStore from "../store/privacyStore";
import { type } from "../config/theme";
import { TRANSACTION_CATEGORIES } from "../config/constants";
import { useTwoColumns } from "../hooks/useLayout";
import { useAccounts } from "../hooks/useAccounts";
import { useBudgets } from "../hooks/useBudgets";
import { useCategories } from "../hooks/useCategories";
import { useLedger } from "../hooks/useLedger";
import { PAGE_EDGE } from "../components/SectionHeader";
import { Column, Columns, Group, GroupLabel, Pebble, StackHeader } from "../components/ui";
import { FlowBars, NetWorthChart, RingCard } from "../components/AnalyticsCharts";
import { FilterDialog } from "../components/FilterDialog";
import { accountSlices, budgetUse, buildRangeSheet } from "../utils/balanceSheet";
import { convertCurrency, useExchangeRates } from "../utils/currencyConverter";
import { ANALYTICS_PERIODS, formatRange, periodLabel, periodRange } from "../utils/dateRange";
import { SLICE_COLORS } from "../utils/chartShapes";
import { formatCurrency, getCurrencySymbol } from "../utils/formatters";

const START = { key: "12m" };

const BalanceSheetScreen = ({ navigation }) => {
  const { currentTheme: theme } = useTheme();
  const c = theme.colors;
  const s = getStyles(theme);
  const twoColumns = useTwoColumns();
  const base = useAuthStore((st) => st.userProfile?.currency) || "USD";
  const hidden = usePrivacyStore((st) => st.hideAmounts);
  const { rates } = useExchangeRates();
  const { accounts } = useAccounts();
  const { budgets } = useBudgets();
  const { categories } = useCategories();
  const { transactions, isLoading } = useLedger();
  const [period, setPeriod] = useState(START);
  const [choosing, setChoosing] = useState(false);
  const [picked, setPicked] = useState(null);

  const symbol = getCurrencySymbol(base);
  const money = (v, currency = base, sign = symbol) => (hidden ? `${sign} ••••` : formatCurrency(v, currency, sign));

  const today = new Date().toDateString();
  const toBase = useMemo(() => (v, from) => (!from || from === base ? v : convertCurrency(v, from, base, rates)), [base, rates]);
  const sheet = useMemo(
    () => buildRangeSheet({ accounts, transactions, range: periodRange(period), toBase }),
    [accounts, transactions, period, toBase, today],
  );
  const { periods, before: first, unit } = sheet;

  const at = Math.min(picked ?? periods.length - 1, periods.length - 1);
  const current = periods[at];
  const previous = periods[at - 1];
  const earlier = previous || first;

  const choosePeriod = (value) => {
    setPeriod(value);
    setPicked(null);
  };

  const plans = useMemo(() => {
    if (!current) return [];
    const convert = (v, from, to) => (!from || from === to ? v : convertCurrency(v, from, to, rates));
    return budgets.filter((b) => b.period !== "ONE_TIME").map((budget) => {
      const uses = budgetUse({ budget, transactions, accounts, periods: previous ? [previous, current] : [current], unit, convert });
      return { budget, now: uses[uses.length - 1], before: uses.length > 1 ? uses[0] : null };
    });
  }, [budgets, transactions, accounts, rates, current, previous, unit]);

  const categoryName = (id) => (categories.find((x) => x.id === id) || TRANSACTION_CATEGORIES[id])?.name || "Deleted category";

  const header = (
    <>
      <StackHeader
        title="Balance sheet"
        onBack={() => navigation.goBack()}
        right={
          !!accounts.length && (
            <TouchableOpacity style={s.headerButton} onPress={() => setChoosing(true)} accessibilityRole="button" accessibilityLabel={`Dates: ${periodLabel(period)}. Change`}>
              <Icon source="filter-variant" size={22} color={c.onSurface} />
              {period.key !== START.key && <View style={s.badge} />}
            </TouchableOpacity>
          )
        }
      />
      <FilterDialog
        visible={choosing}
        title="Choose dates"
        applyLabel="Show balance sheet"
        period={period}
        periods={ANALYTICS_PERIODS}
        resetTo={START}
        onApply={(_kind, dates) => choosePeriod(dates)}
        onClose={() => setChoosing(false)}
      />
    </>
  );

  if (isLoading || !accounts.length) {
    return (
      <View style={s.screen}>
        {header}
        <View style={s.empty}>
          {isLoading ? (
            <ActivityIndicator color={c.primary} />
          ) : (
            <>
              <Pebble icon="scale-balance" tone="neutral" size={64} />
              <Text style={s.emptyText}>Add an account to see what you have and what you owe</Text>
            </>
          )}
        </View>
      </View>
    );
  }

  if (!current) {
    return (
      <View style={s.screen}>
        {header}
        <View style={s.empty}>
          <Pebble icon="calendar-blank-outline" tone="neutral" size={64} />
          <Text style={s.emptyText}>You had no accounts in these dates. Choose other dates at the top right</Text>
        </View>
      </View>
    );
  }

  const ringOf = (side) => {
    const { named, rest } = accountSlices({ accounts, periods, at, side, toBase });
    return rest === null ? named : [...named, { key: "rest", label: "Other accounts", value: rest, color: c.neutral[400] }];
  };
  const assets = ringOf("assets");
  const debtColors = [...SLICE_COLORS[theme.isDark ? "dark" : "light"]].reverse();
  const debts = ringOf("debts").map((x, i) => ({ ...x, color: x.color || debtColors[i] }));

  const last = periods[periods.length - 1];
  const income = periods.reduce((n, p) => n + p.income, 0);
  const expense = periods.reduce((n, p) => n + p.expense, 0);
  const opening = first ? first.net : periods[0].net - periods[0].income + periods[0].expense;
  const grown = Math.round((last.net - opening) * 100) / 100;
  const facts = [
    { label: "Net worth change", value: grown ? `${grown > 0 ? "+" : "-"}${money(Math.abs(grown))}` : "No change", color: grown > 0 ? c.success : grown < 0 ? c.error : c.onSurface },
    { label: "Debt against assets", value: hidden ? "••••" : last.assets > 0 ? `${Math.round((last.liabilities / last.assets) * 100)}%` : "No assets", color: c.onSurface },
    { label: "Money in", value: money(income), color: c.onSurface },
    { label: "Money out", value: money(expense), color: c.onSurface },
  ];

  const shownAccounts = accounts.filter((a) => a.id in current.balances);
  const sizeOf = (a) => Math.abs(toBase(current.balances[a.id], a.currency));
  const largest = shownAccounts.reduce((most, a) => Math.max(most, sizeOf(a)), 0) || 1;

  const renderChange = (value, before, { currency, sign, lessIsGood } = {}) => {
    if (before === undefined || before === null) return null;
    const change = Math.round((value - before) * 100) / 100;
    if (!change) return <Text style={s.small}>No change</Text>;
    return (
      <View style={s.change}>
        <Icon source={change > 0 ? "arrow-up" : "arrow-down"} size={12} color={change > 0 === !lessIsGood ? c.success : c.error} />
        <Text style={s.small}>{money(Math.abs(change), currency, sign)}</Text>
      </View>
    );
  };

  const renderLine = ({ key, label, value, before, strong, bar, ...options }) => (
    <View key={key || label} style={s.lineWrap}>
      <View style={s.line}>
        <View style={s.lineText}>
          <Text style={[s.label, strong && s.strong]} numberOfLines={1}>
            {label}
          </Text>
          {before !== undefined && before !== null && <Text style={s.small}>{`Before: ${money(before, options.currency, options.sign)}`}</Text>}
        </View>
        <View style={s.lineValue}>
          <Text style={[s.value, strong && s.strong]} numberOfLines={1} adjustsFontSizeToFit>
            {money(value, options.currency, options.sign)}
          </Text>
          {renderChange(value, before, options)}
        </View>
      </View>
      {bar !== undefined && !hidden && (
        <View style={[s.track, s.lineBar]}>
          <View style={[s.fill, { width: `${bar * 100}%`, backgroundColor: value < 0 ? c.expense : c.primary }]} />
        </View>
      )}
    </View>
  );

  const renderBar = (use, label, color) => (
    <View style={s.barRow}>
      <View style={s.barHead}>
        <Text style={s.small} numberOfLines={1}>
          {label}
        </Text>
        <Text style={s.small}>{hidden ? "••••" : `${Math.round(use.share * 100)}%`}</Text>
      </View>
      <View style={s.track}>
        <View style={[s.fill, { width: hidden ? 0 : `${Math.min(100, use.share * 100)}%`, backgroundColor: color }]} />
      </View>
    </View>
  );

  return (
    <View style={s.screen}>
      {header}
      <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        <View style={s.covered}>
          {period.key !== "custom" && <Text style={[s.label, s.strong]}>{periodLabel(period)}</Text>}
          <Text style={s.small}>{formatRange({ start: sheet.start, end: sheet.end })}</Text>
        </View>
        <Columns>
          <Column>
            <NetWorthChart
              points={periods}
              first={first}
              at={at}
              onPick={setPicked}
              unit={unit}
              money={money}
              hidden={hidden}
              tiles={false}
              onlyNote={current.next > new Date() ? undefined : "Choose more days to see a trend line."}
              theme={theme}
            />

            {periods.length > 1 && (
              <View style={s.stepper}>
                <TouchableOpacity onPress={() => setPicked(at - 1)} disabled={at === 0} style={[s.step, at === 0 && s.off]} accessibilityRole="button" accessibilityLabel={`Earlier ${unit}`}>
                  <Icon source="chevron-left" size={22} color={c.onSurface} />
                </TouchableOpacity>
                <View style={s.stepText}>
                  <Text style={[s.label, s.strong, s.center]}>{current.title}</Text>
                  <Text style={[s.small, s.center]}>{earlier ? `Compared with ${earlier.title.replace(/^(Yesterday|Last week)$/, (x) => x.toLowerCase())}` : `No earlier ${unit} to compare with`}</Text>
                </View>
                <TouchableOpacity
                  onPress={() => setPicked(at + 1)}
                  disabled={at === periods.length - 1}
                  style={[s.step, at === periods.length - 1 && s.off]}
                  accessibilityRole="button"
                  accessibilityLabel={`Later ${unit}`}
                >
                  <Icon source="chevron-right" size={22} color={c.onSurface} />
                </TouchableOpacity>
              </View>
            )}

            <Group style={periods.length === 1 && s.spaced}>
              {renderLine({ label: "Assets", value: current.assets, before: earlier?.assets })}
              {renderLine({ label: "Liabilities", value: current.liabilities, before: earlier?.liabilities, lessIsGood: true })}
              {renderLine({ label: "Net worth", value: current.net, before: earlier?.net, strong: true })}
            </Group>

            <GroupLabel>Over all these dates</GroupLabel>
            <View style={s.facts}>
              {facts.map((f) => (
                <View key={f.label} style={s.fact} accessible accessibilityLabel={`${f.label}: ${f.value}`}>
                  <Text style={s.small}>{f.label}</Text>
                  <Text style={[s.factValue, { color: f.color }]} numberOfLines={1} adjustsFontSizeToFit>
                    {f.value}
                  </Text>
                </View>
              ))}
            </View>

            {(income > 0 || expense > 0) && (
              <>
                <GroupLabel>Money in and out</GroupLabel>
                <FlowBars buckets={periods} at={at} onPick={setPicked} unit={unit} money={money} symbol={symbol} hidden={hidden} theme={theme} />
              </>
            )}
          </Column>

          <Column>
            {current.assets > 0 && (
              <>
                <GroupLabel style={twoColumns && { marginTop: 0 }}>{`What you have · ${current.title}`}</GroupLabel>
                <RingCard items={assets} shares={!hidden} money={money} theme={theme} />
              </>
            )}
            {current.liabilities > 0 && debts.length > 1 && (
              <>
                <GroupLabel>{`What you owe · ${current.title}`}</GroupLabel>
                <RingCard items={debts} shares={!hidden} money={money} theme={theme} />
              </>
            )}

            <GroupLabel>Accounts</GroupLabel>
            <Group footer="Worked out from your balances now and your transactions. Other currencies use the rates saved now.">
              {shownAccounts.map((a) =>
                renderLine({
                  key: a.id,
                  label: a.name,
                  value: current.balances[a.id],
                  before: earlier && (earlier.balances[a.id] ?? 0),
                  currency: a.currency,
                  sign: a.symbol || a.currency,
                  bar: sizeOf(a) / largest,
                }),
              )}
            </Group>

            {plans.length > 0 && (
              <>
                <GroupLabel>Budgets by category</GroupLabel>
                <Group footer={`Budgets set for another length of time are scaled to a ${unit}.`}>
                  {plans.map(({ budget, now, before }) => {
                    const sign = getCurrencySymbol(budget.currency);
                    return (
                      <View key={budget.id} style={s.budget}>
                        <Text style={[s.label, s.strong]} numberOfLines={1}>
                          {budget.name}
                        </Text>
                        <Text style={s.small}>{`${money(now.spent, budget.currency, sign)} of ${money(now.limit, budget.currency, sign)}`}</Text>
                        {renderBar(now, current.title, now.share > 1 ? c.error : now.share >= 0.75 ? c.warning : c.primary)}
                        {!!before && renderBar(before, previous.title, c.neutral[400])}
                        <View style={s.categories}>
                          {budget.categories.map((id) => (
                            <View key={id} style={s.category}>
                              <Text style={[s.small, s.categoryName]} numberOfLines={1}>
                                {categoryName(id)}
                              </Text>
                              <Text style={s.categoryValue}>{money(now.categories[id], budget.currency, sign)}</Text>
                              <View style={s.categoryChange}>{renderChange(now.categories[id], before?.categories[id], { currency: budget.currency, sign, lessIsGood: true })}</View>
                            </View>
                          ))}
                        </View>
                      </View>
                    );
                  })}
                </Group>
              </>
            )}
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
    content: { paddingTop: 8, paddingBottom: 48 },
    empty: { flex: 1, alignItems: "center", justifyContent: "center", padding: 40 },
    emptyText: { fontFamily: type.ui, fontSize: 14, lineHeight: 20, marginTop: 16, textAlign: "center", color: c.onSurfaceVariant },
    stepper: { flexDirection: "row", alignItems: "center", marginHorizontal: PAGE_EDGE, marginTop: 20, marginBottom: 12 },
    step: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: c.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: c.outline },
    stepText: { flex: 1, paddingHorizontal: 8 },
    off: { opacity: 0.35 },
    center: { textAlign: "center" },
    headerButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
    badge: { position: "absolute", top: 10, right: 9, width: 8, height: 8, borderRadius: 4, backgroundColor: c.primary },
    covered: { marginHorizontal: PAGE_EDGE, marginBottom: 12 },
    spaced: { marginTop: 12 },
    facts: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 10, marginHorizontal: PAGE_EDGE },
    fact: { width: "48.5%", padding: 14, borderRadius: 16, backgroundColor: c.surface },
    factValue: { fontFamily: type.uiSemiBold, fontSize: 18, lineHeight: 26, marginTop: 4, fontVariant: ["tabular-nums"] },
    lineWrap: { justifyContent: "center", minHeight: 60, paddingHorizontal: 16, paddingVertical: 10 },
    line: { flexDirection: "row", alignItems: "center", gap: 12 },
    lineBar: { height: 6, marginTop: 8 },
    lineText: { flex: 1, minWidth: 0 },
    lineValue: { maxWidth: "55%", alignItems: "flex-end" },
    label: { fontFamily: type.ui, fontSize: 15, lineHeight: 20, color: c.onSurface },
    strong: { fontFamily: type.uiSemiBold },
    value: { fontFamily: type.uiMedium, fontSize: 15, lineHeight: 20, color: c.onSurface, fontVariant: ["tabular-nums"] },
    small: { fontFamily: type.ui, fontSize: 12, lineHeight: 16, color: c.onSurfaceVariant },
    change: { flexDirection: "row", alignItems: "center", gap: 2 },
    budget: { padding: 16 },
    barRow: { marginTop: 10 },
    barHead: { flexDirection: "row", justifyContent: "space-between", gap: 12, marginBottom: 4 },
    track: { height: 8, borderRadius: 4, overflow: "hidden", backgroundColor: c.surfaceVariant },
    fill: { height: 8, borderRadius: 4 },
    categories: { marginTop: 12, gap: 6 },
    category: { flexDirection: "row", alignItems: "center", gap: 8 },
    categoryName: { flex: 1, minWidth: 0 },
    categoryValue: { fontFamily: type.uiMedium, fontSize: 12, lineHeight: 16, color: c.onSurface, fontVariant: ["tabular-nums"] },
    categoryChange: { minWidth: 84, alignItems: "flex-end" },
  });
};

export default BalanceSheetScreen;
