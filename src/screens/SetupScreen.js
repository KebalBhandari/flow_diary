import { useEffect, useRef, useState } from "react";
import { BackHandler, Keyboard, View, StyleSheet, ScrollView, KeyboardAvoidingView, Platform, Pressable, TouchableOpacity } from "react-native";
import { Text, Icon } from "react-native-paper";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, { Easing, FadeIn, interpolate, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import useTheme from "../store/themeStore";
import useAuthStore from "../store/authStore";
import { type } from "../config/theme";
import { PIN_LENGTH } from "../config/constants";
import { generateName } from "../utils/nameGenerator";
import { Field } from "../components/ui";
import { PinPad } from "../components/PinPad";
import { BrandMark, BrandName } from "../components/BrandMark";
import { PageCorners } from "../components/CardArt";
import { ProfileAvatar, randomAvatar } from "../components/ProfileAvatar";
import { FRAME, FRAME_AVATAR, Outline } from "../components/AvatarFrame";
import CurrencyPickerModal from "../components/CurrencyPickerModal";
import { CURRENCY_OPTIONS } from "../utils/currencyConverter";
import { setPin, getBiometricSupport, authenticateWithBiometrics } from "../services/securityService";
import { requestPermission } from "../services/notificationService";
import { measureNode, waitForAvatarTarget } from "../utils/morphTarget";
import { useLayout, FORM_MAX } from "../hooks/useLayout";

const CARD_AVATAR = 56;
const BACK_SPACE = 52;
const INTRO = { duration: 560, easing: Easing.bezier(0.2, 0, 0, 1) };
const MORPH = { duration: 440, easing: Easing.bezier(0.2, 0, 0, 1) };
const LEAVE = { duration: 360, easing: Easing.bezier(0.2, 0, 0, 1) };

const centerOf = (box) => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 });

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(() => resolve()));

const keyboardClosed = () =>
  new Promise((resolve) => {
    if (!Keyboard.isVisible()) return resolve();
    const done = () => {
      clearTimeout(timer);
      sub.remove();
      requestAnimationFrame(() => resolve());
    };
    const timer = setTimeout(done, 400);
    const sub = Keyboard.addListener("keyboardDidHide", done);
    Keyboard.dismiss();
  });

const pageEdge = ({ width, isTablet, isLandscape }) =>
  isTablet ? (width - Math.min(width - 96, isLandscape ? 1120 : 560)) / 2 : 24;

