import { LegalDocument, CONTACT_EMAIL, DEVELOPER, SOURCE_URL } from "../components/LegalDocument";

const TERMS = {
  title: "Terms of use",
  updated: "December 26, 2026",
  summary: [
    "Flow Diary is a personal record-keeping tool, not a bank or a financial adviser",
    "Your records stay on your phone and you are responsible for backing them up",
    "The app is provided as it is, without guarantees",
  ],
  sections: [
    {
      title: "Agreeing to these terms",
      body: [
        `These terms are an agreement between you and ${DEVELOPER}, who makes Flow Diary. By installing or using the app you agree to them. If you do not agree, please uninstall the app.`,
      ],
    },
    {
      title: "What the app does",
      body: [
        "Flow Diary lets you write down accounts, transactions, transfers, budgets, planned payments and templates, and see summaries and charts built from what you enter. It can convert between currencies using exchange rates downloaded from the internet or typed in by you.",
        "If you save a transaction without a description, the app writes a short one from its category, such as \"Bought groceries\". Each transaction also gets a readable reference built from its category, date and time. Both are made on your phone and you can edit the description at any time.",
        "The app does not connect to your bank, move money, make payments or give financial, tax or legal advice.",
      ],
    },
    {
      title: "No account, stored on your phone",
      body: [
        "There is no sign-up. Everything you enter is kept in an encrypted database on your phone. It is not uploaded to us or to any cloud service.",
        {
          list: [
            "You are responsible for keeping your phone, your PIN and any backup files safe.",
            "A forgotten PIN cannot be recovered. The only way back in is to erase the data on the phone.",
            "Uninstalling the app or erasing its data deletes your records unless you exported a backup first.",
          ],
        },
      ],
    },
    {
      title: "Backups and exports",
      body: [
        "You can export CSV files, PDF files and full backups and save or share them wherever you choose. Once a file leaves the app, keeping it safe is up to you. A backup without a password can be read by anyone who has the file.",
        "If you turn on automatic backups, the app makes one daily or weekly when it is opened and a backup is due, and keeps the number you choose. They are saved in a private folder inside the app, and on Android a copy can also go to a folder you pick. Copies inside the app are deleted along with the app, so keep the folder copy or an exported backup somewhere else.",
      ],
    },
    {
      title: "Home screen widgets",
      body: [
        "Widgets show your balance or a quick-add button on your home screen, where anyone who can see your phone can see them. They follow the app's hide amounts setting. Remove a widget from the home screen at any time.",
      ],
    },
    {
      title: "Exchange rates",
      body: [
        "Rates are downloaded from a third-party service when you are online, and the last downloaded rates are used when you are offline. Rates may be delayed or differ from the rate your bank or exchange applies. Converted amounts are estimates for your own tracking.",
      ],
    },
    {
      title: "Acceptable use",
      body: [
        {
          list: [
            "Use the app for lawful record keeping.",
            "Do not use the app to keep records for illegal activity.",
          ],
        },
      ],
    },
    {
      title: "Open source license",
      body: [
        `Flow Diary is open source. You may use, study, change and share its code under the GNU General Public License, version 3, with an additional permission for Google libraries. The code and the full license are at ${SOURCE_URL}.`,
        "If you share the app or a changed version of it, the license requires you to make the source code available under the same license. It does not cover the Flow Diary name and logo, so a changed version needs its own.",
        "Nothing in these terms limits the rights that license gives you. If the two disagree about the code, the license applies.",
      ],
    },
    {
      title: "The app is provided as it is",
      body: [
        "We work to make Flow Diary accurate and reliable but cannot promise it will be free of errors or always available. To the extent the law allows, we are not liable for losses that come from using the app, from wrong entries or calculations, from exchange rates, or from lost data.",
      ],
    },
    {
      title: "Changes",
      body: [
        "We may update the app and these terms. When the terms change, the date at the top of this page changes too. Continuing to use the app after an update means you accept the new terms.",
      ],
    },
    {
      title: "Contact",
      body: [`Questions about these terms can be sent to ${CONTACT_EMAIL}.`],
    },
  ],
};

const TermsOfServiceScreen = ({ navigation }) => <LegalDocument doc={TERMS} navigation={navigation} />;

export default TermsOfServiceScreen;
