import * as Crypto from "expo-crypto";
import { getInitializedDB } from "./db.js";
import { transactionRef } from "../utils/transactionRef";
import { logActivity } from "./activityService";
import { describeChanges } from "../utils/activity";

const ACCOUNT_FIELDS = {
    name: "name", currentBalance: "balance", currency: "currency", type: "type", icon: "icon", color: "colour", description: "note", favorite: "favourite",
    creditLimit: "credit limit", statementDay: "statement day",
};
const TRANSACTION_FIELDS = {
    type: "type", amount: "amount", fromAmount: "amount", toAmount: "amount", category: "category", description: "description",
    date: "date", accountId: "account", toAccountId: "destination account", receiptImage: "receipt",
};
const BUDGET_FIELDS = {
    name: "name", allocatedAmount: "amount", currency: "currency", categories: "categories", accountIds: "accounts", period: "period",
    enableOverspendAlert: "alerts", enable75PercentAlert: "alerts",
};
const PLANNED_FIELDS = {
    name: "name", amount: "amount", type: "type", category: "category", accountId: "account", date: "date", endDate: "end date",
    paymentType: "repeat", frequencyUnit: "repeat", frequencyValue: "repeat", description: "note", showInDashboard: "Home display", autoRecord: "auto record",
};
const CATEGORY_FIELDS = { name: "name", icon: "icon", color: "colour", type: "type", parentId: "parent" };
const TEMPLATE_FIELDS = { name: "name", amount: "amount", type: "type", category: "category", accountId: "account", description: "description" };

const joined = (...parts) => parts.filter(Boolean).join(" · ");
const TX_ADDED = { income: "Income added", expense: "Expense added", transfer: "Transfer made" };
const TX_NAME = { income: "Income", expense: "Expense", transfer: "Transfer" };

const logTransaction = (tx, action, title, change) =>
    logActivity({
        kind: "transaction", action, title, detail: joined(tx.description, tx.accountName, change),
        amount: tx.amount || tx.fromAmount, currency: tx.currency, symbol: tx.symbol, refId: tx.id,
    });
const logEdit = (kind, title, before, updates, fields, extra = {}) => {
    const change = before && describeChanges(before, updates, fields);
    if (!change) return null;
    return logActivity({ kind, action: "edit", title, detail: joined(updates.name || before.name, change), refId: before.id, ...extra });
};
const rowById = (db, table, id) => db.getFirstAsync(`SELECT * FROM ${table} WHERE id = ?`, [id]);

const generateId = () => {
    return Crypto.randomUUID();
};

export const localGetAccounts = async (userId, pin) => {
    const db = await getInitializedDB();
    const result = await db.getAllAsync(
        "SELECT * FROM accounts WHERE userId = ? ORDER BY createdAt DESC",
        [userId]
    );
    return result.map(row => ({
        ...row,
        active: !!row.active,
        favorite: !!row.favorite
    }));
};

