import * as Local from "./localService";
import { LOCAL_USER_ID } from "./db";

export const subscribeToTemplates = (_userId, onDataChange) => {
  Local.localGetTemplates(LOCAL_USER_ID)
    .then((templates) => onDataChange(templates || []))
    .catch((err) => {
      console.error("Error fetching templates:", err);
      onDataChange([]);
    });
  return () => {};
};

export const getTemplates = () => Local.localGetTemplates(LOCAL_USER_ID);

export const addTemplate = (_userId, templateData) => Local.localAddTemplate(LOCAL_USER_ID, templateData);

export const updateTemplate = (_userId, templateId, updates) => Local.localUpdateTemplate(templateId, updates);

export const incrementTemplateUsage = (_userId, templateId) => Local.localIncrementTemplateUsage(templateId);

export const deleteTemplate = (_userId, templateId) => Local.localDeleteTemplate(templateId);

export const createTemplateFromTransaction = (transaction, name) => ({
  name,
  type: transaction.type,
  amount: transaction.amount || null,
  category: transaction.category,
  accountId: transaction.accountId,
  description: transaction.description || "",
  includeAmount: Boolean(transaction.amount),
});
