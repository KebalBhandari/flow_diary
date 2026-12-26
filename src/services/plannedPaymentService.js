import {
  localGetPlannedPayments,
  localGetPlannedPayment,
  localCreatePlannedPayment,
  localUpdatePlannedPayment,
  localDeletePlannedPayment,
} from "./localService";
import { LOCAL_USER_ID } from "./db";

export const subscribeToPlannedPayments = (_userId, onDataChange, onError) => {
  localGetPlannedPayments(LOCAL_USER_ID).then(onDataChange).catch(onError);
  return () => {};
};

export const getPlannedPayments = () => localGetPlannedPayments(LOCAL_USER_ID);

export const getPlannedPaymentById = (paymentId) => (paymentId ? localGetPlannedPayment(paymentId) : null);

export const subscribeToPlannedPaymentDetails = (paymentId, onDataChange, onError) => {
  if (!paymentId) {
    onDataChange(null);
    return () => {};
  }
  localGetPlannedPayment(paymentId).then(onDataChange).catch(onError);
  return () => {};
};

export const addPlannedPayment = (_userId, paymentData) => localCreatePlannedPayment(LOCAL_USER_ID, paymentData);

export const updatePlannedPayment = (paymentId, paymentData) => localUpdatePlannedPayment(paymentId, paymentData);

export const deletePlannedPayment = (paymentId) => localDeletePlannedPayment(paymentId);