export const localCreateAccount = async (userId, accountData, pin) => {
    const db = await getInitializedDB();

    if (accountData.name) {
        const existing = await db.getFirstAsync(
            "SELECT * FROM accounts WHERE userId = ? AND LOWER(name) = LOWER(?)",
            [userId, accountData.name.trim()]
        );
        if (existing) {
            const error = new Error(`An account with the name "${accountData.name}" already exists. Please choose a different name.`);
            error.code = "duplicate-name";
            throw error;
        }
    }

    const newAccount = {
        id: generateId(),
        ...accountData,
        userId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        active: 1,
        currentBalance: accountData.currentBalance || 0
    };

    await db.runAsync(
        `INSERT INTO accounts (id, userId, name, currency, symbol, currentBalance, description, icon, color, type, createdAt, updatedAt, active, creditLimit, statementDay)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            newAccount.id,
            newAccount.userId,
            newAccount.name,
            newAccount.currency,
            newAccount.symbol,
            newAccount.currentBalance,
            newAccount.description,
            newAccount.icon,
            newAccount.color,
            newAccount.type,
            newAccount.createdAt,
            newAccount.updatedAt,
            newAccount.active,
            newAccount.creditLimit ?? null,
            newAccount.statementDay ?? null
        ]
    );

    await logActivity({ kind: "account", action: "add", title: "Account created", detail: newAccount.name, amount: newAccount.currentBalance, currency: newAccount.currency, symbol: newAccount.symbol, refId: newAccount.id });

    return { ...newAccount, active: true };
};

export const localUpdateAccount = async (accountId, updates, pin) => {
    const db = await getInitializedDB();

    const fields = [];
    const values = [];

    const actualUpdates = { ...updates, updatedAt: new Date().toISOString() };

    Object.keys(actualUpdates).forEach(key => {
        if (key !== 'id') {
            fields.push(`${key} = ?`);
            const v = actualUpdates[key];
            values.push(typeof v === "boolean" ? (v ? 1 : 0) : v);
        }
    });

    if (fields.length === 0) return localGetAccount(accountId, pin);

    values.push(accountId);

    const before = await rowById(db, "accounts", accountId);
    await db.runAsync(
        `UPDATE accounts SET ${fields.join(", ")} WHERE id = ?`,
        values
    );
    await logEdit("account", "Account updated", before, updates, ACCOUNT_FIELDS);

    return localGetAccount(accountId, pin);
};

export const localDeleteAccount = async (accountId, userId, pin) => {
    const db = await getInitializedDB();

    try {
        const account = await rowById(db, "accounts", accountId);
        let removed = 0;
        await db.withTransactionAsync(async () => {

            const transactions = await db.getAllAsync(
                "SELECT * FROM transactions WHERE userId = ? AND (accountId = ? OR toAccountId = ?)",
                [userId, accountId, accountId]
            );

            removed = transactions.length;
            for (const t of transactions) {
                if (t.type === 'transfer') {
                    if (t.accountId === accountId) {
                        if (t.toAccountId) {
                            const dest = await db.getFirstAsync("SELECT currentBalance FROM accounts WHERE id = ?", [t.toAccountId]);
                            if (dest) {
                                const amt = t.toAmount || t.convertedAmount || t.amount;
                                await db.runAsync("UPDATE accounts SET currentBalance = ? WHERE id = ?", [dest.currentBalance - amt, t.toAccountId]);
                            }
                        }
                    } else if (t.toAccountId === accountId) {
                        if (t.accountId) {
                            const src = await db.getFirstAsync("SELECT currentBalance FROM accounts WHERE id = ?", [t.accountId]);
                            if (src) {
                                const amt = t.fromAmount || t.amount;
                                await db.runAsync("UPDATE accounts SET currentBalance = ? WHERE id = ?", [src.currentBalance + amt, t.accountId]);
                            }
                        }
                    }
                }
                await db.runAsync("DELETE FROM transactions WHERE id = ?", [t.id]);
            }

            await db.runAsync("DELETE FROM accounts WHERE id = ?", [accountId]);
        });

        await logActivity({
            kind: "account", action: "delete", title: "Account deleted",
            detail: joined(account?.name, removed > 0 && `${removed} ${removed === 1 ? "transaction" : "transactions"} deleted with it`),
            refId: accountId,
        });

        return accountId;
    } catch (e) {
        console.error("Error deleting local account:", e);
        throw e;
    }
};

export const localGetAccount = async (accountId, pin) => {
    const db = await getInitializedDB();
    const account = await db.getFirstAsync("SELECT * FROM accounts WHERE id = ?", [accountId]);
    if (!account) throw new Error("Account not found");
    return { ...account, active: !!account.active, favorite: !!account.favorite };
};

export const localGetTransactions = async (userId, options = {}, pin) => {
    const db = await getInitializedDB();

    const columns = options.light ? "id, type, amount, fromAmount, toAmount, convertedAmount, currency, accountId, toAccountId, category, description, date, active" : "*";
    let query = `SELECT ${columns} FROM transactions WHERE userId = ? AND active = 1`;
    const params = [userId];

    if (options.type) {
        query += " AND type = ?";
        params.push(options.type);
    }
    if (options.category) {
        query += " AND category = ?";
        params.push(options.category);
    }
    if (options.accountId) {
        query += " AND (accountId = ? OR toAccountId = ?)";
        params.push(options.accountId, options.accountId);
    }
    if (options.plannedPaymentId) {
        query += " AND plannedPaymentId = ?";
        params.push(options.plannedPaymentId);
    }
    if (options.startDate && options.endDate) {
        query += " AND date >= ? AND date <= ?";
        params.push(options.startDate, options.endDate);
    }

    const limit = options.limit || 50;

    if (options.startAfter) {
        // Keyset pagination: everything older than the last row of the previous page, same filters.
        query += " AND (date < ? OR (date = ? AND id < ?)) ORDER BY date DESC, id DESC";
        params.push(options.startAfter.date, options.startAfter.date, options.startAfter.id);
    } else {
        const sortBy = ["date", "amount", "createdAt"].includes(options.sortBy) ? options.sortBy : "date";
        const sortOrder = (options.sortOrder || "desc").toUpperCase() === "ASC" ? "ASC" : "DESC";
        query += ` ORDER BY ${sortBy} ${sortOrder}, id ${sortOrder}`;
    }

    query += ` LIMIT ${limit + 1}`;

    const rows = await db.getAllAsync(query, params);
    const hasMore = rows.length > limit;
    const transactions = hasMore ? rows.slice(0, limit) : rows;

    const displayTransactions = transactions.map(t => ({
        ...t,
        active: !!t.active,
        displayAmount: t.amount,
        displayType: t.type,
        isTransfer: t.type === "transfer",
        isSourceAccount: true
    }));

    const lastVisible = hasMore ? displayTransactions[displayTransactions.length - 1] : undefined;

    return {
        transactions: displayTransactions,
        cursor: lastVisible,
        hasMore,
    };
};

export const localTransactionExists = async (transactionId) => {
    const db = await getInitializedDB();
    return !!(await db.getFirstAsync("SELECT 1 AS found FROM transactions WHERE id = ?", [transactionId]));
};

export const localCreateTransaction = async (userId, transactionData, pin) => {
    const db = await getInitializedDB();
    const newId = transactionData.id || generateId();
    let newBalance = 0;
    let reference = null;

    await db.withTransactionAsync(async () => {
        if (transactionData.type === "income") {
            const acc = await db.getFirstAsync("SELECT currentBalance FROM accounts WHERE id = ?", [transactionData.accountId]);
            if (!acc) throw "Account not found";
            newBalance = acc.currentBalance + transactionData.amount;
            await db.runAsync("UPDATE accounts SET currentBalance = ? WHERE id = ?", [newBalance, transactionData.accountId]);
        }
        else if (transactionData.type === "expense") {
            const acc = await db.getFirstAsync("SELECT currentBalance FROM accounts WHERE id = ?", [transactionData.accountId]);
            if (!acc) throw "Account not found";
            newBalance = acc.currentBalance - transactionData.amount;
            await db.runAsync("UPDATE accounts SET currentBalance = ? WHERE id = ?", [newBalance, transactionData.accountId]);
        }
        else if (transactionData.type === "transfer") {
            if (!transactionData.toAccountId) throw "Destination required";
            const src = await db.getFirstAsync("SELECT currentBalance FROM accounts WHERE id = ?", [transactionData.accountId]);
            const dest = await db.getFirstAsync("SELECT currentBalance FROM accounts WHERE id = ?", [transactionData.toAccountId]);
            if (!src || !dest) throw "Account not found";

            const fromAmt = transactionData.fromAmount || transactionData.amount;
            const toAmt = transactionData.toAmount || transactionData.convertedAmount || transactionData.amount;

            const srcBal = src.currentBalance - fromAmt;
            await db.runAsync("UPDATE accounts SET currentBalance = ? WHERE id = ?", [srcBal, transactionData.accountId]);
            newBalance = srcBal;

            const destBal = dest.currentBalance + toAmt;
            await db.runAsync("UPDATE accounts SET currentBalance = ? WHERE id = ?", [destBal, transactionData.toAccountId]);
        }

        const now = new Date().toISOString();

        const v = (val) => val === undefined ? null : val;

        reference =
            transactionData.reference ||
            transactionRef(
                { id: newId, type: transactionData.type, date: transactionData.date || now },
                transactionData.categoryName,
            );

        await db.runAsync(
            `INSERT INTO transactions (
                id, userId, accountId, toAccountId, type, amount, fromAmount, toAmount, convertedAmount,
                description, category, date, createdAt, updatedAt, active, receiptImage, exchangeRate,
                toCurrency, toSymbol, accountName, toAccountName, currency, symbol, balanceAfter, reference,
                plannedPaymentId
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                newId,
                userId,
                transactionData.accountId,
                v(transactionData.toAccountId),
                transactionData.type,
                transactionData.amount || transactionData.fromAmount,
                v(transactionData.fromAmount),
                v(transactionData.toAmount),
                v(transactionData.convertedAmount),
                v(transactionData.description),
                v(transactionData.category),
                transactionData.date || now,
                now,
                now,
                1,
                v(transactionData.receiptImage),
                v(transactionData.exchangeRate),
                v(transactionData.toCurrency),
                v(transactionData.toSymbol),
                v(transactionData.accountName),
                v(transactionData.toAccountName),
                v(transactionData.currency),
                v(transactionData.symbol),
                newBalance,
                reference,
                v(transactionData.plannedPaymentId)
            ]
        );
    });

    await logTransaction({ ...transactionData, id: newId }, "add", TX_ADDED[transactionData.type] || "Transaction added");

    return {
        id: newId,
        ...transactionData,
        reference,
        balanceAfter: newBalance,
        active: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
    };
};


