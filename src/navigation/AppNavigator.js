import { LinearGradient } from "expo-linear-gradient";
import { createStackNavigator } from "@react-navigation/stack";

import DashboardScreen from "../screens/DashboardScreen";
import AccountsScreen from "../screens/AccountsScreen";
import SettingsScreen from "../screens/SettingsScreen";
import MoreScreen from "../screens/MoreScreen";
import ExchangeRatesScreen from "../screens/ExchangeRatesScreen";
import BackupRecoveryScreen from "../screens/BackupRecoveryScreen";
import ImportExportScreen from "../screens/ImportExportScreen";
import ImportSourcesScreen from "../screens/ImportSourcesScreen";
import ExportScreen from "../screens/ExportScreen";
import ImportScreen from "../screens/ImportScreen";
import ActivityScreen from "../screens/ActivityScreen";
import AnalyticsScreen from "../screens/AnalyticsScreen";
import BalanceSheetScreen from "../screens/BalanceSheetScreen";
import HomeLayoutScreen from "../screens/HomeLayoutScreen";
import ShortcutsScreen from "../screens/ShortcutsScreen";
import NotificationSettingsScreen from "../screens/NotificationSettingsScreen";
import AboutScreen from "../screens/AboutScreen";
import DisclaimerScreen from "../screens/DisclaimerScreen";
import WidgetSettingsScreen from "../screens/WidgetSettingsScreen";
import StorageScreen from "../screens/StorageScreen";
import ProfileScreen from "../screens/ProfileScreen";
import AddAccountScreen from "../screens/AddAccountScreen";
import AddTransactionScreen from "../screens/AddTransactionScreen";
import AccountDetailsScreen from "../screens/AccountDetailsScreen";
import TransactionListScreen from "../screens/TransactionListScreen";
import TransactionDetailsScreen from "../screens/TransactionDetailsScreen";
import CurrencyScreen from "../screens/CurrencyScreen";
import BalanceTrendDetailsScreen from "../screens/BalanceTrendDetailsScreen";
import CategoryManagementScreen from "../screens/CategoryManagementScreen";
import PlannedPaymentScreen from "../screens/PlannedPayment/PlannedPaymentScreen";
import AddPlannedPaymentScreen from "../screens/PlannedPayment/AddPlannedPaymentScreen";
import PlannedPaymentDetailsScreen from "../screens/PlannedPayment/PlannedPaymentDetailsScreen";
import BudgetOverviewScreen from "../screens/budget/BudgetOverviewScreen";
import CreateBudgetScreen from "../screens/budget/CreateBudgetScreen";
import BudgetDetailScreen from "../screens/budget/BudgetDetailsScreen";
import TransactionTemplatesScreen from "../screens/TransactionTemplatesScreen";
import CreateTemplateScreen from "../screens/CreateTemplateScreen";
import CreateCategoryScreen from "../screens/CreateCategoryScreen";
import NotificationsScreen from "../screens/NotificationsScreen";
import HelpSupportScreen from "../screens/HelpSupportScreen";
import PrivacyPolicyScreen from "../screens/PrivacyPolicyScreen";
import TermsOfServiceScreen from "../screens/TermsOfServiceScreen";

import { View, StyleSheet, TouchableOpacity } from "react-native";
import { Text, Icon } from "react-native-paper";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLayout, FORM_MAX } from "../hooks/useLayout";
import { framePage } from "../components/PageFrame";
import useTheme from "../store/themeStore";
import { type } from "../config/theme";
import PlanScreen from "../screens/PlanScreen";
import PinSetupScreen from "../screens/PinSetupScreen";
import { useReminderSync } from "../hooks/useReminderSync";
import { useAutoBackupRunner } from "../hooks/useAutoBackupRunner";
import AutoBackupScreen from "../screens/AutoBackupScreen";
import BackupDetailsScreen from "../screens/BackupDetailsScreen";
import BackupListScreen from "../screens/BackupListScreen";
import { morphTransition, sheetTransition } from "./transitions";

const Stack = createStackNavigator();
const Tab = createBottomTabNavigator();

const TABS = {
  Dashboard: { label: "Home", icon: "home-variant-outline", active: "home-variant" },
  Transaction: { label: "Activity", icon: "format-list-bulleted", active: "format-list-bulleted" },
  Plan: { label: "Plan", icon: "calendar-blank-outline", active: "calendar-blank" },
  More: { label: "More", icon: "view-grid-outline", active: "view-grid" },
};

