import React, { useMemo, useState } from "react";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  StatusBar,
} from "react-native";
import { Text } from "react-native-paper";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import {
  useCategories,
  useDeleteCategory,
} from "../hooks/useCategories";
import useTheme from "../store/themeStore";
import { useTwoColumns, useTabletType } from "../hooks/useLayout";
import { TRANSACTION_TYPES } from "../config/constants";
import AppLoader from "../components/AppLoader";

import { type } from "../config/theme";
import { appAlert } from "../components/Dialog";
const openMemory = {};

const CategoryManagementScreen = ({ navigation }) => {
  const { currentTheme: theme } = useTheme();
  const { categories, isLoading } = useCategories();
  const { mutate: deleteCategory } = useDeleteCategory();
  const [open, setOpen] = useState(() => ({ ...openMemory }));
  const toggle = (key) =>
    setOpen((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      Object.assign(openMemory, next);
      return next;
    });

  const parentCategories = useMemo(() => {
    return categories.filter((cat) => !cat.parentId);
  }, [categories]);

  const getSubcategories = (parentId) => {
    return categories.filter((cat) => cat.parentId === parentId);
  };

  const handleCreateCategory = (parent = null) => {
    navigation.navigate("CreateCategoryScreen", {
      parent: parent,
      category: null,
    });
  };

  const handleEditCategory = (category) => {
    navigation.navigate("CreateCategoryScreen", {
      category: category,
      parent: null,
    });
  };



  const handleDeleteCategory = (category) => {
    const subcategories = getSubcategories(category.id);
    const message =
      subcategories.length > 0
        ? `This will also delete ${subcategories.length} subcategory(ies). Continue?`
        : "Are you sure you want to delete this category?";

    appAlert("Delete category", message, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          subcategories.forEach((sub) => deleteCategory(sub.id));
          deleteCategory(category.id);
        },
      },
    ]);
  };

  const styles = useTabletType(getStyles(theme));
  const twoColumns = useTwoColumns();

  if (isLoading) {
    return <AppLoader />;
  }

  const renderCategory = (category, isSubcategory = false) => {
    const subcategories = getSubcategories(category.id);
    const isIncome = category.type === TRANSACTION_TYPES.INCOME;

    return (
      <View key={category.id} style={isSubcategory ? styles.subcategoryWrapper : null}>
        <View style={[styles.categoryCard, isSubcategory && styles.subcategoryCard]}>
          <View style={styles.categoryLeft}>
            <View
              style={[
                styles.categoryIconContainer,
                {
                  backgroundColor: isIncome
                    ? theme.colors.successContainer
                    : theme.colors.errorContainer,
                },
              ]}
            >
              <MaterialCommunityIcons
                name={category.icon}
                size={20}
                color={isIncome ? theme.colors.success : theme.colors.error}
              />
            </View>
            <View style={styles.categoryInfo}>
              <Text style={styles.categoryName}>{category.name}</Text>
              {!isSubcategory && subcategories.length > 0 && (
                <Text style={styles.categoryType}>
                  {subcategories.length} {subcategories.length === 1 ? "subcategory" : "subcategories"}
                </Text>
              )}
            </View>
          </View>
          <View style={styles.categoryActions}>
            {!isSubcategory && (
              <TouchableOpacity
                style={styles.actionButton}
                onPress={() => handleCreateCategory(category)}
              >
                <MaterialCommunityIcons
                  name="plus"
                  size={18}
                  color={theme.colors.primary}
                />
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => handleEditCategory(category)}
            >
              <MaterialCommunityIcons
                name="pencil"
                size={18}
                color={theme.colors.onSurfaceVariant}
              />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => handleDeleteCategory(category)}
            >
              <MaterialCommunityIcons
                name="delete"
                size={18}
                color={theme.colors.error}
              />
            </TouchableOpacity>
          </View>
        </View>
        {subcategories.length > 0 && (
          <View style={styles.subcategoriesList}>
            {subcategories.map((sub) => renderCategory(sub, true))}
          </View>
        )}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <StatusBar
        barStyle={theme.isDark ? "light-content" : "dark-content"}
        backgroundColor="transparent"
        translucent
      />

      <View style={styles.header}>
        <View style={styles.headerContent}>
          <TouchableOpacity
            style={styles.headerButton}
            onPress={() => navigation.goBack()}
          >
            <MaterialCommunityIcons
              name="arrow-left"
              size={22}
              color={theme.colors.onSurface}
            />
          </TouchableOpacity>
          <View style={styles.titleContainer}>
            <Text style={styles.title}>Categories</Text>
          </View>
          <TouchableOpacity
            style={[styles.headerButton, { backgroundColor: theme.colors.primary }]}
            onPress={() => handleCreateCategory()}
          >
            <MaterialCommunityIcons
              name="plus"
              size={22}
              color={theme.colors.onPrimary}
            />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        style={styles.content}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, twoColumns && styles.scrollWide]}
      >
        {[
          {
            key: TRANSACTION_TYPES.INCOME,
            title: "Income categories",
            icon: "arrow-down-circle",
            tint: theme.colors.success,
            bg: theme.colors.successContainer,
            empty: "No income categories yet",
          },
          {
            key: TRANSACTION_TYPES.EXPENSE,
            title: "Expense categories",
            icon: "arrow-up-circle",
            tint: theme.colors.error,
            bg: theme.colors.errorContainer,
            empty: "No expense categories yet",
          },
        ].map((group) => {
          const items = parentCategories.filter((cat) => cat.type === group.key);
          const subCount = items.reduce((n, cat) => n + getSubcategories(cat.id).length, 0);
          const isOpen = !!open[group.key];
          return (
            <View key={group.key} style={[styles.section, styles.collapsible, twoColumns && styles.sectionHalf]}>
              <TouchableOpacity
                style={styles.sectionHeader}
                onPress={() => toggle(group.key)}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityState={{ expanded: isOpen }}
                accessibilityLabel={`${group.title}, ${items.length}`}
              >
                <View style={[styles.sectionIcon, { backgroundColor: group.bg }]}>
                  <MaterialCommunityIcons name={group.icon} size={16} color={group.tint} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.sectionTitle}>{group.title}</Text>
                  <Text style={styles.sectionMeta}>
                    {items.length} {items.length === 1 ? "category" : "categories"}
                    {subCount ? `, ${subCount} sub` : ""}
                  </Text>
                </View>
                <Animated.View style={{ transform: [{ rotate: isOpen ? "180deg" : "0deg" }] }}>
                  <MaterialCommunityIcons name="chevron-down" size={22} color={theme.colors.onSurfaceVariant} />
                </Animated.View>
              </TouchableOpacity>
              {isOpen && (
                <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(120)} style={styles.sectionBody}>
                  {items.map((cat) => renderCategory(cat))}
                  {items.length === 0 && <Text style={styles.emptyText}>{group.empty}</Text>}
                  <TouchableOpacity
                    style={styles.addInline}
                    onPress={() => navigation.navigate("CreateCategoryScreen", { parent: null, category: null, type: group.key })}
                    accessibilityRole="button"
                  >
                    <MaterialCommunityIcons name="plus" size={18} color={theme.colors.primary} />
                    <Text style={styles.addInlineText}>Add category</Text>
                  </TouchableOpacity>
                </Animated.View>
              )}
            </View>
          );
        })}
      </ScrollView>

    </View>
  );
};