export const localSetTransactionReference = async (transactionId, reference) => {
    const db = await getInitializedDB();
    await db.runAsync("UPDATE transactions SET reference = ? WHERE id = ? AND reference IS NULL", [reference, transactionId]);
    const row = await db.getFirstAsync("SELECT reference FROM transactions WHERE id = ?", [transactionId]);
    return row?.reference || reference;
};

export const localUpdateTransaction = async (transactionId, updates, pin) => {
    const db = await getInitializedDB();
    let updatedTx = null;
    let change = null;

    await db.withTransactionAsync(async () => {
        const original = await db.getFirstAsync("SELECT * FROM transactions WHERE id = ?", [transactionId]);
        if (!original) throw "Transaction not found";

        const final = { ...original, ...updates };
        change = describeChanges(original, updates, TRANSACTION_FIELDS);

        const adjust = async (accId, amount) => {
            const acc = await db.getFirstAsync("SELECT currentBalance FROM accounts WHERE id = ?", [accId]);
            if (acc) {
                await db.runAsync("UPDATE accounts SET currentBalance = ? WHERE id = ?", [acc.currentBalance + amount, accId]);
            }
        };

        if (original.type === 'income') await adjust(original.accountId, -original.amount);
        else if (original.type === 'expense') await adjust(original.accountId, original.amount);
        else if (original.type === 'transfer') {
            await adjust(original.accountId, (original.fromAmount || original.amount));
            await adjust(original.toAccountId, -(original.toAmount || original.convertedAmount || original.amount));
        }

        if (final.type === 'income') await adjust(final.accountId, final.amount);
        else if (final.type === 'expense') await adjust(final.accountId, -final.amount);
        else if (final.type === 'transfer') {
            await adjust(final.accountId, -(final.fromAmount || final.amount));
            await adjust(final.toAccountId, (final.toAmount || final.convertedAmount || final.amount));
        }

        const fields = [];
        const values = [];
        const now = new Date().toISOString();
        const actualUpdates = { ...updates, updatedAt: now };

        Object.keys(actualUpdates).forEach(key => {
            if (key !== 'id') {
                fields.push(`${key} = ?`);
                values.push(actualUpdates[key]);
            }
        });

        values.push(transactionId);
        await db.runAsync(`UPDATE transactions SET ${fields.join(", ")} WHERE id = ?`, values);

        updatedTx = { ...final, updatedAt: now };
    });

    if (change) await logTransaction(updatedTx, "edit", `${TX_NAME[updatedTx.type] || "Transaction"} updated`, change);

    return normalizeTx(updatedTx);
};

