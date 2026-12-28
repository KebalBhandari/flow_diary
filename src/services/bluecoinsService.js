import * as SQLite from "expo-sqlite";
import { File, FileMode } from "expo-file-system";
import { BLUECOINS_REQUIRED, BLUECOINS_TABLES, readBluecoins } from "../utils/bluecoins";

const SQLITE_HEADER = "SQLite format 3\0";
const MAX_ROWS = 50001;

export const isSQLiteFile = (file) => {
  if (file.size < SQLITE_HEADER.length) return false;
  const handle = file.open(FileMode.ReadOnly);
  try {
    return String.fromCharCode(...handle.readBytesSync(SQLITE_HEADER.length)) === SQLITE_HEADER;
  } finally {
    handle.close();
  }
};

const readTables = async (db) => {
  // The file comes from outside the app: nothing in its schema may run code or write.
  await db.execAsync("PRAGMA trusted_schema = OFF; PRAGMA query_only = ON;");
  const present = new Set((await db.getAllAsync("SELECT name FROM sqlite_master WHERE type = 'table'")).map((r) => r.name));
  if (BLUECOINS_REQUIRED.some((name) => !present.has(name))) return null;
  const tables = {};
  for (const name of BLUECOINS_TABLES) {
    tables[name] = present.has(name) ? await db.getAllAsync(`SELECT * FROM ${name} LIMIT ${MAX_ROWS}`) : [];
  }
  return tables;
};

export const readBluecoinsFile = async (file) => {
  const directory = file.parentDirectory.uri.replace(/^file:\/\//, "");
  let db;
  let tables;
  try {
    db = await SQLite.openDatabaseAsync(file.name, { useNewConnection: true }, directory);
    tables = await readTables(db);
  } catch {
    throw new Error("This backup is damaged and cannot be read. Make a new local backup in Bluecoins and choose that file.");
  } finally {
    await db?.closeAsync().catch(() => {});
    for (const suffix of ["-wal", "-shm", "-journal"]) {
      const extra = new File(`${file.uri}${suffix}`);
      if (extra.exists) extra.delete();
    }
  }
  if (!tables) throw new Error("This database is not a Bluecoins backup.");
  return readBluecoins(tables);
};
