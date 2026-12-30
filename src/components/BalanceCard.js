import { memo, useEffect, useMemo, useState } from "react";
import { View, StyleSheet, Pressable, useWindowDimensions } from "react-native";
import { Text, Icon } from "react-native-paper";
import { FlowWaves, CornerArcs } from "./CardArt";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { formatCurrency, formatFullCurrency, getCurrencySymbol, shortParts, shortUnit } from "../utils/formatters";
import { type } from "../config/theme";
import { useShortAmounts } from "../store/amountStore";
import { PAGE_EDGE } from "./SectionHeader";
import { useCountUp } from "../hooks/useCountUp";
import { PrivacyReveal, usePrivacyMotion } from "./PrivacyReveal";

const HIDDEN = "••••";
const ease = Easing.bezier(0.22, 1, 0.36, 1);

// Hand-rolled grouping: it runs on every animation frame, where Intl formatting is slow.
const group = (n) => {
  let s = String(n);
  let out = "";
  while (s.length > 3) {
    out = `,${s.slice(-3)}${out}`;
    s = s.slice(0, -3);
  }
  return s + out;
};

const splitAmount = (value, short) => {
  if (short) return { negative: value < 0, ...shortParts(value, short) };
  const totalCents = Math.round(Math.abs(value || 0) * 100);
  return {
    negative: value < 0 && totalCents > 0,
    whole: group(Math.floor(totalCents / 100)),
    cents: String(totalCents % 100).padStart(2, "0"),
  };
};

const sizeFor = (target, symbol, width, fontScale) => {
  const short = shortUnit(target);
  const { whole, cents, negative } = splitAmount(target, short);
  const commas = whole.split(",").length - 1;
  const ems = (whole.length - commas) * 0.64 + commas * 0.28 + 0.2 + cents.length * (short ? 0.68 : 0.35);
  const room = width / fontScale - (symbol.length + (negative ? 1 : 0)) * 14 - 8;
  const fontSize = width ? Math.max(16, Math.min(44, Math.floor(room / ems))) : 30;
  return { fontSize, lineHeight: Math.round(fontSize * 1.2), cents: short ? fontSize : Math.round(fontSize * 0.55) };
};

const BalanceAmount = memo(({ target, hidden, progress, symbol, styles, dotColor, width }) => {
  const { fontScale } = useWindowDimensions();
  useShortAmounts();
  const shown = useCountUp(target);
  const { negative, whole, cents } = splitAmount(shown, shortUnit(target));
  const size = sizeFor(target, symbol, width, fontScale);
  return (
    <>
      <Text style={styles.symbol}>
        {negative ? "-" : ""}
        {symbol}
      </Text>
      <PrivacyReveal progress={progress} hidden={hidden} dotSize={Math.round(size.fontSize * 0.3)} color={dotColor} style={styles.amountReveal}>
        <Text style={[styles.amount, { fontSize: size.fontSize, lineHeight: size.lineHeight }]} numberOfLines={1}>
          {whole}
          <Text style={[styles.cents, { fontSize: size.cents }, size.cents === size.fontSize && styles.short]}>.{cents}</Text>
        </Text>
      </PrivacyReveal>
    </>
  );
});

