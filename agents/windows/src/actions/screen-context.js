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
import { resolveApprovedPath } from "../security/path-safety.js";
import { minimalWindowsEnvironment } from "../util/windows-env.js";
import { runFixedPowerShellCapture } from "../util/powershell.js";

export const MAX_SCREEN_CONTEXT_ITEMS = 40;
export const MAX_SCREEN_OCR_CHARS = 4000;

export const SCREEN_CONTEXT_METADATA = Object.freeze({
  screenContext: Object.freeze({ approvalRequired: true, enabled: true, localOnly: true })
});

export const POWERSHELL_SCREEN_CONTEXT_SCRIPT = String.raw`
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
if (-not ("OracleWin32Context" -as [type])) {
  Add-Type @"
using System;
using System.Runtime.InteropServices;
public static class OracleWin32Context {
  [StructLayout(LayoutKind.Sequential)]
  public struct RECT { public int Left; public int Top; public int Right; public int Bottom; }
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out int processId);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT rect);
}
"@
}
$targetPid = 0
[void][int]::TryParse($env:ORACLE_TARGET_PID, [ref]$targetPid)
$targetProc = [string]$env:ORACLE_TARGET_PROCESS
$targetTitle = [string]$env:ORACLE_TARGET_TITLE
$includeUi = ($env:ORACLE_CONTEXT_INCLUDE_UI -ne '0')
$runOcr = ($env:ORACLE_CONTEXT_RUN_OCR -eq '1')
$imagePath = [string]$env:ORACLE_CONTEXT_IMAGE_PATH
$maxItems = 30
[void][int]::TryParse($env:ORACLE_CONTEXT_MAX_ITEMS, [ref]$maxItems)
if ($maxItems -lt 1 -or $maxItems -gt 40) { $maxItems = 30 }

$match = $null
if (-not [string]::IsNullOrWhiteSpace($imagePath)) {
  $windowMeta = @{ pid = 0; processName = 'image-file'; title = [System.IO.Path]::GetFileName($imagePath); bounds = $null }
} else {
  if ($targetPid -le 0 -and [string]::IsNullOrEmpty($targetProc) -and [string]::IsNullOrEmpty($targetTitle)) {
    $fg = [OracleWin32Context]::GetForegroundWindow()
    if ($fg -ne [IntPtr]::Zero) {
      $fgPid = 0
      [void][OracleWin32Context]::GetWindowThreadProcessId($fg, [ref]$fgPid)
      if ($fgPid -gt 0) { $match = Get-Process -Id $fgPid -ErrorAction SilentlyContinue }
    }
  } else {
    $match = Get-Process | Where-Object {
      $_.MainWindowHandle -ne 0 -and -not [string]::IsNullOrWhiteSpace($_.MainWindowTitle) -and
      ($targetPid -le 0 -or $_.Id -eq $targetPid) -and
      ([string]::IsNullOrEmpty($targetProc) -or $_.ProcessName -ieq $targetProc) -and
      ([string]::IsNullOrEmpty($targetTitle) -or $_.MainWindowTitle.IndexOf($targetTitle, [System.StringComparison]::OrdinalIgnoreCase) -ge 0)
    } | Select-Object -First 1
  }
  if ($null -eq $match -or $match.MainWindowHandle -eq [IntPtr]::Zero) { exit 2 }
  $rect = New-Object OracleWin32Context+RECT
  [void][OracleWin32Context]::GetWindowRect($match.MainWindowHandle, [ref]$rect)
  $windowMeta = @{
    pid = [int]$match.Id
    processName = [string]$match.ProcessName
    title = [string]$match.MainWindowTitle
    bounds = @{ left = [int]$rect.Left; top = [int]$rect.Top; width = [Math]::Max(0, $rect.Right - $rect.Left); height = [Math]::Max(0, $rect.Bottom - $rect.Top) }
  }
}

$visibleText = New-Object System.Collections.ArrayList
if ($includeUi -and $null -ne $match) {
  $root = [System.Windows.Automation.AutomationElement]::FromHandle($match.MainWindowHandle)
  if ($null -ne $root) {
    $textTypes = @('Text','Edit','Button','MenuItem','TabItem','Document','Hyperlink')
    $nodes = $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, [System.Windows.Automation.Condition]::TrueCondition)
    for ($i = 0; $i -lt $nodes.Count; $i++) {
      $el = $nodes.Item($i)
      try {
        $c = $el.Current
        if ($c.IsPassword -or $c.IsOffscreen) { continue }
        $t = $c.ControlType.ProgrammaticName -replace '^ControlType\.', ''
        if ($textTypes -notcontains $t) { continue }
        $label = [string]$c.Name
        if ([string]::IsNullOrWhiteSpace($label)) { continue }
        [void]$visibleText.Add(@{ controlType = $t; text = $label.Trim().Substring(0, [Math]::Min($label.Trim().Length, 200)) })
        if ($visibleText.Count -ge $maxItems) { break }
      } catch { }
    }
  }
}

$ocrText = ''
$ocrEngineAvailable = $false
if ($runOcr) {
  try {
    [void][Windows.Media.Ocr.OcrEngine, Windows.Foundation.UniversalApiContract, ContentType = WindowsRuntime]
    [void][Windows.Graphics.Imaging.BitmapDecoder, Windows.Foundation.UniversalApiContract, ContentType = WindowsRuntime]
    $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
    if ($null -ne $engine) {
      $ocrEngineAvailable = $true
      Add-Type -AssemblyName System.Runtime.WindowsRuntime
      $asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.IsGenericMethod }) | Select-Object -First 1
      $bitmap = $null
      $memStream = New-Object System.IO.MemoryStream
      try {
        if (-not [string]::IsNullOrWhiteSpace($imagePath)) {
          $bitmap = New-Object System.Drawing.Bitmap($imagePath)
        } elseif ($null -ne $windowMeta.bounds -and $windowMeta.bounds.width -gt 0 -and $windowMeta.bounds.height -gt 0) {
          $w = [Math]::Min($windowMeta.bounds.width, 3840)
          $h = [Math]::Min($windowMeta.bounds.height, 2160)
          $bitmap = New-Object System.Drawing.Bitmap($w, $h)
          $g = [System.Drawing.Graphics]::FromImage($bitmap)
          try { $g.CopyFromScreen($windowMeta.bounds.left, $windowMeta.bounds.top, 0, 0, (New-Object System.Drawing.Size($w, $h))) }
          finally { $g.Dispose() }
        }
        if ($null -ne $bitmap) {
          $bitmap.Save($memStream, [System.Drawing.Imaging.ImageFormat]::Png)
          $memStream.Position = 0
          $ras = [System.IO.WindowsRuntimeStreamExtensions]::AsRandomAccessStream($memStream)
          $decOp = [Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($ras)
          $decoder = $asTask.MakeGenericMethod([Windows.Graphics.Imaging.BitmapDecoder]).Invoke($null, @($decOp)).GetAwaiter().GetResult()
          $sbOp = $decoder.GetSoftwareBitmapAsync()
          $softBmp = $asTask.MakeGenericMethod([Windows.Graphics.Imaging.SoftwareBitmap]).Invoke($null, @($sbOp)).GetAwaiter().GetResult()
          $recOp = $engine.RecognizeAsync($softBmp)
          $rec = $asTask.MakeGenericMethod([Windows.Media.Ocr.OcrResult]).Invoke($null, @($recOp)).GetAwaiter().GetResult()
          if ($null -ne $rec -and $rec.Text) { $ocrText = [string]$rec.Text }
        }
      } finally {
        if ($null -ne $bitmap) { $bitmap.Dispose() }
        $memStream.Dispose()
      }
    }
  } catch { }
}

$payload = @{
  localOnly = $true
  window = $windowMeta
  visibleText = @($visibleText)
  ocrText = $ocrText
  ocrEngineAvailable = [bool]$ocrEngineAvailable
} | ConvertTo-Json -Depth 5 -Compress
[Console]::Out.Write($payload)
`;

