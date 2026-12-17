import { spawn as nodeSpawn } from "node:child_process";
import { ActionError } from "./action-error.js";
import { looksLikeSecret } from "./clipboard.js";
import {
  isBlockedWindowTarget,
  mapWindowExitError,
  normalizeTargetSelector,
  parseJsonPayload,
  selectorEnvironment
} from "./window-control.js";
import { isBlockedName } from "../security/allow-lists.js";
import { minimalWindowsEnvironment } from "../util/windows-env.js";
import { runFixedPowerShellCapture } from "../util/powershell.js";

export const MAX_UI_ELEMENTS = 60;
export const DEFAULT_UI_ELEMENTS = 30;
export const MAX_SEND_KEYS_TEXT_LENGTH = 200;
export const MAX_UI_SELECTOR_LENGTH = 120;
export const MAX_SCREEN_COORD = 16384;
export const MAX_SCROLL_DELTA = 1200;

export const SAFE_UI_SHORTCUTS = Object.freeze({
  enter: "{ENTER}",
  tab: "{TAB}",
  "shift+tab": "+{TAB}",
  escape: "{ESC}",
  esc: "{ESC}",
  "ctrl+a": "^a",
  "ctrl+c": "^c",
  "ctrl+f": "^f",
  "ctrl+s": "^s",
  "ctrl+v": "^v",
  "ctrl+z": "^z",
  "ctrl+y": "^y",
  "alt+left": "%{LEFT}",
  "alt+right": "%{RIGHT}",
  f5: "{F5}"
});

export const UI_AUTOMATION_METADATA = Object.freeze({
  inspectUi: Object.freeze({ approvalRequired: false, enabled: true, readOnly: true }),
  uiClickControl: Object.freeze({ approvalRequired: true, enabled: true }),
  sendKeys: Object.freeze({ approvalRequired: true, enabled: true }),
  mouseAction: Object.freeze({ approvalRequired: true, enabled: true })
});

const INTERACTIVE_MOUSE_ACTIONS = new Set(["click", "doubleClick", "move", "scroll"]);
const MOUSE_BUTTONS = new Set(["left", "right"]);

export function escapeSendKeysText(text) {
  return String(text).replace(/([+^%~(){}[\]])/g, "{$1}");
}

export function normalizeKeyboardInput({ text, shortcut } = {}) {
  const hasText = typeof text === "string" && text.length > 0;
  const hasShortcut = typeof shortcut === "string" && shortcut.trim().length > 0;
  if (hasText === hasShortcut) {
    throw new ActionError("NOT_ALLOWED", "Provide either bounded text or a supported shortcut, not both.");
  }

  if (hasText) {
    if (text.length > MAX_SEND_KEYS_TEXT_LENGTH) {
      throw new ActionError("TOO_LARGE", `Typed text exceeds the ${MAX_SEND_KEYS_TEXT_LENGTH}-character limit.`);
    }
    if (/[\r\n\0\x01-\x1f\x7f]/.test(text)) {
      throw new ActionError("NOT_ALLOWED", "Typed text may not contain raw control characters; use a shortcut like Enter or Tab.");
    }
    if (looksLikeSecret(text)) {
      throw new ActionError("SENSITIVE_CONTENT", "Secret-like text or one-time codes cannot be typed automatically.");
    }
    return {
      kind: "text",
      sendKeysSequence: escapeSendKeysText(text),
      previewLabel: `Type ${text.length} safe characters`,
      length: text.length
    };
  }

  const normalizedKey = shortcut.trim().toLowerCase().replace(/\s+/g, "");
  const sendKeysSequence = SAFE_UI_SHORTCUTS[normalizedKey];
  if (!sendKeysSequence) {
    throw new ActionError("NOT_ALLOWED", "Shortcut is not on the approved UI navigation shortcut list.");
  }
  return {
    kind: "shortcut",
    shortcut: normalizedKey,
    sendKeysSequence,
    previewLabel: `Shortcut ${normalizedKey}`
  };
}

