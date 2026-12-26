export const CURRENCIES = {
  USD: { symbol: "$", name: "US Dollar" },
  EUR: { symbol: "€", name: "Euro" },
  GBP: { symbol: "£", name: "British Pound" },
  JPY: { symbol: "¥", name: "Japanese Yen" },
  AUD: { symbol: "$", name: "Australian Dollar" },
  CAD: { symbol: "$", name: "Canadian Dollar" },
  CHF: { symbol: "CHF", name: "Swiss Franc" },
  CNY: { symbol: "¥", name: "Chinese Yuan" },
  INR: { symbol: "₹", name: "Indian Rupee" },
  BDT: { symbol: "৳", name: "Bangladeshi Taka" },
  NPR: { symbol: "₨", name: "Nepalese Rupee" },
  PKR: { symbol: "₨", name: "Pakistani Rupee" },
  LKR: { symbol: "Rs", name: "Sri Lankan Rupee" },
  BHD: { symbol: ".د.ب", name: "Bahraini Dinar" },
  OMR: { symbol: "ر.ع.", name: "Omani Rial" },
  AED: { symbol: "د.إ", name: "UAE Dirham" },
  SAR: { symbol: "﷼", name: "Saudi Riyal" },
  QAR: { symbol: "﷼", name: "Qatari Riyal" },
  KWD: { symbol: "د.ك", name: "Kuwaiti Dinar" },
  BND: { symbol: "$", name: "Brunei Dollar" },
  MYR: { symbol: "RM", name: "Malaysian Ringgit" },
  THB: { symbol: "฿", name: "Thai Baht" },
  SGD: { symbol: "$", name: "Singapore Dollar" },
  HKD: { symbol: "$", name: "Hong Kong Dollar" },
  IDR: { symbol: "Rp", name: "Indonesian Rupiah" },
  VND: { symbol: "₫", name: "Vietnamese Dong" },
  PHP: { symbol: "₱", name: "Philippine Peso" },
  KRW: { symbol: "₩", name: "South Korean Won" },
  TWD: { symbol: "$", name: "New Taiwan Dollar" },
  NZD: { symbol: "$", name: "New Zealand Dollar" },
  ZAR: { symbol: "R", name: "South African Rand" },
  BRL: { symbol: "R$", name: "Brazilian Real" },
  MXN: { symbol: "$", name: "Mexican Peso" },
  TRY: { symbol: "₺", name: "Turkish Lira" },
  ILS: { symbol: "₪", name: "Israeli Shekel" },
  RUB: { symbol: "₽", name: "Russian Ruble" },
  SEK: { symbol: "kr", name: "Swedish Krona" },
  NOK: { symbol: "kr", name: "Norwegian Krone" },
  DKK: { symbol: "kr", name: "Danish Krone" },
};

// Every new PIN has this many digits. PINs made before this was fixed can have 4 or 5; they keep
// working, because the length of the PIN in use is saved with the lock settings.
export const PIN_LENGTH = 6;

export const TRANSACTION_TYPES = {
  INCOME: "income",
  EXPENSE: "expense",
  TRANSFER: "transfer",
};

