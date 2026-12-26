import React, { useState, useMemo, useRef, useEffect } from "react";
import {
    View,
    StyleSheet,
    FlatList,
    TouchableOpacity,
    Animated,
    useWindowDimensions,
    Platform,
    StatusBar,
} from "react-native";
import { AppModal } from "./AppModal";
import { Text } from "react-native-paper";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { CURRENCY_OPTIONS } from "../utils/currencyConverter";
import useThemeStore from "../store/themeStore";
import { SearchField } from "./SearchField";
import { COLUMN_MAX, useTabletType } from "../hooks/useLayout";

import { type } from "../config/theme";

const CurrencyPickerModal = ({ visible, onClose, onSelect }) => {
    const { currentTheme: theme } = useThemeStore();
    const [searchQuery, setSearchQuery] = useState("");
    const { height } = useWindowDimensions();
    const slideAnim = useRef(new Animated.Value(height)).current;

    useEffect(() => {
        if (visible) {
            setSearchQuery("");
            Animated.spring(slideAnim, {
                toValue: 0,
                useNativeDriver: true,
                damping: 25,
                mass: 0.8,
                stiffness: 100,
            }).start();
        } else {
            Animated.timing(slideAnim, {
                toValue: height,
                duration: 250,
                useNativeDriver: true,
            }).start();
        }
    }, [visible]);

    const sortedCurrencies = useMemo(() => {
        const filtered = CURRENCY_OPTIONS.filter(
            (c) =>
                c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                c.code.toLowerCase().includes(searchQuery.toLowerCase())
        );
        return filtered.sort((a, b) => a.name.localeCompare(b.name));
    }, [searchQuery]);

    const styles = useTabletType(getStyles(theme));

    const handleClose = () => {
        Animated.timing(slideAnim, {
            toValue: height,
            duration: 250,
            useNativeDriver: true,
        }).start(() => onClose());
    };

    const renderItem = useMemo(
        () =>
            ({ item }) => (
                <TouchableOpacity
                    style={styles.currencyItem}
                    onPress={() => {
                        onSelect(item);
                        handleClose();
                    }}
                    activeOpacity={0.7}
                >
                    <View style={styles.currencyLeft}>
                        <View style={styles.currencySymbolContainer}>
                            <Text style={styles.currencySymbol}>{item.symbol}</Text>
                        </View>
                        <View style={styles.currencyInfo}>
                            <Text style={styles.currencyName}>{item.name}</Text>
                            <Text style={styles.currencyCode}>{item.code}</Text>
                        </View>
                    </View>
                    <MaterialCommunityIcons
                        name="chevron-right"
                        size={20}
                        color={theme.colors.onSurfaceVariant}
                    />
                </TouchableOpacity>
            ),
        [theme, onSelect]
    );

    const getItemLayout = (data, index) => ({
        length: 72,
        offset: 72 * index,
        index,
    });

    if (!visible) return null;

    return (
        <AppModal
            visible={visible}
            transparent
            animationType="none"
            onRequestClose={handleClose}
            statusBarTranslucent
        >
            <View style={styles.overlay}>
                <TouchableOpacity
                    style={styles.backdrop}
                    activeOpacity={1}
                    onPress={handleClose}
                />
                <Animated.View
                    style={[
                        styles.modalContainer,
                        { transform: [{ translateY: slideAnim }] },
                    ]}
                >
                    <View style={styles.header}>
                        <View style={styles.dragIndicator} />
                        <View style={styles.headerContent}>
                            <View style={styles.titleContainer}>
                                <Text style={styles.title}>Select currency</Text>
                                <Text style={styles.subtitle}>Choose your default currency</Text>
                            </View>
                            <TouchableOpacity
                                onPress={handleClose}
                                style={styles.closeButton}
                                activeOpacity={0.7}
                                accessibilityRole="button"
                                accessibilityLabel="Close"
                            >
                                <MaterialCommunityIcons name="close" size={22} color={theme.colors.onSurface} />
                            </TouchableOpacity>
                        </View>

                        <SearchField value={searchQuery} onChangeText={setSearchQuery} placeholder="Search currencies" style={{ marginHorizontal: 16, marginBottom: 12 }} />
                    </View>

                    <FlatList
                        data={sortedCurrencies}
                        keyExtractor={(item) => item.code}
                        renderItem={renderItem}
                        style={{ marginBottom: 40 }}
                        contentContainerStyle={styles.listContent}
                        showsVerticalScrollIndicator={false}
                        ItemSeparatorComponent={() => <View style={styles.separator} />}
                        keyboardShouldPersistTaps="handled"
                        initialNumToRender={15}
                        maxToRenderPerBatch={15}
                        windowSize={5}
                        getItemLayout={getItemLayout}
                    />
                </Animated.View>
            </View>
        </AppModal>
    );
};

