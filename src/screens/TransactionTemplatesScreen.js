import { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Icon, Text } from "react-native-paper";
import { useFocusEffect } from "@react-navigation/native";
import useTheme from "../store/themeStore";
import useAuthStore from "../store/authStore";
import usePrivacyStore from "../store/privacyStore";
import { useShortAmounts } from "../store/amountStore";
import { useTemplates } from "../hooks/useTemplates";
import { useTabletType } from "../hooks/useLayout";
import { useAccounts } from "../hooks/useAccounts";
import { useCategories } from "../hooks/useCategories";
import { TRANSACTION_TYPES } from "../config/constants";
import { type } from "../config/theme";
import { formatCurrency, getCurrencySymbol } from "../utils/formatters";
import { Button, Column, Columns, Group, Pebble, StackHeader } from "../components/ui";
import { PAGE_EDGE } from "../components/SectionHeader";
import { ChoiceDialog } from "../components/ChoiceDialog";
import { appAlert } from "../components/Dialog";
import { saveStatus } from "../components/SaveDialog";

const SECTIONS = [
  { type: TRANSACTION_TYPES.EXPENSE, title: "Expenses" },
  { type: TRANSACTION_TYPES.INCOME, title: "Income" },
];

const TransactionTemplatesScreen = ({ navigation }) => {
  useShortAmounts();
  const { currentTheme: theme } = useTheme();
  const { templates, loading, removeTemplate, refetch } = useTemplates();
  const { accounts } = useAccounts();
  const { categories } = useCategories();
  const userProfile = useAuthStore((st) => st.userProfile);
  const hidden = usePrivacyStore((st) => st.hideAmounts);
  const [selected, setSelected] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const s = useTabletType(getStyles(theme));
  const c = theme.colors;

  useFocusEffect(
    useCallback(() => {
      refetch?.();
    }, [refetch]),
  );

  const createNew = () => navigation.navigate("CreateTemplateScreen");

  const deleteTemplate = (template) =>
    saveStatus.confirm({
      icon: "trash-can-outline",
      tone: "clay",
      title: "Delete this template?",
      body: `"${template.name}" will be removed. Transactions made from it stay`,
      confirm: { label: "Delete", icon: "trash-can-outline" },
      onConfirm: async () => {
        try {
          saveStatus.begin({ icon: "trash-can-outline", title: "Deleting template" });
          await removeTemplate(template.id);
          await refetch();
          saveStatus.succeed({ title: "Template deleted", body: template.name || "" });
        } catch {
          saveStatus.fail();
          appAlert("Error", "Failed to delete template");
        }
      },
    });

  const accountGone = (template) => !!template.accountId && !accounts.some((a) => a.id === template.accountId);

  const applyTemplate = (template) =>
    navigation.navigate("AddTransactionScreen", {
      prefill: {
        type: template.type,
        category: categories.some((cat) => cat.id === template.category) ? template.category : null,
        accountId: accounts.some((a) => a.id === template.accountId) ? template.accountId : null,
        amount: accountGone(template) ? "" : template.amount?.toString() || "",
        description: template.description || "",
      },
    });

  const renderTemplate = (item) => {
    const income = item.type === TRANSACTION_TYPES.INCOME;
    const category = categories.find((cat) => cat.id === item.category);
    const account = accounts.find((a) => a.id === item.accountId);
    const currency = account?.currency || userProfile?.currency || "USD";
    const amount =
      item.amount > 0 && !accountGone(item)
        ? hidden
          ? "••••"
          : `${income ? "+" : "-"}${formatCurrency(item.amount, currency, account?.symbol || getCurrencySymbol(currency))}`
        : null;
    const meta = `${category?.name || "Uncategorized"} · ${account?.name || "Any account"}`;

    return (
      <View key={item.id} style={s.row}>
        <Pressable
          style={({ pressed }) => [s.main, pressed && { opacity: 0.6 }]}
          onPress={() => applyTemplate(item)}
          accessibilityRole="button"
          accessibilityLabel={`Use ${item.name}, ${meta}${amount && !hidden ? `, ${amount}` : ""}`}
        >
          <Pebble icon={category?.icon || "shape-outline"} tone={income ? "moss" : "neutral"} size={44} iconSize={22} />
          <View style={s.body}>
            <Text style={s.name} numberOfLines={1}>
              {item.name}
            </Text>
            <Text style={s.meta} numberOfLines={1}>
              {meta}
            </Text>
            {!!item.description && (
              <Text style={s.note} numberOfLines={1}>
                {item.description}
              </Text>
            )}
          </View>
          {!!amount && (
            <Text style={[s.amount, { color: income ? c.success : c.onSurface }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
              {amount}
            </Text>
          )}
        </Pressable>
        <Pressable
          style={({ pressed }) => [s.more, pressed && { opacity: 0.5 }]}
          onPress={() => {
            setSelected(item);
            setMenuOpen(true);
          }}
          accessibilityRole="button"
          accessibilityLabel={`Edit or delete ${item.name}`}
        >
          <Icon source="dots-vertical" size={20} color={c.muted} />
        </Pressable>
      </View>
    );
  };

  const sections = SECTIONS.map((sec) => ({ ...sec, items: templates.filter((t) => t.type === sec.type) })).filter((sec) => sec.items.length > 0);

  return (
    <View style={s.container}>
      <StackHeader title="Templates" onBack={() => navigation.goBack()} />

      {loading ? (
        <ActivityIndicator style={{ marginTop: 48 }} color={c.primary} />
      ) : sections.length === 0 ? (
        <View style={s.empty}>
          <View style={s.emptyTile}>
            <Icon source="lightning-bolt-outline" size={28} color={c.primary} />
          </View>
          <Text style={s.emptyTitle}>No templates yet</Text>
          <Text style={s.emptyText}>Save what you record often, like groceries or bus fare, and add it in one tap.</Text>
          <Button label="Create template" icon="plus" onPress={createNew} style={s.emptyButton} />
        </View>
      ) : (
        <>
          <ScrollView contentContainerStyle={s.list} showsVerticalScrollIndicator={false}>
            <Text style={s.hint}>Tap a template to fill in a new transaction.</Text>
            <Columns>
              {sections.map((sec) => (
                <Column key={sec.type}>
                  <View style={s.sectionHead}>
                    <Text style={s.sectionTitle}>{sec.title}</Text>
                    <Text style={s.sectionCount}>{sec.items.length}</Text>
                  </View>
                  <Group>{sec.items.map(renderTemplate)}</Group>
                </Column>
              ))}
            </Columns>
          </ScrollView>
          <Pressable
            style={({ pressed }) => [s.fab, pressed && { transform: [{ scale: 0.96 }] }]}
            onPress={createNew}
            accessibilityRole="button"
            accessibilityLabel="Create template"
          >
            <Icon source="plus" size={24} color={c.onPrimary} />
          </Pressable>
        </>
      )}

      <ChoiceDialog
        visible={menuOpen}
        title={selected?.name || ""}
        options={[
          { value: "edit", label: "Edit", icon: "pencil-outline" },
          { value: "delete", label: "Delete", icon: "trash-can-outline" },
        ]}
        onSelect={(action) => (action === "edit" ? navigation.navigate("CreateTemplateScreen", { template: selected }) : deleteTemplate(selected))}
        onClose={() => setMenuOpen(false)}
      />
    </View>
  );
};

const getStyles = (theme) => {
  const c = theme.colors;
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: c.background },
    list: { paddingBottom: 120 },
    hint: { fontFamily: type.ui, fontSize: 13, lineHeight: 18, color: c.onSurfaceVariant, marginTop: 12, marginHorizontal: PAGE_EDGE + 4 },
    sectionHead: { flexDirection: "row", alignItems: "baseline", gap: 8, marginTop: 20, marginBottom: 8, marginHorizontal: PAGE_EDGE + 4 },
    sectionTitle: { fontFamily: type.uiMedium, fontSize: 13, color: c.onSurfaceVariant },
    sectionCount: { fontFamily: type.mono, fontSize: 12, color: c.muted },
    row: { flexDirection: "row", alignItems: "center" },
    main: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: 12, paddingLeft: 16, paddingVertical: 12 },
    body: { flex: 1, minWidth: 0 },
    name: { fontFamily: type.uiMedium, fontSize: 15, lineHeight: 20, color: c.onSurface },
    meta: { fontFamily: type.ui, fontSize: 13, lineHeight: 18, marginTop: 2, color: c.onSurfaceVariant },
    note: { fontFamily: type.ui, fontSize: 12, lineHeight: 16, marginTop: 2, color: c.muted },
    amount: { fontFamily: type.monoMedium, fontSize: 15, lineHeight: 20, maxWidth: "42%", fontVariant: ["tabular-nums"] },
    more: { width: 48, height: 48, alignItems: "center", justifyContent: "center" },
    empty: { alignItems: "center", paddingHorizontal: PAGE_EDGE + 24, paddingTop: 96 },
    emptyTile: { width: 64, height: 64, borderRadius: 20, backgroundColor: c.primaryContainer, alignItems: "center", justifyContent: "center", marginBottom: 16 },
    emptyTitle: { fontFamily: type.uiSemiBold, fontSize: 18, color: c.onSurface },
    emptyText: { fontFamily: type.ui, fontSize: 14, lineHeight: 20, color: c.onSurfaceVariant, textAlign: "center", marginTop: 8, maxWidth: 300 },
    emptyButton: { marginTop: 24, alignSelf: "stretch" },
    fab: { position: "absolute", right: PAGE_EDGE, bottom: 24, width: 56, height: 56, borderRadius: 16, backgroundColor: c.primary, alignItems: "center", justifyContent: "center" },
  });
};

export default TransactionTemplatesScreen;
