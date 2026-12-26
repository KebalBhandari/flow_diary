import { View, Image, StyleSheet } from "react-native";
import { Text, Icon } from "react-native-paper";
import useTheme from "../store/themeStore";
import useAuthStore from "../store/authStore";
import { type } from "../config/theme";

export { AVATAR_ICON_GROUPS, AVATAR_ICONS, AVATAR_COLORS, AVATAR_COLOR_NAMES, randomAvatar } from "../utils/avatars";

export const ProfileAvatar = ({ size = 40, avatar: override, name: nameOverride, style }) => {
  const { currentTheme: theme } = useTheme();
  const profile = useAuthStore((s) => s.userProfile);
  const avatar = override !== undefined ? override : profile?.avatar;
  const name = (nameOverride !== undefined ? nameOverride : profile?.displayName) || "";
  const bg = avatar?.color || theme.colors.panel;
  const radius = Math.round(size * 0.32);

  if (avatar?.kind === "photo" && avatar.uri) {
    return (
      <Image
        source={{ uri: avatar.uri }}
        style={[{ width: size, height: size, borderRadius: radius, backgroundColor: theme.colors.surfaceVariant }, style]}
        accessibilityIgnoresInvertColors
      />
    );
  }

  return (
    <View style={[styles.base, { width: size, height: size, borderRadius: radius, backgroundColor: bg }, style]}>
      {avatar?.kind === "icon" && avatar.icon ? (
        <Icon source={avatar.icon} size={Math.round(size * 0.54)} color="#FFFFFF" />
      ) : name.trim() ? (
        <Text style={[styles.initial, { fontSize: Math.round(size * 0.42), color: avatar?.color ? "#FFFFFF" : theme.colors.onPanel }]}>
          {name.trim().charAt(0).toUpperCase()}
        </Text>
      ) : (
        <Icon source="account" size={Math.round(size * 0.54)} color={avatar?.color ? "#FFFFFF" : theme.colors.onPanel} />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  base: {
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  initial: {
    fontFamily: type.uiSemiBold,
    includeFontPadding: false,
  },
});

export default ProfileAvatar;
