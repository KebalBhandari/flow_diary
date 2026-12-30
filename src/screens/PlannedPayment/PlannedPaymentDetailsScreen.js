import React, { useState, useCallback, useMemo } from "react";
import { View, StyleSheet, TouchableOpacity, ScrollView } from "react-native";
import {
  Text,
  ActivityIndicator,
  Modal,
  Portal,
  FAB,
} from "react-native-paper";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useFocusEffect, useRoute, useNavigation } from "@react-navigation/native";
import { useQueryClient } from "@tanstack/react-query";
import {
  deletePlannedPayment,
  getPlannedPaymentById,
  updatePlannedPayment,
} from "../../services/plannedPaymentService";
import { transactionExists } from "../../services/dataService";
import { afterRecording, isFinished, occurrenceId, transactionFor } from "../../utils/plannedPayments";
import { useCreateTransaction, useTransactions } from "../../hooks/useTransactions";
import useTheme from "../../store/themeStore";
import { useDialogWidth, useTabletType } from "../../hooks/useLayout";
import { Column, Columns } from "../../components/ui";
import useAuthStore from "../../store/authStore";
import { useCategories } from "../../hooks/useCategories";
import { formatFullCurrency } from "../../utils/formatters";
import { categoryNameOf } from "../../utils/categoryTree";

import { type } from "../../config/theme";
import { appAlert } from "../../components/Dialog";
import { CalendarArt } from "../../components/CardArt";
import { saveStatus } from "../../components/SaveDialog";
import { countForReview } from "../../services/reviewService";

