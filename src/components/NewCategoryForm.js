import { useState } from "react";
import { ScrollView, StyleSheet, TouchableOpacity } from "react-native";
import { Icon, Text } from "react-native-paper";
import useTheme from "../store/themeStore";
import { type as fonts } from "../config/theme";
import { TRANSACTION_TYPES } from "../config/constants";
import { useCreateCategory } from "../hooks/useCategories";
import { Button, Field, Pebble, Segmented } from "./ui";
import IconPicker from "./IconPicker";
import { sameNameMessage } from "../utils/categoryTree";

const TYPES = [
  { value: TRANSACTION_TYPES.EXPENSE, label: "Expense" },
  { value: TRANSACTION_TYPES.INCOME, label: "Income" },
];

export const NewCategoryForm = ({ name: startName = "", type, categories, onCreated }) => {
  const { currentTheme: theme } = useTheme();
  const s = getStyles(theme);
  const { mutate: createCategory, isPending } = useCreateCategory();
  const [name, setName] = useState(startName);
  const [icon, setIcon] = useState("shape");
  const [kind, setKind] = useState(type || TRANSACTION_TYPES.EXPENSE);
  const [choosing, setChoosing] = useState(false);
  const [error, setError] = useState(null);

  const save = () => {
    const clean = name.trim();
    if (!clean) return setError("Enter a category name");
    const taken = sameNameMessage(categories, { name: clean, type: kind });
    if (taken) return setError(taken);
    createCategory(
      { name: clean, icon, type: kind, parentId: null, order: categories.length },
      { onSuccess: onCreated, onError: (e) => setError(e?.message || "The category was not saved. Try again") },
    );
  };

  return (
    <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
      <Field
        label="Name"
        value={name}
        onChangeText={(text) => {
          setName(text);
          setError(null);
        }}
        placeholder="e.g. Groceries"
        maxLength={60}
        autoFocus
        returnKeyType="done"
        onSubmitEditing={save}
      />
      {!!error && <Text style={s.error}>{error}</Text>}
      <TouchableOpacity style={s.icon} onPress={() => setChoosing(true)} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel="Choose icon">
        <Pebble icon={icon} size={44} iconSize={24} />
        <Text style={s.iconText}>Choose icon</Text>
        <Icon source="chevron-right" size={20} color={theme.colors.onSurfaceVariant} />
      </TouchableOpacity>
      {!type && <Segmented options={TYPES} value={kind} onChange={setKind} />}
      <Button label="Create and use" icon="check" onPress={save} loading={isPending} />
      <IconPicker visible={choosing} onClose={() => setChoosing(false)} onSelect={setIcon} currentIcon={icon} />
    </ScrollView>
  );
};

const getStyles = (theme) => {
  const c = theme.colors;
  return StyleSheet.create({
    content: { padding: 16, gap: 16 },
    error: { fontFamily: fonts.ui, fontSize: 12, lineHeight: 16, marginTop: -8, color: c.error },
    icon: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      padding: 12,
      borderRadius: 12,
      backgroundColor: c.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: c.outline,
    },
    iconText: { flex: 1, fontFamily: fonts.ui, fontSize: 15, color: c.onSurface },
  });
};
