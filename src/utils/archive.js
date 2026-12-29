import { unzipSync } from "fflate";

const MAX_FILES = 50;
const MAX_UNPACKED_BYTES = 100 * 1024 * 1024;

export const unpack = (bytes) => {
  let files = 0;
  let total = 0;
  const limit = (entry) => {
    files += 1;
    total += Math.max(entry.originalSize, entry.size);
    if (files > MAX_FILES || total > MAX_UNPACKED_BYTES) throw new Error("This file is too large once unpacked.");
    return entry.originalSize > 0;
  };
  let entries;
  try {
    entries = unzipSync(bytes, { filter: limit });
  } catch (error) {
    if (files > MAX_FILES || total > MAX_UNPACKED_BYTES) throw error;
    throw new Error("This file is damaged and cannot be unpacked.");
  }
  return Object.values(entries);
};
