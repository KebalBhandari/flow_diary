import React, { useState, useMemo } from "react";
import {
    View,
    StyleSheet,
    FlatList,
    TouchableOpacity,
    StatusBar,
} from "react-native";
import { AppModal } from "./AppModal";
import { Text } from "react-native-paper";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import useTheme from "../store/themeStore";
import { SearchField } from "./SearchField";
import { NewCategoryForm } from "./NewCategoryForm";
import { CategoryBranch } from "./CategoryBranch";
import { nestCategories } from "../utils/categoryTree";
import { Button } from "./ui";
import { usePickerGutter, useTabletType } from "../hooks/useLayout";
import { useCategories } from "../hooks/useCategories";
import { TRANSACTION_TYPES } from "../config/constants";

import { type } from "../config/theme";
const CategoryPicker = ({
    visible,
    onClose,
    onSelect,
    selectedId,
    type = null
}) => {
    const { currentTheme: theme, isDarkMode } = useTheme();
    const { categories } = useCategories();
    const [searchQuery, setSearchQuery] = useState("");
    const [creating, setCreating] = useState(false);
    const insets = useSafeAreaInsets();
    const gutter = usePickerGutter();

    const styles = useTabletType(getStyles(theme, isDarkMode, insets));

    const filteredCategories = useMemo(() => {
        let filtered = categories;

        if (type) {
            filtered = filtered.filter(cat => cat.type === type);
        }

        if (searchQuery.trim()) {
            filtered = filtered.filter(cat =>
                cat.name.toLowerCase().includes(searchQuery.toLowerCase())
            );
        }

        return filtered;
    }, [categories, type, searchQuery]);

    const groupedCategories = useMemo(() => {
        if (type) {
            return filteredCategories.length ? [{ type, data: filteredCategories }] : [];
        }

        const income = filteredCategories.filter(cat => cat.type === TRANSACTION_TYPES.INCOME);
        const expense = filteredCategories.filter(cat => cat.type === TRANSACTION_TYPES.EXPENSE);

        const groups = [];
        if (income.length > 0) groups.push({ type: TRANSACTION_TYPES.INCOME, data: income });
        if (expense.length > 0) groups.push({ type: TRANSACTION_TYPES.EXPENSE, data: expense });

        return groups;
    }, [filteredCategories, type]);

    const handleClose = () => {
        onClose();
        setSearchQuery("");
        setCreating(false);
    };

    const handleSelect = (category) => {
        onSelect(category);
        handleClose();
    };

    const goBack = () => (creating ? setCreating(false) : handleClose());

    const renderCategoryItem = ({ category: item, nested, last }) => {
        const parent = !nested && item.parentId && categories.find((cat) => cat.id === item.parentId);
        const isSelected = selectedId === item.id;
        const isIncome = item.type === TRANSACTION_TYPES.INCOME;

        return (
            <CategoryBranch key={item.id} nested={nested} last={last}>
            <TouchableOpacity
                style={[styles.categoryItem, nested && styles.categoryItemNested, isSelected && styles.categoryItemSelected]}
                onPress={() => handleSelect(item)}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={item.parentId ? `${item.name}, subcategory` : item.name}
            >
                <View
                    style={[
                        styles.categoryIcon,
                        nested && styles.categoryIconNested,
                        {
                            backgroundColor: isIncome
                                ? theme.colors.successContainer
                                : theme.colors.errorContainer
                        }
                    ]}
                >
                    <MaterialCommunityIcons
                        name={item.icon || "shape"}
                        size={nested ? 18 : 22}
                        color={isIncome ? theme.colors.success : theme.colors.error}
                    />
                </View>
                <View style={styles.categoryInfo}>
                    <Text style={[styles.categoryName, isSelected && styles.categoryNameSelected]}>
                        {item.name}
                    </Text>
                    {!!parent && (
                        <Text style={styles.categorySubtext}>{`In ${parent.name}`}</Text>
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
            </CategoryBranch>
        );
    };

    const renderSection = ({ item }) => (
        <View style={styles.section}>
            <View style={styles.sectionHeader}>
                <View
                    style={[
                        styles.sectionIcon,
                        {
                            backgroundColor: item.type === TRANSACTION_TYPES.INCOME
                                ? theme.colors.successContainer
                                : theme.colors.errorContainer
                        }
                    ]}
                >
                    <MaterialCommunityIcons
                        name={item.type === TRANSACTION_TYPES.INCOME ? "arrow-down-circle" : "arrow-up-circle"}
                        size={16}
                        color={item.type === TRANSACTION_TYPES.INCOME ? theme.colors.success : theme.colors.error}
                    />
                </View>
                <Text style={styles.sectionTitle}>
                    {item.type === TRANSACTION_TYPES.INCOME ? "Income" : "Expense"}
                </Text>
                <Text style={styles.sectionCount}>{item.data.length}</Text>
            </View>
            <View style={styles.categoryGrid}>
                {nestCategories(item.data).map(renderCategoryItem)}
            </View>
        </View>
    );

    return (
        <AppModal
            visible={visible}
            animationType="slide"
            onRequestClose={goBack}
        >
            <View style={[styles.container, gutter]}>
                <StatusBar
                    barStyle={theme.isDark ? "light-content" : "dark-content"}
                    backgroundColor={theme.colors.background}
                />

                <View style={styles.header}>
                    <TouchableOpacity
                        style={styles.closeButton}
                        onPress={goBack}
                        accessibilityRole="button"
                        accessibilityLabel="Back"
                    >
                        <MaterialCommunityIcons
                            name="arrow-left"
                            size={24}
                            color={theme.colors.onSurface}
                        />
                    </TouchableOpacity>
                    <View style={styles.titleContainer}>
                        <Text style={styles.title}>{creating ? "New category" : "Select category"}</Text>
                        {!creating && (
                            <Text style={styles.subtitle}>
                                {filteredCategories.length} categories available
                            </Text>
                        )}
                    </View>
                    {!creating && (
                        <TouchableOpacity style={styles.newButton} onPress={() => setCreating(true)} accessibilityRole="button" accessibilityLabel="New category">
                            <MaterialCommunityIcons name="plus" size={18} color={theme.colors.primary} />
                            <Text style={styles.newButtonText}>New</Text>
                        </TouchableOpacity>
                    )}
                </View>

                {creating ? (
                    <NewCategoryForm name={searchQuery.trim()} type={type} categories={categories} onCreated={handleSelect} />
                ) : (
                <>
                <SearchField value={searchQuery} onChangeText={setSearchQuery} placeholder="Search categories" style={{ marginHorizontal: 16, marginTop: 16, marginBottom: 8 }} />

                <FlatList
                    data={groupedCategories}
                    renderItem={renderSection}
                    keyExtractor={(item) => item.type}
                    keyboardShouldPersistTaps="handled"
                    contentContainerStyle={styles.listContent}
                    showsVerticalScrollIndicator={false}
                    ListEmptyComponent={
                        <View style={styles.emptyState}>
                            <MaterialCommunityIcons
                                name="folder-search-outline"
                                size={48}
                                color={theme.colors.onSurfaceVariant}
                            />
                            <Text style={styles.emptyText}>No categories found</Text>
                            <Text style={styles.emptySubtext}>Try a different search term, or add it</Text>
                            <Button
                                label={searchQuery.trim() ? `Add "${searchQuery.trim()}"` : "Add category"}
                                icon="plus"
                                onPress={() => setCreating(true)}
                                style={{ marginTop: 20, maxWidth: "80%" }}
                            />
                        </View>
                    }
                />
                </>
                )}
            </View>
        </AppModal>
    );
};

const getStyles = (theme, isDarkMode, insets) =>
    StyleSheet.create({
        container: {
            flex: 1,
            backgroundColor: theme.colors.background,
            paddingTop: insets.top,
        },
        header: {
            flexDirection: "row",
            alignItems: "center",
            padding: 16,
            borderBottomWidth: 1,
            borderBottomColor: theme.colors.outline + "30",
        },
        closeButton: {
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
            marginLeft: 12,
        },
        newButton: {
            flexDirection: "row",
            alignItems: "center",
            gap: 4,
            minHeight: 40,
            paddingHorizontal: 14,
            borderRadius: 12,
            backgroundColor: theme.colors.primaryContainer,
        },
        newButtonText: {
            fontSize: 14,
            fontFamily: type.uiMedium,
            color: theme.colors.primary,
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
        listContent: {
            padding: 16,
            paddingBottom: insets.bottom + 20,
        },
        section: {
            marginBottom: 20,
        },
        sectionHeader: {
            flexDirection: "row",
            alignItems: "center",
            marginBottom: 12,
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
            fontSize: 14,
            fontFamily: type.uiMedium,
            color: theme.colors.onSurface,
            flex: 1,
        },
        sectionCount: {
            fontSize: 12,
            color: theme.colors.onSurfaceVariant,
            backgroundColor: theme.colors.surfaceVariant,
            paddingHorizontal: 8,
            paddingVertical: 2,
            borderRadius: 10,
        },
        categoryGrid: {
            gap: 8,
        },
        categoryItem: {
            flexDirection: "row",
            alignItems: "center",
            backgroundColor: theme.colors.surface,
            borderRadius: 12,
            padding: 12,
            borderWidth: 1,
            borderColor: theme.colors.outline + "20",
        },
        categoryItemNested: {
            paddingVertical: 8,
        },
        categoryItemSelected: {
            backgroundColor: theme.colors.primaryContainer,
            borderColor: theme.colors.primary,
        },
        categoryIcon: {
            width: 44,
            height: 44,
            borderRadius: 12,
            justifyContent: "center",
            alignItems: "center",
        },
        categoryIconNested: {
            width: 36,
            height: 36,
            borderRadius: 10,
        },
        categoryInfo: {
            flex: 1,
            marginLeft: 12,
        },
        categoryName: {
            fontSize: 15,
            fontFamily: type.uiMedium,
            color: theme.colors.onSurface,
        },
        categoryNameSelected: {
            color: theme.colors.primary,
        },
        categorySubtext: {
            fontSize: 11,
            color: theme.colors.onSurfaceVariant,
            marginTop: 2,
        },
        emptyState: {
            alignItems: "center",
            paddingVertical: 60,
        },
        emptyText: {
            fontSize: 16,
            fontFamily: type.uiMedium,
            color: theme.colors.onSurfaceVariant,
            marginTop: 16,
        },
        emptySubtext: {
            fontSize: 13,
            color: theme.colors.onSurfaceVariant,
            marginTop: 4,
        },
    });

export default CategoryPicker;
