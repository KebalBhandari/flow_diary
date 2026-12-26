import { useCallback, useState } from "react";
import { View, StyleSheet, ScrollView } from "react-native";
import { Text, Icon } from "react-native-paper";
import { useFocusEffect } from "@react-navigation/native";
import useTheme from "../store/themeStore";
import { useTabletType } from "../hooks/useLayout";
import { type } from "../config/theme";
import { PAGE_EDGE } from "../components/SectionHeader";
import { StackHeader, Group, GroupLabel, Row, Segmented, Button } from "../components/ui";
import { appAlert } from "../components/Dialog";
import { formatBytes } from "../services/storageService";
import { listSavedBackups, deleteSavedBackups } from "../services/autoBackupService";

const FILTERS = [
  { value: "all", label: "All" },
  { value: "auto", label: "Automatic" },
  { value: "manual", label: "Manual" },
];

const dayLabel = (d) => {
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
};

const monthKey = (d) => d.toLocaleDateString(undefined, { month: "long", year: "numeric" });

const BackupListScreen = ({ navigation }) => {
  const { currentTheme: theme } = useTheme();
  const c = theme.colors;
  const s = useTabletType(getStyles(theme));
  const [backups, setBackups] = useState([]);
  const [filter, setFilter] = useState("all");

  const refresh = useCallback(() => setBackups(listSavedBackups()), []);
  useFocusEffect(refresh);

  const shown = backups.filter((b) => filter === "all" || b.kind === filter);
  const totalBytes = shown.reduce((sum, b) => sum + b.size, 0);

  const groups = [];
  for (const b of shown) {
    const key = b.date ? monthKey(b.date) : "Unknown date";
    let g = groups[groups.length - 1];
    if (!g || g.key !== key) {
      g = { key, items: [] };
      groups.push(g);
    }
    g.items.push(b);
  }

  const filterName = filter === "auto" ? "automatic " : filter === "manual" ? "manual " : "";

  const confirmDeleteAll = () =>
    appAlert(
      `Delete ${shown.length === 1 ? "this backup" : `all ${shown.length} ${filterName}backups`}?`,
      "They are removed from this phone. Copies you shared or saved to a folder are not affected. This cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            deleteSavedBackups(shown);
            refresh();
          },
        },
      ],
    );

  return (
    <View style={s.screen}>
      <StackHeader title="Saved backups" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        {backups.length > 0 && (
          <View style={s.segmentWrap}>
            <Segmented options={FILTERS} value={filter} onChange={setFilter} />
            <Text style={s.summary}>
              {shown.length === 1 ? "1 backup" : `${shown.length} backups`} · <Text style={s.mono}>{formatBytes(totalBytes)}</Text> on this phone
            </Text>
          </View>
        )}

        {shown.length === 0 ? (
          <View style={[s.empty, { backgroundColor: c.surface, borderColor: c.outline }]}>
            <View style={[s.emptyIcon, { backgroundColor: c.surfaceVariant }]}>
              <Icon source="archive-outline" size={24} color={c.onSurfaceVariant} />
            </View>
            <Text style={s.emptyTitle}>{backups.length === 0 ? "No backups on this phone yet" : `No ${filterName}backups`}</Text>
            <Text style={s.emptyText}>
              Automatic backups and the ones you export from Export and backup are kept here, ready to restore.
            </Text>
            <Button
              label="Set up automatic backup"
              icon="calendar-sync-outline"
              variant="secondary"
              onPress={() => navigation.navigate("AutoBackup")}
              style={{ alignSelf: "stretch", marginTop: 8 }}
            />
          </View>
        ) : (
          groups.map((g) => (
            <View key={g.key}>
              <GroupLabel>{g.key}</GroupLabel>
              <Group>
                {g.items.map((b) => (
                  <Row
                    key={b.name}
                    icon={b.kind === "auto" ? "calendar-sync-outline" : "archive-arrow-down-outline"}
                    tone={b.kind === "auto" ? "moss" : "neutral"}
                    label={
                      b.date
                        ? `${dayLabel(b.date)}, ${b.date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}`
                        : b.name
                    }
                    detail={`${b.kind === "auto" ? "Automatic" : "Manual"} · ${b.locked ? "Locked" : "Not locked"}`}
                    value={formatBytes(b.size)}
                    onPress={() => navigation.navigate("BackupDetails", { name: b.name })}
                  />
                ))}
              </Group>
            </View>
          ))
        )}

        {shown.length > 0 && (
          <Group style={{ marginTop: 24 }}>
            <Row
              icon="delete-sweep-outline"
              label={shown.length === 1 ? "Delete this backup" : `Delete all ${filterName}backups`}
              danger
              chevron={false}
              onPress={confirmDeleteAll}
            />
          </Group>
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
    segmentWrap: { paddingHorizontal: PAGE_EDGE },
    summary: { fontFamily: type.ui, fontSize: 13, color: c.onSurfaceVariant, marginTop: 12, paddingHorizontal: 4 },
    mono: { fontFamily: type.mono, fontSize: 12 },
    empty: {
      marginHorizontal: PAGE_EDGE,
      marginTop: 16,
      padding: 24,
      borderRadius: 16,
      borderWidth: StyleSheet.hairlineWidth,
      alignItems: "center",
      gap: 8,
    },
    emptyIcon: { width: 48, height: 48, borderRadius: 16, alignItems: "center", justifyContent: "center", marginBottom: 4 },
    emptyTitle: { fontFamily: type.uiSemiBold, fontSize: 16, color: c.onSurface, textAlign: "center" },
    emptyText: { fontFamily: type.ui, fontSize: 14, lineHeight: 20, color: c.onSurfaceVariant, textAlign: "center" },
  });
};

export default BackupListScreen;
