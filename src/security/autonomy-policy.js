/**
 * Autonomy profiles, standing permission rules for reversible low-risk local actions (W-029),
 * mandatory fresh confirmation gates (W-030), and separate sensor permissions/indicators (W-036).
 */

export const AUTONOMY_PROFILES = Object.freeze(["assist", "prepare", "supervised", "scoped-autonomous"]);
export const SENSOR_CHANNELS = Object.freeze(["microphone", "screen", "clipboard", "folders", "browser", "network"]);
export const SENSOR_MODES = Object.freeze(["allow", "ask", "block"]);

export const FRESH_CONFIRMATION_CATEGORIES = Object.freeze([
  "send-share",
  "delete-overwrite",
  "purchase-financial",
  "publish-external",
  "privileged-system"
]);

const DEFAULT_STORAGE_KEY = "oracle:autonomy-policy:v1";
const PROFILE_SET = new Set(AUTONOMY_PROFILES);
const SENSOR_SET = new Set(SENSOR_CHANNELS);
const SENSOR_MODE_SET = new Set(SENSOR_MODES);

const CATEGORY_MATCHERS = Object.freeze({
  "send-share": /\b(send|share|email|mail|whatsapp|telegram|sms|message|notify|sendNotification|draftSend)\b/i,
  "delete-overwrite": /\b(delete|remove|unlink|erase|wipe|overwrite|replace|moveFile|closeWindow|clipboardClear)\b/i,
  "purchase-financial": /\b(purchase|buy|checkout|pay|payment|order|subscribe|subscription|billing|bank|transfer)\b/i,
  "publish-external": /\b(publish|post|deploy|push|upload|onlineVision|externalVision)\b/i,
  "privileged-system": /\b(admin|elevat|uac|registry|powershell|shell|exec|spawn|sendKeys|mouseAction|audioControl|uiClickControl)\b/i
});

const ACTION_NAME_PATTERN = /^[a-z][a-z0-9._-]{1,63}$/i;

export function classifyFreshConfirmation({
  action = "",
  category = "",
  external = false,
  destructive = false,
  privileged = false,
  financial = false,
  publishing = false
} = {}) {
  const cleanAction = String(action || "").trim();
  const tokenizedAction = cleanAction.replace(/([a-z0-9])([A-Z])/g, "$1 $2");
  const searchableAction = `${cleanAction} ${tokenizedAction}`;
  const cleanCategory = String(category || "").trim();
  const matched = new Set();

  if (external) matched.add("send-share");
  if (destructive) matched.add("delete-overwrite");
  if (financial) matched.add("purchase-financial");
  if (publishing) matched.add("publish-external");
  if (privileged) matched.add("privileged-system");

  for (const [cat, regex] of Object.entries(CATEGORY_MATCHERS)) {
    if (cleanCategory === cat || regex.test(searchableAction)) {
      matched.add(cat);
    }
  }

  const categories = [...matched];
  return Object.freeze({
    required: categories.length > 0,
    categories: Object.freeze(categories),
    reason: categories.length
      ? `Fresh confirmation required for: ${categories.join(", ")}.`
      : "No high-impact fresh confirmation category matched."
  });
}

function defaultSensorPermissions() {
  return {
    microphone: "ask",
    screen: "ask",
    clipboard: "ask",
    folders: "ask",
    browser: "ask",
    network: "block"
  };
}

