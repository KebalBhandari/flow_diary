import React, { useState, useMemo } from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  FlatList,
} from "react-native";
import { AppModal } from "../components/AppModal";
import { Text, ActivityIndicator } from "react-native-paper";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  useCategories,
  useCreateCategory,
  useUpdateCategory,
} from "../hooks/useCategories";
import useTheme from "../store/themeStore";
import { usePickerGutter, useTabletType } from "../hooks/useLayout";
import useAuthStore from "../store/authStore";
import { TRANSACTION_TYPES } from "../config/constants";
import IconPicker from "../components/IconPicker";

import { type } from "../config/theme";
import { appAlert } from "../components/Dialog";
import { SearchField } from "../components/SearchField";
import { sameNameMessage } from "../utils/categoryTree";
const CreateCategoryScreen = ({ navigation, route }) => {
  const { currentTheme: theme, isDarkMode } = useTheme();
  const { categories } = useCategories();
  const { mutate: createCategory, isPending: isCreating } = useCreateCategory();
  const { mutate: updateCategory, isPending: isUpdating } = useUpdateCategory();
  const insets = useSafeAreaInsets();
  const gutter = usePickerGutter();

  const editingCategory = route.params?.category || null;
  const parentCategory = route.params?.parent || null;

  const [name, setName] = useState(editingCategory?.name || "");
  const [icon, setIcon] = useState(editingCategory?.icon || "shape");
  const [type, setType] = useState(
    editingCategory?.type || parentCategory?.type || route.params?.type || TRANSACTION_TYPES.EXPENSE,
  );
  const [parentId, setParentId] = useState(
    editingCategory?.parentId || parentCategory?.id || null,
  );

  const [showIconPicker, setShowIconPicker] = useState(false);
  const [showParentPicker, setShowParentPicker] = useState(false);
  const [parentSearchQuery, setParentSearchQuery] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const { userProfile, user: authUser } = useAuthStore();

  const styles = useTabletType(getStyles(theme, isDarkMode, insets));

  const parentCategories = useMemo(() => {
    if (editingCategory && categories.some((cat) => cat.parentId === editingCategory.id)) return [];
    return categories.filter((cat) => !cat.parentId && cat.type === type && cat.id !== editingCategory?.id);
  }, [categories, type, editingCategory]);

  const selectedParent = useMemo(() => {
    return categories.find((cat) => cat.id === parentId);
  }, [categories, parentId]);

  const filteredParentCategories = useMemo(() => {
    if (!parentSearchQuery.trim()) return parentCategories;
    return parentCategories.filter((cat) =>
      cat.name.toLowerCase().includes(parentSearchQuery.toLowerCase()),
    );
  }, [parentCategories, parentSearchQuery]);

  const handleSave = () => {
    if (isSaving) return;
    if (!name.trim()) {
      appAlert("Missing name", "Please enter a category name");
      return;
    }
    const taken = sameNameMessage(categories, { name, type, editing: editingCategory });
    if (taken) {
      appAlert("Name already exists", taken);
      return;
    }
    setIsSaving(true);

    const categoryData = {
      name: name.trim(),
      icon,
      type,
      parentId: parentId || null,
      order: editingCategory?.order ?? categories.length,
    };

    try {
      if (editingCategory) {
        updateCategory(
          { categoryId: editingCategory.id, updates: categoryData },
          {
            onSuccess: () => {
              requestAnimationFrame(() => navigation.goBack());
            },
            onError: (error) => {
              setIsSaving(false);
              appAlert(
                "Error",
                error.message || "Failed to update category",
              );
            },
          },
        );
      } else {
        createCategory(categoryData, {
          onSuccess: () => {
            requestAnimationFrame(() => navigation.goBack());
          },
          onError: (error) => {
            setIsSaving(false);
            appAlert("Error", error.message || "Failed to create category");
          },
        });
      }
    } catch (error) {
      setIsSaving(false);
      appAlert("Error", "An unexpected error occurred");
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.headerButton}
          onPress={() => navigation.goBack()}
          disabled={isSaving}
        >
          <MaterialCommunityIcons
            name="close"
            size={22}
            color={theme.colors.onSurface}
          />
        </TouchableOpacity>
        <View style={styles.titleContainer}>
          <Text style={styles.title}>
            {editingCategory ? "Edit category" : "New category"}
          </Text>
          {parentCategory ? (
            <Text style={styles.subtitle}>{`Inside ${parentCategory.name}`}</Text>
          ) : null}
        </View>
        <TouchableOpacity
          style={[
            styles.headerButton,
            {
              backgroundColor: isSaving
                ? theme.colors.surfaceVariant
                : theme.colors.primary,
            },
          ]}
          onPress={handleSave}
          disabled={isSaving}
        >
          {isSaving ? (
            <ActivityIndicator size="small" color={theme.colors.primary} />
          ) : (
            <MaterialCommunityIcons
              name="check"
              size={22}
              color={theme.colors.onPrimary}
            />
          )}
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.content}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <TouchableOpacity
          style={styles.iconSelector}
          onPress={() => setShowIconPicker(true)}
          disabled={isSaving}
        >
          <View
            style={[
              styles.iconPreview,
              { backgroundColor: theme.colors.primaryContainer },
            ]}
          >
            <MaterialCommunityIcons
              name={icon}
              size={40}
              color={theme.colors.primary}
            />
          </View>
          <View style={styles.iconSelectorInfo}>
            <Text style={styles.iconSelectorLabel}>Category icon</Text>
            <Text style={styles.iconSelectorName}>{icon}</Text>
          </View>
          <MaterialCommunityIcons
            name="chevron-right"
            size={22}
            color={theme.colors.onSurfaceVariant}
          />
        </TouchableOpacity>

        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>CATEGORY NAME</Text>
          <View style={styles.inputWrapper}>
            <MaterialCommunityIcons
              name="tag"
              size={20}
              color={theme.colors.onSurfaceVariant}
            />
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="e.g., Groceries"
              placeholderTextColor={theme.colors.onSurfaceVariant}
              style={styles.input}
              editable={!isSaving}
              autoFocus={!editingCategory}
            />
          </View>
        </View>

        {!parentCategory && (
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>CATEGORY TYPE</Text>
            <View style={styles.typeSelector}>
              <TouchableOpacity
                style={[
                  styles.typeButton,
                  type === TRANSACTION_TYPES.EXPENSE &&
                    styles.typeButtonActiveExpense,
                ]}
                onPress={() => {
                  setType(TRANSACTION_TYPES.EXPENSE);
                  setParentId(null);
                }}
                disabled={isSaving || !!editingCategory}
              >
                <MaterialCommunityIcons
                  name="arrow-up-circle"
                  size={20}
                  color={
                    type === TRANSACTION_TYPES.EXPENSE
                      ? theme.colors.onPrimary
                      : theme.colors.error
                  }
                />
                <Text
                  style={[
                    styles.typeButtonText,
                    type === TRANSACTION_TYPES.EXPENSE &&
                      styles.typeButtonTextActive,
                  ]}
                >
                  Expense
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.typeButton,
                  type === TRANSACTION_TYPES.INCOME &&
                    styles.typeButtonActiveIncome,
                ]}
                onPress={() => {
                  setType(TRANSACTION_TYPES.INCOME);
                  setParentId(null);
                }}
                disabled={isSaving || !!editingCategory}
              >
                <MaterialCommunityIcons
                  name="arrow-down-circle"
                  size={20}
                  color={
                    type === TRANSACTION_TYPES.INCOME
                      ? theme.colors.onPrimary
                      : theme.colors.success
                  }
                />
                <Text
                  style={[
                    styles.typeButtonText,
                    type === TRANSACTION_TYPES.INCOME &&
                      styles.typeButtonTextActive,
                  ]}
                >
                  Income
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {!parentCategory && (
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>PARENT CATEGORY (OPTIONAL)</Text>
            <TouchableOpacity
              style={styles.parentSelector}
              onPress={() => setShowParentPicker(true)}
              disabled={isSaving || parentCategories.length === 0}
            >
              {selectedParent ? (
                <>
                  <View
                    style={[
                      styles.parentSelectorIcon,
                      {
                        backgroundColor:
                          selectedParent.type === TRANSACTION_TYPES.INCOME
                            ? theme.colors.successContainer
                            : theme.colors.errorContainer,
                      },
                    ]}
                  >
                    <MaterialCommunityIcons
                      name={selectedParent.icon || "shape"}
                      size={20}
                      color={
                        selectedParent.type === TRANSACTION_TYPES.INCOME
                          ? theme.colors.success
                          : theme.colors.error
                      }
                    />
                  </View>
                  <Text style={styles.parentSelectorText}>
                    {selectedParent.name}
                  </Text>
                  <TouchableOpacity
                    onPress={() => setParentId(null)}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  >
                    <MaterialCommunityIcons
                      name="close-circle"
                      size={20}
                      color={theme.colors.onSurfaceVariant}
                    />
                  </TouchableOpacity>
                </>
              ) : (
                <>
                  <View
                    style={[
                      styles.parentSelectorIcon,
                      { backgroundColor: theme.colors.surfaceVariant },
                    ]}
                  >
                    <MaterialCommunityIcons
                      name="folder-outline"
                      size={20}
                      color={theme.colors.onSurfaceVariant}
                    />
                  </View>
                  <Text style={styles.parentSelectorPlaceholder}>
                    {parentCategories.length === 0
                      ? "No parent categories"
                      : "None (Top-level category)"}
                  </Text>
                </>
              )}
              <MaterialCommunityIcons
                name="chevron-right"
                size={22}
                color={theme.colors.onSurfaceVariant}
              />
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.infoCard}>
          <MaterialCommunityIcons
            name="information-outline"
            size={20}
            color={theme.colors.primary}
          />
          <Text style={styles.infoText}>
            Categories help you organize and track your transactions. You can
            create subcategories for more detailed tracking.
          </Text>
        </View>
      </ScrollView>

      <IconPicker
        visible={showIconPicker}
        onClose={() => setShowIconPicker(false)}
        onSelect={(selectedIcon) => setIcon(selectedIcon)}
        currentIcon={icon}
      />

      <AppModal
        visible={showParentPicker}
        animationType="slide"
        onRequestClose={() => setShowParentPicker(false)}
      >
        <View style={[styles.pickerContainer, gutter]}>
          <View style={styles.pickerHeader}>
            <TouchableOpacity
              style={styles.pickerCloseButton}
              onPress={() => {
                setShowParentPicker(false);
                setParentSearchQuery("");
              }}
            >
              <MaterialCommunityIcons
                name="arrow-left"
                size={24}
                color={theme.colors.onSurface}
              />
            </TouchableOpacity>
            <View style={styles.pickerTitleContainer}>
              <Text style={styles.pickerTitle}>Select parent category</Text>
              <Text style={styles.pickerSubtitle}>
                {parentCategories.length} categories available
              </Text>
            </View>
          </View>

          <SearchField value={parentSearchQuery} onChangeText={setParentSearchQuery} placeholder="Search categories" style={{ marginHorizontal: 16, marginTop: 16, marginBottom: 8 }} />

          <FlatList
            data={[
              ...(parentSearchQuery.trim()
                ? []
                : [
                    {
                      id: null,
                      name: "None",
                      icon: "folder-remove-outline",
                      isNone: true,
                    },
                  ]),
              ...filteredParentCategories,
            ]}
            keyExtractor={(item) => item.id || "none"}
            contentContainerStyle={styles.pickerListContent}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => {
              const isSelected = item.isNone ? !parentId : parentId === item.id;
              const isIncome = item.type === TRANSACTION_TYPES.INCOME;
              return (
                <TouchableOpacity
                  style={[
                    styles.pickerItem,
                    isSelected && styles.pickerItemSelected,
                  ]}
                  onPress={() => {
                    setParentId(item.isNone ? null : item.id);
                    setShowParentPicker(false);
                    setParentSearchQuery("");
                  }}
                >
                  <View
                    style={[
                      styles.pickerItemIcon,
                      {
                        backgroundColor: item.isNone
                          ? theme.colors.surfaceVariant
                          : isIncome
                            ? theme.colors.successContainer
                            : theme.colors.errorContainer,
                      },
                    ]}
                  >
                    <MaterialCommunityIcons
                      name={item.icon || "shape"}
                      size={22}
                      color={
                        item.isNone
                          ? theme.colors.onSurfaceVariant
                          : isIncome
                            ? theme.colors.success
                            : theme.colors.error
                      }
                    />
                  </View>
                  <View style={styles.pickerItemInfo}>
                    <Text
                      style={[
                        styles.pickerItemName,
                        isSelected && styles.pickerItemNameSelected,
                      ]}
                    >
                      {item.name}
                    </Text>
                    {item.isNone && (
                      <Text style={styles.pickerItemSubtext}>
                        Create as top-level category
                      </Text>
                    )}
                  </View>
                  {isSelected && (
                    <MaterialCommunityIcons
                      name="check-circle"
                      size={22}
                      color={theme.colors.primary}
                    />
                  )}
                </TouchableOpacity>
              );
            }}
            ListEmptyComponent={
              <View style={styles.pickerEmptyState}>
                <MaterialCommunityIcons
                  name="folder-open-outline"
                  size={48}
                  color={theme.colors.onSurfaceVariant}
                />
                <Text style={styles.pickerEmptyText}>No parent categories</Text>
                <Text style={styles.pickerEmptySubtext}>
                  Create a top-level category first
                </Text>
              </View>
            }
          />
        </View>
      </AppModal>

    </KeyboardAvoidingView>
  );
};

