import React from "react";
import {
    View,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    RefreshControl,
} from "react-native";
import { Text } from "react-native-paper";
import { SafeAreaView } from "react-native-safe-area-context";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import useTheme from "../store/themeStore";
import { useTabletType } from "../hooks/useLayout";
import useNotifications from "../hooks/useNotifications";
import BackButton from "../components/BackButton";

import { type } from "../config/theme";
const NotificationsScreen = ({ navigation }) => {
    const { currentTheme: theme } = useTheme();
    const { notifications, isLoading, dismissNotification, dismissAll, unreadCount } =
        useNotifications();
    const [refreshing, setRefreshing] = React.useState(false);

    const styles = useTabletType(getStyles(theme));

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

    return (
        <View style={styles.container} edges={["top"]}>
            <View style={styles.header}>
                <BackButton navigation={navigation} />
                <Text style={styles.headerTitle}>Notifications</Text>
                {unreadCount > 0 && (
                    <TouchableOpacity onPress={dismissAll} style={styles.clearButton}>
                        <Text style={styles.clearButtonText}>Clear all</Text>
                    </TouchableOpacity>
                )}
            </View>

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
                    <>
                        {notifications.map((notification) => (
                            <TouchableOpacity
                                key={notification.id}
                                style={styles.notificationCard}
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
                                        size={24}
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
                                >
                                    <MaterialCommunityIcons
                                        name="close"
                                        size={18}
                                        color={theme.colors.onSurfaceVariant}
                                    />
                                </TouchableOpacity>
                            </TouchableOpacity>
                        ))}
                    </>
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
        header: {
            flexDirection: "row",
            alignItems: "center",
            paddingHorizontal: 16,
            paddingVertical: 12,
            borderBottomWidth: 1,
            borderBottomColor: theme.colors.outline + "20",
        },
        headerTitle: {
            flex: 1,
            fontSize: 17,
            fontFamily: type.uiSemiBold,
            color: theme.colors.onSurface,
            textAlign: "center",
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
            padding: 16,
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
