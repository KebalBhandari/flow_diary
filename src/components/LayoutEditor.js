import { StyleSheet, Switch, View, useWindowDimensions } from "react-native";
import { ScrollView } from "react-native-gesture-handler";
import { Text } from "react-native-paper";
import useTheme from "../store/themeStore";
import { type } from "../config/theme";
import { Button, Pebble, StackHeader } from "./ui";
import { SortableList } from "./SortableList";
import { PAGE_EDGE } from "./SectionHeader";

export const LayoutEditor = ({ title, hint, note, items, isOn, canTurnOn = true, onToggle, onOrder, onReset, onBack }) => {
  const { currentTheme: theme } = useTheme();
  const c = theme.colors;
  const s = getStyles(theme);
  const { fontScale } = useWindowDimensions();

  return (
    <View style={s.screen}>
      <StackHeader title={title} onBack={onBack} />
      <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        <Text style={s.hint}>{hint}</Text>
        <View style={s.card}>
          <SortableList
            items={items}
            height={Math.round(56 * Math.max(1, Math.min(1.4, fontScale)))}
            onOrder={onOrder}
            color={c.muted}
            lifted={c.surfaceVariant}
            renderItem={(x) => {
              const on = isOn(x.key);
              return (
                <View style={s.row}>
                  <Pebble icon={x.icon} tone={on ? "moss" : "neutral"} size={32} iconSize={18} />
                  <Text style={[s.label, !on && { color: c.muted }]} numberOfLines={2}>
                    {x.label}
                  </Text>
                  <Switch
                    value={on}
                    disabled={!on && !canTurnOn}
                    onValueChange={() => onToggle(x.key)}
                    trackColor={{ false: c.outline, true: c.primary }}
                    thumbColor={theme.isDark ? "#EDEDED" : "#FFFFFF"}
                    ios_backgroundColor={c.outline}
                    accessibilityLabel={`Show ${x.label}`}
                  />
                </View>
              );
            }}
          />
        </View>
        {!!note && <Text style={s.hint}>{note}</Text>}
        <Button label="Reset to default" icon="backup-restore" variant="secondary" onPress={onReset} style={s.reset} />
      </ScrollView>
    </View>
  );
};

const getStyles = (theme) => {
  const c = theme.colors;
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.background },
    content: { paddingTop: 8, paddingBottom: 48 },
    hint: { fontFamily: type.ui, fontSize: 13, lineHeight: 18, marginHorizontal: PAGE_EDGE + 4, marginVertical: 12, color: c.onSurfaceVariant },
    card: {
      marginHorizontal: PAGE_EDGE,
      borderRadius: 16,
      overflow: "hidden",
      backgroundColor: c.surface,
      borderWidth: theme.isDark ? StyleSheet.hairlineWidth : 0,
      borderColor: c.outline,
    },
    row: { flex: 1, flexDirection: "row", alignItems: "center", gap: 12, paddingRight: 12 },
    label: { flex: 1, fontFamily: type.ui, fontSize: 15, lineHeight: 20, color: c.onSurface },
    reset: { marginHorizontal: PAGE_EDGE, marginTop: 12 },
  });
};
