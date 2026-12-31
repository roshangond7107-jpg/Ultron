/**
 * W-018 — Safe browser-session automation over the owner's existing browser profile.
 * Never bypasses logins, extracts cookies/passwords, solves CAPTCHAs, or invokes a shell.
 */

import { spawn as nodeSpawn } from "node:child_process";
import { ActionError } from "./action-error.js";

const DEFAULT_BROWSER_PATHS = Object.freeze({
  edge: "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  chrome: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  brave: "C:\\Program Files\\BraveSoftware\\Brave-Browser\\Application\\brave.exe",
  firefox: "C:\\Program Files\\Mozilla\\Firefox\\firefox.exe"
});

const BLOCKED_WORKFLOW_ACTIONS = new Set([
  "bypassLogin",
  "extractCookies",
  "readPasswords",
  "solveCaptcha",
  "injectScript",
  "disableSecurity"
]);

const SENSITIVE_WORKFLOW_ACTIONS = new Set([
  "submitForm",
  "sendMessage",
  "purchase",
  "uploadFile",
  "postPublicly"
]);

const ALLOWED_SAFE_ACTIONS = new Set([
  "openUrl",
  "focusTab",
  "wait",
  "readPageTitle"
]);

const MAX_URL_LENGTH = 2048;
const MAX_WORKFLOW_STEPS = 8;

export function validateBrowserUrl(rawUrl, { allowLoopback = true } = {}) {
  if (typeof rawUrl !== "string") {
    throw new ActionError("INVALID_INPUT", "URL must be a string.");
  }
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > MAX_URL_LENGTH || /[\r\n\0]/.test(trimmed)) {
    throw new ActionError("INVALID_INPUT", "URL is empty, too long, or contains control characters.");
  }
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new ActionError("INVALID_INPUT", "Invalid URL.");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new ActionError("BLOCKED", "Only http and https URLs are permitted.");
  }
  if (parsed.username || parsed.password) {
    throw new ActionError("BLOCKED", "Embedded credentials in URLs are not allowed.");
  }
  const host = parsed.hostname.toLowerCase();
  const isLoopback = host === "127.0.0.1" || host === "localhost" || host === "::1";
  if (isLoopback && !allowLoopback) {
    throw new ActionError("BLOCKED", "Loopback URLs are blocked for this action.");
  }
  return parsed.href;
}

export function planBrowserWorkflow({ steps = [], browser = "edge" } = {}) {
  const safeBrowser = String(browser || "edge").toLowerCase();
  if (!Object.hasOwn(DEFAULT_BROWSER_PATHS, safeBrowser)) {
    throw new ActionError("NOT_ALLOWED", "Unsupported browser profile target.");
  }
  if (!Array.isArray(steps) || steps.length === 0 || steps.length > MAX_WORKFLOW_STEPS) {
    throw new ActionError("INVALID_INPUT", `Workflow must contain 1 to ${MAX_WORKFLOW_STEPS} steps.`);
  }

  const planned = [];
  let requiresFreshConfirmation = false;

  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    const kind = String(step?.action || "").trim();
    if (!kind || BLOCKED_WORKFLOW_ACTIONS.has(kind)) {
      throw new ActionError("BLOCKED", `Workflow step ${i + 1} (${kind || "unknown"}) is blocked by safety policy.`);
    }
    if (SENSITIVE_WORKFLOW_ACTIONS.has(kind)) {
      requiresFreshConfirmation = true;
      planned.push(Object.freeze({
        index: i,
        action: kind,
        target: typeof step?.url === "string" ? validateBrowserUrl(step.url) : String(step?.label || "").slice(0, 80),
        requiresFreshConfirmation: true
      }));
      continue;
    }
    if (!ALLOWED_SAFE_ACTIONS.has(kind)) {
      throw new ActionError("NOT_ALLOWED", `Unsupported browser workflow action: ${kind}.`);
    }
    planned.push(Object.freeze({
      index: i,
      action: kind,
      target: kind === "openUrl" ? validateBrowserUrl(step?.url) : String(step?.label || step?.ms || "").slice(0, 80),
      requiresFreshConfirmation: false
    }));
  }

  return Object.freeze({
    browser: safeBrowser,
    usesExistingProfile: true,
    bypassesControls: false,
    requiresFreshConfirmation,
    steps: Object.freeze(planned)
  });
}

export function createBrowserSessionActions({
  spawner = nodeSpawn,
  browserPaths = DEFAULT_BROWSER_PATHS,
  timeoutMs = 5000,
  isEmergencyStopped = async () => false
} = {}) {
  const allowed = { ...DEFAULT_BROWSER_PATHS, ...browserPaths };

  async function ensureNotStopped() {
    if (await isEmergencyStopped()) {
      throw new ActionError("BLOCKED", "Emergency stop is active; browser actions are disabled.");
    }
  }

  async function openUrl({ browser = "edge", url, dryRun = false, approved = false } = {}) {
    await ensureNotStopped();
    const key = String(browser || "edge").toLowerCase();
    if (!Object.hasOwn(allowed, key) || typeof allowed[key] !== "string") {
      throw new ActionError("NOT_ALLOWED", "Browser is not on the allow-list.");
    }
    const safeUrl = validateBrowserUrl(url);
    const executable = allowed[key];
    // Existing signed-in user profile is used naturally without private/incognito overrides or debug ports.
    const args = key === "firefox" ? ["-new-tab", safeUrl] : [safeUrl];
    const readBack = `Open ${safeUrl} in your existing ${key} browser profile.`;

    if (dryRun) {
      return Object.freeze({ ok: true, dryRun: true, browser: key, url: safeUrl, executable, args, readBack });
    }
    if (!approved) {
      throw new ActionError("NOT_ALLOWED", "Explicit approval is required to open a URL in your browser.");
    }

    return new Promise((resolve, reject) => {
      let child;
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) { settled = true; reject(new ActionError("TIMEOUT", "Browser launch timed out.")); }
      }, timeoutMs);
      try {
        child = spawner(executable, args, { shell: false, windowsHide: false, stdio: "ignore" });
      } catch {
        clearTimeout(timer);
        reject(new ActionError("NOT_FOUND", "The selected browser could not be started."));
        return;
      }
      child.once("error", () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(new ActionError("NOT_FOUND", "The selected browser executable was not found."));
      });
      child.once("spawn", () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(Object.freeze({ ok: true, dryRun: false, browser: key, url: safeUrl, pid: child.pid ?? null, readBack }));
      });
    });
  }

  return Object.freeze({
    openUrl,
    planWorkflow: planBrowserWorkflow,
    listBrowsers: () => Object.freeze(Object.keys(allowed))
  });
}
