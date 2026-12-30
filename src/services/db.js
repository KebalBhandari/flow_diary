import * as SQLite from "expo-sqlite";
import * as SecureStore from "expo-secure-store";
import * as Crypto from "expo-crypto";

// Everything lives in one SQLCipher-encrypted file. The 256-bit key is generated on first
// launch and kept in the Android Keystore / iOS Keychain, never in JS storage or backups.
export const LOCAL_USER_ID = "local";

const DB_NAME = "flowdiary-secure.db";
const LEGACY_DB_NAME = "flowdiary.db";
const KEY_NAME = "flowdiary.db.key";
const SECURE_OPTS = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };

const TABLES = ["accounts", "transactions", "categories", "templates", "budgets", "planned_payments"];

let dbInstance = null;
let openPromise = null;
let isInitialized = false;

const toHex = (bytes) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");

const getOrCreateKey = async () => {
  let key = await SecureStore.getItemAsync(KEY_NAME, SECURE_OPTS);
  if (!key) {
    key = toHex(await Crypto.getRandomBytesAsync(32));
    await SecureStore.setItemAsync(KEY_NAME, key, SECURE_OPTS);
  }
  return key;
};

const dbDirectory = () => (SQLite.defaultDatabaseDirectory || "").replace(/^file:\/\//, "");

const migrateLegacyDatabase = async (hexKey) => {
  let legacy;
  try {
    legacy = await SQLite.openDatabaseAsync(LEGACY_DB_NAME);
    const tables = await legacy.getAllAsync(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'",
    );
    if (tables.length > 0) {
      const target = `${dbDirectory()}/${DB_NAME}`.replace(/'/g, "''");
      await legacy.execAsync(`ATTACH DATABASE '${target}' AS encrypted KEY "x'${hexKey}'";`);
      await legacy.execAsync("SELECT sqlcipher_export('encrypted');");
      await legacy.execAsync("DETACH DATABASE encrypted;");
    }
    await legacy.closeAsync();
    legacy = null;
    await SQLite.deleteDatabaseAsync(LEGACY_DB_NAME);
  } catch (error) {
    console.warn("Legacy database migration skipped:", error?.message);
    try {
      await legacy?.closeAsync();
    } catch {}
  }
};

let encrypted = false;
export const isDatabaseEncrypted = () => encrypted;

const hasSQLCipher = async () => {
  let probe;
  try {
    probe = await SQLite.openDatabaseAsync(":memory:");
    const row = await probe.getFirstAsync("PRAGMA cipher_version");
    return !!row && !!Object.values(row)[0];
  } catch {
    return false;
  } finally {
    try {
      await probe?.closeAsync();
    } catch {}
  }
};

const openEncrypted = async () => {
  if (!(await hasSQLCipher())) {
    // Without SQLCipher, PRAGMA key would be ignored and an unencrypted "secure" file created.
    // Keep using the existing plain database; it is migrated once the encrypted build is installed.
    console.warn("SQLCipher is not in this build: the database is not encrypted until the app is rebuilt");
    encrypted = false;
    return SQLite.openDatabaseAsync(LEGACY_DB_NAME);
  }

  const hexKey = await getOrCreateKey();
  await migrateLegacyDatabase(hexKey);

  const db = await SQLite.openDatabaseAsync(DB_NAME);
  await db.execAsync(`PRAGMA key = "x'${hexKey}'";`);
  // Fails here if the key is wrong or SQLCipher is not compiled in.
  await db.getFirstAsync("SELECT count(*) AS n FROM sqlite_master");
  await db.execAsync("PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;");
  encrypted = true;
  return db;
};

export const getDB = async () => {
  if (dbInstance) return dbInstance;
  if (!openPromise) {
    openPromise = openEncrypted()
      .then((db) => {
        dbInstance = db;
        return db;
      })
      .finally(() => {
        openPromise = null;
      });
  }
  return openPromise;
};

const runInit = async (db) => {
  if (isInitialized) return;

  try {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS accounts (
        id TEXT PRIMARY KEY NOT NULL,
        userId TEXT NOT NULL,
        name TEXT NOT NULL,
        currency TEXT NOT NULL,
        symbol TEXT,
        currentBalance REAL DEFAULT 0,
        description TEXT,
        icon TEXT,
        color TEXT,
        type TEXT,
        createdAt TEXT,
        updatedAt TEXT,
        active INTEGER DEFAULT 1
      );
    `);

    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS transactions (
        id TEXT PRIMARY KEY NOT NULL,
        userId TEXT NOT NULL,
        accountId TEXT NOT NULL,
        toAccountId TEXT,
        type TEXT NOT NULL,
        amount REAL NOT NULL,
        fromAmount REAL,
        toAmount REAL,
        convertedAmount REAL,
        description TEXT,
        category TEXT,
        date TEXT NOT NULL,
        createdAt TEXT,
        updatedAt TEXT,
        active INTEGER DEFAULT 1,
        receiptImage TEXT,
        exchangeRate REAL,
        toCurrency TEXT,
        toSymbol TEXT,
        accountName TEXT,
        toAccountName TEXT,
        currency TEXT,
        symbol TEXT,
        balanceAfter REAL
      );
    `);

    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS categories (
        id TEXT PRIMARY KEY NOT NULL,
        userId TEXT NOT NULL,
        name TEXT NOT NULL,
        type TEXT NOT NULL,
        icon TEXT,
        color TEXT,
        isDefault INTEGER DEFAULT 0,
        defaultKey TEXT,
        createdAt TEXT,
        updatedAt TEXT,
        "order" INTEGER DEFAULT 0
      );
    `);

    try {
      await db.runAsync(`ALTER TABLE categories ADD COLUMN defaultKey TEXT`);
    } catch (e) {
    }

    try {
      await db.runAsync(`ALTER TABLE transactions ADD COLUMN categoryName TEXT`);
    } catch (e) {
    }

    try {
      await db.runAsync(`ALTER TABLE transactions ADD COLUMN reference TEXT`);
    } catch (e) {
    }

    try {
      await db.runAsync(`ALTER TABLE accounts ADD COLUMN favorite INTEGER DEFAULT 0`);
    } catch (e) {
    }

    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS templates (
        id TEXT PRIMARY KEY NOT NULL,
        userId TEXT NOT NULL,
        name TEXT NOT NULL,
        type TEXT NOT NULL,
        amount REAL,
        description TEXT,
        category TEXT,
        accountId TEXT,
        usageCount INTEGER DEFAULT 0,
        lastUsed TEXT,
        createdAt TEXT,
        updatedAt TEXT
      );
    `);

    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS budgets (
        id TEXT PRIMARY KEY NOT NULL,
        userId TEXT NOT NULL,
        name TEXT,
        categories TEXT,
        currency TEXT NOT NULL,
        allocatedAmount REAL DEFAULT 0,
        spentAmount REAL DEFAULT 0,
        period TEXT DEFAULT 'MONTHLY',
        accountIds TEXT,
        enableOverspendAlert INTEGER DEFAULT 1,
        enable75PercentAlert INTEGER DEFAULT 1,
        periodStart TEXT,
        periodEnd TEXT,
        createdAt TEXT,
        updatedAt TEXT,
        active INTEGER DEFAULT 1
      );
    `);

    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS planned_payments (
        id TEXT PRIMARY KEY NOT NULL,
        userId TEXT NOT NULL,
        name TEXT NOT NULL,
        amount REAL NOT NULL,
        type TEXT NOT NULL,
        category TEXT,
        accountId TEXT,
        currency TEXT,
        symbol TEXT,
        date TEXT NOT NULL,
        endDate TEXT,
        paymentType TEXT DEFAULT 'One-time',
        frequencyUnit TEXT,
        frequencyValue INTEGER,
        description TEXT,
        showInDashboard INTEGER DEFAULT 1,
        createdAt TEXT,
        updatedAt TEXT
      );
    `);

    for (const [table, column] of [
      ["planned_payments", "autoRecord INTEGER DEFAULT 0"],
      ["planned_payments", "active INTEGER DEFAULT 1"],
      ["transactions", "plannedPaymentId TEXT"],
      ["accounts", "creditLimit REAL"],
      ["accounts", "statementDay INTEGER"],
      ["categories", "parentId TEXT"],
    ]) {
      try {
        await db.runAsync(`ALTER TABLE ${table} ADD COLUMN ${column}`);
      } catch (e) {
      }
    }

    await db.runAsync("UPDATE transactions SET amount = fromAmount WHERE type = 'transfer' AND fromAmount > 0 AND amount != fromAmount");

    for (const table of TABLES) {
      await db.runAsync(`UPDATE ${table} SET userId = ? WHERE userId IS NULL OR userId != ?`, [
        LOCAL_USER_ID,
        LOCAL_USER_ID,
      ]);
    }

    try {
      await setUpActivity(db);
    } catch (error) {
      console.warn("History could not be set up:", error?.message);
    }

    isInitialized = true;
  } catch (error) {
    console.error("Error initializing database:", error);
    throw error;
  }
};

