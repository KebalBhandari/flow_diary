import React from "react";
import { View, StyleSheet, TouchableOpacity } from "react-native";
import { Text } from "react-native-paper";
import useTheme from "../store/themeStore";
import { type } from "../config/theme";
import { PAGE_EDGE } from "./SectionHeader";
import { Pebble } from "./ui";

const quickActions = [
  { id: "transfer", icon: "swap-horizontal", label: "Transfer", screen: "AddTransactionScreen", params: { prefill: { type: "transfer" } } },
  { id: "analytics", icon: "finance", label: "Analytics", screen: "AnalyticsScreen" },
  { id: "budgets", icon: "chart-donut", label: "Budgets", screen: "Plan", params: { tab: "budgets" } },
  { id: "templates", icon: "lightning-bolt-outline", label: "Templates", screen: "TransactionTemplatesScreen" },
];

const QuickLinks = ({ navigation }) => {
  const { currentTheme: theme } = useTheme();
  const styles = getStyles(theme);

  return (
    <View style={styles.container}>
      {quickActions.map((action) => (
        <TouchableOpacity
          key={action.id}
          onPress={() => navigation.navigate(action.screen, action.params)}
          activeOpacity={0.7}
          style={styles.action}
          accessibilityRole="button"
          accessibilityLabel={action.label}
        >
          <Pebble icon={action.icon} size={48} iconSize={22} />
          <Text style={styles.label} numberOfLines={1}>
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
      justifyContent: "space-between",
      paddingHorizontal: PAGE_EDGE + 4,
      marginTop: 20,
      marginBottom: 28,
    },
    action: {
      alignItems: "center",
      gap: 8,
      minWidth: 64,
    },
    label: {
      fontFamily: type.uiMedium,
      fontSize: 12,
      lineHeight: 16,
      color: theme.colors.onSurfaceVariant,
    },
  });

export default QuickLinks;
