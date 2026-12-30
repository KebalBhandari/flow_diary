import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
  useColorScheme,
  Image,
} from "react-native";
import { Text, Portal } from "react-native-paper";
import { TextInput, FlatList } from "react-native";
import { AppModal } from "../components/AppModal";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import useTheme from "../store/themeStore";
import { usePickerGutter, useTabletType } from "../hooks/useLayout";
import { Column, Columns } from "../components/ui";
import {
  useCreateTransaction,
  useUpdateTransaction,
  useTransaction,
  useTransactions,
} from "../hooks/useTransactions";
import { useAccounts } from "../hooks/useAccounts";
import { TRANSACTION_TYPES } from "../config/constants";
import { useCategories } from "../hooks/useCategories";
import { autoDescription } from "../utils/autoDescription";
import { saveStatus } from "../components/SaveDialog";
import { countForReview } from "../services/reviewService";
import CategoryPicker from "../components/CategoryPicker";
import { formatDate, formatFullCurrency } from "../utils/formatters";
import {
  convertCurrency,
  useExchangeRates,
  getExchangeRate,
  convertCurrencyTransfer,
} from "../utils/currencyConverter";
import AppLoader from "../components/AppLoader";
import DatePickerModal from "../components/DatePickerModal";
import * as ImagePicker from "expo-image-picker";
import useAuthStore from "../store/authStore";

import { type } from "../config/theme";
import { appAlert } from "../components/Dialog";
import { SearchField } from "../components/SearchField";
import { ScanDialog } from "../components/ScanDialog";
import { receiptPhoto } from "../utils/receiptPhoto";
import { canReadReceipts, scanReceipt } from "../services/receiptService";

const rateText = (rate) => (rate >= 1 ? rate.toFixed(4) : rate.toFixed(Math.min(20, 5 - Math.floor(Math.log10(rate)))).replace(/\.?0+$/, ""));

