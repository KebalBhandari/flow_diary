import React, { useState, useMemo, useCallback } from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { Text, ActivityIndicator } from "react-native-paper";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import useTheme from "../store/themeStore";
import { useTabletType } from "../hooks/useLayout";
import { Column, Columns } from "../components/ui";
import useAuthStore from "../store/authStore";
import { useTemplates } from "../hooks/useTemplates";
import { useAccounts } from "../hooks/useAccounts";
import { useCategories } from "../hooks/useCategories";
import { TRANSACTION_TYPES, ACCOUNT_TYPE_LABELS } from "../config/constants";
import CategoryPicker from "../components/CategoryPicker";
import AccountPicker from "../components/AccountPicker";

import { type } from "../config/theme";
import { appAlert } from "../components/Dialog";
const CreateTemplateScreen = ({ navigation, route }) => {
  const { currentTheme: theme, isDarkMode } = useTheme();
  const { createTemplate, editTemplate } = useTemplates();
  const { accounts } = useAccounts();
  const { categories } = useCategories();

  const editingTemplate = route.params?.template || null;

  const [name, setName] = useState(editingTemplate?.name || "");
  const [type, setType] = useState(
    editingTemplate?.type || TRANSACTION_TYPES.EXPENSE,
  );
  const [category, setCategory] = useState(editingTemplate?.category || "");
  const [accountId, setAccountId] = useState(editingTemplate?.accountId || "");
  const [amount, setAmount] = useState(
    editingTemplate?.amount?.toString() || "",
  );
  const [description, setDescription] = useState(
    editingTemplate?.description || "",
  );
  const [includeAmount, setIncludeAmount] = useState(
    editingTemplate?.includeAmount || false,
  );

  const [showCategoryPicker, setShowCategoryPicker] = useState(false);
  const [showAccountPicker, setShowAccountPicker] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const { userProfile, user: authUser } = useAuthStore();

  const styles = useTabletType(getStyles(theme, isDarkMode));

  const selectedCategory = useMemo(() => {
    return categories.find((cat) => cat.id === category);
  }, [categories, category]);

  const selectedAccount = useMemo(() => {
    return accounts.find((acc) => acc.id === accountId);
  }, [accounts, accountId]);

  const getAccountIcon = useCallback((accountType) => {
    switch (accountType) {
      case "cash":
        return "cash";
      case "bank":
        return "bank";
      case "credit_card":
        return "credit-card";
      case "investment":
        return "chart-line";
      default:
        return "wallet";
    }
  }, []);

  const ToggleSwitch = ({ value, onValueChange }) => (
    <TouchableOpacity
      style={[
        styles.toggleSwitch,
        {
          backgroundColor: value
            ? theme.colors.primary
            : theme.colors.onSurfaceVariant,
        },
      ]}
      onPress={() => onValueChange(!value)}
      activeOpacity={0.8}
    >
      <View
        style={[
          styles.toggleSwitchThumb,
          {
            backgroundColor: value ? theme.colors.surface : "#FFFFFF",
            transform: [{ translateX: value ? 20 : 0 }],
          },
        ]}
      />
    </TouchableOpacity>
  );

  const handleSaveTemplate = useCallback(async () => {
    if (!name.trim()) {
      appAlert("Missing name", "Please enter a template name");
      return;
    }
    if (!category) {
      appAlert("Missing category", "Please select a category");
      return;
    }

    if (isSaving) return;

    proceedWithSaveTemplate();
  }, [name, category, isSaving, editingTemplate, userProfile]);

  const proceedWithSaveTemplate = useCallback(async () => {
    setIsSaving(true);
    try {
      const templateData = {
        name: name.trim(),
        type,
        category,
        accountId: accountId || null,
        amount: includeAmount && amount ? parseFloat(amount) : null,
        description: description.trim(),
        includeAmount,
      };

      if (editingTemplate) {
        await editTemplate(editingTemplate.id, templateData);
      } else {
        await createTemplate(templateData);
      }

      requestAnimationFrame(() => {
        navigation.goBack();
      });
    } catch (error) {
      console.error("Error saving template:", error);
      appAlert(
        "Save failed",
        error.message || "Failed to save template. Please try again.",
        [{ text: "OK" }],
      );
    } finally {
      setIsSaving(false);
    }
  }, [
    name,
    type,
    category,
    accountId,
    amount,
    description,
    includeAmount,
    isSaving,
    createTemplate,
    editTemplate,
    editingTemplate,
    navigation,
  ]);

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
            disabled={isSaving}
          >
            <MaterialCommunityIcons
              name="close"
              size={22}
              color={theme.colors.onSurface}
            />
          </TouchableOpacity>
          <View style={styles.titleContainer}>
            <Text style={styles.title}>
              {editingTemplate ? "Edit template" : "New template"}
            </Text>
          </View>
          <TouchableOpacity
            style={[
              styles.headerButton,
              {
                backgroundColor: isSaving
                  ? theme.colors.surfaceVariant
                  : theme.colors.primary,
              },
            ]}
            onPress={handleSaveTemplate}
            disabled={isSaving}
          >
            {isSaving ? (
              <ActivityIndicator size="small" color={theme.colors.primary} />
            ) : (
              <MaterialCommunityIcons
                name="check"
                size={22}
                color={theme.colors.onPrimary}
              />
            )}
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        style={styles.content}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <Columns flush>
          <Column flush>
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>TEMPLATE NAME</Text>
              <View style={styles.inputWrapper}>
                <MaterialCommunityIcons
                  name="lightning-bolt"
                  size={20}
                  color={theme.colors.onSurfaceVariant}
                />
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder="e.g., Weekly Groceries"
                  placeholderTextColor={theme.colors.onSurfaceVariant}
                  style={styles.input}
                  editable={!isSaving}
                />
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>TRANSACTION TYPE</Text>
              <View style={styles.typeSelector}>
                <TouchableOpacity
                  style={[
                    styles.typeButton,
                    type === TRANSACTION_TYPES.EXPENSE &&
                      styles.typeButtonActiveExpense,
                  ]}
                  onPress={() => {
                    setType(TRANSACTION_TYPES.EXPENSE);
                    setCategory("");
                  }}
                  disabled={isSaving}
                >
                  <MaterialCommunityIcons
                    name="arrow-up-circle"
                    size={20}
                    color={
                      type === TRANSACTION_TYPES.EXPENSE
                        ? theme.colors.onPrimary
                        : theme.colors.error
                    }
                  />
                  <Text
                    style={[
                      styles.typeButtonText,
                      type === TRANSACTION_TYPES.EXPENSE &&
                        styles.typeButtonTextActive,
                    ]}
                  >
                    Expense
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.typeButton,
                    type === TRANSACTION_TYPES.INCOME &&
                      styles.typeButtonActiveIncome,
                  ]}
                  onPress={() => {
                    setType(TRANSACTION_TYPES.INCOME);
                    setCategory("");
                  }}
                  disabled={isSaving}
                >
                  <MaterialCommunityIcons
                    name="arrow-down-circle"
                    size={20}
                    color={
                      type === TRANSACTION_TYPES.INCOME
                        ? theme.colors.onPrimary
                        : theme.colors.success
                    }
                  />
                  <Text
                    style={[
                      styles.typeButtonText,
                      type === TRANSACTION_TYPES.INCOME &&
                        styles.typeButtonTextActive,
                    ]}
                  >
                    Income
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>CATEGORY</Text>
              <TouchableOpacity
                style={styles.selectorButton}
                onPress={() => setShowCategoryPicker(true)}
                disabled={isSaving}
              >
                {selectedCategory ? (
                  <>
                    <View
                      style={[
                        styles.selectorIcon,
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
            </View>
          </Column>
          <Column flush>
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>ACCOUNT (OPTIONAL)</Text>
              <TouchableOpacity
                style={styles.selectorButton}
                onPress={() => setShowAccountPicker(true)}
                disabled={isSaving}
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
                        name={getAccountIcon(selectedAccount.type)}
                        size={20}
                        color={theme.colors.primary}
                      />
                    </View>
                    <View style={styles.accountSelectorInfo}>
                      <Text style={styles.selectorText}>
                        {selectedAccount.name}
                      </Text>
                      <Text style={styles.accountSubtext}>
                        {selectedAccount.currency} •{" "}
                        {ACCOUNT_TYPE_LABELS[selectedAccount.type]?.name ||
                          selectedAccount.type}
                      </Text>
                    </View>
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
            </View>

            <View style={styles.switchRow}>
              <View style={styles.switchInfo}>
                <Text style={styles.switchLabel}>Include preset amount</Text>
                <Text style={styles.switchDescription}>
                  Save a fixed amount with this template
                </Text>
              </View>
              <ToggleSwitch
                value={includeAmount}
                onValueChange={setIncludeAmount}
              />
            </View>

            {includeAmount && (
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>AMOUNT</Text>
                <View style={styles.inputWrapper}>
                  <Text style={styles.currencySymbol}>$</Text>
                  <TextInput
                    value={amount}
                    onChangeText={setAmount}
                    placeholder="0.00"
                    placeholderTextColor={theme.colors.onSurfaceVariant}
                    style={styles.input}
                    keyboardType="decimal-pad"
                    editable={!isSaving}
                  />
                </View>
              </View>
            )}

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>DESCRIPTION (OPTIONAL)</Text>
              <View
                style={[
                  styles.inputWrapper,
                  { height: 80, alignItems: "flex-start", paddingVertical: 12 },
                ]}
              >
                <TextInput
                  value={description}
                  onChangeText={setDescription}
                  placeholder="Add a note..."
                  placeholderTextColor={theme.colors.onSurfaceVariant}
                  style={[styles.input, { textAlignVertical: "top" }]}
                  multiline
                  editable={!isSaving}
                />
              </View>
            </View>
          </Column>
        </Columns>
      </ScrollView>

      <CategoryPicker
        visible={showCategoryPicker}
        onClose={() => setShowCategoryPicker(false)}
        onSelect={(cat) => setCategory(cat.id)}
        selectedId={category}
        type={type}
      />

      <AccountPicker
        visible={showAccountPicker}
        onClose={() => setShowAccountPicker(false)}
        onSelect={(acc) => setAccountId(acc?.id || "")}
        selectedId={accountId}
        allowNone={true}
      />

    </KeyboardAvoidingView>
  );
};

const getStyles = (theme, isDarkMode) =>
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
      backgroundColor: theme.colors.surfaceVariant,
      justifyContent: "center",
      alignItems: "center",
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
      fontSize: 11,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurfaceVariant,
      marginBottom: 8,
    },
    inputWrapper: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: theme.colors.surface,
      borderRadius: 16,
      paddingHorizontal: 16,
      height: 52,
      borderWidth: 1,
      borderColor: theme.colors.outline + "30",
      gap: 12,
    },
    input: {
      flex: 1,
      fontSize: 15,
      color: theme.colors.onSurface,
    },
    currencySymbol: {
      fontSize: 18,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurfaceVariant,
    },
    typeSelector: {
      flexDirection: "row",
      gap: 12,
    },
    typeButton: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      height: 52,
      borderRadius: 16,
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.outline + "30",
    },
    typeButtonActiveExpense: {
      backgroundColor: theme.colors.error,
      borderColor: theme.colors.error,
    },
    typeButtonActiveIncome: {
      backgroundColor: theme.colors.success,
      borderColor: theme.colors.success,
    },
    typeButtonText: {
      fontSize: 14,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurfaceVariant,
    },
    typeButtonTextActive: {
      color: theme.colors.onPrimary,
    },
    selectorButton: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: theme.colors.surface,
      borderRadius: 16,
      padding: 12,
      borderWidth: 1,
      borderColor: theme.colors.outline + "30",
    },
    selectorIcon: {
      width: 40,
      height: 40,
      borderRadius: 10,
      justifyContent: "center",
      alignItems: "center",
      marginRight: 12,
    },
    selectorText: {
      flex: 1,
      fontSize: 15,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
    },
    selectorPlaceholder: {
      flex: 1,
      fontSize: 15,
      color: theme.colors.onSurfaceVariant,
    },
    accountSelectorInfo: {
      flex: 1,
    },
    accountSubtext: {
      fontSize: 12,
      color: theme.colors.onSurfaceVariant,
      marginTop: 2,
    },
    switchRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      backgroundColor: theme.colors.surface,
      borderRadius: 16,
      padding: 16,
      marginBottom: 20,
      borderWidth: 1,
      borderColor: theme.colors.outline + "30",
    },
    switchInfo: {
      flex: 1,
      marginRight: 12,
    },
    switchLabel: {
      fontSize: 15,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
    },
    switchDescription: {
      fontSize: 12,
      color: theme.colors.onSurfaceVariant,
      marginTop: 2,
    },
    toggleSwitch: {
      width: 48,
      height: 28,
      borderRadius: 14,
      padding: 4,
      justifyContent: "center",
    },
    toggleSwitchThumb: {
      width: 20,
      height: 20,
      borderRadius: 10,
    },
  });

export default CreateTemplateScreen;
