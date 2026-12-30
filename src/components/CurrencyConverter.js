import { useMemo, useState } from "react";
import { View, StyleSheet, TextInput, Pressable } from "react-native";
import { Text, Icon } from "react-native-paper";
import Animated, { Easing, runOnJS, useAnimatedStyle, useSharedValue, withSequence, withTiming } from "react-native-reanimated";
import useTheme from "../store/themeStore";
import { type } from "../config/theme";
import { convertCurrency, CURRENCY_OPTIONS, useExchangeRates } from "../utils/currencyConverter";
import { useAccounts } from "../hooks/useAccounts";
import useRatesStore from "../store/ratesStore";
import { formatRatesDate } from "../hooks/useNetworkWatcher";
import CurrencyPickerModal from "./CurrencyPickerModal";
import { SectionHeader, PAGE_EDGE } from "./SectionHeader";

const ease = Easing.bezier(0.22, 1, 0.36, 1);
const QUICK = [100, 500, 1000, 5000];

const toNumber = (s) => parseFloat(String(s).replace(/,/g, "")) || 0;
const fmt = (n) => {
  const a = Math.abs(n || 0);
  return (n || 0).toLocaleString("en-US", {
    minimumFractionDigits: a > 0 && a < 1 ? 2 : 0,
    maximumFractionDigits: a < 1 ? 4 : 2,
  });
};
const fmtRate = (n) => (n || 0).toLocaleString("en-US", { maximumFractionDigits: n >= 100 ? 2 : n >= 1 ? 4 : 6 });
const symbolOf = (code) => CURRENCY_OPTIONS.find((c) => c.code === code)?.symbol || code;

