import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Text } from "react-native-paper";
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, Stop } from "react-native-svg";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { type } from "../config/theme";
import { SLICE_COLORS, areaPath, barPath, barSlots, compactNumber, labelStep, linePath, linePoints, niceMax, niceTicks, ringPaths } from "../utils/chartShapes";

const HEIGHT = 150;

const Plot = ({ height = HEIGHT, onTouch, label, children }) => {
  const [width, setWidth] = useState(0);
  const touch = (e) => width && onTouch?.(Math.min(0.9999, Math.max(0, e.x / width)));
  const pan = Gesture.Pan().runOnJS(true).activeOffsetX([-6, 6]).failOffsetY([-14, 14]).onStart(touch).onUpdate(touch);
  const tap = Gesture.Tap().runOnJS(true).onEnd(touch);
  return (
    <GestureDetector gesture={Gesture.Simultaneous(pan, tap)}>
      <View style={{ height }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={label} collapsable={false}>
        {width > 0 && (
          <Svg width={width} height={height}>
            {children(width)}
          </Svg>
        )}
      </View>
    </GestureDetector>
  );
};

const Grid = ({ width, height, color }) =>
  [0.5, 1].map((t) => <Line key={t} x1={0} x2={width} y1={height - (height - 8) * t} y2={height - (height - 8) * t} stroke={color} strokeWidth={StyleSheet.hairlineWidth} />);

const Scale = ({ s, max, symbol, hidden }) => (hidden ? null : <Text style={s.scale}>{`${symbol} ${compactNumber(max)}`}</Text>);

const Key = ({ s, items }) => (
  <View style={s.keys}>
    {items.map((k) => (
      <View key={k.label} style={s.keyItem}>
        <View style={[k.line ? s.keyLine : s.keyDot, { backgroundColor: k.color }]} />
        <Text style={s.small}>{k.label}</Text>
      </View>
    ))}
  </View>
);

const dayText = (d) => d.toLocaleDateString("en-US", { month: "short", day: "numeric" });

export const PaceChart = ({ pace, days, money, symbol, hidden, theme }) => {
  const c = theme.colors;
  const s = getStyles(theme);
  const [picked, setPicked] = useState(null);
  const compared = pace[0]?.before !== null;
  const at = Math.min(picked ?? pace.length - 1, pace.length - 1);
  const point = pace[at];
  const max = niceMax(Math.max(...pace.map((p) => Math.max(p.value, p.before || 0))));
  const last = pace[pace.length - 1];

  return (
    <View style={s.card}>
      <Text style={s.quiet}>{`By ${dayText(point.date)}`}</Text>
      <Text style={s.figure}>{money(point.value)}</Text>
      <Text style={s.quiet}>{compared ? `${money(point.before)} at this point in the ${days} days before` : "Drag across the line to see each day"}</Text>
      <Scale s={s} max={max} symbol={symbol} hidden={hidden} />
      <Plot
        onTouch={(t) => setPicked(Math.round(t * (pace.length - 1)))}
        label={`Spending added up to ${money(last.value)}${compared ? `, against ${money(last.before)} in the period before` : ""}`}
      >
        {(width) => {
          const box = { width: width - 12, height: HEIGHT - 2, max };
          const line = linePoints(pace.map((p) => p.value), box);
          const before = compared ? linePoints(pace.map((p) => p.before), box) : null;
          return (
            <>
              <Defs>
                <LinearGradient id="paceFill" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={c.primary} stopOpacity={0.22} />
                  <Stop offset="1" stopColor={c.primary} stopOpacity={0} />
                </LinearGradient>
              </Defs>
              <Grid width={width} height={HEIGHT - 2} color={c.outline} />
              <Line x1={0} x2={width} y1={HEIGHT - 2} y2={HEIGHT - 2} stroke={c.outline} strokeWidth={1} />
              {before && <Path d={linePath(before)} stroke={c.neutral[400]} strokeWidth={2} strokeLinejoin="round" fill="none" />}
              <Path d={areaPath(line, HEIGHT - 2)} fill="url(#paceFill)" />
              <Path d={linePath(line)} stroke={c.primary} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" fill="none" />
              {picked !== null && <Line x1={line[at].x} x2={line[at].x} y1={0} y2={HEIGHT - 2} stroke={c.onSurfaceVariant} strokeWidth={1} opacity={0.5} />}
              {before && <Circle cx={before[at].x} cy={before[at].y} r={4} fill={c.neutral[400]} stroke={c.surface} strokeWidth={2} />}
              <Circle cx={line[at].x} cy={line[at].y} r={5} fill={c.primary} stroke={c.surface} strokeWidth={2} />
            </>
          );
        }}
      </Plot>
      <View style={s.ends}>
        <Text style={s.small}>{dayText(pace[0].date)}</Text>
        <Text style={s.small}>{dayText(last.date)}</Text>
      </View>
      {compared && (
        <Key
          s={s}
          items={[
            { label: "This period", color: c.primary, line: true },
            { label: "Period before", color: c.neutral[400], line: true },
          ]}
        />
      )}
    </View>
  );
};

const WorthBar = ({ s, label, value, share, color, money }) => (
  <View style={s.worthBar}>
    <View style={s.worthBarHead}>
      <Text style={s.small}>{label}</Text>
      <Text style={s.worthValue}>{money(value)}</Text>
    </View>
    <View style={s.worthTrack}>{share > 0 && <View style={[s.worthFill, { width: `${Math.max(2, share * 100)}%`, backgroundColor: color }]} />}</View>
  </View>
);

const WorthTile = ({ s, label, value, color, money }) => (
  <View style={s.worthTile}>
    <View style={s.keyItem}>
      <View style={[s.keyLine, { backgroundColor: color }]} />
      <Text style={s.small}>{label}</Text>
    </View>
    <Text style={s.worthValue} numberOfLines={1} adjustsFontSizeToFit>
      {money(value)}
    </Text>
  </View>
);

const signedCompact = (v) => `${v < 0 ? "-" : ""}${compactNumber(Math.abs(v))}`;

export const NetWorthChart = ({ points, first, at, onPick, unit, money, hidden, tiles = true, onlyNote, theme }) => {
  const c = theme.colors;
  const s = getStyles(theme);
  const [own, setOwn] = useState(null);
  const pick = onPick || setOwn;
  const index = Math.min(at ?? own ?? points.length - 1, points.length - 1);
  const point = points[index];
  const before = points[index - 1] || first;
  const change = before ? Math.round((point.net - before.net) * 100) / 100 : 0;
  const palette = SLICE_COLORS[theme.isDark ? "dark" : "light"];
  const colors = { net: palette[0], assets: palette[3], liabilities: palette[4] };
  const largest = Math.max(point.assets, point.liabilities) || 1;
  const owes = points.some((p) => p.liabilities > 0);
  const lines = owes ? ["assets", "liabilities", "net"] : ["net"];
  const ticks = niceTicks(Math.min(0, ...points.map((p) => p.net)), Math.max(...points.map((p) => Math.max(p.assets, p.liabilities))));
  const min = ticks[0];
  const max = ticks[ticks.length - 1];
  const height = 180;
  const gutter = hidden ? 8 : 44;
  const y = (v) => height - 8 - ((v - min) / (max - min)) * (height - 16);
  const xIn = (width) => (i) => gutter + (i / Math.max(1, points.length - 1)) * (width - gutter - 8);
  const [width, setWidth] = useState(0);
  const x = xIn(width);
  const step = labelStep(points.length, points.length <= 7 ? 7 : 5);

  return (
    <View style={s.card}>
      <Text style={s.quiet}>{`Net worth · ${point.title}`}</Text>
      <Text style={s.figure} numberOfLines={1} adjustsFontSizeToFit>
        {money(point.net)}
      </Text>
      {!!before && (
        <Text style={s.quiet}>
          {change ? <Text style={[s.worthChange, { color: change > 0 ? c.success : c.error }]}>{`${change > 0 ? "▲" : "▼"} ${money(Math.abs(change))}`}</Text> : "No change"}
          {` from ${before.title === "Yesterday" ? "yesterday" : before.title === "Last week" ? "last week" : before.title}`}
        </Text>
      )}
      {points.length > 1 ? (
        <>
          <View style={s.worthPlot} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
            <Plot
              height={height}
              onTouch={(t) => pick(Math.min(points.length - 1, Math.max(0, Math.round(((t * width - gutter) / Math.max(1, width - gutter - 8)) * (points.length - 1)))))}
              label={`Net worth, assets and liabilities by ${unit}. ${point.title}: net worth ${money(point.net)}, assets ${money(point.assets)}, liabilities ${money(point.liabilities)}`}
            >
              {(w) => {
                const px = xIn(w);
                const path = (key) => points.map((p, i) => ({ x: px(i), y: y(p[key]) }));
                return (
                  <>
                    <Defs>
                      <LinearGradient id="worthFill" x1="0" y1="0" x2="0" y2="1">
                        <Stop offset="0" stopColor={colors.net} stopOpacity={0.24} />
                        <Stop offset="1" stopColor={colors.net} stopOpacity={0.02} />
                      </LinearGradient>
                    </Defs>
                    {ticks.map((v) => (
                      <Line key={v} x1={gutter} x2={w} y1={y(v)} y2={y(v)} stroke={v === 0 ? c.muted : c.outline} strokeWidth={v === 0 ? 1 : StyleSheet.hairlineWidth} />
                    ))}
                    <Path d={areaPath(path("net"), y(0))} fill="url(#worthFill)" />
                    <Line x1={px(index)} x2={px(index)} y1={8} y2={height - 8} stroke={c.onSurfaceVariant} strokeWidth={1} opacity={0.4} />
                    {lines.map((key) => (
                      <Path key={key} d={linePath(path(key))} stroke={colors[key]} strokeWidth={key === "net" ? 3 : 2} strokeLinejoin="round" strokeLinecap="round" fill="none" />
                    ))}
                    {lines.map((key) => (
                      <Circle key={key} cx={px(index)} cy={y(point[key])} r={key === "net" ? 5.5 : 4.5} fill={colors[key]} stroke={c.surface} strokeWidth={2} />
                    ))}
                  </>
                );
              }}
            </Plot>
            {!hidden &&
              ticks.map((v) => (
                <Text key={v} style={[s.worthTick, { top: y(v) - 8 }]} numberOfLines={1} maxFontSizeMultiplier={1.1} pointerEvents="none">
                  {signedCompact(v)}
                </Text>
              ))}
          </View>
          <View style={s.names}>
            {width > 0 &&
              points.map((p, i) =>
                (points.length - 1 - i) % step === 0 ? (
                  <Text
                    key={p.key}
                    style={[s.small, s.name, i === index && { color: c.onSurface }, { left: Math.min(width - 48, Math.max(0, x(i) - 24)) }]}
                    numberOfLines={1}
                    maxFontSizeMultiplier={1.2}
                  >
                    {p.label}
                  </Text>
                ) : null,
              )}
          </View>
          {tiles ? (
            <View style={s.worthTiles}>
              <WorthTile s={s} label="Net worth" value={point.net} color={colors.net} money={money} />
              <WorthTile s={s} label="Assets" value={point.assets} color={colors.assets} money={money} />
              <WorthTile s={s} label="Liabilities" value={point.liabilities} color={colors.liabilities} money={money} />
            </View>
          ) : (
            owes && (
              <Key
                s={s}
                items={[
                  { label: "Net worth", color: colors.net, line: true },
                  { label: "Assets", color: colors.assets, line: true },
                  { label: "Liabilities", color: colors.liabilities, line: true },
                ]}
              />
            )
          )}
        </>
      ) : (
        <>
          <WorthBar s={s} label="Assets" value={point.assets} share={hidden ? 0 : point.assets / largest} color={colors.assets} money={money} />
          <WorthBar s={s} label="Liabilities" value={point.liabilities} share={hidden ? 0 : point.liabilities / largest} color={colors.liabilities} money={money} />
          <Text style={[s.small, s.ringFooter]}>{onlyNote || `Your trend line starts with the next ${unit}.`}</Text>
        </>
      )}
    </View>
  );
};

const Names = ({ s, buckets }) => {
  const [width, setWidth] = useState(0);
  const step = labelStep(buckets.length, 7);
  return (
    <View style={s.names} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 &&
        barSlots(buckets.length, width).map((b, i) =>
          i % step === 0 ? (
            <Text key={buckets[i].key} style={[s.small, s.name, { left: Math.min(width - 48, Math.max(0, b.center - 24)) }]} numberOfLines={1}>
              {buckets[i].label}
            </Text>
          ) : null,
        )}
    </View>
  );
};

