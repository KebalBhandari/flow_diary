import React, { useState, useMemo } from "react";
import {
  View,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  StatusBar,
} from "react-native";
import { Text } from "react-native-paper";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { CURRENCY_OPTIONS } from "../utils/currencyConverter";
import useTheme from "../store/themeStore";
import { useTabletType } from "../hooks/useLayout";
import { SearchField } from "../components/SearchField";

import { type } from "../config/theme";
const CurrencyScreen = ({ navigation, route }) => {
  const { currentTheme: theme } = useTheme();
  const [searchQuery, setSearchQuery] = useState("");
  const { returnScreen } = route.params || {};

  const sortedCurrencies = useMemo(() => {
    const filtered = CURRENCY_OPTIONS.filter(
      (c) =>
        c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.code.toLowerCase().includes(searchQuery.toLowerCase())
    );
    return filtered.sort((a, b) => a.name.localeCompare(b.name));
  }, [searchQuery]);

  const handleCurrencySelect = (currencyCode) => {
    if (route.params?.onSelectCurrency) {
      route.params.onSelectCurrency(currencyCode);
      navigation.goBack();
    } else if (returnScreen) {
      navigation.navigate({
        name: returnScreen,
        params: { selectedCurrency: currencyCode },
        merge: true,
      });
    } else {
      navigation.navigate("ProfileScreen", { selectedCurrency: currencyCode });
    }
  };

  const styles = useTabletType(getStyles(theme));

  const renderItem = ({ item }) => (
    <TouchableOpacity
      style={styles.currencyItem}
      onPress={() => handleCurrencySelect(item.code)}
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
  );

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
            <Text style={styles.title}>Select currency</Text>
          </View>
        </View>
      </View>

      <SearchField value={searchQuery} onChangeText={setSearchQuery} placeholder="Search currencies" style={{ marginHorizontal: 16, marginBottom: 12 }} />

      <FlatList
        data={sortedCurrencies}
        keyExtractor={(item) => item.code}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
      />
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

    searchContainer: {
      paddingHorizontal: 16,
      paddingBottom: 12,
    },
    searchBar: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: theme.colors.surfaceVariant + "30",
      borderRadius: 16,
      paddingHorizontal: 16,
      height: 52,
      borderWidth: 0,
      gap: 12,
    },
    searchInput: {
      flex: 1,
      fontSize: 14,
      color: theme.colors.onSurface,
    },

    listContent: {
      padding: 16,
      paddingTop: 4,
    },
    separator: {
      height: 1,
      backgroundColor: theme.colors.outline + "20",
      marginLeft: 60,
    },
    currencyItem: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: 12,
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
      fontSize: 12,
      fontFamily: type.uiMedium,
      color: theme.colors.primary,
    },
    currencyInfo: {
      flex: 1,
    },
    currencyName: {
      fontSize: 14,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
      marginBottom: 2,
    },
    currencyCode: {
      fontSize: 12,
      color: theme.colors.onSurfaceVariant,
    },
  });

export default CurrencyScreen;