export const getInitializedDB = async () => {
  const db = await getDB();
  await runInit(db);
  return db;
};

export const initDB = async () => {
  const db = await getDB();
  await runInit(db);
};

const MAX_ACTIVITY = 10000;

// The history of what was done in the app (see activityService). Kept out of TABLES, so backups do
// not hold it and restoring one does not replace it.
const setUpActivity = async (db) => {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS activity (
      id TEXT PRIMARY KEY NOT NULL,
      at TEXT NOT NULL,
      kind TEXT NOT NULL,
      action TEXT NOT NULL,
      title TEXT NOT NULL,
      detail TEXT,
      amount REAL,
      currency TEXT,
      symbol TEXT,
      refId TEXT
    );
    CREATE INDEX IF NOT EXISTS activity_at ON activity (at);
  `);

  const version = (await db.getFirstAsync("PRAGMA user_version"))?.user_version || 0;
  if (version < 1) {
    const single = (table) =>
      `createdAt LIKE '____-__-__T%Z' AND createdAt IN (SELECT createdAt FROM ${table} GROUP BY createdAt HAVING COUNT(*) = 1)`;
    const add = "INSERT OR IGNORE INTO activity (id, at, kind, action, title, detail, amount, currency, symbol, refId)";
    await db.execAsync(`
      ${add} SELECT 'transaction-' || id, createdAt, 'transaction', 'add',
        CASE type WHEN 'income' THEN 'Income added' WHEN 'transfer' THEN 'Transfer made' ELSE 'Expense added' END,
        NULLIF(TRIM(COALESCE(description, '') || ' · ' || COALESCE(accountName, ''), ' ·'), ''), amount, currency, symbol, id
        FROM transactions WHERE ${single("transactions")};
      ${add} SELECT 'account-' || id, createdAt, 'account', 'add', 'Account created', name, NULL, currency, symbol, id
        FROM accounts WHERE ${single("accounts")};
      ${add} SELECT 'budget-' || id, createdAt, 'budget', 'add', 'Budget created', name, allocatedAmount, currency, NULL, id
        FROM budgets WHERE ${single("budgets")};
      ${add} SELECT 'planned-' || id, createdAt, 'planned', 'add', 'Planned payment added', name, amount, currency, symbol, id
        FROM planned_payments WHERE ${single("planned_payments")};
      ${add} SELECT 'template-' || id, createdAt, 'template', 'add', 'Template created', name, NULL, NULL, NULL, id
        FROM templates WHERE ${single("templates")};
      ${add} SELECT 'category-' || id, createdAt, 'category', 'add', 'Category created', name, NULL, NULL, NULL, id
        FROM categories WHERE COALESCE(isDefault, 0) = 0 AND ${single("categories")};
      PRAGMA user_version = 1;
    `);
  }

  await db.runAsync("DELETE FROM activity WHERE at < (SELECT at FROM activity ORDER BY at DESC LIMIT 1 OFFSET ?)", [MAX_ACTIVITY]);
};

const insertRows = async (db, table, rows) => {
  if (!rows.length) return;
  const columns = (await db.getAllAsync(`PRAGMA table_info(${table})`)).map((c) => c.name);
  for (const row of rows) {
    const cols = columns.filter((c) => c === "userId" || row[c] !== undefined);
    const values = cols.map((c) => {
      if (c === "userId") return LOCAL_USER_ID;
      const v = row[c];
      if (v === null || typeof v === "number" || typeof v === "string") return v;
      if (typeof v === "boolean") return v ? 1 : 0;
      return JSON.stringify(v);
    });
    await db.runAsync(
      `INSERT INTO ${table} (${cols.map((c) => `"${c}"`).join(", ")}) VALUES (${cols.map(() => "?").join(", ")})`,
      values,
    );
  }
};

// Both writers below use this connection's own transaction. withExclusiveTransactionAsync opens a
// second connection, which is never given the encryption key and so cannot read the file.

export const replaceAllData = async (data) => {
  const db = await getInitializedDB();
  await db.withTransactionAsync(async () => {
    for (const table of TABLES) {
      await db.runAsync(`DELETE FROM ${table}`);
      await insertRows(db, table, Array.isArray(data?.[table]) ? data[table] : []);
    }
  });
};

export const importRecords = async ({ accounts, categories, transactions, balances }) => {
  const db = await getInitializedDB();
  await db.withTransactionAsync(async () => {
    await insertRows(db, "accounts", accounts);
    await insertRows(db, "categories", categories);
    await insertRows(db, "transactions", transactions);
    for (const b of balances) {
      await db.runAsync("UPDATE accounts SET currentBalance = ?, updatedAt = ? WHERE id = ?", [b.to, new Date().toISOString(), b.id]);
    }
  });
};

export const readAllData = async () => {
  const db = await getInitializedDB();
  const out = {};
  for (const table of TABLES) {
    out[table] = await db.getAllAsync(`SELECT * FROM ${table}`);
  }
  return out;
};

export const eraseDatabase = async () => {
  try {
    await dbInstance?.closeAsync();
  } catch {}
  dbInstance = null;
  isInitialized = false;
  for (const name of [DB_NAME, LEGACY_DB_NAME]) {
    try {
      await SQLite.deleteDatabaseAsync(name);
    } catch {}
  }
  await SecureStore.deleteItemAsync(KEY_NAME, SECURE_OPTS);
};

export const getStorageStats = async () => {
  const db = await getInitializedDB();
  const counts = {};
  for (const table of TABLES) {
    const row = await db.getFirstAsync(`SELECT COUNT(*) AS n FROM ${table}`);
    counts[table] = row?.n || 0;
  }
  const receipts = await db.getFirstAsync(
    "SELECT COUNT(*) AS n, COALESCE(SUM(LENGTH(receiptImage)), 0) AS bytes FROM transactions WHERE receiptImage IS NOT NULL AND receiptImage != ''",
  );
  return {
    counts,
    receiptCount: receipts?.n || 0,
    receiptBytes: receipts?.bytes || 0,
    dbDirectory: dbDirectory(),
    dbName: DB_NAME,
  };
};
