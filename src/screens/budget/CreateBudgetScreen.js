import React, { useState, useMemo, useEffect } from "react";
import {
  View,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
  Pressable,
  FlatList,
  TextInput,
  StatusBar,
  ScrollView,
} from "react-native";
import { AppModal } from "../../components/AppModal";
import { Text, Switch, Checkbox } from "react-native-paper";
import Animated, { FadeIn } from "react-native-reanimated";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import useTheme from "../../store/themeStore";
import { usePickerGutter, useTabletType } from "../../hooks/useLayout";
import { Column, Columns } from "../../components/ui";
import useAuthStore from "../../store/authStore";
import { useAccounts } from "../../hooks/useAccounts";
import {
  TRANSACTION_CATEGORIES,
  TRANSACTION_TYPES,
} from "../../config/constants";
import {
  useCreateBudget,
  useUpdateBudget,
  useBudget,
} from "../../hooks/useCreateBudget";
import { useCategories } from "../../hooks/useCategories";
import { getCurrencySymbol, formatFullCurrency } from "../../utils/formatters";
import { calculatePeriodEnd, calculatePeriodStart } from "../../utils/budgetPeriod";
import AppLoader from "../../components/AppLoader";
import { saveStatus } from "../../components/SaveDialog";
import BackButton from "../../components/BackButton";

import { type } from "../../config/theme";
import { appAlert } from "../../components/Dialog";
import { SearchField } from "../../components/SearchField";
import { CategoryBranch } from "../../components/CategoryBranch";
import { nestCategories } from "../../utils/categoryTree";
const BUDGET_PERIODS = [
  { label: "Monthly", value: "MONTHLY", icon: "calendar-month" },
  { label: "Weekly", value: "WEEKLY", icon: "calendar-week" },
  { label: "Yearly", value: "YEARLY", icon: "calendar" },
  { label: "One time", value: "ONE_TIME", icon: "calendar-blank" },
];

