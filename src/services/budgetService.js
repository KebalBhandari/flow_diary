import * as Local from "./localService";
import { LOCAL_USER_ID } from "./db";
import { inCurrentPeriod } from "../utils/budgetPeriod";

export const checkBudgetExists = async (categories, currency) => {
  if (!categories || categories.length === 0 || !currency) {
    throw new Error("Categories and currency are required");
  }
  const budgets = await Local.localGetBudgets(LOCAL_USER_ID);
  return budgets.some(
    (b) =>
      b.active &&
      b.currency === currency &&
      b.categories.length === categories.length &&
      b.categories.every((c) => categories.includes(c)),
  );
};

export const addBudget = async (budgetData) => {
  if (!budgetData?.categories || budgetData.categories.length === 0 || !budgetData?.currency) {
    throw new Error("Categories and currency are required");
  }
  if (await checkBudgetExists(budgetData.categories, budgetData.currency)) {
    throw new Error("A budget already exists for these categories and currency");
  }
  return Local.localCreateBudget(LOCAL_USER_ID, budgetData);
};

export const getActiveUserBudgets = async () => {
  const budgets = await Local.localGetBudgets(LOCAL_USER_ID);
  return budgets.filter((b) => b.active).map((b) => inCurrentPeriod(b));
};

export const getBudgetById = async (budgetId) => (budgetId ? inCurrentPeriod(await Local.localGetBudget(budgetId)) : null);

export const updateBudget = (budgetId, updatedData) => Local.localUpdateBudget(budgetId, updatedData);

export const updateBudgetSpentAmount = (budgetId, spentAmount) => updateBudget(budgetId, { spentAmount });

export const deactivateBudget = (budgetId) => updateBudget(budgetId, { active: false });

export const deleteBudgetPermanently = (budgetId) => Local.localDeleteBudget(budgetId);
