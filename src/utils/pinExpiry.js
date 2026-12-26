export const PIN_EXPIRY_OPTIONS = [
  { days: 0, label: "Never" },
  { days: 30, label: "Every 30 days" },
  { days: 60, label: "Every 60 days" },
  { days: 90, label: "Every 90 days" },
  { days: 180, label: "Every 6 months" },
  { days: 365, label: "Every year" },
];

export const pinExpiresAt = ({ pinExpiryDays, pinChangedAt }) => {
  if (!pinExpiryDays || !pinChangedAt) return null;
  const d = new Date(pinChangedAt);
  if (isNaN(d)) return null;
  d.setDate(d.getDate() + pinExpiryDays);
  return d;
};

export const isPinExpired = (state, now = new Date()) => {
  const at = pinExpiresAt(state);
  return !!at && at <= now;
};

export const shouldAskForNewPin = (state, now = new Date()) =>
  !!state.lockEnabled && isPinExpired(state, now) && state.pinExpiryAskedOn !== now.toDateString();
