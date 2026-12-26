import React, { useMemo, useState, useCallback, useEffect } from "react";
import { View, StyleSheet } from "react-native";
import { Text, useTheme } from "react-native-paper";
import Svg, { Path, Line, Circle, Defs, LinearGradient, Stop, G } from "react-native-svg";
import * as d3 from "d3";
import { runOnJS, useSharedValue } from "react-native-reanimated";
import { GestureDetector, Gesture } from "react-native-gesture-handler";
import { formatCurrency, getCurrencySymbol } from "../utils/formatters";

import { type } from "../config/theme";
export const CustomLineChart = ({
    data = [],
    currency = "USD",
    color,
    height = 200,
    showHeader = true,
    title = "",
}) => {
    const theme = useTheme();
    const styles = useMemo(() => getStyles(theme), [theme]);

    const [activeIndex, setActiveIndex] = useState(null);

    const CHART_PADDING = { top: 20, right: 20, bottom: 30, left: 20 };
    const chartHeight = height - CHART_PADDING.top - CHART_PADDING.bottom;

    const processedData = useMemo(() => {
        if (!data || data.length === 0) return [];
        return data.map((item, index) => ({
            value: item.value ?? item.y ?? item.balance ?? 0,
            label: item.label ?? item.date ?? `${index + 1}`,
        }));
    }, [data]);

    const { minValue, maxValue, currentValue, change, isPositive } = useMemo(() => {
        if (processedData.length === 0) return { minValue: 0, maxValue: 0, currentValue: 0, change: 0, isPositive: true };
        const values = processedData.map(d => d.value);
        const min = Math.min(...values);
        const max = Math.max(...values);
        const first = values[0];
        const last = values[values.length - 1];
        const diff = last - first;
        return {
            minValue: min,
            maxValue: max,
            currentValue: last,
            change: diff,
            isPositive: diff >= 0,
        };
    }, [processedData]);

    const chartColor = color || (isPositive ? theme.colors.success || "#22C55E" : theme.colors.error || "#EF4444");

    const formatValue = useCallback(
        (val) => formatCurrency(val, currency, getCurrencySymbol(currency)),
        [currency]
    );

    const sharedContainerWidth = useSharedValue(300);
    const sharedDataLength = useSharedValue(0);
    const sharedPaddingLeft = useSharedValue(CHART_PADDING.left);
    const [containerWidth, setContainerWidth] = useState(300);
    const { finalLinePath, finalAreaPath, finalPoints } = useMemo(() => {
        if (processedData.length < 2 || containerWidth === 0) {
            return { finalLinePath: "", finalAreaPath: "", finalPoints: [] };
        }

        const effectiveWidth = containerWidth - CHART_PADDING.left - CHART_PADDING.right;

        const values = processedData.map(d => d.value);
        const dataMin = Math.min(...values);
        const dataMax = Math.max(...values);
        const range = dataMax - dataMin || 1;

        const yMin = dataMin - range * 0.1;
        const yMax = dataMax + range * 0.1;

        const xScale = d3.scaleLinear()
            .domain([0, processedData.length - 1])
            .range([0, effectiveWidth]);

        const yScale = d3.scaleLinear()
            .domain([yMin, yMax])
            .range([chartHeight, 0]);

        const curve = d3.curveCatmullRom.alpha(0.5);

        const lineGenerator = d3.line()
            .x((d, i) => xScale(i))
            .y((d) => yScale(d.value))
            .curve(curve);

        const areaGenerator = d3.area()
            .x((d, i) => xScale(i))
            .y0(chartHeight)
            .y1((d) => yScale(d.value))
            .curve(curve);

        const pts = processedData.map((d, i) => ({
            ...d,
            x: xScale(i),
            y: yScale(d.value),
            index: i,
        }));

        return {
            finalLinePath: lineGenerator(processedData) || "",
            finalAreaPath: areaGenerator(processedData) || "",
            finalPoints: pts,
        };
    }, [processedData, containerWidth, chartHeight, CHART_PADDING]);

    useEffect(() => {
        sharedContainerWidth.value = containerWidth;
        sharedDataLength.value = processedData.length;
    }, [containerWidth, processedData.length, sharedContainerWidth, sharedDataLength]);
    const handleLayout = useCallback((event) => {
        const { width } = event.nativeEvent.layout;
        setContainerWidth(width);
    }, []);

    const updateActiveIndex = useCallback((index) => {
        setActiveIndex(index);
    }, []);

    const clearActiveIndex = useCallback(() => {
        setActiveIndex(null);
    }, []);

    const gesture = Gesture.Pan()
        .onBegin((e) => {
            'worklet';
            const width = sharedContainerWidth.value;
            const dataLen = sharedDataLength.value;
            const padLeft = sharedPaddingLeft.value;

            if (width <= 0 || dataLen <= 1) return;

            const effectiveWidth = width - padLeft - 20;
            const x = Math.max(0, Math.min(e.x - padLeft, effectiveWidth));
            const ratio = x / effectiveWidth;
            const idx = Math.round(ratio * (dataLen - 1));
            const clampedIdx = Math.max(0, Math.min(idx, dataLen - 1));

            runOnJS(updateActiveIndex)(clampedIdx);
        })
        .onUpdate((e) => {
            'worklet';
            const width = sharedContainerWidth.value;
            const dataLen = sharedDataLength.value;
            const padLeft = sharedPaddingLeft.value;

            if (width <= 0 || dataLen <= 1) return;

            const effectiveWidth = width - padLeft - 20;
            const x = Math.max(0, Math.min(e.x - padLeft, effectiveWidth));
            const ratio = x / effectiveWidth;
            const idx = Math.round(ratio * (dataLen - 1));
            const clampedIdx = Math.max(0, Math.min(idx, dataLen - 1));

            runOnJS(updateActiveIndex)(clampedIdx);
        })
        .onFinalize(() => {
            'worklet';
            runOnJS(clearActiveIndex)();
        });

    if (!data || data.length === 0) {
        return (
            <View style={[styles.container, { height }]}>
                <View style={styles.emptyState}>
                    <Text style={styles.emptyText}>No data available</Text>
                </View>
            </View>
        );
    }

    const activePoint = activeIndex !== null ? finalPoints[activeIndex] : null;
    const displayValue = activePoint ? activePoint.value : currentValue;
    const displayLabel = activePoint ? activePoint.label : "Current";

    const svgHeight = chartHeight + CHART_PADDING.top + CHART_PADDING.bottom;

    return (
        <View style={styles.container} onLayout={handleLayout}>
            {showHeader && (
                <View style={styles.header}>
                    <View>
                        <Text style={styles.valueLabel}>{displayLabel}</Text>
                        <Text style={styles.valueAmount}>{formatValue(displayValue)}</Text>
                    </View>
                    {!activePoint && (
                        <View style={[styles.changeBadge, { backgroundColor: chartColor + "20" }]}>
                            <Text style={[styles.changeText, { color: chartColor }]}>
                                {isPositive ? "+" : ""}{formatValue(change)}
                            </Text>
                        </View>
                    )}
                </View>
            )}

            <GestureDetector gesture={gesture}>
                <View style={{ height: svgHeight }}>
                    {containerWidth > 0 && (
                        <Svg width={containerWidth} height={svgHeight}>
                            <Defs>
                                <LinearGradient id="areaGradient" x1="0" y1="0" x2="0" y2="1">
                                    <Stop offset="0%" stopColor={chartColor} stopOpacity="0.3" />
                                    <Stop offset="100%" stopColor={chartColor} stopOpacity="0.0" />
                                </LinearGradient>
                            </Defs>

                            <G x={CHART_PADDING.left} y={CHART_PADDING.top}>
                                <Line
                                    x1={0}
                                    y1={chartHeight}
                                    x2={containerWidth - CHART_PADDING.left - CHART_PADDING.right}
                                    y2={chartHeight}
                                    stroke={theme.colors.outline}
                                    strokeWidth={1}
                                    opacity={0.2}
                                />

                                <Path d={finalAreaPath} fill="url(#areaGradient)" />

                                <Path
                                    d={finalLinePath}
                                    stroke={chartColor}
                                    strokeWidth={2.5}
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    fill="none"
                                />

                                {activePoint && (
                                    <>
                                        <Line
                                            x1={activePoint.x}
                                            y1={0}
                                            x2={activePoint.x}
                                            y2={chartHeight}
                                            stroke={chartColor}
                                            strokeWidth={1}
                                            strokeDasharray="4 4"
                                            opacity={0.6}
                                        />
                                        <Circle
                                            cx={activePoint.x}
                                            cy={activePoint.y}
                                            r={10}
                                            fill={chartColor}
                                            opacity={0.2}
                                        />
                                        <Circle
                                            cx={activePoint.x}
                                            cy={activePoint.y}
                                            r={5}
                                            fill={theme.colors.surface}
                                            stroke={chartColor}
                                            strokeWidth={2}
                                        />
                                    </>
                                )}
                            </G>
                        </Svg>
                    )}
                </View>
            </GestureDetector>

            {finalPoints.length > 0 && (
                <View style={styles.xAxisLabels}>
                    <Text style={styles.axisLabel}>{finalPoints[0]?.label}</Text>
                    <Text style={styles.axisLabel}>{finalPoints[finalPoints.length - 1]?.label}</Text>
                </View>
            )}
        </View>
    );
};

const getStyles = (theme) => StyleSheet.create({
    container: {
        width: "100%",
    },
    header: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "flex-start",
        paddingHorizontal: 4,
        marginBottom: 16,
    },
    valueLabel: {
        fontSize: 12,
        fontFamily: type.uiMedium,
        color: theme.colors.onSurfaceVariant,
        marginBottom: 4,
    },
    valueAmount: {
        fontSize: 28,
        fontFamily: type.uiMedium,
        color: theme.colors.onSurface,
    },
    changeBadge: {
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 8,
    },
    changeText: {
        fontSize: 13,
        fontFamily: type.uiMedium,
    },
    xAxisLabels: {
        flexDirection: "row",
        justifyContent: "space-between",
        paddingHorizontal: 20,
        marginTop: 4,
    },
    axisLabel: {
        fontSize: 10,
        fontFamily: type.uiMedium,
        color: theme.colors.onSurfaceVariant,
    },
    emptyState: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
    },
    emptyText: {
        fontSize: 14,
        color: theme.colors.onSurfaceVariant,
    },
});

export default CustomLineChart;
