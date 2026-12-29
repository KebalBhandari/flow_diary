import { parseAmount } from "./csvFormat";
import { joinText, text } from "./importKit";

const PROVIDERS = [
  { name: "eSewa", mark: /\besewa\b/i },
  { name: "Khalti", mark: /\bkhalti\b/i },
  { name: "Rastriya Banijya Bank", mark: /rastriya banijya|\brbb\b/i },
];

// In order of preference.
const LABELS = {
  total: ["total amount", "total paid", "paid amount"],
  amount: ["txn amount", "transaction amount", "amount"],
  charge: ["charge", "service charge", "charge amount"],
  date: ["transaction date", "date/time", "date & time", "date"],
  status: ["status", "transaction state", "transaction status"],
  reference: ["reference code", "transaction code", "transaction id", "reference id"],
  sender: ["sender's name", "sender name", "initiator name"],
  receiver: ["receiver's name", "receiver name", "merchant name"],
  service: ["service name"],
  remarks: ["remarks"],
  purpose: ["purpose"],
};
const ALL_LABELS = Object.values(LABELS).flat();
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const DONE = /^(success|successful|complete|completed)$/i;
const DAY_MS = 86400000;

const plain = (s) => s.toLowerCase().replace(/[’`]/g, "'").replace(/\s+/g, " ").trim();
// Characters that text recognition mixes up.
const fold = (s) => plain(s).replace(/[l1|]/g, "i").replace(/0/g, "o");
const middle = (line) => line.y + line.height / 2;

const straighten = (lines) => {
  const angles = lines.map((l) => l.angle || 0).sort((a, b) => a - b);
  const tilt = ((angles[Math.floor(angles.length / 2)] || 0) * Math.PI) / 180;
  if (Math.abs(tilt) > Math.PI / 6) return lines;
  return lines.map((l) => ({ ...l, y: l.y + l.height / 2 - (l.x + l.width / 2) * Math.tan(tilt) - l.height / 2 }));
};

const afterLabel = (line, label) => {
  if (!fold(line.text).startsWith(fold(label))) return null;
  const rest = line.text.replace(/\s+/g, " ").trim().slice(label.length);
  const match = rest.match(/^\s*(?:\((?:npr|rs\.?)\))?\s*(?:$|[:.]\s*(.*)$|\s(.*)$)/i);
  return match ? (match[1] ?? match[2] ?? "").trim() : null;
};

const isLabel = (line) => ALL_LABELS.some((label) => afterLabel(line, label) === "");

const valueOf = (lines, label) => {
  const found = [];
  for (const line of lines) {
    const inline = afterLabel(line, label);
    if (inline) found.push(inline);
    if (inline !== "") continue;
    const beside = lines
      .filter((o) => o !== line && o.x > line.x + line.width / 2 && Math.abs(middle(o) - middle(line)) < Math.max(o.height, line.height) * 0.7)
      .sort((a, b) => a.x - b.x)
      .find((o) => text(o.text).replace(/^[:.\s]+/, ""));
    if (beside && !isLabel(beside)) found.push(text(beside.text).replace(/^[:.\s]+/, ""));
  }
  return found;
};

const readMoney = (value) => {
  const digits = value.replace(/^(npr|rs)\.?\s*/i, "");
  if (!/^\d[\d,]*(\.\d{1,2})?$/.test(digits)) return null;
  const amount = parseAmount(digits);
  return amount >= 0 ? amount : null;
};

const readDate = (value, now) => {
  const iso = value.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/);
  const dayFirst = value.match(/\b(\d{1,2})\s*([a-z]{3})[a-z]*\.?,?\s*(\d{4})\b/i);
  const monthFirst = value.match(/\b([a-z]{3})[a-z]*\.?\s*(\d{1,2}),?\s*(\d{4})\b/i);
  const [y, m, d] = iso
    ? [+iso[1], +iso[2] - 1, +iso[3]]
    : dayFirst
      ? [+dayFirst[3], MONTHS.indexOf(dayFirst[2].toLowerCase()), +dayFirst[1]]
      : monthFirst
        ? [+monthFirst[3], MONTHS.indexOf(monthFirst[1].toLowerCase()), +monthFirst[2]]
        : [];
  if (!(m >= 0)) return null;

  const time = value.match(/\b(\d{1,2}):(\d{2})(?::\d{2})?\s*([ap])?\.?m?\b/i) || value.match(/\b(\d{1,2})(\d{2})\s*([ap])m\b/i);
  let hours = time ? +time[1] : 12;
  const minutes = time ? +time[2] : 0;
  if (time?.[3]) hours = (hours % 12) + (time[3].toLowerCase() === "p" ? 12 : 0);
  const date = new Date(y, m, d, hours, minutes);
  if (y < 2000 || date.getMonth() !== m || date.getDate() !== d || hours > 23 || minutes > 59) return null;
  return date - now > DAY_MS ? null : { date, timed: !!time };
};

const words = (name) => plain(name || "").split(/[^\p{L}]+/u).filter((w) => w.length > 1);

const isSamePerson = (party, me) => {
  const a = words(party);
  const b = words(me);
  return !!a.length && !!b.length && (a.every((w) => b.includes(w)) || b.every((w) => a.includes(w)));
};

export const hasReference = (description, reference) => fold(description || "").includes(fold(reference));

export const readReceipt = (input, { myName, now = new Date() } = {}) => {
  const lines = straighten(input);
  const everything = lines.map((l) => l.text).join("\n");
  const all = (field) => LABELS[field].flatMap((label) => valueOf(lines, label));
  const first = (field) => text((all(field)[0] || "").replace(/\*+/g, " "));
  const money = (field) => all(field).map(readMoney).find((n) => n !== null) ?? null;

  const dates = all("date").map((v) => readDate(v, now)).filter(Boolean);
  const date = dates.find((d) => d.timed) || dates[0] || null;
  const amount = money("amount");
  const total = money("total");
  const charge = money("charge");
  const reference = first("reference").replace(/\s/g, "");
  if (amount === null && total === null && !(date && reference)) {
    throw new Error("No payment details were found. Choose a clear picture or PDF of one payment receipt.");
  }

  const status = first("status");
  const sender = first("sender");
  const receiver = first("receiver");
  const received = isSamePerson(receiver, myName) && !isSamePerson(sender, myName);
  const paid = total ?? (amount === null ? null : amount + (charge || 0));
  const counted = received ? (amount ?? total) : paid;
  const mismatch = amount !== null && total !== null && Math.abs(amount + (charge || 0) - total) > 0.005;

  return {
    provider: PROVIDERS.find((p) => p.mark.test(everything))?.name || null,
    type: received ? "income" : "expense",
    currency: "NPR",
    amount: counted && !mismatch ? String(Number(counted.toFixed(2))) : "",
    date: date?.date.toISOString() || null,
    reference,
    description: joinText(first("remarks") || first("purpose"), received ? sender : receiver || first("service"), reference),
    unfinished: status && !DONE.test(status) ? status : null,
  };
};
