import { useEffect, useState } from "react";
import { View, StyleSheet, Pressable, Platform, Vibration } from "react-native";
import { AppModal } from "./AppModal";
import { Text } from "react-native-paper";
import Animated, {
  Easing,
  FadeIn,
  LinearTransition,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import useTheme from "../store/themeStore";
import { type } from "../config/theme";
import { Button } from "./ui";
import { LockArt } from "./LockArt";

const emphasized = Easing.bezier(0.2, 0, 0, 1);

const vibrate = (pattern) => {
  if (Platform.OS === "android") Vibration.vibrate(pattern);
};

const COPY = {
  change: {
    ask: ["Change your PIN?", "Your old PIN stops working right away. Use the new one the next time you open Flow Diary"],
    confirm: { label: "Change PIN", icon: "lock-reset" },
    saving: ["Saving your new PIN", "This takes a moment"],
    done: ["PIN updated", "Use your new PIN the next time you open Flow Diary"],
  },
  create: {
    ask: ["Turn on app lock?", "You'll need this PIN to open Flow Diary. It can't be recovered if you forget it"],
    confirm: { label: "Turn on", icon: "lock" },
    saving: ["Turning on app lock", "This takes a moment"],
    done: ["App lock is on", "Flow Diary will ask for your PIN each time it opens"],
  },
};

export const PinSaveDialog = ({ visible, mode = "change", onConfirm, onCancel, onFinish }) => {
  const { currentTheme: theme } = useTheme();
  const c = theme.colors;
  const s = getStyles(theme);
  const copy = COPY[mode] || COPY.change;

  const [mounted, setMounted] = useState(visible);
  const [phase, setPhase] = useState("ask");

  const open = useSharedValue(0);
  const ring = useSharedValue(0);
  const lift = useSharedValue(0);
  const done = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      setPhase("ask");
      ring.value = 0;
      done.value = 0;
      lift.value = 0;
      setMounted(true);
      open.value = withTiming(1, { duration: 180, easing: emphasized });
      lift.value = withTiming(1, { duration: 300, easing: emphasized });
    } else if (mounted) {
      open.value = withTiming(0, { duration: 140, easing: emphasized }, (f) => f && runOnJS(setMounted)(false));
    }
  }, [visible]);

  const card = useAnimatedStyle(() => ({
    opacity: open.value,
    transform: [{ translateY: (1 - open.value) * 16 }, { scale: 0.96 + open.value * 0.04 }],
  }));
  const backdrop = useAnimatedStyle(() => ({ opacity: open.value }));

  if (!mounted) return null;

  const finishMorph = () => {
    vibrate([0, 10, 70, 16]);
    setPhase("done");
  };

  const confirm = async () => {
    setPhase("saving");
    vibrate(10);
    ring.value = withTiming(0.85, { duration: 700, easing: Easing.out(Easing.quad) });
    const ok = await onConfirm();
    if (!ok) return;

    ring.value = withTiming(1, { duration: 140, easing: emphasized });
    lift.value = withTiming(0, { duration: 180, easing: Easing.in(Easing.quad) }, (f) => f && runOnJS(vibrate)(12));
    done.value = withTiming(1, { duration: 480, easing: Easing.linear }, (f) => f && runOnJS(finishMorph)());
  };

  const [title, body] = phase === "ask" ? copy.ask : phase === "saving" ? copy.saving : copy.done;
  const dismissable = phase === "ask";

  return (
    <AppModal transparent visible animationType="none" statusBarTranslucent onRequestClose={() => dismissable && onCancel()}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: c.backdrop }, backdrop]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => dismissable && onCancel()} accessibilityLabel="Close" />
      </Animated.View>
      <View style={s.center} pointerEvents="box-none">
        <Animated.View style={[s.card, card]} layout={LinearTransition.duration(200)} accessibilityViewIsModal>
          <View style={s.art}>
            <LockArt ring={ring} lift={lift} done={done} c={c} />
          </View>

          <Animated.View key={phase} entering={FadeIn.duration(220)} accessibilityLiveRegion="polite">
            <Text style={s.title}>{title}</Text>
            <Text style={s.body}>{body}</Text>
          </Animated.View>

          {phase === "ask" && (
            <Animated.View style={s.actions}>
              <Button label="Cancel" variant="cancel" onPress={onCancel} style={{ flex: 1 }} />
              <Button label={copy.confirm.label} icon={copy.confirm.icon} onPress={confirm} style={{ flex: 1 }} />
            </Animated.View>
          )}
          {phase === "done" && (
            <Animated.View style={s.actions} entering={FadeIn.duration(240).delay(80)}>
              <Button label="Done" icon="check" onPress={onFinish} style={{ flex: 1 }} />
            </Animated.View>
          )}
        </Animated.View>
      </View>
    </AppModal>
  );
};

const getStyles = (theme) => {
  const c = theme.colors;
  return StyleSheet.create({
    center: { flex: 1, justifyContent: "center", padding: 24 },
    card: { borderRadius: 24, padding: 24, backgroundColor: c.surface },
    art: { alignItems: "center", marginBottom: 16 },
    title: { fontFamily: type.uiSemiBold, fontSize: 20, lineHeight: 28, color: c.onSurface, textAlign: "center" },
    body: { fontFamily: type.ui, fontSize: 14, lineHeight: 21, color: c.onSurfaceVariant, textAlign: "center", marginTop: 8 },
    actions: { flexDirection: "row", gap: 8, marginTop: 24 },
  });
};

export default PinSaveDialog;