export const SpendingBars = ({ buckets, unit, money, symbol, hidden, theme }) => {
  const c = theme.colors;
  const s = getStyles(theme);
  const [picked, setPicked] = useState(null);
  const top = buckets.reduce((best, b, i) => (b.expense > buckets[best].expense ? i : best), 0);
  const at = Math.min(picked ?? top, buckets.length - 1);
  const average = buckets.reduce((n, b) => n + b.expense, 0) / buckets.length;
  const max = niceMax(buckets[top].expense);
  const base = HEIGHT - 2;

  return (
    <View style={s.card}>
      <Text style={s.quiet}>{picked === null ? `Highest: ${buckets[at].title}` : buckets[at].title}</Text>
      <Text style={s.figure}>{money(buckets[at].expense)}</Text>
      <Text style={s.quiet}>{`${money(average)} a ${unit} on average`}</Text>
      <Scale s={s} max={max} symbol={symbol} hidden={hidden} />
      <Plot onTouch={(t) => setPicked(Math.floor(t * buckets.length))} label={`Spending by ${unit}. Highest ${buckets[top].title}, ${money(buckets[top].expense)}. Average ${money(average)}`}>
        {(width) => {
          const y = base - (average / max) * (base - 8);
          return (
            <>
              <Grid width={width} height={base} color={c.outline} />
              <Line x1={0} x2={width} y1={base} y2={base} stroke={c.outline} strokeWidth={1} />
              {barSlots(buckets.length, width).map((b, i) => (
                <Path key={buckets[i].key} d={barPath(b.x, b.width, base, (buckets[i].expense / max) * (base - 8))} fill={i === at ? c.primary : c.neutral[400]} />
              ))}
              <Line x1={0} x2={width} y1={y} y2={y} stroke={c.onSurfaceVariant} strokeWidth={1.5} />
            </>
          );
        }}
      </Plot>
      <Names s={s} buckets={buckets} />
      <Key s={s} items={[{ label: `Average ${unit}`, color: c.onSurfaceVariant, line: true }]} />
    </View>
  );
};

