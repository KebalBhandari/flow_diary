import { useEffect, useState } from "react";
import { View, StyleSheet, Pressable, ScrollView, useWindowDimensions } from "react-native";
import { AppModal } from "./AppModal";
import { Text } from "react-native-paper";
import Animated, { FadeIn, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import useTheme from "../store/themeStore";
import { type } from "../config/theme";
import { Button } from "./ui";
import { IconChoice } from "./IconChoice";
import { AVATAR_ICON_GROUPS } from "../utils/avatars";
import { CLOSE_MS, DIALOG_MAX, EMPHASIZED, OPEN_MS, cardMotion, dialogStyles } from "./dialogKit";

const COLS = 6;
const GAP = 8;
const CARD_PAD = 24;

export const AvatarIconDialog = ({ visible, value, color, onPick, onClose }) => {
  const { currentTheme: theme } = useTheme();
  const c = theme.colors;
  const d = dialogStyles(theme);
  const s = getStyles(theme);
  const { width } = useWindowDimensions();
  const cell = Math.floor((Math.min(width - 48, DIALOG_MAX) - CARD_PAD * 2 - GAP * (COLS - 1)) / COLS);

  const startGroup = () => AVATAR_ICON_GROUPS.find((g) => g.icons.includes(value))?.key || AVATAR_ICON_GROUPS[0].key;
  const [mounted, setMounted] = useState(visible);
  const [group, setGroup] = useState(startGroup);
  const open = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      setGroup(startGroup());
      setMounted(true);
      open.value = withTiming(1, { duration: OPEN_MS, easing: EMPHASIZED });
    } else if (mounted) {
      open.value = withTiming(0, { duration: CLOSE_MS, easing: EMPHASIZED }, (f) => f && runOnJS(setMounted)(false));
    }
  }, [visible]);

  const card = useAnimatedStyle(() => cardMotion(open.value));
  const backdrop = useAnimatedStyle(() => ({ opacity: open.value }));

  if (!mounted) return null;
  const icons = AVATAR_ICON_GROUPS.find((g) => g.key === group)?.icons || [];

  return (
    <AppModal transparent visible animationType="none" statusBarTranslucent onRequestClose={onClose}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: c.backdrop }, backdrop]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
      </Animated.View>
      <View style={d.center} pointerEvents="box-none">
        <Animated.View style={[d.card, card]} accessibilityViewIsModal>
          <Text style={[d.title, s.title]}>Choose an icon</Text>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.groupsBleed} contentContainerStyle={s.groups}>
            {AVATAR_ICON_GROUPS.map((g) => {
              const on = g.key === group;
              return (
                <Pressable
                  key={g.key}
                  onPress={() => setGroup(g.key)}
                  style={[s.group, on && s.groupOn]}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: on }}
                >
                  <Text style={[s.groupLabel, on && s.groupLabelOn]}>{g.label}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <Animated.View key={group} entering={FadeIn.duration(140)} style={s.grid}>
            {icons.map((icon) => (
              <IconChoice
                key={icon}
                icon={icon}
                selected={icon === value}
                color={color}
                size={cell}
                iconSize={22}
                onPress={() => onPick(icon)}
              />
            ))}
          </Animated.View>

          <View style={d.actions}>
            <Button label="Close" variant="cancel" onPress={onClose} style={{ flex: 1 }} />
          </View>
        </Animated.View>
      </View>
    </AppModal>
  );
};

const getStyles = (theme) => {
  const c = theme.colors;
  return StyleSheet.create({
    title: { textAlign: "left" },
    groupsBleed: { marginHorizontal: -CARD_PAD, marginTop: 16, marginBottom: 16, flexGrow: 0 },
    groups: { paddingHorizontal: CARD_PAD, gap: 8 },
    group: {
      height: 32,
      paddingHorizontal: 12,
      borderRadius: 10,
      justifyContent: "center",
      backgroundColor: c.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: c.outline,
    },
    groupOn: { backgroundColor: c.onSurface, borderColor: c.onSurface },
    groupLabel: { fontFamily: type.uiMedium, fontSize: 13, color: c.onSurfaceVariant },
    groupLabelOn: { color: c.surface },
    grid: { flexDirection: "row", flexWrap: "wrap", gap: GAP },
  });
};

export default AvatarIconDialog;
