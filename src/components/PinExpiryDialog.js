import { StepDialog } from "./StepDialog";
import { PIN_EXPIRY_OPTIONS } from "../utils/pinExpiry";

const OPTIONS = PIN_EXPIRY_OPTIONS.map(({ days, ...o }) => ({ value: days, ...o }));

const savedHint = (o) =>
  o.value === 0
    ? "Flow Diary will not remind you to change it"
    : `${o.label}, Flow Diary asks for a new PIN after you unlock`;

export const PinExpiryDialog = (props) => (
  <StepDialog
    {...props}
    options={OPTIONS}
    title="Ask for a new PIN"
    savedTitle="PIN expiry saved"
    savedHint={savedHint}
    accessibilityLabel="Ask for a new PIN"
  />
);

export default PinExpiryDialog;
