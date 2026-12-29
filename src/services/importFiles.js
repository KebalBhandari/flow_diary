import * as SQLite from "expo-sqlite";
import * as Crypto from "expo-crypto";
import { File, FileMode, Paths } from "expo-file-system";
import { unpack } from "../utils/archive";
import { decodeText, kindOf } from "../utils/fileKind";
import { readCsv } from "../utils/csvFormat";
import { BLUECOINS_REQUIRED, BLUECOINS_TABLES, readBluecoins } from "../utils/bluecoins";
import { CASHEW_TABLES, readCashew, readCashewCsv } from "../utils/cashew";
import { MONEY_MANAGER_REQUIRED, MONEY_MANAGER_TABLES, readMoneyManager } from "../utils/moneyManager";
import { readIvyBackup, readIvyCsv } from "../utils/ivyWallet";
import { readMonefyCsv, readOneMoneyCsv, readSpendeeCsv, readWalletCsv } from "../utils/appCsv";
import { importSource } from "../utils/importSources";

const MB = 1024 * 1024;
const MAX_CSV_BYTES = 10 * MB;
const MAX_BACKUP_BYTES = 50 * MB;
const MAX_ROWS = 50001;
const HEAD_BYTES = 64;

const DATABASES = {
  cashew: { tables: CASHEW_TABLES, required: CASHEW_TABLES, read: readCashew },
  bluecoins: { tables: BLUECOINS_TABLES, required: BLUECOINS_REQUIRED, read: readBluecoins },
  "money-manager": { tables: MONEY_MANAGER_TABLES, required: MONEY_MANAGER_REQUIRED, read: readMoneyManager },
};

// Readers by source and file kind.
const READERS = {
  csv: { text: readCsv },
  cashew: { database: DATABASES.cashew, text: readCashewCsv },
  bluecoins: { database: DATABASES.bluecoins },
  "money-manager": { database: DATABASES["money-manager"], archive: "database" },
  "ivy-wallet": { json: readIvyBackup, text: readIvyCsv, archive: "json" },
  wallet: { text: readWalletCsv },
  spendee: { text: readSpendeeCsv },
  monefy: { text: readMonefyCsv },
  "1money": { text: readOneMoneyCsv },
};

export const headOf = (file) => {
  const handle = file.open(FileMode.ReadOnly);
  try {
    return handle.readBytesSync(Math.min(HEAD_BYTES, file.size));
  } finally {
    handle.close();
  }
};

const readTables = async (db, wanted) => {
  // Untrusted file: no code, no writes.
  await db.execAsync("PRAGMA trusted_schema = OFF; PRAGMA query_only = ON;");
  const found = await db.getAllAsync("SELECT name FROM sqlite_master WHERE type = 'table' AND sql NOT LIKE 'CREATE VIRTUAL%'");
  const present = new Set(found.map((r) => String(r.name).toLowerCase()));
  const has = (name) => present.has(name.toLowerCase());
  if (!wanted?.required.every(has)) {
    return { other: Object.keys(DATABASES).find((id) => DATABASES[id].required.every(has)) || null };
  }
  const tables = {};
  for (const name of wanted.tables) {
    tables[name] = has(name) ? await db.getAllAsync(`SELECT * FROM ${name} LIMIT ${MAX_ROWS}`) : [];
  }
  return { tables };
};

const readDatabase = async (file, wanted, name) => {
  const directory = file.parentDirectory.uri.replace(/^file:\/\//, "");
  let db;
  let result;
  try {
    db = await SQLite.openDatabaseAsync(file.name, { useNewConnection: true }, directory);
    result = await readTables(db, wanted);
  } catch {
    throw new Error(`This backup is damaged and cannot be read. Make a new one in ${name} and choose that file.`);
  } finally {
    await db?.closeAsync().catch(() => {});
    for (const suffix of ["-wal", "-shm", "-journal"]) {
      const extra = new File(`${file.uri}${suffix}`);
      if (extra.exists) extra.delete();
    }
  }
  if (result.other) {
    const other = importSource(result.other).name;
    throw new Error(`This is a backup from ${other}. Go back and choose ${other}.`);
  }
  if (!result.tables) throw new Error(`This database is not a ${name} backup.`);
  return wanted.read(result.tables);
};

const readArchive = async (file, reader, source) => {
  const entries = unpack(await file.bytes());
  const found = entries.find((bytes) => kindOf(bytes) === reader.archive);
  if (!found) throw new Error(`No ${source.name} backup was found inside this file.`);
  if (reader.archive === "json") return reader.json(decodeText(found));

  const inner = new File(Paths.cache, `import-${Crypto.randomUUID()}`);
  try {
    inner.create();
    await inner.write(found);
    return await readDatabase(inner, reader.database, source.name);
  } finally {
    if (inner.exists) inner.delete();
  }
};

export const readImportFile = async (file, sourceId) => {
  const source = importSource(sourceId);
  const reader = READERS[source.id];
  if (!file.size) throw new Error("This file is empty.");
  const kind = kindOf(headOf(file));
  if (file.size > MAX_BACKUP_BYTES) throw new Error("This file is larger than 50 MB, which is too large to import.");
  if (kind === "text" && file.size > MAX_CSV_BYTES) throw new Error("This file is larger than 10 MB. Split it into smaller files.");

  if (kind === "database") return readDatabase(file, reader.database, source.name);
  if (!reader[kind]) {
    if (kind === "archive") throw new Error(`This is an Excel workbook or a zipped file. ${source.name} is read from these files: ${source.files}.`);
    throw new Error(`This kind of file cannot be read here. ${source.name} is read from these files: ${source.files}.`);
  }
  if (kind === "archive") return readArchive(file, reader, source);
  return reader[kind](decodeText(await file.bytes()));
};
