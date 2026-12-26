import { memo, useEffect } from "react";
import { Pressable, StyleSheet } from "react-native";
import { Icon } from "react-native-paper";
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import useTheme from "../store/themeStore";
import { EMPHASIZED } from "./dialogKit";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export const IconChoice = memo(function IconChoice({ icon, selected, color, size = 44, iconSize = 20, radius = 12, onPress, style }) {
  const { currentTheme: theme } = useTheme();
  const c = theme.colors;
  const on = useSharedValue(selected ? 1 : 0);
  const press = useSharedValue(1);

  useEffect(() => {
    on.value = withTiming(selected ? 1 : 0, { duration: 180, easing: EMPHASIZED });
    if (selected) {
      press.value = withSequence(
        withTiming(0.9, { duration: 80, easing: EMPHASIZED }),
        withTiming(1, { duration: 200, easing: EMPHASIZED }),
      );
    }
  }, [selected]);

  const tile = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(on.value, [0, 1], [c.surface, color]),
    borderColor: interpolateColor(on.value, [0, 1], [c.outline, color]),
    transform: [{ scale: press.value }],
  }));
  const offIcon = useAnimatedStyle(() => ({ opacity: 1 - on.value }));
  const onIcon = useAnimatedStyle(() => ({ opacity: on.value }));

  return (
    <AnimatedPressable
      onPress={() => onPress(icon)}
      onPressIn={() => (press.value = withTiming(0.94, { duration: 80 }))}
      onPressOut={() => !selected && (press.value = withTiming(1, { duration: 160, easing: EMPHASIZED }))}
      style={[styles.tile, { width: size, height: size, borderRadius: radius }, tile, style]}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={icon.replace(/-(outline|variant)/g, "").replace(/-/g, " ")}
    >
      <Animated.View style={[styles.layer, offIcon]}>
        <Icon source={icon} size={iconSize} color={c.onSurfaceVariant} />
      </Animated.View>
      <Animated.View style={[styles.layer, onIcon]}>
        <Icon source={icon} size={iconSize} color="#FFFFFF" />
      </Animated.View>
    </AnimatedPressable>
  );
});

const styles = StyleSheet.create({
  tile: { alignItems: "center", justifyContent: "center", borderWidth: StyleSheet.hairlineWidth },
  layer: { position: "absolute", alignItems: "center", justifyContent: "center" },
});

export default IconChoice;
