import { SLICE_COLORS, areaPath, barPath, barSlots, compactNumber, labelStep, linePath, linePoints, niceMax, ringPaths } from "./chartShapes";
import { compare, describeChange, donutSlices } from "./analytics";

const INK = "#161A17";
const SOFT = "#4E5550";
const RULE = "#DADDD7";
const GREY = "#A9AFA9";
const MOSS = "#3F6B4C";
const CLAY = "#B54A33";
const W = 640;
const H = 180;

// Names and descriptions are typed by people, so they never go in as markup.
export const escapeHtml = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);

const text = (x, y, value, anchor = "start") => `<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="11" fill="${SOFT}">${escapeHtml(value)}</text>`;
const rule = (y, color = RULE) => `<line x1="0" x2="${W}" y1="${y}" y2="${y}" stroke="${color}" stroke-width="1"/>`;
const svg = (height, body) => `<svg viewBox="0 0 ${W} ${height}" width="100%" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
const key = (items) => `<p class="key">${items.map(([color, label]) => `<span><i style="background:${color}"></i>${escapeHtml(label)}</span>`).join("")}</p>`;
const shortDay = (d) => d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
const fullDay = (d) => d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

const names = (items, y) => {
  const step = labelStep(items.length, 8);
  return barSlots(items.length, W)
    .map((b, i) => (i % step ? "" : text(Math.min(W - 18, Math.max(18, b.center)), y, items[i].label, "middle")))
    .join("");
};

const paceChart = (a, scale) => {
  const compared = a.pace[0].before !== null;
  const max = niceMax(Math.max(...a.pace.map((p) => Math.max(p.value, p.before || 0))));
  const box = { width: W, height: H, max, top: 20 };
  const line = linePoints(a.pace.map((p) => p.value), box);
  return (
    svg(
      H + 20,
      rule(20) + text(0, 14, scale(max)) + rule(H) +
        (compared ? `<path d="${linePath(linePoints(a.pace.map((p) => p.before), box))}" fill="none" stroke="${GREY}" stroke-width="2"/>` : "") +
        `<path d="${areaPath(line, H)}" fill="${MOSS}" fill-opacity="0.1"/><path d="${linePath(line)}" fill="none" stroke="${MOSS}" stroke-width="2" stroke-linejoin="round"/>` +
        text(0, H + 16, shortDay(a.pace[0].date)) + text(W, H + 16, shortDay(a.pace[a.pace.length - 1].date), "end"),
    ) + (compared ? key([[MOSS, "This period"], [GREY, "Period before"]]) : "")
  );
};

const columns = (items, scale, average) => {
  const max = niceMax(Math.max(...items.map((x) => x.value)));
  const y = H - (average / max) * (H - 20);
  return svg(
    H + 20,
    rule(20) + text(0, 14, scale(max)) + rule(H) +
      barSlots(items.length, W).map((b, i) => `<path d="${barPath(b.x, b.width, H, (items[i].value / max) * (H - 20))}" fill="${MOSS}"/>`).join("") +
      (average ? `<line x1="0" x2="${W}" y1="${y}" y2="${y}" stroke="${INK}" stroke-width="1.5"/>` : "") +
      names(items, H + 16),
  );
};

const keptChart = (buckets) => {
  const nets = buckets.map((b) => b.income - b.expense);
  const high = Math.max(0, ...nets);
  const scale = (H - 8) / (high + Math.max(0, ...nets.map((v) => -v)) || 1);
  const base = 4 + high * scale;
  return (
    svg(
      H + 20,
      barSlots(nets.length, W).map((b, i) => `<path d="${barPath(b.x, b.width, base, nets[i] * scale)}" fill="${nets[i] < 0 ? CLAY : MOSS}"/>`).join("") + rule(base, GREY) + names(buckets, H + 16),
    ) + key([[MOSS, "Kept, above the line"], [CLAY, "Overspent, below it"]])
  );
};

const donut = (slices, nameOf, money, total) => {
  const colorOf = (x, i) => (x.id === null || i >= SLICE_COLORS.light.length ? GREY : SLICE_COLORS.light[i]);
  const paths = ringPaths(slices.map((x) => x.value), { center: 90, outer: 88, inner: 58 });
  const ring = paths.map((d, i) => `<path d="${d}" fill="${colorOf(slices[i], i)}" stroke="#fff" stroke-width="${slices.length > 1 ? 2 : 0}"/>`).join("");
  return `<div class="donut"><svg viewBox="0 0 180 180" width="180" height="180" xmlns="http://www.w3.org/2000/svg">${ring}</svg>
