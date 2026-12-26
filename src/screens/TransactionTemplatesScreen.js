import React from "react";
import {
    View,
    StyleSheet,
    FlatList,
    TouchableOpacity,
    StatusBar,
} from "react-native";
import { Text, FAB, ActivityIndicator } from "react-native-paper";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import useTheme from "../store/themeStore";
import { useTemplates } from "../hooks/useTemplates";
import { useLayout, useTabletType } from "../hooks/useLayout";
import { useAccounts } from "../hooks/useAccounts";
import { useCategories } from "../hooks/useCategories";
import { TRANSACTION_TYPES } from "../config/constants";
import BackButton from "../components/BackButton";
import { formatCurrency } from "../utils/formatters";
import AppLoader from "../components/AppLoader";
import { saveStatus } from "../components/SaveDialog";

import { useFocusEffect } from "@react-navigation/native";

import { type } from "../config/theme";
import { appAlert } from "../components/Dialog";
const TransactionTemplatesScreen = ({ navigation }) => {
    const { currentTheme: theme, isDarkMode } = useTheme();
    const { templates, loading, removeTemplate, refetch } = useTemplates();
    const { accounts } = useAccounts();
    const { categories } = useCategories();

    useFocusEffect(
        React.useCallback(() => {
            refetch?.();
        }, [refetch])
    );

    const [isDeleting, setIsDeleting] = React.useState(false);

    const styles = useTabletType(getStyles(theme, isDarkMode));

    const handleDeleteTemplate = (template) => {
        saveStatus.confirm({
          icon: "trash-can-outline",
          tone: "clay",
          title: "Delete this template?",
          body: `"${template.name}" will be removed. Transactions made from it stay`,
          confirm: { label: "Delete", icon: "trash-can-outline" },
          onConfirm: async () => {
                        try {
                            setIsDeleting(true);
                            saveStatus.begin({ icon: "trash-can-outline", title: "Deleting template" });
                            await removeTemplate(template.id);
                            await refetch();
                            setIsDeleting(false);
                            saveStatus.succeed({ title: "Template deleted", body: template.name || "" });
                        } catch (error) {
                            setIsDeleting(false);
                            saveStatus.fail();
                            appAlert("Error", "Failed to delete template");
                        }
                    },
        });
    };

    const handleUseTemplate = (template) => {
        navigation.navigate("AddTransactionScreen", {
            templateId: template.id,
            prefill: {
                type: template.type,
                category: template.category,
                accountId: template.accountId,
                amount: template.amount?.toString() || "",
                description: template.description || "",
            },
        });
    };

    const getCategoryInfo = (categoryId) => {
        const cat = categories.find(c => c.id === categoryId);
        return cat || { name: "Unknown", icon: "shape" };
    };

    const getAccountName = (accId) => {
        return accounts.find((a) => a.id === accId)?.name || "Any account";
    };

    const columns = useLayout().twoColumns ? 2 : 1;

    const renderTemplate = ({ item, index }) => {
        const catInfo = getCategoryInfo(item.category);
        const isIncome = item.type === TRANSACTION_TYPES.INCOME;

        return (
            <TouchableOpacity
                style={[styles.templateCard, columns === 2 && styles.templateHalf, columns === 2 && index % 2 === 0 && styles.templateLeft]}
                onPress={() => handleUseTemplate(item)}
                activeOpacity={0.7}
            >
                <View style={styles.templateHeader}>
                    <View
                        style={[
                            styles.iconContainer,
                            {
                                backgroundColor: isIncome
                                    ? theme.colors.successContainer
                                    : theme.colors.errorContainer,
                            },
                        ]}
                    >
                        <MaterialCommunityIcons
                            name={catInfo.icon || "shape"}
                            size={22}
                            color={isIncome ? theme.colors.success : theme.colors.error}
                        />
                    </View>
                    <View style={styles.templateInfo}>
                        <Text style={styles.templateName}>{item.name}</Text>
                        <Text style={styles.templateCategory}>{catInfo.name}</Text>
                        <Text style={styles.templateAccount}>{getAccountName(item.accountId)}</Text>
                    </View>
                    {item.amount && (
                        <Text
                            style={[
                                styles.templateAmount,
                                { color: isIncome ? theme.colors.success : theme.colors.error },
                            ]}
                        >
                            {isIncome ? "+" : "-"}
                            {formatCurrency(item.amount, "USD", "$")}
                        </Text>
                    )}
                </View>
                <View style={styles.templateActions}>
                    <TouchableOpacity
                        style={styles.actionButton}
                        onPress={() => handleUseTemplate(item)}
                    >
                        <MaterialCommunityIcons
                            name="play-circle"
                            size={18}
                            color={theme.colors.primary}
                        />
                        <Text style={[styles.actionText, { color: theme.colors.primary }]}>
                            Use
                        </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={styles.actionButton}
                        onPress={() => navigation.navigate("CreateTemplateScreen", { template: item })}
                    >
                        <MaterialCommunityIcons
                            name="pencil-outline"
                            size={18}
                            color={theme.colors.onSurfaceVariant}
                        />
                        <Text style={[styles.actionText, { color: theme.colors.onSurfaceVariant }]}>
                            Edit
                        </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={styles.actionButton}
                        onPress={() => handleDeleteTemplate(item)}
                    >
                        <MaterialCommunityIcons
                            name="delete-outline"
                            size={18}
                            color={theme.colors.error}
                        />
                        <Text style={[styles.actionText, { color: theme.colors.error }]}>
                            Delete
                        </Text>
                    </TouchableOpacity>
                </View>
            </TouchableOpacity>
        );
    };

    if (loading) {
        return (
            <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={theme.colors.primary} />
            </View>
        );
    }

    return (
        <View style={styles.container}>
            <StatusBar
                barStyle={theme.isDark ? "light-content" : "dark-content"}
                backgroundColor="transparent"
                translucent
            />

            <View style={styles.header}>
                <View style={styles.headerContent}>
                    <BackButton navigation={navigation} />
                    <View style={styles.titleContainer}>
                        <Text style={styles.title}>Transaction templates</Text>
                        <Text style={styles.subtitle}>
                            {templates.length} template{templates.length !== 1 ? "s" : ""} saved
                        </Text>
                    </View>
                </View>
            </View>

            {isDeleting && <AppLoader message="Deleting template" />}

            {templates.length === 0 ? (
                <View style={styles.emptyState}>
                    <MaterialCommunityIcons
                        name="lightning-bolt"
                        size={64}
                        color={theme.colors.onSurfaceVariant}
                    />
                    <Text style={styles.emptyTitle}>No templates yet</Text>
                    <Text style={styles.emptySubtitle}>
                        Create templates for frequently used transactions
                    </Text>
                    <TouchableOpacity
                        style={styles.createButton}
                        onPress={() => navigation.navigate("CreateTemplateScreen")}
                    >
                        <MaterialCommunityIcons name="plus" size={20} color={theme.colors.onPrimary} />
                        <Text style={styles.createButtonText}>Create template</Text>
                    </TouchableOpacity>
                </View>
            ) : (
                <FlatList
                    key={columns}
                    numColumns={columns}
                    data={templates}
                    renderItem={renderTemplate}
                    keyExtractor={(item) => item.id}
                    contentContainerStyle={styles.listContent}
                    showsVerticalScrollIndicator={false}
                />
            )}

            <FAB
                icon="plus"
                style={[styles.fab, { backgroundColor: theme.colors.primary }]}
                color={theme.colors.onPrimary}
                onPress={() => navigation.navigate("CreateTemplateScreen")}
            />
        </View>
    );
};

