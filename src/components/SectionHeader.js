import { View, StyleSheet, TouchableOpacity } from "react-native";
import { Text, Icon } from "react-native-paper";
import { type } from "../config/theme";

export const SectionHeader = ({ title, meta, actionLabel, onAction, theme, style }) => {
  const styles = getStyles(theme);

  return (
    <View style={[styles.row, style]}>
      <View style={styles.titleRow}>
        <Text style={styles.title} numberOfLines={1}>{title}</Text>
        {meta != null && meta !== "" && <Text style={styles.meta} numberOfLines={1}>{meta}</Text>}
      </View>
      {!!onAction && (
        <TouchableOpacity
          onPress={onAction}
          style={styles.action}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          activeOpacity={0.6}
        >
          <Text style={styles.actionText}>{actionLabel || "See all"}</Text>
          <Icon source="chevron-right" size={16} color={theme.colors.onSurfaceVariant} />
        </TouchableOpacity>
      )}
    </View>
  );
};

export const PAGE_EDGE = 20;

const getStyles = (theme) =>
  StyleSheet.create({
    row: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
      paddingHorizontal: PAGE_EDGE,
      marginBottom: 12,
      minHeight: 24,
    },
    titleRow: {
      flexDirection: "row",
      alignItems: "baseline",
      gap: 8,
      flexShrink: 1,
    },
    title: {
      flexShrink: 0,
      maxWidth: "100%",
      fontFamily: type.uiMedium,
      fontSize: 16,
      lineHeight: 24,
      color: theme.colors.onSurface,
    },
    meta: {
      flexShrink: 1,
      fontFamily: type.mono,
      fontSize: 12,
      lineHeight: 16,
      color: theme.colors.muted || theme.colors.onSurfaceVariant,
      fontVariant: ["tabular-nums"],
    },
    action: {
      flexDirection: "row",
      alignItems: "center",
      gap: 2,
      flexShrink: 0,
      minHeight: 32,
    },
    actionText: {
      fontFamily: type.ui,
      fontSize: 13,
      color: theme.colors.onSurfaceVariant,
    },
  });
