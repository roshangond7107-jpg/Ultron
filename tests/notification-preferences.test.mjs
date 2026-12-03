import test from "node:test";
import assert from "node:assert/strict";
import { normalizeNotificationPreferences, readNotificationPreferences, writeNotificationPreferences } from "../src/app/notification-preferences.js";

function memoryStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, String(value)) };
}

test("notification preferences default to the existing reminder behavior", () => {
  assert.deepEqual(readNotificationPreferences(memoryStorage()), { reminders: true, vibration: true });
});

test("notification preferences persist independent reminder and vibration choices", () => {
  const storage = memoryStorage();
  writeNotificationPreferences({ reminders: false }, storage);
  writeNotificationPreferences({ vibration: false }, storage);
  assert.deepEqual(readNotificationPreferences(storage), { reminders: false, vibration: false });
});

test("invalid notification preference values fall back safely", () => {
  assert.deepEqual(normalizeNotificationPreferences({ reminders: "yes", vibration: null }), { reminders: true, vibration: true });
});