const getStyles = (theme, isDarkMode) =>
    StyleSheet.create({
        container: {
            flex: 1,
            backgroundColor: theme.colors.background,
        },
        loadingContainer: {
            flex: 1,
            justifyContent: "center",
            alignItems: "center",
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
        listContent: {
            padding: 16,
            paddingBottom: 100,
        },
        templateCard: {
            backgroundColor: theme.colors.surface,
            borderRadius: 16,
            padding: 16,
            marginBottom: 12,
            borderWidth: 1,
            borderColor: theme.colors.outline + "30",
        },
        templateHalf: {
            flex: 1,
            maxWidth: "49%",
        },
        templateLeft: {
            marginRight: 12,
        },
        templateHeader: {
            flexDirection: "row",
            alignItems: "flex-start",
        },
        iconContainer: {
            width: 44,
            height: 44,
            borderRadius: 12,
            justifyContent: "center",
            alignItems: "center",
        },
        templateInfo: {
            flex: 1,
            marginLeft: 12,
        },
        templateName: {
            fontSize: 15,
            fontFamily: type.uiMedium,
            color: theme.colors.onSurface,
        },
        templateCategory: {
            fontSize: 13,
            color: theme.colors.onSurfaceVariant,
            marginTop: 2,
        },
        templateAccount: {
            fontSize: 12,
            color: theme.colors.onSurfaceVariant,
            marginTop: 2,
        },
        templateAmount: {
            fontSize: 15,
            fontFamily: type.uiMedium,
        },
        templateActions: {
            flexDirection: "row",
            marginTop: 4,
            justifyContent: "space-between",
            paddingTop: 16,
            borderTopWidth: 1,
            borderTopColor: theme.colors.outline + "20",
            gap: 16,
        },
        actionButton: {
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
        },
        actionText: {
            fontSize: 13,
            fontFamily: type.uiMedium,
        },
        emptyState: {
            flex: 1,
            justifyContent: "center",
            alignItems: "center",
            padding: 32,
        },
        emptyTitle: {
            fontSize: 18,
            fontFamily: type.uiMedium,
            color: theme.colors.onSurface,
            marginTop: 16,
        },
        emptySubtitle: {
            fontSize: 14,
            color: theme.colors.onSurfaceVariant,
            textAlign: "center",
            marginTop: 8,
        },
        createButton: {
            flexDirection: "row",
            alignItems: "center",
            backgroundColor: theme.colors.primary,
            paddingHorizontal: 20,
            paddingVertical: 12,
            borderRadius: 12,
            marginTop: 24,
            gap: 8,
        },
        createButtonText: {
            fontSize: 14,
            fontFamily: type.uiMedium,
            color: theme.colors.onPrimary,
        },
        fab: {
            position: "absolute",
            right: 16,
            bottom: 24,
        },
    });

export default TransactionTemplatesScreen;
