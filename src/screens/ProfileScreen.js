import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Pressable,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { Text, Icon } from "react-native-paper";
import Animated, {
  FadeIn,
  FadeOut,
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { File } from "expo-file-system";
import useTheme from "../store/themeStore";
import { usePageWidth, useTabletType, useTwoColumns, useLayout } from "../hooks/useLayout";
import useAuthStore from "../store/authStore";
import { type } from "../config/theme";
import { StackHeader, Field } from "../components/ui";
import CurrencyPickerModal from "../components/CurrencyPickerModal";
import { AvatarIconDialog } from "../components/AvatarIconDialog";
import { IconChoice } from "../components/IconChoice";
import { EMPHASIZED } from "../components/dialogKit";
import { generateName } from "../utils/nameGenerator";
import { ProfileAvatar, AVATAR_ICON_GROUPS, AVATAR_COLORS, AVATAR_COLOR_NAMES } from "../components/ProfileAvatar";
import { CURRENCY_OPTIONS } from "../utils/currencyConverter";
import { PAGE_EDGE } from "../components/SectionHeader";

const COLS = 6;
const GAP = 8;
const HERO_W = 96;
const HERO_TABLET = 128;
const COLOR_COLS = 5;
const CARD_PAD = 20;
const PANE_GAP = 24;
const RIGHT_SHARE = 1.2;
const TILE_GAP = 10;

const similarTo = (icon) => {
  const list = (AVATAR_ICON_GROUPS.find((g) => g.icons.includes(icon)) || AVATAR_ICON_GROUPS[0]).icons;
  const at = Math.max(0, list.indexOf(icon));
  return [0, 1, 2, 3].map((k) => list[(at + k) % list.length]);
};
const sameIcon = (a, b) => a?.kind === b?.kind && a?.icon === b?.icon && a?.color === b?.color && a?.uri === b?.uri;
const isOurCopy = (uri) => !!uri && uri.includes("avatar-");
const removeFile = (uri) => {
  try {
    new File(uri).delete();
  } catch (e) {}
};

const ProfileScreen = ({ navigation }) => {
  const { currentTheme: theme } = useTheme();
  const c = theme.colors;
  const s = useTabletType(getStyles(theme));
  const pageWidth = usePageWidth();
  const twoColumns = useTwoColumns();
  const { isTablet } = useLayout();
  const share = (pageWidth - PAGE_EDGE * 2 - PANE_GAP) / (1 + RIGHT_SHARE);
  const inner = CARD_PAD * 2 + 2;
  const cell = twoColumns
    ? Math.min(60, Math.floor((share - inner - GAP * (COLOR_COLS - 1)) / COLOR_COLS))
    : Math.min(64, Math.floor((pageWidth - PAGE_EDGE - GAP * COLS) / (COLS + 0.5)));
  const gridWidth = share * RIGHT_SHARE - inner;
  const perRow = Math.max(1, Math.floor((gridWidth + TILE_GAP) / (56 + TILE_GAP)));
  const tile = Math.floor((gridWidth - TILE_GAP * (perRow - 1)) / perRow);
  const userProfile = useAuthStore((st) => st.userProfile);
  const setUserProfile = useAuthStore((st) => st.setUserProfile);

  const [name, setName] = useState(userProfile?.displayName || "");
  const [avatar, setAvatar] = useState(userProfile?.avatar || null);
  const [currency, setCurrency] = useState(
    CURRENCY_OPTIONS.find((x) => x.code === userProfile?.currency) || CURRENCY_OPTIONS[0],
  );
  const [pickerOpen, setPickerOpen] = useState(false);
  const [chooserOpen, setChooserOpen] = useState(false);
  const [nameKey, setNameKey] = useState(0);

  const [saved, setSaved] = useState(0);
  const nameTimer = useRef(null);

  const color = avatar?.color || AVATAR_COLORS[0];
  const current = avatar?.kind === "icon" ? avatar.icon : null;
  const [similar, setSimilar] = useState(() => similarTo(userProfile?.avatar?.icon));

  const pulse = useSharedValue(1);
  const pulseStyle = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));
  const bump = () => {
    pulse.value = withSequence(
      withTiming(0.92, { duration: 90, easing: EMPHASIZED }),
      withTiming(1, { duration: 240, easing: EMPHASIZED }),
    );
  };

  const update = (patch) => {
    setUserProfile(patch);
    setSaved((n) => n + 1);
  };

  const chooseAvatar = (next) => {
    const old = userProfile?.avatar;
    if (old?.kind === "photo" && isOurCopy(old.uri) && old.uri !== next?.uri) removeFile(old.uri);
    if (sameIcon(next, avatar)) return;
    setAvatar(next);
    bump();
    update({ avatar: next });
  };

  const chooseCurrency = (x) => {
    setCurrency(x);
    if (x.code !== userProfile?.currency) update({ currency: x.code, symbol: x.symbol });
  };

  const changeName = (text) => {
    setName(text);
    clearTimeout(nameTimer.current);
    const next = text.trim();
    if (next && next !== userProfile?.displayName) nameTimer.current = setTimeout(() => update({ displayName: next }), 600);
  };
  const finishName = () => {
    clearTimeout(nameTimer.current);
    const next = name.trim();
    if (!next) {
      update({ displayName: "" });
      setName(useAuthStore.getState().userProfile?.displayName || "");
    } else if (next !== userProfile?.displayName) update({ displayName: next });
  };
  const randomName = () => {
    clearTimeout(nameTimer.current);
    let next = generateName();
    if (next === name.trim()) next = generateName();
    setName(next);
    setNameKey((k) => k + 1);
    update({ displayName: next });
  };
  useEffect(
    () => () => {
      clearTimeout(nameTimer.current);
    },
    [],
  );
  useEffect(() => {
    const sub = navigation.addListener("beforeRemove", () => {
      const next = name.trim();
      if (next && next !== useAuthStore.getState().userProfile?.displayName) setUserProfile({ displayName: next });
    });
    return sub;
  }, [navigation, name, setUserProfile]);

  const hero = (
    <View style={s.hero}>
      <Animated.View style={pulseStyle}>
        <Animated.View key={`${avatar?.icon}-${avatar?.color}`} entering={FadeIn.duration(200)}>
          <ProfileAvatar size={twoColumns ? HERO_TABLET : HERO_W} avatar={avatar} name={name} />
        </Animated.View>
      </Animated.View>
      <Animated.Text key={nameKey} entering={FadeIn.duration(160)} style={s.heroName} numberOfLines={1}>
        {name.trim() || "No name yet"}
      </Animated.Text>
      <View style={s.status}>
        {saved > 0 ? (
          <Animated.View key={saved} entering={FadeIn.duration(160)} exiting={FadeOut.duration(120)} style={s.statusRow}>
            <Icon source="check" size={14} color={c.primary} />
            <Text style={[s.statusText, { color: c.primary }]}>Saved</Text>
          </Animated.View>
        ) : (
          <Text style={s.statusText}>Changes save as you make them</Text>
        )}
      </View>
    </View>
  );
  const swatches = AVATAR_COLORS.map((col, i) => {
    const on = color === col;
    return (
      <Pressable
        key={col}
        onPress={() => chooseAvatar({ ...(avatar || { kind: "icon", icon: "account" }), color: col })}
        style={[s.swatchRing, { width: cell, height: cell }, on && { borderColor: col }]}
        accessibilityRole="button"
        accessibilityState={{ selected: on }}
        accessibilityLabel={AVATAR_COLOR_NAMES[i]}
      >
        <View style={[s.swatch, { width: cell - 12, height: cell - 12, backgroundColor: col }]}>
          {on && <Icon source="check" size={18} color="#FFFFFF" />}
        </View>
      </Pressable>
    );
  });
  const fields = (
    <>
      <View style={s.nameRow}>
        <Field
          label="Name"
          placeholder="Your name"
          value={name}
          onChangeText={changeName}
          onBlur={finishName}
          onSubmitEditing={finishName}
          returnKeyType="done"
          autoCapitalize="words"
          maxLength={40}
          style={{ flex: 1 }}
        />
        <Pressable
          onPress={randomName}
          style={({ pressed }) => [s.shuffle, isTablet && s.shuffleTablet, pressed && { opacity: 0.7 }]}
          accessibilityRole="button"
          accessibilityLabel="Use a random name"
          hitSlop={4}
        >
          <Icon source="shuffle-variant" size={20} color={c.primary} />
        </Pressable>
      </View>
      <Text style={s.hint}>Shown next to your picture on Home. Leave it empty and we'll make one up</Text>

      <Text style={s.label}>Main currency</Text>
      <TouchableOpacity
        style={s.picker}
        onPress={() => setPickerOpen(true)}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={`Main currency, ${currency.name}`}
      >
        <Text style={s.code}>{currency.code}</Text>
        <Text style={s.name} numberOfLines={1}>
          {currency.name}
        </Text>
        <Icon source="chevron-down" size={18} color={c.onSurfaceVariant} />
      </TouchableOpacity>
      <Text style={s.hint}>Totals across accounts are converted to this currency</Text>
    </>
  );

  const pickIcon = useRef(null);
  pickIcon.current = (icon) => {
    if (!similar.includes(icon)) setSimilar(similarTo(icon));
    chooseAvatar({ kind: "icon", icon, color });
  };
  const pick = useCallback((icon) => pickIcon.current(icon), []);
  const iconGrid = useMemo(
    () =>
      twoColumns &&
      AVATAR_ICON_GROUPS.map((g, i) => (
        <View key={g.key}>
          <Text style={[s.label, i === 0 && { marginTop: 0 }]}>{g.label}</Text>
          <View style={s.iconGrid}>
            {g.icons.map((icon) => (
              <IconChoice
                key={icon}
                icon={icon}
                selected={icon === current}
                color={color}
                size={tile}
                iconSize={28}
                radius={16}
                onPress={pick}
              />
            ))}
          </View>
        </View>
      )),
    [twoColumns, tile, current, color, theme],
  );

  return (
    <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <StackHeader
        title="Profile"
        onBack={() => navigation.goBack()}
        right={
          <TouchableOpacity style={s.historyButton} onPress={() => navigation.navigate("ActivityScreen")} accessibilityRole="button" accessibilityLabel="History">
            <Icon source="history" size={22} color={c.onSurface} />
          </TouchableOpacity>
        }
      />
      {twoColumns ? (
        <View style={s.panes}>
          <ScrollView style={[s.paneLeft, { width: share }]} contentContainerStyle={s.paneContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <View style={s.card}>
              {hero}
              <Text style={s.label}>Colour</Text>
              <View style={[s.colorGrid, { width: cell * COLOR_COLS + GAP * (COLOR_COLS - 1) }]}>{swatches}</View>
            </View>
            {fields}
          </ScrollView>
          <ScrollView style={s.paneRight} contentContainerStyle={s.paneContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <View style={s.card}>{iconGrid}</View>
          </ScrollView>
        </View>
      ) : (
        <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
          <View style={s.top}>
            {hero}
            <View style={s.side}>
              <Text style={[s.label, s.sideLabel]}>Icon</Text>
              <View style={s.quick}>
                {similar.map((icon) => (
                  <Animated.View key={icon} entering={FadeIn.duration(180)} layout={LinearTransition.duration(200)}>
                    <IconChoice
                      icon={icon}
                      selected={avatar?.kind === "icon" && avatar.icon === icon}
                      color={color}
                      onPress={pick}
                    />
                  </Animated.View>
                ))}
                <Pressable
                  onPress={() => setChooserOpen(true)}
                  style={s.more}
                  accessibilityRole="button"
                  accessibilityLabel="See all icons"
                >
                  <Icon source="view-grid-outline" size={16} color={c.onSurface} />
                  <Text style={s.moreLabel}>All icons</Text>
                  <Icon source="chevron-right" size={16} color={c.onSurfaceVariant} />
                </Pressable>
              </View>
            </View>
          </View>

          <Animated.View layout={LinearTransition.duration(200)}>
            <Text style={s.label}>Colour</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.bleed} contentContainerStyle={s.line}>
              {swatches}
            </ScrollView>
            {fields}
          </Animated.View>
        </ScrollView>
      )}

      <AvatarIconDialog
        visible={chooserOpen}
        value={current}
        color={color}
        onPick={(icon) => {
          pickIcon.current(icon);
          setChooserOpen(false);
        }}
        onClose={() => setChooserOpen(false)}
      />
      <CurrencyPickerModal
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={(x) => {
          chooseCurrency(x);
          setPickerOpen(false);
        }}
      />
    </KeyboardAvoidingView>
  );
};

