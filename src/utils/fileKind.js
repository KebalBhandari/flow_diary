const SQLITE_HEADER = "SQLite format 3\0";
const ascii = (bytes, n) => String.fromCharCode(...bytes.subarray(0, n));
const CHUNK = 8192;

const wideOrder = (bytes) => {
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return "big";
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return "little";
  return null;
};

export const decodeText = (bytes) => {
  const order = wideOrder(bytes);
  if (!order) return new TextDecoder("utf-8").decode(bytes);
  const high = order === "big" ? 0 : 1;
  let out = "";
  for (let start = 2; start + 1 < bytes.length; start += CHUNK * 2) {
    const units = [];
    for (let i = start; i + 1 < bytes.length && i < start + CHUNK * 2; i += 2) units.push((bytes[i + high] << 8) | bytes[i + 1 - high]);
    out += String.fromCharCode(...units);
  }
  return out;
};

export const kindOf = (bytes) => {
  if (ascii(bytes, SQLITE_HEADER.length) === SQLITE_HEADER) return "database";
  if (ascii(bytes, 4) === "PK\x03\x04") return "archive";
  if (ascii(bytes, 5) === "%PDF-") return "pdf";
  if (ascii(bytes, 4) === "\x89PNG" || ascii(bytes, 3) === "\xFF\xD8\xFF") return "image";
  const start = decodeText(bytes.subarray(0, 64)).replace(/^\uFEFF/, "").trimStart();
  return start[0] === "{" ? "json" : "text";
};
