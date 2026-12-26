import { useRef, useState } from "react";
import { TextInput, Pressable, StyleSheet } from "react-native";
import { Icon } from "react-native-paper";
import Animated, { Easing, FadeIn, FadeOut, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import useTheme from "../store/themeStore";
import { useTabletType } from "../hooks/useLayout";
import { type } from "../config/theme";

const ease = Easing.bezier(0.2, 0, 0, 1);

export const SearchField = ({ value, onChangeText, placeholder = "Search", style, autoFocus, onSubmitEditing }) => {
  const { currentTheme: theme } = useTheme();
  const c = theme.colors;
  const s = useTabletType(getStyles(theme));
  const input = useRef(null);
  const [focused, setFocused] = useState(false);
  const f = useSharedValue(0);

  const setFocus = (on) => {
    setFocused(on);
    f.value = withTiming(on ? 1 : 0, { duration: 160, easing: ease });
  };

  const ring = useAnimatedStyle(() => ({ opacity: f.value }));

  return (
    <Pressable style={[s.box, style]} onPress={() => input.current?.focus()} accessible={false}>
      <Icon source="magnify" size={20} color={focused ? c.primary : c.onSurfaceVariant} />
      <TextInput
        ref={input}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={c.muted || c.onSurfaceVariant}
        style={s.input}
        autoFocus={autoFocus}
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
        selectionColor={c.primary}
        cursorColor={c.primary}
        onFocus={() => setFocus(true)}
        onBlur={() => setFocus(false)}
        onSubmitEditing={onSubmitEditing}
        accessibilityLabel={placeholder}
      />
      {!!value && (
        <Animated.View entering={FadeIn.duration(140)} exiting={FadeOut.duration(120)}>
          <Pressable
            onPress={() => {
              onChangeText("");
              input.current?.focus();
            }}
            hitSlop={10}
            style={s.clear}
            accessibilityRole="button"
            accessibilityLabel="Clear search"
          >
            <Icon source="close" size={14} color={c.onSurfaceVariant} />
          </Pressable>
        </Animated.View>
      )}
      <Animated.View pointerEvents="none" style={[s.ring, ring]} />
    </Pressable>
  );
};

const getStyles = (theme) => {
  const c = theme.colors;
  return StyleSheet.create({
    box: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      height: 48,
      paddingHorizontal: 14,
      borderRadius: 14,
      backgroundColor: theme.isDark ? c.surfaceVariant : c.surface,
      borderWidth: 1,
      borderColor: c.outline,
    },
    input: {
      flex: 1,
      height: "100%",
      paddingVertical: 0,
      fontFamily: type.ui,
      fontSize: 15,
      color: c.onSurface,
    },
    clear: {
      width: 22,
      height: 22,
      borderRadius: 11,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.isDark ? c.surface : c.surfaceVariant,
    },
    ring: {
      ...StyleSheet.absoluteFill,
      margin: -1,
      borderRadius: 14,
      borderWidth: 1.5,
      borderColor: c.primary,
    },
  });
};

export default SearchField;
