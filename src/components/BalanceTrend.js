import React, { useMemo, useState, useCallback, useEffect } from "react";
import { View, StyleSheet, TouchableOpacity } from "react-native";
import { Text, Icon, useTheme } from "react-native-paper";
import usePrivacyStore from "../store/privacyStore";
import { useShortAmounts } from "../store/amountStore";
import Svg, { Path, Line, Circle, Defs, LinearGradient, Stop, G } from "react-native-svg";
import * as d3 from "d3";
import { runOnJS, useSharedValue } from "react-native-reanimated";
import { GestureDetector, Gesture } from "react-native-gesture-handler";
import { formatCurrency, getCurrencySymbol } from "../utils/formatters";
import { type } from "../config/theme";
import { SectionHeader, PAGE_EDGE } from "./SectionHeader";

const CHART_HEIGHT = 160;
const PADDING = { top: 12, right: 16, bottom: 12, left: 16 };
const GRID_LINES = 3;

const TIME_RANGES = [
  { value: "7D", label: "1W", days: 7, since: "a week ago" },
  { value: "30D", label: "1M", days: 30, since: "a month ago" },
  { value: "90D", label: "3M", days: 90, since: "3 months ago" },
];

export const BalanceTrend = ({ data = [], currency = "USD", onViewMore }) => {
  const theme = useTheme();
  const styles = useMemo(() => getStyles(theme), [theme]);

  const [selectedRange, setSelectedRange] = useState("7D");
  const [chartWidth, setChartWidth] = useState(0);
  const [activePoint, setActivePoint] = useState(null);

  const processedData = useMemo(() => {
    if (!data || data.length === 0) return [];

    const range = TIME_RANGES.find((r) => r.value === selectedRange);
    const days = (range && range.days) || 7;
    const sliced = data.slice(-days);

    return sliced.map((item, index) => ({
      value: item?.y ?? item?.balance ?? item?.value ?? 0,
      date: item?.label ?? item?.date ?? `D${index + 1}`,
      fullDate: item?.date,
    }));
  }, [data, selectedRange]);

  const metrics = useMemo(() => {
    if (!processedData.length) return null;

    const values = processedData.map((d) => d.value);
    const current = values[values.length - 1];
    const start = values[0];
    const change = current - start;
    const percent = start !== 0 ? (change / Math.abs(start)) * 100 : 0;

    return {
      current,
      change,
      percent,
      high: Math.max(...values),
      low: Math.min(...values),
      avg: values.reduce((a, b) => a + b, 0) / values.length,
      isPositive: change >= 0,
    };
  }, [processedData]);

  const effectiveWidth = Math.max(chartWidth - PADDING.left - PADDING.right, 0);

  const { path, area, points } = useMemo(() => {
    if (processedData.length < 2 || effectiveWidth === 0) {
      return { path: "", area: "", points: [] };
    }

    const values = processedData.map((d) => d.value);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const range = max - min || 1;

    const yMin = min - range * 0.2;
    const yMax = max + range * 0.1;

    const x = d3
      .scaleLinear()
      .domain([0, processedData.length - 1])
      .range([0, effectiveWidth]);

    const y = d3.scaleLinear().domain([yMin, yMax]).range([CHART_HEIGHT, 0]);

    const curve = d3.curveCatmullRom.alpha(0.5);

    const lineGen = d3
      .line()
      .x((d, i) => x(i))
      .y((d) => y(d.value))
      .curve(curve);

    const areaGen = d3
      .area()
      .x((d, i) => x(i))
      .y0(CHART_HEIGHT)
      .y1((d) => y(d.value))
      .curve(curve);

    const pts = processedData.map((d, i) => ({
      ...d,
      x: x(i),
      y: y(d.value),
    }));

    return {
      path: lineGen(processedData) || "",
      area: areaGen(processedData) || "",
      points: pts,
    };
  }, [processedData, effectiveWidth]);

  const lineColor = theme.colors.primary;
  const changeColor = metrics?.isPositive ? theme.colors.success : theme.colors.error;
  const range = TIME_RANGES.find((r) => r.value === selectedRange) || TIME_RANGES[0];

  const hidden = usePrivacyStore((st) => st.hideAmounts);
  const short = useShortAmounts();
  const formatValue = useCallback(
    (val) => (hidden ? `${getCurrencySymbol(currency)} ••••` : formatCurrency(val, currency, getCurrencySymbol(currency))),
    [currency, hidden, short]
  );

  const lenSV = useSharedValue(0);
  const widthSV = useSharedValue(0);

  useEffect(() => {
    lenSV.value = processedData.length;
    widthSV.value = effectiveWidth;
  }, [processedData.length, effectiveWidth, lenSV, widthSV]);

  const selectIndexJS = useCallback(
    (idx) => {
      const p = points[idx];
      if (p) setActivePoint(p);
    },
    [points]
  );

  const clearActiveJS = useCallback(() => setActivePoint(null), []);

  const gesture = Gesture.Pan()
    .onBegin((e) => {
      const w = widthSV.value;
      const n = lenSV.value;
      if (w <= 0 || n <= 0) return;

      const x = Math.max(0, Math.min(e.x - PADDING.left, w));
      const idx = Math.round((x / w) * (n - 1));
      runOnJS(selectIndexJS)(idx);
    })
    .onUpdate((e) => {
      const w = widthSV.value;
      const n = lenSV.value;
      if (w <= 0 || n <= 0) return;

      const x = Math.max(0, Math.min(e.x - PADDING.left, w));
      const idx = Math.round((x / w) * (n - 1));
      runOnJS(selectIndexJS)(idx);
    })
    .onFinalize(() => {
      runOnJS(clearActiveJS)();
    });


  if (!data || data.length === 0) {
    return <EmptyState theme={theme} styles={styles} />;
  }

  const svgH = CHART_HEIGHT + PADDING.top + PADDING.bottom;
  const shownValue = activePoint?.value ?? metrics?.current ?? 0;
  const firstLabel = processedData[0]?.date;
  const lastLabel = processedData[processedData.length - 1]?.date;

  return (
    <View style={styles.container}>
      <SectionHeader
        title="Balance trend"
        onAction={onViewMore}
        actionLabel="Details"
        theme={theme}
      />

      <View style={styles.card} onLayout={(e) => setChartWidth(e.nativeEvent.layout.width)}>
        <View style={styles.cardTop}>
          <View style={styles.readout}>
            <Text style={styles.readoutLabel}>
              {activePoint ? activePoint.date : "Latest balance"}
            </Text>
            <Text style={styles.readoutValue} numberOfLines={1} adjustsFontSizeToFit>
              {formatValue(shownValue)}
            </Text>
            {!!metrics && (
              <Text style={styles.change}>
                <Text style={{ color: changeColor }}>
                  {metrics.isPositive ? "+" : "-"}
                  {Math.abs(metrics.percent).toFixed(1)}%
                </Text>
                <Text style={styles.changeRef}> vs {range.since}</Text>
              </Text>
            )}
          </View>

          <View style={styles.rangeSelector}>
            {TIME_RANGES.map((r) => {
              const selected = selectedRange === r.value;
              return (
                <TouchableOpacity
                  key={r.value}
                  onPress={() => setSelectedRange(r.value)}
                  style={[styles.rangeChip, selected && styles.rangeChipSelected]}
                  activeOpacity={0.7}
                  accessibilityState={{ selected }}
                >
                  <Text maxFontSizeMultiplier={1.3} style={[styles.rangeText, selected && styles.rangeTextSelected]}>
                    {r.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {effectiveWidth > 0 && !!path && (
          <GestureDetector gesture={gesture}>
            <View style={{ height: svgH }}>
              <Svg width={effectiveWidth + PADDING.left + PADDING.right} height={svgH}>
                <Defs>
                  <LinearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor={lineColor} stopOpacity="0.18" />
                    <Stop offset="1" stopColor={lineColor} stopOpacity="0" />
                  </LinearGradient>
                </Defs>

                <G x={PADDING.left} y={PADDING.top}>
                  {Array.from({ length: GRID_LINES + 1 }).map((_, i) => {
                    const gy = (CHART_HEIGHT / GRID_LINES) * i;
                    return (
                      <Line
                        key={i}
                        x1={0}
                        y1={gy}
                        x2={effectiveWidth}
                        y2={gy}
                        stroke={theme.colors.outline}
                        strokeWidth={1}
                        strokeDasharray="2 6"
                      />
                    );
                  })}

                  <Path d={area} fill="url(#trendFill)" />
                  <Path
                    d={path}
                    stroke={lineColor}
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    fill="none"
                  />

                  {!!points.length && !activePoint && (
                    <Circle
                      cx={points[points.length - 1].x}
                      cy={points[points.length - 1].y}
                      r={4}
                      fill={lineColor}
                    />
                  )}

                  {!!activePoint && (
                    <>
                      <Line
                        x1={activePoint.x}
                        y1={0}
                        x2={activePoint.x}
                        y2={CHART_HEIGHT}
                        stroke={theme.colors.onSurfaceVariant}
                        strokeWidth={1}
                        strokeDasharray="2 4"
                      />
                      <Circle
                        cx={activePoint.x}
                        cy={activePoint.y}
                        r={5}
                        fill={theme.colors.surface}
                        stroke={lineColor}
                        strokeWidth={2}
                      />
                    </>
                  )}
                </G>
              </Svg>
            </View>
          </GestureDetector>
        )}

        <View style={styles.axis}>
          <Text style={styles.axisLabel}>{firstLabel}</Text>
          <Text style={styles.axisLabel}>{lastLabel}</Text>
        </View>

        <View style={styles.stats}>
          <StatItem styles={styles} label="Low" value={metrics?.low ?? 0} format={formatValue} />
          <StatItem styles={styles} label="Average" value={metrics?.avg ?? 0} format={formatValue} />
          <StatItem styles={styles} label="High" value={metrics?.high ?? 0} format={formatValue} />
        </View>
      </View>
    </View>
  );
};

const StatItem = React.memo(({ styles, label, value, format, align }) => (
  <View style={[styles.statItem, align === "right" && { alignItems: "flex-end" }]}>
    <Text style={styles.statLabel}>{label}</Text>
    <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>
      {format(value)}
    </Text>
  </View>
));

const EmptyState = ({ styles, theme }) => (
  <View style={styles.container}>
    <SectionHeader title="Balance trend" theme={theme} />
    <View style={[styles.card, styles.emptyCard]}>
      <Icon source="chart-line" size={24} color={theme.colors.muted || theme.colors.onSurfaceVariant} />
      <Text style={styles.emptyText}>Your balance line starts with your first transaction</Text>
    </View>
  </View>
);

const getStyles = (theme) =>
  StyleSheet.create({
    container: {
      marginBottom: 32,
    },
    card: {
      marginHorizontal: PAGE_EDGE,
      borderRadius: 20,
      backgroundColor: theme.colors.surface,
      borderWidth: theme.isDark ? StyleSheet.hairlineWidth : 0,
      borderColor: theme.colors.outline,
      overflow: "hidden",
    },
    cardTop: {
      flexDirection: "row",
      justifyContent: "space-between",
      flexWrap: "wrap",
      alignItems: "flex-start",
      paddingHorizontal: 16,
      paddingTop: 16,
      gap: 12,
    },
    readout: {
      flexGrow: 1,
      flexShrink: 1,
      flexBasis: 170,
    },
    readoutLabel: {
      fontFamily: type.ui,
      fontSize: 12,
      lineHeight: 16,
      color: theme.colors.muted || theme.colors.onSurfaceVariant,
    },
    readoutValue: {
      fontFamily: type.monoMedium,
      fontSize: 24,
      lineHeight: 32,
      marginTop: 4,
      color: theme.colors.onSurface,
      fontVariant: ["tabular-nums"],
    },
    change: {
      fontFamily: type.mono,
      fontSize: 12,
      lineHeight: 16,
      marginTop: 4,
      fontVariant: ["tabular-nums"],
    },
    changeRef: {
      fontFamily: type.ui,
      color: theme.colors.muted || theme.colors.onSurfaceVariant,
    },
    rangeSelector: {
      flexDirection: "row",
      padding: 4,
      borderRadius: 12,
      backgroundColor: theme.colors.surfaceVariant,
    },
    rangeChip: {
      minHeight: 28,
      minWidth: 36,
      paddingHorizontal: 8,
      borderRadius: 8,
      alignItems: "center",
      justifyContent: "center",
    },
    rangeChipSelected: {
      backgroundColor: theme.colors.primary,
    },
    rangeText: {
      fontFamily: type.mono,
      fontSize: 12,
      color: theme.colors.muted || theme.colors.onSurfaceVariant,
    },
    rangeTextSelected: {
      fontFamily: type.monoMedium,
      color: theme.colors.onPrimary,
    },
    axis: {
      flexDirection: "row",
      justifyContent: "space-between",
      paddingHorizontal: 16,
      paddingBottom: 12,
    },
    axisLabel: {
      fontFamily: type.mono,
      fontSize: 11,
      lineHeight: 16,
      color: theme.colors.muted || theme.colors.onSurfaceVariant,
    },
    stats: {
      flexDirection: "row",
      paddingHorizontal: 12,
      paddingBottom: 12,
      gap: 8,
    },
    statItem: {
      flex: 1,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 12,
      backgroundColor: theme.colors.background,
    },
    statLabel: {
      fontFamily: type.ui,
      fontSize: 12,
      lineHeight: 16,
      color: theme.colors.muted || theme.colors.onSurfaceVariant,
    },
    statValue: {
      fontFamily: type.monoMedium,
      fontSize: 13,
      lineHeight: 20,
      marginTop: 2,
      color: theme.colors.onSurface,
      fontVariant: ["tabular-nums"],
    },
    emptyCard: {
      height: 160,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 24,
    },
    emptyText: {
      fontFamily: type.ui,
      fontSize: 13,
      lineHeight: 20,
      marginTop: 12,
      textAlign: "center",
      color: theme.colors.onSurfaceVariant,
    },
  });
