# Changelog

Notable changes to Flow Diary. Each version here has a matching [release](https://github.com/KebalBhandari/flow_diary/releases).

## Unreleased

### Added
- Import from Cashew, Money Manager (Realbyte) and Ivy Wallet backups, and from CSV files made by Wallet by BudgetBakers, Spendee, Monefy, 1Money, Cashew and Ivy Wallet.
- Pick the app you are moving from, with steps for getting the file out of it.
- Scan icon in Add transaction: fill in a transaction from a photo, screenshot or PDF of a payment receipt (eSewa, Khalti, Rastriya Banijya Bank). It is read on the phone. Android only.
- Export transactions as PDF or CSV from the Activity screen, using the filter you have applied.
- Search the apps you can import from.
- Copy the Buy me a coffee and source code links from About.

### Changed
- Export and backup is now two pages: Import and export, and Backup and recovery. Each has its own history.
- The More menu has new groups to match.

### Fixed
- Categories no longer show as empty right after first setup.

## 6.2.0

PDF and CSV exports in one place, importing from Bluecoins, and credit cards tracked as money you owe.

### Added
- An Export page for every PDF and CSV file.
- Export transactions as a PDF or CSV, filtered by type and dates.
- Import accounts and transactions from a Bluecoins backup (`.fydb`).

### Changed
- Credit cards are money you owe: a new card asks what you owe, and that amount is taken off the total balance.
- What you owe on a card can be corrected by editing the account.
- The balance trend can go below zero.

## 6.1.1

The first open source release, under GPL-3.0 with an additional permission for Google libraries.

**Get the app:** [Google Play](https://play.google.com/store/apps/details?id=np.com.kebalbhandari.mywallet), for Android 7.0 and newer. This release contains the source code only.

### What the app does
- Records income, expenses and transfers across accounts in different currencies, with receipt photos and templates.
- Plans weekly, monthly and yearly budgets, and one-time or repeating payments with reminders.
- Shows spending by category, account, weekday and time of day, and saves the report as a PDF.
- Keeps records in an AES-256 encrypted database on the phone, with a PIN, fingerprint or face lock.
- Makes full backups, optionally locked with a password, by hand or automatically.
- Imports and exports CSV files for Excel, Google Sheets or Numbers.
- Adds Balance and Quick add widgets to the home screen.

### Changed for this release
- The source code is public and licensed under GPL-3.0.
- The terms of use describe the open source license.
- About has a link to the source code.