export const WeekBars = ({ days, money, hidden, theme }) => {
  const c = theme.colors;
  const s = getStyles(theme);
  const [picked, setPicked] = useState(null);
  const [width, setWidth] = useState(0);
  const week = days.slice(-7);
  const sum = (list) => list.reduce((total, d) => total + d.expense, 0);
  const total = sum(week);
  const before = sum(days.slice(0, -7));
  const change = Math.round((total - before) * 100) / 100;
  const at = picked ?? week.length - 1;
  const highest = Math.max(...week.map((d) => d.expense)) || 1;
  const base = HEIGHT - 2;
  const heightOf = (v) => (v > 0 ? Math.max(4, (v / highest) * (base - 24)) : 0);
  const compared = before > 0 ? (change ? `${money(Math.abs(change))} ${change > 0 ? "more" : "less"} than the 7 days before` : "Same as the 7 days before") : `${money(total / 7)} a day on average`;

  return (
    <View style={s.card}>
      <Text style={s.quiet}>{picked === null ? "Spent in the last 7 days" : week[at].title}</Text>
      <Text style={s.figure} numberOfLines={1} adjustsFontSizeToFit>
        {money(picked === null ? total : week[at].expense)}
      </Text>
      <Text style={s.quiet}>{picked === null ? compared : `${money(total)} in the last 7 days`}</Text>
      <View style={s.worthPlot} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        <Plot
          onTouch={(t) => setPicked(Math.floor(t * week.length))}
          label={`Spending by day. ${week.map((d) => `${d.title} ${money(d.expense)}`).join(", ")}`}
        >
          {(w) => (
            <>
              {barSlots(week.length, w).map((b, i) => (
                <Path key={week[i].key} d={barPath(b.x, b.width, base, heightOf(week[i].expense))} fill={i === at ? c.primary : c.neutral[400]} />
              ))}
              <Line x1={0} x2={w} y1={base} y2={base} stroke={c.outline} strokeWidth={1} />
            </>
          )}
        </Plot>
        {!hidden &&
          width > 0 &&
          barSlots(week.length, width).map((b, i) => (
            <Text
              key={week[i].key}
              style={[s.weekValue, { width: width / 7, left: (width / 7) * i, top: base - heightOf(week[i].expense) - 20 }, i === at && { color: c.onSurface }]}
              numberOfLines={1}
              maxFontSizeMultiplier={1.1}
              pointerEvents="none"
            >
              {compactNumber(week[i].expense)}
            </Text>
          ))}
      </View>
      <View style={s.weekNames}>
        {week.map((d, i) => (
          <Text key={d.key} style={[s.small, s.weekName, i === at && s.weekNameOn]} numberOfLines={1} maxFontSizeMultiplier={1.2}>
            {i === week.length - 1 ? "Today" : d.label}
          </Text>
        ))}
      </View>
    </View>
  );
};

