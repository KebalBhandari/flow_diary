import React, { useState, useEffect } from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
  StatusBar,
} from "react-native";
import { Text } from "react-native-paper";
import { TextInput } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { LOCAL_USER } from "../store/authStore";
import { CURRENCY_OPTIONS } from "../utils/currencyConverter";
import CurrencyPickerModal from "../components/CurrencyPickerModal";
import {
  useCreateAccount,
  useUpdateAccount,
} from "../hooks/useAccounts";
import useTheme from "../store/themeStore";
import { useTabletType } from "../hooks/useLayout";
import useAuthStore from "../store/authStore";
import { getAccount } from "../services/dataService";
import AppLoader from "../components/AppLoader";
import { saveStatus } from "../components/SaveDialog";
import { formatFullCurrency } from "../utils/formatters";
import { isLiability } from "../utils/liability";

import { type } from "../config/theme";
import { appAlert } from "../components/Dialog";
const ACCOUNT_TYPES = [
  { id: "checking", name: "Checking", icon: "bank" },
  { id: "savings", name: "Savings", icon: "piggy-bank" },
  { id: "credit", name: "Credit card", icon: "credit-card" },
  { id: "investment", name: "Investment", icon: "chart-line" },
  { id: "cash", name: "Cash", icon: "cash" },
];