export const CurrencyConverter = ({ baseCurrency, navigation }) => {
  const { currentTheme: theme } = useTheme();
  const c = theme.colors;
  const s = getStyles(theme);
  const { accounts } = useAccounts();
  const { rates, loading, lastUpdated } = useExchangeRates();
  const isOnline = useRatesStore((st) => st.isOnline);
  const overrides = useRatesStore((st) => st.overrides);

  const main = baseCurrency || accounts?.[0]?.currency || "USD";
  const other = accounts?.find((a) => a.currency && a.currency !== main)?.currency || (main === "USD" ? "EUR" : "USD");

  const [from, setFrom] = useState(main);
  const [to, setTo] = useState(other);
  const [amount, setAmount] = useState("100");
  const [side, setSide] = useState("from");
  const [picking, setPicking] = useState(null);

  const rate = useMemo(() => convertCurrency(1, from, to, rates), [from, to, rates]);
  const typed = toNumber(amount);
  const fromValue = side === "from" ? typed : rate ? typed / rate : 0;
  const toValue = side === "to" ? typed : typed * rate;

  const ownRate = overrides?.[from] != null || overrides?.[to] != null;
  const source = !isOnline
    ? lastUpdated
      ? `Offline · ${formatRatesDate(lastUpdated)}`
      : "Offline · starter rates"
    : lastUpdated
      ? formatRatesDate(lastUpdated)
      : loading
        ? "Downloading"
        : "Starter rates";

  const spin = useSharedValue(0);
  const slide = useSharedValue(0);
  const [rowGap, setRowGap] = useState(120);
  const doSwap = () => {
    setFrom(to);
    setTo(from);
    setSide((v) => (v === "from" ? "to" : "from"));
  };
  const swap = () => {
    spin.value = withTiming(spin.value + 180, { duration: 360, easing: ease });
    slide.value = withSequence(
      withTiming(1, { duration: 220, easing: Easing.in(Easing.quad) }, (done) => {
        if (done) runOnJS(doSwap)();
      }),
      withTiming(0, { duration: 0 }),
    );
  };
  const spinStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.value}deg` }] }));
  const topRow = useAnimatedStyle(() => ({
    transform: [{ translateY: slide.value * rowGap }],
    opacity: 1 - slide.value * 0.6,
  }));
  const bottomRow = useAnimatedStyle(() => ({
    transform: [{ translateY: -slide.value * rowGap }],
    opacity: 1 - slide.value * 0.6,
  }));

  const field = (which) => {
    const code = which === "from" ? from : to;
    const editing = side === which;
    const current = which === "from" ? fromValue : toValue;
    const label = which === "from" ? "You have" : "You get";
    return (
      <View style={s.field}>
        <View style={s.fieldLeft}>
          <Text style={s.fieldLabel}>{label}</Text>
          <TextInput
            value={editing ? amount : fmt(current)}
            onFocus={() => {
              if (!editing) {
                setAmount(String(Math.round(current * 100) / 100));
                setSide(which);
              }
            }}
            onChangeText={(t) => {
              setSide(which);
              setAmount(t.replace(/[^0-9.]/g, ""));
            }}
            keyboardType="decimal-pad"
            selectTextOnFocus
            style={s.input}
            placeholder="0"
            placeholderTextColor={c.muted}
            accessibilityLabel={`${label}, ${code}`}
          />
        </View>
        <Pressable
          onPress={() => setPicking(which)}
          style={({ pressed }) => [s.pill, pressed && { opacity: 0.7 }]}
          accessibilityRole="button"
          accessibilityLabel={`Currency ${code}. Change`}
        >
          <View style={s.pillBadge}>
            <Text style={s.pillSymbol} numberOfLines={1} adjustsFontSizeToFit>
              {symbolOf(code)}
            </Text>
          </View>
          <Text style={s.pillCode}>{code}</Text>
          <Icon source="chevron-down" size={18} color={c.onSurfaceVariant} />
        </Pressable>
      </View>
    );
  };

  const sym = symbolOf(from);

  return (
    <View style={s.wrap}>
      <SectionHeader
        title="Convert"
        meta={source}
        actionLabel="Rates"
        onAction={navigation ? () => navigation.navigate("ExchangeRatesScreen") : undefined}
        theme={theme}
      />

      <View style={s.card}>
        <Animated.View
          style={topRow}
          onLayout={(e) => {
            const h = e.nativeEvent.layout.height;
            if (h) setRowGap(h + 48);
          }}
        >
          {field("from")}
        </Animated.View>

        <View style={s.rail}>
          <View style={s.railLine} />
          <View style={s.railDot} />
          <Text style={s.rateText} numberOfLines={1}>
            1 {from} = {fmtRate(rate)} {to}
          </Text>
          {ownRate && (
            <View style={s.ownTag}>
              <Text style={s.ownTagText}>Your rate</Text>
            </View>
          )}
          <View style={{ flex: 1 }} />
          <Animated.View style={spinStyle}>
            <Pressable onPress={swap} style={s.swap} accessibilityRole="button" accessibilityLabel="Swap currencies" hitSlop={6}>
              <Icon source="swap-vertical" size={20} color={c.onPrimary} />
            </Pressable>
          </Animated.View>
        </View>

        <Animated.View style={bottomRow}>{field("to")}</Animated.View>
      </View>

      <View style={s.chips}>
        {QUICK.map((q) => {
          const on = side === "from" && typed === q;
          return (
            <Pressable
              key={q}
              onPress={() => {
                setSide("from");
                setAmount(String(q));
              }}
              style={[s.chip, on && s.chipOn]}
              accessibilityRole="button"
              accessibilityLabel={`${q} ${from}`}
            >
              <Text style={[s.chipText, on && { color: c.onPrimary }]} numberOfLines={1} maxFontSizeMultiplier={1.2}>
                {sym.length <= 2 ? sym : ""}
                {q.toLocaleString("en-US")}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <CurrencyPickerModal
        visible={!!picking}
        onClose={() => setPicking(null)}
        onSelect={(cur) => {
          const code = cur?.code || cur;
          if (picking === "from") {
            if (code === to) setTo(from);
            setFrom(code);
          } else {
            if (code === from) setFrom(to);
            setTo(code);
          }
          setPicking(null);
        }}
      />
    </View>
  );
};

const getStyles = (theme) => {
  const c = theme.colors;
  return StyleSheet.create({
    wrap: {
      marginBottom: 32,
    },
    card: {
      marginHorizontal: PAGE_EDGE,
      paddingHorizontal: 16,
      paddingVertical: 8,
      borderRadius: 20,
      backgroundColor: c.surface,
      borderWidth: theme.isDark ? StyleSheet.hairlineWidth : 0,
      borderColor: c.outline,
    },
    field: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: 8,
      gap: 12,
    },
    fieldLeft: {
      flex: 1,
    },
    fieldLabel: {
      fontFamily: type.ui,
      fontSize: 13,
      lineHeight: 16,
      color: c.onSurfaceVariant,
    },
    input: {
      fontFamily: type.uiSemiBold,
      fontSize: 28,
      minHeight: 44,
      padding: 0,
      color: c.onSurface,
      fontVariant: ["tabular-nums"],
    },
    pill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      height: 44,
      paddingLeft: 6,
      paddingRight: 10,
      borderRadius: 22,
      backgroundColor: c.surfaceVariant,
    },
    pillBadge: {
      width: 32,
      height: 32,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.primary,
      paddingHorizontal: 3,
    },
    pillSymbol: {
      fontFamily: type.monoMedium,
      fontSize: 12,
      color: c.onPrimary,
    },
    pillCode: {
      fontFamily: type.uiSemiBold,
      fontSize: 15,
      color: c.onSurface,
    },
    rail: {
      flexDirection: "row",
      alignItems: "center",
      height: 48,
      gap: 8,
    },
    railLine: {
      position: "absolute",
      left: 4,
      top: -4,
      bottom: -4,
      width: 2,
      borderRadius: 1,
      backgroundColor: c.outline,
    },
    railDot: {
      width: 10,
      height: 10,
      borderRadius: 5,
      borderWidth: 2,
      borderColor: c.primary,
      backgroundColor: c.surface,
    },
    rateText: {
      fontFamily: type.mono,
      fontSize: 13,
      color: c.onSurfaceVariant,
      fontVariant: ["tabular-nums"],
      flexShrink: 1,
    },
    ownTag: {
      height: 20,
      paddingHorizontal: 6,
      borderRadius: 6,
      justifyContent: "center",
      backgroundColor: c.warningContainer,
    },
    ownTagText: {
      fontFamily: type.uiMedium,
      fontSize: 11,
      color: c.warning,
    },
    swap: {
      width: 40,
      height: 40,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.primary,
    },
    chips: {
      flexDirection: "row",
      gap: 8,
      marginTop: 12,
      paddingHorizontal: PAGE_EDGE,
    },
    chip: {
      flex: 1,
      height: 36,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: c.outline,
    },
    chipOn: {
      backgroundColor: c.primary,
      borderColor: c.primary,
    },
    chipText: {
      fontFamily: type.monoMedium,
      fontSize: 13,
      color: c.onSurface,
      fontVariant: ["tabular-nums"],
    },
  });
};
