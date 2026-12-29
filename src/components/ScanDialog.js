import { Pressable, StyleSheet, TouchableOpacity, View } from "react-native";
import { Icon, Text } from "react-native-paper";
import { AppModal } from "./AppModal";
import { dialogStyles } from "./dialogKit";
import useTheme from "../store/themeStore";
import { type } from "../config/theme";

const UPLOADS = [
  { from: "photo", label: "Gallery", detail: "JPG or PNG", icon: "image-outline" },
  { from: "file", label: "Files", detail: "PDF or picture", icon: "file-document-outline" },
];
const CORNERS = [
  { top: 16, left: 16, borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: 12 },
  { top: 16, right: 16, borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: 12 },
  { bottom: 16, left: 16, borderBottomWidth: 3, borderLeftWidth: 3, borderBottomLeftRadius: 12 },
  { bottom: 16, right: 16, borderBottomWidth: 3, borderRightWidth: 3, borderBottomRightRadius: 12 },
];

export const ScanDialog = ({ visible, onSelect, onClose }) => {
  const { currentTheme: theme } = useTheme();
  const c = theme.colors;
  const d = dialogStyles(theme);
  const s = getStyles(theme);

  const pick = (from) => {
    onClose();
    onSelect(from);
  };

  return (
    <AppModal transparent visible={visible} animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: c.backdrop }]} onPress={onClose} accessible={false} />
      <View style={d.center} pointerEvents="box-none">
        <View style={[d.card, s.card]} accessibilityViewIsModal>
          <View style={s.head}>
            <Text style={s.title} accessibilityRole="header">
              Scan a receipt
            </Text>
            <TouchableOpacity style={s.close} onPress={onClose} hitSlop={4} accessibilityRole="button" accessibilityLabel="Close">
              <Icon source="close" size={22} color={c.onSurfaceVariant} />
            </TouchableOpacity>
          </View>
          <Text style={s.body}>Works with eSewa, Khalti and bank receipts.</Text>

          <TouchableOpacity style={s.camera} onPress={() => pick("camera")} activeOpacity={0.8} accessibilityRole="button" accessibilityLabel="Take a photo">
            {CORNERS.map((corner, i) => (
              <View key={i} style={[s.corner, corner]} />
            ))}
            <Icon source="camera-outline" size={36} color={c.primary} />
            <Text style={s.cameraLabel}>Take a photo</Text>
            <Text style={s.detail}>Fit the whole receipt in the frame</Text>
          </TouchableOpacity>

          <View style={s.uploads}>
            {UPLOADS.map((o) => (
              <TouchableOpacity
                key={o.from}
                style={s.upload}
                onPress={() => pick(o.from)}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel={`${o.label}, ${o.detail}`}
              >
                <Icon source={o.icon} size={24} color={c.primary} />
                <Text style={s.label}>{o.label}</Text>
                <Text style={s.detail}>{o.detail}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={s.note}>
            <Icon source="shield-lock-outline" size={16} color={c.onSurfaceVariant} />
            <Text style={s.detail}>Read on your phone, never uploaded</Text>
          </View>
        </View>
      </View>
    </AppModal>
  );
};

const getStyles = (theme) => {
  const c = theme.colors;
  return StyleSheet.create({
    card: { padding: 20 },
    head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    title: { flex: 1, fontFamily: type.uiSemiBold, fontSize: 20, lineHeight: 28, color: c.onSurface },
    close: { width: 40, height: 40, marginRight: -8, alignItems: "center", justifyContent: "center" },
    body: { fontFamily: type.ui, fontSize: 14, lineHeight: 21, color: c.onSurfaceVariant },
    camera: {
      marginTop: 20,
      paddingVertical: 40,
      paddingHorizontal: 32,
      borderRadius: 20,
      alignItems: "center",
      backgroundColor: c.primaryContainer,
    },
    corner: { position: "absolute", width: 28, height: 28, borderColor: c.primary },
    cameraLabel: { fontFamily: type.uiSemiBold, fontSize: 17, lineHeight: 24, color: c.onSurface, marginTop: 12 },
    uploads: { flexDirection: "row", gap: 12, marginTop: 12 },
    upload: { flex: 1, padding: 16, borderRadius: 16, borderWidth: 1, borderColor: c.outline },
    label: { fontFamily: type.uiMedium, fontSize: 15, lineHeight: 22, color: c.onSurface, marginTop: 12 },
    detail: { flexShrink: 1, fontFamily: type.ui, fontSize: 13, lineHeight: 18, color: c.onSurfaceVariant },
    note: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, marginTop: 20 },
  });
};

export default ScanDialog;