const TabBar = ({ state, navigation }) => {
  const { currentTheme: theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useLayout();
  const s = getStyles(theme);
  const side = Math.max(0, (width - FORM_MAX) / 2);

  return (
    // App.js already pads the bottom safe area, so only phones without one need spacing here.
    <View style={[s.bar, { paddingBottom: insets.bottom > 0 ? 0 : 8, paddingHorizontal: side }]}>
      <LinearGradient
        pointerEvents="none"
        colors={[`${theme.colors.background}00`, `${theme.colors.background}E6`, theme.colors.background]}
        locations={[0, 0.6, 1]}
        style={s.fade}
      />
      {state.routes.map((route, index) => {
        if (route.name === "Add") {
          return (
            <View key={route.key} style={s.item}>
              <TouchableOpacity
                style={s.add}
                onPress={() => navigation.navigate("AddTransactionScreen")}
                accessibilityRole="button"
                accessibilityLabel="Add transaction"
                activeOpacity={0.8}
              >
                <Icon source="plus" size={24} color={theme.colors.onPrimary} />
              </TouchableOpacity>
            </View>
          );
        }
        const meta = TABS[route.name];
        const focused = state.index === index;
        const color = focused ? theme.colors.primary : theme.colors.muted || theme.colors.onSurfaceVariant;
        return (
          <TouchableOpacity
            key={route.key}
            style={s.item}
            onPress={() => {
              const event = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
              if (!focused && !event.defaultPrevented) navigation.navigate(route.name);
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={meta.label}
            activeOpacity={0.7}
          >
            <View style={[s.indicator, focused && s.indicatorActive]} />
            <Icon source={focused ? meta.active : meta.icon} size={24} color={color} />
            <Text style={[s.label, { color, fontFamily: focused ? type.uiSemiBold : type.uiMedium }]}>{meta.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

const Empty = () => null;

const MainTabs = () => {
  useReminderSync();
  useAutoBackupRunner();
  return (
    <Tab.Navigator screenLayout={framePage} tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false, animation: "shift" }}>
      <Tab.Screen name="Dashboard" component={DashboardScreen} />
      <Tab.Screen name="Transaction" component={TransactionListScreen} />
      <Tab.Screen name="Add" component={Empty} />
      <Tab.Screen name="Plan" component={PlanScreen} />
      <Tab.Screen name="More" component={MoreScreen} />
    </Tab.Navigator>
  );
};

const getStyles = (theme) =>
  StyleSheet.create({
    bar: {
      flexDirection: "row",
      alignItems: "center",
      paddingTop: 8,
      backgroundColor: theme.colors.background,
    },
    fade: {
      position: "absolute",
      left: 0,
      right: 0,
      top: -32,
      height: 32,
    },
    indicator: {
      position: "absolute",
      top: -8,
      width: 24,
      height: 3,
      borderBottomLeftRadius: 2,
      borderBottomRightRadius: 2,
      backgroundColor: "transparent",
    },
    indicatorActive: {
      backgroundColor: theme.colors.primary,
    },
    item: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      gap: 4,
      minHeight: 52,
    },
    label: {
      fontFamily: type.uiMedium,
      fontSize: 11,
      lineHeight: 14,
    },
    add: {
      width: 48,
      height: 48,
      borderRadius: 24,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.colors.primary,
    },
  });

const AppStack = () => {
  const { currentTheme: theme } = useTheme();
  return (
    <Stack.Navigator
      initialRouteName="Main"
      screenLayout={framePage}
      screenOptions={{
        ...morphTransition,
        cardStyle: { backgroundColor: theme.colors.background },
        headerStyle: {
          backgroundColor: theme.colors.background,
          elevation: 0,
          shadowOpacity: 0,
        },
        headerTintColor: theme.colors.onSurface,
        headerTitleStyle: {
          fontFamily: type.uiMedium,
        },
      }}
    >
      <Stack.Screen name="Main" component={MainTabs} options={{ headerShown: false }} />
      <Stack.Screen name="Accounts" component={AccountsScreen} options={{ headerShown: false }} />
      <Stack.Screen name="PinSetupScreen" component={PinSetupScreen} options={{ headerShown: false }} />
      <Stack.Screen name="SettingsScreen" component={SettingsScreen} options={{ headerShown: false }} />
      <Stack.Screen name="ExchangeRatesScreen" component={ExchangeRatesScreen} options={{ headerShown: false }} />
      <Stack.Screen name="ImportExport" component={ImportExportScreen} options={{ headerShown: false }} />
      <Stack.Screen name="ImportSources" component={ImportSourcesScreen} options={{ headerShown: false }} />
      <Stack.Screen name="BackupRecovery" component={BackupRecoveryScreen} options={{ headerShown: false }} />
      <Stack.Screen name="AnalyticsScreen" component={AnalyticsScreen} options={{ headerShown: false }} />
      <Stack.Screen name="BalanceSheetScreen" component={BalanceSheetScreen} options={{ headerShown: false }} />
      <Stack.Screen name="HomeLayoutScreen" component={HomeLayoutScreen} options={{ headerShown: false }} />
      <Stack.Screen name="ShortcutsScreen" component={ShortcutsScreen} options={{ headerShown: false }} />
      <Stack.Screen name="NotificationSettings" component={NotificationSettingsScreen} options={{ headerShown: false }} />
      <Stack.Screen name="ActivityScreen" component={ActivityScreen} options={{ headerShown: false }} />
      <Stack.Screen name="ExportScreen" component={ExportScreen} options={{ headerShown: false }} />
      <Stack.Screen name="ImportScreen" component={ImportScreen} options={{ headerShown: false }} />
      <Stack.Screen name="AutoBackup" component={AutoBackupScreen} options={{ headerShown: false }} />
      <Stack.Screen name="BackupList" component={BackupListScreen} options={{ headerShown: false }} />
      <Stack.Screen name="BackupDetails" component={BackupDetailsScreen} options={{ headerShown: false }} />
      <Stack.Screen name="About" component={AboutScreen} options={{ headerShown: false }} />
      <Stack.Screen name="Disclaimer" component={DisclaimerScreen} options={{ headerShown: false }} />
      <Stack.Screen name="WidgetSettings" component={WidgetSettingsScreen} options={{ headerShown: false }} />
      <Stack.Screen name="StorageScreen" component={StorageScreen} options={{ headerShown: false }} />
      <Stack.Screen
        name="AddTransactionScreen"
        component={AddTransactionScreen}
        options={{
          ...sheetTransition,
          title: "Add transaction",
          headerShown: false,
          headerStyle: {
            backgroundColor: theme.colors.primary,
          },
          headerTintColor: theme.colors.onPrimary,
        }}
      />
      <Stack.Screen
        name="AddAccountScreen"
        component={AddAccountScreen}
        options={{
          ...sheetTransition,
          title: "Create account",
          headerShown: false,
          headerStyle: {
            backgroundColor: theme.colors.background,
          },
          headerTintColor: theme.colors.onPrimary,
        }}
      />

      <Stack.Screen
        name="AccountDetailsScreen"
        component={AccountDetailsScreen}
        options={{
          title: "Create account",
          headerShown: false,
          headerStyle: {
            backgroundColor: theme.colors.background,
          },
          headerTintColor: theme.colors.onPrimary,
        }}
      />

      <Stack.Screen
        name="TransactionDetailsScreen"
        component={TransactionDetailsScreen}
        options={{
          title: "Transaction details",
          headerShown: false,
          headerStyle: {
            backgroundColor: theme.colors.background,
          },
          headerTintColor: theme.colors.onPrimary,
        }}
      />

      <Stack.Screen
        name="CurrencyScreen"
        component={CurrencyScreen}
        options={{
          title: "Select currency",
          headerShown: false,
        }}
      />

      <Stack.Screen
        name="ProfileScreen"
        component={ProfileScreen}
        options={{
          title: "Profile",
          headerShown: false,
        }}
      />

      <Stack.Screen
        name="BalanceTrendDetailsScreen"
        component={BalanceTrendDetailsScreen}
        options={{
          title: "Balance trend details",
          headerShown: false,
        }}
      />

      <Stack.Screen
        name="CategoryManagementScreen"
        component={CategoryManagementScreen}
        options={{
          title: "Manage categories",
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="CreateCategoryScreen"
        component={CreateCategoryScreen}
        options={{
          title: "Create category",
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="AddPlannedPaymentScreen"
        component={AddPlannedPaymentScreen}
        options={{
          ...sheetTransition,
          title: "Add planned payment",
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="PlannedPaymentDetailsScreen"
        component={PlannedPaymentDetailsScreen}
        options={{
          title: "Planned payment details",
          headerShown: false,
        }}
      />

      <Stack.Screen
        name="CreateBudgetScreen"
        component={CreateBudgetScreen}
        options={{
          ...sheetTransition,
          title: "Create budget",
          headerShown: false,
        }}
      />

      <Stack.Screen
        name="BudgetDetailScreen"
        component={BudgetDetailScreen}
        options={{
          title: "Create budget",
          headerShown: false,
        }}
      />

      <Stack.Screen
        name="TransactionTemplatesScreen"
        component={TransactionTemplatesScreen}
        options={{
          title: "Transaction templates",
          headerShown: false,
        }}
      />

      <Stack.Screen
        name="CreateTemplateScreen"
        component={CreateTemplateScreen}
        options={{
          title: "Create template",
          headerShown: false,
        }}
      />

      <Stack.Screen
        name="NotificationsScreen"
        component={NotificationsScreen}
        options={{
          title: "Notifications",
          headerShown: false,
        }}
      />

      <Stack.Screen
        name="HelpSupport"
        component={HelpSupportScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="PrivacyPolicy"
        component={PrivacyPolicyScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="TermsOfService"
        component={TermsOfServiceScreen}
        options={{ headerShown: false }}
      />
    </Stack.Navigator>
  );
};

export default AppStack;
