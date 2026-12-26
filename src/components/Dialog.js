import { useEffect } from "react";
import { View, StyleSheet, Pressable, TouchableOpacity } from "react-native";
import { AppModal } from "./AppModal";
import { Text, Icon } from "react-native-paper";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { create } from "zustand";
import useTheme from "../store/themeStore";
import { Button } from "./ui";
import { EMPHASIZED, OPEN_MS, cardMotion, dialogStyles, toneColors } from "./dialogKit";

const useDialogStore = create((set) => ({
  dialog: null,
  open: (dialog) => set({ dialog }),
  close: () => set({ dialog: null }),
}));

export const showDialog = (dialog) => useDialogStore.getState().open(dialog);
export const isDialogOpen = () => !!useDialogStore.getState().dialog;
export const hideDialog = () => useDialogStore.getState().close();

export const DialogHost = () => {
  const dialog = useDialogStore((s) => s.dialog);
  const close = useDialogStore((s) => s.close);
  const { currentTheme: theme } = useTheme();
  const c = theme.colors;
  const s = dialogStyles(theme);
  const t = useSharedValue(0);

  useEffect(() => {
    t.value = dialog ? withTiming(1, { duration: OPEN_MS, easing: EMPHASIZED }) : 0;
  }, [dialog]);

  const cardStyle = useAnimatedStyle(() => cardMotion(t.value));
  const backdropStyle = useAnimatedStyle(() => ({ opacity: t.value }));

  if (!dialog) return null;

  const { tint, ink } = toneColors(c, dialog.tone);
  const actions = dialog.actions?.length ? dialog.actions : [{ label: "OK" }];
  const cancelable = dialog.cancelable !== false;
  const stacked = actions.length > 2 || actions.some((a) => (a.label || "").length > 14);

  const dismiss = () => {
    if (!cancelable) return;
    close();
    dialog.onDismiss?.();
  };
  const press = (action) => {
    close();
    action.onPress?.();
  };

  return (
    <AppModal overLock={!!dialog.overLock} transparent visible animationType="none" statusBarTranslucent onRequestClose={dismiss}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: c.backdrop }, backdropStyle]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={dismiss} accessibilityLabel="Close" />
      </Animated.View>
      <View style={s.center} pointerEvents="box-none">
        <Animated.View style={[s.card, cardStyle]} accessibilityRole="alert" accessibilityViewIsModal>
          {!!dialog.closeButton && (
            <TouchableOpacity style={styles.close} onPress={dismiss} hitSlop={4} activeOpacity={0.6} accessibilityRole="button" accessibilityLabel="Close">
              <Icon source="close" size={22} color={c.onSurfaceVariant} />
            </TouchableOpacity>
          )}
          {!!dialog.icon && (
            <View style={s.art}>
              <View style={[styles.tile, { backgroundColor: tint }]}>
                <Icon source={dialog.icon} size={24} color={ink} />
              </View>
            </View>
          )}
          <Text style={s.title}>{dialog.title}</Text>
          {!!dialog.message && <Text style={s.body}>{dialog.message}</Text>}
          <View style={[s.actions, stacked && s.actionsStacked]}>
            {(stacked ? [...actions].reverse() : actions).map((a, i) => (
              <Button
                key={`${a.label}-${i}`}
                label={a.label}
                icon={a.icon}
                variant={a.style === "destructive" ? "danger" : a.style || "primary"}
                onPress={() => press(a)}
                style={stacked ? null : dialog.closeButton ? styles.fit : { flex: 1 }}
              />
            ))}
          </View>
        </Animated.View>
      </View>
    </AppModal>
  );
};

const styles = StyleSheet.create({
  close: { position: "absolute", top: 12, right: 12, width: 40, height: 40, alignItems: "center", justifyContent: "center", zIndex: 1 },
  fit: { flexGrow: 1, flexShrink: 1, paddingHorizontal: 12 },
  tile: { width: 56, height: 56, borderRadius: 16, alignItems: "center", justifyContent: "center" },
});

export default DialogHost;

export const appAlert = (title, message, buttons, options) => {
  const list = buttons?.length ? buttons : [{ text: "OK" }];
  const destructive = list.some((b) => b.style === "destructive");
  const failed = /went wrong|failed|error|could not|couldn't|not updated/i.test(title || "");
  const done = /restored|saved|exported|updated|deleted|done|created/i.test(title || "");
  showDialog({
    title,
    message,
    icon: destructive ? "alert-outline" : failed ? "alert-circle-outline" : done ? "check-circle-outline" : "information-outline",
    tone: destructive || failed ? "clay" : "moss",
    cancelable: options?.cancelable !== false,
    actions: list.map((b) => ({
      label: b.text || "OK",
      style: b.style === "cancel" ? "cancel" : b.style === "destructive" ? "destructive" : "primary",
      onPress: b.onPress,
    })),
  });
};
