import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { View, StyleSheet, Pressable } from "react-native";
import { Text, Icon } from "react-native-paper";
import Animated, {
  Easing,
  interpolate,
  Extrapolation,
  useAnimatedProps,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import Svg, { Path, Circle, Line } from "react-native-svg";

import useThemeStore from "../../store/themeStore";
import { type } from "../../config/theme";
import { BrandMark, BrandName } from "../../components/BrandMark";
import { useCountUp } from "../../hooks/useCountUp";
import { useLayout } from "../../hooks/useLayout";
import { measureNode } from "../../utils/morphTarget";

const TOP_BAR = 64;
const FOOTER = 104;

const measure = ({ width: W, height: H, isTablet, isLandscape: side }) => {
  const column = side ? Math.min(W - 96, 1120) : isTablet ? Math.min(W - 96, 560) : W - 48;
  const edge = (W - column) / 2;
  const gap = side ? 64 : 0;
  const textW = side ? (column - gap) / 2 : column;
  const S = side ? Math.min(textW, 520, H * 0.58) : Math.min(column, isTablet ? 500 : 340, H * 0.42);
  const u = S / 280;
  const SCENE_H = 240 * u;
  return {
    W,
    S,
    u,
    SCENE_H,
    side,
    isTablet,
    edge,
    textW,
    textLeft: W - edge - textW,
    stageH: SCENE_H + 48,
    copyH: isTablet ? 232 : 200,
    box: (x, y, w, h) => ({ position: "absolute", left: x * u, top: y * u, width: w * u, height: h * u }),
    card: [styles.card, { borderRadius: 16 * u }],
  };
};

const Metrics = createContext(null);
const useMetrics = () => useContext(Metrics);

const ease = Easing.bezier(0.22, 1, 0.36, 1);

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const useEnter = (active, delay = 0, duration = 560) => {
  const v = useSharedValue(0);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (!active) v.value = 0;
    else if (reduce) v.value = 1;
    else v.value = withDelay(delay, withTiming(1, { duration, easing: ease }));
  }, [active, reduce]);
  return v;
};

const useParallax = (x, index, factor) => {
  const { W } = useMetrics();
  return useAnimatedStyle(() => ({ transform: [{ translateX: (x.value - index * W) * factor }] }));
};

const useRise = (v, distance = 10) => {
  const { u } = useMetrics();
  return useAnimatedStyle(() => ({ opacity: v.value, transform: [{ translateY: (1 - v.value) * distance * u }] }));
};

const usePop = (v) =>
  useAnimatedStyle(() => ({ opacity: Math.min(1, v.value * 2), transform: [{ scale: 0.6 + v.value * 0.4 }] }));

const SHAPES = [
  [1, 0.86, 0.97, 0.8, 1, 0.88, 0.95, 0.84],
  [0.84, 1, 0.8, 0.98, 0.86, 1, 0.82, 0.96],
  [0.96, 0.8, 1, 0.9, 0.78, 0.98, 0.9, 1],
];
const SHAPES_SMALL = [
  [0.9, 1, 0.84, 0.96, 0.88, 1, 0.82, 0.94],
  [1, 0.82, 0.96, 0.84, 1, 0.86, 0.98, 0.8],
  [0.84, 0.98, 0.86, 1, 0.9, 0.82, 1, 0.88],
];

const blobPath = (radii, cx, cy, R, turn) => {
  "worklet";
  const n = radii.length;
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2 + turn;
    pts.push([cx + Math.cos(a) * R * radii[i], cy + Math.sin(a) * R * radii[i]]);
  }
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C${c1x.toFixed(1)} ${c1y.toFixed(1)} ${c2x.toFixed(1)} ${c2y.toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return `${d} Z`;
};

const mix = (shapes, p) => {
  "worklet";
  const last = shapes.length - 1;
  const c = Math.min(Math.max(p, 0), last);
  const i = Math.min(Math.floor(c), last - 1);
  const f = c - i;
  const a = shapes[i];
  const b = shapes[i + 1];
  const out = [];
  for (let k = 0; k < a.length; k++) out.push(a[k] + (b[k] - a[k]) * f);
  return out;
};

const MorphBlob = ({ x, color }) => {
  const { S, W } = useMetrics();
  const size = S * 1.18;
  const c = size / 2;
  const big = useAnimatedProps(() => {
    const p = x.value / W;
    return { d: blobPath(mix(SHAPES, p), c, c, c * 0.92, p * 0.55) };
  });
  const small = useAnimatedProps(() => {
    const p = x.value / W;
    return { d: blobPath(mix(SHAPES_SMALL, p), c * 1.32, c * 0.58, c * 0.34, -p * 0.8) };
  });
  return (
    <View pointerEvents="none" style={[styles.blob, { width: size, height: size, marginLeft: -size / 2, marginTop: -size / 2 }]}>
      <Svg width={size} height={size}>
        <AnimatedPath animatedProps={big} fill={color} fillOpacity={0.1} />
        <AnimatedPath animatedProps={small} fill={color} fillOpacity={0.08} />
      </Svg>
    </View>
  );
};

