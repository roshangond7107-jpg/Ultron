import { spawn as nodeSpawn } from "node:child_process";
import { ActionError } from "./action-error.js";
import { isBlockedName } from "../security/allow-lists.js";
import { minimalWindowsEnvironment } from "../util/windows-env.js";
import { runFixedPowerShellCapture } from "../util/powershell.js";

export const MAX_WINDOWS_LIST = 50;
export const MAX_WINDOW_OUTPUT_BYTES = 64 * 1024;
export const MAX_WINDOW_SELECTOR_LENGTH = 120;
const CRITICAL_SYSTEM_PROCESSES = new Set(["csrss", "dwm", "lsass", "services", "smss", "svchost", "wininit", "winlogon"]);

export function isBlockedWindowTarget(value) {
  const clean = String(value ?? "").trim().toLowerCase().replace(/\.exe$/i, "");
  return CRITICAL_SYSTEM_PROCESSES.has(clean) || isBlockedName(value);
}

export const WINDOW_CONTROL_METADATA = Object.freeze({
  listWindows: Object.freeze({ approvalRequired: false, enabled: true }),
  focusWindow: Object.freeze({ approvalRequired: false, enabled: true }),
  closeWindow: Object.freeze({ approvalRequired: true, enabled: true, gracefulOnly: true })
});

export const POWERSHELL_LIST_WINDOWS_SCRIPT = String.raw`
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
$limit = [int]$env:ORACLE_WINDOW_LIMIT
if ($limit -le 0) { $limit = 50 }
$items = @(Get-Process | Where-Object { $_.MainWindowHandle -ne 0 -and -not [string]::IsNullOrWhiteSpace($_.MainWindowTitle) } | Select-Object -First $limit @{ Name = 'pid'; Expression = { [int]$_.Id } }, @{ Name = 'processName'; Expression = { [string]$_.ProcessName } }, @{ Name = 'title'; Expression = { [string]$_.MainWindowTitle } })
$json = ConvertTo-Json -InputObject $items -Compress
[Console]::Out.Write($json)
`;

export const POWERSHELL_FOCUS_WINDOW_SCRIPT = String.raw`
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
Add-Type @"
using System;
using System.Runtime.InteropServices;
public static class OracleWin32Focus {
  [DllImport("user32.dll")] public static extern bool ShowWindowAsync(IntPtr hWnd, int nCmdShow);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
}
"@
$targetPid = 0
[void][int]::TryParse($env:ORACLE_TARGET_PID, [ref]$targetPid)
$targetProc = [string]$env:ORACLE_TARGET_PROCESS
$targetTitle = [string]$env:ORACLE_TARGET_TITLE
$match = Get-Process | Where-Object {
  $_.MainWindowHandle -ne 0 -and -not [string]::IsNullOrWhiteSpace($_.MainWindowTitle) -and
  ($targetPid -le 0 -or $_.Id -eq $targetPid) -and
  ([string]::IsNullOrEmpty($targetProc) -or $_.ProcessName -ieq $targetProc) -and
  ([string]::IsNullOrEmpty($targetTitle) -or $_.MainWindowTitle.IndexOf($targetTitle, [System.StringComparison]::OrdinalIgnoreCase) -ge 0)
} | Select-Object -First 1
if ($null -eq $match) { exit 2 }
[void][OracleWin32Focus]::ShowWindowAsync($match.MainWindowHandle, 9)
$ok = [OracleWin32Focus]::SetForegroundWindow($match.MainWindowHandle)
$payload = @{ pid = [int]$match.Id; processName = [string]$match.ProcessName; title = [string]$match.MainWindowTitle; focused = [bool]$ok } | ConvertTo-Json -Compress
[Console]::Out.Write($payload)
`;

