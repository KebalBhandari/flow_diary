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
            return [{ type, data: filteredCategories }];
        }

        const income = filteredCategories.filter(cat => cat.type === TRANSACTION_TYPES.INCOME);
        const expense = filteredCategories.filter(cat => cat.type === TRANSACTION_TYPES.EXPENSE);

        const groups = [];
        if (income.length > 0) groups.push({ type: TRANSACTION_TYPES.INCOME, data: income });
        if (expense.length > 0) groups.push({ type: TRANSACTION_TYPES.EXPENSE, data: expense });

        return groups;
    }, [filteredCategories, type]);

    const handleSelect = (category) => {
        onSelect(category);
        onClose();
        setSearchQuery("");
    };

    const handleClose = () => {
        onClose();
        setSearchQuery("");
    };

    const renderCategoryItem = (item) => {
        const isSelected = selectedId === item.id;
        const isIncome = item.type === TRANSACTION_TYPES.INCOME;

        return (
            <TouchableOpacity
                key={item.id}
                style={[styles.categoryItem, isSelected && styles.categoryItemSelected]}
                onPress={() => handleSelect(item)}
                activeOpacity={0.7}
            >
                <View
                    style={[
                        styles.categoryIcon,
                        {
                            backgroundColor: isIncome
                                ? theme.colors.successContainer
                                : theme.colors.errorContainer
                        }
                    ]}
                >
                    <MaterialCommunityIcons
                        name={item.icon || "shape"}
                        size={22}
                        color={isIncome ? theme.colors.success : theme.colors.error}
                    />
                </View>
                <View style={styles.categoryInfo}>
                    <Text style={[styles.categoryName, isSelected && styles.categoryNameSelected]}>
                        {item.name}
                    </Text>
                    {item.parentId && (
                        <Text style={styles.categorySubtext}>Subcategory</Text>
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
                {item.data.map(renderCategoryItem)}
            </View>
        </View>
    );

    return (
        <AppModal
            visible={visible}
            animationType="slide"
            onRequestClose={handleClose}
        >
            <View style={[styles.container, gutter]}>
                <StatusBar
                    barStyle={theme.isDark ? "light-content" : "dark-content"}
                    backgroundColor={theme.colors.background}
                />

                <View style={styles.header}>
                    <TouchableOpacity
                        style={styles.closeButton}
                        onPress={handleClose}
                    >
                        <MaterialCommunityIcons
                            name="arrow-left"
                            size={24}
                            color={theme.colors.onSurface}
                        />
                    </TouchableOpacity>
                    <View style={styles.titleContainer}>
                        <Text style={styles.title}>Select category</Text>
                        <Text style={styles.subtitle}>
                            {filteredCategories.length} categories available
                        </Text>
                    </View>
                </View>

                <SearchField value={searchQuery} onChangeText={setSearchQuery} placeholder="Search categories" style={{ marginHorizontal: 16, marginTop: 16, marginBottom: 8 }} />

                <FlatList
                    data={groupedCategories}
                    renderItem={renderSection}
                    keyExtractor={(item) => item.type}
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
                            <Text style={styles.emptySubtext}>Try a different search term</Text>
                        </View>
                    }
                />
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
            marginLeft: 12,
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
