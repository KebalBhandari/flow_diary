import { View, StyleSheet, ScrollView, Linking, Pressable } from "react-native";
import { Text, Icon } from "react-native-paper";
import useTheme from "../store/themeStore";
import { useTabletType } from "../hooks/useLayout";
import { type } from "../config/theme";
import { StackHeader } from "./ui";
import { PAGE_EDGE } from "./SectionHeader";

export const CONTACT_EMAIL = "hello@kebalbhandari.com.np";
export const DEVELOPER = "Kebal Prasad Bhandari";
export const SOURCE_URL = "https://github.com/KebalBhandari/flow_diary";
export const COFFEE_URL = "https://buymeacoffee.com/kebalbhandari";

export const LegalDocument = ({ doc, navigation }) => {
  const { currentTheme: theme } = useTheme();
  const s = useTabletType(getStyles(theme));
  const c = theme.colors;

  return (
    <View style={s.screen}>
      <StackHeader title={doc.title} onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        <Text style={s.updated}>Last updated {doc.updated}</Text>

        {!!doc.summary?.length && (
          <View style={s.summary}>
            <Text style={s.summaryTitle}>In short</Text>
            {doc.summary.map((line) => (
              <View key={line} style={s.summaryRow}>
                <Icon source="check" size={16} color={c.primary} />
                <Text style={s.summaryText}>{line}</Text>
              </View>
            ))}
          </View>
        )}

        {doc.sections.map((section, i) => (
          <View key={section.title} style={s.section}>
            <Text style={s.heading} accessibilityRole="header">
              <Text style={s.number}>{i + 1}  </Text>
              {section.title}
            </Text>
            {section.body.map((block, k) =>
              typeof block === "string" ? (
                <Text key={k} style={s.paragraph}>
                  {block}
                </Text>
              ) : (
                <View key={k} style={s.list}>
                  {block.list.map((item) => (
                    <View key={item} style={s.listRow}>
                      <View style={s.bullet} />
                      <Text style={s.listText}>{item}</Text>
                    </View>
                  ))}
                </View>
              ),
            )}
          </View>
        ))}

        <Pressable
          onPress={() => Linking.openURL(`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(doc.title)}`)}
          style={({ pressed }) => [s.contact, pressed && { opacity: 0.7 }]}
          accessibilityRole="button"
        >
          <Icon source="email-outline" size={20} color={c.primary} />
          <View style={{ flex: 1 }}>
            <Text style={s.contactTitle}>Questions about this page</Text>
            <Text style={s.contactText}>{CONTACT_EMAIL}</Text>
          </View>
          <Icon source="chevron-right" size={20} color={c.muted} />
        </Pressable>
      </ScrollView>
    </View>
  );
};

const getStyles = (theme) => {
  const c = theme.colors;
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.background },
    content: { paddingHorizontal: PAGE_EDGE, paddingTop: 8, paddingBottom: 48 },
    updated: { fontFamily: type.mono, fontSize: 12, color: c.muted, marginBottom: 16 },
    summary: {
      padding: 16,
      borderRadius: 16,
      backgroundColor: c.primaryContainer,
      gap: 8,
      marginBottom: 8,
    },
    summaryTitle: { fontFamily: type.uiSemiBold, fontSize: 15, color: c.onSurface, marginBottom: 4 },
    summaryRow: { flexDirection: "row", gap: 8, alignItems: "flex-start" },
    summaryText: { flex: 1, fontFamily: type.ui, fontSize: 14, lineHeight: 20, color: c.onSurface },
    section: { marginTop: 24 },
    heading: { fontFamily: type.uiSemiBold, fontSize: 17, lineHeight: 24, color: c.onSurface, marginBottom: 8 },
    number: { fontFamily: type.mono, fontSize: 14, color: c.primary },
    paragraph: { fontFamily: type.ui, fontSize: 15, lineHeight: 23, color: c.onSurfaceVariant, marginBottom: 8 },
    list: { gap: 8, marginBottom: 8 },
    listRow: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
    bullet: { width: 6, height: 6, borderRadius: 3, marginTop: 9, backgroundColor: c.primary },
    listText: { flex: 1, fontFamily: type.ui, fontSize: 15, lineHeight: 23, color: c.onSurfaceVariant },
    contact: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      marginTop: 32,
      padding: 16,
      borderRadius: 16,
      backgroundColor: c.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: c.outline,
    },
    contactTitle: { fontFamily: type.uiMedium, fontSize: 15, color: c.onSurface },
    contactText: { fontFamily: type.ui, fontSize: 13, color: c.onSurfaceVariant, marginTop: 2 },
  });
};

export default LegalDocument;
