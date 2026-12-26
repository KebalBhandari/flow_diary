import { Children } from "react";
import { View, StyleSheet, TouchableOpacity, TextInput, Switch, ActivityIndicator } from "react-native";
import { Text, Icon } from "react-native-paper";
import useTheme from "../store/themeStore";
import { type } from "../config/theme";
import { PAGE_EDGE } from "./SectionHeader";
import { useLayout, useTwoColumns } from "../hooks/useLayout";

const useStyles = () => {
  const { currentTheme: theme } = useTheme();
  const { isTablet } = useLayout();
  return { theme, isTablet, s: getStyles(theme, isTablet) };
};

export const StackHeader = ({ title, onBack, right }) => {
  const { theme, s } = useStyles();
  return (
    <View style={s.stackHeader}>
      {onBack ? (
        <TouchableOpacity onPress={onBack} style={[s.iconButton, s.backButton]} accessibilityLabel="Back" activeOpacity={0.6}>
          <Icon source="arrow-left" size={20} color={theme.colors.onSurface} />
        </TouchableOpacity>
      ) : (
        <View style={s.iconButton} />
      )}
      <Text style={s.stackTitle} numberOfLines={1} accessibilityRole="header">
        {title}
      </Text>
      <View style={s.stackRight}>{right}</View>
    </View>
  );
};

export const Columns = ({ children, flush }) => {
  const { s } = useStyles();
  return <View style={useTwoColumns() && (flush ? s.columnsFlush : s.columns)}>{children}</View>;
};

export const Column = ({ children, flush, top = 0 }) => {
  const { s } = useStyles();
  return <View style={useTwoColumns() && [s.column, { marginTop: top }, flush && { marginHorizontal: 0 }]}>{children}</View>;
};

export const GroupLabel = ({ children, style }) => {
  const { s } = useStyles();
  return <Text style={[s.groupLabel, style]}>{children}</Text>;
};

export const Group = ({ children, footer, style }) => {
  const { s } = useStyles();
  const items = Children.toArray(children).filter(Boolean);
  return (
    <View style={[s.groupWrap, style]}>
      <View style={s.group}>
        {items.map((child, i) => (
          <View key={child.key ?? i} style={i < items.length - 1 ? s.groupDivider : null}>
            {child}
          </View>
        ))}
      </View>
      {!!footer && <Text style={s.groupFooter}>{footer}</Text>}
    </View>
  );
};

export const Pebble = ({ icon, tone = "moss", size = 36, iconSize }) => {
  const { theme } = useStyles();
  const c = theme.colors;
  const tones = {
    moss: [c.primaryContainer, c.primary],
    neutral: [c.surfaceVariant, c.onSurfaceVariant],
    clay: [c.errorContainer, c.error],
    amber: [c.warningContainer, c.warning],
  };
  const [bg, fg] = tones[tone] || tones.moss;
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.32),
        backgroundColor: bg,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Icon source={icon} size={iconSize || Math.round(size * 0.5)} color={fg} />
    </View>
  );
};

export const Row = ({ icon, tone, label, detail, value, onPress, toggle, onToggle, disabled, danger, chevron = true }) => {
  const { theme, isTablet, s } = useStyles();
  const isToggle = typeof toggle === "boolean";
  const body = (
    <View style={[s.row, disabled && { opacity: 0.4 }]}>
      {!!icon && <Pebble icon={icon} tone={danger ? "clay" : tone || "neutral"} size={isTablet ? 40 : 32} iconSize={isTablet ? 22 : 18} />}
      <View style={s.rowText}>
        <Text style={[s.rowLabel, danger && { color: theme.colors.error }]}>{label}</Text>
        {!!detail && <Text style={s.rowDetail}>{detail}</Text>}
      </View>
      {!!value && (
        <Text style={s.rowValue} numberOfLines={1}>
          {value}
        </Text>
      )}
      {isToggle ? (
        <Switch
          value={toggle}
          onValueChange={onToggle}
          disabled={disabled}
          trackColor={{ false: theme.colors.outline, true: theme.colors.primary }}
          thumbColor={theme.isDark ? "#EDEDED" : "#FFFFFF"}
          ios_backgroundColor={theme.colors.outline}
        />
      ) : (
        onPress && chevron && <Icon source="chevron-right" size={18} color={theme.colors.muted || theme.colors.onSurfaceVariant} />
      )}
    </View>
  );

  if (isToggle) {
    return (
      <TouchableOpacity activeOpacity={0.7} disabled={disabled} onPress={() => onToggle?.(!toggle)} accessibilityRole="switch" accessibilityState={{ checked: toggle }}>
        {body}
      </TouchableOpacity>
    );
  }
  if (!onPress) return body;
  return (
    <TouchableOpacity activeOpacity={0.7} onPress={onPress} disabled={disabled} accessibilityRole="button">
      {body}
    </TouchableOpacity>
  );
};