// entry: where onboarding left its button and scene. intro: 0 to 1 as this screen takes them over.
const SetupScreen = ({ entry, intro, onEntered, onLeave, onDone }) => {
  const { currentTheme: theme } = useTheme();
  const s = getStyles(theme);
  const layout = useLayout();
  const { isTablet, isLandscape, device, height } = layout;
  const short = !isTablet && height < 720;
  const roomy = isTablet || height >= 840;
  const c = theme.colors;
  const edge = pageEdge(layout);
  const insets = useSafeAreaInsets();
  const completeSetup = useAuthStore((st) => st.completeSetup);

  const [step, setStep] = useState("profile");
  const [name, setName] = useState("");
  const [suggested, setSuggested] = useState(generateName);
  const [avatar, setAvatar] = useState(randomAvatar);
  const [currency, setCurrency] = useState(CURRENCY_OPTIONS.find((c) => c.code === "USD"));
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pin, setPinValue] = useState("");
  const [firstPin, setFirstPin] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [bio, setBio] = useState({ available: false, label: "Biometrics" });
  const [leaving, setLeaving] = useState(false);

  // morph: 0 on the profile step, 1 on the PIN step. leave: 1 once the picture has reached Home.
  const morph = useSharedValue(0);
  const leave = useSharedValue(0);
  const fromX = useSharedValue(0);
  const fromY = useSharedValue(0);
  const toX = useSharedValue(0);
  const toY = useSharedValue(-32);
  const toScale = useSharedValue(0.9);
  const morphs = useSharedValue(0);
  const cardAvatar = useRef(null);
  const frame = useRef(null);
  const moving = useRef(true);
  const buttonSpot = useRef(null);
  const start = useRef(entry).current;
  const wide = !!start?.button && start.button.width > 120;
  const button = useSharedValue({ left: 0, right: 0, top: 0 });
  const scene = useSharedValue({ x: 0, y: 0, scale: 0.8 });

  useEffect(() => {
    (async () => {
      await nextFrame();
      await nextFrame();
      const [b, a] = await Promise.all([buttonSpot, cardAvatar].map((r) => measureNode(r.current)));
      if (start?.button && b) {
        const from = start.button;
        button.value = { left: from.x - b.x, right: b.x + b.width - from.x - from.width, top: from.y - b.y };
      }
      if (start?.scene && a) {
        scene.value = { x: centerOf(start.scene).x - centerOf(a).x, y: centerOf(start.scene).y - centerOf(a).y, scale: 1.8 };
      }
      intro.value = withTiming(1, INTRO);
      setTimeout(() => {
        moving.current = false;
        onEntered();
      }, INTRO.duration + 20);
    })();
  }, []);

  const morphTo = async (next) => {
    if (moving.current) return;
    moving.current = true;
    if (next === "pin") {
      await keyboardClosed();
      const [card, spot] = await Promise.all([measureNode(cardAvatar.current), measureNode(frame.current)]);
      if (card && spot) {
        fromX.value = centerOf(card).x - centerOf(spot).x;
        fromY.value = centerOf(card).y - centerOf(spot).y;
      }
    }
    setStep(next);
    morph.value = withTiming(next === "profile" ? 0 : 1, MORPH);
    setTimeout(() => {
      moving.current = false;
    }, MORPH.duration);
  };

  useEffect(() => {
    getBiometricSupport().then(setBio);
  }, []);

  const finish = async ({ withPin, withBiometrics }) => {
    setBusy(true);
    try {
      if (withPin) {
        await setPin(firstPin);
        useAuthStore.setState({
          lockEnabled: true,
          pinLength: firstPin.length,
          pinChangedAt: new Date().toISOString(),
          biometricEnabled: !!withBiometrics,
          isLocked: false,
        });
      }
      await requestPermission().catch(() => false);
    } catch (e) {
      console.warn("Setup failed:", e);
      setBusy(false);
      setPinValue("");
      setError("Your PIN could not be saved. Try again");
      return;
    }
    setLeaving(true);
    onLeave();
    completeSetup({ displayName, avatar, currency: currency.code, symbol: currency.symbol });
    const [spot, home] = await Promise.all([measureNode(frame.current), waitForAvatarTarget(900)]);
    if (spot && home) {
      toX.value = centerOf(home).x - centerOf(spot).x;
      toY.value = centerOf(home).y - centerOf(spot).y;
      toScale.value = home.width / FRAME_AVATAR;
      morphs.value = 1;
    }
    leave.value = withTiming(1, LEAVE);
    setTimeout(onDone, LEAVE.duration + 20);
  };

  const onConfirmPin = async (value) => {
    if (value !== firstPin) {
      setError("The PINs do not match. Try again");
      setPinValue("");
      setFirstPin("");
      setStep("pin");
      return;
    }
    let withBiometrics = false;
    if (bio.available) {
      withBiometrics = await authenticateWithBiometrics(`Turn on ${bio.label} for Flow Diary`);
    }
    finish({ withPin: true, withBiometrics });
  };

  const locking = step !== "profile";
  const confirming = step === "confirm";
  const displayName = name.trim() || suggested;

  const goBack = () => {
    if (moving.current) return;
    if (confirming) setStep("pin");
    else morphTo("profile");
    setPinValue("");
    setFirstPin("");
    setError("");
  };

  useEffect(() => {
    if (!locking) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (!busy) goBack();
      return true;
    });
    return () => sub.remove();
  }, [step, busy]);

  const shuffle = () => {
    setAvatar(randomAvatar());
    setSuggested(generateName());
  };

  const profileStyle = useAnimatedStyle(() => ({
    opacity: interpolate(morph.value, [0, 0.4], [1, 0], "clamp"),
    transform: [{ translateY: -16 * morph.value }],
  }));
  const pinStyle = useAnimatedStyle(() => ({
    opacity: interpolate(morph.value, [0.35, 1], [0, 1], "clamp") * interpolate(leave.value, [0, 0.5], [1, 0], "clamp"),
    transform: [{ translateY: 24 * (1 - morph.value) }],
  }));
  const headingStyle = useAnimatedStyle(() => ({
    opacity: interpolate(intro.value, [0.2, 0.7], [0, 1], "clamp"),
    transform: [{ translateY: 32 * (1 - intro.value) }],
  }));
  const cardStyle = useAnimatedStyle(() => ({
    opacity: interpolate(intro.value, [0.35, 0.85], [0, 1], "clamp"),
    transform: [{ translateY: 48 * (1 - intro.value) }],
  }));
  const cardAvatarStyle = useAnimatedStyle(() => {
    const back = 1 - intro.value;
    return {
      opacity: morph.value > 0 ? 0 : interpolate(intro.value, [0, 0.35], [0, 1], "clamp"),
      transform: [{ translateX: scene.value.x * back }, { translateY: scene.value.y * back }, { scale: 1 + (scene.value.scale - 1) * back }],
    };
  });
  const buttonStyle = useAnimatedStyle(() => {
    const back = 1 - intro.value;
    const { left, right, top } = button.value;
    return { opacity: intro.value > 0 ? 1 : 0, left: left * back, right: right * back, top: top * back, bottom: -top * back };
  });
  const oldLabel = useAnimatedStyle(() => ({
    opacity: interpolate(intro.value, [0, 0.4], [1, 0], "clamp"),
    transform: [{ translateY: -28 * intro.value }],
  }));
  const newLabel = useAnimatedStyle(() => ({
    opacity: interpolate(intro.value, [0.2, 0.65], [0, 1], "clamp"),
    transform: [{ translateY: 28 * (1 - intro.value) }],
  }));
  const brandStyle = useAnimatedStyle(() => ({ opacity: intro.value > 0 ? 1 : 0 }));
  const avatarStyle = useAnimatedStyle(() => {
    const back = 1 - morph.value;
    const gone = morphs.value ? interpolate(leave.value, [0.9, 1], [1, 0], "clamp") : interpolate(leave.value, [0.2, 0.7], [1, 0], "clamp");
    return {
      opacity: morph.value > 0 ? gone : 0,
      transform: [
        { translateX: fromX.value * back + toX.value * leave.value },
        { translateY: fromY.value * back + toY.value * leave.value },
        { scale: (1 + (CARD_AVATAR / FRAME_AVATAR - 1) * back) * (1 + (toScale.value - 1) * leave.value) },
      ],
    };
  });
  const backdropStyle = useAnimatedStyle(() => ({
    opacity: (start ? interpolate(intro.value, [0, 0.45], [0, 1], "clamp") : 1) * interpolate(leave.value, [0.3, 0.95], [1, 0], "clamp"),
  }));
  const barStyle = useAnimatedStyle(() => ({ opacity: interpolate(leave.value, [0, 0.5], [1, 0], "clamp") }));
  const stepsStyle = useAnimatedStyle(() => ({
    opacity: interpolate(intro.value, [0.4, 1], [0, 1], "clamp"),
    transform: [{ translateX: -BACK_SPACE * morph.value }],
  }));
  const secondStyle = useAnimatedStyle(() => ({ transform: [{ scaleX: morph.value }] }));
  const backStyle = useAnimatedStyle(() => ({ opacity: interpolate(morph.value, [0.4, 1], [0, 1], "clamp") }));

  const hidden = (off) => ({
    pointerEvents: off ? "none" : "auto",
    accessibilityElementsHidden: off,
    importantForAccessibility: off ? "no-hide-descendants" : "auto",
  });

  const next = (
    <View ref={buttonSpot} collapsable={false} style={s.buttonSpot}>
      <Animated.View style={[s.button, buttonStyle]}>
        <Pressable
          onPress={() => morphTo("pin")}
          style={s.buttonHit}
          android_ripple={{ color: "rgba(255,255,255,0.18)" }}
          accessibilityRole="button"
          accessibilityLabel="Continue"
        >
          {!!start && (
            <Animated.View style={[s.buttonRow, oldLabel]}>
              {wide && (
                <Text numberOfLines={1} style={s.buttonLabel}>
                  Get started
                </Text>
              )}
              <Icon source="arrow-right" size={wide ? 20 : 24} color={c.onPrimary} />
            </Animated.View>
          )}
          <Animated.View style={[s.buttonRow, newLabel]}>
            <Text numberOfLines={1} style={s.buttonLabel}>
              Continue
            </Text>
            <Icon source="arrow-right" size={20} color={c.onPrimary} />
          </Animated.View>
        </Pressable>
      </Animated.View>
    </View>
  );
  const pinTitle = confirming ? "Enter it once more" : `Choose a ${PIN_LENGTH} digit PIN`;

  const profileStep = (
    <Animated.View style={[StyleSheet.absoluteFill, profileStyle]} {...hidden(locking)}>
      <ScrollView
        style={s.fill}
        contentContainerStyle={[s.content, { paddingHorizontal: edge }, isTablet && s.centered, isLandscape && s.sideBySide]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={isLandscape && s.introSide}>
          <Animated.View style={headingStyle}>
            <Text style={[s.title, isTablet && s.titleTablet]} accessibilityRole="header">
              Start your diary
            </Text>
            <Text style={[s.body, isTablet && s.bodyTablet]}>
              {`Everything you write stays on this ${device}, in an encrypted database. There is no account to create.`}
            </Text>
          </Animated.View>
        </View>

        <View style={[s.card, isLandscape && s.cardSide]}>
          <Animated.View style={[StyleSheet.absoluteFill, s.cardFace, cardStyle]} />
          <View style={s.profile}>
            <View ref={cardAvatar} collapsable={false} style={s.above}>
              <Animated.View style={cardAvatarStyle}>
                <ProfileAvatar size={CARD_AVATAR} avatar={avatar} />
              </Animated.View>
            </View>
            <Animated.View style={[s.profileRest, cardStyle]}>
              <View style={s.profileText}>
                <Text style={s.profileName} numberOfLines={1}>
                  {displayName}
                </Text>
                <Text style={s.hint}>{name.trim() ? "Your diary's owner" : "A name to start with"}</Text>
              </View>
              <Pressable
                onPress={shuffle}
                style={s.shuffle}
                android_ripple={{ color: c.outline }}
                accessibilityRole="button"
                accessibilityLabel={name.trim() ? "Suggest another picture" : "Suggest another name and picture"}
              >
                <Icon source="shuffle-variant" size={20} color={c.primary} />
              </Pressable>
            </Animated.View>
          </View>

          <Animated.View style={[s.fields, cardStyle]}>
            <Field
              label="Your name"
              placeholder={suggested}
              value={name}
              onChangeText={setName}
              autoCapitalize="words"
              returnKeyType="done"
              maxLength={40}
              inputStyle={[s.inset, isTablet && s.controlTablet]}
            />

            <View>
              <Text style={s.label}>Main currency</Text>
              <TouchableOpacity
                style={[s.picker, s.inset, isTablet && s.controlTablet]}
                onPress={() => setPickerOpen(true)}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel={`Main currency, ${currency.name}`}
              >
                <Text style={[s.pickerCode, isTablet && s.pickerTextTablet]}>{currency.code}</Text>
                <Text style={[s.pickerName, isTablet && s.pickerTextTablet]} numberOfLines={1}>
                  {currency.name}
                </Text>
                <Icon source="chevron-down" size={18} color={c.onSurfaceVariant} />
              </TouchableOpacity>
              <Text style={[s.hint, s.hintBelow]}>You can change all of this later</Text>
            </View>
          </Animated.View>

          {isTablet && next}
        </View>
      </ScrollView>
      {!isTablet && <View style={[s.footer, { paddingHorizontal: edge }]}>{next}</View>}
    </Animated.View>
  );

  const pinStep = (
    <View style={[StyleSheet.absoluteFill, s.pinStep, isLandscape && s.pinSide]} {...hidden(!locking || leaving)}>
      <View style={[s.head, short && s.headShort, isLandscape && s.headSide]}>
        <View ref={frame} collapsable={false} style={s.frame}>
          <Animated.View style={[StyleSheet.absoluteFill, pinStyle]}>
            <Outline progress={leaving ? 1 : pin.length / PIN_LENGTH} color={c.primary} track={c.outline} />
          </Animated.View>
          <Animated.View style={avatarStyle}>
            <ProfileAvatar size={FRAME_AVATAR} avatar={avatar} />
          </Animated.View>
        </View>
        <Animated.View style={[s.headText, pinStyle]}>
          <Text style={[s.pinName, short && s.pinNameShort]} numberOfLines={1}>
            {displayName}
          </Text>
          <Animated.View key={pinTitle} entering={FadeIn.duration(220)} style={s.headText}>
            <Text style={s.pinTitle} accessibilityRole="header">
              {pinTitle}
            </Text>
            {roomy && <Text style={s.pinBody}>{confirming ? "To make sure it was typed right" : "It keeps your diary private when you're away"}</Text>}
          </Animated.View>
        </Animated.View>
      </View>
      <Animated.View style={[!isLandscape && s.stretch, pinStyle]}>
        <PinPad
          value={pin}
          onChange={(v) => {
            setError("");
            setPinValue(v);
          }}
          length={PIN_LENGTH}
          secondary={{ label: "Not now", onPress: () => finish({ withPin: false }) }}
          error={error}
          disabled={busy || leaving}
          success={leaving && pin.length === PIN_LENGTH}
          onSubmit={(v) => {
            if (confirming) return onConfirmPin(v);
            setFirstPin(v);
            setPinValue("");
            setStep("confirm");
          }}
        />
      </Animated.View>
    </View>
  );

  return (
    <View style={s.fill}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: c.background }, backdropStyle]}>
        <PageCorners color={c.primary} />
      </Animated.View>
      <View style={[s.fill, { paddingTop: insets.top, paddingBottom: insets.bottom, paddingLeft: insets.left, paddingRight: insets.right }]}>
        <KeyboardAvoidingView style={s.fill} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <View style={s.fill}>
            <Animated.View style={[s.topBar, { paddingHorizontal: edge }, barStyle]}>
              <Animated.View style={[s.brand, brandStyle]} accessible accessibilityRole="header" accessibilityLabel="Flow Diary">
                <BrandMark size={26} color={c.primary} />
                <BrandName color={c.onSurface} accent={c.primary} />
              </Animated.View>
              <View style={s.nav}>
                <Animated.View style={[s.steps, stepsStyle]} accessible accessibilityLabel={`Step ${locking ? 2 : 1} of 2`}>
                  <View style={[s.segment, { backgroundColor: c.primary }]} />
                  <View style={s.segment}>
                    <Animated.View style={[s.segmentFill, secondStyle]} />
                  </View>
                </Animated.View>
                <Animated.View style={[s.back, backStyle]} {...hidden(!locking || leaving)}>
                  <Pressable onPress={goBack} disabled={busy} hitSlop={12} style={s.backHit} accessibilityRole="button">
                    <Text style={s.backText}>Back</Text>
                  </Pressable>
                </Animated.View>
              </View>
            </Animated.View>

            <View style={s.fill}>
              {profileStep}
              {pinStep}
            </View>
          </View>
        </KeyboardAvoidingView>
      </View>

      <CurrencyPickerModal
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={(picked) => {
          setCurrency(picked);
          setPickerOpen(false);
        }}
      />
    </View>
  );
};

