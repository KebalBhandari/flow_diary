import { memo, useCallback, useEffect, useRef, useState } from "react";
import { View, StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Text } from "react-native-paper";
import Animated, { Easing, interpolate, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { measureAvatarTarget, measureNode } from "../utils/morphTarget";
import useTheme from "../store/themeStore";
import { useLayout } from "../hooks/useLayout";
import useAuthStore from "../store/authStore";
import { type } from "../config/theme";
import { PinPad } from "../components/PinPad";
import { Button } from "../components/ui";
import { BrandMark, BrandName } from "../components/BrandMark";
import { PageCorners } from "../components/CardArt";
import { ProfileAvatar } from "../components/ProfileAvatar";
import { FRAME, FRAME_AVATAR, Outline } from "../components/AvatarFrame";
import { showDialog } from "../components/Dialog";
import { verifyPin, lockoutRemainingMs, readLockout, getBiometricSupport, authenticateWithBiometrics } from "../services/securityService";

const UNLOCK_MS = 320;
const waitLabel = (ms) => {
  const seconds = Math.ceil(ms / 1000);
  return seconds < 60 ? `${seconds} s` : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};

const Logo = memo(BrandMark);

const LockScreen = ({ onForgot, show = true }) => {
  const { currentTheme: theme } = useTheme();
  const s = getStyles(theme);
  const { isLandscape, isTablet, height } = useLayout();
  const short = !isTablet && height < 720;
  const c = theme.colors;
  const unlock = useAuthStore((st) => st.unlock);
  const pinLength = useAuthStore((st) => st.pinLength);
  const biometricEnabled = useAuthStore((st) => st.biometricEnabled);
  const displayName = useAuthStore((st) => st.userProfile?.displayName);

  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState(false);
  const [waitMs, setWaitMs] = useState(lockoutRemainingMs);
  const waitTotal = useRef(waitMs);
  const [bio, setBio] = useState({ available: false, label: "Biometrics" });

  const avatarRef = useRef(null);
  const leaving = useRef(false);
  const [unlocking, setUnlocking] = useState(false);
  const p = useSharedValue(0);
  const dx = useSharedValue(0);
  const dy = useSharedValue(-32);
  const scale = useSharedValue(0.9);
  const morphs = useSharedValue(0);

  const playUnlock = useCallback(async () => {
    if (leaving.current) return;
    leaving.current = true;
    setUnlocking(true);
    const [from, to] = await Promise.all([measureNode(avatarRef.current), measureAvatarTarget()]);
    if (from && to) {
      dx.value = to.x + to.width / 2 - (from.x + from.width / 2);
      dy.value = to.y + to.height / 2 - (from.y + from.height / 2);
      scale.value = to.width / from.width;
      morphs.value = 1;
    }
    p.value = withTiming(1, { duration: UNLOCK_MS, easing: Easing.bezier(0.2, 0, 0, 1) });
    // A timer, not the animation's callback: an interrupted animation would leave the app locked
    // with a keypad that no longer answers.
    setTimeout(unlock, UNLOCK_MS + 20);
  }, [unlock]);

  const backdropStyle = useAnimatedStyle(() => ({ opacity: interpolate(p.value, [0.3, 0.95], [1, 0], "clamp") }));
  const fadeStyle = useAnimatedStyle(() => ({ opacity: interpolate(p.value, [0, 0.5], [1, 0], "clamp") }));
  const avatarStyle = useAnimatedStyle(() => ({
    opacity: morphs.value ? interpolate(p.value, [0.9, 1], [1, 0], "clamp") : interpolate(p.value, [0.2, 0.7], [1, 0], "clamp"),
    transform: [{ translateX: dx.value * p.value }, { translateY: dy.value * p.value }, { scale: 1 + (scale.value - 1) * p.value }],
  }));

  const tryBiometrics = useCallback(async () => {
    if (await authenticateWithBiometrics()) playUnlock();
  }, [playUnlock]);

  useEffect(() => {
    if (!biometricEnabled || !show) return;
    getBiometricSupport().then((support) => {
      setBio(support);
      if (support.available) tryBiometrics();
    });
  }, [biometricEnabled, show]);

  const startWait = (ms) => {
    waitTotal.current = ms;
    setWaitMs(ms);
  };

  useEffect(() => {
    readLockout()
      .then((ms) => ms > 0 && startWait(ms))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (waitMs <= 0) return;
    const t = setInterval(() => {
      const left = lockoutRemainingMs();
      setWaitMs(left);
      if (left <= 0) setError("");
    }, 1000);
    return () => clearInterval(t);
  }, [waitMs > 0]);

  const submit = async (value) => {
    setBusy(true);
    let result;
    try {
      result = await verifyPin(value);
    } catch (e) {
      console.warn("PIN check failed:", e);
      setBusy(false);
      setPin("");
      return setError("The PIN could not be checked. Try again");
    }
    setBusy(false);
    if (result.ok) return playUnlock();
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

  const forgot = () =>
    showDialog({
      overLock: true,
      icon: "lock-reset",
      tone: "clay",
      title: "Forgot your PIN?",
      message:
        "The PIN cannot be recovered, because it is what keeps your records private. The only way back in is to erase everything on this phone and start again. A backup you exported earlier can be restored afterwards.",
      actions: [
        { label: "Keep trying", style: "cancel", icon: "arrow-left" },
        { label: "Erase and start again", style: "destructive", icon: "delete-outline", onPress: confirmErase },
      ],
    });

  const confirmErase = () =>
    showDialog({
      overLock: true,
      icon: "alert-outline",
      tone: "clay",
      title: "Erase everything?",
      message: "Every account, transaction, budget and setting on this phone is deleted. This cannot be undone.",
      actions: [
        { label: "Cancel", style: "cancel" },
        { label: "Erase", style: "destructive", onPress: onForgot },
      ],
    });

  const locked = waitMs > 0;
  const progress = unlocking ? 1 : locked && !wrong ? Math.min(1, waitMs / waitTotal.current) : pin.length / pinLength;
  const outlineColor = wrong ? c.error : locked ? c.warning : c.primary;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents={unlocking ? "none" : "auto"}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: c.background }, backdropStyle]}>
        <PageCorners color={c.primary} />
      </Animated.View>
      <SafeAreaView style={s.screen} edges={["top", "bottom", "left", "right"]}>
        <Animated.View style={[s.brandRow, fadeStyle]} accessible accessibilityRole="header" accessibilityLabel="Flow Diary">
          <Logo size={26} color={c.primary} />
          <BrandName color={c.onSurface} accent={c.primary} />
        </Animated.View>

        <View style={[s.content, isLandscape && s.contentSide]}>
          <View style={[s.head, short && { marginBottom: 20 }, isLandscape && s.headSide]}>
            <View style={s.frame}>
              <Animated.View style={[StyleSheet.absoluteFill, fadeStyle]} pointerEvents="none">
                <Outline progress={progress} color={outlineColor} track={c.outline} />
              </Animated.View>
              <Animated.View ref={avatarRef} collapsable={false} style={avatarStyle}>
                <ProfileAvatar size={FRAME_AVATAR} />
              </Animated.View>
            </View>
            <Animated.View style={[{ alignItems: "center" }, fadeStyle]}>
              {!!displayName && !short && (
                <Text style={s.name} numberOfLines={1}>
                  {displayName}
                </Text>
              )}
              <Text style={[s.title, short && { marginTop: 12 }]}>{locked ? `Try again in ${waitLabel(waitMs)}` : "Enter your PIN"}</Text>
            </Animated.View>
          </View>

          <Animated.View style={[{ alignItems: "center", alignSelf: isLandscape ? "center" : "stretch" }, fadeStyle]}>
            <PinPad
              value={pin}
              onChange={(v) => {
                setError(locked ? error : "");
                setPin(v);
              }}
              length={pinLength}
              onSubmit={submit}
              error={error}
              disabled={busy || wrong || locked || unlocking}
              success={unlocking}
              dimmed={locked && !wrong}
              biometricIcon={biometricEnabled && bio.available ? (bio.label.includes("Face") ? "face-recognition" : "fingerprint") : null}
              onBiometric={biometricEnabled && bio.available ? tryBiometrics : undefined}
            />

            <Button label="Forgot PIN" icon="help-circle-outline" variant="ghost" onPress={forgot} style={s.forgot} />
          </Animated.View>
        </View>
      </SafeAreaView>
    </View>
  );
};

const getStyles = (theme) =>
  StyleSheet.create({
    screen: {
      flex: 1,
    },
    content: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      paddingBottom: 16,
    },
    contentSide: { flexDirection: "row", gap: 64, paddingHorizontal: 48 },
    headSide: { flexShrink: 1, width: 300, marginBottom: 0 },
    head: {
      alignItems: "center",
      marginBottom: 28,
      paddingHorizontal: 24,
    },
    brandRow: {
      paddingTop: 16,
      paddingHorizontal: 24,
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    frame: { width: FRAME, height: FRAME, alignItems: "center", justifyContent: "center" },
    name: { fontFamily: type.ui, fontSize: 14, lineHeight: 20, marginTop: 16, color: theme.colors.onSurfaceVariant },
    title: {
      marginTop: 4,
      fontFamily: type.uiMedium,
      fontSize: 22,
      lineHeight: 28,
      color: theme.colors.onSurface,
      textAlign: "center",
    },
    forgot: {
      marginTop: 12,
    },
  });

export default LockScreen;
