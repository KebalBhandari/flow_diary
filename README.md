# Flow Diary

[![CI](https://github.com/KebalBhandari/flow_diary/actions/workflows/ci.yml/badge.svg)](https://github.com/KebalBhandari/flow_diary/actions/workflows/ci.yml)
[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](LICENSE)
[![Buy me a coffee](https://img.shields.io/badge/Buy%20me%20a%20coffee-FFDD00?logo=buymeacoffee&logoColor=black)](https://buymeacoffee.com/kebalbhandari)

A private, offline money diary for Android. Record income, expenses and transfers across every account and currency, plan budgets and upcoming payments, and see where your money goes, all without an account, a cloud or ads.

All records are kept on the phone in an AES-256 encrypted database. The internet is only used to download exchange rates.

- **Download:** [Google Play](https://play.google.com/store/apps/details?id=np.com.kebalbhandari.mywallet)
- **What's new:** [Changelog](CHANGELOG.md) and [releases](https://github.com/KebalBhandari/flow_diary/releases)
- **Package:** `np.com.kebalbhandari.mywallet`
- **Version:** 6.3.0
- **Platform:** Android 7.0 and newer, phones and tablets (built with Expo / React Native; iOS builds are possible but not published)
- **Developer:** Kebal Prasad Bhandari
- **License:** GPL-3.0, with an exception for Google libraries

---

## Screenshots

| Home | Add a transaction | Budgets |
|:---:|:---:|:---:|
| <img src="app-screenshots/01-home.png" width="240" alt="Home with total balance, money in and out, and accounts"> | <img src="app-screenshots/02-add-transaction.png" width="240" alt="Adding an expense with amount, account and category"> | <img src="app-screenshots/03-budgets.png" width="240" alt="A monthly budget with the amount spent and days left"> |
| **Trends** | **Currencies** | **Widgets** |
| <img src="app-screenshots/04-trends.png" width="240" alt="Balance trend and a breakdown by category"> | <img src="app-screenshots/05-currencies.png" width="240" alt="Converting 100 US dollars into euros"> | <img src="app-screenshots/06-widgets.png" width="240" alt="Balance and quick add widgets"> |

---

## Features

### Recording money
- Income, expense and transfer transactions, with date, time, category, description and a receipt photo (camera or gallery, compressed on the device).
- Scan a payment receipt (photo, screenshot or PDF from eSewa, Khalti or a bank) to fill in a transaction. The text is read on the device (Android).
- Transfers between accounts in different currencies, with the exchange rate filled in and editable.
- Quick picks for the two most recently used accounts; with only one account it is selected automatically.
- Automatic descriptions when you leave the field empty, and a short reference code for every transaction.
- Templates for transactions you repeat often.

### Accounts and currencies
- Checking, savings, credit card, investment and cash accounts, each in its own currency.
- Credit cards are tracked as money you owe and taken off the total balance.
- Credit limit and statement day for each card, with a usage bar.
- 100+ currencies, a main currency for totals, and favourite currencies pinned in Exchange rates.
- Live exchange rates when online; the last saved rates, or rates you type in yourself, when offline.

### Planning
- Weekly, monthly and yearly budgets by category, with alerts at 75% and when a budget is over its limit.
- Custom categories with your own name and icon.
- Subcategories, shown under their main category.
- Planned payments, one time or repeating, with reminders. They can be recorded automatically when due.

### Analytics
- Spending pace, categories, accounts, weekdays, times of day and a spending calendar.
- Any period: preset ranges or your own dates.
- Balance sheet for any dates: net worth, what you have and owe by account, and money in and out.
- The whole report can be saved or shared as a PDF, made on the device.
- Balance trend chart, and transaction search with date and type filters.

### Privacy and security
- No sign-up, no cloud, no ads, no analytics services.
- SQLCipher (AES-256) encrypted database, with a random key kept in the phone's secure storage.
- App lock with a 6-digit PIN, fingerprint or face, an auto-lock delay and optional PIN expiry.
- Hide amounts across the app and its widgets with one tap.
- Growing waits after wrong PINs, and no preview in the recent apps view while the lock is on.
- History of what was added, changed and deleted, along with unlocks and wrong PINs.
- Records and backup files are excluded from Android's own phone backup.

### Backup, import and export
- Full backup to a file, optionally locked with a password, and restore on the same or another phone.
- Automatic daily, weekly or monthly backups, optionally copied to a folder you choose.
- CSV export of transactions and accounts for Excel, Google Sheets or Numbers.
- PDF and CSV files of transactions, filtered by type and dates.
- Import from other apps: Bluecoins (`.fydb`), Cashew (`.sql`, CSV), Money Manager by Realbyte (`.mmbak`), Ivy Wallet (`.zip`, `.json`, CSV), and CSV files from Wallet by BudgetBakers, Spendee, Monefy and 1Money.
- CSV import with sample files, a preview, duplicate detection and merging into existing accounts.

### Home screen widgets (Android)
- **Balance:** total balance with this month's money in and out.
- **Quick add:** record an expense, income or transfer in one tap.

### Look and feel
- Choose and reorder the sections and shortcuts on Home.
- Light, dark or system theme, layouts for phones and tablets, and smooth Reanimated motion.

---

## Tech stack

| Area | Library |
|---|---|
| Framework | Expo SDK 58, React Native 0.88 (New Architecture), React 19 |
| Navigation | React Navigation 7 (stack, native stack, bottom tabs) |
| Storage | `expo-sqlite` with SQLCipher, `expo-secure-store`, AsyncStorage |
| State and data | Zustand, TanStack Query |
| UI | React Native Paper, `@expo/vector-icons`, `react-native-svg`, `expo-linear-gradient` |
| Animation | Reanimated 4, react-native-worklets, Gesture Handler |
| Charts | `react-native-gifted-charts`, d3 |
| Security | `expo-local-authentication`, `expo-crypto`, `crypto-js` (backup encryption) |
| Device | `expo-notifications`, `expo-image-picker`, `expo-image-manipulator`, `expo-document-picker`, `expo-sharing`, `expo-file-system`, `expo-print`, `expo-intent-launcher`, `expo-store-review` |
| Widgets | `react-native-android-widget` |

---

## Getting started

### Requirements
- Node.js 22.13 or newer (24 recommended)
- Android Studio with an Android SDK and an emulator or a USB-connected device
- JDK 17

### Install and run

```bash
git clone https://github.com/KebalBhandari/flow_diary.git
cd flow_diary
npm ci
npx expo run:android      # builds and installs the dev client, then starts Metro
```

No API keys, `.env` file or signing key are needed for a development build.

After the first build, JS-only changes need only Metro:

```bash
npm start
```

Rebuild the native app (`npx expo run:android`) whenever you add, remove or update a package that contains native code.

### Production builds (EAS)

```bash
eas build --profile production --platform android   # Play Store .aab, version code auto-incremented
eas submit --profile production --platform android
```

These commands use the maintainer's Expo project. In a fork, set your own `package` and `extra.eas.projectId` in `app.config.js` first, and sign with your own key.

Profiles are defined in `eas.json`: `development` (dev client), `preview` (internal APK) and `production`.

---

## GitHub Actions

| Workflow | Runs | What it does |
|---|---|---|
| `ci.yml` | On every push to `main` and every pull request | Fails if signing keys or secrets were committed, installs packages, bundles the app, and reports known package vulnerabilities |
| `release.yml` | When a version tag such as `v6.1.0` is pushed | Creates the GitHub release, with that version's section of `CHANGELOG.md` as its text |
| `android-release.yml` | By hand, from the Actions tab | Builds a signed `.aab` for Google Play and keeps it for 14 days with its `mapping.txt` |

The release workflow needs these repository secrets (**Settings > Secrets and variables > Actions**):

| Secret | Value |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | The upload keystore, as base64 |
| `ANDROID_KEYSTORE_PASSWORD` | The keystore's password |
| `ANDROID_KEY_ALIAS` | The key's alias |
| `ANDROID_KEY_PASSWORD` | The key's password |

It uses `versionCode` from `app.config.js`, so raise that before each Play upload.

---

## Project structure

```
App.js                 App entry: fonts, providers, lock screen, navigation
index.js               Registers the app and the widget task handler
app.config.js          Expo config: permissions, plugins, widgets, splash
src/
  components/          Shared UI (dialogs, pickers, charts, cards)
  config/              Theme, constants, query client, fallback exchange rates
  hooks/               Data hooks (accounts, transactions, budgets, planned payments, app lock)
  navigation/          Navigators and screen transitions
  screens/             App screens (budget/, PlannedPayment/, onboardingscreen/)
  services/            SQLite database, backup/export, notifications, security
  store/               Zustand stores (auth, theme, privacy, rates, backups)
  utils/               Formatting, currency conversion, auto descriptions
  widgets/             Android home screen widgets
assets/                Icons, splash images, widget previews
modules/               Local native modules (Android): backup key, hiding the recent apps preview, reading receipt text
plugins/               Expo config plugins for signing, R8, Windows build paths and private text recognition
app-screenshots/       Images used in this README
.github/workflows/     CI and release builds
```

---

## How data is protected

| Data | Where it is kept | Protection |
|---|---|---|
| Accounts, transactions, receipts, budgets, history | SQLite database on the device | SQLCipher, AES-256, random 256-bit key |
| Database key, PIN hash, profile, saved backup password | `expo-secure-store` | Android Keystore or iOS Keychain, this device only |
| PIN | Never stored | Only a salted, repeated SHA-256 hash is kept |
| Password-locked backups | A file you save or share | AES-256-CBC, PBKDF2-SHA256 key (600,000 rounds on Android), HMAC-SHA256 against tampering |
| Backups without a password, CSV and PDF files | A file you save or share | **Not encrypted:** anyone with the file can read it |
| Theme, exchange rates and widget figures | App-private settings | Android's app sandbox, not encrypted by the app |

The PIN controls who can open the app. It is separate from the database key, and it cannot be recovered.

Found a security problem? Please report it privately as described in [SECURITY.md](SECURITY.md), not in a public issue.

---

## Privacy

Flow Diary collects no personal data. Records stay on the device unless the user exports or backs them up. The only network request is for exchange rates (`api.exchangerate-api.com`), which sends no user data. The full policy is in the app under **More > About > Privacy**.

---

## Contributing

Bug reports, ideas and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for how to report a problem or send a change.

---

## Support

Flow Diary is free and has no ads. If it helps you, you can [buy me a coffee](https://buymeacoffee.com/kebalbhandari).

---

## License

Copyright © 2026 Kebal Prasad Bhandari.

Flow Diary is free software under the [GNU General Public License, version 3](LICENSE), with an [additional permission](LICENSE-EXCEPTION.md) that allows builds to include Google's Play, Firebase and ML Kit libraries. It comes with no warranty.

- You may use, study, change and share the code. If you distribute the app or a changed version, you must offer its source under the same license.
- The Flow Diary name and logo are not covered. A published fork needs its own name, icon and package name.
- Third-party libraries, fonts and animations remain under their own licenses.