const LABEL_ICONS = [
  [/^(save|done|confirm|apply)/i, "check"],
  [/^(continue|next|get started)/i, "arrow-right"],
  [/^(cancel|not now|close|dismiss)/i, "close"],
  [/^(update|refresh|retry|try again)/i, "refresh"],
  [/^(edit|change|rename)/i, "pencil-outline"],
  [/^(delete|remove|erase|clear)/i, "delete-outline"],
  [/^(add|new|create|set a)/i, "plus"],
  [/^(export|share|download|back up)/i, "tray-arrow-up"],
  [/^(restore|import)/i, "tray-arrow-down"],
  [/^(unlock)/i, "lock-open-variant-outline"],
  [/^(forgot)/i, "help-circle-outline"],
  [/^(use the downloaded|reset)/i, "backup-restore"],
  [/^(view|see|show)/i, "eye-outline"],
  [/^(load more)/i, "chevron-double-down"],
];
export const iconForLabel = (label) => {
  if (typeof label !== "string") return null;
  const hit = LABEL_ICONS.find(([re]) => re.test(label.trim()));
  return hit ? hit[1] : null;
};

export const Button = ({ label, onPress, variant = "primary", icon: iconProp, loading, disabled, large, style }) => {
  const { theme, s } = useStyles();
  const cancel = variant === "cancel";
  const danger = variant === "danger";
  const icon = iconProp === null ? null : iconProp || (cancel ? "close" : iconForLabel(label));
  const primary = variant === "primary";
  const ghost = variant === "ghost";
  const color = primary
    ? theme.colors.onPrimary
    : danger
      ? theme.colors.onError
      : cancel
        ? theme.colors.error
        : ghost
          ? theme.colors.onSurfaceVariant
          : theme.colors.onSurface;
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.8}
      accessibilityRole="button"
      style={[
        s.button,
        large && s.buttonLarge,
        primary && { backgroundColor: theme.colors.primary },
        variant === "secondary" && s.buttonSecondary,
        ghost && { backgroundColor: "transparent" },
        cancel && { backgroundColor: theme.colors.errorContainer },
        danger && { backgroundColor: theme.colors.error },
        (disabled || loading) && { opacity: 0.5 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={color} />
      ) : (
        <>
          {!!icon && <Icon source={icon} size={large ? 20 : 18} color={color} />}
          <Text style={[s.buttonText, large && s.buttonTextLarge, { color }]} numberOfLines={1}>{label}</Text>
        </>
      )}
    </TouchableOpacity>
  );
};

export const Field = ({ label, hint, style, inputStyle, ...props }) => {
  const { theme, s } = useStyles();
  return (
    <View style={style}>
      {!!label && <Text style={s.fieldLabel}>{label}</Text>}
      <TextInput
        placeholderTextColor={theme.colors.muted || theme.colors.onSurfaceVariant}
        selectionColor={theme.colors.primary}
        style={[s.field, inputStyle]}
        {...props}
      />
      {!!hint && <Text style={s.fieldHint}>{hint}</Text>}
    </View>
  );
};

