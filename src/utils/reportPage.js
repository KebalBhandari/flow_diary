export const INK = "#161A17";
export const SOFT = "#4E5550";
export const RULE = "#DADDD7";
export const MOSS = "#3F6B4C";

// Names and descriptions are typed by people, so they never go in as markup.
export const escapeHtml = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);

export const fullDay = (d) => d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

export const n = (label) => ({ label, end: true });
export const t = (label) => ({ label });

export const table = (heads, rows) =>
  `<table class="full"><thead><tr>${heads.map((h) => `<th${h.end ? ' class="n"' : ""}>${escapeHtml(h.label)}</th>`).join("")}</tr></thead><tbody>${rows
    .map((r) => `<tr>${r.map((v, i) => `<td${heads[i].end ? ' class="n"' : ""}>${escapeHtml(v)}</td>`).join("")}</tr>`)
    .join("")}</tbody></table>`;

export const section = (title, body, note) => `<section><h2>${escapeHtml(title)}</h2>${note ? `<p class="note">${escapeHtml(note)}</p>` : ""}${body}</section>`;

export const reportPage = ({ title, period, about, body, footer }) =>
  `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(title)}</title><style>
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
</style></head><body><header><h1>${escapeHtml(title)}</h1><p>${escapeHtml(period)}</p><p>${escapeHtml(about)}</p></header>
${body}
<footer>${escapeHtml(footer)}</footer></body></html>`;