const PlannedPaymentDetailsScreen = () => {
  const route = useRoute();
  const navigation = useNavigation();
  const { paymentId } = route.params;

  const { currentTheme: theme } = useTheme();
  const dialogWidth = useDialogWidth();
  const { categories } = useCategories();
  const user = useAuthStore((st) => st.user);
  const queryClient = useQueryClient();
  const { mutateAsync: createTransaction } = useCreateTransaction();
  const { transactions: historyTransactions, isLoading: historyLoading } = useTransactions({
    plannedPaymentId: paymentId,
    limit: 20
  });
  const styles = useTabletType(getStyles(theme));
  const [payment, setPayment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);

  const load = useCallback(async () => {
    try {
      setPayment(await getPlannedPaymentById(paymentId));
    } catch (error) {
      console.error("Error fetching payment details: ", error);
    } finally {
      setLoading(false);
    }
  }, [paymentId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const categoryInfo = useMemo(() => {
    if (!payment?.category) return { name: "Unknown", icon: "shape" };
    return categories.find(cat => cat.id === payment.category) || {
      name: categoryNameOf(categories, payment),
      icon: "shape",
    };
  }, [categories, payment?.category]);

  const handleProcessPayment = async () => {
    saveStatus.confirm({
      icon: "cash-check",
      tone: "moss",
      title: "Record this payment now?",
      body: `${payment.name} · ${formatFullCurrency(payment.amount, payment.currency, payment.symbol)}\nA transaction is added today${payment.paymentType === "Recurring" ? " and the next date moves forward" : ""}`,
      confirm: { label: "Record", icon: "check" },
      onConfirm: async () => {
            setLoading(true);
            saveStatus.begin({ icon: "cash-check", title: "Recording payment" });
            try {
              // The fixed id keeps auto record from adding this date again.
              const id = occurrenceId(payment);
              await createTransaction({
                ...((await transactionExists(id)) ? {} : { id }),
                ...transactionFor(payment, { date: new Date(), prefix: "Manual payment" }),
              });
              await updatePlannedPayment(payment.id, afterRecording(payment));
              await load();
              queryClient.invalidateQueries({ queryKey: ["plannedPayments"] });

              saveStatus.succeed({
                title: "Payment recorded",
                body: `${payment.name} · ${formatFullCurrency(payment.amount, payment.currency, payment.symbol)}`,
              });
              countForReview();
            } catch (error) {
              console.error("Error processing payment:", error);
              saveStatus.fail();
              appAlert("Error", "Failed to process payment.");
            } finally {
              setLoading(false);
            }
          },
    });
  };

  const handleEdit = () => {
    setModalVisible(false);
    navigation.navigate("AddPlannedPaymentScreen", { paymentId: payment.id });
  };

  const handleDelete = async () => {
    saveStatus.confirm({
      icon: "trash-can-outline",
      tone: "clay",
      title: "Delete this planned payment?",
      body: `${payment?.name || "This payment"} stops showing up. Transactions already recorded stay`,
      confirm: { label: "Delete", icon: "trash-can-outline" },
      onConfirm: async () => {
            try {
              setModalVisible(false);
              saveStatus.begin({ title: "Deleting payment" });
              await deletePlannedPayment(paymentId);
              queryClient.invalidateQueries({ queryKey: ["plannedPayments"] });
              saveStatus.succeed({ title: "Payment deleted", body: payment?.name || "" });
              navigation.goBack();
            } catch (error) {
              console.error("Error deleting document: ", error);
              saveStatus.fail();
              appAlert("Error", "Could not delete the payment.");
            }
          },
    });
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
        <Text style={styles.loadingText}>Loading payment...</Text>
      </View>
    );
  }

  if (!payment) {
    setTimeout(() => {
      if (navigation.canGoBack()) navigation.goBack();
    }, 2000);
    return (
      <View style={styles.errorContainer}>
        <View style={[styles.errorIconContainer, { backgroundColor: theme.colors.errorContainer }]}>
          <MaterialCommunityIcons name="alert-circle" size={40} color={theme.colors.error} />
        </View>
        <Text style={styles.errorTitle}>Payment not found</Text>
        <Text style={styles.errorDescription}>
          The payment you're looking for doesn't exist or may have been deleted.
        </Text>
        <TouchableOpacity
          style={[styles.errorButton, { backgroundColor: theme.colors.primary }]}
          onPress={() => navigation.goBack()}
        >
          <Text style={[styles.errorButtonText, { color: theme.colors.onPrimary }]}>Go back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const isIncome = payment.type === "income";
  const amountColor = isIncome ? theme.colors.success : theme.colors.error;
  const isRecurring = payment.paymentType === "Recurring";

  return (
    <View style={styles.container}>
      <Portal>
        <Modal
          visible={modalVisible}
          onDismiss={() => setModalVisible(false)}
          contentContainerStyle={[styles.modalContainer, dialogWidth]}
        >
          <Text style={styles.modalTitle}>Options</Text>
          <TouchableOpacity style={styles.modalOption} onPress={handleEdit}>
            <View style={[styles.modalOptionIcon, { backgroundColor: theme.colors.primaryContainer }]}>
              <MaterialCommunityIcons name="pencil" size={18} color={theme.colors.primary} />
            </View>
            <Text style={styles.modalOptionText}>Edit payment</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.modalOption} onPress={handleDelete}>
            <View style={[styles.modalOptionIcon, { backgroundColor: theme.colors.errorContainer }]}>
              <MaterialCommunityIcons name="delete" size={18} color={theme.colors.error} />
            </View>
            <Text style={[styles.modalOptionText, { color: theme.colors.error }]}>Delete payment</Text>
          </TouchableOpacity>
        </Modal>
      </Portal>

      <View style={styles.header}>
        <View style={styles.headerContent}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <MaterialCommunityIcons name="arrow-left" size={22} color={theme.colors.onSurface} />
          </TouchableOpacity>
          <View style={styles.titleContainer}>
            <Text style={styles.headerTitle}>Payment details</Text>
          </View>
          <TouchableOpacity
            style={styles.menuButton}
            onPress={() => setModalVisible(true)}
          >
            <MaterialCommunityIcons name="dots-vertical" size={22} color={theme.colors.onSurface} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Columns>
          <Column>
            <View style={styles.mainCard}>
              <CalendarArt color={amountColor} />
              <View style={styles.cardHeader}>
                <View style={[styles.categoryIconLarge, { backgroundColor: amountColor + "20" }]}>
                  <MaterialCommunityIcons name={categoryInfo.icon || "shape"} size={32} color={amountColor} />
                </View>
                <View style={styles.cardHeaderText}>
                  <Text style={styles.categoryName}>{categoryInfo.name}</Text>
                  <Text style={styles.paymentName} numberOfLines={2}>{payment.name}</Text>
                </View>
              </View>

              <View style={styles.amountContainer}>
                <Text style={[styles.amount, { color: amountColor }]}>
                  {isIncome ? "+ " : "- "}
                  {formatFullCurrency(payment.amount, payment.currency, payment.symbol)}
                </Text>
              </View>

              <View style={styles.badgesRow}>
                <View style={[styles.badge, { backgroundColor: amountColor + "15" }]}>
                  <MaterialCommunityIcons
                    name={isIncome ? "arrow-up" : "arrow-down"}
                    size={14}
                    color={amountColor}
                  />
                  <Text style={[styles.badgeText, { color: amountColor }]}>
                    {payment.type?.toUpperCase()}
                  </Text>
                </View>

                <View style={[styles.badge, { backgroundColor: theme.colors.surfaceVariant }]}>
                  <MaterialCommunityIcons
                    name={isRecurring ? "update" : "calendar-check"}
                    size={14}
                    color={theme.colors.onSurfaceVariant}
                  />
                  <Text style={[styles.badgeText, { color: theme.colors.onSurfaceVariant }]}>
                    {payment.paymentType}
                  </Text>
                </View>
              </View>

              {isFinished(payment) ? (
                <View style={[styles.processButton, { backgroundColor: theme.colors.surfaceVariant }]}>
                  <MaterialCommunityIcons name="check" size={20} color={theme.colors.onSurfaceVariant} />
                  <Text style={[styles.processButtonText, { color: theme.colors.onSurfaceVariant }]}>
                    {isRecurring ? "Finished" : "Recorded"}
                  </Text>
                </View>
              ) : (
                <TouchableOpacity
                  style={[styles.processButton, { backgroundColor: theme.colors.primary }]}
                  onPress={handleProcessPayment}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.processButtonText, { color: theme.colors.onPrimary }]}>Process payment manually</Text>
                  <MaterialCommunityIcons name="arrow-right" size={20} color={theme.colors.onPrimary} />
                </TouchableOpacity>
              )}
            </View>
          </Column>
          <Column top={8}>
            <View style={styles.detailsCard}>
              <Text style={styles.sectionTitle}>Schedule</Text>

              {isRecurring ? (
                <>
                  <View style={styles.detailRow}>
                    <View style={styles.detailLabelContainer}>
                      <MaterialCommunityIcons name="calendar-start" size={18} color={theme.colors.onSurfaceVariant} />
                      <Text style={styles.detailLabel}>Start date</Text>
                    </View>
                    <Text style={styles.detailValue}>{new Date(payment.date).toLocaleDateString()}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <View style={styles.detailLabelContainer}>
                      <MaterialCommunityIcons name="calendar-end" size={18} color={theme.colors.onSurfaceVariant} />
                      <Text style={styles.detailLabel}>End date</Text>
                    </View>
                    <Text style={styles.detailValue}>
                      {payment.endDate ? new Date(payment.endDate).toLocaleDateString() : "No end date"}
                    </Text>
                  </View>
                  <View style={styles.detailRow}>
                    <View style={styles.detailLabelContainer}>
                      <MaterialCommunityIcons name="repeat" size={18} color={theme.colors.onSurfaceVariant} />
                      <Text style={styles.detailLabel}>Frequency</Text>
                    </View>
                    <View style={[styles.frequencyBadge, { backgroundColor: theme.colors.primaryContainer }]}>
                      <Text style={[styles.frequencyBadgeText, { color: theme.colors.primary }]}>
                        Every {payment.frequencyValue} {payment.frequencyUnit}
                      </Text>
                    </View>
                  </View>
                </>
              ) : (
                <View style={styles.detailRow}>
                  <View style={styles.detailLabelContainer}>
                    <MaterialCommunityIcons name="calendar-check" size={18} color={theme.colors.onSurfaceVariant} />
                    <Text style={styles.detailLabel}>Payment date</Text>
                  </View>
                  <Text style={styles.detailValue}>{new Date(payment.date).toLocaleDateString()}</Text>
                </View>
              )}
            </View>

            <View style={styles.detailsCard}>
              <Text style={styles.sectionTitle}>Settings</Text>

              <View style={styles.detailRow}>
                <View style={styles.detailLabelContainer}>
                  <MaterialCommunityIcons
                    name={payment.showInDashboard ? "view-dashboard" : "view-dashboard-outline"}
                    size={18}
                    color={theme.colors.onSurfaceVariant}
                  />
                  <Text style={styles.detailLabel}>Show in Dashboard</Text>
                </View>
                <View style={[
                  styles.statusBadge,
                  { backgroundColor: payment.showInDashboard ? theme.colors.successContainer : theme.colors.surfaceVariant }
                ]}>
                  <Text style={[
                    styles.statusBadgeText,
                    { color: payment.showInDashboard ? theme.colors.success : theme.colors.onSurfaceVariant }
                  ]}>
                    {payment.showInDashboard ? "Yes" : "No"}
                  </Text>
                </View>
              </View>

              <View style={styles.detailRow}>
                <View style={styles.detailLabelContainer}>
                  <MaterialCommunityIcons
                    name="robot"
                    size={18}
                    color={theme.colors.onSurfaceVariant}
                  />
                  <Text style={styles.detailLabel}>Auto record transaction</Text>
                </View>
                <View style={[
                  styles.statusBadge,
                  { backgroundColor: payment.autoRecord ? theme.colors.primaryContainer : theme.colors.surfaceVariant }
                ]}>
                  <Text style={[
                    styles.statusBadgeText,
                    { color: payment.autoRecord ? theme.colors.primary : theme.colors.onSurfaceVariant }
                  ]}>
                    {payment.autoRecord ? "On" : "Off"}
                  </Text>
                </View>
              </View>
            </View>

            {payment.description ? (
              <View style={styles.detailsCard}>
                <Text style={styles.sectionTitle}>Description</Text>
                <Text style={styles.descriptionText}>{payment.description}</Text>
              </View>
            ) : null}

            {historyTransactions && historyTransactions.length > 0 && (
              <View style={styles.detailsCard}>
                <Text style={styles.sectionTitle}>Payment history</Text>
                {historyTransactions.map((tx, index) => (
                  <View key={tx.id} style={[
                    styles.historyRow,
                    index < historyTransactions.length - 1 && styles.historyRowBorder
                  ]}>
                    <View style={styles.historyLeft}>
                      <View style={[styles.historyIcon, { backgroundColor: (tx.type === 'income' ? theme.colors.success : theme.colors.error) + '15' }]}>
                        <MaterialCommunityIcons
                          name={tx.type === 'income' ? 'arrow-up' : 'arrow-down'}
                          size={16}
                          color={tx.type === 'income' ? theme.colors.success : theme.colors.error}
                        />
                      </View>
                      <View>
                        <Text style={styles.historyDate}>
                          {new Date(tx.date).toLocaleDateString()}
                        </Text>
                        <Text style={styles.historySubtext}>
                          {new Date(tx.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </Text>
                      </View>
                    </View>
                    <Text style={[
                      styles.historyAmount,
                      { color: tx.type === 'income' ? theme.colors.success : theme.colors.error }
                    ]}>
                      {tx.type === 'income' ? '+' : '-'} {formatFullCurrency(tx.amount, tx.currency, tx.symbol)}
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </Column>
        </Columns>
      </ScrollView>

      <FAB
        icon="pencil"
        style={[styles.fab, { backgroundColor: theme.colors.primary }]}
        onPress={handleEdit}
        color={theme.colors.onPrimary}
      />
    </View>
  );
};

const getStyles = (theme) => StyleSheet.create({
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
  header: {
    backgroundColor: theme.colors.background,
    paddingTop: 8,
    paddingBottom: 12,
  },
  headerContent: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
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
  mainCard: {
    overflow: "hidden",
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 16,
    padding: 16,
    backgroundColor: theme.colors.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: theme.colors.outline + "15",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
    gap: 12,
  },
  cardHeaderText: {
    flex: 1,
  },
  categoryIconLarge: {
    width: 48,
    height: 48,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
  },
  paymentName: {
    fontSize: 18,
    fontFamily: type.uiMedium,
    color: theme.colors.onSurface,
    marginBottom: 1,
  },
  categoryName: {
    fontSize: 12,
    color: theme.colors.onSurfaceVariant,
    fontFamily: type.uiMedium,
    marginBottom: 2,
  },
  amountContainer: {
    marginBottom: 16,
  },
  amount: {
    fontSize: 34,
    fontFamily: type.uiMedium,
  },
  badgesRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    gap: 8,
  },
  badgeText: {
    fontSize: 11,
    fontFamily: type.uiMedium,
  },
  divider: {
    height: 1,
    width: "100%",
    marginBottom: 16,
  },
  processButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 16,
    width: "100%",
  },
  processButtonText: {
    fontSize: 14,
    fontFamily: type.uiMedium,
    justifyContent: "center",
    alignItems: "center",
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
  sectionTitle: {
    fontSize: 14,
    fontFamily: type.uiMedium,
    color: theme.colors.onSurface,
    marginBottom: 16,
  },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.outline + "15",
  },
  detailLabelContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  detailLabel: {
    fontSize: 14,
    color: theme.colors.onSurfaceVariant,
    fontFamily: type.uiMedium,
  },
  detailValue: {
    fontSize: 14,
    fontFamily: type.uiMedium,
    color: theme.colors.onSurface,
  },
  frequencyBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 8,
  },
  frequencyBadgeText: {
    fontSize: 12,
    fontFamily: type.uiMedium,
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusBadgeText: {
    fontSize: 12,
    fontFamily: type.uiMedium,
  },
  descriptionText: {
    fontSize: 14,
    color: theme.colors.onSurface,
    lineHeight: 22,
  },
  modalContainer: {
    backgroundColor: theme.colors.surface,
    padding: 20,
    margin: 20,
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
    gap: 12,
  },
  modalOptionIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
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
  },
  processButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 24,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
  },
  processButtonText: {
    fontSize: 14,
    fontFamily: type.uiMedium,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
  },
  processButtonText: {
    fontSize: 14,
    fontFamily: type.uiMedium,
  },
  historyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
  },
  historyRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.outline + '15',
  },
  historyLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  historyIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  historyDate: {
    fontSize: 14,
    fontFamily: type.uiMedium,
    color: theme.colors.onSurface,
  },
  historySubtext: {
    fontSize: 12,
    color: theme.colors.onSurfaceVariant,
  },
  historyAmount: {
    fontSize: 14,
    fontFamily: type.uiMedium,
  },
});

export default PlannedPaymentDetailsScreen;