const AddTransactionScreen = ({ navigation, route }) => {
  const {
    accountId: routeAccountId,
    transactionId,
    transaction: initialTransaction,
    prefill: prefillParam,
    scan,
    type: linkType, // from a widget link: flowdiary://add?type=expense
  } = route.params || {};
  const [scanned, setScanned] = useState(null);
  const [scanOpen, setScanOpen] = useState(!!scan && canReadReceipts);
  const scrollRef = useRef(null);
  const [isScanning, setIsScanning] = useState(false);
  const prefill = useMemo(
    () => scanned || prefillParam || (["income", "expense", "transfer"].includes(linkType) ? { type: linkType } : undefined),
    [scanned, prefillParam, linkType],
  );
  const { currentTheme: theme, isDark } = useTheme();
  const systemColorScheme = useColorScheme();
  const styles = useTabletType(getStyles(theme));
  const gutter = usePickerGutter({ pageSheet: true });
  const isEditing = !!transactionId;
  const { userProfile, user: authUser } = useAuthStore();

  const [type, setType] = useState(TRANSACTION_TYPES.EXPENSE);
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState(null);
  const [accountId, setAccountId] = useState(routeAccountId || null);
  const [toAccountId, setToAccountId] = useState(null);
  const [exchangeRate, setExchangeRate] = useState("1");
  const [convertedAmount, setConvertedAmount] = useState(null);
  const ratedPair = useRef(null);
  const [currency, setCurrency] = useState(null);
  const [toCurrency, setToCurrency] = useState(null);
  const [date, setDate] = useState(new Date());
  const [time, setTime] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);

  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [receiptImage, setReceiptImage] = useState(null);
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const [showCategoryPicker, setShowCategoryPicker] = useState(false);

  const [showAccountPicker, setShowAccountPicker] = useState(false);
  const [accountSearchText, setAccountSearchText] = useState("");
  const [activeAccountField, setActiveAccountField] = useState(null);

  const { mutate: createTransaction } = useCreateTransaction();
  const { mutate: updateTransaction } = useUpdateTransaction();

  const { data: existingTransaction, isLoading: transactionLoading } =
    useTransaction(transactionId, { enabled: isEditing });

  const { accounts, isLoading: accountsLoading } = useAccounts();
  const { rates: exchangeRates, loading: ratesLoading } = useExchangeRates();
  const { categories } = useCategories();
  const { transactions: latestTransactions } = useTransactions({ sortBy: "createdAt", limit: 30 });

  const recentAccounts = useMemo(() => {
    const ids = [];
    for (const t of latestTransactions) {
      for (const id of [t.accountId, t.toAccountId]) {
        if (id && !ids.includes(id) && accounts.some((a) => a.id === id)) ids.push(id);
      }
      if (ids.length >= 2) break;
    }
    return ids.slice(0, 2).map((id) => accounts.find((a) => a.id === id));
  }, [latestTransactions, accounts]);

  useEffect(() => {
    if (!isEditing && !accountId && accounts?.length === 1) {
      setAccountId(accounts[0].id);
    }
  }, [isEditing, accountId, accounts]);

  const renderRecentAccounts = (field) => {
    if (isEditing || accounts.length < 2 || recentAccounts.length === 0) return null;
    const selectedId = field === "to" ? toAccountId : accountId;
    return (
      <View style={styles.recentRow}>
        <Text style={styles.recentLabel}>Recent</Text>
        {recentAccounts.map((acc) => {
          const on = acc.id === selectedId;
          return (
            <TouchableOpacity
              key={acc.id}
              onPress={() => {
                if (field === "to") {
                  setToAccountId(acc.id);
                  if (errors.toAccountId) setErrors((prev) => ({ ...prev, toAccountId: null }));
                } else {
                  setAccountId(acc.id);
                  if (errors.accountId) setErrors((prev) => ({ ...prev, accountId: null }));
                }
              }}
              style={[styles.recentChip, on && styles.recentChipOn]}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${acc.name}, ${acc.currency}`}
            >
              {on && <MaterialCommunityIcons name="check" size={14} color={theme.colors.onPrimary} />}
              <Text style={[styles.recentChipText, on && styles.recentChipTextOn]} numberOfLines={1}>
                {acc.name}
              </Text>
              <Text style={[styles.recentChipCode, on && styles.recentChipTextOn]}>{acc.currency}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    );
  };

  const fromReceipt = !isEditing && !!prefill && prefill === scanned;
  const receiptWarnings = fromReceipt
    ? [
        prefill.repeated && `A transaction with the reference ${prefill.reference} is already here.`,
        prefill.unfinished && `The receipt says "${prefill.unfinished}", so the money may not have moved.`,
        !prefill.amount && "The amount could not be read. Type it in.",
        !prefill.date && "The date could not be read. Today is filled in.",
        currency && currency !== prefill.currency && `The receipt is in ${prefill.currency}, but this account is in ${currency}.`,
      ].filter(Boolean)
    : [];

  const selectedCategory = useMemo(() => {
    if (!category) return null;
    return categories.find((cat) => cat.id === category);
  }, [categories, category]);

  const filteredAccounts = useMemo(() => {
    if (!accountSearchText) return accounts;
    return accounts.filter((a) =>
      a.name.toLowerCase().includes(accountSearchText.toLowerCase()),
    );
  }, [accountSearchText, accounts]);

  useEffect(() => {
    if (isEditing && existingTransaction) {
      setType(existingTransaction.type);
      setDescription(existingTransaction.description || "");
      setCategory(existingTransaction.category);
      setAccountId(existingTransaction.accountId);
      const transactionDate = new Date(existingTransaction.date);
      setDate(transactionDate);
      setTime(transactionDate);

      if (existingTransaction.type === TRANSACTION_TYPES.TRANSFER) {
        setAmount(
          existingTransaction.fromAmount?.toString() ||
            existingTransaction.amount?.toString() ||
            "",
        );
        setCategory("TRANSFER");
        if (existingTransaction.toAccountId) {
          setToAccountId(existingTransaction.toAccountId);
        }
        if (existingTransaction.exchangeRate) {
          setExchangeRate(existingTransaction.exchangeRate.toString());
        }
        if (existingTransaction.toCurrency) {
          setToCurrency(existingTransaction.toCurrency);
        }
        if (
          existingTransaction.convertedAmount ||
          existingTransaction.toAmount
        ) {
          setConvertedAmount(
            (
              existingTransaction.convertedAmount ||
              existingTransaction.toAmount
            )?.toString() || "",
          );
        }
      } else {
        setAmount(existingTransaction.amount?.toString() || "");
      }
    }
  }, [isEditing, existingTransaction]);

  useEffect(() => {
    if (accountId && accounts?.length) {
      const selectedAccount = accounts.find((acc) => acc.id === accountId);
      if (selectedAccount) {
        setCurrency(selectedAccount.currency);
      }
    }
  }, [accountId, accounts]);

  useEffect(() => {
    if (toAccountId && accounts?.length) {
      const selectedToAccount = accounts.find((acc) => acc.id === toAccountId);
      if (selectedToAccount) {
        setToCurrency(selectedToAccount.currency);
      }
    }
  }, [toAccountId, accounts]);

  useEffect(() => {
    if (prefill && !isEditing) {
      if (prefill.type) setType(prefill.type);
      if (prefill.category) setCategory(prefill.category);
      if (prefill.accountId) setAccountId(prefill.accountId);
      if (prefill.amount) setAmount(prefill.amount);
      if (prefill.description) setDescription(prefill.description);
      if (prefill.receiptImage) setReceiptImage(prefill.receiptImage);
      if (prefill.date) {
        setDate(new Date(prefill.date));
        setTime(new Date(prefill.date));
      }
    }
  }, [prefill, isEditing]);

  const pickImage = async (useCamera = false) => {
    setIsProcessingImage(true);
    try {
      // Only the camera needs a permission; the system photo picker shares just the picture chosen.
      if (useCamera) {
        const permissionResult = await ImagePicker.requestCameraPermissionsAsync();
        if (!permissionResult.granted) {
          appAlert("Camera is off", "Allow camera access in the phone's settings to photograph a receipt.");
          return;
        }
      }

      const result = useCamera
        ? await ImagePicker.launchCameraAsync({
            mediaTypes: ["images"],
            allowsEditing: true,
            quality: 0.8,
          })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ["images"],
            allowsEditing: true,
            quality: 0.8,
          });

      if (!result.canceled && result.assets && result.assets[0]) {
        setReceiptImage(await receiptPhoto(result.assets[0].uri));
      }
    } catch (error) {
      console.error("Error picking image:", error);
      appAlert("Could not add the photo", error?.message || "Please try again");
    } finally {
      setIsProcessingImage(false);
    }
  };

  const readFrom = async (from) => {
    setIsScanning(true);
    try {
      const receipt = await scanReceipt(from, userProfile?.displayName);
      if (receipt) {
        setAmount("");
        setDescription("");
        setReceiptImage(null);
        setDate(new Date());
        setTime(new Date());
        setCategory(null);
        setErrors({});
        setScanned(receipt);
        scrollRef.current?.scrollTo({ y: 0 });
      }
    } catch (error) {
      appAlert("This receipt was not read", error?.message || "Please try again");
    } finally {
      setIsScanning(false);
    }
  };

  const removeImage = () => {
    setReceiptImage(null);
  };

  const validateForm = () => {
    const newErrors = {};

    const numericAmount = parseFloat(amount);
    if (
      !amount ||
      amount.trim() === "" ||
      isNaN(numericAmount) ||
      numericAmount <= 0
    ) {
      newErrors.amount = "Please enter a valid amount greater than 0";
    }

    if (type !== TRANSACTION_TYPES.TRANSFER && !category) {
      newErrors.category = "Please select a category";
    }

    if (!accountId) {
      newErrors.accountId = "Please select an account";
    }

    if (type === TRANSACTION_TYPES.TRANSFER) {
      if (!toAccountId) {
        newErrors.toAccountId = "Please select a destination account";
      } else if (accountId === toAccountId) {
        newErrors.toAccountId =
          "Source and destination accounts cannot be the same";
      }

      const numericRate = parseFloat(exchangeRate);
      if (
        !exchangeRate ||
        exchangeRate.trim() === "" ||
        isNaN(numericRate) ||
        numericRate <= 0
      ) {
        newErrors.exchangeRate =
          "Please enter a valid exchange rate greater than 0";
      }

      if (!convertedAmount || parseFloat(convertedAmount) <= 0) {
        newErrors.convertedAmount = "Converted amount must be greater than 0";
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  useEffect(() => {
    if (type !== TRANSACTION_TYPES.TRANSFER) {
      setConvertedAmount("");
      return;
    }

    const numericAmount = parseFloat(amount);
    const numericRate = parseFloat(exchangeRate);

    if (
      !isNaN(numericAmount) &&
      numericAmount > 0 &&
      !isNaN(numericRate) &&
      numericRate > 0
    ) {
      const converted = convertCurrencyTransfer(numericAmount, numericRate);
      setConvertedAmount(converted.toFixed(4));
    } else {
      setConvertedAmount("");
    }
  }, [type, amount, exchangeRate]);

  const getSafeExchangeRate = (fromCurrency, toCurrency, rates) => {
    try {
      const rate = getExchangeRate(fromCurrency, toCurrency, rates);
      return rate && !isNaN(parseFloat(rate)) ? parseFloat(rate) : 1;
    } catch (error) {
      console.error("Error getting exchange rate:", error);
      return 1;
    }
  };

  useEffect(() => {
    if (
      type !== TRANSACTION_TYPES.TRANSFER ||
      !accountId ||
      !toAccountId ||
      !exchangeRates ||
      !accounts?.length
    ) {
      return;
    }

    const fromAccount = accounts.find((acc) => acc.id === accountId);
    const toAccount = accounts.find((acc) => acc.id === toAccountId);

    if (!fromAccount || !toAccount) return;

    const rate = getSafeExchangeRate(
      fromAccount.currency,
      toAccount.currency,
      exchangeRates,
    );

    const pair = `${accountId}:${toAccountId}`;
    const savedRate =
      isEditing && existingTransaction?.accountId === accountId && existingTransaction?.toAccountId === toAccountId && existingTransaction?.exchangeRate;
    if (!savedRate) {
      if (!isEditing || ratedPair.current !== pair) setExchangeRate(rateText(rate));
    } else if (ratedPair.current !== pair) {
      setExchangeRate(String(savedRate));
    }
    ratedPair.current = pair;

    setToCurrency(toAccount.currency);
  }, [type, accountId, toAccountId, accounts, exchangeRates, isEditing, existingTransaction]);

  const handleSaveTransaction = async () => {
    if (!validateForm()) {
      return;
    }

    const transfer = type === TRANSACTION_TYPES.TRANSFER;
    const income = type === TRANSACTION_TYPES.INCOME;
    const from = accounts.find((a) => a.id === accountId);
    saveStatus.confirm({
      icon: transfer ? "bank-transfer" : income ? "cash-plus" : "cash-minus",
      title: isEditing ? "Save changes?" : transfer ? "Make this transfer?" : income ? "Add this income?" : "Add this expense?",
      body: from ? `${savedSummary()}\n${transfer ? "From" : income ? "Into" : "From"} ${from.name}` : savedSummary(),
      confirm: { label: isEditing ? "Save" : transfer ? "Transfer" : "Add", icon: "check" },
      onConfirm: proceedWithSaveTransaction,
    });
  };

  const savedSummary = () => {
    const acc = accounts.find((a) => a.id === accountId);
    const what =
      type === TRANSACTION_TYPES.TRANSFER
        ? `To ${accounts.find((a) => a.id === toAccountId)?.name || "another account"}`
        : selectedCategory?.name || (type === TRANSACTION_TYPES.INCOME ? "Income" : "Expense");
    const money = acc ? formatFullCurrency(parseFloat(amount) || 0, acc.currency, acc.symbol) : "";
    return money ? `${what} · ${money}` : what;
  };

  const proceedWithSaveTransaction = async () => {
    setIsSubmitting(true);
    saveStatus.begin({
      title: isEditing ? "Saving changes" : type === TRANSACTION_TYPES.TRANSFER ? "Moving money" : "Saving transaction",
    });

    const finishWithSuccess = () => {
      setIsSubmitting(false);
      saveStatus.succeed({
        title: isEditing ? "Transaction updated" : type === TRANSACTION_TYPES.TRANSFER ? "Transfer done" : "Transaction added",
        body: savedSummary(),
      });
      navigation.popTo("Main", { screen: "Dashboard", params: { refresh: true } });
      if (!isEditing) countForReview();
    };

    const finishWithError = (message, error) => {
      setIsSubmitting(false);
      saveStatus.fail();
      appAlert("Error", message);
      console.error(message, error);
    };

    const combinedDateTime = new Date(date);
    combinedDateTime.setHours(time.getHours(), time.getMinutes(), time.getSeconds());

    try {
      if (type === TRANSACTION_TYPES.TRANSFER) {
        const fromAccount = accounts.find((acc) => acc.id === accountId);
        const toAccount = accounts.find((acc) => acc.id === toAccountId);

        if (!fromAccount || !toAccount) {
          finishWithError("Source or destination account not found.");
          return;
        }

        const transferData = {
          type: TRANSACTION_TYPES.TRANSFER,
          amount: parseFloat(amount),
          fromAmount: parseFloat(amount),
          toAmount: parseFloat(convertedAmount) || 0,
          description:
            description.trim() ||
            autoDescription(TRANSACTION_TYPES.TRANSFER, { fromAccount, toAccount }),
          category: "TRANSFER",
          accountId: fromAccount.id,
          accountName: fromAccount.name,
          currency: fromAccount.currency,
          symbol: fromAccount.symbol,
          toAccountId: toAccount.id,
          toAccountName: toAccount.name,
          toCurrency: toAccount.currency,
          toSymbol: toAccount.symbol,
          exchangeRate: parseFloat(exchangeRate),
          date: combinedDateTime.toISOString(),
          active: true,
        };

        if (isEditing) {
          updateTransaction(
            {
              transactionId: transactionId,
              updates: transferData,
            },
            {
              onSuccess: finishWithSuccess,
              onError: (error) =>
                finishWithError(
                  "Failed to update transfer. Please try again.",
                  error,
                ),
            },
          );
        } else {
          createTransaction(transferData, {
            onSuccess: finishWithSuccess,
            onError: (error) =>
              finishWithError(
                "Failed to create transfer. Please try again.",
                error,
              ),
          });
        }
      } else {
        const account = accounts.find((acc) => acc.id === accountId);
        if (!account) {
          finishWithError("Selected account not found.");
          return;
        }

        const transactionData = {
          type,
          amount: parseFloat(amount),
          description: description.trim() || autoDescription(type, { category: selectedCategory }),
          category,
          categoryName: selectedCategory?.name || "",
          accountId,
          accountName: account.name,
          currency: account.currency,
          symbol: account.symbol,
          date: combinedDateTime.toISOString(),
          active: true,
          ...(receiptImage && { receiptImage }),
        };

        if (isEditing) {
          updateTransaction(
            {
              transactionId: transactionId,
              updates: transactionData,
            },
            {
              onSuccess: finishWithSuccess,
              onError: (error) =>
                finishWithError(
                  "Failed to update transaction. Please try again.",
                  error,
                ),
            },
          );
        } else {
          createTransaction(transactionData, {
            onSuccess: finishWithSuccess,
            onError: (error) =>
              finishWithError(
                "Failed to add transaction. Please try again.",
                error,
              ),
          });
        }
      }
    } catch (error) {
      finishWithError("An unexpected error occurred. Please try again.", error);
    }
  };

  const onDateChange = (event, selectedDate) => {
    if (Platform.OS === "android") {
      setShowDatePicker(false);
    }
    if (selectedDate) {
      setDate(selectedDate);
    }
  };

  const onTimeChange = (event, selectedTime) => {
    if (Platform.OS === "android") {
      setShowTimePicker(false);
    }
    if (selectedTime) {
      setTime(selectedTime);
    }
  };

  const formatDateTime = () => {
    const dateStr = formatDate(date);
    const timeStr = time.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
    });
    return `${dateStr} at ${timeStr}`;
  };

  const getCurrentExchangeRateText = () => {
    if (!currency || !toCurrency || !exchangeRates) {
      return "Select both accounts to see current exchange rate";
    }

    try {
      const rate = getSafeExchangeRate(currency, toCurrency, exchangeRates);
      return `Current rate: 1 ${currency} = ${rateText(rate)} ${toCurrency}`;
    } catch (error) {
      return "Unable to fetch current exchange rate";
    }
  };

  const getTypeColor = (transactionType) => {
    if (transactionType === TRANSACTION_TYPES.INCOME)
      return theme.colors.success;
    if (transactionType === TRANSACTION_TYPES.EXPENSE)
      return theme.colors.error;
    return theme.colors.primary;
  };

  if ((isEditing && transactionLoading) || accountsLoading) {
    return (
      <View style={styles.loadingContainer}>
        <AppLoader
          message={isEditing ? "Loading transaction" : "Loading accounts"}
        />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <MaterialCommunityIcons
              name="arrow-left"
              size={22}
              color={theme.colors.onSurface}
            />
          </TouchableOpacity>
          <View style={styles.titleContainer}>
            <Text style={styles.title}>
              {isEditing ? "Edit transaction" : "Add transaction"}
            </Text>
          </View>
          {!isEditing && canReadReceipts && (
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => setScanOpen(true)}
              disabled={isScanning}
              accessibilityRole="button"
              accessibilityLabel="Scan a receipt"
            >
              <MaterialCommunityIcons name="line-scan" size={22} color={theme.colors.onSurface} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      <ScanDialog visible={scanOpen} onSelect={readFrom} onClose={() => setScanOpen(false)} />

      {isScanning && <AppLoader message="Reading the receipt" />}

      {isSubmitting && (
        <AppLoader
          message={
            isEditing ? "Updating transaction" : "Adding transaction"
          }
        />
      )}

      <ScrollView
        ref={scrollRef}
        style={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Columns flush>
          <Column flush>
            <View style={styles.typeSection}>
              <View style={styles.tabContainer}>
                {[
                  {
                    type: TRANSACTION_TYPES.INCOME,
                    label: "Income",
                    icon: "arrow-up",
                  },
                  {
                    type: TRANSACTION_TYPES.EXPENSE,
                    label: "Expense",
                    icon: "arrow-down",
                  },
                  {
                    type: TRANSACTION_TYPES.TRANSFER,
                    label: "Transfer",
                    icon: "swap-horizontal",
                  },
                ].map((item) => (
                  <TouchableOpacity
                    key={item.type}
                    style={[
                      styles.tab,
                      type === item.type && [
                        styles.selectedTab,
                        { backgroundColor: getTypeColor(item.type) },
                      ],
                    ]}
                    onPress={() => {
                      setType(item.type);
                      if (item.type === TRANSACTION_TYPES.TRANSFER) {
                        setCategory("TRANSFER");
                        setDescription("");
                      } else {
                        setCategory(null);
                      }
                    }}
                    disabled={isEditing}
                  >
                    <MaterialCommunityIcons
                      name={item.icon}
                      size={18}
                      color={
                        type === item.type
                          ? theme.colors.onPrimary
                          : theme.colors.onSurfaceVariant
                      }
                    />
                    <Text
                      style={[
                        styles.tabText,
                        type === item.type && styles.selectedTabText,
                      ]}
                    >
                      {item.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              {isEditing && (
                <Text style={styles.helperText}>
                  Transaction type cannot be changed when editing
                </Text>
              )}
            </View>

            {fromReceipt && (
              <View style={styles.section}>
                <Text style={styles.helperText}>
                  {`Filled in from your ${prefill.provider ? `${prefill.provider} ` : ""}receipt. Check it against the original, and whether it is income or an expense.`}
                </Text>
                {receiptWarnings.map((warning) => (
                  <Text key={warning} style={styles.errorText}>{warning}</Text>
                ))}
              </View>
            )}

            <View style={styles.amountCard}>
              <Text style={styles.amountLabel}>
                Amount {currency && `(${currency})`}
              </Text>
              <View style={styles.amountInputContainer}>
                <Text
                  style={[styles.currencySymbol, { color: getTypeColor(type) }]}
                >
                  {type === TRANSACTION_TYPES.INCOME
                    ? "+"
                    : type === TRANSACTION_TYPES.EXPENSE
                      ? "-"
                      : ""}
                </Text>
                <TextInput
                  value={amount}
                  onChangeText={(text) => {
                    setAmount(text.replace(/[^0-9.]/g, ""));
                    if (errors.amount)
                      setErrors((prev) => ({ ...prev, amount: null }));
                  }}
                  keyboardType="decimal-pad"
                  placeholder="0.00"
                  style={styles.amountInput}
                  placeholderTextColor={theme.colors.onSurfaceVariant}
                />
              </View>
              {errors.amount && (
                <Text style={styles.errorText}>{errors.amount}</Text>
              )}
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionLabel}>
                {type === TRANSACTION_TYPES.TRANSFER ? "From account" : "Account"}
              </Text>
              <TouchableOpacity
                style={[
                  styles.selectorButton,
                  errors.accountId && styles.inputError,
                ]}
                onPress={() => {
                  setActiveAccountField(
                    type === TRANSACTION_TYPES.TRANSFER ? "from" : "main",
                  );
                  setShowAccountPicker(true);
                }}
              >
                {accountId ? (
                  (() => {
                    const acc = accounts.find((a) => a.id === accountId);
                    return (
                      <>
                        <View
                          style={[
                            styles.selectorIcon,
                            { backgroundColor: theme.colors.primaryContainer },
                          ]}
                        >
                          <MaterialCommunityIcons
                            name="wallet"
                            size={20}
                            color={theme.colors.primary}
                          />
                        </View>
                        <View style={styles.selectorTextContainer}>
                          <Text style={styles.selectorText}>
                            {acc?.name || "Unknown account"}
                          </Text>
                          {acc && (
                            <Text style={styles.selectorSubtext}>
                              {acc.currency}
                            </Text>
                          )}
                        </View>
                      </>
                    );
                  })()
                ) : (
                  <>
                    <View
                      style={[
                        styles.selectorIcon,
                        { backgroundColor: theme.colors.surfaceVariant },
                      ]}
                    >
                      <MaterialCommunityIcons
                        name="wallet-outline"
                        size={20}
                        color={theme.colors.onSurfaceVariant}
                      />
                    </View>
                    <Text style={styles.selectorPlaceholder}>
                      Select an account
                    </Text>
                  </>
                )}
                <MaterialCommunityIcons
                  name="chevron-right"
                  size={22}
                  color={theme.colors.onSurfaceVariant}
                />
              </TouchableOpacity>
              {errors.accountId && (
                <Text style={styles.errorText}>{errors.accountId}</Text>
              )}
              {renderRecentAccounts("main")}

              {type === TRANSACTION_TYPES.TRANSFER && (
                <View style={{ marginTop: 16 }}>
                  <Text style={styles.sectionLabel}>To account</Text>
                  <TouchableOpacity
                    style={[
                      styles.selectorButton,
                      errors.toAccountId && styles.inputError,
                    ]}
                    onPress={() => {
                      setActiveAccountField("to");
                      setShowAccountPicker(true);
                    }}
                  >
                    {toAccountId ? (
                      (() => {
                        const acc = accounts.find((a) => a.id === toAccountId);
                        return (
                          <>
                            <View
                              style={[
                                styles.selectorIcon,
                                { backgroundColor: theme.colors.surfaceVariant },
                              ]}
                            >
                              <MaterialCommunityIcons
                                name="wallet-plus"
                                size={20}
                                color={theme.colors.onSurfaceVariant}
                              />
                            </View>
                            <View style={styles.selectorTextContainer}>
                              <Text style={styles.selectorText}>
                                {acc?.name || "Unknown account"}
                              </Text>
                              {acc && (
                                <Text style={styles.selectorSubtext}>
                                  {acc.currency}
                                </Text>
                              )}
                            </View>
                          </>
                        );
                      })()
                    ) : (
                      <>
                        <View
                          style={[
                            styles.selectorIcon,
                            { backgroundColor: theme.colors.surfaceVariant },
                          ]}
                        >
                          <MaterialCommunityIcons
                            name="wallet-plus-outline"
                            size={20}
                            color={theme.colors.onSurfaceVariant}
                          />
                        </View>
                        <Text style={styles.selectorPlaceholder}>
                          Select destination account
                        </Text>
                      </>
                    )}
                    <MaterialCommunityIcons
                      name="chevron-right"
                      size={22}
                      color={theme.colors.onSurfaceVariant}
                    />
                  </TouchableOpacity>
                  {errors.toAccountId && (
                    <Text style={styles.errorText}>{errors.toAccountId}</Text>
                  )}
                  {renderRecentAccounts("to")}
                </View>
              )}
            </View>
          </Column>
          <Column flush>
            {type !== TRANSACTION_TYPES.TRANSFER && (
              <View style={styles.section}>
                <Text style={styles.sectionLabel}>Category</Text>
                <TouchableOpacity
                  style={[
                    styles.categorySelector,
                    errors.category && styles.inputError,
                  ]}
                  onPress={() => setShowCategoryPicker(true)}
                >
                  {selectedCategory ? (
                    <>
                      <View
                        style={[
                          styles.categorySelectorIcon,
                          {
                            backgroundColor:
                              selectedCategory.type === TRANSACTION_TYPES.INCOME
                                ? theme.colors.successContainer
                                : theme.colors.errorContainer,
                          },
                        ]}
                      >
                        <MaterialCommunityIcons
                          name={selectedCategory.icon || "shape"}
                          size={20}
                          color={
                            selectedCategory.type === TRANSACTION_TYPES.INCOME
                              ? theme.colors.success
                              : theme.colors.error
                          }
                        />
                      </View>
                      <Text style={styles.categorySelectorText}>
                        {selectedCategory.name}
                      </Text>
                    </>
                  ) : (
                    <>
                      <View
                        style={[
                          styles.categorySelectorIcon,
                          { backgroundColor: theme.colors.surfaceVariant },
                        ]}
                      >
                        <MaterialCommunityIcons
                          name="shape-outline"
                          size={20}
                          color={theme.colors.onSurfaceVariant}
                        />
                      </View>
                      <Text style={styles.categorySelectorPlaceholder}>
                        Select a category
                      </Text>
                    </>
                  )}
                  <MaterialCommunityIcons
                    name="chevron-right"
                    size={22}
                    color={theme.colors.onSurfaceVariant}
                  />
                </TouchableOpacity>
                {errors.category && (
                  <Text style={styles.errorText}>{errors.category}</Text>
                )}
              </View>
            )}

            <CategoryPicker
              visible={showCategoryPicker}
              onClose={() => setShowCategoryPicker(false)}
              onSelect={(cat) => {
                setCategory(cat.id);
                if (errors.category)
                  setErrors((prev) => ({ ...prev, category: null }));
              }}
              selectedId={category}
              type={type}
            />

            <AppModal
              visible={showAccountPicker}
              onRequestClose={() => setShowAccountPicker(false)}
              animationType="slide"
              presentationStyle="pageSheet"
            >
              <View
                style={[
                  styles.fullModalOverlay,
                gutter,
                  { paddingTop: Platform.OS === "android" ? 40 : 0 },
                ]}
              >
                <View style={styles.fullModalHeader}>
                  <TouchableOpacity
                    style={styles.closeButton}
                    onPress={() => setShowAccountPicker(false)}
                  >
                    <MaterialCommunityIcons
                      name="arrow-left"
                      size={24}
                      color={theme.colors.onSurface}
                    />
                  </TouchableOpacity>
                  <View style={styles.headerTitleContainer}>
                    <Text style={styles.fullModalTitle}>Select account</Text>
                  </View>
                </View>

                <SearchField value={accountSearchText} onChangeText={setAccountSearchText} placeholder="Search accounts" style={{ margin: 16 }} />

                <FlatList
                  data={filteredAccounts}
                  keyExtractor={(item) => item.id}
                  renderItem={({ item }) => {
                    const isActive =
                      (activeAccountField === "to" && toAccountId === item.id) ||
                      (activeAccountField !== "to" && accountId === item.id);

                    return (
                      <TouchableOpacity
                        style={[
                          styles.accountItem,
                          isActive && styles.accountItemSelected,
                        ]}
                        onPress={() => {
                          if (activeAccountField === "to") {
                            setToAccountId(item.id);
                            if (errors.toAccountId)
                              setErrors((prev) => ({ ...prev, toAccountId: null }));
                          } else {
                            setAccountId(item.id);
                            if (errors.accountId)
                              setErrors((prev) => ({ ...prev, accountId: null }));
                          }
                          setShowAccountPicker(false);
                        }}
                      >
                        <View
                          style={[
                            styles.accountIcon,
                            { backgroundColor: theme.colors.primaryContainer },
                          ]}
                        >
                          <MaterialCommunityIcons
                            name="wallet"
                            size={24}
                            color={theme.colors.primary}
                          />
                        </View>
                        <View style={styles.accountInfo}>
                          <Text
                            style={[
                              styles.accountName,
                              isActive && styles.accountNameSelected,
                            ]}
                          >
                            {item.name}
                          </Text>
                          <Text style={styles.accountCurrency}>
                            {item.currency}
                          </Text>
                        </View>
                        {isActive && (
                          <MaterialCommunityIcons
                            name="check-circle"
                            size={24}
                            color={theme.colors.primary}
                          />
                        )}
                      </TouchableOpacity>
                    );
                  }}
                  contentContainerStyle={styles.listContent}
                  showsVerticalScrollIndicator={false}
                  ListEmptyComponent={
                    <View style={styles.emptyState}>
                      <MaterialCommunityIcons
                        name="wallet-outline"
                        size={48}
                        color={theme.colors.onSurfaceVariant}
                      />
                      <Text style={styles.emptyText}>No accounts found</Text>
                    </View>
                  }
                />
              </View>
            </AppModal>

            {type === TRANSACTION_TYPES.TRANSFER && (
              <>
                <View style={styles.section}>
                  <Text style={styles.sectionLabel}>Exchange rate</Text>
                  <TextInput
                    value={exchangeRate}
                    onChangeText={(text) => {
                      setExchangeRate(text.replace(/[^0-9.]/g, ""));
                      if (errors.exchangeRate)
                        setErrors((prev) => ({ ...prev, exchangeRate: null }));
                    }}
                    keyboardType="decimal-pad"
                    placeholder="1.00"
                    style={[styles.input, errors.exchangeRate && styles.inputError]}
                    placeholderTextColor={theme.colors.onSurfaceVariant}
                  />
                  {errors.exchangeRate && (
                    <Text style={styles.errorText}>{errors.exchangeRate}</Text>
                  )}
                  <Text style={styles.helperText}>
                    {getCurrentExchangeRateText()}
                  </Text>
                </View>

                <View style={styles.section}>
                  <Text style={styles.sectionLabel}>
                    Amount To Transfer {toCurrency && `(${toCurrency})`}
                  </Text>
                  <TextInput
                    value={convertedAmount || ""}
                    editable={false}
                    placeholder="0.00"
                    style={[styles.input, styles.readOnlyInput]}
                    placeholderTextColor={theme.colors.onSurfaceVariant}
                  />
                  {errors.convertedAmount && (
                    <Text style={styles.errorText}>{errors.convertedAmount}</Text>
                  )}
                  <Text style={styles.helperText}>
                    This amount will be deposited in the destination account
                  </Text>
                </View>
              </>
            )}

            <View style={styles.section}>
              <Text style={styles.sectionLabel}>Date & time</Text>
              <View style={styles.dateTimeRow}>
                <TouchableOpacity
                  style={styles.dateTimeCard}
                  onPress={() => setShowDatePicker(true)}
                >
                  <View
                    style={[
                      styles.dateTimeIconContainer,
                      { backgroundColor: theme.colors.primaryContainer },
                    ]}
                  >
                    <MaterialCommunityIcons
                      name="calendar"
                      size={18}
                      color={theme.colors.primary}
                    />
                  </View>
                  <View style={styles.dateTimeInfo}>
                    <Text style={styles.dateTimeLabel}>Date</Text>
                    <Text style={styles.dateTimeValue}>
                      {date.toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </Text>
                  </View>
                  <MaterialCommunityIcons
                    name="chevron-right"
                    size={20}
                    color={theme.colors.onSurfaceVariant}
                  />
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.dateTimeCard}
                  onPress={() => setShowTimePicker(true)}
                >
                  <View
                    style={[
                      styles.dateTimeIconContainer,
                      { backgroundColor: theme.colors.primaryContainer },
                    ]}
                  >
                    <MaterialCommunityIcons
                      name="clock-outline"
                      size={18}
                      color={theme.colors.primary}
                    />
                  </View>
                  <View style={styles.dateTimeInfo}>
                    <Text style={styles.dateTimeLabel}>Time</Text>
                    <Text style={styles.dateTimeValue}>
                      {time.toLocaleTimeString("en-US", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </Text>
                  </View>
                  <MaterialCommunityIcons
                    name="chevron-right"
                    size={20}
                    color={theme.colors.onSurfaceVariant}
                  />
                </TouchableOpacity>
              </View>
            </View>

            {type !== TRANSACTION_TYPES.TRANSFER && (
              <View style={styles.section}>
                <Text style={styles.sectionLabel}>Receipt Photo (Optional)</Text>
                {receiptImage ? (
                  <View style={styles.imagePreviewContainer}>
                    <Image
                      source={{ uri: receiptImage }}
                      style={styles.imagePreview}
                      resizeMode="cover"
                    />
                    <TouchableOpacity
                      style={styles.removeImageButton}
                      onPress={removeImage}
                    >
                      <MaterialCommunityIcons
                        name="close-circle"
                        size={28}
                        color={theme.colors.error}
                      />
                    </TouchableOpacity>
                  </View>
                ) : (
                  <View style={styles.imagePickerRow}>
                    <TouchableOpacity
                      style={styles.imagePickerButton}
                      onPress={() => pickImage(true)}
                      disabled={isProcessingImage}
                    >
                      <View
                        style={[
                          styles.imagePickerIcon,
                          { backgroundColor: theme.colors.primaryContainer },
                        ]}
                      >
                        <MaterialCommunityIcons
                          name="camera"
                          size={22}
                          color={theme.colors.primary}
                        />
                      </View>
                      <Text style={styles.imagePickerText}>Camera</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.imagePickerButton}
                      onPress={() => pickImage(false)}
                      disabled={isProcessingImage}
                    >
                      <View
                        style={[
                          styles.imagePickerIcon,
                          { backgroundColor: theme.colors.secondaryContainer },
                        ]}
                      >
                        <MaterialCommunityIcons
                          name="image"
                          size={22}
                          color={theme.colors.secondary}
                        />
                      </View>
                      <Text style={styles.imagePickerText}>Gallery</Text>
                    </TouchableOpacity>
                  </View>
                )}
                {isProcessingImage && (
                  <View style={styles.processingOverlay}>
                    <Text style={styles.processingText}>Processing image...</Text>
                  </View>
                )}
              </View>
            )}

            <View style={styles.section}>
              <Text style={styles.sectionLabel}>Description (optional)</Text>
              <TextInput
                value={description}
                multiline
                onChangeText={(text) => {
                  setDescription(text);
                  if (errors.description)
                    setErrors((prev) => ({ ...prev, description: null }));
                }}
                placeholder="Leave empty and we'll write one for you"
                style={[
                  styles.input,
                  styles.multilineInput,
                  errors.description && styles.inputError,
                ]}
                placeholderTextColor={theme.colors.onSurfaceVariant}
              />
              {errors.description && (
                <Text style={styles.errorText}>{errors.description}</Text>
              )}
            </View>

            <View style={styles.actions}>
              <TouchableOpacity
                style={[styles.button, styles.cancelButton]}
                onPress={() => navigation.goBack()}
                disabled={isSubmitting}
                accessibilityRole="button"
                accessibilityLabel="Cancel"
              >
                <MaterialCommunityIcons name="close" size={18} color={theme.colors.error} />
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.button,
                  styles.submitButton,
                  { backgroundColor: theme.colors.primary },
                  { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
                ]}
                onPress={handleSaveTransaction}
                disabled={isSubmitting}
              >
                <MaterialCommunityIcons
                  name={isEditing ? "content-save-outline" : type === TRANSACTION_TYPES.TRANSFER ? "swap-horizontal" : "check"}
                  size={18}
                  color={theme.colors.onPrimary}
                />
                <Text
                  style={[
                    styles.submitButtonText,
                    { color: theme.colors.onPrimary },
                  ]}
                >
                  {isEditing
                    ? "Update"
                    : type === TRANSACTION_TYPES.TRANSFER
                      ? "Add transfer"
                      : "Add transaction"}
                </Text>
              </TouchableOpacity>
            </View>
          </Column>
        </Columns>
      </ScrollView>

      <DatePickerModal
        isVisible={showDatePicker}
        onClose={() => setShowDatePicker(false)}
        onConfirm={(selectedDate) => {
          onDateChange(null, selectedDate);
          setShowDatePicker(false);
        }}
        initialDate={date}
        mode="date"
      />

      <DatePickerModal
        isVisible={showTimePicker}
        onClose={() => setShowTimePicker(false)}
        onConfirm={(selectedDate) => {
          onTimeChange(null, selectedDate);
          setShowTimePicker(false);
        }}
        initialDate={time}
        mode="time"
      />

    </KeyboardAvoidingView>
  );
};

const getStyles = (theme) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    header: {
      backgroundColor: theme.colors.background,
      paddingTop: 8,
      paddingBottom: 12,
    },
    headerContent: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 12,
    },
    backButton: {
      width: 40,
      height: 40,
      borderRadius: 12,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: theme.colors.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.colors.outline,
    },
    titleContainer: {
      flex: 1,
      alignItems: "center",
    },
    title: {
      fontSize: 18,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
    },
    subtitle: {
      fontSize: 12,
      color: theme.colors.onSurfaceVariant,
      marginTop: 2,
    },
    content: {
      flex: 1,
      paddingHorizontal: 16,
    },
    loadingContainer: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: theme.colors.background,
    },

    typeSection: {
      marginBottom: 20,
    },
    tabContainer: {
      flexDirection: "row",
      gap: 8,
    },
    tab: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.colors.surfaceVariant,
      height: 44,
      borderRadius: 12,
      gap: 8,
    },
    selectedTab: {},
    tabText: {
      fontFamily: type.uiMedium,
      fontSize: 12,
      color: theme.colors.onSurfaceVariant,
    },
    selectedTabText: {
      color: theme.colors.onPrimary,
    },

    amountCard: {
      backgroundColor: theme.colors.surface,
      borderRadius: 16,
      padding: 20,
      marginBottom: 20,
      borderWidth: 1,
      borderColor: theme.colors.outline + "30",
    },
    amountLabel: {
      fontSize: 12,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurfaceVariant,
      marginBottom: 12,
    },
    amountInputContainer: {
      flexDirection: "row",
      alignItems: "center",
    },
    currencySymbol: {
      fontSize: 28,
      fontFamily: type.uiMedium,
      marginRight: 8,
    },
    amountInput: {
      flex: 1,
      fontSize: 32,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
      padding: 0,
    },

    section: {
      marginBottom: 16,
    },
    sectionLabel: {
      fontSize: 13,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
      marginBottom: 8,
    },
    input: {
      backgroundColor: theme.colors.surface,
      fontSize: 14,
      borderWidth: 1,
      borderColor: theme.colors.outline + "50",
      borderRadius: 12,
      paddingHorizontal: 16,
      height: 48,
      color: theme.colors.onSurface,
    },
    readOnlyInput: {
      backgroundColor: theme.colors.surfaceVariant,
      color: theme.colors.onSurfaceVariant,
    },
    multilineInput: {
      minHeight: 80,
      paddingTop: 16,
      paddingBottom: 16,
      textAlignVertical: "top",
    },
    inputError: {
      borderColor: theme.colors.error,
    },
    helperText: {
      fontSize: 11,
      color: theme.colors.onSurfaceVariant,
      marginTop: 8,
    },
    errorText: {
      color: theme.colors.error,
      fontSize: 11,
      marginTop: 4,
    },

    dropdown: {
      height: 48,
      borderColor: theme.colors.outline + "50",
      borderWidth: 1,
      borderRadius: 12,
      paddingHorizontal: 16,
      backgroundColor: theme.colors.surface,
    },
    dropdownContainer: {
      backgroundColor: theme.colors.surface,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.colors.outline + "30",
      marginTop: 4,
      overflow: "hidden",
    },
    dropdownItemContainer: {
      backgroundColor: "transparent",
    },
    dropdownPlaceholder: {
      fontSize: 14,
      color: theme.colors.onSurfaceVariant,
    },
    dropdownSelected: {
      fontSize: 14,
      color: theme.colors.onSurface,
      fontFamily: type.uiMedium,
    },
    dropdownItemText: {
      fontSize: 14,
      color: theme.colors.onSurface,
    },
    dropdownSearch: {
      height: 40,
      borderColor: theme.colors.outline + "30",
      fontSize: 14,
      backgroundColor: theme.colors.surfaceVariant,
      borderRadius: 8,
      marginHorizontal: 8,
      marginTop: 8,
      marginBottom: 4,
      color: theme.colors.onSurface,
    },
    dropdownCustomItem: {
      flexDirection: "row",
      alignItems: "center",
      padding: 12,
      marginHorizontal: 8,
      marginVertical: 2,
      borderRadius: 8,
    },
    dropdownCustomItemSelected: {
      backgroundColor: theme.colors.primary,
    },
    dropdownCustomItemText: {
      fontSize: 14,
      color: theme.colors.onSurface,
    },
    dropdownCustomItemTextSelected: {
      color: theme.colors.onPrimary,
      fontFamily: type.uiMedium,
    },

    dateTimeRow: {
      flexDirection: "row",
      gap: 12,
    },
    dateTimeCard: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: theme.colors.surface,
      borderRadius: 12,
      padding: 12,
      borderWidth: 1,
      borderColor: theme.colors.outline + "30",
    },
    dateTimeIconContainer: {
      width: 36,
      height: 36,
      borderRadius: 10,
      justifyContent: "center",
      alignItems: "center",
      marginRight: 12,
    },
    dateTimeInfo: {
      flex: 1,
    },
    dateTimeLabel: {
      fontSize: 10,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurfaceVariant,
      marginBottom: 2,
    },
    dateTimeValue: {
      fontSize: 13,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
    },

    pickerModal: {
      backgroundColor: theme.colors.surface,
      marginHorizontal: 20,
      borderRadius: 20,
      padding: 20,
    },
    pickerHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 16,
    },
    pickerTitle: {
      fontSize: 16,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
    },
    datePicker: {
      width: "100%",
    },
    timePicker: {
      width: "100%",
    },
    pickerDoneButton: {
      marginTop: 16,
      paddingVertical: 16,
      borderRadius: 12,
      alignItems: "center",
    },
    pickerDoneButtonText: {
      fontSize: 14,
      fontFamily: type.uiMedium,
    },

    actions: {
      flexDirection: "row",
      gap: 12,
      marginTop: 4,
      marginBottom: 32,
    },
    button: {
      flex: 1,
      borderRadius: 12,
      height: 48,
      justifyContent: "center",
      alignItems: "center",
    },
    cancelButton: {
      flexDirection: "row",
      gap: 8,
      backgroundColor: theme.colors.errorContainer,
    },
    submitButton: {},
    cancelButtonText: {
      fontFamily: type.uiMedium,
      fontSize: 14,
      color: theme.colors.error,
    },
    submitButtonText: {
      fontFamily: type.uiMedium,
      fontSize: 14,
    },

    categorySelector: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: theme.colors.surface,
      borderRadius: 12,
      paddingVertical: 16,
      paddingHorizontal: 16,
      borderWidth: 1,
      borderColor: theme.colors.outline + "40",
    },
    categorySelectorIcon: {
      width: 36,
      height: 36,
      borderRadius: 10,
      justifyContent: "center",
      alignItems: "center",
      marginRight: 12,
    },
    categorySelectorText: {
      flex: 1,
      fontSize: 14,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
    },
    categorySelectorPlaceholder: {
      flex: 1,
      fontSize: 14,
      color: theme.colors.onSurfaceVariant,
    },

    imagePreviewContainer: {
      position: "relative",
      alignSelf: "center",
      marginTop: 8,
    },
    imagePreview: {
      width: 200,
      height: 150,
      borderRadius: 16,
    },
    removeImageButton: {
      position: "absolute",
      top: -10,
      right: -10,
      backgroundColor: theme.colors.surface,
      borderRadius: 16,
    },
    imagePickerRow: {
      flexDirection: "row",
      gap: 16,
      marginTop: 8,
    },
    imagePickerButton: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: theme.colors.surface,
      padding: 16,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.colors.outline + "40",
      gap: 12,
    },
    imagePickerIcon: {
      width: 40,
      height: 40,
      borderRadius: 10,
      justifyContent: "center",
      alignItems: "center",
    },
    imagePickerText: {
      fontSize: 13,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
    },
    processingOverlay: {
      marginTop: 12,
      alignItems: "center",
    },
    processingText: {
      fontSize: 12,
      color: theme.colors.onSurfaceVariant,
    },
    selectorButton: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: theme.colors.surface,
      borderRadius: 12,
      padding: 12,
      borderWidth: 1,
      borderColor: theme.colors.outline + "30",
    },
    selectorIcon: {
      width: 40,
      height: 40,
      borderRadius: 12,
      justifyContent: "center",
      alignItems: "center",
      marginRight: 12,
    },
    selectorTextContainer: {
      flex: 1,
    },
    selectorText: {
      fontSize: 16,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
    },
    selectorSubtext: {
      fontSize: 12,
      color: theme.colors.onSurfaceVariant,
    },
    selectorPlaceholder: {
      flex: 1,
      fontSize: 16,
      color: theme.colors.onSurfaceVariant,
    },
    fullModalOverlay: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    fullModalHeader: {
      flexDirection: "row",
      alignItems: "center",
      padding: 16,
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.outline + "30",
    },
    closeButton: {
      width: 40,
      height: 40,
      borderRadius: 12,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: theme.colors.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.colors.outline,
    },
    fullModalTitle: {
      fontSize: 18,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
    },
    headerTitleContainer: {
      flex: 1,
      alignItems: "center",
    },
    searchWrapper: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: theme.colors.surfaceVariant + "40",
      margin: 16,
      paddingHorizontal: 12,
      borderRadius: 12,
      height: 48,
    },
    searchInput: {
      flex: 1,
      marginLeft: 8,
      fontSize: 16,
      color: theme.colors.onSurface,
    },
    listContent: {
      paddingHorizontal: 16,
      paddingBottom: 40,
    },
    accountItem: {
      flexDirection: "row",
      alignItems: "center",
      padding: 16,
      backgroundColor: theme.colors.surface,
      borderRadius: 16,
      marginBottom: 8,
      borderWidth: 1,
      borderColor: theme.colors.outline + "20",
    },
    accountItemSelected: {
      borderColor: theme.colors.primary,
      backgroundColor: theme.colors.primaryContainer + "20",
    },
    accountIcon: {
      width: 48,
      height: 48,
      borderRadius: 16,
      justifyContent: "center",
      alignItems: "center",
      marginRight: 16,
    },
    accountInfo: {
      flex: 1,
    },
    accountName: {
      fontSize: 16,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
      marginBottom: 2,
    },
    accountNameSelected: {
      color: theme.colors.primary,
    },
    recentRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 8 },
    recentLabel: { fontFamily: type.ui, fontSize: 12, color: theme.colors.onSurfaceVariant },
    recentChip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      height: 32,
      maxWidth: 160,
      paddingHorizontal: 12,
      borderRadius: 10,
      backgroundColor: theme.colors.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.colors.outline,
    },
    recentChipOn: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
    recentChipText: { flexShrink: 1, fontFamily: type.ui, fontSize: 13, color: theme.colors.onSurface },
    recentChipCode: { fontFamily: type.monoMedium, fontSize: 12, color: theme.colors.onSurfaceVariant },
    recentChipTextOn: { color: theme.colors.onPrimary },
    accountCurrency: {
      fontSize: 13,
      color: theme.colors.onSurfaceVariant,
    },
    emptyState: {
      alignItems: "center",
      justifyContent: "center",
      paddingTop: 60,
    },
    emptyText: {
      marginTop: 16,
      fontSize: 16,
      color: theme.colors.onSurfaceVariant,
    },
  });

export default AddTransactionScreen;
