import { requireOptionalNativeModule } from "expo";
import { pbkdf2Async } from "@noble/hashes/pbkdf2.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, hexToBytes, utf8ToBytes } from "@noble/hashes/utils.js";

// modules/flow-security. Missing on iOS and in builds made before it was added.
const Native = requireOptionalNativeModule("FlowSecurity");

// JavaScript is far slower, so it uses fewer rounds. Each backup records how many it was made with.
export const KDF_ITERATIONS = Native ? 600000 : 50000;

export const pbkdf2Hex = async (password, saltHex, iterations) => {
  const bytes = utf8ToBytes(password);
  if (Native && bytes.length) return Native.pbkdf2(bytesToHex(bytes), saltHex, iterations);
  return bytesToHex(await pbkdf2Async(sha256, bytes, hexToBytes(saltHex), { c: iterations, dkLen: 32, asyncTick: 50 }));
};

export const setPreviewHidden = (hidden) => Native?.setPreviewHidden(hidden).catch(() => {});