export const KeptBars = ({ buckets, money, theme }) => {
  const c = theme.colors;
  const s = getStyles(theme);
  const [picked, setPicked] = useState(null);
  const nets = buckets.map((b) => b.income - b.expense);
  const at = Math.min(picked ?? buckets.length - 1, buckets.length - 1);
  const high = Math.max(0, ...nets);
  const low = Math.max(0, ...nets.map((v) => -v));
  const room = HEIGHT - 8;
  const scale = room / (high + low || 1);
  const base = 4 + high * scale;
  const b = buckets[at];

  return (
    <View style={s.card}>
      <Text style={s.quiet}>{b.title}</Text>
      <Text style={s.figure}>{`${nets[at] < 0 ? "Overspent" : "Kept"} ${money(Math.abs(nets[at]))}`}</Text>
      <Text style={s.quiet}>{`In ${money(b.income)} · Out ${money(b.expense)}`}</Text>
      <View style={s.gap} />
      <Plot onTouch={(t) => setPicked(Math.floor(t * buckets.length))} label={`Income less spending. ${b.title}: ${nets[at] < 0 ? "overspent" : "kept"} ${money(Math.abs(nets[at]))}`}>
        {(width) => (
          <>
            {barSlots(buckets.length, width).map((slot, i) => (
              <G key={buckets[i].key} opacity={i === at ? 1 : 0.55}>
                <Path d={barPath(slot.x, slot.width, base, nets[i] * scale)} fill={nets[i] < 0 ? c.expense : c.primary} />
              </G>
            ))}
            <Line x1={0} x2={width} y1={base} y2={base} stroke={c.muted} strokeWidth={1} />
          </>
        )}
      </Plot>
      <Names s={s} buckets={buckets} />
      <Key
        s={s}
        items={[
          { label: "Kept, above the line", color: c.primary },
          { label: "Overspent, below it", color: c.expense },
        ]}
      />
    </View>
  );
};

