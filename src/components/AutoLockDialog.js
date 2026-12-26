import { useEffect, useState } from "react";
import { View, StyleSheet, Pressable, Platform, Vibration } from "react-native";
import { AppModal } from "./AppModal";
import { Text } from "react-native-paper";
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  LinearTransition,
  runOnJS,
  useDerivedValue,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { Gesture, GestureDetector, GestureHandlerRootView } from "react-native-gesture-handler";
import { LockArt } from "./LockArt";
import useTheme from "../store/themeStore";
import { type } from "../config/theme";
import { Button } from "./ui";

export const AUTO_LOCK_OPTIONS = [
  { seconds: 0, label: "Immediately", tick: "Now", hint: "Locks the moment you switch away" },
  { seconds: 30, label: "After 30 seconds", tick: "30s", hint: "Time to copy a code or answer a message" },
  { seconds: 60, label: "After 1 minute", tick: "1m", hint: "A short break without unlocking again" },
  { seconds: 300, label: "After 5 minutes", tick: "5m", hint: "Fewest unlocks, for a phone only you use" },
];

const LAST = AUTO_LOCK_OPTIONS.length - 1;
const emphasized = Easing.bezier(0.2, 0, 0, 1);
const THUMB = 28;

const tick = (ms = 8) => {
  if (Platform.OS === "android") Vibration.vibrate(ms);
};



const indexOf = (seconds) => Math.max(0, AUTO_LOCK_OPTIONS.findIndex((o) => o.seconds === seconds));

export const AutoLockDialog = ({ visible, value, onSave, onClose }) => {
  const { currentTheme: theme } = useTheme();
  const c = theme.colors;
  const s = getStyles(theme);

  const [mounted, setMounted] = useState(visible);
  const [index, setIndex] = useState(indexOf(value));
  const [trackW, setTrackW] = useState(0);
  const [saved, setSaved] = useState(false);

  const open = useSharedValue(0);
  const step = useSharedValue(indexOf(value));
  const lastStep = useSharedValue(indexOf(value));
  const pressed = useSharedValue(0);
  const startStep = useSharedValue(0);
  const done = useSharedValue(0);
  const ringFill = useDerivedValue(() => step.value / LAST);
  const lift = useDerivedValue(() => (Math.min(1, step.value) * 5 + (step.value / LAST) * 3) / 8);

  useEffect(() => {
    if (visible) {
      const i = indexOf(value);
      setIndex(i);
      step.value = i;
      lastStep.value = i;
      done.value = 0;
      setSaved(false);
      setMounted(true);
      open.value = withTiming(1, { duration: 180, easing: emphasized });
    } else if (mounted) {
      open.value = withTiming(0, { duration: 140, easing: emphasized }, (done) => done && runOnJS(setMounted)(false));
    }
  }, [visible]);

  const onStep = (i) => {
    setIndex(i);
    tick();
  };

  const settle = (i) => {
    "worklet";
    step.value = withTiming(i, { duration: 200, easing: emphasized });
    if (i !== lastStep.value) {
      lastStep.value = i;
      runOnJS(onStep)(i);
    }
  };

  const usable = Math.max(1, trackW - THUMB);
  const pan = Gesture.Pan()
    .minDistance(0)
    .onBegin((e) => {
      pressed.value = withTiming(1, { duration: 120 });
      const atTouch = Math.min(LAST, Math.max(0, ((e.x - THUMB / 2) / usable) * LAST));
      if (Math.abs(atTouch - step.value) > 0.5) {
        const nearest = Math.round(atTouch);
        step.value = withTiming(nearest, { duration: 160, easing: emphasized });
        startStep.value = nearest;
        if (nearest !== lastStep.value) {
          lastStep.value = nearest;
          runOnJS(onStep)(nearest);
        }
      } else {
        startStep.value = step.value;
      }
    })
    .onUpdate((e) => {
      const next = Math.min(LAST, Math.max(0, startStep.value + (e.translationX / usable) * LAST));
      step.value = next;
      const nearest = Math.round(next);
      if (nearest !== lastStep.value) {
        lastStep.value = nearest;
        runOnJS(onStep)(nearest);
      }
    })
    .onFinalize(() => {
      pressed.value = withTiming(0, { duration: 160 });
      settle(Math.round(step.value));
    });

  const gesture = pan;

  const thumb = useAnimatedStyle(() => ({
    transform: [{ translateX: (step.value / LAST) * usable }, { scale: 1 + pressed.value * 0.15 }],
  }));
  // Scales a full-width bar instead of animating width, so dragging never triggers layout.
  const fill = useAnimatedStyle(() => ({ transform: [{ scaleX: ((step.value / LAST) * usable + THUMB / 2) / Math.max(1, trackW) }] }));
  const card = useAnimatedStyle(() => ({
    opacity: open.value,
    transform: [{ translateY: (1 - open.value) * 16 }, { scale: 0.96 + open.value * 0.04 }],
  }));
  const backdrop = useAnimatedStyle(() => ({ opacity: open.value }));

  if (!mounted) return null;
  const option = AUTO_LOCK_OPTIONS[index];

  const save = () => {
    if (saved) return;
    tick(14);
    onSave(option.seconds);
    setSaved(true);
    done.value = withTiming(1, { duration: 480, easing: Easing.linear }, (finished) => {
      if (finished) runOnJS(afterSave)();
    });
  };
  const afterSave = () => {
    if (Platform.OS === "android") Vibration.vibrate([0, 10, 70, 16]);
    setTimeout(onClose, 400);
  };

  const nudge = (d) => {
    const i = Math.min(LAST, Math.max(0, index + d));
    step.value = withTiming(i, { duration: 200, easing: emphasized });
    lastStep.value = i;
    onStep(i);
  };

  return (
    <AppModal transparent visible animationType="none" statusBarTranslucent onRequestClose={onClose}>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: c.backdrop }, backdrop]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
        </Animated.View>
        <View style={s.center} pointerEvents="box-none">
          <Animated.View style={[s.card, card]} layout={LinearTransition.duration(200)} accessibilityViewIsModal>
            <View style={s.art}>
              <LockArt ring={ringFill} lift={lift} done={done} c={c} marks={LAST} />
            </View>

            <Text style={s.title}>{saved ? "Auto-lock saved" : "Lock the app"}</Text>
            <View style={s.valueBox}>
              <Animated.Text
                key={`${index}-${saved}`}
                entering={FadeIn.duration(200)}
                style={s.value}
                numberOfLines={1}
              >
                {option.label}
              </Animated.Text>
            </View>
            <Text style={s.hint}>
              {saved
                ? option.seconds === 0
                  ? "Flow Diary locks each time you leave it"
                  : `Come back within ${option.label.replace("After ", "")} and it opens without your PIN`
                : option.hint}
            </Text>

            {!saved && (
              <Animated.View exiting={FadeOut.duration(180)}>
                <GestureDetector gesture={gesture}>
                  <View
                    style={s.track}
                    onLayout={(e) => setTrackW(e.nativeEvent.layout.width)}
                    accessible
                    accessibilityRole="adjustable"
                    accessibilityLabel="Lock after"
                    accessibilityValue={{ text: option.label }}
                    accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
                    onAccessibilityAction={(e) => nudge(e.nativeEvent.actionName === "increment" ? 1 : -1)}
                  >
                    <View style={s.rail} />
                    <Animated.View style={[s.railFill, fill]} />
                    {trackW > 0 &&
                      AUTO_LOCK_OPTIONS.map((o, i) => (
                        <View
                          key={o.seconds}
                          style={[s.stop, { left: THUMB / 2 - 3 + (i / LAST) * usable }, i <= index && { backgroundColor: c.onPrimary }]}
                        />
                      ))}
                    <Animated.View style={[s.thumb, thumb]} />
                  </View>
                </GestureDetector>

                <View style={s.ticks}>
                  {AUTO_LOCK_OPTIONS.map((o, i) => (
                    <Text key={o.seconds} style={[s.tick, i === index && s.tickOn]}>
                      {o.tick}
                    </Text>
                  ))}
                </View>

                <View style={s.actions}>
                  <Button label="Cancel" variant="cancel" onPress={onClose} style={{ flex: 1 }} />
                  <Button label="Save" icon="check" onPress={save} style={{ flex: 1 }} />
                </View>
              </Animated.View>
            )}
          </Animated.View>
        </View>
      </GestureHandlerRootView>
    </AppModal>
  );
};