function makeFreshToken() {
  return `cfm-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createAutonomyPolicy({
  storage,
  storageKey = DEFAULT_STORAGE_KEY,
  now = () => Date.now(),
  challengeTtlMs = 60_000
} = {}) {
  if (storage === undefined) {
    try { storage = globalThis.localStorage; } catch { storage = null; }
  }
  const clock = () => {
    const val = Number(now());
    return Number.isFinite(val) && val >= 0 ? val : Date.now();
  };

  let profile = "supervised";
  let standing = new Set();
  let sensors = defaultSensorPermissions();
  const activeSensors = new Map(SENSOR_CHANNELS.map(name => [name, false]));
  const challenges = new Map();

  function load() {
    if (!storage || typeof storage.getItem !== "function") return;
    try {
      const raw = storage.getItem(storageKey);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return;
      if (PROFILE_SET.has(parsed.profile)) profile = parsed.profile;
      if (Array.isArray(parsed.standing)) {
        standing = new Set(
          parsed.standing.filter(item =>
            typeof item === "string" &&
            ACTION_NAME_PATTERN.test(item) &&
            !classifyFreshConfirmation({ action: item }).required
          )
        );
      }
      if (parsed.sensors && typeof parsed.sensors === "object") {
        const defaults = defaultSensorPermissions();
        for (const ch of SENSOR_CHANNELS) {
          sensors[ch] = SENSOR_MODE_SET.has(parsed.sensors[ch]) ? parsed.sensors[ch] : defaults[ch];
        }
      }
    } catch {}
  }

  function persist() {
    if (!storage || typeof storage.setItem !== "function") return;
    try {
      storage.setItem(storageKey, JSON.stringify({
        version: 1,
        profile,
        standing: [...standing].sort(),
        sensors
      }));
    } catch {}
  }

  load();

  function pruneExpiredChallenges() {
    const t = clock();
    for (const [token, item] of challenges.entries()) {
      if (item.expiresAt <= t) challenges.delete(token);
    }
  }

  function setProfile(nextProfile) {
    if (!PROFILE_SET.has(nextProfile)) {
      throw new TypeError(`Autonomy profile must be one of: ${AUTONOMY_PROFILES.join(", ")}.`);
    }
    profile = nextProfile;
    persist();
    return profile;
  }

  function grantStandingPermission(action, { riskClass = "low", reversible = true, category = "" } = {}) {
    if (typeof action !== "string" || !ACTION_NAME_PATTERN.test(action)) {
      throw new TypeError("Valid action name is required for standing permission.");
    }
    const freshCheck = classifyFreshConfirmation({ action, category });
    if (freshCheck.required) {
      throw new Error(`Standing permission refused: ${freshCheck.reason}`);
    }
    if (riskClass !== "low" || reversible !== true) {
      throw new Error("Standing permission is allowed only for reversible, low-risk local actions.");
    }
    standing.add(action);
    persist();
    return Object.freeze([...standing].sort());
  }

  function revokeStandingPermission(action) {
    standing.delete(action);
    persist();
    return Object.freeze([...standing].sort());
  }

  function issueFreshConfirmation({ action, preview = "" } = {}) {
    if (typeof action !== "string" || !ACTION_NAME_PATTERN.test(action)) {
      throw new TypeError("Action name is required to issue fresh confirmation.");
    }
    pruneExpiredChallenges();
    const token = makeFreshToken();
    const createdAt = clock();
    challenges.set(token, {
      token,
      action,
      preview: String(preview || "").slice(0, 240),
      createdAt,
      expiresAt: createdAt + challengeTtlMs
    });
    return Object.freeze({ token, action, expiresAt: createdAt + challengeTtlMs });
  }

  function consumeFreshConfirmation(token, action) {
    pruneExpiredChallenges();
    const item = typeof token === "string" ? challenges.get(token) : null;
    if (!item || item.action !== action) return false;
    challenges.delete(token);
    return true;
  }

  function setSensorPermission(sensor, mode) {
    if (!SENSOR_SET.has(sensor)) {
      throw new TypeError(`Unsupported sensor channel: ${String(sensor)}.`);
    }
    if (!SENSOR_MODE_SET.has(mode)) {
      throw new TypeError("Sensor permission mode must be allow, ask, or block.");
    }
    sensors[sensor] = mode;
    if (mode === "block") activeSensors.set(sensor, false);
    persist();
    return getSensorIndicators();
  }

  function setSensorActive(sensor, active) {
    if (!SENSOR_SET.has(sensor)) return getSensorIndicators();
    activeSensors.set(sensor, sensors[sensor] !== "block" && active === true);
    return getSensorIndicators();
  }

  function blockAllSensors() {
    for (const ch of SENSOR_CHANNELS) {
      sensors[ch] = "block";
      activeSensors.set(ch, false);
    }
    standing.clear();
    profile = "assist";
    challenges.clear();
    persist();
    return getSensorIndicators();
  }

  function getSensorIndicators() {
    return Object.freeze(
      Object.fromEntries(
        SENSOR_CHANNELS.map(ch => [
          ch,
          Object.freeze({
            permission: sensors[ch],
            active: activeSensors.get(ch) === true && sensors[ch] !== "block",
            blocked: sensors[ch] === "block"
          })
        ])
      )
    );
  }

  function evaluateAction({
    action = "",
    riskClass = "medium",
    reversible = false,
    sensor = null,
    category = "",
    external = false,
    destructive = false,
    privileged = false,
    financial = false,
    publishing = false,
    freshToken = null
  } = {}) {
    if (sensor && SENSOR_SET.has(sensor) && sensors[sensor] === "block") {
      return Object.freeze({
        allowed: false,
        decision: "blocked",
        requiresFreshConfirmation: false,
        standingAllowed: false,
        profile,
        reason: `The ${sensor} sensor permission is currently blocked.`
      });
    }

    const fresh = classifyFreshConfirmation({ action, category, external, destructive, privileged, financial, publishing });
    if (fresh.required) {
      if (freshToken && consumeFreshConfirmation(freshToken, action)) {
        return Object.freeze({
          allowed: true,
          decision: "confirmed-fresh",
          requiresFreshConfirmation: true,
          categories: fresh.categories,
          standingAllowed: false,
          profile,
          reason: "Verified single-use fresh confirmation token."
        });
      }
      return Object.freeze({
        allowed: false,
        decision: "ask-fresh",
        requiresFreshConfirmation: true,
        categories: fresh.categories,
        standingAllowed: false,
        profile,
        reason: fresh.reason
      });
    }

    const lowRiskReversible = riskClass === "low" && reversible === true;
    const sensorAllowed = !sensor || !SENSOR_SET.has(sensor) || sensors[sensor] === "allow";
    const profileAllowsStanding = profile === "supervised" || profile === "scoped-autonomous";
    if (lowRiskReversible && profileAllowsStanding && (standing.has(action) || (profile === "scoped-autonomous" && sensorAllowed))) {
      return Object.freeze({
        allowed: true,
        decision: "allow-standing",
        requiresFreshConfirmation: false,
        standingAllowed: true,
        profile,
        reason: "Allowed under standing permission for reversible low-risk local action."
      });
    }

    return Object.freeze({
      allowed: false,
      decision: "ask-first",
      requiresFreshConfirmation: false,
      standingAllowed: false,
      profile,
      reason: "Explicit user approval required before execution."
    });
  }

  return Object.freeze({
    getProfile: () => profile,
    setProfile,
    listStandingPermissions: () => Object.freeze([...standing].sort()),
    grantStandingPermission,
    revokeStandingPermission,
    issueFreshConfirmation,
    consumeFreshConfirmation,
    getSensorPermissions: () => Object.freeze({ ...sensors }),
    setSensorPermission,
    setSensorActive,
    blockAllSensors,
    getSensorIndicators,
    evaluateAction
  });
}