export const localDeleteTransaction = async (transactionId, pin) => {
    const db = await getInitializedDB();
    let original = null;

    await db.withTransactionAsync(async () => {
        original = await db.getFirstAsync("SELECT * FROM transactions WHERE id = ?", [transactionId]);
        if (!original) throw "Transaction not found";

        const adjust = async (accId, amount) => {
            const acc = await db.getFirstAsync("SELECT currentBalance FROM accounts WHERE id = ?", [accId]);
            if (acc) {
                await db.runAsync("UPDATE accounts SET currentBalance = ? WHERE id = ?", [acc.currentBalance + amount, accId]);
            }
        };

        if (original.type === 'income') await adjust(original.accountId, -original.amount);
        else if (original.type === 'expense') await adjust(original.accountId, original.amount);
        else if (original.type === 'transfer') {
            await adjust(original.accountId, (original.fromAmount || original.amount));
            await adjust(original.toAccountId, -(original.toAmount || original.convertedAmount || original.amount));
        }

        await db.runAsync("DELETE FROM transactions WHERE id = ?", [transactionId]);
    });

    await logTransaction(original, "delete", `${TX_NAME[original.type] || "Transaction"} deleted`);

    return transactionId;
};

export const localGetTransaction = async (transactionId, userId, pin) => {
    const db = await getInitializedDB();
    const tx = await db.getFirstAsync("SELECT * FROM transactions WHERE id = ?", [transactionId]);
    if (!tx) throw new Error("Transaction not found");
    if (tx.userId !== userId) throw new Error("Permission denied");
    return normalizeTx(tx);
};

