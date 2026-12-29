import { View, StyleSheet, ScrollView, Linking } from "react-native";
import { Text } from "react-native-paper";
import Constants from "expo-constants";
import useTheme from "../store/themeStore";
import { useTwoColumns, useTabletType } from "../hooks/useLayout";
import { type } from "../config/theme";
import { Column, Columns, StackHeader, Group, GroupLabel, Row } from "../components/ui";
import { BrandMark, BrandName } from "../components/BrandMark";
import { COFFEE_URL, CONTACT_EMAIL, DEVELOPER, SOURCE_URL } from "../components/LegalDocument";
import { showToast } from "../components/Toast";
import { PAGE_EDGE } from "../components/SectionHeader";

const PROMISES = [
  { icon: "cellphone-lock", title: "Stays on this phone", text: "Encrypted on the device. No account, no cloud." },
  { icon: "eye-off-outline", title: "Nothing tracked", text: "No ads, no analytics, nothing sold." },
  { icon: "wifi-off", title: "Works offline", text: "Internet is only used for exchange rates." },
];

const copyLink = async (url) => {
  try {
    const { setStringAsync } = await import("expo-clipboard");
    await setStringAsync(url);
    showToast("Link copied");
  } catch {
    showToast("Could not copy the link", { tone: "danger" });
  }
};

const AboutScreen = ({ navigation }) => {
  const { currentTheme: theme } = useTheme();
  const s = useTabletType(getStyles(theme));
  const twoColumns = useTwoColumns();
  const c = theme.colors;
  const version = Constants.expoConfig?.version || "";

  return (
    <View style={s.screen}>
      <StackHeader title="About" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        <Columns>
          <Column>
            <View style={s.hero}>
              <View style={s.markTile}>
                <BrandMark size={56} color={c.primary} />
              </View>
              <BrandName size={30} color={c.onSurface} accent={c.primary} style={s.name} />
              <Text style={s.version}>Version {version}</Text>
              <Text style={s.tagline}>
                A private diary for your money. Write down what comes in and goes out, across every account and currency.
              </Text>
            </View>

            <Group style={{ marginTop: 24 }}>
              {PROMISES.map((p) => (
                <Row key={p.title} icon={p.icon} tone="moss" label={p.title} detail={p.text} />
              ))}
            </Group>
          </Column>
          <Column>
            <GroupLabel style={twoColumns && { marginTop: 8 }}>Made by</GroupLabel>
            <Group>
              <Row icon="account-outline" tone="neutral" label={DEVELOPER} detail="Design and development" />
              <Row
                icon="email-outline"
                tone="neutral"
                label="Send feedback"
                detail={CONTACT_EMAIL}
                onPress={() => Linking.openURL(`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("Flow Diary feedback")}`)}
              />
              <Row icon="help-circle-outline" tone="neutral" label="Help" onPress={() => navigation.navigate("HelpSupport")} />
            </Group>

            <GroupLabel>Support the app</GroupLabel>
            <Group footer="Optional. Every feature stays free.">
              <Row icon="coffee-outline" tone="amber" label="Buy me a coffee" detail={COFFEE_URL.replace("https://", "")} value="Copy link" chevron={false} onPress={() => copyLink(COFFEE_URL)} />
            </Group>

            <GroupLabel>Legal</GroupLabel>
            <Group>
              <Row icon="shield-lock-outline" label="Privacy" onPress={() => navigation.navigate("PrivacyPolicy")} />
              <Row icon="file-document-outline" label="Terms of use" onPress={() => navigation.navigate("TermsOfService")} />
              <Row icon="alert-circle-outline" label="Disclaimer" onPress={() => navigation.navigate("Disclaimer")} />
              <Row
                icon="code-tags"
                label="Source code"
                detail="Open source, GPL-3.0 license"
                value="Copy link"
                chevron={false}
                onPress={() => copyLink(SOURCE_URL)}
              />
            </Group>
          </Column>
        </Columns>

        <Text style={s.footer}>© {new Date().getFullYear()} {DEVELOPER}</Text>
      </ScrollView>
    </View>
  );
};

const getStyles = (theme) => {
  const c = theme.colors;
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.background },
    content: { paddingBottom: 48 },
    hero: { alignItems: "center", paddingHorizontal: PAGE_EDGE + 8, paddingTop: 16, paddingBottom: 8 },
    markTile: {
      width: 96,
      height: 96,
      borderRadius: 28,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: c.outline,
    },
    name: { marginTop: 16 },
    version: { fontFamily: type.mono, fontSize: 12, color: c.muted, marginTop: 4 },
    tagline: {
      fontFamily: type.ui,
      fontSize: 15,
      lineHeight: 22,
      color: c.onSurfaceVariant,
      textAlign: "center",
      marginTop: 12,
      maxWidth: 320,
    },
    footer: { fontFamily: type.ui, fontSize: 12, color: c.muted, textAlign: "center", marginTop: 32 },
  });
};

export default AboutScreen;
