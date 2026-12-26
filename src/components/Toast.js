import { useEffect } from "react";
import { StyleSheet } from "react-native";
import { Text, Icon } from "react-native-paper";
import { create } from "zustand";
import Animated, { Easing, runOnJS, useAnimatedStyle, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import useTheme from "../store/themeStore";
import { type } from "../config/theme";

const ease = Easing.bezier(0.22, 1, 0.36, 1);
const SHOW_MS = 1800;

const useToastStore = create((set) => ({
  toast: null,
  show: (toast) => set({ toast: { ...toast, id: Date.now() } }),
  clear: () => set({ toast: null }),
}));

export const showToast = (message, options = {}) => useToastStore.getState().show({ message, ...options });

const ICONS = { success: "check-circle", neutral: "information", danger: "delete" };

export const ToastHost = () => {
  const toast = useToastStore((s) => s.toast);
  const clear = useToastStore((s) => s.clear);
  const { currentTheme: theme } = useTheme();
  const insets = useSafeAreaInsets();
  const t = useSharedValue(0);

  useEffect(() => {
    if (!toast) return;
    t.value = 0;
    t.value = withTiming(1, { duration: 220, easing: ease }, () => {
      t.value = withDelay(
        SHOW_MS,
        withTiming(0, { duration: 200, easing: ease }, (done) => {
          if (done) runOnJS(clear)();
        }),
      );
    });
  }, [toast?.id]);

  const style = useAnimatedStyle(() => ({
    opacity: t.value,
    transform: [{ translateY: (1 - t.value) * 8 }],
  }));

  if (!toast) return null;

  const dark = theme.isDark;
  const bg = dark ? "#E9ECE8" : "#161A17";
  const fg = dark ? "#161A17" : "#F6F7F5";
  const iconColor = toast.tone === "danger" ? (dark ? "#B54A33" : "#E08670") : dark ? "#3F6B4C" : "#93BF9C";

  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.toast, { backgroundColor: bg, bottom: insets.bottom + 88 }, style]}
      accessibilityLiveRegion="polite"
      accessibilityRole="alert"
    >
      <Icon source={ICONS[toast.tone] || ICONS.success} size={18} color={iconColor} />
      <Text style={[styles.text, { color: fg }]} numberOfLines={2}>
        {toast.message}
      </Text>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  toast: {
    position: "absolute",
    alignSelf: "center",
    maxWidth: "88%",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
  },
  text: { flexShrink: 1, maxWidth: 480, fontFamily: type.uiMedium, fontSize: 14, lineHeight: 20 },
});

export default ToastHost;