export const localGetCategories = async (userId, pin) => {
    const db = await getInitializedDB();
    const categories = await db.getAllAsync(
        'SELECT * FROM categories WHERE userId = ? ORDER BY "order" ASC',
        [userId]
    );
    return categories.map(c => ({ ...c, isDefault: !!c.isDefault }));
};

export const localCreateCategory = async (userId, categoryData, pin) => {
    const db = await getInitializedDB();
    const newId = generateId();
    const now = new Date().toISOString();

    await db.runAsync(
        `INSERT INTO categories (id, userId, name, type, icon, color, isDefault, defaultKey, createdAt, updatedAt, "order", parentId)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [newId, userId, categoryData.name, categoryData.type, categoryData.icon, categoryData.color ?? null,
            categoryData.isDefault ? 1 : 0, categoryData.defaultKey || null, now, now, categoryData.order || 0, categoryData.parentId || null]
    );

    if (!categoryData.isDefault) await logActivity({ kind: "category", action: "add", title: "Category created", detail: categoryData.name, refId: newId });

    return { id: newId, ...categoryData, createdAt: now, updatedAt: now };
};

export const localUpdateCategory = async (categoryId, updates, pin) => {
    const db = await getInitializedDB();
    const now = new Date().toISOString();

    const fields = ["updatedAt = ?"];
    const values = [now];

    Object.keys(updates).forEach(key => {
        if (key !== 'id') {
            fields.push(`"${key}" = ?`);
            values.push(updates[key]);
        }
    });

    values.push(categoryId);

    const before = await rowById(db, "categories", categoryId);
    await db.runAsync(
        `UPDATE categories SET ${fields.join(", ")} WHERE id = ?`,
        values
    );
    await logEdit("category", "Category updated", before, updates, CATEGORY_FIELDS);

    return localGetCategory(categoryId);
};

const localGetCategory = async (id) => {
    const db = await getInitializedDB();
    return await db.getFirstAsync("SELECT * FROM categories WHERE id = ?", [id]);
}


export const localDeleteCategory = async (categoryId, pin) => {
    const db = await getInitializedDB();
    const before = await rowById(db, "categories", categoryId);
    await db.runAsync("DELETE FROM categories WHERE id = ?", [categoryId]);
    if (before) await logActivity({ kind: "category", action: "delete", title: "Category deleted", detail: before.name, refId: categoryId });
    return { success: true };
};


export const localGetTemplates = async (userId, pin) => {
    const db = await getInitializedDB();
    return await db.getAllAsync("SELECT * FROM templates WHERE userId = ? ORDER BY name ASC", [userId]);
};

export const localAddTemplate = async (userId, templateData, pin) => {
    const db = await getInitializedDB();
    const newId = generateId();
    const now = new Date().toISOString();

    await db.runAsync(
        `INSERT INTO templates (id, userId, name, type, amount, description, category, accountId, usageCount, lastUsed, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, null, ?, ?)`,
        [newId, userId, templateData.name, templateData.type, templateData.amount, templateData.description,
            templateData.category, templateData.accountId, now, now]
    );
    await logActivity({ kind: "template", action: "add", title: "Template created", detail: templateData.name, refId: newId });
    return newId;
};

export const localUpdateTemplate = async (templateId, updates, pin) => {
    const db = await getInitializedDB();
    const now = new Date().toISOString();
    const fields = ["updatedAt = ?"];
    const values = [now];
    Object.keys(TEMPLATE_FIELDS).forEach((key) => { if (updates[key] !== undefined) { fields.push(`${key} = ?`); values.push(updates[key]); } });
    values.push(templateId);
    const before = await rowById(db, "templates", templateId);
    await db.runAsync(`UPDATE templates SET ${fields.join(", ")} WHERE id = ?`, values);
    await logEdit("template", "Template updated", before, updates, TEMPLATE_FIELDS);
};

export const localIncrementTemplateUsage = async (templateId, pin) => {
    const db = await getInitializedDB();
    await db.runAsync("UPDATE templates SET usageCount = usageCount + 1, lastUsed = ? WHERE id = ?", [new Date().toISOString(), templateId]);
};

export const localDeleteTemplate = async (templateId, pin) => {
    const db = await getInitializedDB();
    const before = await rowById(db, "templates", templateId);
    await db.runAsync("DELETE FROM templates WHERE id = ?", [templateId]);
    if (before) await logActivity({ kind: "template", action: "delete", title: "Template deleted", detail: before.name, refId: templateId });
};

const normalizeTx = (tx) => {
    if (!tx) return null;
    return {
        ...tx,
        active: !!tx.active,
        isTransfer: tx.type === "transfer"
    };
};

export const localGetBudgets = async (userId, pin) => {
    const db = await getInitializedDB();
    const budgets = await db.getAllAsync(
        "SELECT * FROM budgets WHERE userId = ? ORDER BY createdAt DESC",
        [userId]
    );
    return budgets.map(b => ({
        ...b,
        categories: JSON.parse(b.categories || "[]"),
        accountIds: JSON.parse(b.accountIds || "[]"),
        active: !!b.active,
        enableOverspendAlert: !!b.enableOverspendAlert,
        enable75PercentAlert: !!b.enable75PercentAlert
    }));
};

export const localCreateBudget = async (userId, budgetData, pin) => {
    const db = await getInitializedDB();
    const newId = generateId();
    const now = new Date().toISOString();

    const newBudget = {
        id: newId,
        userId,
        ...budgetData,
        spentAmount: budgetData.spentAmount || 0,
        active: true,
        createdAt: now,
        updatedAt: now
    };

    await db.runAsync(
        `INSERT INTO budgets (
            id, userId, name, categories, currency, allocatedAmount, spentAmount, period, accountIds,
            enableOverspendAlert, enable75PercentAlert, periodStart, periodEnd, createdAt, updatedAt, active
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            newId, userId, newBudget.name, JSON.stringify(newBudget.categories || []), newBudget.currency,
            newBudget.allocatedAmount, newBudget.spentAmount, newBudget.period, JSON.stringify(newBudget.accountIds || []),
            newBudget.enableOverspendAlert ? 1 : 0, newBudget.enable75PercentAlert ? 1 : 0,
            newBudget.periodStart, newBudget.periodEnd, now, now, 1
        ]
    );

    await logActivity({ kind: "budget", action: "add", title: "Budget created", detail: newBudget.name, amount: newBudget.allocatedAmount, currency: newBudget.currency, symbol: newBudget.symbol, refId: newId });

    return newBudget;
};