const getStyles = (theme) => {
  const c = theme.colors;
  const muted = c.muted || c.onSurfaceVariant;
  return StyleSheet.create({
    fill: { flex: 1 },
    topBar: { height: 64, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    brand: { flexDirection: "row", alignItems: "center", gap: 8 },
    nav: { height: 40, justifyContent: "center", alignItems: "flex-end" },
    back: { position: "absolute", right: 0 },
    backHit: { height: 40, justifyContent: "center" },
    backText: { fontFamily: type.uiMedium, fontSize: 15, color: c.onSurfaceVariant },
    steps: { flexDirection: "row", alignItems: "center", gap: 4 },
    segment: { width: 22, height: 4, borderRadius: 2, overflow: "hidden", backgroundColor: c.outline },
    segmentFill: { ...StyleSheet.absoluteFill, borderRadius: 2, backgroundColor: c.primary, transformOrigin: "left" },

    content: { flexGrow: 1, paddingTop: 8, paddingBottom: 24, gap: 28 },
    centered: { justifyContent: "center", paddingTop: 0, paddingBottom: 64 },
    sideBySide: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 80 },
    introSide: { flexShrink: 1, width: 420 },

    title: { fontFamily: type.uiSemiBold, fontSize: 30, lineHeight: 36, color: c.onSurface },
    titleTablet: { fontSize: 40, lineHeight: 48 },
    body: { marginTop: 8, maxWidth: 360, fontFamily: type.ui, fontSize: 16, lineHeight: 24, color: c.onSurfaceVariant },
    bodyTablet: { maxWidth: 460, fontSize: 18, lineHeight: 28 },

    card: { gap: 20, padding: 20 },
    cardFace: { borderRadius: 20, backgroundColor: c.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: c.outline },
    above: { zIndex: 1 },
    profileRest: { flex: 1, flexDirection: "row", alignItems: "center", gap: 12 },
    fields: { gap: 20 },
    buttonSpot: { height: 56 },
    button: { position: "absolute", borderRadius: 16, overflow: "hidden", backgroundColor: c.primary },
    buttonHit: { flex: 1, alignItems: "center", justifyContent: "center" },
    buttonRow: { position: "absolute", flexDirection: "row", alignItems: "center", gap: 8 },
    buttonLabel: { fontFamily: type.uiSemiBold, fontSize: 16, color: c.onPrimary },
    cardSide: { flexShrink: 1, width: FORM_MAX },
    profile: { flexDirection: "row", alignItems: "center", gap: 12 },
    profileText: { flex: 1 },
    profileName: { fontFamily: type.uiSemiBold, fontSize: 18, lineHeight: 24, color: c.onSurface },
    shuffle: {
      width: 44,
      height: 44,
      borderRadius: 12,
      overflow: "hidden",
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.primaryContainer,
    },
    inset: { backgroundColor: c.background },
    controlTablet: { height: 56, fontSize: 17 },
    label: { marginBottom: 8, fontFamily: type.ui, fontSize: 13, lineHeight: 20, color: c.onSurfaceVariant },
    picker: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      height: 48,
      paddingHorizontal: 16,
      borderRadius: 12,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: c.outline,
    },
    pickerCode: { fontFamily: type.monoMedium, fontSize: 15, color: c.onSurface },
    pickerName: { flex: 1, fontFamily: type.ui, fontSize: 15, color: c.onSurfaceVariant },
    pickerTextTablet: { fontSize: 17 },
    hint: { fontFamily: type.ui, fontSize: 12, lineHeight: 16, color: muted },
    hintBelow: { marginTop: 8 },
    footer: { height: 104, justifyContent: "center" },

    pinStep: { alignItems: "center", justifyContent: "center" },
    pinSide: { flexDirection: "row", gap: 64, paddingHorizontal: 48, paddingBottom: 64 },
    stretch: { alignSelf: "stretch" },
    head: { alignItems: "center", marginBottom: 28, paddingHorizontal: 24 },
    headShort: { marginBottom: 12 },
    headSide: { flexShrink: 1, width: 300, marginBottom: 0 },
    headText: { alignItems: "center" },
    frame: { width: FRAME, height: FRAME, alignItems: "center", justifyContent: "center" },
    pinName: { marginTop: 16, fontFamily: type.ui, fontSize: 14, lineHeight: 20, color: c.onSurfaceVariant },
    pinNameShort: { marginTop: 8 },
    pinTitle: { marginTop: 4, fontFamily: type.uiMedium, fontSize: 22, lineHeight: 28, color: c.onSurface, textAlign: "center" },
    pinBody: { marginTop: 4, fontFamily: type.ui, fontSize: 14, lineHeight: 20, color: c.onSurfaceVariant, textAlign: "center" },
  });
};

export default SetupScreen;
