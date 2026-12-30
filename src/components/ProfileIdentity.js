import { View, StyleSheet, TouchableOpacity } from "react-native";
import { Text } from "react-native-paper";
import useTheme from "../store/themeStore";
import useAuthStore from "../store/authStore";
import { type } from "../config/theme";
import { ProfileAvatar } from "./ProfileAvatar";

export const ProfileIdentity = ({ onPress, avatarRef }) => {
  const { currentTheme: theme } = useTheme();
  const s = getStyles(theme);
  const name = useAuthStore((st) => st.userProfile?.displayName);

  return (
    <TouchableOpacity
      onPress={onPress}
      style={s.identity}
      accessibilityRole="button"
      accessibilityLabel={`Profile, ${name || ""}`}
      activeOpacity={0.7}
    >
      <View ref={avatarRef} collapsable={false}>
        <ProfileAvatar size={44} />
      </View>
      <View style={s.text}>
        <Text style={s.name} numberOfLines={1}>
          {name ? `Hi, ${name}` : "Hi there"}
        </Text>
        <Text style={s.date} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
          {new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
        </Text>
      </View>
    </TouchableOpacity>
  );
};

const getStyles = (theme) =>
  StyleSheet.create({
    identity: { flexDirection: "row", alignItems: "center", gap: 12, paddingLeft: 8, flexShrink: 1 },
    text: { flexShrink: 1 },
    name: { fontFamily: type.uiSemiBold, fontSize: 20, lineHeight: 26, color: theme.colors.onSurface },
    date: { fontFamily: type.ui, fontSize: 13, lineHeight: 18, color: theme.colors.onSurfaceVariant },
  });

export default ProfileIdentity;
