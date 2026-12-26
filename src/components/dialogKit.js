import { StyleSheet } from "react-native";
import { Easing } from "react-native-reanimated";
import { type } from "../config/theme";

export const EMPHASIZED = Easing.bezier(0.2, 0, 0, 1);
export const EMPHASIZED_FN = Easing.bezierFn(0.2, 0, 0, 1);
export const OPEN_MS = 180;
export const CLOSE_MS = 140;
export const DIALOG_MAX = 440;

export const cardMotion = (v) => {
  "worklet";
  return { opacity: v, transform: [{ translateY: (1 - v) * 16 }, { scale: 0.96 + v * 0.04 }] };
};

export const dialogStyles = (theme) => {
  const c = theme.colors;
  return StyleSheet.create({
    center: { flex: 1, justifyContent: "center", alignItems: "center", padding: 24 },
    card: { width: "100%", maxWidth: DIALOG_MAX, borderRadius: 24, padding: 24, backgroundColor: c.surface },
    art: { alignItems: "center", marginBottom: 16 },
    title: { fontFamily: type.uiSemiBold, fontSize: 20, lineHeight: 28, color: c.onSurface, textAlign: "center" },
    body: { fontFamily: type.ui, fontSize: 14, lineHeight: 21, color: c.onSurfaceVariant, textAlign: "center", marginTop: 8 },
    actions: { flexDirection: "row", gap: 8, marginTop: 24 },
    actionsStacked: { flexDirection: "column" },
  });
};

export const toneColors = (c, tone) =>
  ({
    moss: { tint: c.primaryContainer, ink: c.primary, solid: c.primary, onSolid: c.onPrimary },
    clay: { tint: c.errorContainer, ink: c.error, solid: c.error, onSolid: c.onError },
    amber: { tint: c.warningContainer, ink: c.warning, solid: c.warning, onSolid: c.onWarning },
    neutral: { tint: c.surfaceVariant, ink: c.onSurfaceVariant, solid: c.onSurfaceVariant, onSolid: c.surface },
  })[tone] || toneColors(c, "moss");