export function normalizeMouseInput({ action = "click", x, y, button = "left", delta = 0 } = {}) {
  if (typeof action !== "string" || !INTERACTIVE_MOUSE_ACTIONS.has(action)) {
    throw new ActionError("NOT_ALLOWED", "Mouse action must be click, doubleClick, move, or scroll.");
  }
  const cleanX = Number(x);
  const cleanY = Number(y);
  if (!Number.isInteger(cleanX) || cleanX < 0 || cleanX > MAX_SCREEN_COORD ||
      !Number.isInteger(cleanY) || cleanY < 0 || cleanY > MAX_SCREEN_COORD) {
    throw new ActionError("NOT_ALLOWED", `Mouse coordinates must be whole numbers between 0 and ${MAX_SCREEN_COORD}.`);
  }
  const cleanButton = typeof button === "string" ? button.trim().toLowerCase() : "left";
  if (!MOUSE_BUTTONS.has(cleanButton)) {
    throw new ActionError("NOT_ALLOWED", 'Mouse button must be "left" or "right".');
  }
  const cleanDelta = action === "scroll" ? Number(delta) : 0;
  if (action === "scroll" && (!Number.isInteger(cleanDelta) || cleanDelta === 0 || Math.abs(cleanDelta) > MAX_SCROLL_DELTA)) {
    throw new ActionError("NOT_ALLOWED", `Scroll delta must be a non-zero integer within ±${MAX_SCROLL_DELTA}.`);
  }
  return { action, x: cleanX, y: cleanY, button: cleanButton, delta: cleanDelta };
}

export function normalizeControlSelector({ automationId, name, controlType } = {}) {
  const id = typeof automationId === "string" ? automationId.trim() : "";
  const label = typeof name === "string" ? name.trim() : "";
  const type = typeof controlType === "string" ? controlType.trim() : "";
  if (id.length > MAX_UI_SELECTOR_LENGTH || label.length > MAX_UI_SELECTOR_LENGTH || type.length > 64) {
    throw new ActionError("TOO_LARGE", `Control selector exceeds the ${MAX_UI_SELECTOR_LENGTH}-character limit.`);
  }
  if (!id && !label) {
    throw new ActionError("NOT_ALLOWED", "Specify a target control name or automationId.");
  }
  if ((id && isBlockedName(id)) || (label && isBlockedName(label))) {
    throw new ActionError("NOT_ALLOWED", "That UI control is blocked by the safety filter.");
  }
  return { automationId: id, name: label, controlType: type };
}

const POWERSHELL_UIA_PREAMBLE = String.raw`
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
Add-Type -AssemblyName System.Windows.Forms
if (-not ("OracleWin32Ui" -as [type])) {
  Add-Type @"
using System;
using System.Runtime.InteropServices;
public static class OracleWin32Ui {
  [StructLayout(LayoutKind.Sequential)]
  public struct RECT { public int Left; public int Top; public int Right; public int Bottom; }
  [DllImport("user32.dll")] public static extern bool ShowWindowAsync(IntPtr hWnd, int nCmdShow);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out int processId);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT rect);
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int X, int Y);
  [DllImport("user32.dll")] public static extern void mouse_event(uint dwFlags, uint dx, uint dy, int dwData, UIntPtr dwExtraInfo);
}
"@
}
$targetPid = 0
[void][int]::TryParse($env:ORACLE_TARGET_PID, [ref]$targetPid)
$targetProc = [string]$env:ORACLE_TARGET_PROCESS
$targetTitle = [string]$env:ORACLE_TARGET_TITLE
function Find-TargetProcess {
  if ($targetPid -le 0 -and [string]::IsNullOrEmpty($targetProc) -and [string]::IsNullOrEmpty($targetTitle)) {
    $fg = [OracleWin32Ui]::GetForegroundWindow()
    if ($fg -eq [IntPtr]::Zero) { return $null }
    $fgPid = 0
    [void][OracleWin32Ui]::GetWindowThreadProcessId($fg, [ref]$fgPid)
    if ($fgPid -le 0) { return $null }
    return Get-Process -Id $fgPid -ErrorAction SilentlyContinue
  }
  return Get-Process | Where-Object {
    $_.MainWindowHandle -ne 0 -and -not [string]::IsNullOrWhiteSpace($_.MainWindowTitle) -and
    ($targetPid -le 0 -or $_.Id -eq $targetPid) -and
    ([string]::IsNullOrEmpty($targetProc) -or $_.ProcessName -ieq $targetProc) -and
    ([string]::IsNullOrEmpty($targetTitle) -or $_.MainWindowTitle.IndexOf($targetTitle, [System.StringComparison]::OrdinalIgnoreCase) -ge 0)
  } | Select-Object -First 1
}
$match = Find-TargetProcess
if ($null -eq $match -or $match.MainWindowHandle -eq [IntPtr]::Zero) { exit 2 }
`;

