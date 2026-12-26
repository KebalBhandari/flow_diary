import { useEffect } from "react";
import { AppState } from "react-native";
import useAutoBackup from "../store/autoBackupStore";
import { maybeRunAutoBackup } from "../services/autoBackupService";

export const useAutoBackupRunner = () => {
  useEffect(() => {
    let timer = null;
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (useAutoBackup.persist.hasHydrated()) maybeRunAutoBackup();
      }, 4000);
    };

    const unsubHydrate = useAutoBackup.persist.onFinishHydration(schedule);
    schedule();
    const sub = AppState.addEventListener("change", (next) => {
      if (next === "active") schedule();
    });

    return () => {
      clearTimeout(timer);
      unsubHydrate?.();
      sub.remove();
    };
  }, []);
};