export const FlowBars = ({ buckets, at, onPick, unit, money, symbol, hidden, theme }) => {
  const c = theme.colors;
  const s = getStyles(theme);
  const palette = SLICE_COLORS[theme.isDark ? "dark" : "light"];
  const colors = { income: palette[3], expense: palette[4] };
  const b = buckets[at];
  const left = Math.round((b.income - b.expense) * 100) / 100;
  const max = niceMax(buckets.reduce((most, x) => Math.max(most, x.income, x.expense), 0));
  const base = HEIGHT - 2;

  return (
    <View style={s.card}>
      <Text style={s.quiet}>{b.title}</Text>
      <Text style={s.figure} numberOfLines={1} adjustsFontSizeToFit>
        {left ? `${money(Math.abs(left))} ${left > 0 ? "kept" : "overspent"}` : "Nothing kept or overspent"}
      </Text>
      <Text style={s.quiet}>{`In ${money(b.income)} · Out ${money(b.expense)}`}</Text>
      <Scale s={s} max={max} symbol={symbol} hidden={hidden} />
      <Plot onTouch={(t) => onPick(Math.floor(t * buckets.length))} label={`Money in and out by ${unit}. ${b.title}: in ${money(b.income)}, out ${money(b.expense)}`}>
        {(width) => {
          const slot = width / buckets.length;
          const bar = Math.max(1, Math.min(16, (slot * 0.72 - 2) / 2));
          return (
            <>
              <Grid width={width} height={base} color={c.outline} />
              {buckets.map((x, i) => {
                const center = slot * (i + 0.5);
                return (
                  <G key={x.key} opacity={i === at ? 1 : 0.5}>
                    <Path d={barPath(center - bar - 1, bar, base, (x.income / max) * (base - 8))} fill={colors.income} />
                    <Path d={barPath(center + 1, bar, base, (x.expense / max) * (base - 8))} fill={colors.expense} />
                  </G>
                );
              })}
              <Line x1={0} x2={width} y1={base} y2={base} stroke={c.muted} strokeWidth={1} />
            </>
          );
        }}
      </Plot>
      <Names s={s} buckets={buckets} />
      <Key
        s={s}
        items={[
          { label: "Money in", color: colors.income },
          { label: "Money out", color: colors.expense },
        ]}
      />
    </View>
  );
};

