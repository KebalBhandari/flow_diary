import { StyleSheet } from "react-native";
import { type } from "../config/theme";
import { FRAME } from "./AvatarFrame";

export const waitLabel = (ms) => {
  const seconds = Math.ceil(ms / 1000);
  return seconds < 60 ? `${seconds} s` : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};

export const lockStyles = (theme) =>
  StyleSheet.create({
    screen: {
      flex: 1,
    },
    content: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      paddingBottom: 16,
    },
    contentSide: { flexDirection: "row", gap: 64, paddingHorizontal: 48 },
    headSide: { flexShrink: 1, width: 300, marginBottom: 0 },
    head: {
      alignItems: "center",
      marginBottom: 28,
      paddingHorizontal: 24,
    },
    brandRow: {
      paddingTop: 16,
      paddingHorizontal: 24,
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    frame: { width: FRAME, height: FRAME, alignItems: "center", justifyContent: "center" },
    name: { fontFamily: type.ui, fontSize: 14, lineHeight: 20, marginTop: 16, color: theme.colors.onSurfaceVariant },
    title: {
      marginTop: 4,
      fontFamily: type.uiMedium,
      fontSize: 22,
      lineHeight: 28,
      color: theme.colors.onSurface,
      textAlign: "center",
    },
    note: { marginTop: 4, fontFamily: type.ui, fontSize: 14, lineHeight: 20, color: theme.colors.onSurfaceVariant, textAlign: "center" },
    forgot: {
      marginTop: 12,
    },
  });