<table>${slices.map((x, i) => `<tr><td><i style="background:${colorOf(x, i)}"></i>${escapeHtml(nameOf(x.id))}</td><td class="n">${percent(x.value, total)}</td><td class="n">${escapeHtml(money(x.value))}</td></tr>`).join("")}</table></div>`;
};

const percent = (v, total) => (total ? `${((v / total) * 100).toFixed(1)}%` : "0%");

const table = (heads, rows) =>
  `<table class="full"><thead><tr>${heads.map((h) => `<th${h.end ? ' class="n"' : ""}>${escapeHtml(h.label)}</th>`).join("")}</tr></thead><tbody>${rows
    .map((r) => `<tr>${r.map((v, i) => `<td${heads[i].end ? ' class="n"' : ""}>${escapeHtml(v)}</td>`).join("")}</tr>`)
    .join("")}</tbody></table>`;
const n = (label) => ({ label, end: true });
const t = (label) => ({ label });

const section = (title, body, note) => `<section><h2>${escapeHtml(title)}</h2>${note ? `<p class="note">${escapeHtml(note)}</p>` : ""}${body}</section>`;

export const buildAnalyticsReport = ({ a, period, currency, symbol, money, categoryName, accountName, insights, madeOn = new Date() }) => {
  const scale = (v) => `${symbol} ${compactNumber(v)}`;
  const change = describeChange(a.spent, a.spentBefore);
  const net = a.income - a.spent;
  const unit = { day: "Day", week: "Week", month: "Month", year: "Year" }[a.unit];
  const average = a.spent / Math.max(1, a.buckets.length);

  const tiles = [
    ["Spent", money(a.spent)],
    ["Received", money(a.income)],
    [net < 0 ? "Overspent" : "Kept", money(Math.abs(net))],
    ["A day on average", money(a.daily)],
    ["Typical purchase", money(a.typical)],
    ["Days without spending", `${a.quietDays} of ${a.dayCount}`],
  ];

  const parts = [
    `<div class="tiles">${tiles.map(([label, value]) => `<div><span>${escapeHtml(label)}</span><b>${escapeHtml(value)}</b></div>`).join("")}</div>`,
    change ? `<p>${escapeHtml(`Spending was ${compare(change)} the ${a.days} days before (${money(a.spentBefore)}).`)}</p>` : "",
    insights.length ? section("What stands out", `<ul>${insights.map((x) => `<li>${escapeHtml(x.text)}</li>`).join("")}</ul>`) : "",
    a.pace.length > 1 ? section("How spending added up", paceChart(a, scale)) : "",
    a.buckets.length > 1 ? section(`Spending by ${a.unit}`, columns(a.buckets.map((b) => ({ label: b.label, value: b.expense })), scale, average), `The line is the average: ${money(average)} a ${a.unit}.`) : "",
    a.income > 0 && (a.unit === "month" || a.unit === "year") && a.buckets.length > 1 ? section("What was left of your income", keptChart(a.buckets)) : "",
    section("Where the money went", donut(donutSlices(a.categories), (id) => (id === null ? "Everything else" : categoryName(id)), money, a.spent)),
    section(
      "All categories",
      table(
        [t("Category"), n("Times"), n("Share"), n("Spent"), ...(a.comparable ? [n("Period before")] : [])],
        a.categories.map((x) => [categoryName(x.id), x.count, percent(x.value, a.spent), money(x.value), ...(a.comparable ? [money(x.before)] : [])]),
      ),
    ),
    section("Average spending by weekday", columns(a.weekdays.map((w) => ({ label: w.label.slice(0, 3), value: w.value })), scale)),
    section("Time of day", table([t("Time"), t("Hours"), n("Times"), n("Spent")], a.times.map((x) => [x.label, x.hours, x.count, money(x.value)]))),
    section("Accounts paid from", table([t("Account"), n("Times"), n("Share"), n("Spent")], a.accounts.map((x) => [accountName(x.id), x.count, percent(x.value, a.spent), money(x.value)]))),
    a.repeats.length ? section("Bought most often", table([t("Description"), n("Times"), n("Spent")], a.repeats.slice(0, 15).map((r) => [r.name, r.count, money(r.value)]))) : "",
    section("Biggest purchases", table([t("Date"), t("Description"), t("Category"), n("Amount")], a.biggest.map(({ tx, at, value }) => [fullDay(at), tx.description || "", categoryName(tx.category), money(value)]))),
    section(`Money in and out by ${a.unit}`, table([t(unit), n("In"), n("Out"), n("Left")], a.buckets.map((b) => [b.title, money(b.income), money(b.expense), money(b.income - b.expense)]))),
  ];

  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Spending report</title><style>
@page { size: A4; margin: 16mm 14mm; }
* { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { margin: 0; font: 12px/1.5 "DM Sans", -apple-system, Roboto, "Helvetica Neue", sans-serif; color: ${INK}; background: #fff; }
header { border-bottom: 2px solid ${MOSS}; padding-bottom: 12px; margin-bottom: 16px; }
h1 { font-size: 24px; line-height: 1.25; margin: 0 0 4px; } h2 { font-size: 15px; margin: 0 0 8px; break-after: avoid; page-break-after: avoid; }
header p, .note, footer { color: ${SOFT}; margin: 0; } .note { margin-bottom: 8px; } p { margin: 12px 0; }
section { margin-top: 24px; } svg, .donut, .tiles, tr, li { break-inside: avoid; page-break-inside: avoid; } svg { display: block; } ul { margin: 0; padding-left: 18px; }
.tiles { font-size: 0; margin: 0 -4px; } .tiles div { display: inline-block; width: 33.33%; padding: 4px; vertical-align: top; }
.tiles span, .tiles b { display: block; background: #F1F4F0; padding: 0 12px; } .tiles span { font-size: 11px; color: ${SOFT}; padding-top: 10px; border-radius: 8px 8px 0 0; } .tiles b { font-size: 16px; padding-bottom: 10px; border-radius: 0 0 8px 8px; overflow-wrap: anywhere; }
table { border-collapse: collapse; } table.full { width: 100%; } thead { display: table-header-group; } th { text-align: left; font-weight: 600; color: ${SOFT}; }
th, td { padding: 6px 8px 6px 0; border-bottom: 1px solid ${RULE}; vertical-align: top; overflow-wrap: anywhere; } .n { text-align: right; padding-left: 12px; white-space: nowrap; font-variant-numeric: tabular-nums; }
i { display: inline-block; width: 10px; height: 10px; border-radius: 3px; margin-right: 8px; } .key { margin: 6px 0 0; color: ${SOFT}; } .key span { margin-right: 18px; }
.donut { display: -webkit-flex; display: flex; align-items: center; } .donut svg { flex: none; margin-right: 24px; } .donut table { flex: 1; }
footer { margin-top: 28px; font-size: 11px; }
</style></head><body><header><h1>Spending report</h1><p>${escapeHtml(period)}</p><p>${escapeHtml(`Flow Diary · amounts in ${currency} · made on ${fullDay(madeOn)}`)}</p></header>
${parts.join("\n")}
<footer>Transfers between accounts are not counted as spending. Other currencies are converted at the rates saved in the app when this report was made.</footer></body></html>`;
};