/** Creates approval-gated local Windows screen-context and WinRT OCR actions. */
export function createScreenContextActions({
  spawner = nodeSpawn,
  approvedFolders = [],
  realpath,
  powershellPath = "C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe",
  timeoutMs = 10_000,
  maxOutputBytes = 128 * 1024
} = {}) {
  const pathOptions = realpath ? { realpath } : {};

  async function screenContext({
    pid,
    processName,
    title,
    imagePath,
    includeUiText = true,
    runOcr = true,
    maxItems = 30,
    approved = false,
    dryRun = false
  } = {}) {
    if (approved !== true) {
      throw new ActionError("NOT_ALLOWED", "Screen context capture requires explicit approval.");
    }

    let safeImagePath = "";
    let selector = { pid: null, processName: "", title: "" };
    if (typeof imagePath === "string" && imagePath.trim()) {
      try {
        safeImagePath = await resolveApprovedPath(imagePath, approvedFolders, pathOptions);
      } catch (error) {
        throw error instanceof ActionError ? error : new ActionError("NOT_ALLOWED", error?.message || "Image path is outside approved folders.");
      }
    } else if (pid !== undefined || processName !== undefined || title !== undefined) {
      selector = normalizeTargetSelector({ pid, processName, title });
    }

    const boundedItems = Number.isInteger(maxItems) && maxItems >= 1 && maxItems <= MAX_SCREEN_CONTEXT_ITEMS
      ? maxItems
      : 30;

    if (dryRun) {
      return {
        dryRun: true,
        localOnly: true,
        action: "screenContext",
        target: safeImagePath ? { imagePath: safeImagePath } : selector,
        includeUiText: Boolean(includeUiText),
        runOcr: Boolean(runOcr)
      };
    }

    const env = {
      ...selectorEnvironment(selector),
      ORACLE_CONTEXT_INCLUDE_UI: includeUiText ? "1" : "0",
      ORACLE_CONTEXT_RUN_OCR: runOcr ? "1" : "0",
      ORACLE_CONTEXT_IMAGE_PATH: safeImagePath,
      ORACLE_CONTEXT_MAX_ITEMS: String(boundedItems)
    };

    const raw = await runFixedPowerShellCapture(
      spawner, powershellPath, POWERSHELL_SCREEN_CONTEXT_SCRIPT, env, timeoutMs, maxOutputBytes, "Screen context", mapWindowExitError
    );
    const parsed = parseJsonPayload(raw, null);
    if (!parsed || typeof parsed !== "object" || !parsed.window) {
      throw new ActionError("NOT_FOUND", "No active non-blocked screen context was found.");
    }
    if (isBlockedWindowTarget(parsed.window.processName) || isBlockedName(parsed.window.title)) {
      throw new ActionError("NOT_ALLOWED", "That window or application is blocked by the safety filter.");
    }

    const safeItems = [];
    for (const item of Array.isArray(parsed.visibleText) ? parsed.visibleText.slice(0, boundedItems) : []) {
      const text = typeof item?.text === "string" ? item.text.trim() : "";
      if (!text || looksLikeSecret(text)) continue;
      safeItems.push({
        controlType: String(item.controlType || "Text").slice(0, 40),
        text: text.slice(0, 200)
      });
    }

    const rawOcr = typeof parsed.ocrText === "string" ? parsed.ocrText.trim().slice(0, MAX_SCREEN_OCR_CHARS) : "";
    const ocrRedacted = rawOcr && looksLikeSecret(rawOcr);

    return {
      localOnly: true,
      window: {
        pid: Number(parsed.window.pid || 0),
        processName: String(parsed.window.processName || "").slice(0, 80),
        title: String(parsed.window.title || "").slice(0, 160),
        bounds: parsed.window.bounds ?? null
      },
      visibleText: safeItems,
      ocrText: ocrRedacted ? "" : rawOcr,
      ocrRedacted,
      ocrEngineAvailable: Boolean(parsed.ocrEngineAvailable)
    };
  }

  return Object.freeze({
    screenContext,
    metadata: SCREEN_CONTEXT_METADATA
  });
}
