import useAmountStore from "../store/amountStore";
import { convertCurrency, CURRENCY_OPTIONS } from "./currencyConverter";
export const formatDate = (date, format = "short") => {
  if (!date) return "";

  const dateObj = date instanceof Date ? date : new Date(date);
  if (isNaN(dateObj.getTime())) return "";

  const options = {
    short: { month: "short", day: "numeric", year: "numeric" },
    full: { month: "long", day: "numeric", year: "numeric" },
    display: { month: "short", day: "numeric", year: "numeric" },
  };

  return dateObj.toLocaleDateString("en-US", options[format] || options.short);
};

export const formatDateDisplay = (date) => {
  if (!date) return "";

  const dateObj = date instanceof Date ? date : new Date(date);
  if (isNaN(dateObj.getTime())) return "";

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const dateToCheck = new Date(dateObj);
  dateToCheck.setHours(0, 0, 0, 0);

  const diffTime = today - dateToCheck;
  const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  if (diffDays === -1) return "Tomorrow";
  if (diffDays < 7 && diffDays > -7) {
    return dateObj.toLocaleDateString("en-US", { weekday: "long" });
  }

  return formatDate(dateObj, "display");
};

export const calculateTotalByType = (
  transactions,
  type,
  baseCurrency,
  rates
) => {
  if (!transactions?.length) return 0;

  return transactions
    .filter((tx) => tx.type === type)
    .reduce((sum, tx) => {
      const amount = convertCurrency(
        tx.amount,
        tx.currency,
        baseCurrency,
        rates
      );
      return sum + amount;
    }, 0);
};

export const groupTransactionsByDate = (transactions = []) => {
  return transactions.reduce((groups, transaction) => {
    const dateKey = formatDateDisplay(transaction.date);

    if (!groups[dateKey]) {
      groups[dateKey] = [];
    }

    groups[dateKey].push(transaction);

    return groups;
  }, {});
};

export const getTransactionColor = (type) => {
  switch (type) {
    case "income":
      return "#10B981";
    case "expense":
      return "#EF4444";
    case "transfer":
      return "#7C3AED";
    default:
      return "#64748B";
  }
};

export const calculateTotalBalance = (
  accounts = [],
  baseCurrency = "USD",
  rates = {}
) => {
  return accounts.reduce((total, account) => {
    const balanceInBaseCurrency = convertCurrency(
      account.currentBalance || 0,
      account.currency,
      baseCurrency,
      rates
    );
    return total + balanceInBaseCurrency;
  }, 0);
};

export const getCurrencySymbol = (currencyCode) => {
  if (!currencyCode) return "$";
  const option = CURRENCY_OPTIONS.find(
    (c) => c.code.toUpperCase() === currencyCode.toUpperCase()
  );
  return option ? option.symbol : "$";
};


export const formatFullCurrency = (amount, currency, symbol) => {
  const isNegative = Math.round(amount * 100) < 0;
  const absoluteAmount = Math.abs(amount);
  const formattedAmount = absoluteAmount.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  if (symbol == "" || symbol == undefined) {
    symbol = "$";
  }

  return `${isNegative ? "-" : ""}${symbol} ${formattedAmount}`;
};

export const shortUnit = (amount) => {
  if (!useAmountStore.getState().shortAmounts) return null;
  const size = Math.abs(amount);
  if (size >= 999999950000) return { size: 1e12, unit: "T" };
  if (size >= 999999950) return { size: 1e9, unit: "B" };
  return size >= 999999.995 ? { size: 1e6, unit: "M" } : null;
};

export const shortParts = (amount, { size, unit }) => {
  const [whole, decimals] = (Math.abs(amount || 0) / size).toFixed(4).split(".");
  return { whole, cents: `${decimals.replace(/0{1,2}$/, "")}${unit}` };
};

export const formatCurrency = (amount, currency, symbol) => {
  const short = shortUnit(amount);
  if (!short) return formatFullCurrency(amount, currency, symbol);
  const { whole, cents } = shortParts(amount, short);
  return `${amount < 0 ? "-" : ""}${symbol || "$"} ${whole}.${cents}`;
};

export const formatCurrencyAdvanced = (
  amount,
  currency = "USD",
  symbol = "$",
  options = {}
) => {
  const {
    spaceAfterSymbol = true,
    showPositiveSign = false,
    decimalPlaces = 2,
    hideDecimalForWholeNumbers = false,
  } = options;

  const isNegative = amount < 0;
  const isZero = amount === 0;
  const absoluteAmount = Math.abs(amount);

  const isWholeNumber = absoluteAmount % 1 === 0;
  const formatOptions = {
    minimumFractionDigits:
      hideDecimalForWholeNumbers && isWholeNumber ? 0 : decimalPlaces,
    maximumFractionDigits: decimalPlaces,
  };

  const formattedAmount = absoluteAmount.toLocaleString(
    "en-US",
    formatOptions
  );

  let prefix = "";

  if (isNegative) {
    prefix += "-";
  } else if (showPositiveSign && !isZero) {
    prefix += "+";
  }
  prefix += symbol;
  if (spaceAfterSymbol) {
    prefix += " ";
  }

  return `${prefix}${formattedAmount}`;
};

export const CurrencyFormatters = {
  standard: (amount, currency = "USD", symbol = "$") =>
    formatCurrency(amount, currency, symbol),

  compact: (amount, currency = "USD", symbol = "$") => {
    const isNegative = amount < 0;
    const absoluteAmount = Math.abs(amount);
    const formattedAmount = absoluteAmount.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    return `${isNegative ? "-" : ""}${symbol}${formattedAmount}`;
  },

  accounting: (amount, currency = "USD", symbol = "$") => {
    if (amount < 0) {
      const absoluteAmount = Math.abs(amount);
      const formattedAmount = absoluteAmount.toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
      return `(${symbol} ${formattedAmount})`;
    }
    return `${symbol} ${amount.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  },

  clean: (amount, currency = "USD", symbol = "$") => {
    const isNegative = amount < 0;
    const absoluteAmount = Math.abs(amount);
    const isWholeNumber = absoluteAmount % 1 === 0;

    const formattedAmount = absoluteAmount.toLocaleString("en-US", {
      minimumFractionDigits: isWholeNumber ? 0 : 2,
      maximumFractionDigits: isWholeNumber ? 0 : 2,
    });

    return `${isNegative ? "-" : ""}${symbol} ${formattedAmount}`;
  },
};

export default formatCurrency;

export const getAccountBalance = (account) => {
  const symbol = account.symbol || account.currency || "$";
  return formatCurrency(account.currentBalance || 0, account.currency, symbol);
};
