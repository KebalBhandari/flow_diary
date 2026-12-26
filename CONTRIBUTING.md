# Contributing to Flow Diary

Bug reports, ideas and pull requests are welcome.

## Reporting a bug or suggesting a feature
Open an [issue](https://github.com/KebalBhandari/flow_diary/issues/new/choose) and fill in the form. Search first, in case it is already reported. Security problems go through [SECURITY.md](SECURITY.md) instead.

Hide real names and amounts in screenshots. Never attach a backup, CSV or PDF with your own records.

## Changing the code
1. For a larger change, open an issue first so the approach can be agreed.
2. Fork the repository and create a branch from `main`.
3. Set up the project as described under [Getting started](README.md#getting-started).
4. Keep each pull request to one change, and follow the style of the code around it.
5. Check that the app still bundles: `npx expo export --platform android`. CI runs the same check.
6. Try the change on a phone or emulator, in the light and dark themes if it is visible.

## Things to keep in mind
- **Privacy comes first.** Changes that add accounts, analytics, ads or new network requests do not fit this app.
- **Existing data must survive.** A change to the database or the backup format has to keep opening older databases and backups.
- **Never commit** signing keys, `credentials.json` or `.env` files.

## License
Contributions are accepted under the project's license: [GPL-3.0](LICENSE) with its [additional permission](LICENSE-EXCEPTION.md).
