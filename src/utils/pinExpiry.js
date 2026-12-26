export const PIN_EXPIRY_OPTIONS = [
  { days: 0, label: "Never", tick: "Off", hint: "Keep the same PIN until you change it" },
  { days: 30, label: "Every 30 days", tick: "30d", hint: "Best if others may see you type it" },
  { days: 60, label: "Every 60 days", tick: "60d", hint: "A regular change without much effort" },
  { days: 90, label: "Every 90 days", tick: "90d", hint: "A new PIN about four times a year" },
  { days: 180, label: "Every 6 months", tick: "6mo", hint: "Twice a year, easy to keep up with" },
  { days: 365, label: "Every year", tick: "1y", hint: "One new PIN a year" },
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
