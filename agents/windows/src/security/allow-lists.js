import { normalizeWindowsPath } from "./path-safety.js";

const APP_ID = /^[a-z0-9][a-z0-9_-]{0,63}$/;
const BLOCKED_NAMES = [
  "bank", "banking", "password manager", "password vault", "authenticator",
  "one-time password", "otp", "bitwarden", "1password", "lastpass", "keepass",
  "authy", "google authenticator", "microsoft authenticator"
];

export function isBlockedName(value, blockedNames = BLOCKED_NAMES) {
  const normalized = String(value ?? "").normalize("NFKC").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  return blockedNames.some(name => {
    const blocked = String(name).normalize("NFKC").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    return blocked && (normalized === blocked || normalized.includes(blocked));
  });
}

function parseJson(text, label) {
  try { return JSON.parse(text); }
  catch { throw new Error(`${label} must contain valid JSON.`); }
}

export function parseAppsAllowList(text, { blockedNames = BLOCKED_NAMES } = {}) {
  const parsed = parseJson(text, "Apps allow-list");
  if (!Array.isArray(parsed)) throw new Error("Apps allow-list must be a JSON array.");
  const ids = new Set();

  return parsed.map((entry, index) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      throw new Error(`App entry ${index + 1} must be an object.`);
    }
    const { id, displayName, executablePath } = entry;
    if (typeof id !== "string" || !APP_ID.test(id)) {
      throw new Error(`App entry ${index + 1} has an invalid id.`);
    }
    if (ids.has(id.toLowerCase())) throw new Error(`Duplicate app id: ${id}.`);
    ids.add(id.toLowerCase());
    if (typeof displayName !== "string" || displayName.trim().length < 1 || displayName.length > 80) {
      throw new Error(`App "${id}" needs a displayName between 1 and 80 characters.`);
    }
    if (isBlockedName(displayName, blockedNames) || isBlockedName(id, blockedNames)) {
      throw new Error(`App "${id}" is blocked by the safety name filter.`);
    }
    let safePath;
    try { safePath = normalizeWindowsPath(executablePath); }
    catch { throw new Error(`App "${id}" needs an absolute local executablePath; UNC and device paths are not allowed.`); }
    return Object.freeze({ id, displayName: displayName.trim(), executablePath: safePath });
  });
}

export function parseApprovedFolders(text) {
  const parsed = parseJson(text, "Approved-folders list");
  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new Error("Approved-folders list must be a non-empty JSON array of absolute folders.");
  }
  const folders = parsed.map((folder, index) => {
    try { return normalizeWindowsPath(folder); }
    catch { throw new Error(`Approved folder ${index + 1} must be an absolute local Windows path.`); }
  });
  const unique = new Set(folders.map(folder => folder.toLowerCase()));
  if (unique.size !== folders.length) throw new Error("Approved-folders list contains duplicate paths.");
  return Object.freeze(folders);
}

export const DEFAULT_BLOCKED_NAMES = Object.freeze([...BLOCKED_NAMES]);
