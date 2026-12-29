import { LegalDocument, CONTACT_EMAIL, DEVELOPER } from "../components/LegalDocument";

const PRIVACY = {
  title: "Privacy",
  updated: "December 29, 2026",
  summary: [
    "Your records never leave your phone unless you export them",
    "No account, no ads, no analytics, no tracking",
    "The internet is used only to download exchange rates",
  ],
  sections: [
    {
      title: "Who we are",
      body: [`Flow Diary is made by ${DEVELOPER}. This page explains what the app stores, where, and what it never collects.`],
    },
    {
      title: "What the app stores",
      body: [
        "Only what you enter yourself:",
        {
          list: [
            "Your name, profile picture and main currency.",
            "Accounts, transactions, transfers, categories, budgets, planned payments and templates, including any notes and receipt photos you attach.",
            "Settings such as theme, reminders, favourite currencies and the app lock.",
            "Exchange rates you downloaded or typed in.",
            "A history of what you add, change and delete, and of unlocks and wrong PINs. It is not included in backups, and you can clear it at any time.",
            "Automatic backups, if you turn them on, and the settings for them, including the backup password if you set one.",
          ],
        },
        "Descriptions the app fills in for you and transaction references are made on your phone from your own entries. Nothing is sent anywhere to make them.",
        "All of it is kept on your phone. Records are stored in a database encrypted with SQLCipher, and its key is held in the phone's secure storage (Android Keystore or iOS Keychain).",
      ],
    },
    {
      title: "What the app never collects",
      body: [
        {
          list: [
            "No sign-in, email address or phone number.",
            "No bank logins or card numbers.",
            "No advertising or analytics tools, and no usage tracking.",
            "No location data.",
          ],
        },
      ],
    },
    {
      title: "Internet use",
      body: [
        "When your phone is online, the app asks a public exchange-rate service (exchangerate-api.com) for the latest rates. The request asks for rates only and carries none of your records. That service may see your IP address, as with any website.",
        "Without internet the app keeps working with the rates it downloaded last or the ones you set.",
      ],
    },
    {
      title: "Android's own backup",
      body: [
        "If backup is turned on in your phone's settings, Android may copy a small part of the app's settings to the backup in your Google account. Your records database is never included. Settings held in secure storage stay encrypted with a key that cannot leave your phone, so they cannot be read from that backup.",
        "To move your records to a new phone, use a backup made in Flow Diary.",
      ],
    },
    {
      title: "Home screen widgets",
      body: [
        "If you add a widget, your balance or this month's totals are shown on your home screen, and a copy of those figures is kept on the phone for the widget to read. When amounts are hidden in the app, the widget hides them too.",
      ],
    },
    {
      title: "Permissions",
      body: [
        {
          list: [
            "Notifications: for reminders about planned payments, budgets and the daily nudge. Scheduled on the phone, never sent from a server.",
            "Biometrics: to unlock the app with your fingerprint or face, handled by the phone. The app never sees the biometric data.",
            "Photos and camera: only when you choose a profile picture, attach a receipt or have one read. The text in a receipt is read on your phone, and the picture is not sent anywhere.",
          ],
        },
      ],
    },
    {
      title: "Backups and exports",
      body: [
        "CSV files, PDF files and backups are created only when you ask, and saved or shared only where you choose. Automatic backups run only if you turn them on, and are saved in the app's private folder and, if you pick one, a folder on your phone. A backup can be locked with a password. Without one, anyone who has the file can read it.",
      ],
    },
    {
      title: "Deleting your data",
      body: [
        "Settings › Erase all data deletes every record and the encryption key from the phone. Uninstalling the app does the same, along with the automatic backups kept inside the app. Backup files you saved elsewhere stay where you put them until you delete them. Because we never hold a copy, we cannot restore deleted data.",
      ],
    },
    {
      title: "Children",
      body: ["Flow Diary is not directed at children under 13 and does not knowingly collect information from anyone."],
    },
    {
      title: "Changes",
      body: ["If this page changes, the date at the top changes too. Changes never add collection of your records without asking you first."],
    },
    {
      title: "Contact",
      body: [`Privacy questions can be sent to ${CONTACT_EMAIL}.`],
    },
  ],
};

const PrivacyPolicyScreen = ({ navigation }) => <LegalDocument doc={PRIVACY} navigation={navigation} />;

export default PrivacyPolicyScreen;
