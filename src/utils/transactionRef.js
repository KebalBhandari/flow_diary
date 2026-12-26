const initials = (name) => {
  const words = String(name || "")
    .replace(/[^A-Za-z\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return "";
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  const first = words[0];
  const rest = words.slice(1).map((w) => w[0]).join("");
  return (first.slice(0, 3 - Math.min(2, rest.length)) + rest).slice(0, 3).toUpperCase();
};

const pad = (n) => String(n).padStart(2, "0");

const shortCode = (id) => {
  let h = 0x811c9dc5;
  for (const ch of String(id || "")) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36).toUpperCase().padStart(4, "0").slice(-4);
};

export const transactionRef = (transaction, categoryName) => {
  if (!transaction?.id) return "";
  const prefix =
    transaction.type === "transfer"
      ? "TRF"
      : initials(categoryName) || (transaction.type === "income" ? "INC" : "EXP");
  const d = new Date(transaction.date);
  const when = isNaN(d.getTime())
    ? ""
    : `-${String(d.getFullYear()).slice(-2)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`;
  return `${prefix}${when}-${shortCode(transaction.id)}`;
};

export default transactionRef;