export const POWERSHELL_CLOSE_WINDOW_SCRIPT = String.raw`
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
$targetPid = 0
[void][int]::TryParse($env:ORACLE_TARGET_PID, [ref]$targetPid)
$targetProc = [string]$env:ORACLE_TARGET_PROCESS
$targetTitle = [string]$env:ORACLE_TARGET_TITLE
$match = Get-Process | Where-Object {
  $_.MainWindowHandle -ne 0 -and -not [string]::IsNullOrWhiteSpace($_.MainWindowTitle) -and
  ($targetPid -le 0 -or $_.Id -eq $targetPid) -and
  ([string]::IsNullOrEmpty($targetProc) -or $_.ProcessName -ieq $targetProc) -and
  ([string]::IsNullOrEmpty($targetTitle) -or $_.MainWindowTitle.IndexOf($targetTitle, [System.StringComparison]::OrdinalIgnoreCase) -ge 0)
} | Select-Object -First 1
if ($null -eq $match) { exit 2 }
$sent = $match.CloseMainWindow()
$payload = @{ pid = [int]$match.Id; processName = [string]$match.ProcessName; title = [string]$match.MainWindowTitle; closeRequested = [bool]$sent } | ConvertTo-Json -Compress
[Console]::Out.Write($payload)
`;

export function normalizeTargetSelector(input = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new ActionError("NOT_ALLOWED", "Window target details must be provided.");
  }
  const pid = input.pid !== undefined && input.pid !== null ? Number(input.pid) : null;
  if (pid !== null && (!Number.isInteger(pid) || pid <= 0)) {
    throw new ActionError("NOT_ALLOWED", "Process ID must be a positive whole number.");
  }
  const processName = typeof input.processName === "string" ? input.processName.trim() : "";
  const title = typeof input.title === "string" ? input.title.trim() : "";
  if (processName.length > MAX_WINDOW_SELECTOR_LENGTH || title.length > MAX_WINDOW_SELECTOR_LENGTH) {
    throw new ActionError("TOO_LARGE", `Window selector exceeds the ${MAX_WINDOW_SELECTOR_LENGTH}-character limit.`);
  }
  if (pid === null && !processName && !title) {
    throw new ActionError("NOT_ALLOWED", "Specify a process ID, process name, or window title.");
  }
  if ((processName && isBlockedWindowTarget(processName)) || (title && isBlockedName(title))) {
    throw new ActionError("NOT_ALLOWED", "That application is blocked by the safety name filter.");
  }
  return { pid, processName, title };
}

export function selectorEnvironment(selector) {
  return minimalWindowsEnvironment(process.env, {
    ORACLE_TARGET_PID: selector.pid !== null ? String(selector.pid) : "",
    ORACLE_TARGET_PROCESS: selector.processName,
    ORACLE_TARGET_TITLE: selector.title
  });
}

export function parseJsonPayload(raw, fallback) {
  const trimmed = String(raw ?? "").trim();
  if (!trimmed) return fallback;
  try {
    return JSON.parse(trimmed);
  } catch {
    throw new ActionError("NOT_ALLOWED", "Window discovery returned an unreadable response.");
  }
}

export function mapWindowExitError(code) {
  if (code === 2) return new ActionError("NOT_FOUND", "No matching open window was found.");
  return null;
}

