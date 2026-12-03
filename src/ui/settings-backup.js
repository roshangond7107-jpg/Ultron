const SETTINGS_KEYS = Object.freeze([
  "oracle_mode",
  "oracle_voice_language",
  "oracle_voice_profiles",
  "oracle_response_language",
  "oracle_reply_preferences",
  "oracle_display_preferences"
]);

const valid = {
  oracle_mode: value => value === "ORACLE" || value === "ULTRON",
  oracle_voice_language: value => value === "en-IN" || value === "hi-IN",
  oracle_response_language: value => ["auto", "en", "hi", "hinglish"].includes(value),
  oracle_voice_profiles(value) {
    const data = JSON.parse(value);
    if (!data || typeof data !== "object" || Array.isArray(data)) return false;
    for (const mode of ["ORACLE", "ULTRON"]) {
      const profile = data[mode];
      if (!profile || !["en-IN", "hi-IN"].includes(profile.language) || ![0.85, 1, 1.15].includes(Number(profile.rate))) return false;
    }
    return true;
  },
  oracle_reply_preferences(value) {
    const data = JSON.parse(value);
    return !!data && typeof data === "object" && !Array.isArray(data)
      && ["off", "low", "high"].includes(data.humour)
      && ["short", "balanced", "detailed"].includes(data.responseLength)
      && Object.keys(data).every(key => ["humour", "responseLength"].includes(key));
  },
  oracle_display_preferences(value) {
    const data = JSON.parse(value);
    return !!data && typeof data === "object" && !Array.isArray(data)
      && ["classic", "blue", "high-contrast"].includes(data.theme)
      && ["small", "normal", "large"].includes(data.fontSize)
      && Object.keys(data).every(key => ["theme", "fontSize"].includes(key));
  }
};

function validateValue(key, value) {
  if (typeof value !== "string" || value.length > 8192) return false;
  try { return typeof valid[key] === "function" && valid[key](value); } catch { return false; }
}

export function validateSettingsBackup(payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)
      || payload.format !== "oracle-settings" || payload.version !== 1
      || !payload.settings || typeof payload.settings !== "object" || Array.isArray(payload.settings)) {
    return { ok: false, error: "This is not a supported ORACLE settings backup." };
  }
  const keys = Object.keys(payload.settings);
  if (keys.some(key => !SETTINGS_KEYS.includes(key))) return { ok: false, error: "The backup contains unsupported settings." };
  for (const key of keys) {
    if (!validateValue(key, payload.settings[key])) return { ok: false, error: "The backup contains an invalid " + key + " value." };
  }
  return { ok: true, settings: { ...payload.settings } };
}

export function createSettingsBackup(storage) {
  if (!storage || typeof storage.getItem !== "function") throw new Error("Local settings storage is unavailable.");
  const settings = {};
  for (const key of SETTINGS_KEYS) {
    const value = storage.getItem(key);
    if (value !== null) {
      if (!validateValue(key, value)) throw new Error("A saved setting is invalid: " + key + ".");
      settings[key] = value;
    }
  }
  return { format: "oracle-settings", version: 1, createdAt: new Date().toISOString(), settings };
}

export function applySettingsBackup(storage, payload) {
  const checked = validateSettingsBackup(payload);
  if (!checked.ok) return checked;
  if (!storage || typeof storage.setItem !== "function" || typeof storage.getItem !== "function") {
    return { ok: false, error: "Local settings storage is unavailable." };
  }
  const previous = new Map();
  try {
    for (const [key, value] of Object.entries(checked.settings)) {
      previous.set(key, storage.getItem(key));
      storage.setItem(key, value);
    }
    return { ok: true, imported: Object.keys(checked.settings) };
  } catch {
    for (const [key, value] of previous) {
      try {
        if (value === null && typeof storage.removeItem === "function") storage.removeItem(key);
        else if (value !== null) storage.setItem(key, value);
      } catch {}
    }
    return { ok: false, error: "Settings could not be imported. Existing values were restored where possible." };
  }
}

export { SETTINGS_KEYS };