export const Segmented = ({ options, value, onChange, style }) => {
  const { s } = useStyles();
  return (
    <View style={[s.segmented, style]} accessibilityRole="tablist">
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <TouchableOpacity
            key={o.value}
            onPress={() => onChange(o.value)}
            style={[s.segment, selected && s.segmentSelected]}
            activeOpacity={0.7}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
          >
            <Text style={[s.segmentText, selected && s.segmentTextSelected]}>{o.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

const getStyles = (theme, isTablet) => {
  const muted = theme.colors.muted || theme.colors.onSurfaceVariant;
  return StyleSheet.create({
    columns: { flexDirection: "row", alignItems: "flex-start", marginHorizontal: PAGE_EDGE - 12 },
    columnsFlush: { flexDirection: "row", alignItems: "flex-start", gap: 24 },
    column: { flex: 1, minWidth: 0, marginHorizontal: 12 - PAGE_EDGE },
    stackHeader: {
      flexDirection: "row",
      alignItems: "center",
      height: isTablet ? 72 : 56,
      paddingHorizontal: isTablet ? PAGE_EDGE : 8,
      backgroundColor: theme.colors.background,
    },
    iconButton: {
      width: 40,
      height: 40,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
    },
    backButton: {
      backgroundColor: theme.colors.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.colors.outline,
    },
    stackTitle: {
      position: "absolute",
      left: 64,
      right: 64,
      textAlign: "center",
      fontFamily: type.uiSemiBold,
      fontSize: isTablet ? 20 : 17,
      color: theme.colors.onSurface,
    },
    stackRight: {
      flex: 1,
      minWidth: 40,
      flexDirection: "row",
      justifyContent: "flex-end",
      alignItems: "center",
    },
    groupLabel: {
      fontFamily: type.uiMedium,
      fontSize: isTablet ? 15 : 13,
      lineHeight: 20,
      color: theme.colors.onSurfaceVariant,
      marginHorizontal: PAGE_EDGE + 4,
      marginTop: 28,
      marginBottom: 8,
    },
    groupWrap: {
      marginHorizontal: PAGE_EDGE,
    },
    group: {
      borderRadius: 16,
      backgroundColor: theme.colors.surface,
      borderWidth: theme.isDark ? StyleSheet.hairlineWidth : 0,
      borderColor: theme.colors.outline,
      overflow: "hidden",
    },
    groupDivider: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.colors.outline,
      marginLeft: 0,
    },
    groupFooter: {
      fontFamily: type.ui,
      fontSize: isTablet ? 13 : 12,
      lineHeight: 18,
      color: muted,
      marginTop: 8,
      marginHorizontal: 4,
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: isTablet ? 16 : 12,
      minHeight: isTablet ? 68 : 56,
      paddingHorizontal: isTablet ? 16 : 12,
      paddingVertical: 12,
    },
    rowText: {
      flex: 1,
    },
    rowLabel: {
      fontFamily: type.ui,
      fontSize: isTablet ? 16 : 15,
      lineHeight: isTablet ? 22 : 20,
      color: theme.colors.onSurface,
    },
    rowDetail: {
      fontFamily: type.ui,
      fontSize: isTablet ? 14 : 12,
      lineHeight: isTablet ? 19 : 16,
      marginTop: 2,
      color: muted,
    },
    rowValue: {
      fontFamily: type.mono,
      fontSize: isTablet ? 14 : 13,
      color: theme.colors.onSurfaceVariant,
      maxWidth: 140,
    },
    button: {
      height: 48,
      borderRadius: 12,
      paddingHorizontal: 20,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
    },
    buttonLarge: { height: 56 },
    buttonTextLarge: { fontSize: 17 },
    buttonSecondary: {
      backgroundColor: theme.colors.surfaceVariant,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.colors.outline,
    },
    buttonText: {
      fontFamily: type.uiMedium,
      fontSize: 15,
    },
    fieldLabel: {
      fontFamily: type.ui,
      fontSize: isTablet ? 15 : 13,
      lineHeight: 20,
      color: theme.colors.onSurfaceVariant,
      marginBottom: 8,
    },
    field: {
      height: isTablet ? 54 : 48,
      borderRadius: 12,
      paddingHorizontal: 16,
      fontFamily: type.ui,
      fontSize: isTablet ? 17 : 15,
      color: theme.colors.onSurface,
      backgroundColor: theme.colors.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.colors.outline,
    },
    fieldHint: {
      fontFamily: type.ui,
      fontSize: isTablet ? 14 : 12,
      lineHeight: isTablet ? 19 : 16,
      marginTop: 8,
      color: muted,
    },
    segmented: {
      flexDirection: "row",
      padding: 4,
      borderRadius: 14,
      backgroundColor: theme.colors.surfaceVariant,
    },
    segment: {
      flex: 1,
      height: 36,
      borderRadius: 10,
      alignItems: "center",
      justifyContent: "center",
    },
    segmentSelected: {
      backgroundColor: theme.isDark ? theme.colors.elevation.level5 : theme.colors.surface,
    },
    segmentText: {
      fontFamily: type.uiMedium,
      fontSize: 14,
      color: muted,
    },
    segmentTextSelected: {
      color: theme.colors.onSurface,
    },
  });
};
