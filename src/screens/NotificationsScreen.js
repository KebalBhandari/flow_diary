import React from "react";
import {
    View,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    RefreshControl,
} from "react-native";
import { Text } from "react-native-paper";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import useTheme from "../store/themeStore";
import { useLayout, useTabletType, useTwoColumns } from "../hooks/useLayout";
import useNotifications from "../hooks/useNotifications";
import { StackHeader } from "../components/ui";
import { PAGE_EDGE } from "../components/SectionHeader";

import { type } from "../config/theme";
const NotificationsScreen = ({ navigation }) => {
    const { currentTheme: theme } = useTheme();
    const { notifications, isLoading, dismissNotification, dismissAll, unreadCount } =
        useNotifications();
    const [refreshing, setRefreshing] = React.useState(false);

    const styles = useTabletType(getStyles(theme));
    const { isTablet } = useLayout();
    const twoColumns = useTwoColumns();

    const getSeverityColor = (severity) => {
        switch (severity) {
            case "error":
                return theme.colors.error;
            case "warning":
                return theme.colors.warning;
            default:
                return theme.colors.info;
        }
    };

    const getSeverityBg = (severity) => {
        switch (severity) {
            case "error":
                return theme.colors.errorContainer;
            case "warning":
                return theme.colors.warningContainer;
            default:
                return theme.colors.infoContainer;
        }
    };

    const handleNotificationPress = (notification) => {
        if (notification.screen) {
            navigation.navigate(notification.screen, notification.params || {});
        }
    };

    const onRefresh = () => {
        setRefreshing(true);
        setTimeout(() => setRefreshing(false), 1000);
    };

    const renderNotification = (notification) => (
        <TouchableOpacity
            key={notification.id}
            style={[styles.notificationCard, twoColumns && styles.notificationHalf]}
            onPress={() => handleNotificationPress(notification)}
            activeOpacity={0.7}
        >
            <View
                style={[
                    styles.notificationIcon,
                    { backgroundColor: getSeverityBg(notification.severity) },
                ]}
            >
                <MaterialCommunityIcons
                    name={notification.icon}
                    size={isTablet ? 26 : 24}
                    color={getSeverityColor(notification.severity)}
                />
            </View>
            <View style={styles.notificationContent}>
                <Text style={styles.notificationTitle}>
                    {notification.title}
                </Text>
                <Text style={styles.notificationMessage}>
                    {notification.message}
                </Text>
                <Text style={styles.notificationType}>
                    {notification.type === "budget" ? "Budget alert" : "Payment reminder"}
                </Text>
            </View>
            <TouchableOpacity
                style={styles.dismissButton}
                onPress={() => dismissNotification(notification.id)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                accessibilityRole="button"
                accessibilityLabel={`Dismiss ${notification.title}`}
            >
                <MaterialCommunityIcons
                    name="close"
                    size={isTablet ? 22 : 18}
                    color={theme.colors.onSurfaceVariant}
                />
            </TouchableOpacity>
        </TouchableOpacity>
    );

    return (
        <View style={styles.container}>
            <StackHeader
                title="Notifications"
                onBack={() => navigation.goBack()}
                right={
                    unreadCount > 0 && (
                        <TouchableOpacity onPress={dismissAll} style={styles.clearButton} accessibilityRole="button">
                            <Text style={styles.clearButtonText}>Clear all</Text>
                        </TouchableOpacity>
                    )
                }
            />

            <ScrollView
                style={styles.content}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={onRefresh}
                        tintColor={theme.colors.primary}
                    />
                }
            >
                {isLoading ? (
                    <View style={styles.emptyState}>
                        <Text style={styles.emptyText}>Loading...</Text>
                    </View>
                ) : notifications.length === 0 ? (
                    <View style={styles.emptyState}>
                        <MaterialCommunityIcons
                            name="bell-check-outline"
                            size={64}
                            color={theme.colors.onSurfaceVariant}
                            style={{ opacity: 0.5 }}
                        />
                        <Text style={styles.emptyTitle}>All caught up!</Text>
                        <Text style={styles.emptyText}>No notifications at the moment</Text>
                    </View>
                ) : (
                    <View style={twoColumns && styles.grid}>
                        {notifications.map(renderNotification)}
                        {twoColumns && notifications.length % 2 === 1 && <View style={styles.gridSpacer} />}
                    </View>
                )}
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
        clearButton: {
            paddingHorizontal: 12,
            paddingVertical: 8,
        },
        clearButtonText: {
            fontSize: 13,
            fontFamily: type.uiMedium,
            color: theme.colors.primary,
        },
        content: {
            flex: 1,
        },
        scrollContent: {
            paddingHorizontal: PAGE_EDGE,
            paddingTop: 8,
            paddingBottom: 100,
        },
        emptyState: {
            flex: 1,
            alignItems: "center",
            justifyContent: "center",
            paddingTop: 100,
        },
        emptyTitle: {
            fontSize: 18,
            fontFamily: type.uiMedium,
            color: theme.colors.onSurface,
            marginTop: 16,
        },
        emptyText: {
            fontSize: 14,
            color: theme.colors.onSurfaceVariant,
            marginTop: 8,
        },
        notificationCard: {
            flexDirection: "row",
            backgroundColor: theme.colors.surface,
            borderRadius: 16,
            padding: 16,
            marginBottom: 12,
            borderWidth: 1,
            borderColor: theme.colors.outline + "20",
        },
        grid: {
            flexDirection: "row",
            flexWrap: "wrap",
            columnGap: 12,
        },
        notificationHalf: {
            flexGrow: 1,
            flexBasis: "45%",
        },
        gridSpacer: {
            flexGrow: 1,
            flexBasis: "45%",
        },
        notificationIcon: {
            width: 48,
            height: 48,
            borderRadius: 12,
            justifyContent: "center",
            alignItems: "center",
            marginRight: 16,
        },
        notificationContent: {
            flex: 1,
        },
        notificationTitle: {
            fontSize: 15,
            fontFamily: type.uiMedium,
            color: theme.colors.onSurface,
            marginBottom: 4,
        },
        notificationMessage: {
            fontSize: 13,
            color: theme.colors.onSurfaceVariant,
            marginBottom: 8,
            lineHeight: 18,
        },
        notificationType: {
            fontSize: 11,
            fontFamily: type.uiMedium,
            color: theme.colors.onSurfaceVariant,
            opacity: 0.6,
        },
        dismissButton: {
            padding: 4,
            marginLeft: 8,
        },
    });

export default NotificationsScreen;