/** Creates bounded Windows app/process/window discovery, focus, and graceful close actions. */
export function createWindowControlActions({
  spawner = nodeSpawn,
  powershellPath = "C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe",
  timeoutMs = 5000,
  maxWindows = MAX_WINDOWS_LIST,
  maxOutputBytes = MAX_WINDOW_OUTPUT_BYTES
} = {}) {
  if (!Number.isInteger(maxWindows) || maxWindows < 1 || maxWindows > 200) {
    throw new TypeError("Window list limit must be between 1 and 200.");
  }

  async function listWindows({ query = "", dryRun = false } = {}) {
    if (query !== undefined && query !== null && typeof query !== "string") {
      throw new ActionError("NOT_ALLOWED", "Window filter query must be text.");
    }
    const cleanQuery = typeof query === "string" ? query.trim() : "";
    if (cleanQuery.length > MAX_WINDOW_SELECTOR_LENGTH) {
      throw new ActionError("TOO_LARGE", `Window query exceeds the ${MAX_WINDOW_SELECTOR_LENGTH}-character limit.`);
    }
    if (dryRun) return { dryRun: true, action: "listWindows", query: cleanQuery, limit: maxWindows };

    const env = minimalWindowsEnvironment(process.env, { ORACLE_WINDOW_LIMIT: String(maxWindows) });
    const raw = await runFixedPowerShellCapture(
      spawner,
      powershellPath,
      POWERSHELL_LIST_WINDOWS_SCRIPT,
      env,
      timeoutMs,
      maxOutputBytes,
      "Window discovery"
    );
    const parsed = parseJsonPayload(raw, []);
    const rows = Array.isArray(parsed) ? parsed : [parsed];
    const queryLower = cleanQuery.toLowerCase();
    const windows = [];

    for (const row of rows) {
      if (!row || typeof row !== "object") continue;
      const pid = Number(row.pid);
      const processName = String(row.processName ?? "").trim().slice(0, 80);
      const title = String(row.title ?? "").trim().slice(0, 160);
      if (!Number.isInteger(pid) || pid <= 0 || !processName || !title) continue;
      if (isBlockedWindowTarget(processName) || isBlockedName(title)) continue;
      if (queryLower && !processName.toLowerCase().includes(queryLower) && !title.toLowerCase().includes(queryLower)) continue;
      windows.push({ pid, processName, title });
      if (windows.length >= maxWindows) break;
    }

    return { windows, truncated: rows.length > maxWindows };
  }

  async function focusWindow(target = {}) {
    const selector = normalizeTargetSelector(target);
    if (target?.dryRun === true) return { dryRun: true, action: "focusWindow", target: selector };

    const raw = await runFixedPowerShellCapture(
      spawner,
      powershellPath,
      POWERSHELL_FOCUS_WINDOW_SCRIPT,
      selectorEnvironment(selector),
      timeoutMs,
      maxOutputBytes,
      "Window focus",
      mapWindowExitError
    );
    const result = parseJsonPayload(raw, null);
    if (!result || typeof result !== "object") {
      throw new ActionError("NOT_FOUND", "No matching open window was found.");
    }
    if (isBlockedWindowTarget(result.processName) || isBlockedName(result.title)) {
      throw new ActionError("NOT_ALLOWED", "That application is blocked by the safety name filter.");
    }
    return {
      focused: result.focused !== false,
      pid: Number(result.pid),
      processName: String(result.processName ?? "").slice(0, 80),
      title: String(result.title ?? "").slice(0, 160)
    };
  }

  async function closeWindow(target = {}) {
    if (target?.approved !== true) {
      throw new ActionError("NOT_ALLOWED", "Closing an application window requires explicit approval.");
    }
    const selector = normalizeTargetSelector(target);
    if (target?.dryRun === true) return { dryRun: true, action: "closeWindow", target: selector, gracefulOnly: true };

    const raw = await runFixedPowerShellCapture(
      spawner,
      powershellPath,
      POWERSHELL_CLOSE_WINDOW_SCRIPT,
      selectorEnvironment(selector),
      timeoutMs,
      maxOutputBytes,
      "Window close",
      mapWindowExitError
    );
    const result = parseJsonPayload(raw, null);
    if (!result || typeof result !== "object") {
      throw new ActionError("NOT_FOUND", "No matching open window was found.");
    }
    if (isBlockedWindowTarget(result.processName) || isBlockedName(result.title)) {
      throw new ActionError("NOT_ALLOWED", "That application is blocked by the safety name filter.");
    }
    return {
      closeRequested: Boolean(result.closeRequested),
      graceful: true,
      pid: Number(result.pid),
      processName: String(result.processName ?? "").slice(0, 80),
      title: String(result.title ?? "").slice(0, 160)
    };
  }

  return Object.freeze({
    listWindows,
    focusWindow,
    closeWindow,
    metadata: WINDOW_CONTROL_METADATA
  });
}