const RING = 112;

export const RingCard = ({ items, money, center, shares = true, footer, theme }) => {
  const c = theme.colors;
  const s = getStyles(theme);
  const [picked, setPicked] = useState(null);
  const colors = SLICE_COLORS[theme.isDark ? "dark" : "light"];
  const colorOf = (x, i) => x.color || colors[i] || c.neutral[400];
  const total = items.reduce((n, x) => n + x.value, 0);
  const drawn = items.filter((x) => x.value > 0).length;
  const paths = ringPaths(items.map((x) => x.value), { center: RING / 2, outer: RING / 2 - 1, inner: RING / 2 - 17 });
  const percent = (v) => {
    const p = total ? (v / total) * 100 : 0;
    return p > 0 && p < 1 ? "<1%" : `${Math.round(p)}%`;
  };
  const top = items.reduce((best, x) => (x.value > best.value ? x : best), items[0]);
  const shown = items.find((x) => x.key === picked);
  const middle = shown || !center ? { label: (shown || top).label, value: shares ? percent((shown || top).value) : "" } : center;
  const toggle = (key) => setPicked((cur) => (cur === key ? null : key));

  return (
    <View style={s.card}>
      <View style={s.ringRow}>
        <View style={s.ring}>
          <Svg width={RING} height={RING}>
            <Circle cx={RING / 2} cy={RING / 2} r={RING / 2 - 9} stroke={c.surfaceVariant} strokeWidth={16} fill="none" />
            {items.map((x, i) =>
              x.value > 0 ? (
                <Path
                  key={x.key}
                  d={paths[i]}
                  fill={colorOf(x, i)}
                  stroke={c.surface}
                  strokeWidth={drawn > 1 ? 2 : 0}
                  opacity={!shown || picked === x.key ? 1 : 0.3}
                  onPress={() => toggle(x.key)}
                />
              ) : null,
            )}
          </Svg>
          <View style={s.ringCenter} pointerEvents="none">
            {!!middle.value && <Text style={s.ringValue}>{middle.value}</Text>}
            <Text style={s.ringLabel} numberOfLines={1}>
              {middle.label}
            </Text>
          </View>
        </View>
        <View style={s.slices}>
          {items.map((x, i) => (
            <Pressable
              key={x.key}
              style={[s.slice, i > 0 && s.sliceNext]}
              onPress={() => toggle(x.key)}
              accessibilityRole="button"
              accessibilityState={{ selected: picked === x.key }}
              accessibilityLabel={[x.label, money(x.value), shares && percent(x.value), x.detail].filter(Boolean).join(", ")}
            >
              <View style={[s.keyDot, s.sliceDot, { backgroundColor: colorOf(x, i) }]} />
              <View style={s.sliceText}>
                <View style={s.sliceHead}>
                  <Text style={[s.sliceName, picked === x.key && s.sliceOn]} numberOfLines={1}>
                    {x.label}
                  </Text>
                  {shares && <Text style={s.sliceShare}>{percent(x.value)}</Text>}
                </View>
                <Text style={s.sliceValue} numberOfLines={1} adjustsFontSizeToFit>
                  {money(x.value)}
                </Text>
                {!!x.detail && <Text style={s.small}>{x.detail}</Text>}
              </View>
            </Pressable>
          ))}
        </View>
      </View>
      {!!footer && <Text style={[s.small, s.ringFooter]}>{footer}</Text>}
    </View>
  );
};

export const SidewaysBars = ({ items, money, symbol, hidden, theme }) => {
  const c = theme.colors;
  const s = getStyles(theme);
  const max = niceMax(Math.max(...items.map((x) => x.value)));
  return (
    <View style={s.card}>
      <View>
        <View style={s.sideGrid} pointerEvents="none">
          {[0, 1, 2].map((i) => (
            <View key={i} style={[s.sideLine, i === 0 && { backgroundColor: c.muted }]} />
          ))}
        </View>
        {items.map((x) => (
          <View key={x.key} style={s.sideRow} accessible accessibilityLabel={[x.label, money(x.value), x.detail].filter(Boolean).join(", ")}>
            <View style={s.sideHead}>
              <Text style={s.sideName} numberOfLines={1}>
                {x.label}
              </Text>
              <Text style={s.sideValue}>{money(x.value)}</Text>
            </View>
            <View style={[s.sideBar, { width: `${x.value > 0 ? Math.max(1, (x.value / max) * 100) : 0}%` }]} />
            {!!x.detail && <Text style={[s.small, s.sideDetail]}>{x.detail}</Text>}
          </View>
        ))}
      </View>
      {!hidden && (
        <View style={s.ends}>
          {[0, max / 2, max].map((v) => (
            <Text key={v} style={s.sideTick}>
              {v ? `${symbol} ${compactNumber(v)}` : "0"}
            </Text>
          ))}
        </View>
      )}
    </View>
  );
};

