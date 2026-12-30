import { StyleSheet, View } from "react-native";
import useTheme from "../store/themeStore";

const GAP = 8;

export const CategoryBranch = ({ nested, last, children }) => {
  const { currentTheme: theme } = useTheme();
  if (!nested) return children;
  const line = { borderColor: theme.colors.neutral[400] };
  return (
    <View style={styles.row}>
      <View style={styles.rail} pointerEvents="none">
        <View style={[styles.elbow, line]} />
        {!last && <View style={[styles.trunk, line]} />}
      </View>
      <View style={styles.item}>{children}</View>
    </View>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: "row" },
  rail: { width: 24, marginLeft: 34 },
  elbow: { position: "absolute", top: -GAP, bottom: "50%", left: 0, right: 4, borderLeftWidth: 1.5, borderBottomWidth: 1.5, borderBottomLeftRadius: 10 },
  trunk: { position: "absolute", top: -GAP, bottom: 0, left: 0, borderLeftWidth: 1.5 },
  item: { flex: 1, minWidth: 0 },
});