export const localUpdateBudget = async (budgetId, updates, pin) => {
    const db = await getInitializedDB();
    const now = new Date().toISOString();

    const fields = ["updatedAt = ?"];
    const values = [now];

    Object.keys(updates).forEach(key => {
        if (key !== 'id' && key !== 'userId') {
            if (key === 'categories' || key === 'accountIds') {
                fields.push(`${key} = ?`);
                values.push(JSON.stringify(updates[key]));
            } else if (key === 'active' || key === 'enableOverspendAlert' || key === 'enable75PercentAlert') {
                fields.push(`${key} = ?`);
                values.push(updates[key] ? 1 : 0);
            } else {
                fields.push(`${key} = ?`);
                values.push(updates[key]);
            }
        }
    });

    values.push(budgetId);

    const before = await rowById(db, "budgets", budgetId);
    await db.runAsync(
        `UPDATE budgets SET ${fields.join(", ")} WHERE id = ?`,
        values
    );
    if (before?.active && updates.active === false) {
        await logActivity({ kind: "budget", action: "delete", title: "Budget removed", detail: before.name, refId: budgetId });
    } else {
        await logEdit("budget", "Budget updated", before, updates, BUDGET_FIELDS);
    }

    return localGetBudget(budgetId);
};

export const localDeleteBudget = async (budgetId, pin) => {
    const db = await getInitializedDB();
    const before = await rowById(db, "budgets", budgetId);
    await db.runAsync("DELETE FROM budgets WHERE id = ?", [budgetId]);
    if (before) await logActivity({ kind: "budget", action: "delete", title: "Budget deleted", detail: before.name, refId: budgetId });
    return { success: true };
};

