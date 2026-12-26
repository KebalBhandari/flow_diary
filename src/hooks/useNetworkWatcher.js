import { useEffect, useRef } from "react";
import { AppState } from "react-native";
import NetInfo from "@react-native-community/netinfo";
import useRatesStore from "../store/ratesStore";
import { navigationRef } from "../navigation/navigationRef";
import { appAlert } from "../components/Dialog";

export const formatRatesDate = (iso) => {
  if (!iso) return null;
  const d = new Date(iso);
  if (isNaN(d.getTime())) return null;
  return d.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
};

const isReachable = (state) => !!state?.isConnected && state?.isInternetReachable !== false;

const openRates = () => {
  if (navigationRef.isReady()) navigationRef.navigate("ExchangeRatesScreen");
};

export const useNetworkWatcher = ({ enabled = true } = {}) => {
  const warned = useRef(false);
  const wasOnline = useRef(null);

  useEffect(() => {
    if (!enabled) return undefined;
    const { setOnline, refresh } = useRatesStore.getState();

    const warnOffline = () => {
      if (warned.current) return;
      warned.current = true;
      const { fetchedAt, overrides } = useRatesStore.getState();
      const when = formatRatesDate(fetchedAt);
      const hasOwn = Object.keys(overrides || {}).length > 0;
      const using = when
        ? `Currency conversions use the rates downloaded on ${when}${hasOwn ? " and the rates you entered" : ""}.`
        : hasOwn
          ? "Currency conversions use the rates you entered and built-in starter rates."
          : "No rates have been downloaded yet, so conversions use built-in starter rates. You can enter your own.";
      appAlert(
        "No internet connection",
        `Your records are on this phone and everything keeps working. Only the latest exchange rates need the internet.\n\n${using}`,
        [
          { text: "Set rates", onPress: openRates },
          { text: "OK", style: "cancel" },
        ],
      );
    };

    const handle = (state) => {
      // isInternetReachable is null while NetInfo is still checking; wait for an answer.
      if (state?.isConnected && state?.isInternetReachable == null) return;
      const online = isReachable(state);
      setOnline(online);
      if (online) {
        warned.current = false;
        refresh({ force: wasOnline.current === false });
      } else {
        warnOffline();
      }
      wasOnline.current = online;
    };

    const unsubscribe = NetInfo.addEventListener(handle);
    NetInfo.fetch().then(handle).catch(() => {});

    const appState = AppState.addEventListener("change", (next) => {
      if (next === "active" && useRatesStore.getState().isOnline) refresh();
    });

    return () => {
      unsubscribe();
      appState.remove();
    };
  }, [enabled]);
};