export const POWERSHELL_INSPECT_UI_SCRIPT = POWERSHELL_UIA_PREAMBLE + String.raw`
$limit = 30
[void][int]::TryParse($env:ORACLE_UIA_MAX_ELEMENTS, [ref]$limit)
if ($limit -lt 1 -or $limit -gt 60) { $limit = 30 }
$root = [System.Windows.Automation.AutomationElement]::FromHandle($match.MainWindowHandle)
if ($null -eq $root) { exit 2 }
$allowedTypes = @('Button','Edit','CheckBox','ComboBox','MenuItem','TabItem','Hyperlink','RadioButton','Slider','ListItem','Text')
$descendants = $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, [System.Windows.Automation.Condition]::TrueCondition)
$elements = New-Object System.Collections.ArrayList
$truncated = $false
for ($i = 0; $i -lt $descendants.Count; $i++) {
  $el = $descendants.Item($i)
  try {
    $cur = $el.Current
    if ($cur.IsPassword -or $cur.IsOffscreen) { continue }
    $typeName = $cur.ControlType.ProgrammaticName -replace '^ControlType\.', ''
    if ($allowedTypes -notcontains $typeName) { continue }
    $label = [string]$cur.Name
    $aid = [string]$cur.AutomationId
    if ([string]::IsNullOrWhiteSpace($label) -and [string]::IsNullOrWhiteSpace($aid)) { continue }
    if ($elements.Count -ge $limit) { $truncated = $true; break }
    $rect = $cur.BoundingRectangle
    [void]$elements.Add(@{
      automationId = $aid.Substring(0, [Math]::Min($aid.Length, 120))
      name = $label.Substring(0, [Math]::Min($label.Length, 120))
      controlType = $typeName
      enabled = [bool]$cur.IsEnabled
      bounds = @{
        x = [int][Math]::Round($rect.X)
        y = [int][Math]::Round($rect.Y)
        width = [int][Math]::Round($rect.Width)
        height = [int][Math]::Round($rect.Height)
      }
    })
  } catch { }
}
$payload = @{
  window = @{ pid = [int]$match.Id; processName = [string]$match.ProcessName; title = [string]$match.MainWindowTitle }
  elements = @($elements)
  truncated = [bool]$truncated
} | ConvertTo-Json -Depth 4 -Compress
[Console]::Out.Write($payload)
`;

