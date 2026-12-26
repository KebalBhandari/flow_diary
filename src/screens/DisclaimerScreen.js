import { LegalDocument, CONTACT_EMAIL } from "../components/LegalDocument";

const DISCLAIMER = {
  title: "Disclaimer",
  updated: "December 21, 2026",
  summary: [
    "Flow Diary is for keeping your own records, not for financial advice",
    "Exchange rates and converted totals are estimates",
    "Keep a backup of anything you cannot afford to lose",
  ],
  sections: [
    {
      title: "Not financial advice",
      body: [
        "Nothing in Flow Diary is financial, investment, tax or legal advice. Budgets, charts and summaries reflect only what you entered. Talk to a qualified professional before making financial decisions.",
      ],
    },
    {
      title: "Your figures",
      body: [
        "Balances and totals are calculated from your own entries. They are not linked to any bank and can differ from your real account balances if something was missed or typed differently. Check important figures against your bank statements.",
      ],
    },
    {
      title: "Exchange rates",
      body: [
        "Rates come from a third-party service or from you, and can be out of date, especially when you are offline. Banks and exchange services apply their own rates and fees. Converted amounts are for tracking only.",
      ],
    },
    {
      title: "Filled-in descriptions and references",
      body: [
        "When you leave a description empty, the app writes a general one from the category, such as \"Paid rent\". It is a guess, not a record of what you bought, so edit it when the details matter. A transaction's reference is a label for finding it in this app and is not a bank, receipt or tax reference.",
      ],
    },
    {
      title: "Reminders",
      body: [
        "Notifications depend on your phone's settings and battery optimisation and may arrive late or not at all. Do not rely on them alone for payments that must be made on time.",
      ],
    },
    {
      title: "Data loss",
      body: [
        "Records live only on your phone. Losing or resetting the phone, uninstalling the app or forgetting your PIN can delete them for good. Automatic backups kept inside the app are lost along with it. Export a backup regularly, or have automatic backups copied to a folder, and keep a copy somewhere safe.",
      ],
    },
    {
      title: "Contact",
      body: [`Questions can be sent to ${CONTACT_EMAIL}.`],
    },
  ],
};

const DisclaimerScreen = ({ navigation }) => <LegalDocument doc={DISCLAIMER} navigation={navigation} />;

export default DisclaimerScreen;
