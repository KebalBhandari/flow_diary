import { View, StyleSheet, TouchableOpacity } from "react-native";
import { Text, Icon } from "react-native-paper";
import useTheme from "../store/themeStore";
import { useTabletType } from "../hooks/useLayout";
import useRatesStore from "../store/ratesStore";
import { formatRatesDate } from "../hooks/useNetworkWatcher";
import { type } from "../config/theme";
import { PAGE_EDGE } from "./SectionHeader";

export const OfflineNotice = ({ onPress, style }) => {
  const { currentTheme: theme } = useTheme();
  const s = useTabletType(getStyles(theme));
  const isOnline = useRatesStore((st) => st.isOnline);
  const fetchedAt = useRatesStore((st) => st.fetchedAt);
  if (isOnline) return null;

  const when = formatRatesDate(fetchedAt);

  const body = (
    <View style={[s.bar, style]} accessibilityRole="alert">
      <Icon source="wifi-off" size={16} color={theme.colors.warning} />
      <Text style={s.text} numberOfLines={2}>
        Offline. {when ? `Using exchange rates from ${when}` : "Using starter exchange rates"}
      </Text>
      {!!onPress && <Icon source="chevron-right" size={16} color={theme.colors.muted} />}
    </View>
  );

  return onPress ? (
    <TouchableOpacity onPress={onPress} activeOpacity={0.7} accessibilityRole="button" accessibilityHint="Opens exchange rates">
      {body}
    </TouchableOpacity>
  ) : (
    body
  );
};

const getStyles = (theme) =>
  StyleSheet.create({
    bar: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      marginHorizontal: PAGE_EDGE,
      marginBottom: 12,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 12,
      backgroundColor: theme.colors.warningContainer,
    },
    text: {
      flex: 1,
      fontFamily: type.ui,
      fontSize: 13,
      lineHeight: 18,
      color: theme.colors.onSurface,
    },
  });
