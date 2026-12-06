/** Permission levels used by every registered assistant command. */
export const PERMISSION_LEVELS = Object.freeze({
  ALLOWED: "allowed",
  ASK_FIRST: "ask-first",
  BLOCKED: "blocked"
});

const VALID_LEVELS = new Set(Object.values(PERMISSION_LEVELS));
const SENSITIVE_ACTION = /(?:\bbank(?:ing)?\b|\bo[\s._-]*t[\s._-]*p\b|\bone[\s._-]*time[\s._-]+(?:password|code|pin)\b|\bpasswords?\b|\bpass[\s._-]*codes?\b|\bcredentials?\b)/i;
const normalize = value => String(value ?? "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 100);
const isSensitiveAction = value => SENSITIVE_ACTION.test(String(value ?? "")) || SENSITIVE_ACTION.test(normalize(value));

/**
 * Permission decisions are local-only. Unknown command names always ask first;
 * sensitive banking, OTP, password and credential commands can never be allowed.
 */
export function createPermissionManager({
  storage,
  key = "oracle:command-permissions",
  historyKey = key + ":decisions",
  maxHistory = 50,
  now = () => Date.now(),
  policies = {}
} = {}) {
  if (storage === undefined) { try { storage = globalThis.localStorage; } catch { storage = null; } }
  let saved = {};
  try {
    const parsed = JSON.parse(storage?.getItem(key) || "{}");
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) saved = parsed;
  } catch {}
  const cleanPolicies = {};
  for (const [name, level] of Object.entries({ ...saved, ...policies })) {
    const id = normalize(name);
    if (id && VALID_LEVELS.has(level)) cleanPolicies[id] = isSensitiveAction(name) ? PERMISSION_LEVELS.BLOCKED : level;
  }

  let decisions = [];
  try {
    const parsedHistory = JSON.parse(storage?.getItem(historyKey) || "[]");
    if (Array.isArray(parsedHistory)) {
      decisions = parsedHistory
        .filter(item => item && typeof item === "object" && typeof item.action === "string" && VALID_LEVELS.has(item.decision))
        .slice(-maxHistory)
        .map(item => Object.freeze({
          action: normalize(item.action),
          scope: normalize(item.scope) || "command",
          decision: isSensitiveAction(item.action) ? PERMISSION_LEVELS.BLOCKED : item.decision,
          timestamp: Number.isFinite(Number(item.timestamp)) ? Number(item.timestamp) : 0
        }));
    }
  } catch {}

  function persistPolicies() {
    try { storage?.setItem(key, JSON.stringify(cleanPolicies)); } catch {}
  }

  function persistDecisions() {
    try { storage?.setItem(historyKey, JSON.stringify(decisions)); } catch {}
  }

  function getPermission(action) {
    const id = normalize(action);
    if (!id) return PERMISSION_LEVELS.ASK_FIRST;
    if (isSensitiveAction(action)) return PERMISSION_LEVELS.BLOCKED;
    return cleanPolicies[id] || PERMISSION_LEVELS.ASK_FIRST;
  }

  function setPermission(action, level, { scope = "command" } = {}) {
    const id = normalize(action);
    if (!id || !VALID_LEVELS.has(level)) throw new TypeError("A command and valid permission level are required.");
    if (isSensitiveAction(action)) level = PERMISSION_LEVELS.BLOCKED;
    cleanPolicies[id] = level;
    persistPolicies();
    const entry = Object.freeze({
      action: id,
      scope: normalize(scope) || "command",
      decision: level,
      timestamp: Number(now()) || Date.now()
    });
    decisions = [...decisions, entry].slice(-Math.max(1, Number(maxHistory) || 50));
    persistDecisions();
    return level;
  }

  function registerAction(action, level) {
    const id = normalize(action);
    if (!id || !VALID_LEVELS.has(level)) throw new TypeError("A command and valid permission level are required.");
    if (isSensitiveAction(action)) level = PERMISSION_LEVELS.BLOCKED;
    if (!cleanPolicies[id]) {
      cleanPolicies[id] = level;
      persistPolicies();
    }
    return getPermission(action);
  }

  function getDecisions() {
    return Object.freeze([...decisions]);
  }

  function clearAll({ confirmed = false } = {}) {
    if (confirmed !== true) return false;
    for (const id of Object.keys(cleanPolicies)) delete cleanPolicies[id];
    decisions = [];
    try {
      if (typeof storage?.removeItem === "function") {
        storage.removeItem(key);
        storage.removeItem(historyKey);
      } else {
        storage?.setItem(key, "{}");
        storage?.setItem(historyKey, "[]");
      }
    } catch {}
    return true;
  }

  return Object.freeze({
    getPermission,
    setPermission,
    registerAction,
    getDecisions,
    clearAll,
    list: () => Object.freeze({ ...cleanPolicies })
  });
}
