import { useCallback, useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { Text } from "react-native-paper";
import useTheme from "../store/themeStore";
import useAuthStore from "../store/authStore";
import { useLayout } from "../hooks/useLayout";
import { authenticateWithBiometrics, getBiometricSupport, hasPin, lockoutRemainingMs, readLockout, verifyPin } from "../services/securityService";
import { AppModal } from "./AppModal";
import { FRAME_AVATAR, Outline } from "./AvatarFrame";
import { BrandMark, BrandName } from "./BrandMark";
import { PageCorners } from "./CardArt";
import { lockStyles, waitLabel } from "./lockStyles";
import { PinPad } from "./PinPad";
import { ProfileAvatar } from "./ProfileAvatar";
import { Button } from "./ui";

const PinModal = ({ message, biometrics, onDone }) => {
  const { currentTheme: theme } = useTheme();
  const c = theme.colors;
  const s = lockStyles(theme);
  const { isLandscape, isTablet, height } = useLayout();
  const short = !isTablet && height < 720;
  const pinLength = useAuthStore((st) => st.pinLength);
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  const [wrong, setWrong] = useState(false);
  const [passed, setPassed] = useState(false);
  const [waitMs, setWaitMs] = useState(0);
  const waitTotal = useRef(1);
  const [bioIcon, setBioIcon] = useState(null);
  const locked = waitMs > 0;

  const startWait = (ms) => {
    waitTotal.current = ms || 1;
    setWaitMs(ms);
  };

  useEffect(() => {
    readLockout()
      .then(startWait)
      .catch(() => {})
      .finally(() => setBusy(false));
  }, []);

  useEffect(() => {
    if (!locked) return;
    const timer = setInterval(() => {
      const left = lockoutRemainingMs();
      setWaitMs(left);
      if (left <= 0) setError("");
    }, 1000);
    return () => clearInterval(timer);
  }, [locked]);

  const pass = () => {
    setPassed(true);
    setTimeout(() => onDone(true), 200);
  };

  const tryBiometrics = async () => {
    if (await authenticateWithBiometrics(message)) pass();
  };

  useEffect(() => {
    if (!biometrics) return;
    getBiometricSupport().then(({ available, label }) => {
      if (!available) return;
      setBioIcon(label.includes("Face") ? "face-recognition" : "fingerprint");
      tryBiometrics();
    });
  }, []);

  const submit = async (value) => {
    setBusy(true);
    let result;
    try {
      result = await verifyPin(value);
    } catch {
      setBusy(false);
      setPin("");
      return setError("The PIN could not be checked. Try again");
    }
    setBusy(false);
    if (result.ok) return pass();
    setWrong(true);
    setTimeout(() => {
      setPin("");
      setWrong(false);
    }, 330);
    if (result.lockedForMs) {
      startWait(result.lockedForMs);
      setError("Too many tries");
    } else {
      setError(`Wrong PIN, ${result.remaining} ${result.remaining === 1 ? "try" : "tries"} left`);
    }
  };

  const progress = passed ? 1 : locked && !wrong ? Math.min(1, waitMs / waitTotal.current) : pin.length / pinLength;

  return (
    <AppModal visible animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={() => !passed && onDone(false)}>
      <SafeAreaProvider>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: c.background }]}>
          <PageCorners color={c.primary} />
        </View>
        <SafeAreaView style={s.screen} edges={["top", "bottom", "left", "right"]} accessibilityViewIsModal>
          <View style={s.brandRow} accessible accessibilityRole="header" accessibilityLabel="Flow Diary">
            <BrandMark size={26} color={c.primary} />
            <BrandName color={c.onSurface} accent={c.primary} />
          </View>
          <View style={[s.content, isLandscape && s.contentSide]}>
            <View style={[s.head, short && { marginBottom: 20 }, isLandscape && s.headSide]}>
              <View style={s.frame}>
                <View style={StyleSheet.absoluteFill} pointerEvents="none">
                  <Outline progress={progress} color={wrong ? c.error : locked ? c.warning : c.primary} track={c.outline} />
                </View>
                <ProfileAvatar size={FRAME_AVATAR} />
              </View>
              <Text style={[s.title, { marginTop: short ? 12 : 16 }]}>{locked ? `Try again in ${waitLabel(waitMs)}` : "Enter your PIN"}</Text>
              <Text style={s.note}>{message}</Text>
            </View>
            <View style={{ alignItems: "center", alignSelf: isLandscape ? "center" : "stretch" }}>
              <PinPad
                value={pin}
                onChange={(v) => {
                  if (!locked) setError("");
                  setPin(v);
                }}
                length={pinLength}
                onSubmit={submit}
                error={error}
                disabled={busy || wrong || locked || passed}
                success={passed}
                dimmed={locked && !wrong}
                biometricIcon={bioIcon}
                onBiometric={bioIcon ? tryBiometrics : undefined}
              />
              <Button label="Cancel" variant="ghost" icon="close" onPress={() => onDone(false)} disabled={passed} style={s.forgot} />
            </View>
          </View>
        </SafeAreaView>
      </SafeAreaProvider>
    </AppModal>
  );
};

export const usePinCheck = (message, { biometrics = false } = {}) => {
  const biometricEnabled = useAuthStore((st) => st.biometricEnabled);
  const [open, setOpen] = useState(false);
  const resolver = useRef(null);

  const askPin = useCallback(async () => {
    if (!(await hasPin())) return true;
    return new Promise((resolve) => {
      resolver.current = resolve;
      setOpen(true);
    });
  }, []);

  const finish = (ok) => {
    setOpen(false);
    resolver.current?.(ok);
    resolver.current = null;
  };

  return { askPin, pinModal: open ? <PinModal message={message} biometrics={biometrics && biometricEnabled} onDone={finish} /> : null };
};
