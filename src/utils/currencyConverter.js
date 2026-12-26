import useRatesStore from "../store/ratesStore";

export { FALLBACK_RATES } from "../config/fallbackRates";

export const CURRENCY_OPTIONS = [
  { code: "USD", name: "United States Dollar", symbol: "$" },
  { code: "EUR", name: "Euro", symbol: "€" },
  { code: "GBP", name: "British Pound Sterling", symbol: "£" },
  { code: "JPY", name: "Japanese Yen", symbol: "¥" },
  { code: "CNY", name: "Chinese Yuan", symbol: "CN¥" },
  { code: "AED", name: "UAE Dirham", symbol: "AED" },
  { code: "AFN", name: "Afghan Afghani", symbol: "AFN" },
  { code: "ALL", name: "Albanian Lek", symbol: "ALL" },
  { code: "AMD", name: "Armenian Dram", symbol: "AMD" },
  { code: "AOA", name: "Angolan Kwanza", symbol: "AOA" },
  { code: "ARS", name: "Argentine Peso", symbol: "ARS" },
  { code: "AUD", name: "Australian Dollar", symbol: "$" },
  { code: "AZN", name: "Azerbaijani Manat", symbol: "AZN" },
  { code: "BAM", name: "Bosnia-Herzegovina Convertible Mark", symbol: "BAM" },
  { code: "BBD", name: "Barbadian Dollar", symbol: "BBD" },
  { code: "BDT", name: "Bangladeshi Taka", symbol: "BDT" },
  { code: "BGN", name: "Bulgarian Lev", symbol: "BGN" },
  { code: "BHD", name: "Bahraini Dinar", symbol: "BHD" },
  { code: "BMD", name: "Bermudian Dollar", symbol: "$" },
  { code: "BND", name: "Brunei Dollar", symbol: "BND" },
  { code: "BOB", name: "Bolivian Boliviano", symbol: "BOB" },
  { code: "BRL", name: "Brazilian Real", symbol: "R$" },
  { code: "BWP", name: "Botswana Pula", symbol: "BWP" },
  { code: "BYN", name: "Belarusian Ruble", symbol: "BYN" },
  { code: "BZD", name: "Belize Dollar", symbol: "BZD" },
  { code: "CAD", name: "Canadian Dollar", symbol: "$" },
  { code: "CDF", name: "Congolese Franc", symbol: "CDF" },
  { code: "CHF", name: "Swiss Franc", symbol: "CHF" },
  { code: "CLP", name: "Chilean Peso", symbol: "CLP" },
  { code: "COP", name: "Colombian Peso", symbol: "COP" },
  { code: "CRC", name: "Costa Rican Colon", symbol: "CRC" },
  { code: "CZK", name: "Czech Koruna", symbol: "CZK" },
  { code: "DKK", name: "Danish Krone", symbol: "DKK" },
  { code: "DOP", name: "Dominican Peso", symbol: "DOP" },
  { code: "DZD", name: "Algerian Dinar", symbol: "DZD" },
  { code: "EGP", name: "Egyptian Pound", symbol: "EGP" },
  { code: "ETB", name: "Ethiopian Birr", symbol: "ETB" },
  { code: "FJD", name: "Fijian Dollar", symbol: "FJD" },
  { code: "GEL", name: "Georgian Lari", symbol: "GEL" },
  { code: "GHS", name: "Ghanaian Cedi", symbol: "GHS" },
  { code: "GNF", name: "Guinean Franc", symbol: "GNF" },
  { code: "GTQ", name: "Guatemalan Quetzal", symbol: "GTQ" },
  { code: "HKD", name: "Hong Kong Dollar", symbol: "HK$" },
  { code: "HUF", name: "Hungarian Forint", symbol: "HUF" },
  { code: "IDR", name: "Indonesian Rupiah", symbol: "IDR" },
  { code: "ILS", name: "Israeli New Shekel", symbol: "₪" },
  { code: "INR", name: "Indian Rupee", symbol: "₹" },
  { code: "IQD", name: "Iraqi Dinar", symbol: "IQD" },
  { code: "IRR", name: "Iranian Rial", symbol: "IRR" },
  { code: "ISK", name: "Icelandic Króna", symbol: "ISK" },
  { code: "JMD", name: "Jamaican Dollar", symbol: "JMD" },
  { code: "KES", name: "Kenyan Shilling", symbol: "KES" },
  { code: "KGS", name: "Kyrgyzstani Som", symbol: "KGS" },
  { code: "KHR", name: "Cambodian Riel", symbol: "KHR" },
  { code: "KPW", name: "North Korean Won", symbol: "KPW" },
  { code: "KRW", name: "South Korean Won", symbol: "₩" },
  { code: "KWD", name: "Kuwaiti Dinar", symbol: "KWD" },
  { code: "KZT", name: "Kazakhstani Tenge", symbol: "KZT" },
  { code: "LAK", name: "Lao Kip", symbol: "LAK" },
  { code: "LKR", name: "Sri Lankan Rupee", symbol: "LKR" },
  { code: "LSL", name: "Lesotho Loti", symbol: "LSL" },
  { code: "MAD", name: "Moroccan Dirham", symbol: "MAD" },
  { code: "MDL", name: "Moldovan Leu", symbol: "MDL" },
  { code: "MGA", name: "Malagasy Ariary", symbol: "MGA" },
  { code: "MKD", name: "Macedonian Denar", symbol: "MKD" },
  { code: "MMK", name: "Myanmar Kyat", symbol: "MMK" },
  { code: "MNT", name: "Mongolian Tugrik", symbol: "MNT" },
  { code: "MOP", name: "Macanese Pataca", symbol: "MOP" },
  { code: "MUR", name: "Mauritian Rupee", symbol: "MUR" },
  { code: "MXN", name: "Mexican Peso", symbol: "MX$" },
  { code: "MYR", name: "Malaysian Ringgit", symbol: "MYR" },
  { code: "MZN", name: "Mozambican Metical", symbol: "MZN" },
  { code: "NGN", name: "Nigerian Naira", symbol: "₦" },
  { code: "NOK", name: "Norwegian Krone", symbol: "NOK" },
  { code: "NPR", name: "Nepalese Rupee", symbol: "रु" },
  { code: "NZD", name: "New Zealand Dollar", symbol: "NZ$" },
  { code: "OMR", name: "Omani Rial", symbol: "OMR" },
  { code: "PAB", name: "Panamanian Balboa", symbol: "PAB" },
  { code: "PEN", name: "Peruvian Sol", symbol: "PEN" },
  { code: "PGK", name: "Papua New Guinean Kina", symbol: "PGK" },
  { code: "PHP", name: "Philippine Peso", symbol: "₱" },
  { code: "PKR", name: "Pakistani Rupee", symbol: "PKR" },
  { code: "PLN", name: "Polish Zloty", symbol: "PLN" },
  { code: "PYG", name: "Paraguayan Guarani", symbol: "PYG" },
  { code: "QAR", name: "Qatari Riyal", symbol: "QAR" },
  { code: "RON", name: "Romanian Leu", symbol: "RON" },
  { code: "RSD", name: "Serbian Dinar", symbol: "RSD" },
  { code: "RUB", name: "Russian Ruble", symbol: "RUB" },
  { code: "SAR", name: "Saudi Riyal", symbol: "SAR" },
  { code: "SBD", name: "Solomon Islands Dollar", symbol: "SBD" },
  { code: "SCR", name: "Seychellois Rupee", symbol: "SCR" },
  { code: "SDG", name: "Sudanese Pound", symbol: "SDG" },
  { code: "SEK", name: "Swedish Krona", symbol: "SEK" },
  { code: "SGD", name: "Singapore Dollar", symbol: "S$" },
  { code: "SLL", name: "Sierra Leonean Leone", symbol: "SLL" },
  { code: "SRD", name: "Surinamese Dollar", symbol: "SRD" },
  { code: "SZL", name: "Swazi Lilangeni", symbol: "SZL" },
  { code: "THB", name: "Thai Baht", symbol: "฿" },
  { code: "TJS", name: "Tajikistani Somoni", symbol: "TJS" },
  { code: "TND", name: "Tunisian Dinar", symbol: "TND" },
  { code: "TOP", name: "Tongan Paʻanga", symbol: "TOP" },
  { code: "TRY", name: "Turkish Lira", symbol: "TRY" },
  { code: "TTD", name: "Trinidad and Tobago Dollar", symbol: "TTD" },
  { code: "TWD", name: "New Taiwan Dollar", symbol: "NT$" },
  { code: "TZS", name: "Tanzanian Shilling", symbol: "TZS" },
  { code: "UAH", name: "Ukrainian Hryvnia", symbol: "₴" },
  { code: "UGX", name: "Ugandan Shilling", symbol: "UGX" },
  { code: "UYU", name: "Uruguayan Peso", symbol: "UYU" },
  { code: "UZS", name: "Uzbekistani Som", symbol: "UZS" },
  { code: "VES", name: "Venezuelan Bolívar Soberano", symbol: "VES" },
  { code: "VND", name: "Vietnamese Dong", symbol: "₫" },
  { code: "VUV", name: "Vanuatu Vatu", symbol: "VUV" },
  { code: "WST", name: "Samoan Tala", symbol: "WST" },
  { code: "XAF", name: "Central African CFA Franc", symbol: "XAF" },
  { code: "XCD", name: "East Caribbean Dollar", symbol: "XCD" },
  { code: "XOF", name: "West African CFA Franc", symbol: "XOF" },
  { code: "ZAR", name: "South African Rand", symbol: "R" },
  { code: "ZMW", name: "Zambian Kwacha", symbol: "ZMW" },
];

