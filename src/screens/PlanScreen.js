import { useEffect, useState } from "react";
import { View, StyleSheet } from "react-native";
import useTheme from "../store/themeStore";
import { DashboardHeader } from "../components/DashboardHeader";
import { ProfileIdentity } from "../components/ProfileIdentity";
import { Segmented } from "../components/ui";
import { SectionHeader, PAGE_EDGE } from "../components/SectionHeader";
import { useLayout, COLUMN_MAX } from "../hooks/useLayout";
import BudgetOverviewScreen from "./budget/BudgetOverviewScreen";
import PlannedPaymentScreen from "./PlannedPayment/PlannedPaymentScreen";

const SIDE_BY_SIDE = 900;

const PlanScreen = ({ navigation, route }) => {
  const { currentTheme: theme } = useTheme();
  const { width } = useLayout();
  const sideBySide = width >= SIDE_BY_SIDE;
  const [tab, setTab] = useState(route?.params?.tab || "budgets");

  useEffect(() => {
    if (route?.params?.tab) setTab(route.params.tab);
  }, [route?.params?.tab]);

  const embedded = { params: { embedded: true } };

  return (
    <View style={[styles.screen, { backgroundColor: theme.colors.background }]}>
      <DashboardHeader
        title=""
        leading={<ProfileIdentity onPress={() => navigation.navigate("ProfileScreen")} />}
        onNotificationsPress={() => navigation.navigate("NotificationsScreen")} />
      {sideBySide ? (
        <View style={styles.columns}>
          <View style={styles.pane}>
            <SectionHeader title="Budgets" theme={theme} style={styles.paneTitle} />
            <BudgetOverviewScreen navigation={navigation} route={embedded} />
          </View>
          <View style={styles.pane}>
            <SectionHeader title="Planned payments" theme={theme} style={styles.paneTitle} />
            <PlannedPaymentScreen navigation={navigation} route={embedded} />
          </View>
        </View>
      ) : (
        <View style={styles.single}>
          <Segmented
            options={[
              { value: "budgets", label: "Budgets" },
              { value: "payments", label: "Planned payments" },
            ]}
            value={tab}
            onChange={setTab}
            style={styles.segmented}
          />
          <View style={styles.body}>
            {tab === "budgets" ? (
              <BudgetOverviewScreen navigation={navigation} route={embedded} />
            ) : (
              <PlannedPaymentScreen navigation={navigation} route={embedded} />
            )}
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1 },
  segmented: { marginHorizontal: PAGE_EDGE, marginBottom: 8 },
  body: { flex: 1 },
  single: { flex: 1, width: "100%", maxWidth: COLUMN_MAX, alignSelf: "center" },
  columns: { flex: 1, flexDirection: "row" },
  pane: { flex: 1, minWidth: 0 },
  paneTitle: { marginTop: 8, marginBottom: 0 },
});

export default PlanScreen;