const AddAccountScreen = ({ navigation, route }) => {
  const { currentTheme: theme } = useTheme();
  const { accountId, accountData: initialAccountData } = route.params || {};
  const isEditMode = !!accountId;

  const [currency, setCurrency] = useState(() => useAuthStore.getState().userProfile?.currency || "USD");
  const [balance, setBalance] = useState("");
  const [savedBalance, setSavedBalance] = useState(0);
  const [balanceEdited, setBalanceEdited] = useState(false);
  const [accountName, setAccountName] = useState("");
  const [accountType, setAccountType] = useState("checking");
  const [creditLimit, setCreditLimit] = useState("");
  const [statementDay, setStatementDay] = useState("");
  const [errors, setErrors] = useState({});

  const { mutate: createAccount } = useCreateAccount();
  const { mutate: updateAccount } = useUpdateAccount();
  const [currencyPickerOpen, setCurrencyPickerOpen] = useState(false);
  const { userProfile } = useAuthStore();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const user = LOCAL_USER;
  const selectedCurrency = CURRENCY_OPTIONS.find((c) => c.code === currency);
  const isCard = isLiability({ type: accountType });
  const canEditBalance = !isEditMode || isCard;
  const symbol = selectedCurrency?.symbol || currency;
  const keptBalance = String(isCard ? Math.max(0, -savedBalance) : savedBalance);
  const shownBalance = isEditMode && !(isCard && balanceEdited) ? keptBalance : balance;
  const signedBalance = (isCard ? -1 : 1) * (parseFloat(balance) || 0) || 0;

  useEffect(() => {
    const loadAccountData = async () => {
      let data = initialAccountData;
      if (accountId && !data) {
        try {
          data = await getAccount(accountId);
        } catch (error) {
          appAlert("Error", "Could not load account data.");
          navigation.goBack();
          return;
        }
      }

      if (data) {
        setAccountName(data.name || "");
        setAccountType(data.type || "checking");
        setCurrency(data.currency || "USD");
        setSavedBalance(Number(data.currentBalance) || 0);
        setCreditLimit(data.creditLimit ? String(data.creditLimit) : "");
        setStatementDay(data.statementDay ? String(data.statementDay) : "");
      }
    };

    loadAccountData();
  }, [accountId, initialAccountData, navigation, isEditMode]);

  const validateForm = () => {
    const newErrors = {};
    if (!accountName.trim()) {
      newErrors.accountName = "Please enter an account name";
    }
    if ((!isEditMode || (isCard && balanceEdited)) && (!balance || isNaN(parseFloat(balance)))) {
      newErrors.balance = isCard ? "Enter what you owe, or 0" : "Please enter a valid balance";
    } else if (!isEditMode && parseFloat(balance) < 0) {
      newErrors.balance = "Balance cannot be negative";
    }
    if (isCard && creditLimit && !(parseFloat(creditLimit) > 0)) {
      newErrors.creditLimit = "Enter a limit above 0, or leave it empty";
    }
    if (isCard && statementDay && !(Number(statementDay) >= 1 && Number(statementDay) <= 31)) {
      newErrors.statementDay = "Enter a day from 1 to 31";
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const openingLine = () => {
    const name = accountName.trim();
    const amount = formatFullCurrency(parseFloat(balance) || 0, currency, symbol);
    const money = `${symbol === currency ? amount : `${amount} · ${currency}`}${isCard ? " owed" : ""}`;
    return name && name.toUpperCase() !== String(currency).toUpperCase() ? `${name}\n${money}` : money;
  };

  const handleSaveAccount = () => {
    if (!validateForm()) return;

    saveStatus.confirm({
      icon: isEditMode ? "wallet-outline" : "wallet-plus-outline",
      title: isEditMode ? "Save changes?" : "Create this account?",
      body: isEditMode
        ? accountName.trim()
        : openingLine(),
      confirm: { label: isEditMode ? "Save" : "Create", icon: "check" },
      onConfirm: proceedWithSave,
    });
  };

  const proceedWithSave = () => {
    setIsSubmitting(true);
    saveStatus.begin({ title: isEditMode ? "Saving account" : "Creating account" });

    const currencyData = selectedCurrency || {
      code: currency,
      symbol: currency,
      name: currency,
    };

    const cardDetails = {
      creditLimit: isCard ? parseFloat(creditLimit) || null : null,
      statementDay: isCard ? Number(statementDay) || null : null,
    };

    if (isEditMode) {
      const updatedData = {
        name: accountName.trim(),
        type: accountType,
        ...(isCard && balanceEdited && { currentBalance: signedBalance }),
        ...cardDetails,
        updatedAt: new Date().toISOString(),
      };
      updateAccount(
        { accountId, updates: updatedData },
        {
          onSuccess: () => {
            saveStatus.succeed({ title: "Account updated", body: accountName.trim() });
            navigation.popTo("Main", { screen: "Dashboard", params: { refresh: true } });
            setIsSubmitting(false);
          },
          onError: (error) => {
            setIsSubmitting(false);
            saveStatus.fail();
            appAlert("Error", `Failed to update account: ${error.message}`);
          },
        },
      );
    } else {
      const accountData = {
        name: accountName.trim(),
        type: accountType,
        currency,
        ...cardDetails,
        openingBalance: signedBalance,
        currentBalance: signedBalance,
        code: currencyData.code,
        symbol: currencyData.symbol || currencyData.code,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        isActive: true,
      };

      createAccount(
        { accountData },
        {
          onSuccess: () => {
            saveStatus.succeed({ title: "Account created", body: openingLine() });
            navigation.popTo("Main", { screen: "Dashboard", params: { refresh: true } });
            setIsSubmitting(false);
          },
          onError: (error) => {
            setIsSubmitting(false);
            saveStatus.fail();
            let errorMessage = "Failed to create account. Please try again.";
            if (error.code === "permission-denied") {
              errorMessage = "You don't have permission to create accounts.";
            } else if (error.code === "unavailable") {
              errorMessage = "Network error. Please check your connection.";
            } else if (error.code === "duplicate-currency") {
              errorMessage = "You already have an account with this currency.";
            } else if (error.code === "duplicate-name") {
              errorMessage = error.message;
            }
            appAlert("Error", errorMessage);
          },
        },
      );
    }
  };

  const formatBalance = (value) => {
    const cleaned = value.replace(/[^0-9.]/g, "");
    const parts = cleaned.split(".");
    if (parts.length > 2) return parts[0] + "." + parts.slice(1).join("");
    if (parts[1]?.length > 2) return parts[0] + "." + parts[1].slice(0, 2);
    return cleaned;
  };

  const styles = useTabletType(getStyles(theme));

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <StatusBar
        barStyle={theme.isDark ? "light-content" : "dark-content"}
        backgroundColor="transparent"
        translucent
      />

      <View style={styles.header}>
        <View style={styles.headerContent}>
          <TouchableOpacity
            style={styles.headerButton}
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
              {isEditMode ? "Edit account" : "Add account"}
            </Text>
          </View>
        </View>
      </View>

      {isSubmitting && (
        <AppLoader
          message={isEditMode ? "Updating account" : "Creating account"}
        />
      )}

      <ScrollView
        style={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>Account name</Text>
          <View
            style={[
              styles.inputWrapper,
              errors.accountName && styles.inputError,
            ]}
          >
            <MaterialCommunityIcons
              name="card-account-details"
              size={20}
              color={theme.colors.onSurfaceVariant}
              style={styles.inputIcon}
            />
            <TextInput
              value={accountName}
              onChangeText={(text) => {
                setAccountName(text);
                if (errors.accountName) {
                  setErrors((prev) => ({ ...prev, accountName: null }));
                }
              }}
              placeholder="e.g., Main Checking"
              placeholderTextColor={theme.colors.onSurfaceVariant}
              style={styles.input}
            />
          </View>
          {errors.accountName && (
            <Text style={styles.errorText}>{errors.accountName}</Text>
          )}
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>Account type</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.typeContainer}
          >
            {ACCOUNT_TYPES.map((type) => {
              const isSelected = accountType === type.id;
              return (
                <TouchableOpacity
                  key={type.id}
                  onPress={() => setAccountType(type.id)}
                  style={[
                    styles.typeChip,
                    isSelected && styles.typeChipSelected,
                  ]}
                  activeOpacity={0.7}
                >
                  <MaterialCommunityIcons
                    name={type.icon}
                    size={18}
                    color={
                      isSelected
                        ? theme.colors.onPrimary
                        : theme.colors.onSurfaceVariant
                    }
                  />
                  <Text
                    style={[
                      styles.typeChipText,
                      isSelected && styles.typeChipTextSelected,
                    ]}
                  >
                    {type.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>Currency</Text>
          <TouchableOpacity
            style={[styles.currencyField, isEditMode && styles.dropdownDisabled]}
            onPress={() => setCurrencyPickerOpen(true)}
            disabled={isEditMode}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={`Currency, ${selectedCurrency?.name || currency}`}
          >
            <Text style={styles.currencyCode}>{selectedCurrency?.code || "Select"}</Text>
            <Text style={styles.currencyName} numberOfLines={1}>
              {selectedCurrency?.name || ""}
            </Text>
            {!isEditMode && <MaterialCommunityIcons name="chevron-down" size={18} color={theme.colors.onSurfaceVariant} />}
          </TouchableOpacity>
          {isEditMode && (
            <Text style={styles.hintText}>
              Currency cannot be changed after account creation
            </Text>
          )}
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.inputLabel}>{isCard ? "Amount you owe now" : isEditMode ? "Current balance" : "Opening balance"}</Text>
          <View
            style={[
              styles.inputWrapper,
              !canEditBalance && styles.inputDisabled,
              errors.balance && styles.inputError,
            ]}
          >
            <Text style={styles.currencyPrefix}>
              {selectedCurrency?.symbol || "$"}
            </Text>
            <TextInput
              value={shownBalance}
              onChangeText={(text) => {
                setBalance(formatBalance(text));
                setBalanceEdited(true);
                if (errors.balance) {
                  setErrors((prev) => ({ ...prev, balance: null }));
                }
              }}
              keyboardType="decimal-pad"
              placeholder="0.00"
              placeholderTextColor={theme.colors.onSurfaceVariant}
              style={styles.input}
              editable={canEditBalance}
            />
          </View>
          {errors.balance && (
            <Text style={styles.errorText}>{errors.balance}</Text>
          )}
          {!canEditBalance && (
            <Text style={styles.hintText}>
              The balance changes with your transactions
            </Text>
          )}
          {isCard && (
            <Text style={styles.hintText}>
              {isEditMode && savedBalance > 0 && !balanceEdited
                ? `This card is saved with ${formatFullCurrency(savedBalance, currency, symbol)} in your favour. If you owe that money instead, enter the amount here.`
                : "This is money you owe, so it is taken off your total balance. Spending on the card adds to it. Record a card payment as a transfer to this account."}
            </Text>
          )}
          {balance && !isEditMode && !isCard && (
            <Text style={styles.balancePreview}>
              Balance: {selectedCurrency?.symbol}
              {parseFloat(balance || 0).toLocaleString(undefined, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </Text>
          )}
        </View>

        {isCard && (
          <>
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Credit limit (optional)</Text>
              <View style={[styles.inputWrapper, errors.creditLimit && styles.inputError]}>
                <Text style={styles.currencyPrefix}>{symbol}</Text>
                <TextInput
                  value={creditLimit}
                  onChangeText={(text) => {
                    setCreditLimit(formatBalance(text));
                    setErrors((prev) => ({ ...prev, creditLimit: null }));
                  }}
                  keyboardType="decimal-pad"
                  placeholder="0.00"
                  placeholderTextColor={theme.colors.onSurfaceVariant}
                  style={styles.input}
                  accessibilityLabel="Credit limit"
                />
              </View>
              {errors.creditLimit && <Text style={styles.errorText}>{errors.creditLimit}</Text>}
            </View>
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>Statement day (optional)</Text>
              <View style={[styles.inputWrapper, errors.statementDay && styles.inputError]}>
                <MaterialCommunityIcons name="calendar-month-outline" size={20} color={theme.colors.onSurfaceVariant} style={styles.inputIcon} />
                <TextInput
                  value={statementDay}
                  onChangeText={(text) => {
                    setStatementDay(text.replace(/[^0-9]/g, "").slice(0, 2));
                    setErrors((prev) => ({ ...prev, statementDay: null }));
                  }}
                  keyboardType="number-pad"
                  placeholder="Day of the month, 1 to 31"
                  placeholderTextColor={theme.colors.onSurfaceVariant}
                  style={styles.input}
                  accessibilityLabel="Statement day"
                />
              </View>
              {errors.statementDay ? (
                <Text style={styles.errorText}>{errors.statementDay}</Text>
              ) : (
                <Text style={styles.hintText}>The day your card bill is made. Used to show how far into the billing cycle you are.</Text>
              )}
            </View>
          </>
        )}

        <View style={styles.actions}>
          <TouchableOpacity
            style={styles.cancelButton}
            onPress={() => navigation.goBack()}
            disabled={isSubmitting}
          >
            <MaterialCommunityIcons name="close" size={18} color={theme.colors.error} />
            <Text style={styles.cancelButtonText}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.submitButton,
              { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
              (!accountName || (!balance && !isEditMode)) &&
                styles.submitButtonDisabled,
            ]}
            onPress={handleSaveAccount}
            disabled={!accountName || (!balance && !isEditMode) || isSubmitting}
          >
            <MaterialCommunityIcons name={isEditMode ? "content-save-outline" : "check"} size={18} color={theme.colors.onPrimary} />
            <Text style={styles.submitButtonText}>
              {isEditMode ? "Update account" : "Create account"}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <CurrencyPickerModal
        visible={currencyPickerOpen}
        onClose={() => setCurrencyPickerOpen(false)}
        onSelect={(x) => {
          setCurrency(x.code);
          setCurrencyPickerOpen(false);
        }}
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
    headerButton: {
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
    },
    scrollContent: {
      padding: 16,
      paddingBottom: 40,
    },

    inputGroup: {
      marginBottom: 20,
    },
    inputLabel: {
      fontSize: 12,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurfaceVariant,
      marginBottom: 8,
    },
    inputWrapper: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: theme.colors.surface,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.colors.outline + "40",
      paddingHorizontal: 16,
      height: 50,
    },
    inputDisabled: {
      backgroundColor: theme.colors.surfaceVariant,
      opacity: 0.7,
    },
    inputError: {
      borderColor: theme.colors.error,
    },
    inputIcon: {
      marginRight: 12,
    },
    input: {
      flex: 1,
      fontSize: 14,
      color: theme.colors.onSurface,
      height: "100%",
    },
    currencyPrefix: {
      fontSize: 16,
      fontFamily: type.uiMedium,
      color: theme.colors.primary,
      marginRight: 8,
    },
    errorText: {
      color: theme.colors.error,
      fontSize: 12,
      marginTop: 8,
      marginLeft: 4,
    },
    hintText: {
      color: theme.colors.onSurfaceVariant,
      fontSize: 11,
      marginTop: 8,
      marginLeft: 4,
    },
    balancePreview: {
      fontSize: 13,
      color: theme.colors.primary,
      marginTop: 8,
      fontFamily: type.uiMedium,
    },

    typeContainer: {
      gap: 12,
    },
    typeChip: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: theme.colors.surfaceVariant,
      paddingVertical: 12,
      paddingHorizontal: 16,
      borderRadius: 12,
      gap: 8,
    },
    typeChipSelected: {
      backgroundColor: theme.colors.primary,
    },
    typeChipText: {
      fontSize: 13,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurfaceVariant,
    },
    typeChipTextSelected: {
      color: theme.colors.onPrimary,
    },

    currencyField: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      height: 50,
      paddingHorizontal: 16,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.colors.outline + "40",
      backgroundColor: theme.colors.surface,
    },
    currencyCode: { fontFamily: type.monoMedium, fontSize: 15, color: theme.colors.onSurface },
    currencyName: { flex: 1, fontFamily: type.ui, fontSize: 15, color: theme.colors.onSurfaceVariant },
    dropdown: {
      height: 50,
      borderColor: theme.colors.outline + "40",
      borderWidth: 1,
      borderRadius: 12,
      paddingHorizontal: 16,
      backgroundColor: theme.colors.surface,
    },
    dropdownDisabled: {
      backgroundColor: theme.colors.surfaceVariant,
      opacity: 0.7,
    },
    dropdownContainer: {
      backgroundColor: theme.colors.surface,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.colors.outline,
    },
    dropdownPlaceholder: {
      fontSize: 14,
      color: theme.colors.onSurface,
    },
    dropdownSelected: {
      fontSize: 14,
      color: theme.colors.onSurface,
      fontFamily: type.uiMedium,
    },
    dropdownItem: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      padding: 16,
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.outline + "20",
    },
    dropdownText: {
      flex: 1,
    },
    dropdownCode: {
      fontSize: 14,
      fontFamily: type.uiMedium,
      marginBottom: 2,
    },
    dropdownName: {
      fontSize: 12,
    },
    dropdownSymbol: {
      fontSize: 16,
      fontFamily: type.uiMedium,
    },
    dropdownSearch: {
      height: 44,
      borderColor: theme.colors.outline,
      fontSize: 14,
      backgroundColor: theme.colors.surfaceVariant,
      borderRadius: 10,
      margin: 8,
      color: theme.colors.onSurface,
    },

    actions: {
      flexDirection: "row",
      gap: 12,
      marginTop: 20,
    },
    cancelButton: {
      flexDirection: "row",
      gap: 8,
      flex: 1,
      height: 50,
      borderRadius: 16,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: theme.colors.errorContainer,
    },
    cancelButtonText: {
      fontSize: 14,
      fontFamily: type.uiMedium,
      color: theme.colors.error,
    },
    submitButton: {
      flex: 1,
      height: 50,
      borderRadius: 16,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: theme.colors.primary,
    },
    submitButtonDisabled: {
      backgroundColor: theme.colors.outline,
    },
    submitButtonText: {
      fontSize: 14,
      fontFamily: type.uiMedium,
      color: theme.colors.onPrimary,
    },
  });

export default AddAccountScreen;
