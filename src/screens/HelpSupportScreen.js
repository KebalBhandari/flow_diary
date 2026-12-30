import React, { useState } from "react";
import { View, StyleSheet, ScrollView, TouchableOpacity, Linking } from "react-native";
import { Text, Icon } from "react-native-paper";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import useThemeStore from "../store/themeStore";
import { useTwoColumns, useTabletType } from "../hooks/useLayout";
import { type } from "../config/theme";
import { Column, Columns, StackHeader, Group, GroupLabel, Row } from "../components/ui";
import { CONTACT_EMAIL, DEVELOPER } from "../components/LegalDocument";
import { PAGE_EDGE } from "../components/SectionHeader";

const TOPICS = [
  {
    title: "Recording money",
    items: [
      {
        q: "Do I have to write a description?",
        a: "No. Leave it empty and the app writes a short one from the category, like \"Bought groceries\" or \"Salary received\". You can change it later by editing the transaction.",
      },
      {
        q: "What is the reference on a transaction?",
        a: "A short label made when you save, from the category, date and time, for example GRO-261221-1432-WBST. Tap the eye under Reference on a transaction to see it. It stays the same even if you edit the transaction later.",
      },
    ],
  },
  {
    title: "Your data",
    items: [
      {
        q: "How do I back up my data?",
        a: "Open More, then Backup and recovery, and tap Back up everything. Save the file somewhere safe, like your computer or a cloud drive you trust. Add a password to encrypt it. Restore it later from the same screen. If app lock is on, you enter your PIN first. You can also turn on automatic backups to make one every day or week, and on Android have each copied to a folder you choose.",
      },
      {
        q: "Where can I see my spending habits?",
        a: "Open More and tap Analytics. It shows which days and times you spend most, your top categories and how they are changing, what you buy most often, and days without spending. The filter button at the top changes the dates, and the save button turns it all into a PDF report. It is worked out on your phone.",
      },
      {
        q: "Can I see transactions for certain dates?",
        a: "Yes. Open Activity and tap the filter button beside the search box. Pick a period such as last month or last 3 months, or set your own From and To days under Custom dates. You can pick income, expenses or transfers there too, and search within the result.",
      },
      {
        q: "Can I get my transactions as a spreadsheet or PDF?",
        a: "Yes. Open More, then Import and export, and tap Export my records. Choose PDF or CSV, then the type and dates you want. CSV files open in Excel, Numbers or Google Sheets. Accounts can be exported as CSV too. The export icon in Activity saves the transactions that match the type and dates you filtered there.",
      },
      {
        q: "Can I bring in records from a spreadsheet?",
        a: "Yes. Open More, then Import and export, and choose Spreadsheet or Flow Diary CSV. The page lists the columns and has sample files to fill in. Files exported from Flow Diary work as they are. You see what will be added before anything is saved, and transactions you already have are skipped. If an account in the file has another name but the same currency as one of yours, you choose whether to merge them.",
      },
      {
        q: "Can I move from another app?",
        a: "Yes. Open More, then Import and export, and pick the app, or tap View all to search the list: Cashew, Bluecoins, Money Manager (Realbyte), Ivy Wallet, Wallet by BudgetBakers, Spendee, Monefy or 1Money. The page shows how to get the file from that app and what is brought in. Accounts, categories, income, expenses and transfers are added after you check them. Budgets, reminders and photos are not.",
      },
      {
        q: "How do credit cards work?",
        a: "Add an account of the type Credit card and enter what you owe now. That amount is taken off your total balance. Spending on the card adds to what you owe. When you pay the card, record a transfer from your bank account to the card, so the payment is not counted as spending twice. To correct what you owe, edit the account.",
      },
      {
        q: "Does the app work without internet?",
        a: "Yes. Everything is stored on your phone. Only exchange rates are downloaded. Offline, conversions use the last rates saved, or rates you type in under Exchange rates.",
      },
    ],
  },
  {
    title: "Privacy and security",
    items: [
      {
        q: "Are my receipts sent anywhere when I scan them?",
        a: "No. The text is read on your phone. On Android, tap the scan icon at the top right of Add transaction and choose a photo or PDF from eSewa, Khalti or your bank. Check what was filled in before you save.",
      },
      {
        q: "Is my financial data secure?",
        a: "Your records never leave your phone unless you export them. They are kept in an AES-256 encrypted database, and you can lock the app with a PIN or biometrics in Settings, under Security. Android's own phone backup never includes your records.",
      },
      {
        q: "Can I see what was changed in the app?",
        a: "Yes. Open your profile and tap the clock icon at the top right. History lists what was added, changed and deleted, along with backups, settings and unlocks. You can search and filter it. Hold an event to select it and delete only the ones you pick, or clear the whole list. It keeps the names and amounts of things you deleted until you remove those events.",
      },
      {
        q: "Can the app remind me to change my PIN?",
        a: "Yes. In Settings, under Security, open PIN expiry and choose how often. When the time is up, the app asks for a new PIN after you unlock, once a day until you change it. Your old PIN keeps working until then.",
      },
      {
        q: "What happens if I forget my PIN?",
        a: "The PIN cannot be recovered, because nothing is stored outside your phone. You can erase the app's data and start again, then restore a backup you exported earlier.",
      },
      {
        q: "Can I hide amounts on screen?",
        a: "Tap the eye on the dashboard balance card. Amounts are masked across the app and on home screen widgets until you tap it again. The page of a single transaction or planned payment still shows its amount. On a transaction, the reference is hidden the same way behind its own eye.",
      },
    ],
  },
  {
    title: "Money and currencies",
    items: [
      {
        q: "Can I change my main currency?",
        a: "Yes. Open More and tap your name to change the main currency. Totals are shown in it, and each transaction keeps its own currency.",
      },
      {
        q: "How do favourite currencies work?",
        a: "In Exchange rates, star the currencies you check often. They stay at the top, compared against your main currency or any other one you pick.",
      },
      {
        q: "How do I add a home screen widget?",
        a: "Open More, then Widgets, and tap Add to home screen. The widget follows the app's privacy setting, so hidden amounts stay hidden.",
      },
    ],
  },
];