const EntryRow = ({ c, top, icon, label, meta, amount, amountColor, v }) => {
  const { u, box } = useMetrics();
  const rise = useRise(v, 12);
  return (
    <Animated.View style={[box(16, top, 176, 30), styles.row, rise]}>
      <View style={[styles.pebble, { width: 30 * u, height: 30 * u, borderRadius: 10 * u, backgroundColor: c.tint }]}>
        <Icon source={icon} size={16 * u} color={c.primary} />
      </View>
      <View style={{ flex: 1, marginLeft: 10 * u }}>
        <Text numberOfLines={1} style={[styles.sceneText, { fontSize: 12 * u, lineHeight: 16 * u, color: c.ink }]}>
          {label}
        </Text>
        <Text numberOfLines={1} style={[styles.sceneMeta, { fontSize: 10 * u, lineHeight: 14 * u, color: c.muted }]}>
          {meta}
        </Text>
      </View>
      <Text style={[styles.sceneMono, { fontSize: 11.5 * u, color: amountColor }]}>{amount}</Text>
    </Animated.View>
  );
};

const DiaryScene = ({ c, x, index, active }) => {
  const { S, SCENE_H, u, box, card } = useMetrics();
  const book = useEnter(active, 0, 520);
  const r1 = useEnter(active, 140);
  const r2 = useEnter(active, 240);
  const r3 = useEnter(active, 340);
  const coinIn = useEnter(active, 420, 640);
  const coinOut = useEnter(active, 540, 640);

  const back = useParallax(x, index, 0.32);
  const front = useParallax(x, index, -0.22);
  const bookStyle = useRise(book, 16);
  const inStyle = usePop(coinIn);
  const outStyle = usePop(coinOut);

  return (
    <View style={{ width: S, height: SCENE_H }}>
      <Animated.View style={[StyleSheet.absoluteFill, back]}>
        <Animated.View style={[box(38, 22, 208, 192), card, { backgroundColor: c.surface, borderColor: c.hairline }, bookStyle]}>
          {[0, 1, 2, 3, 4].map((i) => (
            <View
              key={i}
              style={[box(-5, 28 + i * 32, 10, 10), { borderRadius: 5 * u, backgroundColor: c.bg, borderWidth: 1, borderColor: c.line }]}
            />
          ))}
          <View style={[box(16, 14, 176, 28), styles.row]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.sceneText, { fontSize: 14 * u, lineHeight: 18 * u, color: c.ink }]}>Today</Text>
              <Text style={[styles.sceneMeta, { fontSize: 10 * u, lineHeight: 13 * u, color: c.muted }]}>3 entries</Text>
            </View>
            <Text style={[styles.sceneMono, { fontSize: 12 * u, color: c.primary }]}>+2,580</Text>
          </View>
          <View style={[box(16, 50, 176, 1), { backgroundColor: c.line, height: StyleSheet.hairlineWidth }]} />
          <EntryRow c={c} top={62} icon="food-outline" label="Lunch" meta="Food · Cash" amount="−450" amountColor={c.clay} v={r1} />
          <EntryRow c={c} top={104} icon="briefcase-outline" label="Salary" meta="Income · Bank" amount="+3,500" amountColor={c.primary} v={r2} />
          <EntryRow c={c} top={146} icon="bus" label="Bus pass" meta="Transport · Card" amount="−470" amountColor={c.clay} v={r3} />
        </Animated.View>
      </Animated.View>

      <Animated.View style={[StyleSheet.absoluteFill, front]}>
        <Animated.View style={[box(214, 128, 52, 52), styles.coin, { backgroundColor: c.primary }, inStyle]}>
          <Icon source="arrow-bottom-left" size={24 * u} color={c.onPrimary} />
        </Animated.View>
        <Animated.View style={[box(10, 4, 44, 44), styles.coin, { backgroundColor: c.clay }, outStyle]}>
          <Icon source="arrow-top-right" size={20 * u} color={c.onPrimary} />
        </Animated.View>
      </Animated.View>
    </View>
  );
};

const LINE = "M0 62 C 18 60, 28 42, 48 45 S 78 62, 98 48 S 136 20, 156 26 S 180 14, 192 10";
const LINE_LEN = 260;
const DONUT_R = 30;
const DONUT_C = 2 * Math.PI * DONUT_R;
const SEGMENTS = [
  { share: 0.54, start: 0, key: "primary" },
  { share: 0.26, start: 0.56, key: "amber" },
  { share: 0.16, start: 0.84, key: "clay" },
];