export const POWERSHELL_UI_CLICK_CONTROL_SCRIPT = POWERSHELL_UIA_PREAMBLE + String.raw`
$wantId = [string]$env:ORACLE_UIA_AUTOMATION_ID
$wantName = [string]$env:ORACLE_UIA_CONTROL_NAME
$wantType = [string]$env:ORACLE_UIA_CONTROL_TYPE
$root = [System.Windows.Automation.AutomationElement]::FromHandle($match.MainWindowHandle)
if ($null -eq $root) { exit 2 }
$descendants = $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, [System.Windows.Automation.Condition]::TrueCondition)
$found = $null
for ($i = 0; $i -lt $descendants.Count; $i++) {
  $el = $descendants.Item($i)
  try {
    $cur = $el.Current
    if ($cur.IsPassword -or -not $cur.IsEnabled) { continue }
    $typeName = $cur.ControlType.ProgrammaticName -replace '^ControlType\.', ''
    if (-not [string]::IsNullOrEmpty($wantType) -and $typeName -ine $wantType) { continue }
    if (-not [string]::IsNullOrEmpty($wantId) -and [string]$cur.AutomationId -ne $wantId) { continue }
    if (-not [string]::IsNullOrEmpty($wantName) -and ([string]$cur.Name).IndexOf($wantName, [System.StringComparison]::OrdinalIgnoreCase) -lt 0) { continue }
    $found = $el
    break
  } catch { }
}
if ($null -eq $found) { exit 3 }
[void][OracleWin32Ui]::ShowWindowAsync($match.MainWindowHandle, 9)
[void][OracleWin32Ui]::SetForegroundWindow($match.MainWindowHandle)
$method = 'invoke'
$pat = $null
if ($found.TryGetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern, [ref]$pat)) {
  $pat.Invoke()
} elseif ($found.TryGetCurrentPattern([System.Windows.Automation.TogglePattern]::Pattern, [ref]$pat)) {
  $method = 'toggle'
  $pat.Toggle()
} elseif ($found.TryGetCurrentPattern([System.Windows.Automation.SelectionItemPattern]::Pattern, [ref]$pat)) {
  $method = 'select'
  $pat.Select()
} else {
  $rect = $found.Current.BoundingRectangle
  if ($rect.IsEmpty -or $rect.Width -le 0 -or $rect.Height -le 0) { exit 3 }
  $cx = [int][Math]::Round($rect.X + ($rect.Width / 2))
  $cy = [int][Math]::Round($rect.Y + ($rect.Height / 2))
  [void][OracleWin32Ui]::SetCursorPos($cx, $cy)
  [OracleWin32Ui]::mouse_event(0x0002, 0, 0, 0, [UIntPtr]::Zero)
  [OracleWin32Ui]::mouse_event(0x0004, 0, 0, 0, [UIntPtr]::Zero)
  $method = 'click'
}
$c = $found.Current
$payload = @{
  clicked = $true
  pid = [int]$match.Id
  processName = [string]$match.ProcessName
  title = [string]$match.MainWindowTitle
  control = @{
    automationId = [string]$c.AutomationId
    name = [string]$c.Name
    controlType = ($c.ControlType.ProgrammaticName -replace '^ControlType\.', '')
    method = $method
  }
} | ConvertTo-Json -Depth 3 -Compress
[Console]::Out.Write($payload)
`;

export const POWERSHELL_SEND_KEYS_SCRIPT = POWERSHELL_UIA_PREAMBLE + String.raw`
$seq = [string]$env:ORACLE_UIA_SEND_KEYS
if ([string]::IsNullOrEmpty($seq)) { exit 3 }
[void][OracleWin32Ui]::ShowWindowAsync($match.MainWindowHandle, 9)
[void][OracleWin32Ui]::SetForegroundWindow($match.MainWindowHandle)
Start-Sleep -Milliseconds 60
[System.Windows.Forms.SendKeys]::SendWait($seq)
$payload = @{
  sent = $true
  pid = [int]$match.Id
  processName = [string]$match.ProcessName
  title = [string]$match.MainWindowTitle
} | ConvertTo-Json -Compress
[Console]::Out.Write($payload)
`;

