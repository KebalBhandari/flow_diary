import { StepDialog } from "./StepDialog";

export const AUTO_LOCK_OPTIONS = [
  { seconds: 0, label: "Immediately", tick: "Now", hint: "Locks the moment you switch away" },
  { seconds: 30, label: "After 30 seconds", tick: "30s", hint: "Time to copy a code or answer a message" },
  { seconds: 60, label: "After 1 minute", tick: "1m", hint: "A short break without unlocking again" },
  { seconds: 300, label: "After 5 minutes", tick: "5m", hint: "Fewest unlocks, for a phone only you use" },
];

const OPTIONS = AUTO_LOCK_OPTIONS.map(({ seconds, ...o }) => ({ value: seconds, ...o }));

const savedHint = (o) =>
  o.value === 0
    ? "Flow Diary locks each time you leave it"
    : `Come back within ${o.label.replace("After ", "")} and it opens without your PIN`;

export const AutoLockDialog = (props) => (
  <StepDialog
    {...props}
    options={OPTIONS}
    title="Lock the app"
    savedTitle="Auto-lock saved"
    savedHint={savedHint}
    accessibilityLabel="Lock after"
  />
);

export default AutoLockDialog;