const DonutSegment = ({ seg, color, v }) => {
  const len = DONUT_C * seg.share;
  const props = useAnimatedProps(() => ({ strokeDashoffset: len * (1 - v.value) }));
  return (
    <AnimatedCircle
      cx={55}
      cy={55}
      r={DONUT_R}
      stroke={color}
      strokeWidth={12}
      fill="none"
      strokeLinecap="round"
      strokeDasharray={[len, DONUT_C]}
      rotation={-90 + seg.start * 360}
      origin="55, 55"
      animatedProps={props}
    />
  );
};

const GrowBar = ({ v, h, color, left }) => {
  const { u } = useMetrics();
  const style = useAnimatedStyle(() => ({ transform: [{ scaleY: Math.max(0.02, v.value) }] }));
  return (
    <Animated.View
      style={[
        { position: "absolute", bottom: 14 * u, left: left * u, width: 12 * u, height: h * u, borderRadius: 4 * u, backgroundColor: color, transformOrigin: "bottom" },
        style,
      ]}
    />
  );
};

const InsightScene = ({ c, x, index, active }) => {
  const { S, SCENE_H, u, box, card } = useMetrics();
  const cardIn = useEnter(active, 0, 520);
  const line = useEnter(active, 200, 1100);
  const donut = useEnter(active, 360, 600);
  const s1 = useEnter(active, 420, 700);
  const s2 = useEnter(active, 620, 600);
  const s3 = useEnter(active, 760, 520);
  const b1 = useEnter(active, 300, 520);
  const b2 = useEnter(active, 380, 520);
  const b3 = useEnter(active, 460, 520);
  const b4 = useEnter(active, 540, 520);

  const back = useParallax(x, index, 0.36);
  const mid = useParallax(x, index, 0.12);
  const front = useParallax(x, index, -0.24);
  const cardStyle = useRise(cardIn, 16);
  const donutStyle = useRise(donut, 20);
  const barsStyle = useRise(b1, 14);

  const lineProps = useAnimatedProps(() => ({ strokeDashoffset: LINE_LEN * (1 - line.value) }));
  const areaProps = useAnimatedProps(() => ({ opacity: Math.max(0, line.value - 0.5) * 2 }));
  const dotProps = useAnimatedProps(() => ({ r: line.value > 0.95 ? 4 + (1 - line.value) * 40 : 0 }));

  return (
    <View style={{ width: S, height: SCENE_H }}>
      <Animated.View style={[StyleSheet.absoluteFill, back]}>
        <Animated.View style={[box(6, 150, 104, 78), card, { backgroundColor: c.surface, borderColor: c.hairline }, barsStyle]}>
          <GrowBar v={b1} h={26} color={c.line} left={14} />
          <GrowBar v={b2} h={40} color={c.line} left={34} />
          <GrowBar v={b3} h={30} color={c.line} left={54} />
          <GrowBar v={b4} h={50} color={c.primary} left={74} />
        </Animated.View>
      </Animated.View>

      <Animated.View style={[StyleSheet.absoluteFill, mid]}>
        <Animated.View style={[box(30, 14, 230, 140), card, { backgroundColor: c.surface, borderColor: c.hairline }, cardStyle]}>
          <View style={[box(16, 12, 198, 18), styles.row]}>
            <Text style={[styles.sceneMeta, { fontSize: 10.5 * u, color: c.muted }]}>Balance</Text>
            <View style={{ flex: 1 }} />
            <Text style={[styles.sceneMono, { fontSize: 11 * u, color: c.primary }]}>+12.4%</Text>
          </View>
          <View style={box(16, 40, 198, 86)}>
            <Svg width="100%" height="100%" viewBox="0 0 198 86">
              {[20, 44, 68].map((y) => (
                <Line key={y} x1="0" x2="198" y1={y} y2={y} stroke={c.line} strokeWidth="1" strokeDasharray="2 4" />
              ))}
              <AnimatedPath d={`${LINE} L192 86 L0 86 Z`} fill={c.primary} fillOpacity={0.12} animatedProps={areaProps} />
              <AnimatedPath
                d={LINE}
                stroke={c.primary}
                strokeWidth={3}
                strokeLinecap="round"
                fill="none"
                strokeDasharray={[LINE_LEN, LINE_LEN]}
                animatedProps={lineProps}
              />
              <AnimatedCircle cx={192} cy={10} fill={c.primary} animatedProps={dotProps} />
            </Svg>
          </View>
        </Animated.View>
      </Animated.View>

      <Animated.View style={[StyleSheet.absoluteFill, front]}>
        <Animated.View style={[box(160, 120, 110, 110), card, { backgroundColor: c.surface, borderColor: c.hairline }, donutStyle]}>
          <Svg width="100%" height="100%" viewBox="0 0 110 110">
            <Circle cx={55} cy={55} r={DONUT_R} stroke={c.track} strokeWidth={12} fill="none" />
            <DonutSegment seg={SEGMENTS[0]} color={c.primary} v={s1} />
            <DonutSegment seg={SEGMENTS[1]} color={c.amber} v={s2} />
            <DonutSegment seg={SEGMENTS[2]} color={c.clay} v={s3} />
          </Svg>
        </Animated.View>
      </Animated.View>
    </View>
  );
};

