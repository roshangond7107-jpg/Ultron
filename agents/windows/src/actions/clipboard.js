import { spawn as nodeSpawn } from "node:child_process";
import { ActionError } from "./action-error.js";
import { minimalWindowsEnvironment } from "../util/windows-env.js";

export const MAX_CLIPBOARD_TEXT_LENGTH = 4096;

export const CLIPBOARD_ACTION_METADATA = Object.freeze({
  clipboardRead: Object.freeze({ approvalRequired: true, enabled: false }),
  clipboardWrite: Object.freeze({ approvalRequired: true, enabled: true }),
  clipboardClear: Object.freeze({ approvalRequired: true, enabled: true })
});

export const POWERSHELL_CLIPBOARD_WRITE_SCRIPT = String.raw`
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
$text = $env:ORACLE_CLIPBOARD_TEXT
if ($null -eq $text) { exit 2 }
[System.Windows.Forms.Clipboard]::SetText($text)
`;

export const POWERSHELL_CLIPBOARD_CLEAR_SCRIPT = String.raw`
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
[System.Windows.Forms.Clipboard]::Clear()
`;

export function looksLikeSecret(value) {
  if (typeof value !== "string") return true;
  if (/\b\d{6}\b/.test(value) || /\d{8,}/.test(value)) return true;
  if (/\b(password|passcode|one[- ]time code|otp|cvv|cvc|card number|bank account)\b/i.test(value)) return true;
  const digits = value.replace(/\D/g, "");
  return digits.length >= 13 && digits.length <= 19;
}

function runFixedPowerShell(spawner, executable, script, env, timeoutMs) {
  return new Promise((resolve, reject) => {
    let child;
    let spawned = false;
    const timer = setTimeout(() => {
      try { child?.kill?.(); } catch {}
      reject(new ActionError("TIMEOUT", "Clipboard action exceeded its time limit."));
    }, timeoutMs);
    const encodedScript = Buffer.from(script, "utf16le").toString("base64");
    try {
      child = spawner(executable, ["-NoProfile", "-NonInteractive", "-STA", "-ExecutionPolicy", "Bypass", "-EncodedCommand", encodedScript], {
        shell: false, windowsHide: true, stdio: "ignore", env
      });
    } catch {
      clearTimeout(timer);
      reject(new ActionError("NOT_ALLOWED", "Clipboard action could not start."));
      return;
    }
    child.once("error", () => {
      clearTimeout(timer);
      reject(new ActionError("NOT_ALLOWED", "Clipboard action failed to start."));
    });
    child.once("spawn", () => { spawned = true; });
    child.once("close", code => {
      clearTimeout(timer);
      if (!spawned || code !== 0) reject(new ActionError("NOT_ALLOWED", "Clipboard action did not complete successfully."));
      else resolve();
    });
  });
}

export function createClipboardActions({
  spawner = nodeSpawn,
  powershellPath = "C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe",
  timeoutMs = 5000,
  maxLength = MAX_CLIPBOARD_TEXT_LENGTH
} = {}) {
  async function clipboardRead({ approved = false } = {}) {
    if (approved !== true) throw new ActionError("NOT_ALLOWED", "Clipboard access requires explicit approval.");
    // Deliberately disabled: even transiently reading clipboard content could expose OTPs, passwords or card data.
    throw new ActionError("BLOCKED", "Clipboard reading is disabled to protect OTPs, passwords and payment information.");
  }

  async function clipboardWrite(text, { approved = false, dryRun = false } = {}) {
    if (approved !== true) throw new ActionError("NOT_ALLOWED", "Clipboard writing requires explicit approval.");
    if (typeof text !== "string") throw new ActionError("NOT_ALLOWED", "Clipboard text must be a string.");
    if (text.length > maxLength) throw new ActionError("BLOCKED", `Clipboard text exceeds the ${maxLength}-character limit.`);
    if (looksLikeSecret(text)) throw new ActionError("BLOCKED", "Text resembles a code, credential or payment detail and will not be copied.");
    if (dryRun) return { dryRun: true, action: "clipboardWrite", length: text.length };
    const env = minimalWindowsEnvironment(process.env, { ORACLE_CLIPBOARD_TEXT: text });
    await runFixedPowerShell(spawner, powershellPath, POWERSHELL_CLIPBOARD_WRITE_SCRIPT, env, timeoutMs);
    return { written: true };
  }

  async function clipboardClear({ approved = false, dryRun = false } = {}) {
    if (approved !== true) throw new ActionError("NOT_ALLOWED", "Clipboard clearing requires explicit approval.");
    if (dryRun) return { dryRun: true, action: "clipboardClear" };
    await runFixedPowerShell(spawner, powershellPath, POWERSHELL_CLIPBOARD_CLEAR_SCRIPT, minimalWindowsEnvironment(), timeoutMs);
    return { cleared: true };
  }

  return Object.freeze({ clipboardRead, clipboardWrite, clipboardClear, metadata: CLIPBOARD_ACTION_METADATA });
}