const getStyles = (theme) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    header: {
      backgroundColor: theme.colors.background,
      paddingTop: 8,
      paddingBottom: 12,
    },
    headerContent: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 12,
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

    scrollWide: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 24,
      paddingHorizontal: 20,
    },
    sectionHalf: {
      flex: 1,
    },

    section: {
      marginBottom: 12,
    },
    collapsible: {
      borderRadius: 16,
      backgroundColor: theme.colors.surface,
      borderWidth: theme.isDark ? StyleSheet.hairlineWidth : 0,
      borderColor: theme.colors.outline,
      overflow: "hidden",
    },
    sectionHeader: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 16,
      paddingVertical: 14,
    },
    sectionMeta: {
      fontSize: 12,
      fontFamily: type.mono,
      color: theme.colors.muted,
      marginTop: 2,
    },
    sectionBody: {
      paddingHorizontal: 12,
      paddingBottom: 8,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.colors.outline,
      paddingTop: 12,
    },
    addInline: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      height: 44,
      borderRadius: 12,
      marginTop: 4,
    },
    addInlineText: {
      fontSize: 14,
      fontFamily: type.uiMedium,
      color: theme.colors.primary,
    },
    sectionIcon: {
      width: 28,
      height: 28,
      borderRadius: 8,
      justifyContent: "center",
      alignItems: "center",
      marginRight: 12,
    },
    sectionTitle: {
      fontSize: 15,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
    },
    emptyText: {
      fontSize: 13,
      color: theme.colors.onSurfaceVariant,
      textAlign: "center",
      paddingVertical: 20,
    },

    categoryCard: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: theme.colors.background,
      borderRadius: 12,
      padding: 12,
      marginBottom: 8,
    },
    subcategoryWrapper: {
      marginLeft: 24,
    },
    subcategoryCard: {
      backgroundColor: theme.colors.surfaceVariant,
    },
    categoryLeft: {
      flexDirection: "row",
      alignItems: "center",
      flex: 1,
    },
    categoryIconContainer: {
      width: 40,
      height: 40,
      borderRadius: 10,
      justifyContent: "center",
      alignItems: "center",
      marginRight: 12,
    },
    categoryInfo: {
      flex: 1,
    },
    categoryName: {
      fontSize: 14,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
      marginBottom: 2,
    },
    categoryType: {
      fontSize: 12,
      fontFamily: type.ui,
      color: theme.colors.onSurfaceVariant,
      marginTop: 1,
    },
    categoryActions: {
      flexDirection: "row",
      gap: 4,
    },
    actionButton: {
      width: 32,
      height: 32,
      borderRadius: 8,
      backgroundColor: theme.colors.surfaceVariant,
      justifyContent: "center",
      alignItems: "center",
    },
    subcategoriesList: {
      marginTop: 4,
    },

    modalContainer: {
      backgroundColor: theme.colors.surface,
      margin: 16,
      borderRadius: 20,
      padding: 20,
      maxHeight: "80%",
    },
    modalTitle: {
      fontSize: 18,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
      marginBottom: 20,
      textAlign: "center",
    },
    iconSelector: {
      flexDirection: "row",
      alignItems: "center",
      padding: 12,
      backgroundColor: theme.colors.surfaceVariant,
      borderRadius: 16,
      marginBottom: 20,
    },
    selectedIcon: {
      width: 56,
      height: 56,
      borderRadius: 16,
      justifyContent: "center",
      alignItems: "center",
    },
    iconSelectorInfo: {
      flex: 1,
      marginLeft: 12,
    },
    iconSelectorText: {
      fontSize: 14,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
    },
    iconSelectorName: {
      fontSize: 12,
      color: theme.colors.onSurfaceVariant,
      marginTop: 2,
    },

    inputGroup: {
      marginBottom: 16,
    },
    inputLabel: {
      fontSize: 12,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurfaceVariant,
      marginBottom: 8,
    },
    inputWrapper: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: theme.colors.surfaceVariant,
      borderRadius: 12,
      paddingHorizontal: 16,
      height: 48,
    },
    inputIcon: {
      marginRight: 12,
    },
    input: {
      flex: 1,
      fontSize: 14,
      color: theme.colors.onSurface,
    },

    typeButtons: {
      flexDirection: "row",
      gap: 12,
    },
    typeButton: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      paddingVertical: 12,
      borderRadius: 12,
      backgroundColor: theme.colors.surfaceVariant,
    },
    typeButtonActiveIncome: {
      backgroundColor: theme.colors.success,
    },
    typeButtonActiveExpense: {
      backgroundColor: theme.colors.error,
    },
    typeButtonText: {
      fontSize: 14,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurfaceVariant,
    },
    typeButtonTextActive: {
      color: theme.colors.onPrimary,
    },

    modalActions: {
      flexDirection: "row",
      gap: 12,
      marginTop: 20,
    },
    cancelButton: {
      flex: 1,
      height: 48,
      borderRadius: 12,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: theme.colors.surfaceVariant,
    },
    cancelButtonText: {
      fontSize: 14,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
    },
    saveButton: {
      flex: 1,
      height: 48,
      borderRadius: 12,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: theme.colors.primary,
    },
    saveButtonText: {
      fontSize: 14,
      fontFamily: type.uiMedium,
      color: theme.colors.onPrimary,
    },
  });

export default CategoryManagementScreen;
