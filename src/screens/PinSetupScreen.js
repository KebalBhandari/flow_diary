import { useState } from "react";
import { View, StyleSheet } from "react-native";
import { Text } from "react-native-paper";
import useTheme from "../store/themeStore";
import { useLayout } from "../hooks/useLayout";
import useAuthStore from "../store/authStore";
import { type } from "../config/theme";
import { PIN_LENGTH } from "../config/constants";
import { StackHeader } from "../components/ui";
import { PinPad } from "../components/PinPad";
import { setPin, verifyPin, isCurrentPin, getBiometricSupport, authenticateWithBiometrics } from "../services/securityService";
import { turnOffAppLock } from "../services/lockService";
import { notifySecurityChange } from "../services/notificationService";
import { appAlert } from "../components/Dialog";
import { PinSaveDialog } from "../components/PinSaveDialog";

const PinSetupScreen = ({ navigation, route }) => {
  const mode = route?.params?.mode || "create";
  const { currentTheme: theme } = useTheme();
  const s = getStyles(theme);
  const { isLandscape } = useLayout();
  const pinLength = useAuthStore((st) => st.pinLength);

  const [step, setStep] = useState(mode !== "create" || useAuthStore.getState().lockEnabled ? "current" : "new");
  const [value, setValue] = useState("");
  const [first, setFirst] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);

  const copy = {
    current: ["Current PIN", mode === "off" ? "Enter it to turn off app lock" : "Enter the PIN you use now"],
    new: ["New PIN", `Choose ${PIN_LENGTH} digits`],
    confirm: ["Confirm PIN", "Enter the new PIN once more"],
  }[step];

  const submit = async (v) => {
    if (step === "current") {
      setBusy(true);
      let result;
      try {
        result = await verifyPin(v);
        if (result.ok && mode === "off") {
          await turnOffAppLock();
          return navigation.goBack();
        }
      } catch {
        setBusy(false);
        setValue("");
        return setError("Something went wrong. Try again");
      }
      setBusy(false);
      setValue("");
      if (result.ok) return setStep("new");
      return setError(result.lockedForMs ? "Too many tries, wait a moment" : "Wrong PIN");
    }
    if (step === "new") {
      if (mode === "change") {
        setBusy(true);
        const same = await isCurrentPin(v);
        setBusy(false);
        if (same) {
          setValue("");
          return setError("That's your current PIN. Choose a different one");
        }
      }
      setFirst(v);
      setValue("");
      return setStep("confirm");
    }
    if (v !== first) {
      setValue("");
      setFirst("");
      setStep("new");
      return setError("The PINs do not match. Try again");
    }

    setBusy(true);
    setDialogOpen(true);
  };

  const resetEntry = () => {
    setBusy(false);
    setValue("");
    setFirst("");
    setStep("new");
  };

  const cancelDialog = () => {
    setDialogOpen(false);
    resetEntry();
  };

  const save = async () => {
    const v = first;
    try {
      await setPin(v, { mustDiffer: mode === "change" });
      const update = { lockEnabled: true, pinLength: v.length, pinChangedAt: new Date().toISOString() };
      if (mode === "create") {
        const bio = await getBiometricSupport();
        if (bio.available) {
          update.biometricEnabled = await authenticateWithBiometrics(`Turn on ${bio.label} for Flow Diary`);
        }
      }
      useAuthStore.setState(update);
    } catch (e) {
      setDialogOpen(false);
      resetEntry();
      if (e?.code === "SAME_PIN") {
        setError("That's your current PIN. Choose a different one");
        return false;
      }
      setTimeout(
        () => appAlert("PIN not updated", "Something went wrong while saving it. Your previous setting is unchanged, so try again."),
        250,
      );
      return false;
    }

    const when = new Date().toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
    notifySecurityChange(
      mode === "change" ? "Your PIN was changed" : "App lock is on",
      mode === "change"
        ? `The Flow Diary PIN was changed on ${when}. If this wasn't you, change it again in Settings.`
        : `Flow Diary now asks for your PIN when it opens. Turned on ${when}.`,
    );

    setFirst("");
    return true;
  };

  const finish = () => {
    setDialogOpen(false);
    navigation.goBack();
  };

  return (
    <View style={s.screen}>
      <StackHeader title={{ change: "Change PIN", off: "Turn off app lock" }[mode] || "Turn on app lock"} onBack={() => navigation.goBack()} />
      <View style={isLandscape ? s.side : null}>
        <View style={[s.head, isLandscape && s.headSide]}>
          <Text style={s.title}>{copy[0]}</Text>
          <Text style={s.body}>{copy[1]}</Text>
        </View>
        <PinPad
          value={value}
          onChange={(v) => {
            setError("");
            setValue(v);
          }}
          length={step === "current" ? pinLength : PIN_LENGTH}
          onSubmit={submit}
          error={error}
          disabled={busy}
        />
      </View>
      <PinSaveDialog visible={dialogOpen} mode={mode} onConfirm={save} onCancel={cancelDialog} onFinish={finish} />
    </View>
  );
};

const getStyles = (theme) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    side: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 48 },
    headSide: { flexShrink: 1, maxWidth: 300, paddingTop: 0, paddingBottom: 0 },
    head: {
      alignItems: "center",
      paddingTop: 40,
      paddingBottom: 40,
      paddingHorizontal: 24,
    },
    title: {
      fontFamily: type.uiMedium,
      fontSize: 22,
      lineHeight: 28,
      color: theme.colors.onSurface,
    },
    body: {
      fontFamily: type.ui,
      fontSize: 14,
      lineHeight: 20,
      marginTop: 8,
      color: theme.colors.onSurfaceVariant,
      textAlign: "center",
    },
  });

export default PinSetupScreen;
