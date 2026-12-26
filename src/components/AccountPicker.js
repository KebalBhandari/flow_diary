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
import { useAccounts } from "../hooks/useAccounts";
import { ACCOUNT_TYPE_LABELS } from "../config/constants";

import { type } from "../config/theme";
const AccountPicker = ({
    visible,
    onClose,
    onSelect,
    selectedId,
    allowNone = true
}) => {
    const { currentTheme: theme, isDarkMode } = useTheme();
    const { accounts } = useAccounts();
    const [searchQuery, setSearchQuery] = useState("");
    const insets = useSafeAreaInsets();
    const gutter = usePickerGutter();

    const styles = useTabletType(getStyles(theme, isDarkMode, insets));

    const filteredAccounts = useMemo(() => {
        let filtered = accounts.filter(acc => acc.active !== false);

        if (searchQuery.trim()) {
            filtered = filtered.filter(acc =>
                acc.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                acc.currency?.toLowerCase().includes(searchQuery.toLowerCase())
            );
        }

        return filtered;
    }, [accounts, searchQuery]);

    const handleSelect = (account) => {
        onSelect(account);
        onClose();
        setSearchQuery("");
    };

    const handleSelectNone = () => {
        onSelect(null);
        onClose();
        setSearchQuery("");
    };

    const handleClose = () => {
        onClose();
        setSearchQuery("");
    };

    const getAccountIcon = (accountType) => {
        switch (accountType) {
            case "cash": return "cash";
            case "bank": return "bank";
            case "credit_card": return "credit-card";
            case "investment": return "chart-line";
            default: return "wallet";
        }
    };

    const renderAccountItem = ({ item }) => {
        const isSelected = selectedId === item.id;

        return (
            <TouchableOpacity
                style={[styles.accountItem, isSelected && styles.accountItemSelected]}
                onPress={() => handleSelect(item)}
                activeOpacity={0.7}
            >
                <View style={[styles.accountIcon, { backgroundColor: theme.colors.primaryContainer }]}>
                    <MaterialCommunityIcons
                        name={getAccountIcon(item.type)}
                        size={22}
                        color={theme.colors.primary}
                    />
                </View>
                <View style={styles.accountInfo}>
                    <Text style={[styles.accountName, isSelected && styles.accountNameSelected]}>
                        {item.name}
                    </Text>
                    <Text style={styles.accountSubtext}>
                        {item.currency} • {ACCOUNT_TYPE_LABELS[item.type]?.name || item.type}
                    </Text>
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
                        <Text style={styles.title}>Select account</Text>
                        <Text style={styles.subtitle}>
                            {filteredAccounts.length} accounts available
                        </Text>
                    </View>
                </View>

                <SearchField value={searchQuery} onChangeText={setSearchQuery} placeholder="Search accounts" style={{ marginHorizontal: 16, marginTop: 16, marginBottom: 8 }} />

                {allowNone && !searchQuery && (
                    <TouchableOpacity
                        style={[styles.noAccountOption, !selectedId && styles.noAccountOptionSelected]}
                        onPress={handleSelectNone}
                    >
                        <View style={[styles.accountIcon, { backgroundColor: theme.colors.surfaceVariant }]}>
                            <MaterialCommunityIcons
                                name="close-circle-outline"
                                size={22}
                                color={theme.colors.onSurfaceVariant}
                            />
                        </View>
                        <Text style={[styles.noAccountText, !selectedId && styles.accountNameSelected]}>
                            No Account (Select Later)
                        </Text>
                        {!selectedId && (
                            <MaterialCommunityIcons
                                name="check-circle"
                                size={22}
                                color={theme.colors.primary}
                            />
                        )}
                    </TouchableOpacity>
                )}

                <FlatList
                    data={filteredAccounts}
                    renderItem={renderAccountItem}
                    keyExtractor={(item) => item.id}
                    contentContainerStyle={styles.listContent}
                    showsVerticalScrollIndicator={false}
                    ListEmptyComponent={
                        <View style={styles.emptyState}>
                            <MaterialCommunityIcons
                                name="wallet-outline"
                                size={48}
                                color={theme.colors.onSurfaceVariant}
                            />
                            <Text style={styles.emptyText}>No accounts found</Text>
                            <Text style={styles.emptySubtext}>Create an account first</Text>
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
        noAccountOption: {
            flexDirection: "row",
            alignItems: "center",
            marginHorizontal: 16,
            marginTop: 8,
            marginBottom: 8,
            padding: 12,
            backgroundColor: theme.colors.surface,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: theme.colors.outline + "20",
        },
        noAccountOptionSelected: {
            backgroundColor: theme.colors.primaryContainer,
            borderColor: theme.colors.primary,
        },
        noAccountText: {
            flex: 1,
            marginLeft: 12,
            fontSize: 15,
            fontFamily: type.uiMedium,
            color: theme.colors.onSurfaceVariant,
        },
        listContent: {
            padding: 16,
            paddingTop: 8,
            paddingBottom: insets.bottom + 20,
            gap: 8,
        },
        accountItem: {
            flexDirection: "row",
            alignItems: "center",
            backgroundColor: theme.colors.surface,
            borderRadius: 12,
            padding: 12,
            borderWidth: 1,
            borderColor: theme.colors.outline + "20",
        },
        accountItemSelected: {
            backgroundColor: theme.colors.primaryContainer,
            borderColor: theme.colors.primary,
        },
        accountIcon: {
            width: 44,
            height: 44,
            borderRadius: 12,
            justifyContent: "center",
            alignItems: "center",
        },
        accountInfo: {
            flex: 1,
            marginLeft: 12,
        },
        accountName: {
            fontSize: 15,
            fontFamily: type.uiMedium,
            color: theme.colors.onSurface,
        },
        accountNameSelected: {
            color: theme.colors.primary,
        },
        accountSubtext: {
            fontSize: 12,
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

export default AccountPicker;
