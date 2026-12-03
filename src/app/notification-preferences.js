const STORAGE_KEY = "oracle_notification_preferences";
const DEFAULTS = Object.freeze({ reminders: true, vibration: true });

export function normalizeNotificationPreferences(value) {
  return {
    reminders: typeof value?.reminders === "boolean" ? value.reminders : DEFAULTS.reminders,
    vibration: typeof value?.vibration === "boolean" ? value.vibration : DEFAULTS.vibration
  };
}

export function readNotificationPreferences(storage = globalThis.localStorage) {
  try {
    const parsed = JSON.parse(storage?.getItem(STORAGE_KEY) || "{}");
    return normalizeNotificationPreferences(parsed);
  } catch { return { ...DEFAULTS }; }
}

export function writeNotificationPreferences(patch, storage = globalThis.localStorage) {
  const next = normalizeNotificationPreferences({ ...readNotificationPreferences(storage), ...patch });
  try { storage?.setItem(STORAGE_KEY, JSON.stringify(next)); } catch {}
  return next;
}
