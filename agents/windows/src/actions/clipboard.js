import { spawn as nodeSpawn } from "node:child_process";
import { TextDecoder } from "node:util";
import { ActionError } from "./action-error.js";
import { minimalWindowsEnvironment } from "../util/windows-env.js";

export const MAX_CLIPBOARD_TEXT_LENGTH = 4096;

export const CLIPBOARD_ACTION_METADATA = Object.freeze({
  clipboardRead: Object.freeze({ approvalRequired: true, enabled: true }),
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

export const POWERSHELL_CLIPBOARD_READ_SCRIPT = String.raw`
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
$text = [System.Windows.Forms.Clipboard]::GetText()
if ($null -eq $text) { $text = '' }
[Console]::Out.Write($text)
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

function runFixedPowerShellCapture(spawner, executable, script, env, timeoutMs, maxBytes) {
  return new Promise((resolve, reject) => {
    let child;
    let spawned = false;
    let settled = false;
    let size = 0;
    const chunks = [];
    const finish = (error, output) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (error) reject(error);
      else resolve(output);
    };
    const timer = setTimeout(() => {
      try { child?.kill?.(); } catch {}
      finish(new ActionError("TIMEOUT", "Clipboard action exceeded its time limit."));
    }, timeoutMs);
    const encodedScript = Buffer.from(script, "utf16le").toString("base64");

    try {
      child = spawner(executable, ["-NoProfile", "-NonInteractive", "-STA", "-ExecutionPolicy", "Bypass", "-EncodedCommand", encodedScript], {
        shell: false, windowsHide: true, stdio: ["ignore", "pipe", "ignore"], env
      });
    } catch {
      finish(new ActionError("NOT_ALLOWED", "Clipboard action could not start."));
      return;
    }

    if (!child.stdout || typeof child.stdout.on !== "function") {
      try { child.kill?.(); } catch {}
      finish(new ActionError("NOT_ALLOWED", "Clipboard action could not capture text safely."));
      return;
    }
    child.stdout.on("data", chunk => {
      if (settled) return;
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      size += buffer.length;
      if (size > maxBytes) {
        try { child.kill?.(); } catch {}
        finish(new ActionError("TOO_LARGE", "Clipboard text exceeds the allowed size."));
        return;
      }
      chunks.push(buffer);
    });
    child.once("error", () => finish(new ActionError("NOT_ALLOWED", "Clipboard action failed to start.")));
    child.once("spawn", () => { spawned = true; });
    child.once("close", code => {
      if (!spawned || code !== 0) {
        finish(new ActionError("NOT_ALLOWED", "Clipboard action did not complete successfully."));
        return;
      }
      let output;
      try { output = new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks)); }
      catch {
        finish(new ActionError("BLOCKED", "Clipboard text could not be read safely."));
        return;
      }
      finish(null, output);
    });
  });
}

export function createClipboardActions({
  spawner = nodeSpawn,
  powershellPath = "C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe",
  timeoutMs = 5000,
  maxLength = MAX_CLIPBOARD_TEXT_LENGTH
} = {}) {
  if (!Number.isInteger(maxLength) || maxLength < 1) {
    throw new TypeError("Clipboard text limit must be a positive integer.");
  }

  async function clipboardRead({ approved = false, dryRun = false } = {}) {
    if (approved !== true) throw new ActionError("NOT_ALLOWED", "Clipboard access requires explicit approval.");
    if (dryRun) return { dryRun: true, action: "clipboardRead" };
    const text = await runFixedPowerShellCapture(
      spawner,
      powershellPath,
      POWERSHELL_CLIPBOARD_READ_SCRIPT,
      minimalWindowsEnvironment(),
      timeoutMs,
      maxLength * 4
    );
    if (text.length > maxLength) throw new ActionError("TOO_LARGE", "Clipboard text exceeds the allowed size.");
    if (looksLikeSecret(text)) throw new ActionError("SENSITIVE_CONTENT", "Clipboard text resembles a code, credential or payment detail and will not be returned.");
    return { read: true, text };
  }

  async function clipboardWrite(text, { approved = false, dryRun = false } = {}) {
    if (approved !== true) throw new ActionError("NOT_ALLOWED", "Clipboard writing requires explicit approval.");
    if (typeof text !== "string") throw new ActionError("NOT_ALLOWED", "Clipboard text must be a string.");
    if (text.length > maxLength) throw new ActionError("TOO_LARGE", `Clipboard text exceeds the ${maxLength}-character limit.`);
    if (looksLikeSecret(text)) throw new ActionError("SENSITIVE_CONTENT", "Text resembles a code, credential or payment detail and will not be copied.");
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