export const POWERSHELL_MOUSE_ACTION_SCRIPT = POWERSHELL_UIA_PREAMBLE + String.raw`
$action = [string]$env:ORACLE_UIA_MOUSE_ACTION
$button = [string]$env:ORACLE_UIA_MOUSE_BUTTON
$x = [int]$env:ORACLE_UIA_MOUSE_X
$y = [int]$env:ORACLE_UIA_MOUSE_Y
$delta = [int]$env:ORACLE_UIA_MOUSE_DELTA
$rect = New-Object OracleWin32Ui+RECT
$hasRect = [OracleWin32Ui]::GetWindowRect($match.MainWindowHandle, [ref]$rect)
if ($hasRect -and (-not ($x -ge $rect.Left -and $x -le $rect.Right -and $y -ge $rect.Top -and $y -le $rect.Bottom))) {
  exit 4
}
[void][OracleWin32Ui]::ShowWindowAsync($match.MainWindowHandle, 9)
[void][OracleWin32Ui]::SetForegroundWindow($match.MainWindowHandle)
[void][OracleWin32Ui]::SetCursorPos($x, $y)
if ($action -eq 'click' -or $action -eq 'doubleClick') {
  $down = if ($button -eq 'right') { 0x0008 } else { 0x0002 }
  $up = if ($button -eq 'right') { 0x0010 } else { 0x0004 }
  [OracleWin32Ui]::mouse_event([uint32]$down, 0, 0, 0, [UIntPtr]::Zero)
  [OracleWin32Ui]::mouse_event([uint32]$up, 0, 0, 0, [UIntPtr]::Zero)
  if ($action -eq 'doubleClick') {
    [OracleWin32Ui]::mouse_event([uint32]$down, 0, 0, 0, [UIntPtr]::Zero)
    [OracleWin32Ui]::mouse_event([uint32]$up, 0, 0, 0, [UIntPtr]::Zero)
  }
} elseif ($action -eq 'scroll') {
  [OracleWin32Ui]::mouse_event(0x0800, 0, 0, $delta, [UIntPtr]::Zero)
}
$payload = @{
  performed = $true
  action = $action
  x = $x
  y = $y
  button = $button
  pid = [int]$match.Id
  processName = [string]$match.ProcessName
} | ConvertTo-Json -Compress
[Console]::Out.Write($payload)
`;

function mapUiExitError(code) {
  if (code === 2) return new ActionError("NOT_FOUND", "No matching open non-blocked window was found.");
  if (code === 3) return new ActionError("NOT_FOUND", "No matching interactive UI control was found.");
  if (code === 4) return new ActionError("NOT_ALLOWED", "Pointer coordinates must stay inside the target window bounds.");
  return mapWindowExitError(code);
}

function assertSafeTargetResult(result) {
  const win = result?.window || result;
  if (!win || isBlockedWindowTarget(win.processName) || isBlockedName(win.title)) {
    throw new ActionError("NOT_ALLOWED", "That window or application is blocked by the safety filter.");
  }
}

