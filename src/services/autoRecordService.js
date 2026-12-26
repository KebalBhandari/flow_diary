import { getPlannedPayments, updatePlannedPayment } from "./plannedPaymentService";
import { transactionExists } from "./dataService";
import { afterRecording, isDue, occurrenceId, transactionFor } from "../utils/plannedPayments";

// Stops a daily payment dated years back from holding up the app; the rest follow on the next run.
const MAX_PER_RUN = 400;

export const recordDuePayments = async (createTransaction, now = new Date()) => {
  const recorded = [];
  let steps = 0;

  for (const planned of await getPlannedPayments()) {
    let payment = planned;
    try {
      while (payment?.autoRecord && isDue(payment, now) && steps < MAX_PER_RUN) {
        steps += 1;
        const id = occurrenceId(payment);
        // Already there when the app closed between saving the transaction and moving the date on.
        if (!(await transactionExists(id))) {
          const due = new Date(payment.date);
          await createTransaction({
            id,
            ...transactionFor(payment, { date: due < now ? due : now, prefix: "Auto-recorded" }),
          });
          recorded.push(payment.name);
        }
        payment = await updatePlannedPayment(payment.id, afterRecording(payment));
      }
    } catch (error) {
      console.warn(`Could not auto-record "${planned.name}":`, error);
    }
  }
  return recorded;
};
