import * as Local from "./localService";
import useAuthStore from "../store/authStore";
import { LOCAL_USER_ID } from "./db";

const uid = (userId) => userId || LOCAL_USER_ID;
const noop = () => () => {};

export const createUserProfile = async (_userId, profile) => {
  useAuthStore.getState().completeSetup(profile);
  return useAuthStore.getState().userProfile;
};

export const getUserProfile = async () => useAuthStore.getState().userProfile;

export const updateUserProfile = async (_userId, updates) => {
  useAuthStore.getState().setUserProfile(updates);
  return useAuthStore.getState().userProfile;
};

export const getCategories = (userId) => Local.localGetCategories(uid(userId));
export const subscribeToCategories = noop;
export const createCategory = (userId, data) => Local.localCreateCategory(uid(userId), data);
export const updateCategory = (_userId, categoryId, updates) => Local.localUpdateCategory(categoryId, updates);
export const deleteCategory = (_userId, categoryId) => Local.localDeleteCategory(categoryId);

export const getAccounts = (userId) => Local.localGetAccounts(uid(userId));
export const subscribeToAccounts = noop;
export const createAccount = (userId, data) => Local.localCreateAccount(uid(userId), data);
export const updateAccount = (accountId, updates) => Local.localUpdateAccount(accountId, updates);
export const deleteAccount = (accountId, userId) => Local.localDeleteAccount(accountId, uid(userId));
export const getAccount = (accountId) => Local.localGetAccount(accountId);
export const getAccountWithUser = (_userId, accountId) => Local.localGetAccount(accountId);

export const getTransactions = (userId, options = {}) => Local.localGetTransactions(uid(userId), options);
export const subscribeToTransactions = noop;
export const createTransaction = (userId, data) => Local.localCreateTransaction(uid(userId), data);
export const transactionExists = (transactionId) => Local.localTransactionExists(transactionId);
export const updateTransaction = (transactionId, updates) => Local.localUpdateTransaction(transactionId, updates);
export const deleteTransaction = (transactionId) => Local.localDeleteTransaction(transactionId);
export const getTransaction = (transactionId, userId) => Local.localGetTransaction(transactionId, uid(userId));
export const setTransactionReference = (transactionId, reference) => Local.localSetTransactionReference(transactionId, reference);

export const getTransactionsSummary = async (userId, startDate, endDate) => {
  const { transactions } = await Local.localGetTransactions(uid(userId), { startDate, endDate });
  const summary = transactions.reduce(
    (acc, t) => {
      if (t.type === "income") acc.totalIncome += t.amount || 0;
      else if (t.type === "expense") acc.totalExpenses += t.amount || 0;
      else if (t.type === "transfer") acc.totalExpenses += t.fromAmount || t.amount || 0;
      return acc;
    },
    { totalIncome: 0, totalExpenses: 0 },
  );
  summary.netAmount = summary.totalIncome - summary.totalExpenses;
  return { transactions, ...summary };
};

export const getTransactionsByAccount = async (userId, accountId, active = true, options = {}) => {
  const { transactions } = await Local.localGetTransactions(uid(userId), options);
  return transactions.filter(
    (t) => t.active === active && (t.accountId === accountId || t.toAccountId === accountId),
  );
};

export const subscribeToTransactionsByAccount = noop;

export const getTransferTransactions = async (userId, accountId = null) => {
  const { transactions } = await Local.localGetTransactions(uid(userId), {});
  return transactions.filter(
    (t) =>
      t.type === "transfer" &&
      (!accountId || t.accountId === accountId || t.toAccountId === accountId),
  );
};
