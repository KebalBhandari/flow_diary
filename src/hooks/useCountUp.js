import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo } from "react-native";

const easeOut = (p) => 1 - Math.pow(1 - p, 5);

export const useCountUp = (target, duration = 900) => {
  const end = Number.isFinite(target) ? target : 0;
  const [value, setValue] = useState(end);
  const current = useRef(end);
  const frame = useRef(null);

  useEffect(() => {
    let cancelled = false;
    const start = current.current;
    if (Math.abs(start - end) < 0.005) return;

    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (cancelled) return;
      if (reduce) {
        current.current = end;
        setValue(end);
        return;
      }
      const t0 = Date.now();
      let lastCents = Math.round(start * 100);
      const tick = () => {
        if (cancelled) return;
        const p = Math.min(1, (Date.now() - t0) / duration);
        const v = p >= 1 ? end : start + (end - start) * easeOut(p);
        current.current = v;
        const cents = Math.round(v * 100);
        if (cents !== lastCents || p >= 1) {
          lastCents = cents;
          setValue(p >= 1 ? end : cents / 100);
        }
        if (p < 1) frame.current = requestAnimationFrame(tick);
      };
      frame.current = requestAnimationFrame(tick);
    });

    return () => {
      cancelled = true;
      if (frame.current) cancelAnimationFrame(frame.current);
    };
  }, [end, duration]);

  return value;
};

export default useCountUp;
