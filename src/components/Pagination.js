import { StyleSheet, TouchableOpacity, View } from "react-native";
import { Icon, Text } from "react-native-paper";
import useTheme from "../store/themeStore";
import { type } from "../config/theme";
import { pageButtons } from "../utils/activity";

export const Pagination = ({ page, pageSize, total, onChange }) => {
  const { currentTheme: theme } = useTheme();
  const c = theme.colors;
  const s = getStyles(theme);
  const pages = Math.ceil(total / pageSize);
  if (pages <= 1) return null;

  const arrow = (icon, to, label) => {
    const off = to < 1 || to > pages;
    return (
      <TouchableOpacity style={[s.button, off && { opacity: 0.35 }]} onPress={() => onChange(to)} disabled={off} accessibilityRole="button" accessibilityLabel={label}>
        <Icon source={icon} size={22} color={c.onSurface} />
      </TouchableOpacity>
    );
  };

  return (
    <View style={s.bar}>
      <Text style={s.count}>
        {`${((page - 1) * pageSize + 1).toLocaleString()}–${Math.min(page * pageSize, total).toLocaleString()} of ${total.toLocaleString()}`}
      </Text>
      <View style={s.row}>
        {arrow("chevron-left", page - 1, "Previous page")}
        {pageButtons(page, pages).map((n, i) =>
          n === "…" ? (
            <Text key={`gap-${i}`} style={s.gap}>
              …
            </Text>
          ) : (
            <TouchableOpacity
              key={n}
              style={[s.button, n === page && s.buttonOn]}
              onPress={() => onChange(n)}
              disabled={n === page}
              accessibilityRole="button"
              accessibilityLabel={`Page ${n}`}
              accessibilityState={{ selected: n === page }}
            >
              <Text style={[s.number, n === page && s.numberOn]}>{n}</Text>
            </TouchableOpacity>
          ),
        )}
        {arrow("chevron-right", page + 1, "Next page")}
      </View>
    </View>
  );
};

const getStyles = (theme) => {
  const c = theme.colors;
  return StyleSheet.create({
    bar: {
      alignItems: "center",
      paddingTop: 8,
      paddingBottom: 12,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: c.outline,
      backgroundColor: c.background,
    },
    count: { fontFamily: type.ui, fontSize: 12, lineHeight: 16, color: c.onSurfaceVariant, marginBottom: 6 },
    row: { flexDirection: "row", alignItems: "center", gap: 4 },
    button: { minWidth: 40, height: 40, paddingHorizontal: 6, borderRadius: 12, alignItems: "center", justifyContent: "center" },
    buttonOn: { backgroundColor: c.primaryContainer },
    number: { fontFamily: type.uiMedium, fontSize: 15, color: c.onSurfaceVariant },
    numberOn: { color: c.primary },
    gap: { width: 20, textAlign: "center", fontFamily: type.ui, fontSize: 15, color: c.onSurfaceVariant },
  });
};

export default Pagination;
