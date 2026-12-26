import { useEffect, useState } from "react";
import { View, StyleSheet, ScrollView, Platform, useColorScheme } from "react-native";
import { Text } from "react-native-paper";
import useTheme from "../store/themeStore";
import { usePageWidth, useTwoColumns } from "../hooks/useLayout";
import { type } from "../config/theme";
import { Column, Columns, StackHeader, Group, GroupLabel, Row, Segmented, Button } from "../components/ui";
import { PAGE_EDGE } from "../components/SectionHeader";
import useWidgetStore from "../widgets/widgetStore";
import { readSnapshot, reapplyWidgetSettings } from "../widgets/widgetData";
import { appAlert } from "../components/Dialog";

// The native widget module only exists after a rebuild; without it the screen explains instead of crashing.
let Widgets = null;
let renderWidgetPreview = null;
try {
  if (Platform.OS === "android") {
    Widgets = require("react-native-android-widget");
    renderWidgetPreview = require("../widgets/renderWidget").renderWidgetPreview;
  }
} catch (e) {
  Widgets = null;
}

const SAMPLE = { balance: 12480.5, income: 3200, expense: 1845.2, currency: "USD", symbol: "$", updatedAt: new Date().toISOString() };

const WIDGETS = [
  { name: "Balance", title: "Balance", detail: "Your total, and what came in and went out this month. Make it smaller or taller on the home screen and it adjusts", height: 168 },
  { name: "QuickAdd", title: "Quick add", detail: "Start an expense, income or transfer in one tap", height: 76 },
];

const WidgetSettingsScreen = ({ navigation }) => {
  const { currentTheme: theme } = useTheme();
  const s = getStyles(theme);
  const width = usePageWidth();
  const twoColumns = useTwoColumns();
  const system = useColorScheme();
  const settings = useWidgetStore();
  const [snap, setSnap] = useState(null);

  useEffect(() => {
    readSnapshot().then(setSnap);
  }, []);

  const update = (patch) => {
    settings.set(patch);
    setTimeout(() => reapplyWidgetSettings(), 0);
  };

  const scheme = settings.theme === "system" ? (system === "dark" ? "dark" : "light") : settings.theme;
  const previewWidth = Math.min((twoColumns ? width / 2 : width) - PAGE_EDGE * 2 - 32, 480);
  const previewSnap = { ...(snap || SAMPLE), settings: { showAmounts: settings.showAmounts, showMonth: settings.showMonth } };

  const pin = async (name) => {
    try {
      const ok = await Widgets.requestPinWidget({ widgetName: name });
      if (!ok) {
        appAlert(
          "Add it from the home screen",
          "Your launcher does not let apps place widgets. Touch and hold an empty spot on the home screen, choose Widgets, then find Flow Diary.",
        );
      }
    } catch (e) {
      appAlert("Could not add the widget", e?.message || "Try adding it from the home screen instead.");
    }
  };

  if (Platform.OS !== "android") {
    return (
      <View style={s.screen}>
        <StackHeader title="Widgets" onBack={() => navigation.goBack()} />
        <Text style={s.note}>Home-screen widgets are available on Android for now.</Text>
      </View>
    );
  }

  return (
    <View style={s.screen}>
      <StackHeader title="Widgets" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        <Columns>
          <Column>
            {!Widgets && (
              <View style={s.warning}>
                <Text style={s.warningText}>
                  Widgets need the latest build of the app. Reinstall it with the new version to use them.
                </Text>
              </View>
            )}

            {WIDGETS.map((w) => (
              <View key={w.name} style={s.card}>
                <View style={s.cardHead}>
                  <Text style={s.cardTitle}>{w.title}</Text>
                  <Text style={s.cardDetail}>{w.detail}</Text>
                </View>
                <View style={[s.stage, { backgroundColor: scheme === "dark" ? "#0E100E" : "#DCE3DA" }]}>
                  {Widgets && renderWidgetPreview ? (
                    <Widgets.WidgetPreview
                      renderWidget={() => renderWidgetPreview(w.name, previewSnap, scheme, { width: previewWidth, height: w.height })}
                      width={previewWidth}
                      height={w.height}
                    />
                  ) : (
                    <View style={{ width: previewWidth, height: w.height, borderRadius: 24, backgroundColor: theme.colors.surface }} />
                  )}
                </View>
                <Button
                  label="Add to home screen"
                  icon="plus"
                  variant="secondary"
                  onPress={() => pin(w.name)}
                  disabled={!Widgets}
                  style={s.pinButton}
                />
              </View>
            ))}
          </Column>
          <Column>
            <GroupLabel style={twoColumns && { marginTop: 8 }}>Appearance</GroupLabel>
            <View style={s.segmentWrap}>
              <Segmented
                value={settings.theme}
                onChange={(v) => update({ theme: v })}
                options={[
                  { value: "system", label: "Phone" },
                  { value: "light", label: "Light" },
                  { value: "dark", label: "Dark" },
                ]}
              />
            </View>
            <Group footer="Widgets update when you open the app and about every 30 minutes. Hidden amounts stay hidden even if someone else picks up your phone.">
              <Row
                icon="eye-outline"
                tone="moss"
                label="Show amounts"
                detail={snap?.hidden ? "Amounts are hidden on Home, so widgets hide them too" : "Turn off to show •••• on the home screen"}
                toggle={settings.showAmounts}
                onToggle={(v) => update({ showAmounts: v })}
              />
              <Row
                icon="calendar-month-outline"
                tone="moss"
                label="Show this month"
                detail="Money in and out under the balance"
                toggle={settings.showMonth}
                onToggle={(v) => update({ showMonth: v })}
              />
              <Row icon="refresh" tone="neutral" label="Update widgets now" onPress={() => reapplyWidgetSettings()} disabled={!Widgets} />
            </Group>

            <GroupLabel>Adding by hand</GroupLabel>
            <Group>
              <Row
                icon="gesture-tap-hold"
                tone="neutral"
                label="Touch and hold the home screen"
                detail="Choose Widgets, find Flow Diary, then drag one into place"
              />
            </Group>
          </Column>
        </Columns>
      </ScrollView>
    </View>
  );
};

const getStyles = (theme) => {
  const c = theme.colors;
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.background },
    content: { paddingTop: 8, paddingBottom: 48 },
    note: { fontFamily: type.ui, fontSize: 15, color: c.onSurfaceVariant, padding: PAGE_EDGE },
    warning: { marginHorizontal: PAGE_EDGE, marginBottom: 16, padding: 16, borderRadius: 16, backgroundColor: c.warningContainer },
    warningText: { fontFamily: type.ui, fontSize: 14, lineHeight: 20, color: c.onSurface },
    card: {
      marginHorizontal: PAGE_EDGE,
      marginBottom: 16,
      padding: 16,
      borderRadius: 20,
      backgroundColor: c.surface,
      borderWidth: theme.isDark ? StyleSheet.hairlineWidth : 0,
      borderColor: c.outline,
    },
    cardHead: { marginBottom: 12 },
    cardTitle: { fontFamily: type.uiSemiBold, fontSize: 16, color: c.onSurface },
    cardDetail: { fontFamily: type.ui, fontSize: 13, lineHeight: 18, color: c.onSurfaceVariant, marginTop: 2 },
    stage: { borderRadius: 16, paddingVertical: 20, alignItems: "center", justifyContent: "center" },
    pinButton: { marginTop: 12 },
    segmentWrap: { marginHorizontal: PAGE_EDGE },
  });
};

export default WidgetSettingsScreen;
