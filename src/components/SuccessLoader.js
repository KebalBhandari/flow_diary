import { useEffect } from "react";
import { View, StyleSheet } from "react-native";
import { Text } from "react-native-paper";
import Svg, { Circle, Path } from "react-native-svg";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import { type } from "../config/theme";
import useTheme from "../store/themeStore";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedPath = Animated.createAnimatedComponent(Path);
const ease = Easing.bezier(0.22, 1, 0.36, 1);
const R = 26;
const RING = 2 * Math.PI * R;
const TICK = 34;

const SuccessLoader = ({ message = "Saved", detail, onFinish, duration = 1300 }) => {
  const c = useTheme((st) => st.currentTheme.colors);
  const reduce = useReducedMotion();
  const card = useSharedValue(0);
  const ring = useSharedValue(0);
  const tick = useSharedValue(0);

  useEffect(() => {
    const d = (ms) => (reduce ? 0 : ms);
    card.value = withTiming(1, { duration: d(260), easing: ease });
    ring.value = withDelay(d(120), withTiming(1, { duration: d(420), easing: ease }));
    tick.value = withDelay(d(440), withTiming(1, { duration: d(300), easing: ease }));
    const t = setTimeout(() => {
      card.value = withTiming(0, { duration: 180 }, (done) => {
        if (done && onFinish) runOnJS(onFinish)();
      });
    }, duration);
    return () => clearTimeout(t);
  }, []);

  const overlay = useAnimatedStyle(() => ({ opacity: card.value }));
  const cardStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 0.92 + card.value * 0.08 }, { translateY: (1 - card.value) * 12 }],
  }));
  const textStyle = useAnimatedStyle(() => ({ opacity: tick.value, transform: [{ translateY: (1 - tick.value) * 6 }] }));
  const ringProps = useAnimatedProps(() => ({ strokeDashoffset: RING * (1 - ring.value) }));
  const fillProps = useAnimatedProps(() => ({ opacity: ring.value * 0.14 }));
  const tickProps = useAnimatedProps(() => ({ strokeDashoffset: TICK * (1 - tick.value) }));

  return (
    <Animated.View style={[styles.overlay, { backgroundColor: c.backdrop }, overlay]} accessibilityLiveRegion="polite">
      <Animated.View style={[styles.card, { backgroundColor: c.surface }, cardStyle]}>
        <Svg width={72} height={72} viewBox="0 0 72 72">
          <AnimatedCircle cx={36} cy={36} r={R} fill={c.primary} animatedProps={fillProps} />
          <AnimatedCircle
            cx={36}
            cy={36}
            r={R}
            stroke={c.primary}
            strokeWidth={4}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={[RING, RING]}
            rotation={-90}
            origin="36, 36"
            animatedProps={ringProps}
          />
          <AnimatedPath
            d="M25 37 L33 45 L48 29"
            stroke={c.primary}
            strokeWidth={4.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
            strokeDasharray={[TICK, TICK]}
            animatedProps={tickProps}
          />
        </Svg>
        <Animated.View style={[styles.copy, textStyle]}>
          <Text style={[styles.title, { color: c.onSurface }]}>{message}</Text>
          {!!detail && <Text style={[styles.detail, { color: c.onSurfaceVariant }]}>{detail}</Text>}
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    justifyContent: "center",
    alignItems: "center",
    zIndex: 5000,
    elevation: 5000,
  },
  card: {
    width: 220,
    paddingVertical: 24,
    paddingHorizontal: 20,
    borderRadius: 24,
    alignItems: "center",
  },
  copy: {
    alignItems: "center",
    marginTop: 12,
  },
  title: {
    fontFamily: type.uiSemiBold,
    fontSize: 17,
    lineHeight: 24,
    textAlign: "center",
  },
  detail: {
    fontFamily: type.ui,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 4,
    textAlign: "center",
  },
});

export default SuccessLoader;
