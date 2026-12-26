import React from "react";
import { View, StyleSheet, TouchableOpacity } from "react-native";
import { Text, Icon } from "react-native-paper";
import useTheme from "../store/themeStore";
import { type } from "../config/theme";
import { PAGE_EDGE } from "./SectionHeader";
import { Pebble } from "./ui";

const TONE = { error: "clay", warning: "amber", info: "moss", success: "moss" };

const AlertCard = ({ type: kind = "warning", icon, title, message, onPress, onDismiss, actionText, style }) => {
  const { currentTheme: theme } = useTheme();
  const styles = getStyles(theme);

  const body = (
    <View style={[styles.container, style]}>
      <Pebble icon={icon || "bell-outline"} tone={TONE[kind] || "amber"} size={36} iconSize={18} />
      <View style={styles.content}>
        <Text style={styles.title} numberOfLines={2}>
          {title}
        </Text>
        {!!message && (
          <Text style={styles.message} numberOfLines={2}>
            {message}
          </Text>
        )}
      </View>
      {!!onDismiss && (
        <TouchableOpacity
          style={styles.dismissButton}
          onPress={onDismiss}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityLabel={`Dismiss ${title}`}
        >
          <Icon source="close" size={16} color={theme.colors.muted || theme.colors.onSurfaceVariant} />
        </TouchableOpacity>
      )}
    </View>
  );

  if (onPress) {
    return (
      <TouchableOpacity onPress={onPress} activeOpacity={0.7} accessibilityRole="button" accessibilityHint={actionText}>
        {body}
      </TouchableOpacity>
    );
  }

  return body;
};

const getStyles = (theme) =>
  StyleSheet.create({
    container: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      backgroundColor: theme.colors.surface,
      borderRadius: 16,
      borderWidth: theme.isDark ? StyleSheet.hairlineWidth : 0,
      borderColor: theme.colors.outline,
      paddingVertical: 12,
      paddingLeft: 12,
      paddingRight: 8,
      marginHorizontal: PAGE_EDGE,
      marginBottom: 8,
    },
    content: {
      flex: 1,
    },
    title: {
      fontFamily: type.uiMedium,
      fontSize: 14,
      lineHeight: 20,
      color: theme.colors.onSurface,
    },
    message: {
      fontFamily: type.ui,
      fontSize: 13,
      lineHeight: 18,
      marginTop: 2,
      color: theme.colors.onSurfaceVariant,
    },
    dismissButton: {
      width: 32,
      height: 32,
      alignItems: "center",
      justifyContent: "center",
    },
  });

export default AlertCard;
