import * as Crypto from "expo-crypto";
import { getInitializedDB } from "./db";
import { ACTIVITY_FILTERS } from "../utils/activity";

// Events are written one after another. Side by side, two could both look for an earlier one to
// replace, find nothing, and leave the same line twice.
let queue = Promise.resolve();

export const logActivity = (event) => (queue = queue.then(() => write(event)));

const write = async ({ kind, action = "other", title, detail, amount, currency, symbol, refId, merge }) => {
  try {
    const db = await getInitializedDB();
    const now = new Date();
    if (merge) {
      await db.runAsync("DELETE FROM activity WHERE kind = ? AND title = ? AND at > ?", [
        kind,
        title,
        new Date(now.getTime() - 2 * 60 * 1000).toISOString(),
      ]);
    }
    await db.runAsync(
      "INSERT INTO activity (id, at, kind, action, title, detail, amount, currency, symbol, refId) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [Crypto.randomUUID(), now.toISOString(), kind, action, title, detail || null, amount ?? null, currency || null, symbol || null, refId || null],
    );
  } catch (error) {
    console.warn("History was not updated:", error?.message);
  }
};

const matching = ({ filter = "all", search = "", startDate, endDate }) => {
  const where = [];
  const params = [];
  const kinds = ACTIVITY_FILTERS.find((f) => f.key === filter)?.kinds;
  if (kinds) {
    where.push(`kind IN (${kinds.map(() => "?").join(", ")})`);
    params.push(...kinds);
  }
  if (startDate && endDate) {
    where.push("at >= ? AND at <= ?");
    params.push(startDate, endDate);
  }
  const words = search.trim();
  if (words) {
    where.push("(title LIKE ? ESCAPE '\\' OR detail LIKE ? ESCAPE '\\')");
    const like = `%${words.replace(/[\\%_]/g, "\\$&")}%`;
    params.push(like, like);
  }
  return { clause: where.length ? `WHERE ${where.join(" AND ")}` : "", params };
};

export const getActivityPage = async ({ page = 1, pageSize = 20, ...options }) => {
  const db = await getInitializedDB();
  const { clause, params } = matching(options);
  const total = (await db.getFirstAsync(`SELECT COUNT(*) AS n FROM activity ${clause}`, params))?.n || 0;
  const rows = await db.getAllAsync(
    `SELECT *, CASE kind
       WHEN 'transaction' THEN EXISTS (SELECT 1 FROM transactions t WHERE t.id = activity.refId)
       WHEN 'account' THEN EXISTS (SELECT 1 FROM accounts a WHERE a.id = activity.refId)
       WHEN 'planned' THEN EXISTS (SELECT 1 FROM planned_payments p WHERE p.id = activity.refId)
       ELSE 0 END AS found
     FROM activity ${clause} ORDER BY at DESC, id DESC LIMIT ? OFFSET ?`,
    [...params, pageSize, (page - 1) * pageSize],
  );
  return { rows, total };
};

export const getActivityIds = async (options) => {
  const db = await getInitializedDB();
  const { clause, params } = matching(options);
  return (await db.getAllAsync(`SELECT id FROM activity ${clause}`, params)).map((row) => row.id);
};

export const deleteActivity = async (ids) => {
  const db = await getInitializedDB();
  for (let i = 0; i < ids.length; i += 500) {
    const group = ids.slice(i, i + 500);
    await db.runAsync(`DELETE FROM activity WHERE id IN (${group.map(() => "?").join(", ")})`, group);
  }
};

export const clearActivity = async () => {
  const db = await getInitializedDB();
  await db.runAsync("DELETE FROM activity");
};
