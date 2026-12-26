import { useEffect, useRef } from "react";
import { StyleSheet, View, useColorScheme } from "react-native";
import Animated, { Easing, Extrapolation, interpolate, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import * as SplashScreen from "expo-splash-screen";
import { BrandMark } from "./BrandMark";
import { PageCorners } from "./CardArt";

const MARK = 120;
const LIFT = 46;
const LINE = 56;
const NATIVE_FADE_MS = 320;
const ENTER_MS = 800;
const EXIT_MS = 380;
const WAVE = "M4 9 C 22 -1 38 1 54 8 S 88 17 106 8 S 136 1 148 7";
const WAVE_LENGTH = 160;

const settle = Easing.bezierFn(0.16, 1, 0.3, 1);
const AnimatedPath = Animated.createAnimatedComponent(Path);

// One word rising into view. Whole words, because single letters lose their spacing and get cut off.
const Word = ({ enter, from, style, children }) => {
  const rise = useAnimatedStyle(() => {
    const t = settle(interpolate(enter.value, [from, from + 0.6], [0, 1], Extrapolation.CLAMP));
    return { opacity: Math.min(1, t * 1.6), transform: [{ translateY: (1 - t) * LINE }] };
  });
  return <Animated.Text style={[styles.word, style, rise]}>{children}</Animated.Text>;
};

export const AnimatedSplash = ({ ready, fontsReady, onFinish }) => {
  const dark = useColorScheme() === "dark";
  const bg = dark ? "#121412" : "#F6F7F5";
  const ink = dark ? "#93BF9C" : "#3F6B4C";
  const text = dark ? "#E9ECE8" : "#161A17";

  const shownAt = useRef(Date.now());
  const enterEnds = useRef(0);
  const finish = useRef(onFinish);
  finish.current = onFinish;
  const enter = useSharedValue(0);
  const exit = useSharedValue(0);

  useEffect(() => {
    if (!fontsReady) return;
    const delay = Math.max(0, NATIVE_FADE_MS - (Date.now() - shownAt.current));
    enterEnds.current = Date.now() + delay + ENTER_MS;
    enter.value = withDelay(delay, withTiming(1, { duration: ENTER_MS, easing: Easing.linear }));
  }, [fontsReady]);

  useEffect(() => {
    if (!ready) return;
    const wait = Math.max(0, enterEnds.current + 100 - Date.now());
    exit.value = withDelay(wait, withTiming(1, { duration: EXIT_MS, easing: Easing.inOut(Easing.cubic) }));
    // A timer, not the animation's callback: that is skipped if the animation is ever interrupted,
    // and the splash would then stay for good.
    const t = setTimeout(() => finish.current?.(), wait + EXIT_MS + 40);
    return () => clearTimeout(t);
  }, [ready]);

  const overlayStyle = useAnimatedStyle(() => ({ opacity: interpolate(exit.value, [0.25, 1], [1, 0], Extrapolation.CLAMP) }));
  const lockupStyle = useAnimatedStyle(() => ({
    opacity: interpolate(exit.value, [0, 0.7], [1, 0], Extrapolation.CLAMP),
    transform: [
      { translateY: -LIFT * settle(interpolate(enter.value, [0, 0.75], [0, 1], Extrapolation.CLAMP)) },
      { scale: 1 + exit.value * 0.08 },
    ],
  }));
  const cornersStyle = useAnimatedStyle(() => ({ opacity: enter.value }));
  const lineProps = useAnimatedProps(() => {
    const t = interpolate(enter.value, [0.4, 1], [0, 1], Extrapolation.CLAMP);
    return { strokeDashoffset: WAVE_LENGTH * (1 - settle(t)), strokeOpacity: t > 0 ? 1 : 0 };
  });

  return (
    <Animated.View
      pointerEvents={ready ? "none" : "auto"}
      style={[StyleSheet.absoluteFill, styles.center, { backgroundColor: bg }, overlayStyle]}
      onLayout={() => SplashScreen.hideAsync().catch(() => {})}
    >
      <Animated.View style={[StyleSheet.absoluteFill, cornersStyle]} pointerEvents="none">
        <PageCorners color={ink} />
      </Animated.View>
      <Animated.View style={lockupStyle}>
        <BrandMark size={MARK} color={ink} />
        {fontsReady && (
          <View style={styles.name} accessible accessibilityRole="header" accessibilityLabel="Flow Diary">
            <View style={styles.line}>
              <Word enter={enter} from={0.08} style={[styles.flow, { color: ink }]}>
                Flow
              </Word>
              <Word enter={enter} from={0.2} style={{ color: text }}>
                Diary
              </Word>
            </View>
            <Svg width={152} height={18} viewBox="0 0 152 18">
              <AnimatedPath d={WAVE} stroke={ink} strokeWidth={2.5} strokeLinecap="round" fill="none" strokeDasharray={`${WAVE_LENGTH} ${WAVE_LENGTH}`} animatedProps={lineProps} />
            </Svg>
          </View>
        )}
      </Animated.View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  center: {
    alignItems: "center",
    justifyContent: "center",
    zIndex: 9999,
    elevation: 9999,
  },
  name: { position: "absolute", top: MARK + 12, left: MARK / 2 - 160, width: 320, alignItems: "center" },
  line: { height: LINE, flexDirection: "row", overflow: "hidden", paddingHorizontal: 8 },
  word: { fontFamily: "DMSerifDisplay_400Regular", fontSize: 42, lineHeight: LINE, paddingHorizontal: 4 },
  flow: { fontFamily: "DMSerifDisplay_400Regular_Italic" },
});

export default AnimatedSplash;
