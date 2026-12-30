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
import { useLayout, usePickerGutter, COLUMN_MAX } from "../hooks/useLayout";
import { CATEGORIES } from "../services/categoryService";

import { type } from "../config/theme";

const GRID_EDGE = 12;
const GAP = 8;

const IconPicker = ({ visible, onClose, onSelect, currentIcon }) => {
    const { currentTheme: theme, isDarkMode } = useTheme();
    const [searchQuery, setSearchQuery] = useState("");
    const insets = useSafeAreaInsets();
    const { width, isTablet } = useLayout();
    const gutter = usePickerGutter();
    const columns = isTablet ? 6 : 4;
    const iconSize = Math.floor((Math.min(width, COLUMN_MAX) - GRID_EDGE * 2) / columns) - GAP;
    const styles = getStyles(theme, isDarkMode, insets, iconSize);

    const filteredIcons = useMemo(() => {
        if (!searchQuery.trim()) return CATEGORIES;
        const query = searchQuery.toLowerCase();
        return CATEGORIES.filter((cat) =>
            cat.label.toLowerCase().includes(query) ||
            cat.icon.toLowerCase().includes(query) ||
            cat.key.toLowerCase().includes(query)
        );
    }, [searchQuery]);

    const handleSelect = (icon) => {
        onSelect(icon);
        onClose();
        setSearchQuery("");
    };

    const currentCategoryInfo = useMemo(() => {
        return CATEGORIES.find(cat => cat.icon === currentIcon);
    }, [currentIcon]);

    const handleClose = () => {
        onClose();
        setSearchQuery("");
    };

    const renderIcon = ({ item }) => {
        const isSelected = item.icon === currentIcon;
        return (
            <TouchableOpacity
                style={[
                    styles.iconItem,
                    isSelected && styles.iconItemSelected,
                ]}
                onPress={() => handleSelect(item.icon)}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel={item.label}
                accessibilityState={{ selected: isSelected }}
            >
                <MaterialCommunityIcons
                    name={item.icon}
                    size={24}
                    color={isSelected ? theme.colors.onPrimary : theme.colors.onSurface}
                />
                <Text
                    style={[
                        styles.iconLabel,
                        isSelected && styles.iconLabelSelected,
                    ]}
                    numberOfLines={1}
                >
                    {item.label}
                </Text>
            </TouchableOpacity>
        );
    };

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
                        <Text style={styles.title}>Choose icon</Text>
                        <Text style={styles.subtitle}>{CATEGORIES.length} icons available</Text>
                    </View>
                </View>

                <SearchField value={searchQuery} onChangeText={setSearchQuery} placeholder="Search icons" style={{ marginHorizontal: 16, marginTop: 16, marginBottom: 12 }} />

                {currentIcon && (
                    <View style={styles.currentSelection}>
                        <Text style={styles.currentLabel}>Currently selected:</Text>
                        <View style={styles.currentIconWrapper}>
                            <MaterialCommunityIcons
                                name={currentIcon}
                                size={24}
                                color={theme.colors.primary}
                            />
                            <Text style={styles.currentIconName}>
                                {currentCategoryInfo?.label || currentIcon}
                            </Text>
                        </View>
                    </View>
                )}

                <FlatList
                    data={filteredIcons}
                    renderItem={renderIcon}
                    keyExtractor={(item) => item.key}
                    extraData={currentIcon}
                    keyboardShouldPersistTaps="handled"
                    key={columns}
                    numColumns={columns}
                    contentContainerStyle={styles.iconGrid}
                    showsVerticalScrollIndicator={false}
                    ListEmptyComponent={
                        <View style={styles.emptyState}>
                            <MaterialCommunityIcons
                                name="magnify-close"
                                size={48}
                                color={theme.colors.onSurfaceVariant}
                            />
                            <Text style={styles.emptyText}>No icons found</Text>
                            <Text style={styles.emptySubtext}>Try a different search term</Text>
                        </View>
                    }
                />
            </View>
        </AppModal>
    );
};

const getStyles = (theme, isDarkMode, insets, iconSize) =>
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
            marginBottom: 12,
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
        currentSelection: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            backgroundColor: theme.colors.primaryContainer,
            marginHorizontal: 16,
            marginBottom: 16,
            borderRadius: 12,
            padding: 12,
        },
        currentLabel: {
            fontSize: 13,
            color: theme.colors.primary,
        },
        currentIconWrapper: {
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
        },
        currentIconName: {
            fontSize: 13,
            fontFamily: type.uiMedium,
            color: theme.colors.primary,
        },
        iconGrid: {
            paddingHorizontal: GRID_EDGE,
            paddingBottom: insets.bottom + 40,
        },
        iconItem: {
            width: iconSize,
            minHeight: iconSize,
            justifyContent: "center",
            alignItems: "center",
            borderRadius: 16,
            margin: GAP / 2,
            padding: 8,
            backgroundColor: theme.colors.surface,
            borderWidth: 1,
            borderColor: theme.colors.outline + "20",
        },
        iconItemSelected: {
            backgroundColor: theme.colors.primary,
            borderColor: theme.colors.primary,
        },
        iconLabel: {
            fontSize: 10,
            color: theme.colors.onSurfaceVariant,
            marginTop: 4,
            textAlign: "center",
        },
        iconLabelSelected: {
            color: theme.colors.onPrimary,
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

export default IconPicker;