export const TRANSACTION_CATEGORIES = {
  salary: { name: "Salary", icon: "briefcase", type: TRANSACTION_TYPES.INCOME },
  freelance: { name: "Freelance", icon: "laptop-account", type: TRANSACTION_TYPES.INCOME },
  business: {
    name: "Business Income",
    icon: "domain",
    type: TRANSACTION_TYPES.INCOME,
  },
  investment: {
    name: "Investment",
    icon: "chart-line",
    type: TRANSACTION_TYPES.INCOME,
  },
  dividend: { name: "Dividends", icon: "chart-pie", type: TRANSACTION_TYPES.INCOME },
  interest: { name: "Interest", icon: "bank-plus", type: TRANSACTION_TYPES.INCOME },
  rental: { name: "Rental Income", icon: "home-city", type: TRANSACTION_TYPES.INCOME },
  bonus: { name: "Bonus", icon: "star-circle", type: TRANSACTION_TYPES.INCOME },
  commission: {
    name: "Commission",
    icon: "handshake",
    type: TRANSACTION_TYPES.INCOME,
  },
  refund: { name: "Refund", icon: "cash-refund", type: TRANSACTION_TYPES.INCOME },
  gift: { name: "Gift", icon: "gift", type: TRANSACTION_TYPES.INCOME },
  inheritance: {
    name: "Inheritance",
    icon: "file-document-outline",
    type: TRANSACTION_TYPES.INCOME,
  },
  prize: { name: "Prize Money", icon: "trophy", type: TRANSACTION_TYPES.INCOME },
  pension: { name: "Pension", icon: "human-white-cane", type: TRANSACTION_TYPES.INCOME },
  social_security: {
    name: "Social Security",
    icon: "shield-check",
    type: TRANSACTION_TYPES.INCOME,
  },
  alimony: { name: "Alimony", icon: "heart-broken", type: TRANSACTION_TYPES.INCOME },
  child_support: {
    name: "Child Support",
    icon: "account-child",
    type: TRANSACTION_TYPES.INCOME,
  },
  grant: { name: "Grant", icon: "school", type: TRANSACTION_TYPES.INCOME },
  scholarship: {
    name: "Scholarship",
    icon: "book-open-page-variant",
    type: TRANSACTION_TYPES.INCOME,
  },
  side_hustle: {
    name: "Side Hustle",
    icon: "rocket-launch",
    type: TRANSACTION_TYPES.INCOME,
  },

  groceries: { name: "Groceries", icon: "cart", type: TRANSACTION_TYPES.EXPENSE },
  dining: { name: "Dining Out", icon: "silverware-fork-knife", type: TRANSACTION_TYPES.EXPENSE },
  coffee: {
    name: "Coffee & Snacks",
    icon: "coffee",
    type: TRANSACTION_TYPES.EXPENSE,
  },
  transport: { name: "Transport", icon: "car", type: TRANSACTION_TYPES.EXPENSE },
  gas: { name: "Gas & Fuel", icon: "gas-station", type: TRANSACTION_TYPES.EXPENSE },
  public_transport: {
    name: "Public Transport",
    icon: "bus",
    type: TRANSACTION_TYPES.EXPENSE,
  },
  taxi: {
    name: "Taxi & Rideshare",
    icon: "taxi",
    type: TRANSACTION_TYPES.EXPENSE,
  },
  shopping: { name: "Shopping", icon: "shopping", type: TRANSACTION_TYPES.EXPENSE },
  clothing: { name: "Clothing", icon: "tshirt-crew", type: TRANSACTION_TYPES.EXPENSE },
  electronics: {
    name: "Electronics",
    icon: "laptop",
    type: TRANSACTION_TYPES.EXPENSE,
  },
  bills: {
    name: "Bills & Utilities",
    icon: "lightbulb-on",
    type: TRANSACTION_TYPES.EXPENSE,
  },
  rent: { name: "Rent", icon: "home-account", type: TRANSACTION_TYPES.EXPENSE },
  mortgage: { name: "Mortgage", icon: "home-group", type: TRANSACTION_TYPES.EXPENSE },
  insurance: { name: "Insurance", icon: "shield-car", type: TRANSACTION_TYPES.EXPENSE },
  healthcare: {
    name: "Healthcare",
    icon: "hospital-box",
    type: TRANSACTION_TYPES.EXPENSE,
  },
  pharmacy: { name: "Pharmacy", icon: "pill", type: TRANSACTION_TYPES.EXPENSE },
  fitness: { name: "Fitness", icon: "dumbbell", type: TRANSACTION_TYPES.EXPENSE },
  entertainment: {
    name: "Entertainment",
    icon: "movie-open",
    type: TRANSACTION_TYPES.EXPENSE,
  },
  streaming: {
    name: "Streaming Services",
    icon: "television-classic",
    type: TRANSACTION_TYPES.EXPENSE,
  },
  hobbies: { name: "Hobbies", icon: "palette", type: TRANSACTION_TYPES.EXPENSE },
  travel: { name: "Travel", icon: "airplane", type: TRANSACTION_TYPES.EXPENSE },
  education: { name: "Education", icon: "school", type: TRANSACTION_TYPES.EXPENSE },
  childcare: { name: "Childcare", icon: "baby-carriage", type: TRANSACTION_TYPES.EXPENSE },
  pets: { name: "Pets", icon: "paw", type: TRANSACTION_TYPES.EXPENSE },
  gifts: {
    name: "Gifts & Donations",
    icon: "gift-outline",
    type: TRANSACTION_TYPES.EXPENSE,
  },
  charity: { name: "Charity", icon: "heart", type: TRANSACTION_TYPES.EXPENSE },
  personal_care: {
    name: "Personal Care",
    icon: "face-man-shimmer",
    type: TRANSACTION_TYPES.EXPENSE,
  },
  home_maintenance: {
    name: "Home Maintenance",
    icon: "wrench",
    type: TRANSACTION_TYPES.EXPENSE,
  },
  car_maintenance: {
    name: "Car Maintenance",
    icon: "car-wrench",
    type: TRANSACTION_TYPES.EXPENSE,
  },
  subscriptions: {
    name: "Subscriptions",
    icon: "cellphone-link",
    type: TRANSACTION_TYPES.EXPENSE,
  },

  transfer_out: {
    name: "Transfer Out",
    icon: "arrow-top-right-bold-box",
    type: TRANSACTION_TYPES.TRANSFER,
  },
  transfer_in: {
    name: "Transfer In",
    icon: "arrow-bottom-left-bold-box",
    type: TRANSACTION_TYPES.TRANSFER,
  },
  savings: {
    name: "Savings Transfer",
    icon: "piggy-bank",
    type: TRANSACTION_TYPES.TRANSFER,
  },
  investment_transfer: {
    name: "Investment Transfer",
    icon: "chart-line",
    type: TRANSACTION_TYPES.TRANSFER,
  },
  loan_payment: {
    name: "Loan Payment",
    icon: "bank-transfer",
    type: TRANSACTION_TYPES.TRANSFER,
  },

  other_income: {
    name: "Other Income",
    icon: "cash-plus",
    type: TRANSACTION_TYPES.INCOME,
  },
  other_expense: {
    name: "Other Expense",
    icon: "shape-outline",
    type: TRANSACTION_TYPES.EXPENSE,
  },
  other_transfer: {
    name: "Other Transfer",
    icon: "swap-horizontal-bold",
    type: TRANSACTION_TYPES.TRANSFER,
  },
};

