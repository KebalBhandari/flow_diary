# Changelog

Notable changes to Flow Diary. Each version here has a matching [release](https://github.com/KebalBhandari/flow_diary/releases).

## 6.3.0

A balance sheet, a Home you can arrange, imports from more apps, receipt scanning, and many fixes.

### Added
- Import from Cashew, Money Manager (Realbyte) and Ivy Wallet backups, and from CSV files made by Wallet by BudgetBakers, Spendee, Monefy, 1Money, Cashew and Ivy Wallet.
- Pick the app you are moving from, with steps for getting the file out of it.
- Scan icon in Add transaction: fill in a transaction from a photo, screenshot or PDF of a payment receipt (eSewa, Khalti, Rastriya Banijya Bank). It is read on the phone. Android only.
- Export transactions as PDF or CSV from the Activity screen, using the filter you have applied.
- Search the apps you can import from.
- Copy the Buy me a coffee and source code links from About.
- Choose what Home shows below the main card and shortcuts, and drag to reorder it, from Settings.
- Choose up to 8 shortcuts for Home and their order, from Settings.
- Credit limit and statement day for credit cards, with a usage bar on Home and on the card's page.
- Balance sheet: net worth, assets and liabilities for any dates, with charts of what you have, what you owe, and money in and out. Each account and budget is compared with the period before.
- Net worth and last 7 days charts on Home.
- Net worth chart shows days, weeks or months to suit your records, with the change and a labelled scale.
- Restoring a backup asks for your PIN when app lock is on.
- Deleting an account or erasing all data asks for your PIN or biometrics when app lock is on.
- Add a category while picking one for a transaction, template or planned payment.

### Changed
- Export and backup is now two pages: Import and export, and Backup and recovery. Each has its own history.
- The More menu has new groups to match.
- Notification settings have their own page, under App in the More menu.
- Home greets you by name.
- A category or subcategory can no longer have the same name as another of its type.
- Subcategories are shown under their main category, joined by a line, in the category list and when you pick one.
- Choosing a main category for a budget also chooses its subcategories. Untick any you want to leave out.
- Android release builds are now fully optimized, for a faster and smaller app.
- Accounts are a compact list. Home shows three: starred ones first, then the ones used most.
- Templates are grouped into expenses and income. Tap one to use it; edit and delete are in its menu.
- Amounts of a million or more are short, like 1.2556M or 5.00B. Turn it off with Short amounts in Settings.
- The main cards on Home and Accounts no longer show the number of accounts.
- Income, expenses and the number of transactions sit below an account's card instead of inside it.

### Fixed
- Categories no longer show as empty right after first setup.
- The icon picked for a category is now always saved, and editing a category or giving it a parent works.
- The icon grid fits the screen, and the first tap after a search selects the icon or category.
- The category picker for budgets no longer turns white while closing.
- Home and Activity update right away after an account is deleted.
- Templates keep the account, amount and note you enter, can be edited again, and fill them in when used.
- No empty gap above the buttons on Add transaction.
- Home fits small screens and large text without overlapping or tiny amounts.
- Budgets, the balance trend and an account's page count every transaction, not just the latest 50.
- Weekly, monthly and yearly budgets start again each period, and weeks start on Monday. A budget's page updates after you edit it.
- Saving a transaction or account goes back to Home, so Back no longer reopens the form.
- Transfers keep the time you pick, use an exact rate for currencies like NPR and IDR, and get a new rate when you change an account.
- Editing a transfer changes its amount on Home and Activity too.
- Income, Expense and Transfer can be switched after opening Add transaction from the widget.
- A planned payment whose account was deleted can be edited again, and a deleted one leaves Home and its reminders.
- Analytics no longer closes the app when a deleted transaction shortens the chart you tapped.
- Home follows a change of main currency right away.
- The balance trend puts each change on the right day in every time zone.
- Hide amounts also covers Home alerts, account pages, Activity and budgets.
- Turning on fingerprint or face unlock asks for your PIN.
- Transactions of a deleted category show as Uncategorized.
- Erasing all data also clears backup history, favorite currencies and notification choices.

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