const CreateBudgetScreen = ({ navigation, route }) => {
  const { currentTheme: theme } = useTheme();
  const { userProfile } = useAuthStore();
  const baseCurrency = userProfile?.currency || "USD";
  const { budgetId } = route.params || {};
  const isEditing = !!budgetId;

  const styles = useTabletType(getStyles(theme));
  const gutter = usePickerGutter({ pageSheet: true });

  const [budgetName, setBudgetName] = useState("");
  const [period, setPeriod] = useState("MONTHLY");
  const [allocatedAmount, setAllocatedAmount] = useState("");
  const [selectedCategories, setSelectedCategories] = useState([]);
  const [selectedAccounts, setSelectedAccounts] = useState([]);
  const [enableOverspendAlert, setEnableOverspendAlert] = useState(true);
  const [enable75PercentAlert, setEnable75PercentAlert] = useState(true);

  const [errors, setErrors] = useState({});
  const [periodModalVisible, setPeriodModalVisible] = useState(false);
  const [categoriesModalVisible, setCategoriesModalVisible] = useState(false);
  const [accountsModalVisible, setAccountsModalVisible] = useState(false);
  const [categorySearchText, setCategorySearchText] = useState("");
  const [openSections, setOpenSections] = useState({ [TRANSACTION_TYPES.EXPENSE]: true });
  const toggleSection = (t) => setOpenSections((o) => ({ ...o, [t]: !o[t] }));
  const toggleCategory = (id) => {
    const family = [id, ...categories.filter((x) => x.parentId === id).map((x) => x.id)];
    setSelectedCategories((prev) => {
      const others = prev.filter((x) => !family.includes(x));
      return prev.includes(id) ? others : [...others, ...family];
    });
  };
  const [accountSearchText, setAccountSearchText] = useState("");

  const { data: existingBudget, isLoading: isBudgetLoading } = useBudget(
    budgetId,
    { enabled: isEditing },
  );
  const { mutate: createBudget, isLoading: isCreating } = useCreateBudget();
  const { mutate: updateBudget, isLoading: isUpdating } = useUpdateBudget();
  const { accounts, isLoading: accountsLoading } = useAccounts();
  const { categories } = useCategories();

  const isLoading = isCreating || isUpdating;

  useEffect(() => {
    if (isEditing && existingBudget) {
      setBudgetName(existingBudget.name || "");
      setPeriod(existingBudget.period || "MONTHLY");
      setAllocatedAmount(existingBudget.allocatedAmount?.toString() || "");
      setSelectedCategories(existingBudget.categories || []);
      setSelectedAccounts(existingBudget.accountIds || []);
      setEnableOverspendAlert(existingBudget.enableOverspendAlert ?? true);
      setEnable75PercentAlert(existingBudget.enable75PercentAlert ?? true);
    }
  }, [isEditing, existingBudget]);

  const filteredCategories = useMemo(() => {
    let filtered = categories;
    if (categorySearchText.trim()) {
      filtered = filtered.filter((cat) =>
        cat.name.toLowerCase().includes(categorySearchText.toLowerCase()),
      );
    }
    return filtered;
  }, [categories, categorySearchText]);

  const isOpen = (t) => !!categorySearchText.trim() || !!openSections[t];

  const groupedCategories = useMemo(() => {
    const income = filteredCategories.filter(
      (cat) => cat.type === TRANSACTION_TYPES.INCOME,
    );
    const expense = filteredCategories.filter(
      (cat) => cat.type === TRANSACTION_TYPES.EXPENSE,
    );

    const groups = [];
    if (expense.length > 0)
      groups.push({ type: TRANSACTION_TYPES.EXPENSE, data: expense });
    if (income.length > 0)
      groups.push({ type: TRANSACTION_TYPES.INCOME, data: income });

    return groups;
  }, [filteredCategories]);

  const filteredAccounts = useMemo(() => {
    if (!accountSearchText) return accounts;
    return accounts.filter((a) =>
      a.name.toLowerCase().includes(accountSearchText.toLowerCase()),
    );
  }, [accountSearchText, accounts]);

  const validateForm = () => {
    const newErrors = {};
    if (!budgetName.trim()) newErrors.budgetName = "Enter a budget name";
    const numeric = parseFloat(allocatedAmount);
    if (!numeric || numeric <= 0)
      newErrors.allocatedAmount = "Enter a valid amount";
    if (selectedCategories.length === 0)
      newErrors.categories = "Select at least one category";
    if (selectedAccounts.length === 0)
      newErrors.accounts = "Select at least one account";
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSaveBudget = () => {
    if (!validateForm()) return;

    saveStatus.confirm({
      icon: "chart-donut",
      title: isEditing ? "Save changes?" : "Create this budget?",
      body: `${budgetName.trim()} · ${formatFullCurrency(parseFloat(allocatedAmount) || 0, baseCurrency, getCurrencySymbol(baseCurrency))}\n${getPeriodLabel() || period}`,
      confirm: { label: isEditing ? "Save" : "Create", icon: "check" },
      onConfirm: proceedWithSaveBudget,
    });
  };

  const proceedWithSaveBudget = () => {
    saveStatus.begin({ title: isEditing ? "Saving budget" : "Creating budget" });

    const budgetData = {
      name: budgetName.trim(),
      period,
      allocatedAmount: parseFloat(allocatedAmount),
      categories: selectedCategories,
      accountIds: selectedAccounts,
      enableOverspendAlert,
      enable75PercentAlert,
      currency: baseCurrency,
      active: true,
      ...(isEditing && period !== existingBudget?.period && { periodStart: calculatePeriodStart(period), periodEnd: calculatePeriodEnd(period) }),
    };

    if (isEditing) {
      updateBudget(
        { budgetId, updates: budgetData },
        {
          onSuccess: () => {
            saveStatus.succeed({ title: "Budget updated", body: budgetName.trim() });
            navigation.goBack();
          },
          onError: (error) => {
            saveStatus.fail();
            appAlert("Error", `Failed to update budget: ${error.message}`);
          },
        },
      );
    } else {
      createBudget(budgetData, {
        onSuccess: () => {
          saveStatus.succeed({ title: "Budget created", body: budgetName.trim() });
          navigation.goBack();
        },
        onError: (error) => {
          saveStatus.fail();
          appAlert("Error", `Failed to create budget: ${error.message}`);
        },
      });
    }
  };

  const getPeriodLabel = () =>
    BUDGET_PERIODS.find((p) => p.value === period)?.label;

  const getCategoriesLabel = () => {
    if (isEditing && isBudgetLoading) return "Loading";
    if (!selectedCategories.length) return "Select categories";
    if (selectedCategories.length === 1) {
      const c = categories.find((x) => x.id === selectedCategories[0]);
      return c?.name || "Unknown category";
    }
    return `${selectedCategories.length} categories selected`;
  };

  const getAccountsLabel = () => {
    if (accountsLoading) return "Loading";
    if (!selectedAccounts.length) return "Select accounts";
    if (selectedAccounts.length === 1) {
      const a = accounts.find((x) => x.id === selectedAccounts[0]);
      return a?.name;
    }
    return `${selectedAccounts.length} accounts selected`;
  };

  const selectAllAccounts = () =>
    setSelectedAccounts(accounts.map((x) => x.id));
  const clearAllAccounts = () => setSelectedAccounts([]);

  const selectAllCategories = () => {
    const allIds = filteredCategories.map((c) => c.id);
    setSelectedCategories(allIds);
  };
  const clearAllCategories = () => setSelectedCategories([]);

  if (accountsLoading || (isEditing && isBudgetLoading)) {
    return (
      <View style={styles.loadingContainer}>
        <AppLoader message="Loading" />
      </View>
    );
  }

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
          <BackButton navigation={navigation} />
          <View style={styles.titleContainer}>
            <Text style={styles.headerTitle}>
              {isEditing ? "Edit budget" : "Create budget"}
            </Text>
          </View>
        </View>
      </View>

      {isLoading && (
        <AppLoader
          message={isEditing ? "Updating budget" : "Creating budget"}
        />
      )}

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Columns flush>
          <Column flush>
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Budget details</Text>

              <Text style={styles.inputLabel}>Budget name</Text>
              <TextInput
                style={[styles.input, errors.budgetName && styles.inputError]}
                value={budgetName}
                onChangeText={(t) => {
                  setBudgetName(t);
                  if (errors.budgetName)
                    setErrors((p) => ({ ...p, budgetName: null }));
                }}
                placeholder="e.g. Groceries, Dining, Transport..."
                placeholderTextColor={theme.colors.onSurfaceVariant}
              />
              {errors.budgetName && (
                <Text style={styles.errorText}>{errors.budgetName}</Text>
              )}

              <Text style={styles.inputLabel}>Amount</Text>
              <View style={styles.amountContainer}>
                <Text style={styles.currencySymbol}>
                  {getCurrencySymbol(baseCurrency)}
                </Text>
                <TextInput
                  value={allocatedAmount}
                  onChangeText={(t) => {
                    setAllocatedAmount(t.replace(/[^0-9.]/g, ""));
                    if (errors.allocatedAmount)
                      setErrors((p) => ({ ...p, allocatedAmount: null }));
                  }}
                  keyboardType="decimal-pad"
                  placeholder="0.00"
                  style={[
                    styles.amountInput,
                    errors.allocatedAmount && styles.inputError,
                  ]}
                  placeholderTextColor={theme.colors.onSurfaceVariant}
                />
              </View>
              {errors.allocatedAmount && (
                <Text style={styles.errorText}>{errors.allocatedAmount}</Text>
              )}

              <Text style={styles.inputLabel}>Budget period</Text>
              <TouchableOpacity
                style={styles.selectorButton}
                onPress={() => setPeriodModalVisible(true)}
              >
                <View
                  style={[
                    styles.selectorIcon,
                    { backgroundColor: theme.colors.primaryContainer },
                  ]}
                >
                  <MaterialCommunityIcons
                    name={BUDGET_PERIODS.find((p) => p.value === period)?.icon}
                    size={20}
                    color={theme.colors.primary}
                  />
                </View>
                <Text style={styles.selectorText}>{getPeriodLabel()}</Text>
                <MaterialCommunityIcons
                  name="chevron-down"
                  size={22}
                  color={theme.colors.onSurfaceVariant}
                />
              </TouchableOpacity>
            </View>
          </Column>
          <Column flush>
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Budget scope</Text>

              <Text style={styles.inputLabel}>Categories</Text>
              <TouchableOpacity
                style={[
                  styles.selectorButton,
                  errors.categories && styles.inputError,
                ]}
                onPress={() => setCategoriesModalVisible(true)}
              >
                <View
                  style={[
                    styles.selectorIcon,
                    { backgroundColor: theme.colors.secondaryContainer },
                  ]}
                >
                  <MaterialCommunityIcons
                    name="tag-multiple"
                    size={20}
                    color={theme.colors.secondary}
                  />
                </View>
                <Text style={styles.selectorText}>{getCategoriesLabel()}</Text>
                <MaterialCommunityIcons
                  name="chevron-right"
                  size={20}
                  color={theme.colors.onSurfaceVariant}
                />
              </TouchableOpacity>
              {errors.categories && (
                <Text style={styles.errorText}>{errors.categories}</Text>
              )}

              <Text style={styles.inputLabel}>Accounts</Text>
              <TouchableOpacity
                style={[
                  styles.selectorButton,
                  errors.accounts && styles.inputError,
                ]}
                onPress={() => setAccountsModalVisible(true)}
              >
                <View
                  style={[
                    styles.selectorIcon,
                    { backgroundColor: theme.colors.surfaceVariant },
                  ]}
                >
                  <MaterialCommunityIcons
                    name="wallet"
                    size={20}
                    color={theme.colors.onSurfaceVariant}
                  />
                </View>
                <Text style={styles.selectorText}>{getAccountsLabel()}</Text>
                <MaterialCommunityIcons
                  name="chevron-right"
                  size={20}
                  color={theme.colors.onSurfaceVariant}
                />
              </TouchableOpacity>
              {errors.accounts && (
                <Text style={styles.errorText}>{errors.accounts}</Text>
              )}
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Options</Text>
              <View style={styles.switchRow}>
                <View style={styles.switchInfo}>
                  <View
                    style={[
                      styles.alertIconContainer,
                      { backgroundColor: theme.colors.errorContainer },
                    ]}
                  >
                    <MaterialCommunityIcons
                      name="alert-circle"
                      size={20}
                      color={theme.colors.error}
                    />
                  </View>
                  <View style={styles.switchTextContainer}>
                    <Text style={styles.switchLabel}>Overspend alert</Text>
                    <Text style={styles.switchDescription}>
                      Notify when you exceed your limit
                    </Text>
                  </View>
                </View>
                <Switch
                  value={enableOverspendAlert}
                  onValueChange={setEnableOverspendAlert}
                  color={theme.colors.primary}
                />
              </View>
              <View style={[styles.divider, { marginVertical: 12 }]} />
              <View style={styles.switchRow}>
                <View style={styles.switchInfo}>
                  <View
                    style={[
                      styles.alertIconContainer,
                      { backgroundColor: theme.colors.warningContainer },
                    ]}
                  >
                    <MaterialCommunityIcons
                      name="alert"
                      size={20}
                      color={theme.colors.warning}
                    />
                  </View>
                  <View style={styles.switchTextContainer}>
                    <Text style={styles.switchLabel}>75% Warning</Text>
                    <Text style={styles.switchDescription}>
                      Notify when spending hits 75%
                    </Text>
                  </View>
                </View>
                <Switch
                  value={enable75PercentAlert}
                  onValueChange={setEnable75PercentAlert}
                  color={theme.colors.primary}
                />
              </View>
            </View>

            <View style={styles.actions}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={() => navigation.goBack()}
                disabled={isLoading}
              >
                <MaterialCommunityIcons name="close" size={18} color={theme.colors.error} />
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.saveButton}
                onPress={handleSaveBudget}
                disabled={isLoading}
              >
                <MaterialCommunityIcons
                  name="check"
                  size={20}
                  color={theme.colors.onPrimary}
                />
                <Text style={styles.saveButtonText}>
                  {isEditing ? "Update" : "Save"} budget
                </Text>
              </TouchableOpacity>
            </View>
          </Column>
        </Columns>
      </ScrollView>

      <AppModal
        visible={periodModalVisible}
        onRequestClose={() => setPeriodModalVisible(false)}
        transparent
        animationType="fade"
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setPeriodModalVisible(false)}
        >
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Select period</Text>
            {BUDGET_PERIODS.map((item) => (
              <TouchableOpacity
                key={item.value}
                style={[
                  styles.modalItem,
                  period === item.value && styles.modalItemSelected,
                ]}
                onPress={() => {
                  setPeriod(item.value);
                  setPeriodModalVisible(false);
                }}
              >
                <View
                  style={[
                    styles.modalItemIcon,
                    {
                      backgroundColor:
                        period === item.value
                          ? theme.colors.primary
                          : theme.colors.surfaceVariant,
                    },
                  ]}
                >
                  <MaterialCommunityIcons
                    name={item.icon}
                    size={20}
                    color={
                      period === item.value
                        ? theme.colors.onPrimary
                        : theme.colors.onSurfaceVariant
                    }
                  />
                </View>
                <Text
                  style={[
                    styles.modalItemText,
                    period === item.value && styles.modalItemTextSelected,
                  ]}
                >
                  {item.label}
                </Text>
                {period === item.value && (
                  <MaterialCommunityIcons
                    name="check"
                    size={20}
                    color={theme.colors.primary}
                  />
                )}
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </AppModal>

      <AppModal
        visible={categoriesModalVisible}
        onRequestClose={() => setCategoriesModalVisible(false)}
        animationType="slide"
        presentationStyle="pageSheet"
      >
        <View
          style={[
            styles.fullModalOverlay,
            gutter,
            {
              paddingTop:
                Platform.OS === "android" ? StatusBar.currentHeight : 0,
            },
          ]}
        >
          <View style={styles.fullModalHeader}>
            <TouchableOpacity
              style={styles.closeButton}
              onPress={() => setCategoriesModalVisible(false)}
            >
              <MaterialCommunityIcons
                name="arrow-left"
                size={24}
                color={theme.colors.onSurface}
              />
            </TouchableOpacity>
            <View style={styles.headerTitleContainer}>
              <Text style={styles.fullModalTitle}>Select categories</Text>
              <Text style={styles.headerSubtitle}>
                {selectedCategories.length} selected
              </Text>
            </View>
            <View style={styles.headerActions}>
              {selectedCategories.length > 0 ? (
                <TouchableOpacity
                  style={styles.headerActionBtn}
                  onPress={clearAllCategories}
                >
                  <Text style={styles.headerActionText}>Clear</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={styles.headerActionBtn}
                  onPress={selectAllCategories}
                >
                  <Text style={styles.headerActionText}>All</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                style={[
                  styles.headerActionBtn,
                  { marginLeft: 8, backgroundColor: theme.colors.primary },
                ]}
                onPress={() => setCategoriesModalVisible(false)}
              >
                <Text
                  style={[
                    styles.headerActionText,
                    { color: theme.colors.onPrimary },
                  ]}
                >
                  Done ({selectedCategories.length})
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          <SearchField value={categorySearchText} onChangeText={setCategorySearchText} placeholder="Search categories" style={{ marginHorizontal: 16, marginTop: 16, marginBottom: 8 }} />

          <FlatList
            keyboardShouldPersistTaps="handled"
            data={groupedCategories}
            keyExtractor={(item) => item.type}
            renderItem={({ item: section }) => (
              <View style={styles.section}>
                <Pressable
                  style={styles.sectionHeader}
                  onPress={() => toggleSection(section.type)}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: isOpen(section.type) }}
                >
                  <View
                    style={[
                      styles.sectionIcon,
                      {
                        backgroundColor:
                          section.type === TRANSACTION_TYPES.INCOME
                            ? theme.colors.successContainer
                            : theme.colors.errorContainer,
                      },
                    ]}
                  >
                    <MaterialCommunityIcons
                      name={
                        section.type === TRANSACTION_TYPES.INCOME
                          ? "arrow-down-circle"
                          : "arrow-up-circle"
                      }
                      size={16}
                      color={
                        section.type === TRANSACTION_TYPES.INCOME
                          ? theme.colors.success
                          : theme.colors.error
                      }
                    />
                  </View>
                  <Text style={styles.sectionTitle}>
                    {section.type === TRANSACTION_TYPES.INCOME
                      ? "Income"
                      : "Expense"}
                  </Text>
                  <Text style={styles.sectionCount}>
                    {section.data.filter((x) => selectedCategories.includes(x.id)).length} of {section.data.length}
                  </Text>
                  <Animated.View style={{ transform: [{ rotate: isOpen(section.type) ? "180deg" : "0deg" }] }}>
                    <MaterialCommunityIcons name="chevron-down" size={20} color={theme.colors.onSurfaceVariant} />
                  </Animated.View>
                </Pressable>
                {isOpen(section.type) && (
                <Animated.View style={styles.categoryGrid} entering={FadeIn.duration(180)}>
                  {nestCategories(section.data).map(({ category, nested, last }) => {
                    const parent = !nested && category.parentId && categories.find((x) => x.id === category.parentId);
                    const isSelected = selectedCategories.includes(category.id);
                    const isIncome = category.type === TRANSACTION_TYPES.INCOME;
                    return (
                      <CategoryBranch key={category.id} nested={nested} last={last}>
                      <TouchableOpacity
                        style={[
                          styles.categoryItem,
                          styles.categoryItemListed,
                          nested && styles.categoryItemNested,
                          isSelected && styles.categoryItemSelected,
                        ]}
                        onPress={() => toggleCategory(category.id)}
                      >
                        <View
                          style={[
                            styles.categoryIcon,
                            nested && styles.categoryIconNested,
                            {
                              backgroundColor: isIncome
                                ? theme.colors.successContainer
                                : theme.colors.errorContainer,
                            },
                          ]}
                        >
                          <MaterialCommunityIcons
                            name={category.icon || "shape"}
                            size={nested ? 18 : 22}
                            color={
                              isIncome
                                ? theme.colors.success
                                : theme.colors.error
                            }
                          />
                        </View>
                        <View style={styles.categoryInfo}>
                          <Text
                            style={[
                              styles.categoryName,
                              isSelected && styles.categoryNameSelected,
                            ]}
                          >
                            {category.name}
                          </Text>
                          {!!parent && <Text style={styles.categorySubtext}>{`In ${parent.name}`}</Text>}
                        </View>
                        <View style={styles.checkboxContainer}>
                          <Checkbox
                            status={isSelected ? "checked" : "unchecked"}
                            color={theme.colors.primary}
                            onPress={() => toggleCategory(category.id)}
                          />
                        </View>
                      </TouchableOpacity>
                      </CategoryBranch>
                    );
                  })}
                </Animated.View>
                )}
              </View>
            )}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={
              <View style={styles.emptyState}>
                <MaterialCommunityIcons
                  name="folder-search-outline"
                  size={48}
                  color={theme.colors.onSurfaceVariant}
                />
                <Text style={styles.emptyText}>No categories found</Text>
              </View>
            }
          />
        </View>
      </AppModal>

      <AppModal
        visible={accountsModalVisible}
        onRequestClose={() => setAccountsModalVisible(false)}
        animationType="slide"
        presentationStyle="pageSheet"
      >
        <View
          style={[
            styles.fullModalOverlay,
            gutter,
            {
              paddingTop:
                Platform.OS === "android" ? StatusBar.currentHeight : 0,
            },
          ]}
        >
          <View style={styles.fullModalHeader}>
            <TouchableOpacity
              style={styles.closeButton}
              onPress={() => setAccountsModalVisible(false)}
            >
              <MaterialCommunityIcons
                name="arrow-left"
                size={24}
                color={theme.colors.onSurface}
              />
            </TouchableOpacity>
            <View style={styles.headerTitleContainer}>
              <Text style={styles.fullModalTitle}>Select accounts</Text>
              <Text style={styles.headerSubtitle}>
                {selectedAccounts.length} selected
              </Text>
            </View>
            <View style={styles.headerActions}>
              {selectedAccounts.length > 0 ? (
                <TouchableOpacity
                  style={styles.headerActionBtn}
                  onPress={clearAllAccounts}
                >
                  <Text style={styles.headerActionText}>Clear</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={styles.headerActionBtn}
                  onPress={selectAllAccounts}
                >
                  <Text style={styles.headerActionText}>All</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                style={[
                  styles.headerActionBtn,
                  { marginLeft: 8, backgroundColor: theme.colors.primary },
                ]}
                onPress={() => setAccountsModalVisible(false)}
              >
                <Text
                  style={[
                    styles.headerActionText,
                    { color: theme.colors.onPrimary },
                  ]}
                >
                  Done ({selectedAccounts.length})
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          <SearchField value={accountSearchText} onChangeText={setAccountSearchText} placeholder="Search accounts" style={{ marginHorizontal: 16, marginTop: 16, marginBottom: 8 }} />

          <FlatList
            keyboardShouldPersistTaps="handled"
            data={filteredAccounts}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => {
              const isSelected = selectedAccounts.includes(item.id);
              return (
                <TouchableOpacity
                  style={[
                    styles.categoryItem,
                    isSelected && styles.categoryItemSelected,
                  ]}
                  onPress={() =>
                    setSelectedAccounts((prev) =>
                      prev.includes(item.id)
                        ? prev.filter((x) => x !== item.id)
                        : [...prev, item.id],
                    )
                  }
                >
                  <View
                    style={[
                      styles.categoryIcon,
                      { backgroundColor: theme.colors.surfaceVariant },
                    ]}
                  >
                    <MaterialCommunityIcons
                      name="wallet"
                      size={22}
                      color={theme.colors.onSurfaceVariant}
                    />
                  </View>
                  <View style={styles.categoryInfo}>
                    <Text
                      style={[
                        styles.categoryName,
                        isSelected && styles.categoryNameSelected,
                      ]}
                    >
                      {item.name}
                    </Text>
                    <Text style={styles.listItemSubtext}>{item.currency}</Text>
                  </View>
                  <View style={styles.checkboxContainer}>
                    <Checkbox
                      status={isSelected ? "checked" : "unchecked"}
                      color={theme.colors.primary}
                      onPress={() => {
                        setSelectedAccounts((prev) =>
                          prev.includes(item.id)
                            ? prev.filter((x) => x !== item.id)
                            : [...prev, item.id],
                        );
                      }}
                    />
                  </View>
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

    switchRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    switchInfo: {
      flexDirection: "row",
      alignItems: "center",
      flex: 1,
    },
    alertIconContainer: {
      width: 36,
      height: 36,
      borderRadius: 10,
      justifyContent: "center",
      alignItems: "center",
      marginRight: 12,
    },
    switchTextContainer: {
      flex: 1,
      marginRight: 8,
    },
    switchLabel: {
      fontSize: 14,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
    },
    switchDescription: {
      fontSize: 12,
      color: theme.colors.onSurfaceVariant,
    },
    divider: {
      height: 1,
      backgroundColor: theme.colors.outline + "20",
    },

    actions: {
      flexDirection: "row",
      gap: 12,
      marginTop: 8,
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
    saveButton: {
      flex: 1,
      flexDirection: "row",
      gap: 8,
      height: 50,
      borderRadius: 16,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: theme.colors.primary,
    },
    saveButtonText: {
      fontSize: 14,
      fontFamily: type.uiMedium,
      color: theme.colors.onPrimary,
    },

    modalOverlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.5)",
      justifyContent: "center",
      alignItems: "center",
      padding: 24,
    },
    modalContent: {
      backgroundColor: theme.colors.surface,
      borderRadius: 20,
      padding: 20,
      width: "100%",
      maxWidth: 400,
    },
    modalTitle: {
      fontSize: 18,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
      marginBottom: 16,
      textAlign: "center",
    },
    modalItem: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: 12,
      paddingHorizontal: 16,
      borderRadius: 12,
      marginBottom: 8,
      backgroundColor: theme.colors.background,
    },
    modalItemSelected: {
      backgroundColor: theme.colors.primaryContainer + "40",
      borderColor: theme.colors.primary,
      borderWidth: 1,
    },
    modalItemIcon: {
      width: 32,
      height: 32,
      borderRadius: 8,
      justifyContent: "center",
      alignItems: "center",
      marginRight: 12,
    },
    modalItemText: {
      flex: 1,
      fontSize: 14,
      color: theme.colors.onSurface,
    },
    modalItemTextSelected: {
      color: theme.colors.primary,
      fontFamily: type.uiMedium,
    },

    fullModalOverlay: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    fullModalContent: {
      flex: 1,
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
      backgroundColor: theme.colors.surfaceVariant,
      justifyContent: "center",
      alignItems: "center",
      marginRight: 12,
    },
    headerTitleContainer: {
      flex: 1,
      alignItems: "center",
    },
    fullModalTitle: {
      fontSize: 18,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
    },
    headerSubtitle: {
      fontSize: 17,
      color: theme.colors.onSurfaceVariant,
      textAlign: "center",
    },
    headerActions: {
      flexDirection: "row",
      alignItems: "center",
      gap: 16,
    },
    headerActionBtn: {
      paddingVertical: 8,
      paddingHorizontal: 12,
      borderRadius: 8,
      backgroundColor: theme.colors.surfaceVariant,
    },
    headerActionText: {
      fontSize: 12,
      fontFamily: type.uiMedium,
      color: theme.colors.primary,
    },
    searchWrapper: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: theme.colors.surface,
      marginHorizontal: 16,
      marginTop: 16,
      marginBottom: 8,
      borderRadius: 12,
      paddingHorizontal: 12,
      height: 48,
      borderWidth: 1,
      borderColor: theme.colors.outline + "30",
    },
    searchInput: {
      flex: 1,
      marginLeft: 8,
      fontSize: 15,
      color: theme.colors.onSurface,
    },
    listContent: {
      padding: 16,
      paddingBottom: 80,
    },

    section: {
      marginBottom: 20,
    },
    sectionHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      minHeight: 44,
      marginBottom: 8,
    },
    sectionCount: {
      fontSize: 12,
      fontFamily: type.mono,
      color: theme.colors.onSurfaceVariant,
    },
    sectionIcon: {
      width: 28,
      height: 28,
      borderRadius: 8,
      justifyContent: "center",
      alignItems: "center",
      marginRight: 12,
    },
    sectionTitle: {
      fontSize: 14,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
      flex: 1,
    },
    categoryGrid: {
      gap: 8,
    },
    categoryItem: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: theme.colors.surface,
      borderRadius: 12,
      padding: 12,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: theme.colors.outline + "20",
    },
    categoryItemListed: {
      marginBottom: 0,
    },
    categoryItemNested: {
      paddingVertical: 6,
    },
    categoryItemSelected: {
      backgroundColor: theme.colors.primaryContainer + "20",
      borderColor: theme.colors.primary,
    },
    categoryIcon: {
      width: 44,
      height: 44,
      borderRadius: 12,
      justifyContent: "center",
      alignItems: "center",
    },
    categoryIconNested: {
      width: 36,
      height: 36,
      borderRadius: 10,
    },
    categorySubtext: {
      fontSize: 11,
      color: theme.colors.onSurfaceVariant,
      marginTop: 2,
    },
    categoryInfo: {
      flex: 1,
      marginLeft: 12,
    },
    categoryName: {
      fontSize: 15,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
    },
    categoryNameSelected: {
      color: theme.colors.primary,
    },
    checkboxContainer: {
      marginLeft: 8,
    },

    listItem: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: 12,
      paddingHorizontal: 16,
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.outline + "10",
      gap: 12,
    },
    listItemText: {
      fontSize: 14,
      color: theme.colors.onSurface,
      fontFamily: type.uiMedium,
    },
    listItemSubtext: {
      fontSize: 12,
      color: theme.colors.onSurfaceVariant,
    },

    footerContainer: {
      padding: 16,
      borderTopWidth: 1,
      borderTopColor: theme.colors.outline + "10",
      backgroundColor: theme.colors.background,
    },
    modalDoneButton: {
      height: 50,
      backgroundColor: theme.colors.primary,
      borderRadius: 16,
      justifyContent: "center",
      alignItems: "center",
    },
    modalDoneText: {
      fontSize: 16,
      fontFamily: type.uiMedium,
      color: theme.colors.onPrimary,
    },
    emptyState: {
      alignItems: "center",
      paddingVertical: 60,
    },
    emptyText: {
      fontSize: 16,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurfaceVariant,
      marginTop: 16,
    },
  });

export default CreateBudgetScreen;