const getStyles = (theme) => {
  const c = theme.colors;
  const muted = c.muted || c.onSurfaceVariant;
  return StyleSheet.create({
    center: { flex: 1, justifyContent: "center", padding: 24 },
    card: { borderRadius: 24, padding: 24, backgroundColor: c.surface },
    art: { alignItems: "center", marginBottom: 12 },
    title: { fontFamily: type.ui, fontSize: 14, lineHeight: 20, color: c.onSurfaceVariant, textAlign: "center" },
    valueBox: { height: 28, marginTop: 4, justifyContent: "center" },
    value: { fontFamily: type.uiSemiBold, fontSize: 22, lineHeight: 28, color: c.onSurface, textAlign: "center" },
    hint: { fontFamily: type.ui, fontSize: 13, lineHeight: 20, color: muted, textAlign: "center", marginTop: 4, minHeight: 20 },

    track: { height: 44, justifyContent: "center", marginTop: 20 },
    rail: { position: "absolute", left: 0, right: 0, height: 8, borderRadius: 4, backgroundColor: c.surfaceVariant },
    railFill: { position: "absolute", left: 0, right: 0, height: 8, borderRadius: 4, backgroundColor: c.primary, transformOrigin: "left" },
    stop: { position: "absolute", width: 6, height: 6, borderRadius: 3, backgroundColor: c.outline },
    thumb: {
      position: "absolute",
      left: 0,
      width: THUMB,
      height: THUMB,
      borderRadius: THUMB / 2,
      backgroundColor: c.surface,
      borderWidth: 6,
      borderColor: c.primary,
    },
    ticks: { flexDirection: "row", justifyContent: "space-between", marginTop: 4, paddingHorizontal: 2 },
    tick: { width: THUMB, textAlign: "center", fontFamily: type.mono, fontSize: 12, lineHeight: 16, color: muted },
    tickOn: { color: c.primary, fontFamily: type.monoMedium },

    actions: { flexDirection: "row", gap: 8, marginTop: 24 },
  });
};

export default AutoLockDialog;
