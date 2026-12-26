import { useCallback, useState } from "react";
import { View, StyleSheet, ScrollView, RefreshControl } from "react-native";
import { Text, ActivityIndicator } from "react-native-paper";
import { useFocusEffect } from "@react-navigation/native";
import useTheme from "../store/themeStore";
import { useTwoColumns, useTabletType } from "../hooks/useLayout";
import { type } from "../config/theme";
import { Column, Columns, StackHeader, Group, GroupLabel, Row } from "../components/ui";
import { PAGE_EDGE } from "../components/SectionHeader";
import { measureStorage, formatBytes, clearExports, clearTemporary } from "../services/storageService";
import { appAlert } from "../components/Dialog";

const StorageScreen = ({ navigation }) => {
  const { currentTheme: theme } = useTheme();
  const s = useTabletType(getStyles(theme));
  const twoColumns = useTwoColumns();
  const c = theme.colors;
  const [data, setData] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await measureStorage());
    } catch (e) {
      setData({ error: e?.message || "Could not measure storage" });
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const confirmClear = (part) => {
    const exports = part.key === "exports";
    appAlert(
      exports ? "Delete exported files" : "Clear temporary files",
      exports
        ? "Copies of CSV files and backups you already shared are deleted from the app. Files you saved elsewhere stay."
        : "The phone rebuilds these when needed. Your records are not touched.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: exports ? "Delete files" : "Clear",
          style: exports ? "destructive" : "default",
          onPress: () => {
            exports ? clearExports() : clearTemporary();
            load();
          },
        },
      ],
    );
  };

  const colors = {
    records: c.series[0],
    receipts: c.series[2],
    photos: c.series[3],
    exports: c.series[1],
    autobackups: c.series[4],
    settings: c.series[5],
    cache: c.series[7],
  };

  const total = data?.total || 0;
  const visible = (data?.parts || []).filter((p) => p.bytes > 0);

  return (
    <View style={s.screen}>
      <StackHeader title="Storage" onBack={() => navigation.goBack()} />
      <ScrollView
        contentContainerStyle={s.content}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.primary} />}
      >
        {!data ? (
          <ActivityIndicator style={{ marginTop: 48 }} color={c.primary} />
        ) : data.error ? (
          <Text style={s.error}>{data.error}</Text>
        ) : (
          <>
            <Columns>
              <Column>
                <View style={s.hero}>
                  <Text style={s.heroLabel}>Used by Flow Diary</Text>
                  <Text style={s.heroValue}>{formatBytes(total)}</Text>
                  {!!data.freeBytes && <Text style={s.heroMeta}>{formatBytes(data.freeBytes)} free on this phone</Text>}

                  <View style={s.bar} accessibilityLabel={`Storage split: ${visible.map((p) => `${p.label} ${formatBytes(p.bytes)}`).join(", ")}`}>
                    {visible.map((p, i) => (
                      <View
                        key={p.key}
                        style={{
                          flex: Math.max(p.bytes / (total || 1), 0.015),
                          backgroundColor: colors[p.key],
                          marginLeft: i === 0 ? 0 : 2,
                        }}
                      />
                    ))}
                  </View>

                  <View style={s.legend}>
                    {data.parts.map((p) => (
                      <View key={p.key} style={s.legendRow}>
                        <View style={[s.dot, { backgroundColor: colors[p.key] }]} />
                        <View style={{ flex: 1 }}>
                          <Text style={s.legendLabel}>{p.label}</Text>
                          <Text style={s.legendDetail}>{p.detail}</Text>
                        </View>
                        <Text style={s.legendValue}>{formatBytes(p.bytes)}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              </Column>
              <Column>
                <GroupLabel style={twoColumns && { marginTop: 8 }}>Free up space</GroupLabel>
                <Group footer="Records, receipts and your profile are only removed from Settings › Erase all data.">
                  {data.parts
                    .filter((p) => p.key === "exports" || p.key === "cache")
                    .map((p) => (
                      <Row
                        key={p.key}
                        icon={p.key === "exports" ? "file-remove-outline" : "broom"}
                        tone="neutral"
                        label={p.key === "exports" ? "Delete exported files" : "Clear temporary files"}
                        value={formatBytes(p.bytes)}
                        disabled={!p.clearable}
                        onPress={() => confirmClear(p)}
                      />
                    ))}
                </Group>

                <GroupLabel>What is stored</GroupLabel>
                <Group>
                  <Row icon="swap-vertical" tone="moss" label="Transactions" value={(data.counts.transactions || 0).toLocaleString()} chevron={false} />
                  <Row icon="wallet-outline" tone="moss" label="Accounts" value={String(data.counts.accounts || 0)} chevron={false} />
                  <Row icon="shape-outline" tone="moss" label="Categories" value={String(data.counts.categories || 0)} chevron={false} />
                  <Row icon="chart-donut" tone="moss" label="Budgets" value={String(data.counts.budgets || 0)} chevron={false} />
                  <Row icon="calendar-clock" tone="moss" label="Planned payments" value={String(data.counts.planned_payments || 0)} chevron={false} />
                  <Row icon="content-copy" tone="moss" label="Templates" value={String(data.counts.templates || 0)} chevron={false} />
                </Group>
              </Column>
            </Columns>
          </>
        )}
      </ScrollView>
    </View>
  );
};

const getStyles = (theme) => {
  const c = theme.colors;
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.background },
    content: { paddingTop: 8, paddingBottom: 48 },
    error: { fontFamily: type.ui, fontSize: 15, color: c.error, padding: PAGE_EDGE },
    hero: {
      marginHorizontal: PAGE_EDGE,
      padding: 20,
      borderRadius: 20,
      backgroundColor: c.surface,
      borderWidth: theme.isDark ? StyleSheet.hairlineWidth : 0,
      borderColor: c.outline,
    },
    heroLabel: { fontFamily: type.ui, fontSize: 14, color: c.onSurfaceVariant },
    heroValue: { fontFamily: type.uiSemiBold, fontSize: 36, lineHeight: 44, color: c.onSurface, marginTop: 4, fontVariant: ["tabular-nums"] },
    heroMeta: { fontFamily: type.mono, fontSize: 12, color: c.muted, marginTop: 2 },
    bar: { flexDirection: "row", height: 12, borderRadius: 6, overflow: "hidden", marginTop: 20, backgroundColor: c.surfaceVariant },
    legend: { marginTop: 20, gap: 16 },
    legendRow: { flexDirection: "row", alignItems: "center", gap: 12 },
    dot: { width: 10, height: 10, borderRadius: 3 },
    legendLabel: { fontFamily: type.uiMedium, fontSize: 15, color: c.onSurface },
    legendDetail: { fontFamily: type.ui, fontSize: 12, color: c.onSurfaceVariant, marginTop: 1 },
    legendValue: { fontFamily: type.monoMedium, fontSize: 13, color: c.onSurface },
  });
};

export default StorageScreen;
