import { View, StyleSheet, TouchableOpacity } from "react-native";
import { Text, Icon } from "react-native-paper";
import useTheme from "../store/themeStore";
import { type } from "../config/theme";
import { PAGE_EDGE } from "./SectionHeader";
import { ProfileAvatar } from "./ProfileAvatar";

export const DashboardHeader = ({
  title = "Flow Diary",
  onBack,
  leading,
  eyebrow,
  onNotificationsPress,
  notificationCount = 0,
  onExportPress,
  exporting,
  right,
  onProfilePress,
}) => {
  const { currentTheme: theme } = useTheme();
  const styles = getStyles(theme);

  return (
    <View style={[styles.header, !!leading && styles.headerLeading]}>
      <View style={styles.titles} pointerEvents="none">
        {!!eyebrow && <Text style={styles.eyebrow}>{eyebrow}</Text>}
        <Text style={styles.title} numberOfLines={1} accessibilityRole="header">
          {title}
        </Text>
      </View>

      <View style={[styles.side, !!leading && styles.leading]}>
        {onBack ? (
          <TouchableOpacity onPress={onBack} style={styles.backButton} accessibilityRole="button" accessibilityLabel="Back" activeOpacity={0.6}>
            <Icon source="arrow-left" size={20} color={theme.colors.onSurface} />
          </TouchableOpacity>
        ) : leading ? (
          leading
        ) : onProfilePress ? (
          <TouchableOpacity onPress={onProfilePress} accessibilityRole="button" accessibilityLabel="Profile" activeOpacity={0.7}>
            <ProfileAvatar size={40} />
          </TouchableOpacity>
        ) : null}
      </View>

      <View style={[styles.side, styles.actions]}>
        {right}
        {!!onExportPress && (
          <TouchableOpacity
            onPress={onExportPress}
            disabled={exporting}
            style={[styles.iconButton, exporting && { opacity: 0.4 }]}
            accessibilityRole="button"
            accessibilityLabel="Export transactions"
            activeOpacity={0.6}
          >
            <Icon source="file-export-outline" size={20} color={theme.colors.onSurface} />
          </TouchableOpacity>
        )}
        {!!onNotificationsPress && (
          <TouchableOpacity
            onPress={onNotificationsPress}
            style={styles.iconButton}
            accessibilityLabel={
              notificationCount > 0 ? `Notifications, ${notificationCount} unread` : "Notifications"
            }
            activeOpacity={0.6}
          >
            <Icon source="bell-outline" size={20} color={theme.colors.onSurface} />
            {notificationCount > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText} maxFontSizeMultiplier={1}>{notificationCount > 9 ? "9+" : notificationCount}</Text>
              </View>
            )}
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const getStyles = (theme) =>
  StyleSheet.create({
    header: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      minHeight: 64,
      paddingHorizontal: 12,
      backgroundColor: theme.colors.background,
    },
    headerLeading: {
      gap: 12,
      paddingRight: PAGE_EDGE,
    },
    leading: {
      flex: 1,
      minWidth: 0,
    },
    titles: {
      position: "absolute",
      left: 96,
      right: 96,
      alignItems: "center",
    },
    side: {
      minWidth: 40,
      flexDirection: "row",
      alignItems: "center",
    },
    backButton: {
      width: 40,
      height: 40,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.colors.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.colors.outline,
    },
    actions: {
      justifyContent: "flex-end",
    },
    iconButton: {
      width: 40,
      height: 40,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.colors.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.colors.outline,
    },
    eyebrow: {
      fontFamily: type.ui,
      fontSize: 12,
      lineHeight: 16,
      color: theme.colors.muted || theme.colors.onSurfaceVariant,
    },
    title: {
      fontFamily: type.uiSemiBold,
      fontSize: 18,
      lineHeight: 24,
      textAlign: "center",
      color: theme.colors.onSurface,
    },
    badge: {
      position: "absolute",
      top: 4,
      right: 2,
      minWidth: 16,
      height: 16,
      borderRadius: 8,
      paddingHorizontal: 4,
      backgroundColor: theme.colors.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    badgeText: {
      fontFamily: type.monoMedium,
      fontSize: 10,
      lineHeight: 12,
      color: theme.colors.onPrimary,
    },
  });
