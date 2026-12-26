import { useEffect } from "react";
import { View, StyleSheet } from "react-native";
import { Text } from "react-native-paper";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import useTheme from "../store/themeStore";
import { type } from "../config/theme";
import { BrandMark } from "./BrandMark";

const TRACK = 120;

const AppLoader = ({ message = "Working on it" }) => {
  const { currentTheme } = useTheme();
  const c = currentTheme.colors;
  const reduce = useReducedMotion();
  const run = useSharedValue(0);
  const appear = useSharedValue(0);

  useEffect(() => {
    appear.value = withTiming(1, { duration: 220 });
    if (!reduce) run.value = withRepeat(withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.quad) }), -1, false);
  }, [reduce]);

  const overlay = useAnimatedStyle(() => ({ opacity: appear.value }));
  const bar = useAnimatedStyle(() => ({ transform: [{ translateX: -48 + run.value * (TRACK + 48) }] }));

  return (
    <Animated.View style={[styles.overlay, { backgroundColor: c.backdrop }, overlay]} accessibilityRole="progressbar" accessibilityLabel={message}>
      <View style={[styles.card, { backgroundColor: c.surface }]}>
        <BrandMark size={48} color={c.primary} />
        <View style={[styles.track, { backgroundColor: c.surfaceVariant }]}>
          <Animated.View style={[styles.bar, { backgroundColor: c.primary }, reduce ? { width: TRACK } : bar]} />
        </View>
        {!!message && <Text style={[styles.text, { color: c.onSurface }]}>{message}</Text>}
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    justifyContent: "center",
    alignItems: "center",
    zIndex: 4999,
    elevation: 4999,
  },
  card: {
    minWidth: 200,
    maxWidth: 280,
    paddingVertical: 24,
    paddingHorizontal: 24,
    borderRadius: 24,
    alignItems: "center",
  },
  track: {
    width: TRACK,
    height: 4,
    borderRadius: 2,
    overflow: "hidden",
    marginTop: 16,
  },
  bar: {
    width: 48,
    height: 4,
    borderRadius: 2,
  },
  text: {
    marginTop: 16,
    fontSize: 15,
    lineHeight: 22,
    fontFamily: type.uiMedium,
    textAlign: "center",
  },
});

export default AppLoader;
