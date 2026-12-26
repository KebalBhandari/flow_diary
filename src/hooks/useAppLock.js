import { useEffect, useRef } from "react";
import { AppState, Keyboard } from "react-native";
import useAuthStore from "../store/authStore";
import { setPreviewHidden } from "../services/nativeSecurity";

export const useAppLock = () => {
  const backgroundedAt = useRef(null);
  const lockEnabled = useAuthStore((st) => st.lockEnabled);

  useEffect(() => {
    setPreviewHidden(lockEnabled);
  }, [lockEnabled]);

  useEffect(() => {
    const lockNow = () => {
      Keyboard.dismiss();
      useAuthStore.getState().lock();
    };
    const sub = AppState.addEventListener("change", (next) => {
      const { lockEnabled, autoLockSeconds } = useAuthStore.getState();
      if (!lockEnabled) return;
      if (next === "background") {
        backgroundedAt.current = Date.now();
        if (autoLockSeconds === 0) lockNow();
      } else if (next === "active" && backgroundedAt.current) {
        const away = (Date.now() - backgroundedAt.current) / 1000;
        backgroundedAt.current = null;
        // Below zero: the clock was turned back while the app was away.
        if (away < 0 || away >= autoLockSeconds) lockNow();
      }
    });
    return () => sub.remove();
  }, []);
};