export const localGetBudget = async (id) => {
    const db = await getInitializedDB();
    const budget = await db.getFirstAsync("SELECT * FROM budgets WHERE id = ?", [id]);
    if (!budget) return null;
    return {
        ...budget,
        categories: JSON.parse(budget.categories || "[]"),
        accountIds: JSON.parse(budget.accountIds || "[]"),
        active: !!budget.active,
        enableOverspendAlert: !!budget.enableOverspendAlert,
        enable75PercentAlert: !!budget.enable75PercentAlert
    };
};

const readPlannedPayment = (row) => ({
    ...row,
    showInDashboard: !!row.showInDashboard,
    autoRecord: !!row.autoRecord,
    active: row.active !== 0,
});

export const localGetPlannedPayments = async (userId, pin) => {
    const db = await getInitializedDB();
    const payments = await db.getAllAsync("SELECT * FROM planned_payments WHERE userId = ? ORDER BY date ASC", [userId]);
    return payments.map(readPlannedPayment);
};

export const localGetPlannedPayment = async (paymentId, pin) => {
    const db = await getInitializedDB();
    const payment = await db.getFirstAsync("SELECT * FROM planned_payments WHERE id = ?", [paymentId]);
    if (!payment) return null;
    return readPlannedPayment(payment);
};