export const BalanceCard = ({
  totalBalance,
  currency,
  owed = 0,
  income = 0,
  expense = 0,
  monthLabel = "This month",
  isLoading = false,
  hidden = false,
  onToggleHidden,
  onCurrencyPress,
  onMoneyInPress,
  onMoneyOutPress,
  theme,
}) => {
  const c = theme.colors;
  const [width, setWidth] = useState(0);
  const { fontScale } = useWindowDimensions();
  const stacked = width > 0 && width / fontScale < 280;
  const styles = useMemo(() => getStyles(theme), [theme]);
  const symbol = getCurrencySymbol(currency);
  const fmt = (v) => (hidden ? `${symbol} ${HIDDEN}` : formatCurrency(v, currency, symbol));
  const money = (v) => formatCurrency(v, currency, symbol);
  const eye = usePrivacyMotion(hidden);


  const flow = income + expense;
  const net = income - expense;
  const inShare = flow > 0 ? income / flow : 0;

  const grow = useSharedValue(0);
  const share = useSharedValue(inShare);
  useEffect(() => {
    share.value = withTiming(inShare, { duration: 700, easing: ease });
    grow.value = withTiming(flow > 0 ? 1 : 0, { duration: 700, easing: ease });
  }, [inShare, flow]);
  const barStyle = useAnimatedStyle(() => ({ transform: [{ scaleX: Math.max(0.001, grow.value) }] }));
  const inStyle = useAnimatedStyle(() => ({ width: `${share.value * 100}%` }));

  return (
    <View style={styles.panel}>
      <FlowWaves color={c.onPanel} />
      <View style={styles.topRow}>
        <Pressable
          onPress={onCurrencyPress}
          disabled={!onCurrencyPress}
          style={styles.labelButton}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={`Total balance in ${currency}. Change main currency`}
        >
          <Text style={styles.label}>Total balance</Text>
          <View style={styles.currencyChip}>
            <Text style={styles.currencyChipText}>{currency}</Text>
            {!!onCurrencyPress && <Icon source="chevron-down" size={14} color={c.onPanel} />}
          </View>
        </Pressable>
        {!!onToggleHidden && (
          <Pressable
            onPress={() => eye.toggle(onToggleHidden)}
            style={styles.eye}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={hidden ? "Show amounts" : "Hide amounts"}
          >
            <Animated.View style={[styles.eyeInner, eye.button]}>
              <Animated.View style={[styles.eyeIcon, eye.eyeOpen]}>
                <Icon source="eye-outline" size={18} color={c.onPanel} />
              </Animated.View>
              <Animated.View style={[styles.eyeIcon, eye.eyeClosed]}>
                <Icon source="eye-off-outline" size={18} color={c.onPanel} />
              </Animated.View>
            </Animated.View>
          </Pressable>
        )}
      </View>

      <View style={styles.amountRow} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="header" accessibilityLabel={hidden ? "Balance hidden" : formatFullCurrency(totalBalance || 0, currency, symbol)}>
        <BalanceAmount target={totalBalance || 0} hidden={hidden} progress={eye.progress} symbol={symbol} styles={styles} dotColor={c.onPanel} width={width} />
      </View>

      <View style={styles.metaRow}>
        {flow > 0 ? (
          <View style={styles.netPill}>
            <Icon source={net >= 0 ? "trending-up" : "trending-down"} size={14} color={net >= 0 ? c.panelIn : c.panelOut} />
            <PrivacyReveal progress={eye.progress} hidden={hidden} dotSize={5} color={c.onPanel}>
              <Text style={styles.netText} numberOfLines={1}>{`${net >= 0 ? "+" : "-"}${formatCurrency(Math.abs(net), currency, symbol)}`}</Text>
            </PrivacyReveal>
            <Text style={styles.netMuted} numberOfLines={1}>{monthLabel.toLowerCase()}</Text>
          </View>
        ) : (
          <Text style={styles.netMuted}>Nothing recorded {monthLabel.toLowerCase()}</Text>
        )}
        {owed > 0 && <Text style={styles.meta}>{`After ${fmt(owed)} owed`}</Text>}
      </View>

      <View style={styles.track} accessibilityLabel={`Money in ${fmt(income)}, money out ${fmt(expense)}`}>
        <Animated.View style={[styles.bar, barStyle]}>
          <Animated.View style={[styles.segment, { backgroundColor: c.panelIn }, inStyle]} />
          {income > 0 && expense > 0 && <View style={styles.gap} />}
          <View style={[styles.segment, { flex: 1, backgroundColor: expense > 0 ? c.panelOut : "transparent" }]} />
        </Animated.View>
      </View>

      <View style={[styles.tiles, stacked && styles.tilesStacked]}>
        <Tile
          styles={styles}
          icon="arrow-bottom-left"
          tint={c.panelIn}
          art={<CornerArcs color={c.panelIn} />}
          stacked={stacked}
          label="Money in"
          hidden={hidden}
          progress={eye.progress}
          value={isLoading ? "…" : money(income)}
          onPress={onMoneyInPress}
        />
        <Tile
          styles={styles}
          icon="arrow-top-right"
          tint={c.panelOut}
          art={<CornerArcs color={c.panelOut} />}
          stacked={stacked}
          label="Money out"
          hidden={hidden}
          progress={eye.progress}
          value={isLoading ? "…" : money(expense)}
          onPress={onMoneyOutPress}
        />
      </View>
    </View>
  );
};

