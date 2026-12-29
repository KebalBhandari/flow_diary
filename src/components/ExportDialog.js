import { useState } from "react";
import { ChoiceDialog } from "./ChoiceDialog";
import { appAlert } from "./Dialog";
import { saveStatus } from "./SaveDialog";
import { deliverTransactionsPdf, exportTransactionsCsv, findTransactions, makeTransactionsPdf } from "../services/exportService";
import { explainPdfError } from "../services/reportService";
import { formatRange, periodRange } from "../utils/dateRange";

export const EXPORT_TYPES = [
  { key: "all", label: "All" },
  { key: "income", label: "Income" },
  { key: "expense", label: "Expenses" },
  { key: "transfer", label: "Transfers" },
];
const FORMATS = [
  { value: "pdf", label: "PDF", detail: "For reading or printing", icon: "file-pdf-box" },
  { value: "csv", label: "CSV", detail: "For Excel, Google Sheets or Numbers", icon: "file-delimited-outline" },
];

const describeFilter = (type, period) => {
  const range = periodRange(period);
  const dates = range ? formatRange(range) : "All time";
  return type === "all" ? dates : `${EXPORT_TYPES.find((t) => t.key === type).label} · ${dates}`;
};

const exportPdf = async (rows, description) => {
  let file;
  saveStatus.begin({ icon: "file-pdf-box", title: "Generating your PDF" });
  try {
    file = await makeTransactionsPdf(rows, description);
    saveStatus.fail();
  } catch (error) {
    console.warn("Transactions PDF failed:", error);
    saveStatus.fail();
    const { title, message } = explainPdfError(error);
    appAlert(title, message);
    return;
  }
  await deliverTransactionsPdf(file, rows.length);
};

export const useTransactionExport = () => {
  const [busy, setBusy] = useState(false);

  const exportTransactions = async (type, period, format) => {
    if (busy) return;
    setBusy(true);
    try {
      const rows = await findTransactions({ type, range: periodRange(period) });
      if (!rows.length) appAlert("Nothing to export", "No transactions match this type and these dates.");
      else if (format === "pdf") await exportPdf(rows, describeFilter(type, period));
      else await exportTransactionsCsv(rows);
    } catch (error) {
      appAlert("Something went wrong", error?.message || "Please try again");
    } finally {
      setBusy(false);
    }
  };

  return { busy, exportTransactions };
};

export const ExportDialog = ({ visible, type, period, onExport, onClose }) => (
  <ChoiceDialog
    visible={visible}
    title="Export transactions"
    message={type === "all" && !periodRange(period) ? "All transactions" : describeFilter(type, period)}
    options={FORMATS}
    onSelect={(format) => onExport(type, period, format)}
    onClose={onClose}
  />
);
