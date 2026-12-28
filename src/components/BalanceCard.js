import { memo, useEffect, useMemo } from "react";
import { View, StyleSheet, Pressable } from "react-native";
import { Text, Icon } from "react-native-paper";
import { FlowWaves, CornerArcs } from "./CardArt";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { formatCurrency, getCurrencySymbol } from "../utils/formatters";
import { type } from "../config/theme";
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

const splitAmount = (value) => {
  const totalCents = Math.round(Math.abs(value || 0) * 100);
  return {
    negative: value < 0,
    whole: group(Math.floor(totalCents / 100)),
    cents: String(totalCents % 100).padStart(2, "0"),
  };
};

const sizeFor = (target) => {
  const len = splitAmount(target).whole.length;
  if (len <= 9) return { fontSize: 44, lineHeight: 52, cents: 24 };
  if (len <= 12) return { fontSize: 36, lineHeight: 44, cents: 20 };
  return { fontSize: 30, lineHeight: 38, cents: 18 };
};

const BalanceAmount = memo(({ target, hidden, progress, symbol, styles, dotColor }) => {
  const shown = useCountUp(target);
  const { negative, whole, cents } = splitAmount(shown);
  const size = sizeFor(target);
  return (
    <>
      <Text style={styles.symbol}>
        {negative ? "-" : ""}
        {symbol}
      </Text>
      <PrivacyReveal progress={progress} hidden={hidden} dotSize={Math.round(size.fontSize * 0.3)} color={dotColor} style={styles.amountReveal}>
        <Text style={[styles.amount, { fontSize: size.fontSize, lineHeight: size.lineHeight }]} numberOfLines={1}>
          {whole}
          <Text style={[styles.cents, { fontSize: size.cents }]}>.{cents}</Text>
        </Text>
      </PrivacyReveal>
    </>
  );
});

export const BalanceCard = ({
  totalBalance,
  currency,
  accountCount,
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

      <View style={styles.amountRow} accessible accessibilityRole="header" accessibilityLabel={hidden ? "Balance hidden" : fmt(totalBalance)}>
        <BalanceAmount target={totalBalance || 0} hidden={hidden} progress={eye.progress} symbol={symbol} styles={styles} dotColor={c.onPanel} />
      </View>

      <View style={styles.metaRow}>
        {flow > 0 ? (
          <View style={styles.netPill}>
            <Icon source={net >= 0 ? "trending-up" : "trending-down"} size={14} color={net >= 0 ? c.panelIn : c.panelOut} />
            <PrivacyReveal progress={eye.progress} hidden={hidden} dotSize={5} color={c.onPanel}>
              <Text style={styles.netText}>{`${net >= 0 ? "+" : "-"}${formatCurrency(Math.abs(net), currency, symbol)}`}</Text>
            </PrivacyReveal>
            <Text style={styles.netMuted}>{monthLabel.toLowerCase()}</Text>
          </View>
        ) : (
          <Text style={styles.netMuted}>Nothing recorded {monthLabel.toLowerCase()}</Text>
        )}
        {typeof accountCount === "number" && accountCount > 0 && (
          <Text style={styles.meta}>
            {owed > 0 ? `After ${fmt(owed)} owed` : `${accountCount} account${accountCount !== 1 ? "s" : ""}`}
          </Text>
        )}
      </View>

      <View style={styles.track} accessibilityLabel={`Money in ${fmt(income)}, money out ${fmt(expense)}`}>
        <Animated.View style={[styles.bar, barStyle]}>
          <Animated.View style={[styles.segment, { backgroundColor: c.panelIn }, inStyle]} />
          {income > 0 && expense > 0 && <View style={styles.gap} />}
          <View style={[styles.segment, { flex: 1, backgroundColor: expense > 0 ? c.panelOut : "transparent" }]} />
        </Animated.View>
      </View>

      <View style={styles.tiles}>
        <Tile
          styles={styles}
          icon="arrow-bottom-left"
          tint={c.panelIn}
          art={<CornerArcs color={c.panelIn} />}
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

const Tile = ({ styles, icon, tint, label, value, onPress, art, hidden, progress }) => (
  <Pressable
    onPress={onPress}
    disabled={!onPress}
    style={({ pressed }) => [styles.tile, pressed && styles.tilePressed]}
    accessibilityRole={onPress ? "button" : undefined}
    accessibilityLabel={hidden ? `${label} hidden` : `${label} ${value}`}
  >
    {art}
    <View style={[styles.tileIcon, { backgroundColor: tint }]}>
      <Icon source={icon} size={16} color="#1B2A1F" />
    </View>
    <View style={styles.tileText}>
      <Text style={styles.tileLabel}>{label}</Text>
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
      height: 24,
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
    cents: {
      fontFamily: type.uiMedium,
      fontSize: 24,
      color: c.onPanelMuted,
    },
    metaRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: 8,
      minHeight: 28,
      gap: 8,
    },
    netPill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      height: 28,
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
