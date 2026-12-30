import { useCallback, useState } from "react";
import { ScrollView, StyleSheet, View, TouchableOpacity } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { Text, Icon } from "react-native-paper";
import Constants from "expo-constants";
import useTheme from "../store/themeStore";
import { useTwoColumns, useTabletType } from "../hooks/useLayout";
import useAuthStore from "../store/authStore";
import useRatesStore from "../store/ratesStore";
import { formatRatesDate } from "../hooks/useNetworkWatcher";
import { type } from "../config/theme";
import { Column, Columns, Group, GroupLabel, Row } from "../components/ui";
import { OfflineNotice } from "../components/OfflineNotice";
import { ProfileAvatar } from "../components/ProfileAvatar";
import { PAGE_EDGE } from "../components/SectionHeader";
import { measureStorage, formatBytes } from "../services/storageService";

const MoreScreen = ({ navigation }) => {
  const { currentTheme: theme } = useTheme();
  const s = useTabletType(getStyles(theme));
  const twoColumns = useTwoColumns();
  const { userProfile, lockEnabled } = useAuthStore();
  const isOnline = useRatesStore((st) => st.isOnline);
  const fetchedAt = useRatesStore((st) => st.fetchedAt);

  const [storageLabel, setStorageLabel] = useState("How much space the app uses");
  useFocusEffect(
    useCallback(() => {
      measureStorage()
        .then((r) => setStorageLabel(`${formatBytes(r.total)} used on this phone`))
        .catch(() => {});
    }, []),
  );

  const ratesDetail = !isOnline
    ? "Offline, using saved rates"
    : fetchedAt
      ? `Updated ${formatRatesDate(fetchedAt)}`
      : "Not downloaded yet";

  const sections = [
    {
      label: "Your money",
      items: [
        { icon: "chart-box-outline", tone: "moss", label: "Analytics", detail: "Your spending habits and what is changing", to: "AnalyticsScreen" },
        { icon: "scale-balance", tone: "moss", label: "Balance sheet", detail: "Net worth, charts and budgets for any dates", to: "BalanceSheetScreen" },
        { icon: "tag-multiple-outline", tone: "moss", label: "Categories", to: "CategoryManagementScreen" },
        { icon: "swap-horizontal", tone: isOnline ? "moss" : "amber", label: "Exchange rates", detail: ratesDetail, to: "ExchangeRatesScreen" },
      ],
    },
    {
      label: "Your data",
      items: [
        { icon: "swap-vertical", tone: "moss", label: "Import and export", detail: "Move from another app, PDF and CSV files", to: "ImportExport" },
        { icon: "backup-restore", tone: "moss", label: "Backup and recovery", detail: "Full and automatic backups, restore", to: "BackupRecovery" },
        { icon: "harddisk", tone: "moss", label: "Storage", detail: storageLabel, to: "StorageScreen" },
      ],
    },
    {
      label: "App",
      items: [
        { icon: "cog-outline", label: "Settings", detail: "Security, amounts, appearance", to: "SettingsScreen" },
        { icon: "bell-outline", label: "Notifications", detail: "Payments, budgets and daily reminder", to: "NotificationSettings" },
        { icon: "widgets-outline", label: "Widgets", detail: "Balance and quick add on your home screen", to: "WidgetSettings" },
      ],
    },
    {
      label: "Help and about",
      items: [
        { icon: "help-circle-outline", label: "Help", detail: "Answers and contact", to: "HelpSupport" },
        { icon: "information-outline", label: "About Flow Diary", detail: "Who makes it, privacy, terms, disclaimer", to: "About" },
      ],
    },
  ];

  const [money, data, app, help] = sections;
  const renderSection = (sec, first) => (
    <View key={sec.label}>
      <GroupLabel style={first && { marginTop: 0 }}>{sec.label}</GroupLabel>
      <Group>
        {sec.items.map((it) => (
          <Row key={it.label} icon={it.icon} tone={it.tone} label={it.label} detail={it.detail} onPress={() => navigation.navigate(it.to)} />
        ))}
      </Group>
    </View>
  );

  return (
    <View style={s.screen}>
      <View style={{ height: twoColumns ? 24 : 8 }} />
      <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        <OfflineNotice onPress={() => navigation.navigate("ExchangeRatesScreen")} />

        <Columns>
          <Column>
            <TouchableOpacity
              style={s.profile}
              onPress={() => navigation.navigate("ProfileScreen")}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel="Edit profile"
            >
              <ProfileAvatar size={52} />
              <View style={{ flex: 1 }}>
                <Text style={s.profileName} numberOfLines={1}>
                  {userProfile?.displayName || "Add your name"}
                </Text>
                <Text style={s.profileMeta}>
                  {userProfile?.currency || "USD"} main currency · {lockEnabled ? "Locked with PIN" : "No app lock"}
                </Text>
              </View>
              <Icon source="chevron-right" size={20} color={theme.colors.muted} />
            </TouchableOpacity>

            {twoColumns ? [renderSection(money), renderSection(app)] : sections.map((sec) => renderSection(sec))}
          </Column>
          <Column>
            {twoColumns && [renderSection(data, true), renderSection(help)]}
          </Column>
        </Columns>

        <Text style={s.version}>Flow Diary {Constants.expoConfig?.version || ""}</Text>
      </ScrollView>
    </View>
  );
};

const getStyles = (theme) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: theme.colors.background },
    content: { paddingTop: 8, paddingBottom: 48 },
    profile: {
      flexDirection: "row",
      alignItems: "center",
      gap: 16,
      marginHorizontal: PAGE_EDGE,
      padding: 16,
      borderRadius: 20,
      backgroundColor: theme.colors.surface,
      borderWidth: theme.isDark ? StyleSheet.hairlineWidth : 0,
      borderColor: theme.colors.outline,
    },
    profileName: { fontFamily: type.uiMedium, fontSize: 17, lineHeight: 24, color: theme.colors.onSurface },
    profileMeta: { fontFamily: type.ui, fontSize: 13, lineHeight: 18, marginTop: 2, color: theme.colors.onSurfaceVariant },
    version: {
      fontFamily: type.mono,
      fontSize: 12,
      textAlign: "center",
      marginTop: 32,
      color: theme.colors.muted || theme.colors.onSurfaceVariant,
    },
  });

export default MoreScreen;