const Tile = ({ styles, icon, tint, label, value, onPress, art, hidden, progress, stacked }) => (
  <Pressable
    onPress={onPress}
    disabled={!onPress}
    style={({ pressed }) => [styles.tile, stacked && styles.tileStacked, pressed && styles.tilePressed]}
    accessibilityRole={onPress ? "button" : undefined}
    accessibilityLabel={hidden ? `${label} hidden` : `${label} ${value}`}
  >
    {art}
    <View style={[styles.tileIcon, { backgroundColor: tint }]}>
      <Icon source={icon} size={16} color="#1B2A1F" />
    </View>
    <View style={styles.tileText}>
      <Text style={styles.tileLabel} numberOfLines={1}>{label}</Text>
      <PrivacyReveal progress={progress} hidden={hidden} dotSize={6} color={styles.tileValue.color}>
        <Text style={styles.tileValue} numberOfLines={1} adjustsFontSizeToFit>
          {value}
        </Text>
      </PrivacyReveal>
    </View>
  </Pressable>
);

const getStyles = (theme) => {
  const c = theme.colors;
  return StyleSheet.create({
    panel: {
      overflow: "hidden",
      marginHorizontal: PAGE_EDGE,
      marginTop: 4,
      padding: 20,
      paddingTop: 16,
      borderRadius: 24,
      backgroundColor: c.panel,
    },
    topRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      minHeight: 32,
    },
    labelButton: {
      flexShrink: 1,
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    label: {
      fontFamily: type.ui,
      fontSize: 14,
      lineHeight: 20,
      color: c.onPanelMuted,
    },
    currencyChip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 2,
      minHeight: 24,
      paddingLeft: 8,
      paddingRight: 6,
      borderRadius: 12,
      backgroundColor: c.panelTrack,
    },
    currencyChipText: {
      fontFamily: type.monoMedium,
      fontSize: 12,
      color: c.onPanel,
    },
    eye: {
      width: 32,
      height: 32,
      borderRadius: 10,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.panelTrack,
    },
    eyeInner: { width: 18, height: 18 },
    eyeIcon: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center" },
    amountReveal: { flexShrink: 1 },
    amountRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      marginTop: 12,
    },
    symbol: {
      fontFamily: type.uiMedium,
      fontSize: 20,
      lineHeight: 28,
      marginTop: 6,
      marginRight: 6,
      color: c.onPanelMuted,
    },
    amount: {
      flexShrink: 1,
      fontFamily: type.uiSemiBold,
      fontSize: 44,
      lineHeight: 52,
      color: c.onPanel,
      fontVariant: ["tabular-nums"],
      includeFontPadding: false,
    },
    short: { fontFamily: type.uiSemiBold, color: c.onPanel },
    cents: {
      fontFamily: type.uiMedium,
      fontSize: 24,
      color: c.onPanelMuted,
    },
    metaRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      flexWrap: "wrap",
      marginTop: 8,
      minHeight: 28,
      columnGap: 12,
      rowGap: 6,
    },
    netPill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      minHeight: 28,
      paddingHorizontal: 10,
      borderRadius: 14,
      backgroundColor: c.panelTrack,
      flexShrink: 1,
    },
    netText: {
      fontFamily: type.uiMedium,
      fontSize: 13,
      color: c.onPanel,
      fontVariant: ["tabular-nums"],
    },
    netMuted: {
      fontFamily: type.ui,
      fontSize: 13,
      color: c.onPanelMuted,
    },
    meta: {
      fontFamily: type.ui,
      fontSize: 13,
      color: c.onPanelMuted,
    },
    track: {
      height: 8,
      borderRadius: 4,
      overflow: "hidden",
      backgroundColor: c.panelTrack,
      marginTop: 20,
    },
    bar: {
      flex: 1,
      flexDirection: "row",
      transformOrigin: "left",
    },
    segment: {
      height: 8,
      borderRadius: 4,
    },
    gap: {
      width: 4,
    },
    tiles: {
      flexDirection: "row",
      gap: 8,
      marginTop: 12,
    },
    tilesStacked: {
      flexDirection: "column",
    },
    tileStacked: {
      flex: 0,
    },
    tile: {
      overflow: "hidden",
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      padding: 12,
      borderRadius: 16,
      backgroundColor: c.panelTrack,
    },
    tilePressed: {
      opacity: 0.7,
    },
    tileIcon: {
      width: 32,
      height: 32,
      borderRadius: 10,
      alignItems: "center",
      justifyContent: "center",
    },
    tileText: {
      flex: 1,
    },
    tileLabel: {
      fontFamily: type.ui,
      fontSize: 12,
      lineHeight: 16,
      color: c.onPanelMuted,
    },
    tileValue: {
      fontFamily: type.monoMedium,
      fontSize: 15,
      lineHeight: 20,
      marginTop: 2,
      color: c.onPanel,
      fontVariant: ["tabular-nums"],
    },
  });
};
