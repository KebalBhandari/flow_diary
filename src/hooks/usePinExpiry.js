import { useEffect } from "react";
import useAuthStore from "../store/authStore";
import { isDialogOpen, showDialog } from "../components/Dialog";
import { navigationRef } from "../navigation/navigationRef";
import { shouldAskForNewPin } from "../utils/pinExpiry";

// Asks for a new PIN once the current one has expired. It never blocks the app: the PIN cannot be
// recovered, so someone who unlocks by fingerprint and forgot it must still reach their records.
export const usePinExpiry = ({ enabled }) => {
  useEffect(() => {
    if (!enabled) return;
    let timer;
    const ask = () => {
      if (!shouldAskForNewPin(useAuthStore.getState())) return;
      if (isDialogOpen() || !navigationRef.isReady()) {
        timer = setTimeout(ask, 1000);
        return;
      }
      useAuthStore.setState({ pinExpiryAskedOn: new Date().toDateString() });
      showDialog({
        title: "Time for a new PIN",
        message: "Your PIN has reached the age you set in Settings. It still works until you change it.",
        icon: "lock-clock",
        tone: "amber",
        actions: [
          { label: "Later", style: "cancel" },
          { label: "Change PIN", icon: "dialpad", onPress: () => navigationRef.navigate("PinSetupScreen", { mode: "change" }) },
        ],
      });
    };
    timer = setTimeout(ask, 1500);
    return () => clearTimeout(timer);
  }, [enabled]);
};
