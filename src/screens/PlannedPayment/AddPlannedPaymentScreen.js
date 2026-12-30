import React, { useState, useEffect, useMemo } from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
  TextInput,
  FlatList,
} from "react-native";
import { AppModal } from "../../components/AppModal";
import { Text, Button, Switch } from "react-native-paper";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import {
  addPlannedPayment,
  getPlannedPaymentById,
  updatePlannedPayment,
} from "../../services/plannedPaymentService";
import useTheme from "../../store/themeStore";
import { usePickerGutter, useTabletType } from "../../hooks/useLayout";
import { Column, Columns } from "../../components/ui";
import useAuthStore from "../../store/authStore";
import { useAccounts } from "../../hooks/useAccounts";
import { useCategories } from "../../hooks/useCategories";
import { TRANSACTION_TYPES } from "../../config/constants";
import AppLoader from "../../components/AppLoader";
import { saveStatus } from "../../components/SaveDialog";
import { formatFullCurrency } from "../../utils/formatters";
import DatePickerModal from "../../components/DatePickerModal";
import CategoryPicker from "../../components/CategoryPicker";

import { type } from "../../config/theme";
import { appAlert } from "../../components/Dialog";
import { SearchField } from "../../components/SearchField";
const AddPlannedPaymentScreen = ({ navigation, route }) => {
  const { currentTheme: theme } = useTheme();
  const styles = useTabletType(getStyles(theme));
  const gutter = usePickerGutter({ pageSheet: true });
  const { accountId: routeAccountId, paymentId } = route.params || {};
  const isEditing = !!paymentId;

  const [type, setType] = useState(TRANSACTION_TYPES.EXPENSE);
  const [amount, setAmount] = useState("");
  const [paymentName, setPaymentName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState(null);
  const [accountId, setAccountId] = useState(routeAccountId || null);
  const [startDate, setStartDate] = useState(new Date());
  const [endDate, setEndDate] = useState(null);
  const [activeDatePicker, setActiveDatePicker] = useState(null);
  const [paymentType, setPaymentType] = useState("One-time");
  const [frequencyUnit, setFrequencyUnit] = useState("Days");
  const [frequencyValue, setFrequencyValue] = useState("1");
  const [showInDashboard, setShowInDashboard] = useState(true);
  const [autoRecord, setAutoRecord] = useState(false);

  const queryClient = useQueryClient();
  const [saved, setSaved] = useState(null);

  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoading, setIsLoading] = useState(isEditing);
  const [showCategoryPicker, setShowCategoryPicker] = useState(false);
  const [showAccountPicker, setShowAccountPicker] = useState(false);

  const { accounts, isLoading: accountsLoading } = useAccounts();
  const { categories } = useCategories();
  const { user, userProfile } = useAuthStore();

  const selectedCategory = useMemo(() => {
    if (!category) return null;
    return categories.find((cat) => cat.id === category);
  }, [categories, category]);

  const selectedAccount = useMemo(() => {
    if (!accountId) return null;
    return accounts.find((acc) => acc.id === accountId);
  }, [accounts, accountId]);

  const [accountSearchText, setAccountSearchText] = useState("");
  const filteredAccounts = useMemo(() => {
    if (!accountSearchText) return accounts;
    return accounts.filter((a) =>
      a.name.toLowerCase().includes(accountSearchText.toLowerCase()),
    );
  }, [accountSearchText, accounts]);

  useEffect(() => {
    if (isEditing) {
      const fetchPayment = async () => {
        try {
          const payment = await getPlannedPaymentById(paymentId);
          if (payment) {
            setSaved(payment);
            setType(payment.type);
            setAmount(payment.amount.toString());
            setPaymentName(payment.name);
            setCategory(payment.category);
            setAccountId(payment.accountId);
            setStartDate(new Date(payment.date));
            setEndDate(payment.endDate ? new Date(payment.endDate) : null);
            setPaymentType(payment.paymentType);
            setDescription(payment.description || "");
            setFrequencyUnit(payment.frequencyUnit || "Days");
            setFrequencyValue(payment.frequencyValue?.toString() || "1");
            setShowInDashboard(payment.showInDashboard ?? true);
            setAutoRecord(payment.autoRecord ?? false);
          }
        } catch (error) {
          console.error("Error fetching payment:", error);
          appAlert("Error", "Could not load payment details.");
        } finally {
          setIsLoading(false);
        }
      };
      fetchPayment();
    }
  }, [paymentId, isEditing]);

  const frequencyOptions = [
    { label: "Days", value: "Days" },
    { label: "Weeks", value: "Weeks" },
    { label: "Months", value: "Months" },
    { label: "Years", value: "Years" },
  ];

  const validateForm = () => {
    const newErrors = {};
    if (!(parseFloat(amount) > 0)) newErrors.amount = "Please enter a valid amount";
    if (!paymentName.trim())
      newErrors.paymentName = "Please enter a payment name";
    if (!category) newErrors.category = "Please select a category";
    if (!selectedAccount) newErrors.accountId = "Please select an account";
    if (
      paymentType === "Recurring" &&
      (!frequencyValue || parseInt(frequencyValue) <= 0)
    ) {
      newErrors.frequency = "Please enter a valid frequency";
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSavePayment = async () => {
    if (!validateForm()) return;

    const account = accounts.find((acc) => acc.id === accountId);
    const money = account ? formatFullCurrency(parseFloat(amount) || 0, account.currency, account.symbol) : "";
    saveStatus.confirm({
      icon: "calendar-clock",
      title: isEditing ? "Save changes?" : "Plan this payment?",
      body: [paymentName, money].filter(Boolean).join(" · ") + `\n${paymentType === "Recurring" ? `Every ${frequencyValue} ${String(frequencyUnit).toLowerCase()}` : "Once"}, from ${startDate.toLocaleDateString()}`,
      confirm: { label: isEditing ? "Save" : "Plan", icon: "check" },
      onConfirm: proceedWithSavePayment,
    });
  };

  const proceedWithSavePayment = async () => {
    setIsSubmitting(true);

    const account = accounts.find((acc) => acc.id === accountId);

    const paymentData = {
      name: paymentName,
      amount: parseFloat(amount),
      type,
      category,
      accountId,
      currency: account.currency,
      symbol: account.symbol,
      date: startDate.toISOString(),
      paymentType,
      description,
      showInDashboard,
      autoRecord,
      ...(paymentType === "Recurring" && {
        endDate: endDate ? endDate.toISOString() : null,
        frequencyUnit,
        frequencyValue: parseInt(frequencyValue),
      }),
    };

    const day = (value) => (value ? new Date(value).toDateString() : "");
    if (
      saved &&
      (day(saved.date) !== day(startDate) ||
        saved.paymentType !== paymentType ||
        (paymentType === "Recurring" && day(saved.endDate) !== day(endDate)))
    ) {
      paymentData.active = true;
    }

    saveStatus.begin({ title: isEditing ? "Saving payment" : "Planning payment" });
    try {
      if (isEditing) {
        await updatePlannedPayment(paymentId, paymentData);
      } else {
        await addPlannedPayment(user.uid, paymentData);
      }
      queryClient.invalidateQueries({ queryKey: ["plannedPayments"] });
      saveStatus.succeed({ title: isEditing ? "Payment updated" : "Payment planned", body: paymentName });
      navigation.goBack();
    } catch (error) {
      console.error("Error saving payment: ", error);
      saveStatus.fail();
      appAlert("Error", "There was a problem saving the payment.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDateConfirm = (selectedDate) => {
    if (activeDatePicker === "start") {
      setStartDate(selectedDate);
    } else if (activeDatePicker === "end") {
      setEndDate(selectedDate);
    }
    setActiveDatePicker(null);
  };

  if (accountsLoading || isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <AppLoader
          message={isEditing ? "Loading payment" : "Loading accounts"}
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
            style={[
              styles.backButton,
            ]}
            onPress={() => navigation.goBack()}
          >
            <MaterialCommunityIcons
              name="arrow-left"
              size={22}
              color={theme.colors.onSurface}
            />
          </TouchableOpacity>
          <View style={styles.titleContainer}>
            <Text style={styles.headerTitle}>
              {isEditing ? "Edit" : "Add"} Payment
            </Text>
          </View>
        </View>
      </View>

      {isSubmitting && <AppLoader message="Saving payment" />}

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Columns flush>
          <Column flush>
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Transaction type</Text>
              <View style={styles.typeContainer}>
                <TouchableOpacity
                  style={[
                    styles.typeButton,
                    type === TRANSACTION_TYPES.INCOME && {
                      backgroundColor: theme.colors.successContainer,
                      borderColor: theme.colors.success,
                    },
                  ]}
                  onPress={() => {
                    setType(TRANSACTION_TYPES.INCOME);
                    setCategory(null);
                  }}
                >
                  <MaterialCommunityIcons
                    name="arrow-up-circle"
                    size={24}
                    color={
                      type === TRANSACTION_TYPES.INCOME
                        ? theme.colors.success
                        : theme.colors.onSurfaceVariant
                    }
                  />
                  <Text
                    style={[
                      styles.typeButtonText,
                      type === TRANSACTION_TYPES.INCOME && {
                        color: theme.colors.success,
                      },
                    ]}
                  >
                    Income
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.typeButton,
                    type === TRANSACTION_TYPES.EXPENSE && {
                      backgroundColor: theme.colors.errorContainer,
                      borderColor: theme.colors.error,
                    },
                  ]}
                  onPress={() => {
                    setType(TRANSACTION_TYPES.EXPENSE);
                    setCategory(null);
                  }}
                >
                  <MaterialCommunityIcons
                    name="arrow-down-circle"
                    size={24}
                    color={
                      type === TRANSACTION_TYPES.EXPENSE
                        ? theme.colors.error
                        : theme.colors.onSurfaceVariant
                    }
                  />
                  <Text
                    style={[
                      styles.typeButtonText,
                      type === TRANSACTION_TYPES.EXPENSE && {
                        color: theme.colors.error,
                      },
                    ]}
                  >
                    Expense
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Payment details</Text>

              <Text style={styles.inputLabel}>Payment name</Text>
              <TextInput
                value={paymentName}
                onChangeText={setPaymentName}
                placeholder="e.g., Rent, Netflix, Salary"
                style={[styles.input, errors.paymentName && styles.inputError]}
                placeholderTextColor={theme.colors.onSurfaceVariant}
              />
              {errors.paymentName && (
                <Text style={styles.errorText}>{errors.paymentName}</Text>
              )}

              <Text style={styles.inputLabel}>Amount</Text>
              <View style={styles.amountContainer}>
                <Text style={styles.currencySymbol}>
                  {selectedAccount?.symbol || "$"}
                </Text>
                <TextInput
                  value={amount}
                  onChangeText={(text) => setAmount(text.replace(/[^0-9.]/g, ""))}
                  keyboardType="decimal-pad"
                  placeholder="0.00"
                  style={[styles.amountInput, errors.amount && styles.inputError]}
                  placeholderTextColor={theme.colors.onSurfaceVariant}
                />
              </View>
              {errors.amount && (
                <Text style={styles.errorText}>{errors.amount}</Text>
              )}

              <Text style={styles.inputLabel}>Account</Text>
              <TouchableOpacity
                style={[
                  styles.selectorButton,
                  errors.accountId && styles.inputError,
                ]}
                onPress={() => setShowAccountPicker(true)}
              >
                {selectedAccount ? (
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
                    <Text style={styles.selectorText}>
                      {selectedAccount.name} ({selectedAccount.currency})
                    </Text>
                  </>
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

              <Text style={styles.inputLabel}>Category</Text>
              <TouchableOpacity
                style={[
                  styles.selectorButton,
                  errors.category && styles.inputError,
                ]}
                onPress={() => setShowCategoryPicker(true)}
              >
                {selectedCategory ? (
                  <>
                    <View
                      style={[
                        styles.selectorIcon,
                        {
                          backgroundColor:
                            type === TRANSACTION_TYPES.INCOME
                              ? theme.colors.successContainer
                              : theme.colors.errorContainer,
                        },
                      ]}
                    >
                      <MaterialCommunityIcons
                        name={selectedCategory.icon || "shape"}
                        size={20}
                        color={
                          type === TRANSACTION_TYPES.INCOME
                            ? theme.colors.success
                            : theme.colors.error
                        }
                      />
                    </View>
                    <Text style={styles.selectorText}>{selectedCategory.name}</Text>
                  </>
                ) : (
                  <>
                    <View
                      style={[
                        styles.selectorIcon,
                        { backgroundColor: theme.colors.surfaceVariant },
                      ]}
                    >
                      <MaterialCommunityIcons
                        name="shape-outline"
                        size={20}
                        color={theme.colors.onSurfaceVariant}
                      />
                    </View>
                    <Text style={styles.selectorPlaceholder}>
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
          </Column>
          <Column flush>
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Schedule</Text>

              <View style={styles.paymentTypeContainer}>
                <TouchableOpacity
                  style={[
                    styles.paymentTypeButton,
                    paymentType === "One-time" && styles.paymentTypeButtonActive,
                  ]}
                  onPress={() => setPaymentType("One-time")}
                >
                  <MaterialCommunityIcons
                    name="calendar-check"
                    size={20}
                    color={
                      paymentType === "One-time"
                        ? theme.colors.onPrimary
                        : theme.colors.onSurfaceVariant
                    }
                  />
                  <Text
                    style={[
                      styles.paymentTypeButtonText,
                      paymentType === "One-time" &&
                        styles.paymentTypeButtonTextActive,
                    ]}
                  >
                    One-time
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.paymentTypeButton,
                    paymentType === "Recurring" && styles.paymentTypeButtonActive,
                  ]}
                  onPress={() => setPaymentType("Recurring")}
                >
                  <MaterialCommunityIcons
                    name="update"
                    size={20}
                    color={
                      paymentType === "Recurring"
                        ? theme.colors.onPrimary
                        : theme.colors.onSurfaceVariant
                    }
                  />
                  <Text
                    style={[
                      styles.paymentTypeButtonText,
                      paymentType === "Recurring" &&
                        styles.paymentTypeButtonTextActive,
                    ]}
                  >
                    Recurring
                  </Text>
                </TouchableOpacity>
              </View>

              {paymentType === "Recurring" ? (
                <View style={styles.dateRow}>
                  <View style={styles.dateField}>
                    <Text style={styles.inputLabel}>Start date</Text>
                    <TouchableOpacity
                      style={styles.dateButton}
                      onPress={() => setActiveDatePicker("start")}
                    >
                      <MaterialCommunityIcons
                        name="calendar"
                        size={20}
                        color={theme.colors.primary}
                      />
                      <Text style={styles.dateButtonText}>
                        {startDate.toLocaleDateString()}
                      </Text>
                    </TouchableOpacity>
                  </View>
                  <View style={styles.dateField}>
                    <Text style={styles.inputLabel}>End date</Text>
                    <TouchableOpacity
                      style={styles.dateButton}
                      onPress={() => setActiveDatePicker("end")}
                    >
                      <MaterialCommunityIcons
                        name="calendar"
                        size={20}
                        color={theme.colors.primary}
                      />
                      <Text style={styles.dateButtonText}>
                        {endDate ? endDate.toLocaleDateString() : "Optional"}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : (
                <>
                  <Text style={styles.inputLabel}>Payment date</Text>
                  <TouchableOpacity
                    style={styles.dateButton}
                    onPress={() => setActiveDatePicker("start")}
                  >
                    <MaterialCommunityIcons
                      name="calendar"
                      size={20}
                      color={theme.colors.primary}
                    />
                    <Text style={styles.dateButtonText}>
                      {startDate.toLocaleDateString()}
                    </Text>
                  </TouchableOpacity>
                </>
              )}

              {paymentType === "Recurring" && (
                <>
                  <Text style={styles.inputLabel}>Repeat every</Text>
                  <View style={styles.frequencyRow}>
                    <TextInput
                      value={frequencyValue}
                      onChangeText={(text) =>
                        setFrequencyValue(text.replace(/[^0-9]/g, ""))
                      }
                      keyboardType="number-pad"
                      placeholder="1"
                      style={[
                        styles.frequencyInput,
                        errors.frequency && styles.inputError,
                      ]}
                      placeholderTextColor={theme.colors.onSurfaceVariant}
                    />
                    <View style={styles.frequencyButtons}>
                      {frequencyOptions.map((option) => (
                        <TouchableOpacity
                          key={option.value}
                          style={[
                            styles.frequencyOption,
                            frequencyUnit === option.value &&
                              styles.frequencyOptionActive,
                          ]}
                          onPress={() => setFrequencyUnit(option.value)}
                        >
                          <Text
                            style={[
                              styles.frequencyOptionText,
                              frequencyUnit === option.value &&
                                styles.frequencyOptionTextActive,
                            ]}
                          >
                            {option.label}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                  {errors.frequency && (
                    <Text style={styles.errorText}>{errors.frequency}</Text>
                  )}
                </>
              )}
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Options</Text>
              <View style={styles.switchRow}>
                <View style={styles.switchInfo}>
                  <MaterialCommunityIcons
                    name="view-dashboard"
                    size={22}
                    color={theme.colors.onSurfaceVariant}
                  />
                  <View style={styles.switchTextContainer}>
                    <Text style={styles.switchLabel}>Show in Dashboard</Text>
                    <Text style={styles.switchDescription}>
                      Display this payment on home screen
                    </Text>
                  </View>
                </View>
                <Switch
                  value={showInDashboard}
                  onValueChange={setShowInDashboard}
                  color={theme.colors.primary}
                />
              </View>
              <View style={[styles.switchRow, { marginTop: 16 }]}>
                <View style={styles.switchInfo}>
                  <MaterialCommunityIcons
                    name="robot"
                    size={22}
                    color={theme.colors.onSurfaceVariant}
                  />
                  <View style={styles.switchTextContainer}>
                    <Text style={styles.switchLabel}>Auto record transaction</Text>
                    <Text style={styles.switchDescription}>
                      Added on its due date, or when you next open the app
                    </Text>
                  </View>
                </View>
                <Switch
                  value={autoRecord}
                  onValueChange={setAutoRecord}
                  color={theme.colors.primary}
                />
              </View>
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Description</Text>
              <TextInput
                value={description}
                multiline
                numberOfLines={3}
                onChangeText={setDescription}
                placeholder="Add a note (optional)"
                style={styles.descriptionInput}
                placeholderTextColor={theme.colors.onSurfaceVariant}
              />
            </View>

            <View style={styles.actions}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={() => navigation.goBack()}
              >
                <MaterialCommunityIcons name="close" size={18} color={theme.colors.error} />
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.saveButton}
                onPress={handleSavePayment}
              >
                <MaterialCommunityIcons
                  name="check"
                  size={20}
                  color={theme.colors.onPrimary}
                />
                <Text style={styles.saveButtonText}>
                  {isEditing ? "Update" : "Save"} payment
                </Text>
              </TouchableOpacity>
            </View>
          </Column>
        </Columns>
      </ScrollView>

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
              const isActive = item.id === accountId;
              return (
                <TouchableOpacity
                  style={[
                    styles.accountItem,
                    isActive && styles.accountItemSelected,
                  ]}
                  onPress={() => {
                    setAccountId(item.id);
                    if (errors.accountId)
                      setErrors((prev) => ({ ...prev, accountId: null }));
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
                    <Text style={styles.accountCurrency}>{item.currency}</Text>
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

      <DatePickerModal
        isVisible={!!activeDatePicker}
        onClose={() => setActiveDatePicker(null)}
        onConfirm={handleDateConfirm}
        initialDate={
          activeDatePicker === "start" ? startDate : endDate || new Date()
        }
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
    loadingContainer: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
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
    headerTitle: {
      fontSize: 17,
      fontFamily: type.uiSemiBold,
      color: theme.colors.onSurface,
      textAlign: "center",
    },
    headerSubtitle: {
      fontSize: 17,
      color: theme.colors.onSurfaceVariant,
      marginTop: 2,
      textAlign: "center",
    },
    scrollView: {
      flex: 1,
    },
    scrollContent: {
      paddingHorizontal: 16,
      paddingBottom: 40,
    },
    card: {
      backgroundColor: theme.colors.surface,
      borderRadius: 20,
      padding: 20,
      marginBottom: 16,
      borderWidth: 1,
      borderColor: theme.colors.outline + "30",
    },
    sectionTitle: {
      fontSize: 14,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
      marginBottom: 16,
    },
    typeContainer: {
      flexDirection: "row",
      gap: 12,
    },
    typeButton: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      paddingVertical: 16,
      borderRadius: 16,
      borderWidth: 1.5,
      borderColor: theme.colors.outline + "50",
      backgroundColor: theme.colors.surface,
    },
    typeButtonText: {
      fontSize: 14,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurfaceVariant,
    },
    inputLabel: {
      fontSize: 12,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurfaceVariant,
      marginBottom: 8,
      marginTop: 12,
    },
    input: {
      backgroundColor: theme.colors.background,
      borderRadius: 12,
      paddingHorizontal: 16,
      paddingVertical: 16,
      fontSize: 15,
      color: theme.colors.onSurface,
      borderWidth: 1,
      borderColor: theme.colors.outline + "40",
    },
    inputError: {
      borderColor: theme.colors.error,
    },
    errorText: {
      color: theme.colors.error,
      fontSize: 12,
      marginTop: 4,
    },
    amountContainer: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: theme.colors.background,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.colors.outline + "40",
    },
    currencySymbol: {
      fontSize: 20,
      fontFamily: type.uiMedium,
      color: theme.colors.primary,
      paddingLeft: 16,
      paddingRight: 8,
    },
    amountInput: {
      flex: 1,
      fontSize: 24,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
      paddingVertical: 16,
      paddingRight: 16,
      borderWidth: 0,
    },
    selectorButton: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: theme.colors.background,
      borderRadius: 12,
      paddingVertical: 12,
      paddingHorizontal: 12,
      borderWidth: 1,
      borderColor: theme.colors.outline + "40",
    },
    selectorIcon: {
      width: 40,
      height: 40,
      borderRadius: 12,
      justifyContent: "center",
      alignItems: "center",
      marginRight: 12,
    },
    selectorText: {
      flex: 1,
      fontSize: 14,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
    },
    selectorPlaceholder: {
      flex: 1,
      fontSize: 14,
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
      borderBottomColor: theme.colors.outline + "20",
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
    paymentTypeContainer: {
      flexDirection: "row",
      gap: 12,
    },
    paymentTypeButton: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      paddingVertical: 16,
      borderRadius: 12,
      backgroundColor: theme.colors.surfaceVariant,
    },
    paymentTypeButtonActive: {
      backgroundColor: theme.colors.primary,
    },
    paymentTypeButtonText: {
      fontSize: 14,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurfaceVariant,
    },
    paymentTypeButtonTextActive: {
      color: theme.colors.onPrimary,
    },
    dateRow: {
      flexDirection: "row",
      gap: 12,
    },
    dateField: {
      flex: 1,
    },
    dateButton: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      backgroundColor: theme.colors.background,
      borderRadius: 12,
      paddingVertical: 16,
      paddingHorizontal: 16,
      borderWidth: 1,
      borderColor: theme.colors.outline + "40",
    },
    dateButtonText: {
      fontSize: 14,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
    },
    frequencyRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    frequencyInput: {
      width: 60,
      backgroundColor: theme.colors.background,
      borderRadius: 12,
      paddingHorizontal: 16,
      paddingVertical: 12,
      fontSize: 16,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
      textAlign: "center",
      borderWidth: 1,
      borderColor: theme.colors.outline + "40",
    },
    frequencyButtons: {
      flex: 1,
      flexDirection: "row",
      gap: 8,
    },
    frequencyOption: {
      flex: 1,
      paddingVertical: 12,
      borderRadius: 10,
      backgroundColor: theme.colors.surfaceVariant,
      alignItems: "center",
    },
    frequencyOptionActive: {
      borderWidth: 1,
      borderColor: theme.colors.primary,
      backgroundColor: theme.colors.primaryContainer,
    },
    frequencyOptionText: {
      fontSize: 12,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurfaceVariant,
    },
    frequencyOptionTextActive: {
      color: theme.colors.primary,
    },
    switchRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    switchInfo: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      flex: 1,
    },
    switchTextContainer: {
      flex: 1,
    },
    switchLabel: {
      fontSize: 14,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
    },
    switchDescription: {
      fontSize: 12,
      color: theme.colors.onSurfaceVariant,
      marginTop: 2,
    },
    descriptionInput: {
      backgroundColor: theme.colors.background,
      borderRadius: 12,
      paddingHorizontal: 16,
      paddingVertical: 16,
      fontSize: 14,
      color: theme.colors.onSurface,
      borderWidth: 1,
      borderColor: theme.colors.outline + "40",
      minHeight: 100,
      textAlignVertical: "top",
    },
    actions: {
      flexDirection: "row",
      gap: 12,
      marginTop: 8,
    },
    cancelButton: {
      justifyContent: "center",
      flexDirection: "row",
      gap: 8,
      flex: 1,
      paddingVertical: 16,
      borderRadius: 16,
      alignItems: "center",
      backgroundColor: theme.colors.errorContainer,
    },
    cancelButtonText: {
      fontSize: 14,
      fontFamily: type.uiMedium,
      color: theme.colors.error,
    },
    saveButton: {
      flex: 2,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      paddingVertical: 16,
      borderRadius: 16,
      backgroundColor: theme.colors.primary,
    },
    saveButtonText: {
      fontSize: 14,
      fontFamily: type.uiMedium,
      color: theme.colors.onPrimary,
    },
    pickerModal: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: "rgba(0,0,0,0.5)",
      justifyContent: "flex-end",
    },
    pickerContainer: {
      backgroundColor: theme.colors.surface,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      maxHeight: "60%",
    },
    pickerHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      padding: 20,
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.outline + "20",
    },
    pickerTitle: {
      fontSize: 16,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
    },
    pickerCloseButton: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: theme.colors.surfaceVariant,
      justifyContent: "center",
      alignItems: "center",
    },
    pickerList: {
      padding: 16,
    },
    pickerItem: {
      flexDirection: "row",
      alignItems: "center",
      padding: 16,
      borderRadius: 16,
      marginBottom: 8,
      backgroundColor: theme.colors.background,
    },
    pickerItemSelected: {
      backgroundColor: theme.colors.primaryContainer,
    },
    pickerItemIcon: {
      width: 44,
      height: 44,
      borderRadius: 12,
      justifyContent: "center",
      alignItems: "center",
      marginRight: 16,
    },
    pickerItemInfo: {
      flex: 1,
    },
    pickerItemName: {
      fontSize: 14,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
    },
    pickerItemCurrency: {
      fontSize: 12,
      color: theme.colors.onSurfaceVariant,
      marginTop: 2,
    },
  });

export default AddPlannedPaymentScreen;