export const ACCOUNT_TYPES = {
  CASH: "cash",
  BANK: "bank",
  CREDIT_CARD: "credit_card",
  INVESTMENT: "investment",
  OTHER: "other",
};

export const ACCOUNT_TYPE_LABELS = {
  [ACCOUNT_TYPES.CASH]: { name: "Cash", icon: "💵" },
  [ACCOUNT_TYPES.BANK]: { name: "Bank Account", icon: "🏦" },
  [ACCOUNT_TYPES.CREDIT_CARD]: { name: "Credit Card", icon: "💳" },
  [ACCOUNT_TYPES.INVESTMENT]: { name: "Investment", icon: "📊" },
  [ACCOUNT_TYPES.OTHER]: { name: "Other", icon: "💼" },
};

export const DEFAULT_CURRENCY = "USD";

export const COLLECTIONS = {
  USERS: "users",
  ACCOUNTS: "accounts",
  TRANSACTIONS: "transactions",
};

export const STORAGE_KEYS = {
  USER_SESSION: "user_session",
  CURRENCY_PREFERENCE: "currency_preference",
};

export const DATE_FORMATS = {
  DISPLAY: "MMM DD, YYYY",
  FULL: "MMMM DD, YYYY",
  SHORT: "MM/DD/YYYY",
};

export const PLANNED_PAYMENT_FREQUENCIES = {
  DAILY: { label: "Daily", value: "daily" },
  WEEKLY: { label: "Weekly", value: "weekly" },
  MONTHLY: { label: "Monthly", value: "monthly" },
  YEARLY: { label: "Yearly", value: "yearly" },
};