const getStyles = (theme) => {
  const c = theme.colors;
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.background },
    content: { paddingHorizontal: PAGE_EDGE, paddingTop: 8, paddingBottom: 40 },
    panes: { flex: 1, flexDirection: "row", gap: PANE_GAP, paddingHorizontal: PAGE_EDGE },
    paneLeft: { flexGrow: 0, flexShrink: 0 },
    paneRight: { flex: 1 },
    paneContent: { paddingTop: 8, paddingBottom: 40 },
    card: {
      padding: CARD_PAD,
      borderRadius: 20,
      backgroundColor: c.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: c.outline,
    },
    colorGrid: { flexDirection: "row", flexWrap: "wrap", gap: GAP, alignSelf: "center" },
    iconGrid: { flexDirection: "row", flexWrap: "wrap", gap: TILE_GAP },
    top: { paddingTop: 16 },
    historyButton: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
    hero: { alignItems: "center" },
    side: {},
    sideLabel: { marginTop: 24 },
    quick: { flexDirection: "row", gap: GAP },
    nameRow: { flexDirection: "row", alignItems: "flex-end", gap: 8, marginTop: 24 },
    shuffle: {
      width: 48,
      height: 48,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.primaryContainer,
    },
    shuffleTablet: { width: 54, height: 54 },
    more: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      height: 44,
      marginLeft: "auto",
      paddingHorizontal: 12,
      borderRadius: 10,
      backgroundColor: c.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: c.outline,
    },
    moreLabel: { fontFamily: type.uiMedium, fontSize: 13, color: c.onSurface },
    heroName: { fontFamily: type.uiSemiBold, fontSize: 18, lineHeight: 24, color: c.onSurface, marginTop: 12, textAlign: "center", maxWidth: "80%" },
    label: { fontFamily: type.ui, fontSize: 13, lineHeight: 20, marginTop: 24, marginBottom: 8, color: c.onSurfaceVariant },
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
    bleed: { marginHorizontal: -PAGE_EDGE },
    line: { paddingHorizontal: PAGE_EDGE, flexDirection: "row", gap: GAP },
    iconCell: {
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: c.outline,
    },
    swatchRing: {
      borderRadius: 14,
      borderWidth: 2,
      borderColor: "transparent",
      alignItems: "center",
      justifyContent: "center",
    },
    swatch: { borderRadius: 10, alignItems: "center", justifyContent: "center" },
    picker: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      height: 48,
      paddingHorizontal: 16,
      borderRadius: 12,
      backgroundColor: c.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: c.outline,
    },
    code: { fontFamily: type.monoMedium, fontSize: 15, color: c.onSurface },
    name: { flex: 1, fontFamily: type.ui, fontSize: 15, color: c.onSurfaceVariant },
    hint: { fontFamily: type.ui, fontSize: 12, lineHeight: 16, marginTop: 8, color: c.muted || c.onSurfaceVariant },
    status: { minHeight: 20, marginTop: 4, justifyContent: "center" },
    statusRow: { flexDirection: "row", alignItems: "center", gap: 4 },
    statusText: { fontFamily: type.ui, fontSize: 12, lineHeight: 16, color: c.muted || c.onSurfaceVariant, textAlign: "center" },
  });
};

export default ProfileScreen;
