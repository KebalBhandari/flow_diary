import { memo } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from "react-native-svg";

export const FlowWaves = ({ color }) => (
  <Svg style={StyleSheet.absoluteFill} viewBox="0 0 360 300" preserveAspectRatio="xMaxYMax slice" pointerEvents="none">
    <Defs>
      <LinearGradient id="flowFade" x1="120" y1="0" x2="230" y2="0" gradientUnits="userSpaceOnUse">
        <Stop offset="0" stopColor={color} stopOpacity="0" />
        <Stop offset="1" stopColor={color} stopOpacity="1" />
      </LinearGradient>
    </Defs>
    {[0, 1, 2, 3, 4].map((i) => {
      const y = 96 + i * 26;
      return (
        <Path
          key={i}
          d={`M120 ${y + 40} C180 ${y + 10} 220 ${y + 60} 280 ${y + 24} S350 ${y - 6} 380 ${y + 8}`}
          stroke="url(#flowFade)"
          strokeOpacity={0.1 - i * 0.015}
          strokeWidth={1.5}
          fill="none"
        />
      );
    })}
    <Circle cx={340} cy={36} r={64} fill={color} fillOpacity={0.04} />
  </Svg>
);

export const PageCorners = memo(({ color }) => (
  <View style={StyleSheet.absoluteFill} pointerEvents="none">
    <Svg width={220} height={220} style={{ position: "absolute", top: 0, right: 0 }}>
      <Circle cx={220} cy={0} r={130} fill={color} fillOpacity={0.06} />
      <Circle cx={220} cy={0} r={78} fill={color} fillOpacity={0.07} />
      <Circle cx={220} cy={0} r={182} stroke={color} strokeOpacity={0.1} strokeWidth={1.5} fill="none" />
    </Svg>
    <Svg width={200} height={200} style={{ position: "absolute", bottom: 0, left: 0 }}>
      <Circle cx={0} cy={200} r={112} fill={color} fillOpacity={0.06} />
      <Circle cx={0} cy={200} r={62} fill={color} fillOpacity={0.07} />
      <Circle cx={0} cy={200} r={160} stroke={color} strokeOpacity={0.1} strokeWidth={1.5} fill="none" />
    </Svg>
  </View>
));

export const CornerArcs = ({ color }) => (
  <Svg style={StyleSheet.absoluteFill} viewBox="0 0 160 64" preserveAspectRatio="xMaxYMax slice" pointerEvents="none">
    <Circle cx={168} cy={72} r={34} stroke={color} strokeOpacity={0.22} strokeWidth={1.5} fill="none" />
    <Circle cx={168} cy={72} r={54} stroke={color} strokeOpacity={0.12} strokeWidth={1.5} fill="none" />
  </Svg>
);

export const ART = {
  checking: (c) => (
    <G stroke={c} strokeOpacity={0.2} strokeWidth={1.5} strokeLinejoin="round" fill="none">
      <Path d="M100 30 L124 16 L148 30 Z" fill={c} fillOpacity={0.08} />
      {[106, 118, 130, 142].map((x) => (
        <Path key={x} d={`M${x} 34 V52`} />
      ))}
      <Path d="M100 56 H148 M96 61 H152" />
    </G>
  ),
  savings: (c) => (
    <G>
      <Path d="M108 22 H140 M110 22 C104 28 102 36 104 46 C106 56 112 60 124 60 C136 60 142 56 144 46 C146 36 144 28 138 22" stroke={c} strokeOpacity={0.2} strokeWidth={1.5} fill="none" />
      <Ellipse cx={118} cy={52} rx={8} ry={3} fill={c} fillOpacity={0.16} />
      <Ellipse cx={130} cy={53} rx={8} ry={3} fill={c} fillOpacity={0.16} />
      <Ellipse cx={124} cy={47} rx={8} ry={3} fill={c} fillOpacity={0.12} />
    </G>
  ),
  credit: (c) => (
    <G rotation={-14} origin="128, 38">
      <Rect x={98} y={20} width={60} height={38} rx={6} fill={c} fillOpacity={0.07} stroke={c} strokeOpacity={0.2} strokeWidth={1.5} />
      <Rect x={106} y={30} width={10} height={8} rx={2} fill={c} fillOpacity={0.2} />
      <Path d="M106 48 H134" stroke={c} strokeOpacity={0.2} strokeWidth={1.5} strokeLinecap="round" />
    </G>
  ),
  investment: (c) => (
    <G stroke={c} strokeOpacity={0.22} strokeWidth={1.5} strokeLinecap="round">
      {[
        [106, 52, 44, 58, 40],
        [118, 46, 36, 52, 32],
        [130, 40, 30, 46, 24],
        [142, 32, 20, 38, 14],
      ].map(([x, bottom, top, wickLow, wickHigh]) => (
        <G key={x}>
          <Path d={`M${x} ${wickHigh} V${wickLow}`} />
          <Rect x={x - 4} y={top} width={8} height={bottom - top} rx={2} fill={c} fillOpacity={0.12} stroke="none" />
        </G>
      ))}
    </G>
  ),
  cash: (c) => (
    <G>
      <Rect x={98} y={22} width={54} height={32} rx={5} fill={c} fillOpacity={0.07} stroke={c} strokeOpacity={0.2} strokeWidth={1.5} />
      <Circle cx={125} cy={38} r={8} stroke={c} strokeOpacity={0.2} strokeWidth={1.5} fill="none" />
      <Circle cx={106} cy={30} r={2} fill={c} fillOpacity={0.22} />
      <Circle cx={144} cy={46} r={2} fill={c} fillOpacity={0.22} />
    </G>
  ),
  wallet: (c) => (
    <G>
      <Rect x={100} y={24} width={50} height={34} rx={6} fill={c} fillOpacity={0.07} stroke={c} strokeOpacity={0.2} strokeWidth={1.5} />
      <Path d="M104 24 L134 14 L138 24" stroke={c} strokeOpacity={0.2} strokeWidth={1.5} strokeLinejoin="round" fill="none" />
      <Rect x={134} y={36} width={16} height={10} rx={3} fill={c} fillOpacity={0.16} />
    </G>
  ),
};