// Rates live in one shared store (store/ratesStore.js): fetched once, saved on the phone,
// reused offline, and overridable by hand. This hook keeps the old shape for existing screens.
export const useExchangeRates = () => {
  const rates = useRatesStore((st) => st.effectiveRates);
  const status = useRatesStore((st) => st.status);
  const fetchedAt = useRatesStore((st) => st.fetchedAt);
  const error = useRatesStore((st) => st.error);
  const refresh = useRatesStore((st) => st.refresh);
  const loading = status === "loading";
  return { rates, loading, isLoading: loading, error, fetchRates: refresh, lastUpdated: fetchedAt };
};

export const convertCurrency = (amount, fromCurrency, toCurrency, rates) => {
  if (!amount || !fromCurrency || !toCurrency || !rates) return 0;
  const baseAmount = amount / (rates[fromCurrency] || 1);
  const converted = baseAmount * (rates[toCurrency] || 1);
  return converted;
};

export const convertCurrencyTransfer = (amount, rates) => {
  if (!amount || !rates) return 0;
  const converted = amount * rates || 1;
  return converted;
};

export const getExchangeRate = (fromCurrency, toCurrency, rates) => {
  if (!fromCurrency || !toCurrency || !rates) return 1;
  const from = rates[fromCurrency] || 1;
  const to = rates[toCurrency] || 1;
  return to / from;
};

export const formatConvertedAmount = (amount, currency) => {
  return new Intl.NumberFormat("en-US", {
    style: "decimal",
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }).format(amount);
};

export const isCurrencySupported = (currency, rates) => {
  return currency in rates;
};

export const getAvailableCurrencies = (rates) => {
  return Object.keys(rates);
};
