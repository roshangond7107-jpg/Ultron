import { spawn as nodeSpawn } from "node:child_process";
import { ActionError } from "./action-error.js";

export const CLIPBOARD_ACTION_METADATA = Object.freeze({
  clipboardRead: Object.freeze({ approvalRequired: true, enabled: true }),
  clipboardWrite: Object.freeze({ approvalRequired: true, enabled: true }),
  clipboardClear: Object.freeze({ approvalRequired: true, enabled: true })
});

export const POWERSHELL_CLIPBOARD_READ_SCRIPT = [
  "$ErrorActionPreference = 'Stop'",
  "[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false",
  "Add-Type -AssemblyName System.Windows.Forms",
  "$text = [System.Windows.Forms.Clipboard]::GetText()",
  "[Console]::Out.Write($text)"
].join("\n");

export const POWERSHELL_CLIPBOARD_WRITE_SCRIPT = [
  "$ErrorActionPreference = 'Stop'",
  "Add-Type -AssemblyName System.Windows.Forms",
  "$text = $env:ORACLE_CLIPBOARD_TEXT",
  "if ($null -eq $text) { exit 2 }",
  "[System.Windows.Forms.Clipboard]::SetText($text)"
].join("\n");

export const POWERSHELL_CLIPBOARD_CLEAR_SCRIPT = [
  "$ErrorActionPreference = 'Stop'",
  "Add-Type -AssemblyName System.Windows.Forms",
  "[System.Windows.Forms.Clipboard]::Clear()"
].join("\n");

export function looksLikeSecret(value) {
  if (typeof value !== "string") return true;
  if (/\b\d{6}\b/.test(value) || /\d{8,}/.test(value)) return true;
  if (/\b(password|passcode|one[- ]time code|otp|cvv|cvc|card number|bank account)\b/i.test(value)) return true;
  const digits = value.replace(/\D/g, "");
  return digits.length >= 13 && digits.length <= 19;
}

function encodedCommand(script) {
  return Buffer.from(script, "utf16le").toString("base64");
}

function runFixedPowerShell(spawner, executable, script, env, timeoutMs) {
  return new Promise((resolve, reject) => {
    let child;
    let settled = false;
    let spawned = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      try { child?.kill?.(); } catch {}
      reject(new ActionError("TIMEOUT"));
    }, timeoutMs);
    const finish = (error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (error) reject(error);
      else resolve();
    };
    try {
      child = spawner(executable, ["-NoProfile", "-NonInteractive", "-STA", "-ExecutionPolicy", "Bypass", "-EncodedCommand", encodedCommand(script)], {
        shell: false, windowsHide: true, stdio: "ignore", env
      });
    } catch {
      finish(new ActionError("UNAVAILABLE"));
      return;
    }
    child.once("error", () => finish(new ActionError("UNAVAILABLE")));
    child.once("spawn", () => { spawned = true; });
    child.once("close", code => {
      if (!spawned || code !== 0) finish(new ActionError("UNAVAILABLE"));
      else finish();
    });
  });
}

function readFixedPowerShell(spawner, executable, script, timeoutMs, maxLength) {
  return new Promise((resolve, reject) => {
    let child;
    let settled = false;
    let spawned = false;
    let bytes = 0;
    const chunks = [];
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      try { child?.kill?.(); } catch {}
      reject(new ActionError("TIMEOUT"));
    }, timeoutMs);
    const finish = (error, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (error) reject(error);
      else resolve(value);
    };
    try {
      child = spawner(executable, ["-NoProfile", "-NonInteractive", "-STA", "-ExecutionPolicy", "Bypass", "-EncodedCommand", encodedCommand(script)], {
        shell: false, windowsHide: true, stdio: ["ignore", "pipe", "ignore"], env: process.env
      });
    } catch {
      finish(new ActionError("UNAVAILABLE"));
      return;
    }
    if (!child.stdout || typeof child.stdout.on !== "function") {
      finish(new ActionError("UNAVAILABLE"));
      try { child.kill?.(); } catch {}
      return;
    }
    child.stdout.on("data", chunk => {
      if (settled) return;
      const data = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk));
      bytes += data.length;
      if (bytes > maxLength * 4) {
        finish(new ActionError("TOO_LARGE"));
        try { child.kill?.(); } catch {}
        return;
      }
      chunks.push(data);
    });
    child.once("error", () => finish(new ActionError("UNAVAILABLE")));
    child.once("spawn", () => { spawned = true; });
    child.once("close", code => {
      if (settled) return;
      if (!spawned || code !== 0) {
        finish(new ActionError("UNAVAILABLE"));
        return;
      }
      const text = Buffer.concat(chunks).toString("utf8");
      if (text.length > maxLength) finish(new ActionError("TOO_LARGE"));
      else finish(null, text);
    });
  });
}

export function createClipboardActions({
  spawner = nodeSpawn,
  powershellPath = "C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe",
  timeoutMs = 5000,
  maxLength = 4096
} = {}) {
  async function clipboardRead({ approved = false, dryRun = false } = {}) {
    if (approved !== true) throw new ActionError("NOT_ALLOWED");
    if (dryRun) return Object.freeze({ dryRun: true, action: "clipboardRead" });
    const text = await readFixedPowerShell(spawner, powershellPath, POWERSHELL_CLIPBOARD_READ_SCRIPT, timeoutMs, maxLength);
    if (looksLikeSecret(text)) throw new ActionError("SENSITIVE_CONTENT");
    return Object.freeze({ read: true, text });
  }

  async function clipboardWrite(text, { approved = false, dryRun = false } = {}) {
    if (approved !== true) throw new ActionError("NOT_ALLOWED");
    if (typeof text !== "string") throw new ActionError("INVALID_INPUT");
    if (text.length > maxLength) throw new ActionError("TOO_LARGE");
    if (looksLikeSecret(text)) throw new ActionError("SENSITIVE_CONTENT");
    if (dryRun) return Object.freeze({ dryRun: true, action: "clipboardWrite", length: text.length });
    const env = { ...process.env, ORACLE_CLIPBOARD_TEXT: text };
    await runFixedPowerShell(spawner, powershellPath, POWERSHELL_CLIPBOARD_WRITE_SCRIPT, env, timeoutMs);
    return Object.freeze({ written: true });
  }

  async function clipboardClear({ approved = false, dryRun = false } = {}) {
    if (approved !== true) throw new ActionError("NOT_ALLOWED");
    if (dryRun) return Object.freeze({ dryRun: true, action: "clipboardClear" });
    await runFixedPowerShell(spawner, powershellPath, POWERSHELL_CLIPBOARD_CLEAR_SCRIPT, process.env, timeoutMs);
    return Object.freeze({ cleared: true });
  }

  return Object.freeze({ clipboardRead, clipboardWrite, clipboardClear, metadata: CLIPBOARD_ACTION_METADATA });
}