export const AccountArt = ({ kind, color }) => (
  <Svg style={StyleSheet.absoluteFill} viewBox="0 0 156 144" preserveAspectRatio="xMaxYMin slice" pointerEvents="none">
    {(ART[kind] || ART.wallet)(color)}
  </Svg>
);

export const AccountWatermark = ({ kind, color }) => (
  <Svg
    style={[StyleSheet.absoluteFill, { opacity: 0.55 }]}
    viewBox="96 4 70 68"
    preserveAspectRatio="xMaxYMid meet"
    pointerEvents="none"
  >
    <G transform="translate(14 0)">{(ART[kind] || ART.wallet)(color)}</G>
  </Svg>
);


const TXN_ART = {
  expense: (c) => (
    <G rotation={12} origin="300, 40">
      <Path
        d="M276 6 H324 V70 L318 66 L312 70 L306 66 L300 70 L294 66 L288 70 L282 66 L276 70 Z"
        fill={c}
        fillOpacity={0.06}
        stroke={c}
        strokeOpacity={0.2}
        strokeWidth={1.5}
        strokeLinejoin="round"
      />
      {[18, 28, 38].map((y) => (
        <Path key={y} d={`M284 ${y} H${y === 38 ? 304 : 316}`} stroke={c} strokeOpacity={0.2} strokeWidth={1.5} strokeLinecap="round" />
      ))}
      <Path d="M284 52 H316" stroke={c} strokeOpacity={0.28} strokeWidth={2} strokeLinecap="round" />
    </G>
  ),
  income: (c) => (
    <G>
      {[
        [300, 46, 0.1],
        [318, 26, 0.14],
        [290, 18, 0.08],
      ].map(([cx, cy, o]) => (
        <G key={cx}>
          <Circle cx={cx} cy={cy} r={11} fill={c} fillOpacity={o} stroke={c} strokeOpacity={0.22} strokeWidth={1.5} />
          <Circle cx={cx} cy={cy} r={5.5} stroke={c} strokeOpacity={0.2} strokeWidth={1.2} fill="none" />
        </G>
      ))}
      <Path d="M276 70 C286 62 292 56 296 50" stroke={c} strokeOpacity={0.18} strokeWidth={1.5} strokeDasharray="2 4" strokeLinecap="round" fill="none" />
    </G>
  ),
  transfer: (c) => (
    <G stroke={c} strokeOpacity={0.24} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" fill="none">
      <Path d="M278 26 C292 10 312 10 324 22" />
      <Path d="M318 14 L324 22 L315 25" />
      <Path d="M324 46 C310 62 290 62 278 50" />
      <Path d="M284 58 L278 50 L287 47" />
    </G>
  ),
};

export const TransactionArt = ({ kind, color }) => (
  <Svg style={StyleSheet.absoluteFill} viewBox="0 0 340 200" preserveAspectRatio="xMaxYMin slice" pointerEvents="none">
    {(TXN_ART[kind] || TXN_ART.expense)(color)}
    <Circle cx={-6} cy={-6} r={44} stroke={color} strokeOpacity={0.08} strokeWidth={1.5} fill="none" />
    <Circle cx={-6} cy={-6} r={72} stroke={color} strokeOpacity={0.05} strokeWidth={1.5} fill="none" />
  </Svg>
);

export const CalendarArt = ({ color }) => (
  <Svg style={StyleSheet.absoluteFill} viewBox="0 0 340 200" preserveAspectRatio="xMaxYMin slice" pointerEvents="none">
    <G rotation={-8} origin="300, 44">
      <Rect x={266} y={14} width={64} height={60} rx={8} fill={color} fillOpacity={0.05} stroke={color} strokeOpacity={0.2} strokeWidth={1.5} />
      <Path d="M266 30 H330" stroke={color} strokeOpacity={0.2} strokeWidth={1.5} />
      <Path d="M282 8 V20 M314 8 V20" stroke={color} strokeOpacity={0.26} strokeWidth={2} strokeLinecap="round" />
      {Array.from({ length: 12 }).map((_, i) => {
        const x = 276 + (i % 4) * 14;
        const y = 40 + Math.floor(i / 4) * 11;
        return i === 6 ? (
          <Circle key={i} cx={x + 2} cy={y + 2} r={5} fill={color} fillOpacity={0.22} />
        ) : (
          <Rect key={i} x={x} y={y} width={4} height={4} rx={1} fill={color} fillOpacity={0.14} />
        );
      })}
    </G>
  </Svg>
);