const ORBIT = [
  { code: "USD", x: 6, y: 18, d: 120 },
  { code: "EUR", x: 214, y: 6, d: 200 },
  { code: "INR", x: 230, y: 168, d: 280 },
  { code: "GBP", x: 0, y: 176, d: 360 },
  { code: "JPY", x: 118, y: 0, d: 440 },
];

const Chip = ({ code, v, c, x: left, y: top }) => {
  const { u, box } = useMetrics();
  const style = usePop(v);
  return (
    <Animated.View style={[box(left, top, 48, 26), styles.chip, { backgroundColor: c.surface, borderColor: c.hairline }, style]}>
      <Text style={[styles.sceneMono, { fontSize: 11 * u, color: c.ink }]}>{code}</Text>
    </Animated.View>
  );
};

const CountUpText = ({ active, value, style }) => {
  const [go, setGo] = useState(false);
  useEffect(() => {
    const t = active ? setTimeout(() => setGo(true), 380) : null;
    if (!active) setGo(false);
    return () => t && clearTimeout(t);
  }, [active]);
  const shown = useCountUp(go ? value : 0, 1100);
  return <Text style={style}>{shown.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</Text>;
};

const CurrencyScene = ({ c, x, index, active }) => {
  const { S, SCENE_H, u, box, card } = useMetrics();
  const cardIn = useEnter(active, 0, 520);
  const swap = useEnter(active, 260, 700);
  const pill = useEnter(active, 700, 520);
  const chips = [useEnter(active, ORBIT[0].d, 480), useEnter(active, ORBIT[1].d, 480), useEnter(active, ORBIT[2].d, 480), useEnter(active, ORBIT[3].d, 480), useEnter(active, ORBIT[4].d, 480)];

  const back = useParallax(x, index, 0.34);
  const mid = useParallax(x, index, 0.12);
  const front = useParallax(x, index, -0.22);
  const cardStyle = useRise(cardIn, 16);
  const pillStyle = useRise(pill, 10);
  const swapStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${swap.value * 180}deg` }], opacity: swap.value }));

  const Side = ({ label, code, children, top }) => (
    <View style={[box(16, top, 176, 44), styles.row]}>
      <View style={{ flex: 1 }}>
        <Text style={[styles.sceneMeta, { fontSize: 10 * u, lineHeight: 14 * u, color: c.muted }]}>{label}</Text>
        {children}
      </View>
      <View style={[styles.row, styles.codePill, { backgroundColor: c.tint, gap: 4 * u, paddingHorizontal: 8 * u, height: 24 * u, borderRadius: 8 * u }]}>
        <Text style={[styles.sceneMono, { fontSize: 11 * u, color: c.primary }]}>{code}</Text>
      </View>
    </View>
  );

  return (
    <View style={{ width: S, height: SCENE_H }}>
      <Animated.View style={[StyleSheet.absoluteFill, back]}>
        {ORBIT.map((o, i) => (
          <Chip key={o.code} code={o.code} x={o.x} y={o.y} v={chips[i]} c={c} />
        ))}
      </Animated.View>

      <Animated.View style={[StyleSheet.absoluteFill, mid]}>
        <Animated.View style={[box(36, 44, 208, 140), card, { backgroundColor: c.surface, borderColor: c.hairline }, cardStyle]}>
          <Side label="You have" code="USD" top={12}>
            <Text style={[styles.sceneMono, { fontSize: 18 * u, lineHeight: 24 * u, color: c.ink }]}>100.00</Text>
          </Side>
          <View style={[box(16, 69, 176, 1), { backgroundColor: c.line, height: StyleSheet.hairlineWidth }]} />
          <Animated.View style={[box(150, 58, 24, 24), styles.pebble, { borderRadius: 8 * u, backgroundColor: c.primary }, swapStyle]}>
            <Icon source="swap-vertical" size={14 * u} color={c.onPrimary} />
          </Animated.View>
          <Side label="You get" code="NPR" top={82}>
            <CountUpText active={active} value={13428.5} style={[styles.sceneMono, { fontSize: 18 * u, lineHeight: 24 * u, color: c.ink }]} />
          </Side>
        </Animated.View>
      </Animated.View>

      <Animated.View style={[StyleSheet.absoluteFill, front]}>
        <Animated.View style={[box(66, 198, 148, 28), styles.row, styles.offlinePill, { backgroundColor: c.surface, borderColor: c.hairline, gap: 6 * u }, pillStyle]}>
          <Icon source="wifi-off" size={13 * u} color={c.muted} />
          <Text style={[styles.sceneMeta, { fontSize: 10.5 * u, color: c.ink }]}>Saved rates work offline</Text>
        </Animated.View>
      </Animated.View>
    </View>
  );
};

const SHIELD = "M36 4 L66 14 V38 C66 58 52 70 36 76 C20 70 6 58 6 38 V14 Z";
const CHECK = "M23 40 L32 49 L50 29";
const CHECK_LEN = 44;

const PinDot = ({ v, c }) => {
  const { u } = useMetrics();
  const fill = useAnimatedStyle(() => ({ opacity: v.value, transform: [{ scale: 0.4 + v.value * 0.6 }] }));
  return (
    <View style={{ width: 10 * u, height: 10 * u, borderRadius: 5 * u, borderWidth: 1.5, borderColor: c.line }}>
      <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: 5 * u, backgroundColor: c.primary, margin: -1.5 }, fill]} />
    </View>
  );
};

const PrivateScene = ({ c, x, index, active }) => {
  const { S, SCENE_H, u, box } = useMetrics();
  const phone = useEnter(active, 0, 520);
  const d1 = useEnter(active, 260, 200);
  const d2 = useEnter(active, 380, 200);
  const d3 = useEnter(active, 500, 200);
  const d4 = useEnter(active, 620, 200);
  const shut = useEnter(active, 760, 360);
  const shield = useEnter(active, 880, 560);
  const check = useEnter(active, 1100, 420);
  const badge = useEnter(active, 300, 560);

  const back = useParallax(x, index, 0.3);
  const mid = useParallax(x, index, 0.1);
  const front = useParallax(x, index, -0.26);
  const phoneStyle = useRise(phone, 18);
  const shieldStyle = usePop(shield);
  const badgeStyle = usePop(badge);
  const shackle = useAnimatedStyle(() => ({ transform: [{ translateY: -9 * u * (1 - shut.value) }] }));
  const checkProps = useAnimatedProps(() => ({ strokeDashoffset: CHECK_LEN * (1 - check.value) }));

  return (
    <View style={{ width: S, height: SCENE_H }}>
      <Animated.View style={[StyleSheet.absoluteFill, back]}>
        <Animated.View style={[box(18, 34, 52, 52), styles.coin, { backgroundColor: c.surface, borderWidth: 1, borderColor: c.hairline }, badgeStyle]}>
          <Icon source="cloud-off-outline" size={24 * u} color={c.clay} />
        </Animated.View>
      </Animated.View>

      <Animated.View style={[StyleSheet.absoluteFill, mid]}>
        <Animated.View
          style={[box(84, 6, 116, 220), { borderRadius: 22 * u, borderWidth: 3 * u, backgroundColor: c.surface, borderColor: c.ink }, phoneStyle]}
        >
          <View style={[box(42, 10, 28, 6), { borderRadius: 3 * u, backgroundColor: c.line }]} />
          <Animated.View style={[box(41, 52, 30, 26), shackle]}>
            <Svg width="100%" height="100%" viewBox="0 0 30 26">
              <Path d="M6 26 V13 A9 9 0 0 1 24 13 V26" stroke={c.primary} strokeWidth={4.5} fill="none" strokeLinecap="round" />
            </Svg>
          </Animated.View>
          <View style={[box(34, 74, 44, 36), styles.pebble, { borderRadius: 9 * u, backgroundColor: c.primary }]}>
            <View style={{ width: 6 * u, height: 10 * u, borderRadius: 3 * u, backgroundColor: c.onPrimary }} />
          </View>
          <View style={[box(22, 132, 68, 10), styles.row, { justifyContent: "space-between" }]}>
            <PinDot v={d1} c={c} />
            <PinDot v={d2} c={c} />
            <PinDot v={d3} c={c} />
            <PinDot v={d4} c={c} />
          </View>
          <View style={[box(22, 164, 68, 36), { flexDirection: "row", flexWrap: "wrap", gap: 6 * u }]}>
            {[0, 1, 2, 3, 4, 5].map((k) => (
              <View key={k} style={{ width: 18.6 * u, height: 14 * u, borderRadius: 4 * u, backgroundColor: c.track }} />
            ))}
          </View>
        </Animated.View>
      </Animated.View>

      <Animated.View style={[StyleSheet.absoluteFill, front]}>
        <Animated.View style={[box(186, 128, 72, 80), shieldStyle]}>
          <Svg width="100%" height="100%" viewBox="0 0 72 80">
            <Path d={SHIELD} fill={c.primary} />
            <AnimatedPath
              d={CHECK}
              stroke={c.onPrimary}
              strokeWidth={6}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
              strokeDasharray={[CHECK_LEN, CHECK_LEN]}
              animatedProps={checkProps}
            />
          </Svg>
        </Animated.View>
      </Animated.View>
    </View>
  );
};

const SLIDES = [
  {
    key: "diary",
    title: "A diary for your money",
    body: "Write down what comes in and goes out, across every account and currency.",
    Scene: DiaryScene,
  },
  {
    key: "insight",
    title: "See where it goes",
    body: "Budgets, planned payments and a balance line built from your own records.",
    Scene: InsightScene,
  },
  {
    key: "currency",
    title: "Every currency, one total",
    body: "Rupees, dollars or euros add up in your main currency, with rates that keep working offline.",
    Scene: CurrencyScene,
  },
  {
    key: "private",
    title: (device) => `Stays on this ${device}`,
    body: "No account and no cloud. Records live in an encrypted database you can lock with a PIN.",
    Scene: PrivateScene,
    points: [
      { icon: "lock-outline", label: "Encrypted" },
      { icon: "account-off-outline", label: "No sign-up" },
      { icon: "wifi-off", label: "Works offline" },
    ],
  },
];
const LAST = SLIDES.length - 1;

const Point = ({ point, i, active, c }) => {
  const v = useEnter(active, 360 + i * 110, 480);
  const style = useRise(v, 8);
  return (
    <Animated.View style={[styles.point, { backgroundColor: c.tint }, style]}>
      <Icon source={point.icon} size={15} color={c.primary} />
      <Text style={[styles.pointText, { color: c.ink }]}>{point.label}</Text>
    </Animated.View>
  );
};

const Copy = ({ slide, index, x, c, active, device }) => {
  const { W, side, isTablet, edge, textW, copyH } = useMetrics();
  const titleStyle = useAnimatedStyle(() => {
    const d = x.value - index * W;
    return {
      opacity: interpolate(d, [-W * 0.6, 0, W * 0.6], [0, 1, 0], Extrapolation.CLAMP),
      transform: [{ translateX: d * 0.3 }],
    };
  });
  const bodyStyle = useAnimatedStyle(() => {
    const d = x.value - index * W;
    return {
      opacity: interpolate(d, [-W * 0.45, 0, W * 0.45], [0, 1, 0], Extrapolation.CLAMP),
      transform: [{ translateX: d * 0.55 }],
    };
  });
  return (
    <View style={side ? { width: textW } : [styles.copy, { height: copyH, paddingHorizontal: edge }]}>
      <Animated.Text style={[styles.title, isTablet && styles.titleTablet, { color: c.ink }, titleStyle]} accessibilityRole="header">
        {typeof slide.title === "function" ? slide.title(device) : slide.title}
      </Animated.Text>
      <Animated.Text style={[styles.body, isTablet && styles.bodyTablet, { color: c.muted }, bodyStyle]}>{slide.body}</Animated.Text>
      {!!slide.points && (
        <Animated.View style={[styles.points, bodyStyle]}>
          {slide.points.map((pt, i) => (
            <Point key={pt.label} point={pt} i={i} active={active} c={c} />
          ))}
        </Animated.View>
      )}
    </View>
  );
};

const Segment = ({ i, x, c, onPress }) => {
  const { W } = useMetrics();
  const fill = useAnimatedStyle(() => ({
    transform: [{ scaleX: Math.min(1, Math.max(0, x.value / W - i + 1)) }],
  }));
  return (
    <Pressable onPress={onPress} hitSlop={{ top: 16, bottom: 16, left: 2, right: 2 }} accessibilityRole="button" accessibilityLabel={`Go to slide ${i + 1}`}>
      <View style={[styles.segment, { backgroundColor: c.track }]}>
        <Animated.View style={[styles.segmentFill, { backgroundColor: c.primary }, fill]} />
      </View>
    </Pressable>
  );
};

const Onboarding = ({ onLeave, intro }) => {
  const { currentTheme } = useThemeStore();
  const t = currentTheme.colors;
  const c = {
    bg: t.background,
    surface: t.surface,
    ink: t.onSurface,
    muted: t.onSurfaceVariant,
    line: t.outline,
    hairline: t.hairline,
    track: t.surfaceVariant,
    primary: t.primary,
    onPrimary: t.onPrimary,
    tint: t.primaryContainer,
    clay: t.expense,
    amber: t.warning,
  };

  const layout = useLayout();
  const { width, height, isTablet, isLandscape } = layout;
  const m = useMemo(() => measure({ width, height, isTablet, isLandscape }), [width, height, isTablet, isLandscape]);
  const { W, side, edge, textW, textLeft, stageH, copyH } = m;

  const x = useSharedValue(0);
  const leaving = useRef(false);
  const buttonRef = useRef(null);
  const stageRef = useRef(null);
  const scrollRef = useRef(null);
  const [index, setIndex] = useState(0);
  const [replay, setReplay] = useState(0);
  const [pagerH, setPagerH] = useState(0);
  const pad = Math.max(0, (pagerH - stageH - copyH) / 2);

  const keepSlide = () => {
    scrollRef.current?.scrollTo({ x: index * W, animated: false });
    x.value = index * W;
  };

  const onScroll = useAnimatedScrollHandler((e) => {
    x.value = e.contentOffset.x;
  });

  const finish = async () => {
    if (leaving.current) return;
    leaving.current = true;
    const [button, scene] = await Promise.all([buttonRef, stageRef].map((r) => measureNode(r.current)));
    onLeave({ button, scene });
  };

  const next = () => {
    if (index < LAST) scrollRef.current?.scrollTo({ x: (index + 1) * W, animated: true });
    else finish();
  };

  const BTN = 56;
  const FULL = textW;
  const buttonStyle = useAnimatedStyle(() => ({
    width: interpolate(x.value, [(LAST - 1) * W, LAST * W], [BTN, FULL], Extrapolation.CLAMP),
  }));
  const arrowStyle = useAnimatedStyle(() => ({
    opacity: interpolate(x.value, [(LAST - 1) * W, (LAST - 0.6) * W], [1, 0], Extrapolation.CLAMP),
  }));
  const labelStyle = useAnimatedStyle(() => ({
    opacity: interpolate(x.value, [(LAST - 0.4) * W, LAST * W], [0, 1], Extrapolation.CLAMP),
  }));
  const fadeNearEnd = useAnimatedStyle(() => ({
    opacity: interpolate(x.value, [(LAST - 1) * W, (LAST - 0.5) * W], [1, 0], Extrapolation.CLAMP),
  }));
  // The setup screen draws its own logo and button in these exact places, then moves them.
  const handOver = useAnimatedStyle(() => ({ opacity: intro.value > 0 ? 0 : 1 }));
  const fadeOut = useAnimatedStyle(() => ({ opacity: interpolate(intro.value, [0, 0.3], [1, 0], Extrapolation.CLAMP) }));
  const copyOut = useAnimatedStyle(() => ({
    opacity: interpolate(intro.value, [0, 0.3], [1, 0], Extrapolation.CLAMP),
    transform: [{ translateY: -32 * intro.value }],
  }));
  const sceneOut = useAnimatedStyle(() => ({
    opacity: interpolate(intro.value, [0, 0.4], [1, 0], Extrapolation.CLAMP),
    transform: [{ scale: 1 - intro.value * 0.3 }],
  }));

  return (
    <Metrics.Provider value={m}>
      <View style={[styles.container, { backgroundColor: c.bg }]}>
        <View style={[styles.topBar, { paddingHorizontal: edge }]}>
          <Animated.View style={[styles.brand, handOver]} accessible accessibilityRole="header" accessibilityLabel="Flow Diary">
            <BrandMark size={26} color={c.primary} />
            <BrandName color={c.ink} accent={c.primary} />
          </Animated.View>
          <Animated.View style={fadeOut}>
            <Animated.View style={fadeNearEnd} pointerEvents={index === LAST ? "none" : "auto"}>
              <Pressable onPress={finish} hitSlop={12} style={styles.skip} accessibilityRole="button">
                <Text style={[styles.skipText, { color: c.muted }]}>Skip</Text>
              </Pressable>
            </Animated.View>
          </Animated.View>
        </View>

        <Animated.View
          ref={stageRef}
          collapsable={false}
          style={[
            styles.stage,
            side ? { left: edge, width: textW, height: pagerH } : { left: 0, right: 0, top: TOP_BAR + pad, height: stageH },
            sceneOut,
          ]}
        >
          <MorphBlob x={x} color={c.primary} />
        </Animated.View>

        <Animated.ScrollView
          ref={scrollRef}
          horizontal
          pagingEnabled
          bounces={false}
          showsHorizontalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={16}
          onMomentumScrollEnd={(e) => {
            setIndex(Math.round(e.nativeEvent.contentOffset.x / W));
            setReplay(0);
          }}
          style={[styles.pager, copyOut]}
          onLayout={(e) => setPagerH(e.nativeEvent.layout.height)}
          onContentSizeChange={keepSlide}
        >
          {SLIDES.map((slide, i) => (
            <View key={slide.key} style={side ? [styles.pageSide, { width: W, paddingHorizontal: edge }] : { width: W, paddingTop: pad }}>
              <Pressable
                style={[styles.sceneWrap, side ? { width: textW, height: "100%" } : { height: stageH }]}
                onPress={() => i === index && setReplay((r) => r + 1)}
                accessible={false}
              >
                <slide.Scene key={i === index ? `${slide.key}-${replay}` : slide.key} c={c} x={x} index={i} active={index === i} />
              </Pressable>
              <Copy slide={slide} index={i} x={x} c={c} active={index === i} device={layout.device} />
            </View>
          ))}
        </Animated.ScrollView>

        <View style={[styles.footer, { paddingLeft: textLeft, paddingRight: edge }]}>
          <Animated.View style={fadeOut}>
            <Animated.View style={[styles.dots, fadeNearEnd]} pointerEvents={index === LAST ? "none" : "auto"}>
              {SLIDES.map((sl, i) => (
                <Segment key={sl.key} i={i} x={x} c={c} onPress={() => scrollRef.current?.scrollTo({ x: i * W, animated: true })} />
              ))}
            </Animated.View>
          </Animated.View>
          <Animated.View
            ref={buttonRef}
            collapsable={false}
            style={[styles.button, { right: edge, backgroundColor: c.primary }, buttonStyle, handOver]}
          >
            <Pressable
              onPress={next}
              style={styles.buttonHit}
              accessibilityRole="button"
              accessibilityLabel={index === LAST ? "Get started" : "Next"}
              android_ripple={{ color: "rgba(255,255,255,0.18)", borderless: false }}
            >
              <Animated.View style={[styles.buttonIcon, arrowStyle]}>
                <Icon source="arrow-right" size={24} color={c.onPrimary} />
              </Animated.View>
              <Animated.View style={[styles.buttonRow, labelStyle]}>
                <Text numberOfLines={1} style={[styles.buttonLabel, { color: c.onPrimary }]}>
                  Get started
                </Text>
                <Icon source="arrow-right" size={20} color={c.onPrimary} />
              </Animated.View>
            </Pressable>
          </Animated.View>
        </View>
      </View>
    </Metrics.Provider>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  topBar: {
    height: TOP_BAR,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  brand: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  skip: {
    height: 40,
    paddingHorizontal: 12,
    marginRight: -12,
    justifyContent: "center",
  },
  skipText: {
    fontFamily: type.uiMedium,
    fontSize: 15,
  },
  stage: {
    position: "absolute",
    top: TOP_BAR,
  },
  blob: {
    position: "absolute",
    left: "50%",
    top: "50%",
  },
  pager: {
    flex: 1,
  },
  pageSide: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sceneWrap: {
    alignItems: "center",
    justifyContent: "center",
  },
  copy: {
    paddingTop: 24,
  },
  title: {
    fontFamily: type.uiSemiBold,
    fontSize: 30,
    lineHeight: 36,
  },
  titleTablet: {
    fontSize: 40,
    lineHeight: 48,
  },
  body: {
    fontFamily: type.ui,
    fontSize: 16,
    lineHeight: 24,
    marginTop: 12,
    maxWidth: 360,
  },
  bodyTablet: {
    fontSize: 18,
    lineHeight: 28,
    maxWidth: 460,
  },
  footer: {
    height: FOOTER,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  dots: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  segment: {
    width: 22,
    height: 4,
    borderRadius: 2,
    overflow: "hidden",
  },
  segmentFill: {
    ...StyleSheet.absoluteFill,
    borderRadius: 2,
    transformOrigin: "left",
  },
  points: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 20,
  },
  point: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 32,
    paddingHorizontal: 10,
    borderRadius: 10,
  },
  pointText: {
    fontFamily: type.uiMedium,
    fontSize: 13,
  },
  sceneText: {
    fontFamily: type.uiMedium,
  },
  sceneMeta: {
    fontFamily: type.ui,
  },
  sceneMono: {
    fontFamily: type.monoMedium,
    fontVariant: ["tabular-nums"],
  },
  chip: {
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  codePill: {
    justifyContent: "center",
  },
  offlinePill: {
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    justifyContent: "center",
  },
  button: {
    position: "absolute",
    height: 56,
    borderRadius: 16,
    overflow: "hidden",
  },
  buttonHit: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonIcon: {
    position: "absolute",
    right: 16,
  },
  buttonRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  buttonLabel: {
    fontFamily: type.uiSemiBold,
    fontSize: 16,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
  },
  pebble: {
    alignItems: "center",
    justifyContent: "center",
  },
  card: {
    borderWidth: StyleSheet.hairlineWidth,
    overflow: "hidden",
  },
  coin: {
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
});

export default Onboarding;
