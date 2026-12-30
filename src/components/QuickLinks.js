import React from "react";
import { View, StyleSheet, TouchableOpacity } from "react-native";
import { Text } from "react-native-paper";
import useTheme from "../store/themeStore";
import useHomeLayout from "../store/homeLayoutStore";
import { SHORTCUTS } from "../config/shortcuts";
import { type } from "../config/theme";
import { PAGE_EDGE } from "./SectionHeader";
import { Pebble } from "./ui";

const PER_ROW = 4;

const QuickLinks = ({ navigation }) => {
  const { currentTheme: theme } = useTheme();
  const styles = getStyles(theme);
  const { shortcutOrder, shortcuts } = useHomeLayout();
  const actions = shortcutOrder.filter((key) => shortcuts.includes(key)).map((key) => SHORTCUTS.find((x) => x.key === key));
  const width = `${100 / Math.min(PER_ROW, actions.length || 1)}%`;

  if (!actions.length) return null;

  return (
    <View style={styles.container}>
      {actions.map((action) => (
        <TouchableOpacity
          key={action.key}
          onPress={() => navigation.navigate(action.screen, action.params)}
          activeOpacity={0.7}
          style={[styles.action, { width }]}
          accessibilityRole="button"
          accessibilityLabel={action.label}
        >
          <Pebble icon={action.icon} size={48} iconSize={22} />
          <Text style={styles.label} numberOfLines={1} maxFontSizeMultiplier={1.2}>
            {action.label}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
};

const getStyles = (theme) =>
  StyleSheet.create({
    container: {
      flexDirection: "row",
      flexWrap: "wrap",
      rowGap: 16,
      paddingHorizontal: PAGE_EDGE - 8,
      marginBottom: 28,
    },
    action: {
      alignItems: "center",
      gap: 8,
    },
    label: {
      fontFamily: type.uiMedium,
      fontSize: 12,
      lineHeight: 16,
      color: theme.colors.onSurfaceVariant,
    },
  });

export default QuickLinks;