const ART = {
  daily: (c) => (
    <G stroke={c} strokeOpacity={0.24} strokeWidth={1.6} strokeLinecap="round" fill="none">
      <Circle cx={128} cy={66} r={13} fill={c} fillOpacity={0.1} />
      <Path d="M128 44 V38 M106 66 H100 M112.5 50.5 L108 46 M143.5 50.5 L148 46" />
    </G>
  ),
  typical: (c) => (
    <G stroke={c} strokeOpacity={0.24} strokeWidth={1.6} strokeLinejoin="round" strokeLinecap="round" fill="none">
      <Path d="M108 52 H144 L148 84 H104 Z" fill={c} fillOpacity={0.09} />
      <Path d="M117 58 V50 C117 38 135 38 135 50 V58" />
    </G>
  ),
  quiet: (c) => (
    <G stroke={c} strokeOpacity={0.24} strokeWidth={1.6} strokeLinecap="round" fill="none">
      <Path d="M108 78 C104 54 122 42 150 42 C150 68 136 82 108 78 Z" fill={c} fillOpacity={0.09} />
      <Path d="M102 86 C114 70 126 60 138 54" />
    </G>
  ),
};

export const StatCard = ({ kind, label, value, share, theme }) => {
  const c = theme.colors;
  const s = getStyles(theme);
  const over = share < 0;
  return (
    <View style={s.stat} accessible accessibilityLabel={`${label}: ${value}`}>
      <Svg style={StyleSheet.absoluteFill} viewBox="0 0 156 92" preserveAspectRatio="xMaxYMax slice" pointerEvents="none">
        {kind === "kept" ? (
          <G rotation={-90} origin="126, 64">
            <Circle cx={126} cy={64} r={18} stroke={over ? c.expense : c.primary} strokeOpacity={0.14} strokeWidth={6} fill="none" />
            <Circle
              cx={126}
              cy={64}
              r={18}
              stroke={over ? c.expense : c.primary}
              strokeOpacity={0.6}
              strokeWidth={6}
              strokeDasharray={`${Math.min(1, Math.abs(share || 0)) * 113.1} 113.1`}
              fill="none"
            />
          </G>
        ) : (
          ART[kind](c.primary)
        )}
      </Svg>
      <Text style={s.statLabel}>{label}</Text>
      <Text style={s.statValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
    </View>
  );
};

const cache = new WeakMap();
const getStyles = (theme) => {
  if (!cache.has(theme)) cache.set(theme, makeStyles(theme));
  return cache.get(theme);
};
const makeStyles = (theme) => {
  const c = theme.colors;
  const surface = { borderRadius: 16, backgroundColor: c.surface, borderWidth: theme.isDark ? StyleSheet.hairlineWidth : 0, borderColor: c.outline };
  return StyleSheet.create({
    card: { ...surface, marginHorizontal: 20, padding: 16 },
    quiet: { fontFamily: type.ui, fontSize: 13, lineHeight: 18, color: c.onSurfaceVariant },
    figure: { fontFamily: type.uiSemiBold, fontSize: 20, lineHeight: 28, color: c.onSurface },
    small: { fontFamily: type.ui, fontSize: 12, lineHeight: 16, color: c.onSurfaceVariant },
    scale: { fontFamily: type.mono, fontSize: 11, lineHeight: 14, color: c.onSurfaceVariant, marginTop: 12 },
    gap: { height: 12 },
    ends: { flexDirection: "row", justifyContent: "space-between", marginTop: 6 },
    names: { height: 16, marginTop: 6 },
    name: { position: "absolute", width: 48, textAlign: "center" },
    keys: { flexDirection: "row", flexWrap: "wrap", columnGap: 16, rowGap: 4, marginTop: 12 },
    keyItem: { flexDirection: "row", alignItems: "center", gap: 6 },
    keyDot: { width: 10, height: 10, borderRadius: 3 },
    keyLine: { width: 14, height: 3, borderRadius: 2 },
    ringRow: { flexDirection: "row", alignItems: "center", gap: 20 },
    ring: { width: RING, height: RING },
    ringCenter: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center", paddingHorizontal: 22 },
    ringValue: { fontFamily: type.uiSemiBold, fontSize: 18, lineHeight: 22, color: c.onSurface },
    ringLabel: { fontFamily: type.ui, fontSize: 11, lineHeight: 14, color: c.onSurfaceVariant },
    ringFooter: { marginTop: 14 },
    worthChange: { fontFamily: type.uiSemiBold },
    worthPlot: { marginTop: 12 },
    weekValue: { position: "absolute", fontFamily: type.mono, fontSize: 11, lineHeight: 16, textAlign: "center", color: c.onSurfaceVariant },
    weekNames: { flexDirection: "row", marginTop: 8 },
    weekName: { flex: 1, textAlign: "center" },
    weekNameOn: { fontFamily: type.uiMedium, color: c.onSurface },
    worthTick: { position: "absolute", left: 0, width: 40, fontFamily: type.mono, fontSize: 11, lineHeight: 16, color: c.onSurfaceVariant },
    worthTiles: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 14 },
    worthTile: { flexGrow: 1, flexBasis: 92, minWidth: 0, gap: 4, padding: 10, borderRadius: 12, backgroundColor: c.surfaceVariant },
    worthValue: { fontFamily: type.uiSemiBold, fontSize: 14, lineHeight: 20, color: c.onSurface, fontVariant: ["tabular-nums"] },
    worthBar: { marginTop: 14, gap: 6 },
    worthBarHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12 },
    worthTrack: { height: 10, borderRadius: 5, overflow: "hidden", backgroundColor: c.surfaceVariant },
    worthFill: { height: 10, borderRadius: 5 },
    slices: { flex: 1, minWidth: 0 },
    slice: { flexDirection: "row", gap: 10, paddingVertical: 8 },
    sliceNext: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.outline },
    sliceDot: { marginTop: 4 },
    sliceText: { flex: 1, minWidth: 0 },
    sliceHead: { flexDirection: "row", alignItems: "center", gap: 8 },
    sliceName: { flex: 1, minWidth: 0, fontFamily: type.ui, fontSize: 13, lineHeight: 18, color: c.onSurfaceVariant },
    sliceOn: { fontFamily: type.uiMedium, color: c.onSurface },
    sliceShare: { fontFamily: type.mono, fontSize: 12, lineHeight: 18, color: c.onSurfaceVariant },
    sliceValue: { fontFamily: type.uiSemiBold, fontSize: 15, lineHeight: 21, color: c.onSurface },
    sideGrid: { ...StyleSheet.absoluteFill, flexDirection: "row", justifyContent: "space-between" },
    sideLine: { width: 1, backgroundColor: c.outline },
    sideRow: { paddingVertical: 10 },
    sideHead: { flexDirection: "row", justifyContent: "space-between", gap: 12, marginLeft: 8, marginBottom: 6, backgroundColor: c.surface },
    sideName: { flexShrink: 1, fontFamily: type.uiMedium, fontSize: 14, lineHeight: 20, color: c.onSurface },
    sideValue: { fontFamily: type.mono, fontSize: 13, lineHeight: 20, color: c.onSurface },
    sideBar: { height: 20, borderTopRightRadius: 4, borderBottomRightRadius: 4, backgroundColor: c.primary },
    sideDetail: { alignSelf: "flex-start", marginLeft: 8, marginTop: 6, paddingRight: 6, backgroundColor: c.surface },
    sideTick: { fontFamily: type.mono, fontSize: 11, lineHeight: 14, color: c.onSurfaceVariant },
    stat: { ...surface, width: "48.5%", minHeight: 92, padding: 14, overflow: "hidden" },
    statLabel: { fontFamily: type.ui, fontSize: 12, lineHeight: 16, color: c.onSurfaceVariant },
    statValue: { fontFamily: type.uiSemiBold, fontSize: 18, lineHeight: 26, color: c.onSurface, marginTop: 4 },
  });
};
