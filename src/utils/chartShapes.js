const n = (v) => Math.round(v * 100) / 100;

export const SLICE_COLORS = {
  light: ["#2F7D4F", "#8A5FB0", "#B97F16", "#2A7DB5", "#C04A2E"],
  dark: ["#4FA06C", "#A07BC6", "#C08A2E", "#3F92CC", "#D2694C"],
};

export const linePoints = (values, { width, height, max, top = 8 }) =>
  values.map((v, i) => ({
    x: n(values.length > 1 ? (i / (values.length - 1)) * width : width),
    y: n(height - (v / (max || 1)) * (height - top)),
  }));

export const linePath = (points) => points.map((p, i) => `${i ? "L" : "M"}${p.x} ${p.y}`).join(" ");

export const areaPath = (points, height) =>
  points.length ? `${linePath(points)} L${points[points.length - 1].x} ${height} L${points[0].x} ${height} Z` : "";

export const barPath = (x, width, base, size) => {
  const h = Math.abs(size);
  if (h < 0.5) return "";
  const r = Math.min(4, width / 2, h);
  const dir = size > 0 ? -1 : 1;
  const tip = base + dir * h;
  const sweep = size > 0 ? 1 : 0;
  return `M${n(x)} ${n(base)} V${n(tip - dir * r)} A${n(r)} ${n(r)} 0 0 ${sweep} ${n(x + r)} ${n(tip)} H${n(x + width - r)} A${n(r)} ${n(r)} 0 0 ${sweep} ${n(x + width)} ${n(tip - dir * r)} V${n(base)} Z`;
};

export const barSlots = (count, width) => {
  const slot = width / Math.max(1, count);
  const bar = Math.max(1.5, Math.min(24, slot - Math.max(2, slot * 0.3)));
  return Array.from({ length: count }, (_, i) => ({ x: slot * i + (slot - bar) / 2, center: slot * i + slot / 2, width: bar }));
};

export const ringPaths = (values, { center, outer, inner }) => {
  const total = values.reduce((a, b) => a + b, 0) || 1;
  const at = (turn, r) => `${n(center + r * Math.sin(turn * 2 * Math.PI))} ${n(center - r * Math.cos(turn * 2 * Math.PI))}`;
  let from = 0;
  return values.map((v) => {
    const share = Math.min(v / total, 0.9999);
    const to = from + share;
    const large = share > 0.5 ? 1 : 0;
    const d = `M${at(from, outer)} A${outer} ${outer} 0 ${large} 1 ${at(to, outer)} L${at(to, inner)} A${inner} ${inner} 0 ${large} 0 ${at(from, inner)} Z`;
    from += v / total;
    return d;
  });
};

export const niceMax = (value) => {
  if (!(value > 0)) return 1;
  const power = 10 ** Math.floor(Math.log10(value));
  return [1, 2, 2.5, 5, 10].find((m) => m * power >= value * 0.9999) * power;
};

export const niceTicks = (low, high, parts = 3) => {
  const span = high - low > 0 ? high - low : 1;
  const power = 10 ** Math.floor(Math.log10(span / parts));
  const step = [1, 2, 2.5, 5, 10].find((m) => m * power >= (span / parts) * 0.9999) * power;
  const first = Math.floor(low / step + 1e-9);
  const last = Math.max(first + 1, Math.ceil(high / step - 1e-9));
  return Array.from({ length: last - first + 1 }, (_, i) => n((first + i) * step));
};

export const compactNumber = (v) => {
  const [size, unit] = v >= 999.5e9 ? [1e12, "T"] : v >= 999.5e6 ? [1e9, "B"] : v >= 999.5e3 ? [1e6, "M"] : v >= 999.5 ? [1e3, "K"] : [1, ""];
  const x = v / size;
  return `${x >= 100 || Number.isInteger(x) ? Math.round(x) : x.toFixed(1).replace(/\.0$/, "")}${unit}`;
};

export const labelStep = (count, fits = 6) => Math.max(1, Math.ceil(count / fits));
