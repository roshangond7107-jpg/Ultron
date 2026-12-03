/** Permission levels used by every registered assistant command. */
export const PERMISSION_LEVELS = Object.freeze({
  ALLOWED: "allowed",
  ASK_FIRST: "ask-first",
  BLOCKED: "blocked"
});

const VALID_LEVELS = new Set(Object.values(PERMISSION_LEVELS));
const SENSITIVE_ACTION = /(?:\bbank(?:ing)?\b|\botp\b|\bone[\s-]?time\s+(?:password|code|pin)\b|\bpasswords?\b|\bpasscodes?\b|\bcredentials?\b)/i;
const normalize = value => String(value ?? "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 100);

/**
 * Permission decisions are local-only. Unknown command names always ask first;
 * sensitive banking, OTP, password and credential commands can never be allowed.
 */
export function createPermissionManager({ storage, key = "oracle:command-permissions", policies = {} } = {}) {
  if (storage === undefined) { try { storage = globalThis.localStorage; } catch { storage = null; } }
  let saved = {};
  try {
    const parsed = JSON.parse(storage?.getItem(key) || "{}");
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) saved = parsed;
  } catch {}
  const cleanPolicies = {};
  for (const [name, level] of Object.entries({ ...saved, ...policies })) {
    const id = normalize(name);
    if (id && VALID_LEVELS.has(level)) cleanPolicies[id] = level;
  }

  function getPermission(action) {
    const id = normalize(action);
    if (!id) return PERMISSION_LEVELS.ASK_FIRST;
    if (SENSITIVE_ACTION.test(String(action))) return PERMISSION_LEVELS.BLOCKED;
    return cleanPolicies[id] || PERMISSION_LEVELS.ASK_FIRST;
  }

  function setPermission(action, level) {
    const id = normalize(action);
    if (!id || !VALID_LEVELS.has(level)) throw new TypeError("A command and valid permission level are required.");
    if (SENSITIVE_ACTION.test(String(action))) level = PERMISSION_LEVELS.BLOCKED;
    cleanPolicies[id] = level;
    try { storage?.setItem(key, JSON.stringify(cleanPolicies)); } catch {}
    return level;
  }

  function registerAction(action, level) {
    const id = normalize(action);
    if (!id || !VALID_LEVELS.has(level)) throw new TypeError("A command and valid permission level are required.");
    if (SENSITIVE_ACTION.test(String(action))) level = PERMISSION_LEVELS.BLOCKED;
    if (!cleanPolicies[id]) {
      cleanPolicies[id] = level;
      try { storage?.setItem(key, JSON.stringify(cleanPolicies)); } catch {}
    }
    return getPermission(action);
  }

  return Object.freeze({ getPermission, setPermission, registerAction, list: () => Object.freeze({ ...cleanPolicies }) });
}
