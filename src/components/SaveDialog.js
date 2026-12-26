import { useEffect } from "react";
import { View, StyleSheet, Pressable, Platform, Vibration } from "react-native";
import { AppModal } from "./AppModal";
import { Text, Icon } from "react-native-paper";
import Animated, {
  Easing,
  FadeIn,
  LinearTransition,
  interpolate,
  Extrapolation,
  runOnJS,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import { create } from "zustand";
import useTheme from "../store/themeStore";
import { Button } from "./ui";
import { CLOSE_MS, EMPHASIZED, EMPHASIZED_FN, OPEN_MS, cardMotion, dialogStyles, toneColors } from "./dialogKit";

const useSaveStore = create((set) => ({
  state: null,
  set: (state) => set({ state }),
}));

const HOLD_MS = 220;

let seq = 0;
const get = () => useSaveStore.getState().state;
const put = (state) => useSaveStore.getState().set(state);

export const isSaveDialogOpen = () => !!get();

export const saveStatus = {
  confirm: ({ icon = "content-save-outline", tone = "moss", title, body = "", confirm, onConfirm, onCancel } = {}) => {
    seq += 1;
    put({ phase: "ask", icon, tone, title, body, confirm: confirm || { label: "Save", icon: "check" }, onConfirm, onCancel, id: seq });
  },
  begin: ({ icon, tone, title = "Saving" } = {}) => {
    const cur = get();
    if (cur && cur.phase !== "done") {
      put({ ...cur, phase: "saving", title, body: "", icon: icon || cur.icon, tone: tone || cur.tone });
      return;
    }
    seq += 1;
    put({ phase: "saving", icon: icon || "content-save-outline", tone: tone || "moss", title, body: "", id: seq });
  },
  succeed: ({ title = "Saved", body = "", hold = HOLD_MS } = {}) => {
    const cur = get();
    put({ ...(cur || { icon: "check", tone: "moss", id: ++seq }), phase: "done", title, body, hold });
  },
  fail: () => put(null),
};

const R = 52;
const RING = 2 * Math.PI * R;
const CHECK = "M45 61 L55 71 L76 50";
const CHECK_LEN = 46;
const TILE = 56;
const DISC = 76;
const DONE_MS = 300;

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedRect = Animated.createAnimatedComponent(Rect);
const AnimatedPath = Animated.createAnimatedComponent(Path);

const vibrate = (pattern) => {
  if (Platform.OS === "android") Vibration.vibrate(pattern);
};

const clearIfSame = (id) => {
  if (get()?.id === id) put(null);
};

export const SaveDialogHost = () => {
  const state = useSaveStore((s) => s.state);
  const { currentTheme: theme } = useTheme();
  const c = theme.colors;
  const s = dialogStyles(theme);

  const open = useSharedValue(0);
  const armed = useSharedValue(0);
  const ring = useSharedValue(0);
  const done = useSharedValue(0);

  const phase = state?.phase;
  const id = state?.id;

  useEffect(() => {
    if (!id) return;
    done.value = 0;
    ring.value = 0;
    armed.value = 0;
    open.value = withTiming(1, { duration: OPEN_MS, easing: EMPHASIZED });
  }, [id]);

  useEffect(() => {
    if (phase === "saving") {
      armed.value = withTiming(1, { duration: 140, easing: EMPHASIZED });
      ring.value = withSequence(
        withTiming(0.85, { duration: 600, easing: Easing.out(Easing.quad) }),
        withTiming(0.97, { duration: 12000, easing: Easing.out(Easing.quad) }),
      );
    }
    if (phase === "done") {
      armed.value = withTiming(1, { duration: 120, easing: EMPHASIZED });
      ring.value = withTiming(1, { duration: 120, easing: EMPHASIZED });
      done.value = withTiming(1, { duration: DONE_MS, easing: Easing.out(Easing.cubic) }, (f) => f && runOnJS(vibrate)([0, 10, 70, 16]));
      // The hold and close run on the UI thread, so they stay smooth while the screen
      // underneath navigates away (a JS setTimeout would stall behind that work).
      // Opening first keeps a card that starts straight at "done" (succeed() with no confirm) visible;
      // when the card is already open that step changes nothing.
      open.value = withSequence(
        withTiming(1, { duration: OPEN_MS, easing: EMPHASIZED }),
        withDelay(
          DONE_MS + state.hold - OPEN_MS,
          withTiming(0, { duration: CLOSE_MS, easing: EMPHASIZED }, (f) => f && runOnJS(clearIfSame)(id)),
        ),
      );
    }
  }, [phase, id]);

  const ringProps = useAnimatedProps(() => ({ strokeDashoffset: RING * (1 - ring.value) }));
  const softProps = useAnimatedProps(() => ({ ...tileShape(done.value), opacity: 1 - armed.value }));
  const solidProps = useAnimatedProps(() => ({ ...tileShape(done.value), opacity: armed.value }));
  const checkProps = useAnimatedProps(() => ({
    strokeDashoffset: CHECK_LEN * (1 - interpolate(done.value, [0.5, 1], [0, 1], Extrapolation.CLAMP)),
  }));
  const softIcon = useAnimatedStyle(() => ({ opacity: iconLeft(done.value) * (1 - armed.value) }));
  const solidIcon = useAnimatedStyle(() => ({
    opacity: iconLeft(done.value) * armed.value,
    transform: [{ scale: 0.6 + 0.4 * iconLeft(done.value) }],
  }));
  const card = useAnimatedStyle(() => cardMotion(open.value));
  const backdrop = useAnimatedStyle(() => ({ opacity: open.value }));

  if (!state) return null;

  const tone = toneColors(c, state.tone);
  const asking = phase === "ask";
  const half = (state.confirm?.label || "").length > 10 ? styles.fit : { flex: 1 };
  const cancel = () => {
    if (!asking) return;
    const onCancel = state.onCancel;
    open.value = withTiming(0, { duration: CLOSE_MS, easing: EMPHASIZED }, (f) => f && runOnJS(clearIfSame)(id));
    onCancel?.();
  };
  const confirm = () => {
    if (!asking) return;
    vibrate(10);
    const onConfirm = state.onConfirm;
    saveStatus.begin({ title: "Saving" });
    onConfirm?.();
  };

  return (
    <AppModal transparent visible animationType="none" statusBarTranslucent onRequestClose={cancel}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: c.backdrop }, backdrop]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={cancel} accessibilityLabel="Close" disabled={!asking} />
      </Animated.View>
      <View style={s.center} pointerEvents="box-none">
        <Animated.View style={[s.card, card]} layout={LinearTransition.duration(160).easing(EMPHASIZED)} accessibilityViewIsModal>
          <View style={s.art}>
            <View style={styles.artBox}>
              <Svg width={120} height={120} viewBox="0 0 120 120">
                <Circle cx={60} cy={60} r={R} stroke={c.surfaceVariant} strokeWidth={5} fill="none" />
                <AnimatedCircle
                  cx={60}
                  cy={60}
                  r={R}
                  stroke={tone.solid}
                  strokeWidth={5}
                  strokeLinecap="round"
                  fill="none"
                  strokeDasharray={`${RING} ${RING}`}
                  animatedProps={ringProps}
                  transform="rotate(-90 60 60)"
                />
                <AnimatedRect fill={tone.tint} animatedProps={softProps} />
                <AnimatedRect fill={tone.solid} animatedProps={solidProps} />
                <AnimatedPath
                  d={CHECK}
                  stroke={tone.onSolid}
                  strokeWidth={5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill="none"
                  strokeDasharray={`${CHECK_LEN} ${CHECK_LEN}`}
                  animatedProps={checkProps}
                />
              </Svg>
              <Animated.View style={[styles.icon, softIcon]} pointerEvents="none">
                <Icon source={state.icon} size={26} color={tone.ink} />
              </Animated.View>
              <Animated.View style={[styles.icon, solidIcon]} pointerEvents="none">
                <Icon source={state.icon} size={26} color={tone.onSolid} />
              </Animated.View>
            </View>
          </View>

          <Animated.View
            key={`${id}-${phase}`}
            entering={FadeIn.duration(140)}
            accessibilityLiveRegion="polite"
          >
            <Text style={s.title}>{state.title}</Text>
            {!!state.body && <Text style={s.body}>{state.body}</Text>}
          </Animated.View>

          {asking && (
            <View style={s.actions}>
              <Button label="Cancel" variant="cancel" onPress={cancel} style={half} />
              <Button
                label={state.confirm?.label || "Save"}
                icon={state.confirm?.icon || "check"}
                variant={state.tone === "clay" ? "danger" : "primary"}
                onPress={confirm}
                style={half}
              />
            </View>
          )}
        </Animated.View>
      </View>
    </AppModal>
  );
};

const tileShape = (d) => {
  "worklet";
  const t = EMPHASIZED_FN(interpolate(d, [0.15, 0.55], [0, 1], Extrapolation.CLAMP));
  const size = TILE + (DISC - TILE) * t;
  return { x: 60 - size / 2, y: 60 - size / 2, width: size, height: size, rx: 16 + (DISC / 2 - 16) * t };
};
const iconLeft = (d) => {
  "worklet";
  return 1 - interpolate(d, [0, 0.25], [0, 1], Extrapolation.CLAMP);
};

const styles = StyleSheet.create({
  fit: { flexGrow: 1, flexShrink: 1, paddingHorizontal: 12 },
  artBox: { width: 120, height: 120, alignItems: "center", justifyContent: "center" },
  icon: { position: "absolute", alignItems: "center", justifyContent: "center" },
});

export default SaveDialogHost;
