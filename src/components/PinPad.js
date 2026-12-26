import { memo, useCallback, useEffect, useMemo, useRef } from "react";
import { Platform, View, StyleSheet, Pressable, Vibration } from "react-native";
import { Text, Icon } from "react-native-paper";
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from "react-native-reanimated";
import useTheme from "../store/themeStore";
import { type } from "../config/theme";
import { PIN_LENGTH } from "../config/constants";
import { Button } from "./ui";
import { useLayout } from "../hooks/useLayout";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "bio", "0", "del"];

const Key = memo(({ id, onPress, onLongPress, size, face, tint, label, icon, iconSize, iconColor, digitStyle }) => (
  <View style={[styles.key, { width: size, height: size, borderRadius: size / 2 }, face]}>
    <Pressable
      onPress={() => onPress(id)}
      onLongPress={onLongPress}
      android_ripple={{ color: tint }}
      style={({ pressed }) => [styles.touch, pressed && Platform.OS === "ios" && { backgroundColor: tint }]}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      {icon ? <Icon source={icon} size={iconSize} color={iconColor} /> : <Text style={digitStyle}>{id}</Text>}
    </Pressable>
  </View>
));

export const PinPad = ({
  value,
  onChange,
  onSubmit,
  length = PIN_LENGTH,
  error,
  disabled,
  success,
  dimmed,
  biometricIcon,
  onBiometric,
  secondary,
}) => {
  const { currentTheme: theme } = useTheme();
  const { isTablet, height } = useLayout();
  const large = isTablet && height >= 700;
  const size = large ? 80 : isTablet ? 64 : height >= 820 ? 72 : height >= 760 ? 64 : height >= 700 ? 56 : 48;
  const c = theme.colors;
  const s = useMemo(() => getStyles(theme, { isTablet, large, size }), [theme, isTablet, large, size]);

  const shake = useSharedValue(0);

  useEffect(() => {
    if (!error) return;
    Vibration.vibrate(40);
    shake.value = withSequence(...[10, -9, 7, -5, 3, 0].map((x) => withTiming(x, { duration: 55 })));
  }, [error]);

  // The last digit submits by itself: there is no button for it.
  useEffect(() => {
    if (value.length === length) onSubmit?.(value);
  }, [value, length]);

  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));

  // The digits typed so far, ahead of the next redraw: two quick taps must both count.
  const typed = useRef(value);
  typed.current = value;
  const latest = useRef({});
  latest.current = { onChange, onBiometric, disabled, length };
  const change = (next) => {
    typed.current = next;
    latest.current.onChange(next);
  };
  const press = useCallback((key) => {
    const now = latest.current;
    if (now.disabled) return;
    if (key === "bio") return now.onBiometric?.();
    if (key === "del") return change(typed.current.slice(0, -1));
    if (typed.current.length < now.length) change(typed.current + key);
  }, []);
  const clear = useCallback(() => {
    if (!latest.current.disabled) change("");
  }, []);

  const renderKey = (key) => {
    if (key === "bio") {
      if (!onBiometric || !biometricIcon) return <View key={key} style={{ width: size, height: size }} />;
      return (
        <Key key={key} id={key} onPress={press} size={size} tint={c.primaryContainer} label="Use biometrics" icon={biometricIcon} iconSize={Math.round(size * 0.42)} iconColor={c.primary} />
      );
    }
    if (key === "del") {
      return (
        <Key key={key} id={key} onPress={press} onLongPress={clear} size={size} tint={c.surfaceVariant} label="Delete" icon="backspace-outline" iconSize={Math.round(size * 0.36)} iconColor={c.onSurfaceVariant} />
      );
    }
    return <Key key={key} id={key} onPress={press} size={size} face={s.digitKey} digitStyle={s.digit} tint={c.primaryContainer} label={key} />;
  };

  const color = success ? c.success : error && !dimmed ? c.error : c.primary;

  return (
    <View style={s.wrap}>
      <Animated.View style={[s.dots, shakeStyle]} accessible accessibilityLabel={`${value.length} of ${length} digits entered`}>
        {Array.from({ length }).map((_, i) => (
          <View key={i} style={[s.dot, (success || i < value.length) && { backgroundColor: color, borderColor: color }]} />
        ))}
      </Animated.View>
      <Text style={[s.error, !error && { opacity: 0 }]} accessibilityLiveRegion="polite">{error || " "}</Text>
      <View style={[s.grid, dimmed && { opacity: 0.35 }]}>{KEYS.map(renderKey)}</View>
      {!!secondary && (
        <View style={s.actions}>
          <Button
            label={secondary.label}
            icon={secondary.icon}
            variant="secondary"
            large={large}
            onPress={secondary.onPress}
            disabled={disabled}
            style={s.action}
          />
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  key: { overflow: "hidden" },
  touch: { flex: 1, alignItems: "center", justifyContent: "center" },
});

const getStyles = (theme, { isTablet, large, size }) =>
  StyleSheet.create({
    wrap: {
      alignItems: "center",
      ...(isTablet && { width: 360, alignSelf: "center" }),
    },
    dots: {
      flexDirection: "row",
      gap: 16,
      height: 16,
      alignItems: "center",
    },
    dot: {
      width: 14,
      height: 14,
      borderRadius: 7,
      borderWidth: 1.5,
      borderColor: theme.colors.neutral[400],
    },
    error: {
      fontFamily: type.ui,
      fontSize: 13,
      lineHeight: 20,
      marginTop: 12,
      color: theme.colors.error,
      textAlign: "center",
    },
    grid: {
      flexDirection: "row",
      flexWrap: "wrap",
      width: size * 3 + (large ? 32 : 28) * 2,
      marginTop: 16,
      rowGap: size < 64 ? 10 : 12,
      columnGap: large ? 32 : 28,
    },
    actions: {
      alignSelf: "stretch",
      flexDirection: "row",
      gap: 12,
      marginTop: 24,
      paddingHorizontal: isTablet ? 0 : 24,
    },
    action: {
      flex: 1,
    },
    digitKey: {
      backgroundColor: theme.colors.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.colors.outline,
    },
    digit: {
      fontFamily: type.mono,
      fontSize: large ? 30 : size < 64 ? 22 : 26,
      color: theme.colors.onSurface,
    },
  });
