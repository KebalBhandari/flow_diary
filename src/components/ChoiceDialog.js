import { Pressable, ScrollView, StyleSheet, TouchableOpacity, View } from "react-native";
import { AppModal } from "./AppModal";
import { Icon, Text } from "react-native-paper";
import useTheme from "../store/themeStore";
import { type } from "../config/theme";
import { Button } from "./ui";
import { dialogStyles } from "./dialogKit";

export const ChoiceDialog = ({ visible, title, message, options, value, onSelect, onClose }) => {
  const { currentTheme: theme } = useTheme();
  const c = theme.colors;
  const d = dialogStyles(theme);
  const s = getStyles(theme);

  return (
    <AppModal transparent visible={visible} animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: c.backdrop }]} onPress={onClose} accessibilityLabel="Close" />
      <View style={d.center} pointerEvents="box-none">
        <View style={[d.card, s.card]} accessibilityViewIsModal>
          <Text style={d.title}>{title}</Text>
          {!!message && <Text style={d.body}>{message}</Text>}
          <ScrollView style={s.scroll} contentContainerStyle={s.list} accessibilityRole="radiogroup">
            {options.map((o) => {
              const on = o.value === value;
              return (
                <TouchableOpacity
                  key={o.value}
                  style={[s.option, on && { backgroundColor: c.primaryContainer }]}
                  onPress={() => {
                    onSelect(o.value);
                    onClose();
                  }}
                  activeOpacity={0.7}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                >
                  {!!o.icon && <Icon source={o.icon} size={20} color={on ? c.primary : c.onSurfaceVariant} />}
                  <View style={s.text}>
                    <Text style={[s.label, on && { fontFamily: type.uiMedium, color: c.primary }]} numberOfLines={1}>
                      {o.label}
                    </Text>
                    {!!o.detail && (
                      <Text style={s.detail} numberOfLines={1}>
                        {o.detail}
                      </Text>
                    )}
                  </View>
                  {on && <Icon source="check" size={20} color={c.primary} />}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
          <View style={s.actions}>
            <Button label="Cancel" variant="cancel" onPress={onClose} style={{ flex: 1 }} />
          </View>
        </View>
      </View>
    </AppModal>
  );
};

const getStyles = (theme) =>
  StyleSheet.create({
    card: { maxHeight: "100%" },
    scroll: { marginTop: 16, flexGrow: 0, flexShrink: 1 },
    list: { gap: 4 },
    option: { minHeight: 48, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 12, flexDirection: "row", alignItems: "center", gap: 12 },
    text: { flex: 1 },
    label: { fontFamily: type.ui, fontSize: 16, lineHeight: 24, color: theme.colors.onSurface },
    detail: { fontFamily: type.ui, fontSize: 13, lineHeight: 18, color: theme.colors.onSurfaceVariant },
    actions: { flexDirection: "row", marginTop: 16 },
  });

export default ChoiceDialog;