const getStyles = (theme) =>
    StyleSheet.create({
        overlay: {
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.5)",
            justifyContent: "flex-end",
        },
        backdrop: {
            ...StyleSheet.absoluteFill,
        },
        modalContainer: {
            backgroundColor: theme.colors.background,
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            height: "90%",
            width: "100%",
            maxWidth: COLUMN_MAX,
            alignSelf: "center",
            shadowColor: "#000",
            shadowOffset: {
                width: 0,
                height: -2,
            },
            shadowOpacity: 0.25,
            shadowRadius: 10,
            elevation: 20,
        },
        header: {
            paddingBottom: 4,
            borderBottomWidth: 1,
            borderBottomColor: theme.colors.outline + "10",
        },
        dragIndicator: {
            width: 40,
            height: 4,
            backgroundColor: theme.colors.outline + "40",
            borderRadius: 2,
            alignSelf: "center",
            marginTop: 12,
            marginBottom: 8,
        },
        headerContent: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            paddingHorizontal: 20,
            marginBottom: 16,
        },
        titleContainer: {
            flex: 1,
        },
        title: {
            fontSize: 20,
            fontFamily: type.uiMedium,
            color: theme.colors.onSurface,
        },
        subtitle: {
            fontSize: 13,
            color: theme.colors.onSurfaceVariant,
            marginTop: 2,
        },
        closeButton: {
            width: 40,
            height: 40,
            borderRadius: 12,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: theme.colors.surface,
            borderWidth: StyleSheet.hairlineWidth,
            borderColor: theme.colors.outline,
        },
        searchContainer: {
            paddingHorizontal: 16,
            paddingBottom: 12,
        },
        searchBar: {
            flexDirection: "row",
            alignItems: "center",
            backgroundColor: theme.colors.surfaceVariant + "30",
            borderRadius: 12,
            paddingHorizontal: 16,
            height: 48,
            gap: 12,
        },
        searchInput: {
            flex: 1,
            fontSize: 15,
            color: theme.colors.onSurface,
            height: "100%",
        },
        listContent: {
            padding: 16,
            paddingBottom: Platform.OS === "ios" ? 40 : 20,
        },
        separator: {
            height: 1,
            backgroundColor: theme.colors.outline + "10",
            marginLeft: 60,
        },
        currencyItem: {
            flexDirection: "row",
            alignItems: "center",
            paddingVertical: 16,
            paddingHorizontal: 4,
        },
        currencyLeft: {
            flexDirection: "row",
            alignItems: "center",
            flex: 1,
        },
        currencySymbolContainer: {
            width: 44,
            height: 44,
            borderRadius: 12,
            backgroundColor: theme.colors.primaryContainer,
            justifyContent: "center",
            alignItems: "center",
            marginRight: 16,
        },
        currencySymbol: {
            fontSize: 16,
            fontFamily: type.uiMedium,
            color: theme.colors.primary,
        },
        currencyInfo: {
            flex: 1,
        },
        currencyName: {
            fontSize: 15,
            fontFamily: type.uiMedium,
            color: theme.colors.onSurface,
            marginBottom: 2,
        },
        currencyCode: {
            fontSize: 12,
            color: theme.colors.onSurfaceVariant,
            fontFamily: type.uiMedium,
        },
    });

export default CurrencyPickerModal;