/** Creates bounded Windows UI Automation and approval-gated keyboard/mouse actions. */
export function createUiAutomationActions({
  spawner = nodeSpawn,
  powershellPath = "C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe",
  timeoutMs = 7000,
  maxOutputBytes = 128 * 1024
} = {}) {
  async function inspectUi({ pid, processName, title, maxElements = DEFAULT_UI_ELEMENTS, dryRun = false } = {}) {
    const selector = normalizeTargetSelector({ pid, processName, title });
    const limit = Number.isInteger(maxElements) && maxElements >= 1 && maxElements <= MAX_UI_ELEMENTS
      ? maxElements
      : DEFAULT_UI_ELEMENTS;
    if (dryRun) return { dryRun: true, action: "inspectUi", target: selector, maxElements: limit };

    const env = {
      ...selectorEnvironment(selector),
      ORACLE_UIA_MAX_ELEMENTS: String(limit)
    };
    const raw = await runFixedPowerShellCapture(
      spawner, powershellPath, POWERSHELL_INSPECT_UI_SCRIPT, env, timeoutMs, maxOutputBytes, "UI inspection", mapUiExitError
    );
    const parsed = parseJsonPayload(raw, null);
    assertSafeTargetResult(parsed);
    const elements = Array.isArray(parsed.elements) ? parsed.elements.slice(0, limit) : [];
    return {
      window: {
        pid: Number(parsed.window.pid),
        processName: String(parsed.window.processName ?? "").slice(0, 80),
        title: String(parsed.window.title ?? "").slice(0, 160)
      },
      elements,
      truncated: Boolean(parsed.truncated)
    };
  }

  async function uiClickControl({ pid, processName, title, automationId, name, controlType, approved = false, dryRun = false } = {}) {
    if (approved !== true) {
      throw new ActionError("NOT_ALLOWED", "Clicking a UI control requires explicit approval.");
    }
    const selector = normalizeTargetSelector({ pid, processName, title });
    const control = normalizeControlSelector({ automationId, name, controlType });
    if (dryRun) return { dryRun: true, action: "uiClickControl", target: selector, control };

    const env = {
      ...selectorEnvironment(selector),
      ORACLE_UIA_AUTOMATION_ID: control.automationId,
      ORACLE_UIA_CONTROL_NAME: control.name,
      ORACLE_UIA_CONTROL_TYPE: control.controlType
    };
    const raw = await runFixedPowerShellCapture(
      spawner, powershellPath, POWERSHELL_UI_CLICK_CONTROL_SCRIPT, env, timeoutMs, maxOutputBytes, "UI click action", mapUiExitError
    );
    const parsed = parseJsonPayload(raw, null);
    assertSafeTargetResult(parsed);
    return parsed;
  }

  async function sendKeys({ pid, processName, title, text, shortcut, approved = false, dryRun = false } = {}) {
    if (approved !== true) {
      throw new ActionError("NOT_ALLOWED", "Sending keyboard input requires explicit approval.");
    }
    const selector = normalizeTargetSelector({ pid, processName, title });
    const keyboard = normalizeKeyboardInput({ text, shortcut });
    if (dryRun) {
      return {
        dryRun: true,
        action: "sendKeys",
        target: selector,
        kind: keyboard.kind,
        previewLabel: keyboard.previewLabel
      };
    }

    const env = {
      ...selectorEnvironment(selector),
      ORACLE_UIA_SEND_KEYS: keyboard.sendKeysSequence
    };
    const raw = await runFixedPowerShellCapture(
      spawner, powershellPath, POWERSHELL_SEND_KEYS_SCRIPT, env, timeoutMs, maxOutputBytes, "Keyboard input", mapUiExitError
    );
    const parsed = parseJsonPayload(raw, null);
    assertSafeTargetResult(parsed);
    return {
      sent: Boolean(parsed.sent),
      kind: keyboard.kind,
      pid: Number(parsed.pid),
      processName: String(parsed.processName ?? "").slice(0, 80)
    };
  }

  async function mouseAction({ pid, processName, title, action = "click", x, y, button = "left", delta = 0, approved = false, dryRun = false } = {}) {
    if (approved !== true) {
      throw new ActionError("NOT_ALLOWED", "Mouse automation requires explicit approval.");
    }
    const selector = normalizeTargetSelector({ pid, processName, title });
    const mouse = normalizeMouseInput({ action, x, y, button, delta });
    if (dryRun) return { dryRun: true, action: "mouseAction", target: selector, ...mouse };

    const env = {
      ...selectorEnvironment(selector),
      ORACLE_UIA_MOUSE_ACTION: mouse.action,
      ORACLE_UIA_MOUSE_BUTTON: mouse.button,
      ORACLE_UIA_MOUSE_X: String(mouse.x),
      ORACLE_UIA_MOUSE_Y: String(mouse.y),
      ORACLE_UIA_MOUSE_DELTA: String(mouse.delta)
    };
    const raw = await runFixedPowerShellCapture(
      spawner, powershellPath, POWERSHELL_MOUSE_ACTION_SCRIPT, env, timeoutMs, maxOutputBytes, "Mouse action", mapUiExitError
    );
    const parsed = parseJsonPayload(raw, null);
    assertSafeTargetResult(parsed);
    return parsed;
  }

  return Object.freeze({
    inspectUi,
    uiClickControl,
    sendKeys,
    mouseAction,
    metadata: UI_AUTOMATION_METADATA
  });
}