export const localCreatePlannedPayment = async (userId, paymentData, pin) => {
    const db = await getInitializedDB();
    const id = generateId();
    const now = new Date().toISOString();

    await db.runAsync(
        `INSERT INTO planned_payments (
            id, userId, name, amount, type, category, accountId, currency, symbol,
            date, endDate, paymentType, frequencyUnit, frequencyValue,
            description, showInDashboard, autoRecord, createdAt, updatedAt
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            id,
            userId,
            paymentData.name,
            paymentData.amount,
            paymentData.type,
            paymentData.category || null,
            paymentData.accountId || null,
            paymentData.currency || null,
            paymentData.symbol || null,
            paymentData.date,
            paymentData.endDate || null,
            paymentData.paymentType || "One-time",
            paymentData.frequencyUnit || null,
            paymentData.frequencyValue || null,
            paymentData.description || null,
            paymentData.showInDashboard !== false ? 1 : 0,
            paymentData.autoRecord ? 1 : 0,
            now,
            now
        ]
    );

    await logActivity({ kind: "planned", action: "add", title: "Planned payment added", detail: paymentData.name, amount: paymentData.amount, currency: paymentData.currency, symbol: paymentData.symbol, refId: id });

    return { id, ...paymentData, userId, createdAt: now, updatedAt: now };
};

export const localUpdatePlannedPayment = async (paymentId, updates, pin) => {
    const db = await getInitializedDB();
    const now = new Date().toISOString();

    const fields = [];
    const values = [];

    if (updates.name !== undefined) { fields.push("name = ?"); values.push(updates.name); }
    if (updates.amount !== undefined) { fields.push("amount = ?"); values.push(updates.amount); }
    if (updates.type !== undefined) { fields.push("type = ?"); values.push(updates.type); }
    if (updates.category !== undefined) { fields.push("category = ?"); values.push(updates.category); }
    if (updates.accountId !== undefined) { fields.push("accountId = ?"); values.push(updates.accountId); }
    if (updates.currency !== undefined) { fields.push("currency = ?"); values.push(updates.currency); }
    if (updates.symbol !== undefined) { fields.push("symbol = ?"); values.push(updates.symbol); }
    if (updates.date !== undefined) { fields.push("date = ?"); values.push(updates.date); }
    if (updates.endDate !== undefined) { fields.push("endDate = ?"); values.push(updates.endDate); }
    if (updates.paymentType !== undefined) { fields.push("paymentType = ?"); values.push(updates.paymentType); }
    if (updates.frequencyUnit !== undefined) { fields.push("frequencyUnit = ?"); values.push(updates.frequencyUnit); }
    if (updates.frequencyValue !== undefined) { fields.push("frequencyValue = ?"); values.push(updates.frequencyValue); }
    if (updates.description !== undefined) { fields.push("description = ?"); values.push(updates.description); }
    if (updates.showInDashboard !== undefined) { fields.push("showInDashboard = ?"); values.push(updates.showInDashboard ? 1 : 0); }
    if (updates.autoRecord !== undefined) { fields.push("autoRecord = ?"); values.push(updates.autoRecord ? 1 : 0); }
    if (updates.active !== undefined) { fields.push("active = ?"); values.push(updates.active ? 1 : 0); }

    fields.push("updatedAt = ?");
    values.push(now);
    values.push(paymentId);

    const before = await rowById(db, "planned_payments", paymentId);
    await db.runAsync(`UPDATE planned_payments SET ${fields.join(", ")} WHERE id = ?`, values);
    if (updates.active !== undefined && updates.name === undefined) {
        if (!updates.active && before?.active !== 0) await logActivity({ kind: "planned", title: "Planned payment finished", detail: before?.name, refId: paymentId });
    } else {
        await logEdit("planned", "Planned payment updated", before, updates, PLANNED_FIELDS);
    }
    return localGetPlannedPayment(paymentId);
};

export const localDeletePlannedPayment = async (paymentId, pin) => {
    const db = await getInitializedDB();
    const before = await rowById(db, "planned_payments", paymentId);
    await db.runAsync("DELETE FROM planned_payments WHERE id = ?", [paymentId]);
    if (before) await logActivity({ kind: "planned", action: "delete", title: "Planned payment deleted", detail: before.name, refId: paymentId });
    return { success: true };
};

