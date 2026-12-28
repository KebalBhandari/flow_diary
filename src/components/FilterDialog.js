import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, TouchableOpacity, View, useWindowDimensions } from "react-native";
import { Icon, Modal, Portal, Text } from "react-native-paper";
import useTheme from "../store/themeStore";
import { useDialogWidth } from "../hooks/useLayout";
import { type } from "../config/theme";
import { Button, Segmented } from "./ui";
import DatePickerModal from "./DatePickerModal";
import { ALL_TIME, PERIODS, periodRange } from "../utils/dateRange";

const dayText = (d) => d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

export const FilterDialog = ({ visible, title = "Filter", typeLabel = "Type", applyLabel = "Show", applyIcon = "filter-check-outline", types, value, period, periods = PERIODS, resetTo = ALL_TIME, onApply, onClose }) => {
  const { currentTheme: theme } = useTheme();
  const c = theme.colors;
  const s = getStyles(theme);
  const dialogWidth = useDialogWidth();
  const { height } = useWindowDimensions();
  const [kind, setKind] = useState(value);
  const [dates, setDates] = useState(period);
  const [picking, setPicking] = useState(null);

  useEffect(() => {
    if (!visible) return;
    setKind(value);
    setDates(period);
  }, [visible]);

  const range = periodRange(dates);
  const custom = dates.key === "custom";

  const pick = (side, date) => {
    const from = range?.start || date;
    const to = range?.end || (side === "from" ? new Date() : date);
    setDates({
      key: "custom",
      from: side === "from" || date < from ? date : from,
      to: side === "to" || date > to ? date : to,
    });
  };

  const tile = (o, on, onPress) => (
    <TouchableOpacity
      key={o.key}
      style={[s.tile, on && s.tileOn]}
      onPress={onPress}
      activeOpacity={0.7}
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
    >
      <Text style={[s.tileText, on && s.tileTextOn]} numberOfLines={1}>
        {o.label}
      </Text>
      {on && <Icon source="check" size={18} color={c.primary} />}
    </TouchableOpacity>
  );

  const dayField = (side, label, date) => (
    <TouchableOpacity
      style={s.day}
      onPress={() => setPicking(side)}
      activeOpacity={0.6}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${date ? dayText(date) : "not set"}`}
    >
      <Icon source={side === "from" ? "calendar-start" : "calendar-end"} size={20} color={custom ? c.primary : c.onSurfaceVariant} />
      <View style={s.dayText}>
        <Text style={s.dayLabel}>{label}</Text>
        <Text style={[s.dayValue, !date && s.dayEmpty]} numberOfLines={1}>
          {date ? dayText(date) : "Pick a day"}
        </Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <>
      <Portal>
        <Modal visible={visible} onDismiss={onClose} contentContainerStyle={[s.card, dialogWidth]}>
          <View style={s.head}>
            <Text style={s.title}>{title}</Text>
            <TouchableOpacity style={s.close} onPress={onClose} hitSlop={4} accessibilityRole="button" accessibilityLabel="Close">
              <Icon source="close" size={22} color={c.onSurfaceVariant} />
            </TouchableOpacity>
          </View>

          <ScrollView style={{ maxHeight: height * 0.65 }} showsVerticalScrollIndicator={false}>
            {!!types && <Text style={s.label}>{typeLabel}</Text>}
            {!types ? null : types.length > 4 ? (
              <View style={s.grid} accessibilityRole="radiogroup">
                {types.map((o) => tile(o, kind === o.key, () => setKind(o.key)))}
              </View>
            ) : (
              <Segmented options={types.map((o) => ({ value: o.key, label: o.label }))} value={kind} onChange={setKind} />
            )}

            <Text style={s.label}>Dates</Text>
            <View style={s.grid} accessibilityRole="radiogroup">
              {periods.map((p) => tile(p, dates.key === p.key, () => setDates({ key: p.key })))}
            </View>

            <Text style={s.label}>Custom dates</Text>
            <View style={[s.days, custom && s.daysOn]}>
              {dayField("from", "From", range?.start)}
              <View style={s.dayDivider} />
              {dayField("to", "To", range?.end)}
            </View>
          </ScrollView>

          <View style={s.actions}>
            <Button
              label="Reset"
              icon="backup-restore"
              variant="cancel"
              onPress={() => {
                setKind("all");
                setDates(resetTo);
              }}
              style={s.reset}
            />
            <Button
              label={applyLabel}
              icon={applyIcon}
              onPress={() => {
                onApply(kind, dates);
                onClose();
              }}
              style={s.apply}
            />
          </View>
        </Modal>
      </Portal>

      {!!picking && (
        <DatePickerModal
          key={picking}
          isVisible
          initialDate={(picking === "from" ? range?.start : range?.end) || new Date()}
          onConfirm={(date) => pick(picking, date)}
          onClose={() => setPicking(null)}
        />
      )}
    </>
  );
};

const getStyles = (theme) => {
  const c = theme.colors;
  return StyleSheet.create({
    card: { backgroundColor: c.surface, padding: 20, marginHorizontal: 20, borderRadius: 24 },
    head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    title: { fontFamily: type.uiSemiBold, fontSize: 20, lineHeight: 28, color: c.onSurface },
    close: { width: 40, height: 40, marginRight: -8, alignItems: "center", justifyContent: "center" },
    label: { fontFamily: type.uiMedium, fontSize: 13, lineHeight: 18, color: c.onSurfaceVariant, marginTop: 20, marginBottom: 8 },
    grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 8 },
    tile: {
      width: "48.8%",
      height: 44,
      paddingHorizontal: 12,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      borderRadius: 12,
      borderWidth: 1,
      borderColor: c.outline,
    },
    tileOn: { backgroundColor: c.primaryContainer, borderColor: c.primary },
    tileText: { flexShrink: 1, fontFamily: type.ui, fontSize: 14, lineHeight: 20, color: c.onSurface },
    tileTextOn: { fontFamily: type.uiMedium, color: c.primary },
    days: { flexDirection: "row", borderRadius: 12, borderWidth: 1, borderColor: c.outline, overflow: "hidden" },
    daysOn: { borderColor: c.primary, backgroundColor: c.primaryContainer },
    day: { flex: 1, minWidth: 0, minHeight: 60, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", gap: 10 },
    dayText: { flex: 1, minWidth: 0 },
    dayDivider: { width: 1, backgroundColor: c.outline },
    dayLabel: { fontFamily: type.ui, fontSize: 12, lineHeight: 16, color: c.onSurfaceVariant },
    dayValue: { fontFamily: type.uiMedium, fontSize: 14, lineHeight: 20, color: c.onSurface },
    dayEmpty: { fontFamily: type.ui, color: c.onSurfaceVariant },
    actions: { flexDirection: "row", gap: 8, marginTop: 24 },
    reset: { paddingHorizontal: 12, borderWidth: 1, borderColor: c.error },
    apply: { flex: 1, paddingHorizontal: 8 },
  });
};

export default FilterDialog;
