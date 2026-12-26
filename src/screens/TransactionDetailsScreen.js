import React, { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  View,
  StyleSheet,
  ScrollView,
  Dimensions,
  RefreshControl,
  TouchableOpacity,
  Platform,
  } from "react-native";
import {
  Text,
  FAB,
  Modal,
  Portal,
  Icon,
  ActivityIndicator,
  Button,
} from "react-native-paper";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { formatCurrency } from "../utils/formatters";
import AppLoader from "../components/AppLoader";
import { saveStatus } from "../components/SaveDialog";
import useTheme from "../store/themeStore";
import { useDialogWidth, useTabletType } from "../hooks/useLayout";
import { Column, Columns } from "../components/ui";
import { useTransaction, useDeleteTransaction } from "../hooks/useTransactions";
import { useCategories } from "../hooks/useCategories";

import { type } from "../config/theme";
import { appAlert } from "../components/Dialog";
import { TransactionArt } from "../components/CardArt";
import { PrivacyReveal } from "../components/PrivacyReveal";
import { transactionRef } from "../utils/transactionRef";
import { setTransactionReference } from "../services/dataService";
const { width: SCREEN_WIDTH } = Dimensions.get("window");

const getTransactionIcon = (type, category) => {
  if (type === "income") return "arrow-up";
  if (type === "expense") return "arrow-down";
  if (type === "transfer") return "swap-horizontal";

  const categoryIcons = {
    food: "food",
    shopping: "shopping",
    transportation: "car",
    entertainment: "movie",
    healthcare: "hospital",
    bills: "file-document",
    salary: "cash",
    investment: "chart-line",
    groceries: "cart",
    dining: "silverware-fork-knife",
    travel: "airplane",
    education: "school",
    gift: "gift",
    other: "cash",
  };
  return categoryIcons[category] || "cash";
};