const FAQItem = ({ question, answer, s, c }) => {
  const [open, setOpen] = useState(false);
  return (
    <View>
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={() => setOpen((o) => !o)}
        style={s.faqRow}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
      >
        <Text style={s.faqQuestion}>{question}</Text>
        <View style={{ transform: [{ rotate: open ? "180deg" : "0deg" }] }}>
          <Icon source="chevron-down" size={18} color={c.muted || c.onSurfaceVariant} />
        </View>
      </TouchableOpacity>
      {open && (
        <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(120)}>
          <Text style={s.faqAnswer}>{answer}</Text>
        </Animated.View>
      )}
    </View>
  );
};

const HelpSupportScreen = ({ navigation }) => {
  const { currentTheme: theme } = useThemeStore();
  const s = useTabletType(getStyles(theme));
  const twoColumns = useTwoColumns();
  const c = theme.colors;

  const mail = (subject) =>
    Linking.openURL(`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}`);

  return (
    <View style={s.screen}>
      <StackHeader title="Help" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        <Columns>
          <Column>
            <Text style={s.intro}>
              Answers to common questions. If yours is not here, write to us and we will reply by email.
            </Text>

            <GroupLabel>Contact</GroupLabel>
            <Group>
              <Row
                icon="email-outline"
                tone="moss"
                label="Email support"
                detail={CONTACT_EMAIL}
                onPress={() => mail("Flow Diary support request")}
              />
              <Row
                icon="bug-outline"
                tone="neutral"
                label="Report a problem"
                detail="Tell us what happened and on which screen"
                onPress={() => mail("Flow Diary problem report")}
              />
              <Row
                icon="lightbulb-outline"
                tone="neutral"
                label="Suggest a feature"
                onPress={() => mail("Flow Diary feature idea")}
              />
            </Group>
          </Column>
          <Column>
            {TOPICS.map((topic, i) => (
              <React.Fragment key={topic.title}>
                <GroupLabel style={twoColumns && i === 0 && { marginTop: 8 }}>{topic.title}</GroupLabel>
                <Group>
                  {topic.items.map((item) => (
                    <FAQItem key={item.q} question={item.q} answer={item.a} s={s} c={c} />
                  ))}
                </Group>
              </React.Fragment>
            ))}
          </Column>
        </Columns>

        <Text style={s.footer}>Made by {DEVELOPER}</Text>
      </ScrollView>
    </View>
  );
};

const getStyles = (theme) => {
  const c = theme.colors;
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.background },
    content: { paddingBottom: 48 },
    intro: {
      fontFamily: type.ui,
      fontSize: 15,
      lineHeight: 22,
      color: c.onSurfaceVariant,
      paddingHorizontal: PAGE_EDGE,
      paddingTop: 8,
    },
    faqRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingHorizontal: 16,
      paddingVertical: 14,
      minHeight: 52,
    },
    faqQuestion: {
      flex: 1,
      fontFamily: type.uiMedium,
      fontSize: 15,
      lineHeight: 20,
      color: c.onSurface,
    },
    faqAnswer: {
      fontFamily: type.ui,
      fontSize: 14,
      lineHeight: 21,
      color: c.onSurfaceVariant,
      paddingHorizontal: 16,
      paddingBottom: 16,
      marginTop: -4,
    },
    footer: { fontFamily: type.ui, fontSize: 12, color: c.muted, textAlign: "center", marginTop: 32 },
  });
};

export default HelpSupportScreen;
