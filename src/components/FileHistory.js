import { useState } from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import { Icon, Text } from "react-native-paper";
import { type } from "../config/theme";
import useTheme from "../store/themeStore";
import useBackupHistory from "../store/backupHistoryStore";
import { useTabletType } from "../hooks/useLayout";
import { importedFrom } from "../utils/importSources";
import { appAlert } from "./Dialog";
import { PAGE_EDGE } from "./SectionHeader";
import { Group, Row } from "./ui";

const SHORT_LIST = 6;

const HISTORY_META = {
  backup: { icon: "archive-arrow-down-outline", title: (e) => (e.locked ? "Locked backup" : "Backup") },
  "auto-backup": { icon: "calendar-sync-outline", title: (e) => (e.locked ? "Automatic backup, locked" : "Automatic backup") },
  restore: { icon: "archive-arrow-up-outline", title: () => "Restored" },
  "csv-transactions": { icon: "file-delimited-outline", title: () => "Transactions CSV" },
  "csv-accounts": { icon: "file-table-outline", title: () => "Accounts CSV" },
  "pdf-transactions": { icon: "file-pdf-box", title: () => "Transactions PDF" },
};

const metaOf = (e) => {
  const from = importedFrom(e.kind);
  if (!from) return HISTORY_META[e.kind] || HISTORY_META.backup;
  return from.name
    ? { icon: "database-import-outline", title: () => `Imported from ${from.name}` }
    : { icon: "file-import-outline", title: () => `Imported ${from.what}` };
};

export const isImport = (e) => !!importedFrom(e.kind);
export const isImportOrExport = (e) => /^(csv|pdf)-/.test(e.kind) || isImport(e);

const plural = (n, one, many) => `${(n || 0).toLocaleString()} ${n === 1 ? one : many}`;

const historyDetail = (e) => {
  if (e.kind === "csv-transactions") return plural(e.rows, "row", "rows");
  if (e.rows !== undefined && e.kind.endsWith("transactions")) return plural(e.rows, "transaction", "transactions");
  if (e.kind.endsWith("accounts")) return plural(e.rows, "account", "accounts");
  const base = `${plural(e.transactions, "transaction", "transactions")}, ${plural(e.accounts, "account", "accounts")}`;
  if (e.kind === "restore" && e.backupFrom) {
    return `${base} · from ${new Date(e.backupFrom).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}`;
  }
  return base;
};

export const formatWhen = (iso) => {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  const time = d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  if (d.toDateString() === today.toDateString()) return `Today, ${time}`;
  if (d.toDateString() === yesterday.toDateString()) return `Yesterday, ${time}`;
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: d.getFullYear() === today.getFullYear() ? undefined : "numeric" });
};

export const FileHistory = ({ only, filters, empty, first }) => {
  const { currentTheme: theme } = useTheme();
  const c = theme.colors;
  const styles = useTabletType(baseStyles);
  const entries = useBackupHistory((st) => st.entries);
  const clear = useBackupHistory((st) => st.clear);
  const [filter, setFilter] = useState("all");
  const [showAll, setShowAll] = useState(false);

  const history = entries.filter(only);
  const test = filters.find((f) => f.key === filter)?.test;
  const filtered = test ? history.filter(test) : history;
  const shown = showAll ? filtered : filtered.slice(0, SHORT_LIST);

  const confirmClear = () =>
    appAlert("Clear this history?", "Only this list is removed. Files you saved stay where they are.", [
      { text: "Cancel", style: "cancel" },
      { text: "Clear history", style: "destructive", onPress: () => clear(only) },
    ]);

  return (
    <>
      <View style={[styles.head, first && { marginTop: 8 }]}>
        <Text style={[styles.title, { color: c.onSurfaceVariant }]}>History</Text>
        {history.length > 0 && (
          <TouchableOpacity onPress={confirmClear} style={styles.clear} accessibilityRole="button" hitSlop={8}>
            <Icon source="delete-sweep-outline" size={16} color={c.error} />
            <Text style={[styles.clearText, { color: c.error }]}>Clear</Text>
          </TouchableOpacity>
        )}
      </View>

      {history.length > 0 && (
        <View style={styles.filters}>
          {[{ key: "all", label: "All" }, ...filters].map((f) => {
            const active = filter === f.key;
            return (
              <TouchableOpacity
                key={f.key}
                onPress={() => setFilter(f.key)}
                style={[styles.chip, { borderColor: active ? c.primary : c.outline, backgroundColor: active ? c.primaryContainer : "transparent" }]}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                <Text style={[styles.chipText, { color: active ? c.primary : c.onSurfaceVariant }]}>{f.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      )}

      {filtered.length === 0 ? (
        <View style={[styles.empty, { backgroundColor: c.surface, borderColor: c.outline }]}>
          <Icon source="history" size={20} color={c.muted} />
          <Text style={[styles.emptyText, { color: c.onSurfaceVariant }]}>{history.length === 0 ? empty : "Nothing of this kind yet"}</Text>
        </View>
      ) : (
        <Group>
          {shown.map((e) => {
            const meta = metaOf(e);
            return (
              <Row
                key={e.id}
                icon={meta.icon}
                tone={e.kind === "restore" ? "amber" : "neutral"}
                label={meta.title(e)}
                detail={historyDetail(e)}
                value={formatWhen(e.at)}
                chevron={false}
              />
            );
          })}
        </Group>
      )}

      {filtered.length > SHORT_LIST && (
        <TouchableOpacity onPress={() => setShowAll((v) => !v)} style={styles.more} accessibilityRole="button">
          <Text style={[styles.moreText, { color: c.primary }]}>{showAll ? "Show less" : `Show all ${filtered.length}`}</Text>
          <Icon source={showAll ? "chevron-up" : "chevron-down"} size={18} color={c.primary} />
        </TouchableOpacity>
      )}
    </>
  );
};

const baseStyles = StyleSheet.create({
  head: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: PAGE_EDGE + 4,
    marginTop: 24,
    marginBottom: 8,
  },
  title: { fontFamily: type.uiMedium, fontSize: 13 },
  clear: { flexDirection: "row", alignItems: "center", gap: 4 },
  clearText: { fontFamily: type.uiMedium, fontSize: 13 },
  filters: { flexDirection: "row", gap: 8, paddingHorizontal: PAGE_EDGE, marginBottom: 12 },
  chip: { paddingHorizontal: 12, height: 32, borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, justifyContent: "center" },
  chipText: { fontFamily: type.uiMedium, fontSize: 13 },
  empty: {
    marginHorizontal: PAGE_EDGE,
    padding: 16,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  emptyText: { flex: 1, fontFamily: type.ui, fontSize: 14, lineHeight: 20 },
  more: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, paddingVertical: 12 },
  moreText: { fontFamily: type.uiMedium, fontSize: 14 },
});
