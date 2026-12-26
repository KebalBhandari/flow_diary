import { useCallback, useEffect, useRef } from "react";
import { View, StyleSheet } from "react-native";
import Animated, {
  Easing,
  interpolate,
  Extrapolation,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";

// bezierFn (not bezier) returns a plain worklet function, so it can be called inside animated styles.
const emphasized = Easing.bezierFn(0.2, 0, 0, 1);
const landing = Easing.out(Easing.back(2.4));
const DOTS = 4;
const DURATION = 380;

export const usePrivacyMotion = (hidden) => {
  const progress = useSharedValue(hidden ? 1 : 0);
  const press = useSharedValue(1);
  const target = useRef(hidden);

  const animateTo = useCallback(
    (next) => {
      target.current = next;
      progress.value = withTiming(next ? 1 : 0, { duration: DURATION, easing: Easing.linear });
      press.value = withSequence(withTiming(0.82, { duration: 70 }), withSpring(1, { damping: 9, stiffness: 320 }));
    },
    [progress, press],
  );

  const toggle = useCallback(
    (after) => {
      animateTo(!target.current);
      if (after) requestAnimationFrame(after);
    },
    [animateTo],
  );

  useEffect(() => {
    if (target.current !== hidden) {
      target.current = hidden;
      progress.value = withTiming(hidden ? 1 : 0, { duration: DURATION, easing: Easing.linear });
    }
  }, [hidden, progress]);

  const button = useAnimatedStyle(() => ({ transform: [{ scale: press.value }] }));
  const eyeOpen = useAnimatedStyle(() => {
    const t = emphasized(Math.min(1, progress.value * 1.6));
    return { opacity: 1 - t, transform: [{ rotate: `${t * -90}deg` }] };
  });
  const eyeClosed = useAnimatedStyle(() => {
    const t = emphasized(Math.min(1, progress.value * 1.6));
    return { opacity: t, transform: [{ rotate: `${(1 - t) * 90}deg` }] };
  });

  return { progress, animateTo, toggle, button, eyeOpen, eyeClosed };
};

const Dot = ({ index, progress, size, color }) => {
  const style = useAnimatedStyle(() => {
    const start = 0.08 + index * 0.1;
    const local = interpolate(progress.value, [start, start + 0.5], [0, 1], Extrapolation.CLAMP);
    const t = landing(local);
    return {
      opacity: Math.min(1, local * 2),
      transform: [{ translateY: (1 - t) * -size }, { scale: 0.4 + t * 0.6 }],
    };
  });
  return (
    <Animated.View
      style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: color, marginRight: size * 0.55 }, style]}
    />
  );
};

export const PrivacyReveal = ({ progress: external, hidden, children, dotSize = 8, color, align = "left", style }) => {
  const own = useSharedValue(hidden ? 1 : 0);
  useEffect(() => {
    if (!external) own.value = withTiming(hidden ? 1 : 0, { duration: DURATION, easing: Easing.linear });
  }, [external, hidden, own]);
  const progress = external || own;

  const figure = useAnimatedStyle(() => {
    const t = emphasized(Math.min(1, progress.value * 1.5));
    return { opacity: 1 - t, transform: [{ translateY: t * -10 }, { scale: 1 - t * 0.04 }] };
  });

  return (
    <View style={style}>
      <Animated.View style={figure} importantForAccessibility={hidden ? "no-hide-descendants" : "auto"}>
        {children}
      </Animated.View>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.mask, align === "right" && styles.right]} importantForAccessibility="no-hide-descendants">
        {Array.from({ length: DOTS }).map((_, i) => (
          <Dot key={i} index={i} progress={progress} size={dotSize} color={color} />
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  mask: { flexDirection: "row", alignItems: "center" },
  right: { justifyContent: "flex-end" },
});

export default PrivacyReveal;