const getStyles = (theme, isDarkMode, insets) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      padding: 16,
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.outline + "30",
    },
    headerButton: {
      width: 40,
      height: 40,
      borderRadius: 12,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: theme.colors.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.colors.outline,
    },
    titleContainer: {
      flex: 1,
      alignItems: "center",
    },
    title: {
      fontSize: 18,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
    },
    subtitle: {
      fontSize: 12,
      color: theme.colors.onSurfaceVariant,
      marginTop: 2,
    },
    content: {
      flex: 1,
    },
    scrollContent: {
      padding: 16,
      paddingBottom: 40,
    },
    iconSelector: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: theme.colors.surface,
      borderRadius: 16,
      padding: 16,
      marginBottom: 24,
      borderWidth: 1,
      borderColor: theme.colors.outline + "20",
    },
    iconPreview: {
      width: 72,
      height: 72,
      borderRadius: 16,
      justifyContent: "center",
      alignItems: "center",
    },
    iconSelectorInfo: {
      flex: 1,
      marginLeft: 16,
    },
    iconSelectorLabel: {
      fontSize: 14,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
    },
    iconSelectorName: {
      fontSize: 12,
      color: theme.colors.onSurfaceVariant,
      marginTop: 4,
    },
    inputGroup: {
      marginBottom: 20,
    },
    inputLabel: {
      fontSize: 11,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurfaceVariant,
      marginBottom: 8,
    },
    inputWrapper: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: theme.colors.surface,
      borderRadius: 16,
      paddingHorizontal: 16,
      height: 52,
      borderWidth: 1,
      borderColor: theme.colors.outline + "30",
      gap: 12,
    },
    input: {
      flex: 1,
      fontSize: 15,
      color: theme.colors.onSurface,
    },
    typeSelector: {
      flexDirection: "row",
      gap: 12,
    },
    typeButton: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      height: 52,
      borderRadius: 16,
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.outline + "30",
    },
    typeButtonActiveExpense: {
      backgroundColor: theme.colors.error,
      borderColor: theme.colors.error,
    },
    typeButtonActiveIncome: {
      backgroundColor: theme.colors.success,
      borderColor: theme.colors.success,
    },
    typeButtonText: {
      fontSize: 14,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurfaceVariant,
    },
    typeButtonTextActive: {
      color: theme.colors.onPrimary,
    },
    parentList: {
      gap: 8,
    },
    parentChip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderRadius: 20,
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.outline + "30",
    },
    parentChipSelected: {
      backgroundColor: theme.colors.primary,
      borderColor: theme.colors.primary,
    },
    parentChipText: {
      fontSize: 13,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
    },
    parentChipTextSelected: {
      color: theme.colors.onPrimary,
    },
    infoCard: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 12,
      backgroundColor: theme.colors.primaryContainer + "40",
      borderRadius: 16,
      padding: 16,
      marginTop: 12,
    },
    infoText: {
      flex: 1,
      fontSize: 13,
      color: theme.colors.onSurface,
      lineHeight: 18,
    },

    parentSelector: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: theme.colors.surface,
      borderRadius: 16,
      paddingVertical: 16,
      paddingHorizontal: 16,
      borderWidth: 1,
      borderColor: theme.colors.outline + "40",
    },
    parentSelectorIcon: {
      width: 36,
      height: 36,
      borderRadius: 10,
      justifyContent: "center",
      alignItems: "center",
      marginRight: 12,
    },
    parentSelectorText: {
      flex: 1,
      fontSize: 14,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
    },
    parentSelectorPlaceholder: {
      flex: 1,
      fontSize: 14,
      color: theme.colors.onSurfaceVariant,
    },

    pickerContainer: {
      flex: 1,
      backgroundColor: theme.colors.background,
      paddingTop: insets.top,
    },
    pickerHeader: {
      flexDirection: "row",
      alignItems: "center",
      padding: 16,
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.outline + "30",
    },
    searchContainer: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: theme.colors.surface,
      marginHorizontal: 16,
      marginTop: 16,
      marginBottom: 8,
      borderRadius: 12,
      paddingHorizontal: 16,
      height: 48,
      gap: 12,
      borderWidth: 1,
      borderColor: theme.colors.outline + "30",
    },
    searchInput: {
      flex: 1,
      fontSize: 15,
      color: theme.colors.onSurface,
    },
    pickerCloseButton: {
      width: 40,
      height: 40,
      borderRadius: 12,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: theme.colors.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.colors.outline,
    },
    pickerTitleContainer: {
      marginLeft: 12,
    },
    pickerTitle: {
      fontSize: 18,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
    },
    pickerSubtitle: {
      fontSize: 12,
      color: theme.colors.onSurfaceVariant,
      marginTop: 2,
    },
    pickerListContent: {
      padding: 16,
      paddingBottom: insets.bottom + 20,
      gap: 8,
    },
    pickerItem: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: theme.colors.surface,
      borderRadius: 12,
      padding: 12,
      borderWidth: 1,
      borderColor: theme.colors.outline + "20",
    },
    pickerItemSelected: {
      backgroundColor: theme.colors.primaryContainer,
      borderColor: theme.colors.primary,
    },
    pickerItemIcon: {
      width: 44,
      height: 44,
      borderRadius: 12,
      justifyContent: "center",
      alignItems: "center",
    },
    pickerItemInfo: {
      flex: 1,
      marginLeft: 12,
    },
    pickerItemName: {
      fontSize: 15,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
    },
    pickerItemNameSelected: {
      color: theme.colors.primary,
    },
    pickerItemSubtext: {
      fontSize: 11,
      color: theme.colors.onSurfaceVariant,
      marginTop: 2,
    },
    pickerEmptyState: {
      alignItems: "center",
      paddingVertical: 60,
    },
    pickerEmptyText: {
      fontSize: 16,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurfaceVariant,
      marginTop: 16,
    },
    pickerEmptySubtext: {
      fontSize: 13,
      color: theme.colors.onSurfaceVariant,
      marginTop: 4,
    },
  });

export default CreateCategoryScreen;