export const TransactionDetailsScreen = ({ navigation, route }) => {
  const { currentTheme: theme } = useTheme();
  const dialogWidth = useDialogWidth();
  const { transactionId, embedded } = route.params;
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [showId, setShowId] = useState(false);
  const queryClient = useQueryClient();

  const {
    data: transaction,
    isLoading: transactionLoading,
    refetch: refetchTransaction,
  } = useTransaction(transactionId);

  const { mutate: deleteTransaction } = useDeleteTransaction();
  const { categories } = useCategories();
  const [isDeletingLocal, setIsDeletingLocal] = useState(false);

  const onRefresh = async () => {
    setRefreshing(true);
    await refetchTransaction();
    setRefreshing(false);
  };

  const handleEdit = () => {
    setModalVisible(false);
    navigation.navigate("AddTransactionScreen", { transactionId });
  };

  const handleDelete = () => {
    setModalVisible(false);
    saveStatus.confirm({
      icon: "trash-can-outline",
      tone: "clay",
      title: "Delete this transaction?",
      body: "This can't be undone",
      confirm: { label: "Delete", icon: "trash-can-outline" },
      onConfirm: () => {
            setIsDeletingLocal(true);
            saveStatus.begin({ icon: "trash-can-outline", title: "Deleting transaction" });
            deleteTransaction(transaction.id, {
              onSuccess: () => {
                saveStatus.succeed({ title: "Transaction deleted", body: transaction?.description || "" });
                if (!embedded) navigation.goBack();
              },
              onError: () => {
                saveStatus.fail();
                appAlert("Error", "The transaction could not be deleted. Try again");
              },
              onSettled: () => {
                setIsDeletingLocal(false);
              },
            });
          },
    });
  };

  const isTransfer = transaction?.type === "transfer";
  const displayType = transaction?.displayType || transaction?.type;
  const displayAmount = transaction?.fromAmount || transaction?.amount || 0;

  const getDisplayAmount = () => {
    if (isTransfer) {
      return displayAmount;
    }
    return transaction?.amount || 0;
  };

  const getAmountColor = () => {
    if (isTransfer) {
      return theme.colors.primary;
    }
    return displayType === "income" ? theme.colors.success : theme.colors.error;
  };

  const getAmountSign = () => {
    if (isTransfer) {
      return "";
    }
    return displayType === "income" ? "+" : "-";
  };

  const getCurrencyInfo = () => {
    if (isTransfer && transaction?.isSourceAccount === false) {
      return {
        currency: transaction.toCurrency || transaction.currency,
        symbol: transaction.toSymbol || transaction.symbol,
      };
    }
    return {
      currency: transaction?.currency,
      symbol: transaction?.symbol,
    };
  };

  const getCategoryName = () => {
    if (transaction?.categoryName) return transaction.categoryName;
    if (!transaction?.category) return "Uncategorized";
    const category = categories?.find(c => c.id === transaction.category);
    return category?.name || transaction.category || "Uncategorized";
  };

  const needsReference = !!transaction?.id && !transaction.reference;
  const categoriesReady = transaction?.type === "transfer" || !!transaction?.categoryName || (categories?.length ?? 0) > 0;
  useEffect(() => {
    if (!needsReference || !categoriesReady) return;
    let cancelled = false;
    const made = transactionRef(transaction, getCategoryName());
    setTransactionReference(transaction.id, made)
      .then((saved) => {
        if (cancelled) return;
        queryClient.setQueryData(["transaction", transaction.id], (old) => (old ? { ...old, reference: saved } : old));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [transaction?.id, needsReference, categoriesReady]);

  const styles = useTabletType(getStyles(theme));

  if (transactionLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
        <Text style={styles.loadingText}>Loading transaction...</Text>
      </View>
    );
  }

  if (!transaction) {
    return (
      <View style={styles.errorContainer}>
        <View
          style={[
            styles.errorIconContainer,
            { backgroundColor: theme.colors.errorContainer },
          ]}
        >
          <MaterialCommunityIcons
            name="alert-circle"
            size={40}
            color={theme.colors.error}
          />
        </View>
        <Text style={styles.errorTitle}>Transaction not found</Text>
        <Text style={styles.errorDescription}>
          The transaction you're looking for doesn't exist or may have been
          deleted.
        </Text>
        {!embedded && (
          <TouchableOpacity
            style={[styles.errorButton, { backgroundColor: theme.colors.primary }]}
            onPress={() => navigation.goBack()}
          >
            <Text style={[styles.errorButtonText, { color: theme.colors.onPrimary }]}>
              Go back
            </Text>
          </TouchableOpacity>
        )}
      </View>
    );
  }

  const { currency, symbol } = getCurrencyInfo();
  const amount = getDisplayAmount();
  const absoluteAmount = Math.abs(amount);

  return (
    <View style={styles.container}>
      {isDeletingLocal && <AppLoader />}

      <Portal>
        <Modal
          visible={modalVisible}
          onDismiss={() => setModalVisible(false)}
          contentContainerStyle={[styles.modalContainer, dialogWidth]}
        >
          <Text style={styles.modalTitle}>Options</Text>
          <TouchableOpacity style={styles.modalOption} onPress={handleEdit}>
            <View
              style={[
                styles.modalOptionIcon,
                { backgroundColor: theme.colors.primaryContainer },
              ]}
            >
              <MaterialCommunityIcons
                name="pencil"
                size={18}
                color={theme.colors.primary}
              />
            </View>
            <Text style={styles.modalOptionText}>Edit transaction</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.modalOption} onPress={handleDelete}>
            <View
              style={[
                styles.modalOptionIcon,
                { backgroundColor: theme.colors.errorContainer },
              ]}
            >
              <MaterialCommunityIcons
                name="delete"
                size={18}
                color={theme.colors.error}
              />
            </View>
            <Text style={[styles.modalOptionText, { color: theme.colors.error }]}>
              Delete transaction
            </Text>
          </TouchableOpacity>
        </Modal>
      </Portal>

      <View style={styles.header}>
        <View style={styles.headerContent}>
          <TouchableOpacity
            style={[
              styles.backButton,
            ]}
            onPress={embedded ? handleEdit : () => navigation.goBack()}
            accessibilityRole="button"
            accessibilityLabel={embedded ? "Edit transaction" : "Back"}
          >
            <MaterialCommunityIcons
              name={embedded ? "pencil-outline" : "arrow-left"}
              size={22}
              color={theme.colors.onSurface}
            />
          </TouchableOpacity>
          <View style={styles.titleContainer}>
            <Text style={styles.headerTitle}>Transaction details</Text>
          </View>
          <TouchableOpacity
            style={[
              styles.menuButton,
            ]}
            onPress={() => setModalVisible(true)}
          >
            <MaterialCommunityIcons
              name="dots-vertical"
              size={22}
              color={theme.colors.onSurface}
            />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[theme.colors.primary]}
            tintColor={theme.colors.primary}
          />
        }
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Columns>
          <Column>
            <View style={styles.mainCard}>
              <TransactionArt kind={isTransfer ? "transfer" : displayType === "income" ? "income" : "expense"} color={getAmountColor()} />
              <View
                style={[
                  styles.typeBadge,
                  { backgroundColor: getAmountColor() + "15" },
                ]}
              >
                <MaterialCommunityIcons
                  name={getTransactionIcon(transaction?.type, transaction?.category)}
                  size={16}
                  color={getAmountColor()}
                />
                <Text style={[styles.typeBadgeText, { color: getAmountColor() }]}>
                  {transaction?.type?.charAt(0).toUpperCase() +
                    transaction?.type?.slice(1)}
                </Text>
              </View>

              <Text style={styles.transactionTitle}>
                {isTransfer
                  ? "Transfer"
                  : getCategoryName()}
              </Text>

              <Text style={styles.transactionDescription}>
                {isTransfer
                  ? transaction?.description || "Account transfer"
                  : transaction?.description || "No description"}
              </Text>

              <Text style={[styles.transactionAmount, { color: getAmountColor() }]}>
                {getAmountSign()}
                {formatCurrency(absoluteAmount, currency, symbol)}
              </Text>

              <View style={styles.dateTimeRow}>
                <View style={styles.dateTimeItem}>
                  <MaterialCommunityIcons
                    name="calendar"
                    size={16}
                    color={theme.colors.onSurfaceVariant}
                  />
                  <Text style={styles.dateTimeText}>
                    {transaction?.date
                      ? new Date(transaction.date).toLocaleDateString("en-US", {
                        weekday: "short",
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })
                      : "N/A"}
                  </Text>
                </View>
                <View style={styles.dateTimeItem}>
                  <MaterialCommunityIcons
                    name="clock-outline"
                    size={16}
                    color={theme.colors.onSurfaceVariant}
                  />
                  <Text style={styles.dateTimeText}>
                    {transaction?.date
                      ? new Date(transaction.date).toLocaleTimeString("en-US", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })
                      : "N/A"}
                  </Text>
                </View>
              </View>
            </View>
          </Column>
          <Column top={8}>
            {isTransfer && (
              <View style={styles.transferCard}>
                <Text style={styles.sectionTitle}>Transfer details</Text>
                <View style={styles.transferFlow}>
                  <View style={styles.transferAccount}>
                    <View
                      style={[
                        styles.transferAccountIcon,
                        { backgroundColor: theme.colors.errorContainer },
                      ]}
                    >
                      <MaterialCommunityIcons
                        name="arrow-up"
                        size={18}
                        color={theme.colors.error}
                      />
                    </View>
                    <Text style={styles.transferLabel}>From</Text>
                    <Text style={styles.transferAccountName} numberOfLines={1}>
                      {transaction?.accountName || "Unknown"}
                    </Text>
                    <Text
                      style={[styles.transferAmount, { color: theme.colors.error }]}
                    >
                      -{" "}
                      {formatCurrency(
                        transaction?.fromAmount || transaction?.amount || 0,
                        transaction?.currency,
                        transaction?.symbol
                      )}
                    </Text>
                  </View>

                  <View style={styles.transferArrow}>
                    <MaterialCommunityIcons
                      name="arrow-right"
                      size={20}
                      color={theme.colors.onSurfaceVariant}
                    />
                  </View>

                  <View style={styles.transferAccount}>
                    <View
                      style={[
                        styles.transferAccountIcon,
                        { backgroundColor: theme.colors.successContainer },
                      ]}
                    >
                      <MaterialCommunityIcons
                        name="arrow-down"
                        size={18}
                        color={theme.colors.success}
                      />
                    </View>
                    <Text style={styles.transferLabel}>To</Text>
                    <Text style={styles.transferAccountName} numberOfLines={1}>
                      {transaction?.toAccountName || "Unknown"}
                    </Text>
                    <Text
                      style={[
                        styles.transferAmount,
                        { color: theme.colors.success },
                      ]}
                    >
                      +{" "}
                      {formatCurrency(
                        transaction?.toAmount || 0,
                        transaction?.toCurrency,
                        transaction?.toSymbol
                      )}
                    </Text>
                  </View>
                </View>

                {transaction?.exchangeRate && (
                  <View
                    style={[
                      styles.exchangeRateBadge,
                      { backgroundColor: theme.colors.surfaceVariant },
                    ]}
                  >
                    <MaterialCommunityIcons
                      name="swap-horizontal"
                      size={14}
                      color={theme.colors.onSurfaceVariant}
                    />
                    <Text style={styles.exchangeRateText}>
                      1 {transaction.currency} ={" "}
                      {parseFloat(transaction.exchangeRate).toFixed(4)}{" "}
                      {transaction.toCurrency}
                    </Text>
                  </View>
                )}
              </View>
            )}

            <View style={styles.detailsCard}>
              <Text style={styles.sectionTitle}>Details</Text>

              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Account</Text>
                <Text style={styles.detailValue}>
                  {isTransfer && transaction?.isSourceAccount === false
                    ? transaction?.toAccountName || "Unknown account"
                    : transaction?.accountName || "Unknown account"}
                </Text>
              </View>

              {!isTransfer && (
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Category</Text>
                  <View
                    style={[
                      styles.categoryBadge,
                      { backgroundColor: theme.colors.surfaceVariant },
                    ]}
                  >
                    <Text style={styles.categoryBadgeText}>
                      {getCategoryName()}
                    </Text>
                  </View>
                </View>
              )}

              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Payment method</Text>
                <Text style={styles.detailValue}>
                  {transaction?.paymentMethod || "Not specified"}
                </Text>
              </View>

              {transaction?.notes && (
                <View style={styles.notesRow}>
                  <Text style={styles.detailLabel}>Notes</Text>
                  <Text style={styles.notesText}>{transaction.notes}</Text>
                </View>
              )}

              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Reference</Text>
                <View style={styles.idValue}>
                  <PrivacyReveal hidden={!showId} dotSize={5} color={theme.colors.onSurfaceVariant} align="right" style={styles.idReveal}>
                    <Text style={styles.transactionId} selectable={showId} numberOfLines={1}>
                      {transaction?.reference || "—"}
                    </Text>
                  </PrivacyReveal>
                  <TouchableOpacity
                    onPress={() => setShowId((v) => !v)}
                    style={styles.idEye}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel={showId ? "Hide reference" : "Show reference"}
                  >
                    <MaterialCommunityIcons
                      name={showId ? "eye-off-outline" : "eye-outline"}
                      size={18}
                      color={theme.colors.onSurfaceVariant}
                    />
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </Column>
        </Columns>
      </ScrollView>

      {!embedded && (
        <FAB
          icon="pencil"
          style={[styles.fab, { backgroundColor: theme.colors.primary }]}
          onPress={handleEdit}
          color={theme.colors.onPrimary}
        />
      )}
    </View>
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
    menuButton: {
      width: 40,
      height: 40,
      borderRadius: 12,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: theme.colors.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: theme.colors.outline,
    },
    content: {
      paddingBottom: 100,
    },
    loadingContainer: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: theme.colors.background,
    },
    loadingText: {
      marginTop: 16,
      color: theme.colors.onSurfaceVariant,
      fontSize: 14,
    },
    errorContainer: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: theme.colors.background,
      paddingHorizontal: 40,
    },
    errorIconContainer: {
      width: 80,
      height: 80,
      borderRadius: 24,
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 20,
    },
    errorTitle: {
      fontSize: 16,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
      marginBottom: 8,
    },
    errorDescription: {
      fontSize: 13,
      color: theme.colors.onSurfaceVariant,
      textAlign: "center",
      marginBottom: 24,
      lineHeight: 20,
    },
    errorButton: {
      paddingHorizontal: 24,
      paddingVertical: 12,
      borderRadius: 12,
    },
    errorButtonText: {
      fontSize: 14,
      fontFamily: type.uiMedium,
    },

    mainCard: {
      overflow: "hidden",
      marginHorizontal: 16,
      marginTop: 8,
      marginBottom: 16,
      padding: 24,
      backgroundColor: theme.colors.surface,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: theme.colors.outline + "30",
      alignItems: "center",
    },
    typeBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 20,
      marginBottom: 16,
    },
    typeBadgeText: {
      fontSize: 12,
      fontFamily: type.uiMedium,
    },
    transactionTitle: {
      fontSize: 20,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
      textAlign: "center",
      marginBottom: 8,
      textTransform: "capitalize",
    },
    transactionDescription: {
      fontSize: 13,
      color: theme.colors.onSurfaceVariant,
      textAlign: "center",
      marginBottom: 20,
    },
    transactionAmount: {
      fontSize: 36,
      fontFamily: type.uiMedium,
      marginBottom: 20,
    },
    dateTimeRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 20,
    },
    dateTimeItem: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    dateTimeText: {
      fontSize: 12,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurfaceVariant,
    },

    transferCard: {
      marginHorizontal: 16,
      marginBottom: 16,
      padding: 20,
      backgroundColor: theme.colors.surface,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: theme.colors.outline + "30",
    },
    sectionTitle: {
      fontSize: 14,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
      marginBottom: 16,
    },
    transferFlow: {
      flexDirection: "row",
      alignItems: "center",
    },
    transferAccount: {
      flex: 1,
      alignItems: "center",
    },
    transferAccountIcon: {
      width: 40,
      height: 40,
      borderRadius: 12,
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 8,
    },
    transferLabel: {
      fontSize: 10,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurfaceVariant,
      marginBottom: 4,
    },
    transferAccountName: {
      fontSize: 13,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
      textAlign: "center",
      marginBottom: 8,
    },
    transferAmount: {
      fontSize: 13,
      fontFamily: type.uiMedium,
    },
    transferArrow: {
      paddingHorizontal: 12,
    },
    exchangeRateBadge: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      marginTop: 16,
      padding: 12,
      borderRadius: 12,
    },
    exchangeRateText: {
      fontSize: 11,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurfaceVariant,
    },

    detailsCard: {
      marginHorizontal: 16,
      marginBottom: 16,
      padding: 20,
      backgroundColor: theme.colors.surface,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: theme.colors.outline + "30",
    },
    detailRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.outline + "15",
    },
    detailLabel: {
      fontSize: 13,
      color: theme.colors.onSurfaceVariant,
      fontFamily: type.uiMedium,
    },
    detailValue: {
      fontSize: 13,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
      textAlign: "right",
      maxWidth: "60%",
    },
    categoryBadge: {
      paddingHorizontal: 12,
      paddingVertical: 4,
      borderRadius: 8,
    },
    categoryBadgeText: {
      fontSize: 12,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
    },
    notesRow: {
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.outline + "15",
    },
    notesText: {
      fontSize: 13,
      color: theme.colors.onSurface,
      marginTop: 8,
      lineHeight: 20,
    },
    idValue: { flexDirection: "row", alignItems: "center", gap: 8, flexShrink: 1, marginLeft: 16 },
    idReveal: { flexShrink: 1, alignItems: "flex-end" },
    idEye: {
      width: 32,
      height: 32,
      borderRadius: 10,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: theme.colors.surfaceVariant,
    },
    transactionId: {
      fontSize: 12,
      letterSpacing: 0.5,
      color: theme.colors.onSurfaceVariant,
      fontFamily: type.mono,
    },

    modalContainer: {
      backgroundColor: theme.colors.surface,
      padding: 20,
      marginHorizontal: 20,
      borderRadius: 20,
    },
    modalTitle: {
      fontSize: 16,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
      marginBottom: 16,
    },
    modalOption: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: 12,
      gap: 16,
    },
    modalOptionIcon: {
      width: 40,
      height: 40,
      borderRadius: 12,
      justifyContent: "center",
      alignItems: "center",
    },
    modalOptionText: {
      fontSize: 14,
      fontFamily: type.uiMedium,
      color: theme.colors.onSurface,
    },

    fab: {
      position: "absolute",
      right: 20,
      bottom: 20,
      borderRadius: 16,
    },
  });

export default TransactionDetailsScreen;
