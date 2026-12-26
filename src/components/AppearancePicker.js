import { useEffect } from "react";
import { View, StyleSheet, Pressable } from "react-native";
import { Text, Icon } from "react-native-paper";
import Animated, {
  FadeIn,
  interpolate,
  interpolateColor,
  Extrapolation,
  useAnimatedProps,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Rect, Path, G } from "react-native-svg";
import { type } from "../config/theme";
import { EMPHASIZED } from "./dialogKit";

const AnimatedRect = Animated.createAnimatedComponent(Rect);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedG = Animated.createAnimatedComponent(G);
const AnimatedPath = Animated.createAnimatedComponent(Path);

const CHOICES = [
  { value: "light", label: "Light", icon: "white-balance-sunny", title: "Light", hint: "Always light, whatever the phone uses" },
  { value: "dark", label: "Dark", icon: "weather-night", title: "Dark", hint: "Always dark, whatever the phone uses" },
  { value: "system", label: "Auto", icon: "theme-light-dark", title: "Follows your phone", hint: "Light by day, dark when your phone switches" },
];
const NIGHT = { light: 0, dark: 1, system: 0.5 };

const W = 120;
const H = 88;

export const AppearancePicker = ({ mode, onChange, theme }) => {
  const c = theme.colors;
  const s = getStyles(theme);
  const night = useSharedValue(NIGHT[mode] ?? 0.5);

  useEffect(() => {
    night.value = withTiming(NIGHT[mode] ?? 0.5, { duration: 520, easing: EMPHASIZED });
  }, [mode]);

  const sky = useAnimatedProps(() => ({
    fill: interpolateColor(night.value, [0, 0.5, 1], ["#DDE8DF", "#8E9C93", "#18211C"]),
  }));
  const hill = useAnimatedProps(() => ({
    fill: interpolateColor(night.value, [0, 1], ["#A9C2AE", "#2B3A31"]),
  }));
  const sun = useAnimatedProps(() => ({
    cy: 34 + night.value * 46,
    opacity: interpolate(night.value, [0, 0.75], [1, 0], Extrapolation.CLAMP),
  }));
  const moon = useAnimatedProps(() => ({
    opacity: interpolate(night.value, [0.25, 1], [0, 1], Extrapolation.CLAMP),
  }));
  const moonDisc = useAnimatedProps(() => ({ cy: 32 + (1 - night.value) * 44 }));
  const stars = useAnimatedProps(() => ({
    opacity: interpolate(night.value, [0.5, 1], [0, 1], Extrapolation.CLAMP),
  }));
  const moonCut = useAnimatedProps(() => ({
    cy: 28 + (1 - night.value) * 44,
    fill: interpolateColor(night.value, [0, 0.5, 1], ["#DDE8DF", "#8E9C93", "#18211C"]),
  }));

  const current = CHOICES.find((x) => x.value === mode) || CHOICES[2];

  return (
    <View style={s.card}>
      <View style={s.top}>
        <View style={s.scene}>
          <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
            <AnimatedRect x={0} y={0} width={W} height={H} animatedProps={sky} />
            <AnimatedG animatedProps={stars}>
              <Circle cx={20} cy={18} r={1.4} fill="#F3EFE2" />
              <Circle cx={44} cy={12} r={1} fill="#F3EFE2" />
              <Circle cx={98} cy={22} r={1.2} fill="#F3EFE2" />
              <Circle cx={72} cy={10} r={0.9} fill="#F3EFE2" />
              <Circle cx={30} cy={38} r={0.8} fill="#F3EFE2" />
            </AnimatedG>
            <AnimatedCircle cx={38} r={13} fill="#E9B44C" animatedProps={sun} />
            <AnimatedG animatedProps={moon}>
              <AnimatedCircle cx={84} r={11} fill="#F3EFE2" animatedProps={moonDisc} />
              <AnimatedCircle cx={89} r={9} animatedProps={moonCut} />
            </AnimatedG>
            <AnimatedPath d={`M0 66 Q30 52 60 64 T${W} 60 V${H} H0 Z`} animatedProps={hill} />
          </Svg>
        </View>
        <Animated.View key={current.value} entering={FadeIn.duration(200)} style={s.text}>
          <Text style={s.title}>{current.title}</Text>
          <Text style={s.hint}>{current.hint}</Text>
        </Animated.View>
      </View>

      <View style={s.track} accessibilityRole="radiogroup">
        {CHOICES.map((o) => {
          const on = o.value === mode;
          return (
            <Pressable
              key={o.value}
              onPress={() => onChange(o.value)}
              style={[s.option, on && s.optionOn]}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${o.title} theme`}
            >
              <Icon source={o.icon} size={16} color={on ? c.primary : c.onSurfaceVariant} />
              <Text style={[s.optionLabel, on && s.optionLabelOn]}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
};

const getStyles = (theme) => {
  const c = theme.colors;
  return StyleSheet.create({
    card: {
      padding: 16,
      borderRadius: 16,
      backgroundColor: c.surface,
      borderWidth: theme.isDark ? StyleSheet.hairlineWidth : 0,
      borderColor: c.outline,
    },
    top: { flexDirection: "row", alignItems: "center", gap: 16 },
    scene: { width: W, height: H, borderRadius: 12, overflow: "hidden" },
    text: { flex: 1 },
    title: { fontFamily: type.uiSemiBold, fontSize: 16, lineHeight: 22, color: c.onSurface },
    hint: { fontFamily: type.ui, fontSize: 13, lineHeight: 18, marginTop: 4, color: c.onSurfaceVariant },
    track: {
      flexDirection: "row",
      gap: 4,
      padding: 4,
      marginTop: 16,
      borderRadius: 12,
      backgroundColor: c.background,
    },
    option: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      height: 36,
      borderRadius: 8,
    },
    optionOn: {
      backgroundColor: c.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: c.outline,
    },
    optionLabel: { fontFamily: type.uiMedium, fontSize: 13, color: c.onSurfaceVariant },
    optionLabelOn: { color: c.onSurface },
  });
};

export default AppearancePicker;
