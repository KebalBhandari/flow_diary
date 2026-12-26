import { ChoiceDialog } from "./ChoiceDialog";
import { PIN_EXPIRY_OPTIONS } from "../utils/pinExpiry";

const OPTIONS = PIN_EXPIRY_OPTIONS.map((o) => ({ value: o.days, label: o.label }));

export const PinExpiryDialog = ({ visible, value, onSave, onClose }) => (
  <ChoiceDialog
    visible={visible}
    title="Ask for a new PIN"
    message="When the time is up, Flow Diary asks you to choose a new one after you unlock."
    options={OPTIONS}
    value={value}
    onSelect={onSave}
    onClose={onClose}
  />
);

export default PinExpiryDialog;
