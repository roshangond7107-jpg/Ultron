import { spawn as nodeSpawn } from "node:child_process";
import { ActionError } from "./action-error.js";
import { looksLikeSecret } from "./clipboard.js";
import { parseJsonPayload } from "./window-control.js";
import { minimalWindowsEnvironment } from "../util/windows-env.js";
import { runFixedPowerShellCapture } from "../util/powershell.js";

export const MAX_NOTIFICATION_TITLE_LENGTH = 80;
export const MAX_NOTIFICATION_BODY_LENGTH = 240;
export const AUDIO_ACTIONS = Object.freeze(["get", "set", "mute", "unmute"]);
export const NOTIFICATION_LEVELS = Object.freeze(["info", "warning", "error"]);
export const SUPPORTED_SETTING_SCOPES = Object.freeze(["all", "theme", "power", "display", "culture"]);

export const SYSTEM_CONTROLS_METADATA = Object.freeze({
  sendNotification: Object.freeze({ approvalRequired: true, enabled: true }),
  audioControl: Object.freeze({ approvalRequired: true, enabled: true }),
  getUserSettings: Object.freeze({ approvalRequired: false, enabled: true, readOnly: true })
});

const AUDIO_ACTION_SET = new Set(AUDIO_ACTIONS);
const NOTIFICATION_LEVEL_SET = new Set(NOTIFICATION_LEVELS);
const SETTING_SCOPE_SET = new Set(SUPPORTED_SETTING_SCOPES);

export function normalizeNotificationInput({ title = "ORACLE", body, level = "info" } = {}) {
  const cleanTitle = typeof title === "string" ? title.trim() : "";
  const cleanBody = typeof body === "string" ? body.trim() : "";
  const cleanLevel = typeof level === "string" ? level.trim().toLowerCase() : "info";
  if (!cleanTitle || cleanTitle.length > MAX_NOTIFICATION_TITLE_LENGTH) {
    throw new ActionError("TOO_LARGE", `Notification title must be 1 to ${MAX_NOTIFICATION_TITLE_LENGTH} characters.`);
  }
  if (!cleanBody || cleanBody.length > MAX_NOTIFICATION_BODY_LENGTH) {
    throw new ActionError("TOO_LARGE", `Notification message must be 1 to ${MAX_NOTIFICATION_BODY_LENGTH} characters.`);
  }
  if (!NOTIFICATION_LEVEL_SET.has(cleanLevel)) {
    throw new ActionError("NOT_ALLOWED", "Notification level must be info, warning, or error.");
  }
  if (/[\r\n\0\x01-\x1f\x7f]/.test(cleanTitle) || /[\0\x01-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(cleanBody)) {
    throw new ActionError("NOT_ALLOWED", "Notification text cannot contain control characters.");
  }
  if (looksLikeSecret(cleanTitle) || looksLikeSecret(cleanBody)) {
    throw new ActionError("SENSITIVE_CONTENT", "Secret-like details or one-time codes cannot be shown in notifications.");
  }
  return { title: cleanTitle, body: cleanBody, level: cleanLevel };
}

export function normalizeAudioInput({ action = "get", level } = {}) {
  const cleanAction = typeof action === "string" ? action.trim().toLowerCase() : "";
  if (!AUDIO_ACTION_SET.has(cleanAction)) {
    throw new ActionError("NOT_ALLOWED", "Audio action must be get, set, mute, or unmute.");
  }
  if (cleanAction === "set") {
    const parsedLevel = Number(level);
    if (!Number.isInteger(parsedLevel) || parsedLevel < 0 || parsedLevel > 100) {
      throw new ActionError("NOT_ALLOWED", "Audio volume level must be a whole number from 0 to 100.");
    }
    return { action: cleanAction, level: parsedLevel };
  }
  return { action: cleanAction, level: null };
}

export function normalizeUserSettingsQuery({ setting = "all" } = {}) {
  const cleanSetting = typeof setting === "string" && setting.trim() ? setting.trim().toLowerCase() : "all";
  if (!SETTING_SCOPE_SET.has(cleanSetting)) {
    throw new ActionError("NOT_ALLOWED", "Requested setting scope must be all, theme, power, display, or culture.");
  }
  return { setting: cleanSetting };
}

export const POWERSHELL_NOTIFICATION_SCRIPT = String.raw`
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
$title = [string]$env:ORACLE_NOTIFY_TITLE
$body = [string]$env:ORACLE_NOTIFY_BODY
$level = [string]$env:ORACLE_NOTIFY_LEVEL
$iconType = [System.Windows.Forms.ToolTipIcon]::Info
if ($level -eq 'warning') { $iconType = [System.Windows.Forms.ToolTipIcon]::Warning }
elseif ($level -eq 'error') { $iconType = [System.Windows.Forms.ToolTipIcon]::Error }
$ni = New-Object System.Windows.Forms.NotifyIcon
try {
  $ni.Icon = [System.Drawing.SystemIcons]::Information
  $ni.Visible = $true
  $ni.BalloonTipTitle = $title
  $ni.BalloonTipText = $body
  $ni.BalloonTipIcon = $iconType
  $ni.ShowBalloonTip(3000)
  Start-Sleep -Milliseconds 350
} finally {
  $ni.Visible = $false
  $ni.Dispose()
}
$payload = @{ sent = $true; title = $title; level = $level } | ConvertTo-Json -Compress
[Console]::Out.Write($payload)
`;

export const POWERSHELL_AUDIO_CONTROL_SCRIPT = String.raw`
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
if (-not ("OracleCoreAudio" -as [type])) {
  Add-Type @"
using System;
using System.Runtime.InteropServices;

[ComImport, Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IAudioEndpointVolume {
  int RegisterControlChangeNotify(IntPtr pNotify);
  int UnregisterControlChangeNotify(IntPtr pNotify);
  int GetChannelCount(out uint pnChannelCount);
  int SetMasterVolumeLevel(float fLevelDB, ref Guid pguidEventContext);
  int SetMasterVolumeLevelScalar(float fLevel, ref Guid pguidEventContext);
  int GetMasterVolumeLevel(out float pfLevelDB);
  int GetMasterVolumeLevelScalar(out float pfLevel);
  int SetChannelVolumeLevel(uint nChannel, float fLevelDB, ref Guid pguidEventContext);
  int SetChannelVolumeLevelScalar(uint nChannel, float fLevel, ref Guid pguidEventContext);
  int GetChannelVolumeLevel(uint nChannel, out float pfLevelDB);
  int GetChannelVolumeLevelScalar(uint nChannel, out float pfLevel);
  int SetMute([MarshalAs(UnmanagedType.Bool)] bool bMute, ref Guid pguidEventContext);
  int GetMute(out bool pbMute);
}

[ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IMMDevice {
  int Activate(ref Guid iid, int dwClsCtx, IntPtr pActivationParams, [MarshalAs(UnmanagedType.IUnknown)] out object ppInterface);
}

[ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IMMDeviceEnumerator {
  int EnumAudioEndpoints(int dataFlow, int dwStateMask, out IntPtr ppDevices);
  int GetDefaultAudioEndpoint(int dataFlow, int role, out IMMDevice ppEndpoint);
}

[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]
public class MMDeviceEnumeratorCom {}

public static class OracleCoreAudio {
  public static IAudioEndpointVolume DefaultEndpoint() {
    IMMDeviceEnumerator enumerator = (IMMDeviceEnumerator)(new MMDeviceEnumeratorCom());
    IMMDevice device;
    Marshal.ThrowExceptionForHR(enumerator.GetDefaultAudioEndpoint(0, 1, out device));
    Guid iid = typeof(IAudioEndpointVolume).GUID;
    object ep;
    Marshal.ThrowExceptionForHR(device.Activate(ref iid, 23, IntPtr.Zero, out ep));
    return (IAudioEndpointVolume)ep;
  }
  public static float GetVolumePercent() {
    float scalar;
    Marshal.ThrowExceptionForHR(DefaultEndpoint().GetMasterVolumeLevelScalar(out scalar));
    return (float)Math.Round(scalar * 100.0f);
  }
  public static bool GetMute() {
    bool muted;
    Marshal.ThrowExceptionForHR(DefaultEndpoint().GetMute(out muted));
    return muted;
  }
  public static void SetVolumePercent(int percent) {
    Guid ctx = Guid.Empty;
    float scalar = Math.Max(0.0f, Math.Min(1.0f, percent / 100.0f));
    Marshal.ThrowExceptionForHR(DefaultEndpoint().SetMasterVolumeLevelScalar(scalar, ref ctx));
  }
  public static void SetMute(bool mute) {
    Guid ctx = Guid.Empty;
    Marshal.ThrowExceptionForHR(DefaultEndpoint().SetMute(mute, ref ctx));
  }
}
"@
}
$action = [string]$env:ORACLE_AUDIO_ACTION
if ($action -eq 'set') {
  $target = [int]$env:ORACLE_AUDIO_LEVEL
  [OracleCoreAudio]::SetVolumePercent($target)
} elseif ($action -eq 'mute') {
  [OracleCoreAudio]::SetMute($true)
} elseif ($action -eq 'unmute') {
  [OracleCoreAudio]::SetMute($false)
}
$payload = @{
  action = $action
  volumePercent = [int][OracleCoreAudio]::GetVolumePercent()
  muted = [bool][OracleCoreAudio]::GetMute()
} | ConvertTo-Json -Compress
[Console]::Out.Write($payload)
`;

export const POWERSHELL_USER_SETTINGS_SCRIPT = String.raw`
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
Add-Type -AssemblyName System.Windows.Forms
$scope = [string]$env:ORACLE_SETTINGS_SCOPE
$result = @{ scope = $scope }
if ($scope -eq 'all' -or $scope -eq 'theme') {
  $themeKey = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Themes\Personalize'
  $appsLight = $null
  $sysLight = $null
  if (Test-Path $themeKey) {
    $props = Get-ItemProperty -Path $themeKey -ErrorAction SilentlyContinue
    $appsLight = $props.AppsUseLightTheme
    $sysLight = $props.SystemUsesLightTheme
  }
  $result.theme = @{
    appsTheme = if ($appsLight -eq 0) { 'dark' } elseif ($appsLight -eq 1) { 'light' } else { 'unknown' }
    systemTheme = if ($sysLight -eq 0) { 'dark' } elseif ($sysLight -eq 1) { 'light' } else { 'unknown' }
    highContrast = [bool][System.Windows.Forms.SystemInformation]::HighContrast
  }
}
if ($scope -eq 'all' -or $scope -eq 'power') {
  $pwr = [System.Windows.Forms.SystemInformation]::PowerStatus
  $result.power = @{
    powerLine = [string]$pwr.PowerLineStatus
    batteryPercent = if ($pwr.BatteryLifePercent -le 1.0) { [int][Math]::Round($pwr.BatteryLifePercent * 100) } else { $null }
  }
}
if ($scope -eq 'all' -or $scope -eq 'display') {
  $bounds = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
  $result.display = @{
    width = [int]$bounds.Width
    height = [int]$bounds.Height
    monitorCount = [int][System.Windows.Forms.SystemInformation]::MonitorCount
  }
}
if ($scope -eq 'all' -or $scope -eq 'culture') {
  $result.culture = @{
    locale = [string](Get-Culture).Name
    timeZone = [string][System.TimeZoneInfo]::Local.Id
  }
}
$json = $result | ConvertTo-Json -Depth 4 -Compress
[Console]::Out.Write($json)
`;

/** Creates bounded Windows notification, audio volume/mute, and user-level settings actions. */
export function createSystemControlActions({
  spawner = nodeSpawn,
  powershellPath = "C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe",
  timeoutMs = 7000,
  maxOutputBytes = 64 * 1024
} = {}) {
  async function sendNotification({ title = "ORACLE", body, level = "info", approved = false, dryRun = false } = {}) {
    if (approved !== true) {
      throw new ActionError("NOT_ALLOWED", "Showing a Windows notification requires explicit approval.");
    }
    const clean = normalizeNotificationInput({ title, body, level });
    if (dryRun) return { dryRun: true, action: "sendNotification", ...clean };

    const env = minimalWindowsEnvironment(process.env, {
      ORACLE_NOTIFY_TITLE: clean.title,
      ORACLE_NOTIFY_BODY: clean.body,
      ORACLE_NOTIFY_LEVEL: clean.level
    });
    const raw = await runFixedPowerShellCapture(
      spawner, powershellPath, POWERSHELL_NOTIFICATION_SCRIPT, env, timeoutMs, maxOutputBytes, "Windows notification"
    );
    const parsed = parseJsonPayload(raw, null);
    if (!parsed || typeof parsed !== "object") {
      throw new ActionError("NOT_ALLOWED", "Windows notification status could not be confirmed.");
    }
    return {
      sent: Boolean(parsed.sent),
      title: String(parsed.title ?? clean.title).slice(0, MAX_NOTIFICATION_TITLE_LENGTH),
      level: String(parsed.level ?? clean.level)
    };
  }

  async function audioControl({ action = "get", level, approved = false, dryRun = false } = {}) {
    const clean = normalizeAudioInput({ action, level });
    if (clean.action !== "get" && approved !== true) {
      throw new ActionError("NOT_ALLOWED", "Changing system audio volume or mute requires explicit approval.");
    }
    if (dryRun) return { dryRun: true, action: "audioControl", ...clean };

    const env = minimalWindowsEnvironment(process.env, {
      ORACLE_AUDIO_ACTION: clean.action,
      ORACLE_AUDIO_LEVEL: clean.level !== null ? String(clean.level) : ""
    });
    const raw = await runFixedPowerShellCapture(
      spawner, powershellPath, POWERSHELL_AUDIO_CONTROL_SCRIPT, env, timeoutMs, maxOutputBytes, "Windows audio control"
    );
    const parsed = parseJsonPayload(raw, null);
    if (!parsed || typeof parsed !== "object") {
      throw new ActionError("NOT_ALLOWED", "Windows audio control returned an unreadable response.");
    }
    return {
      action: clean.action,
      volumePercent: Number(parsed.volumePercent),
      muted: Boolean(parsed.muted)
    };
  }

  async function getUserSettings({ setting = "all", dryRun = false } = {}) {
    const clean = normalizeUserSettingsQuery({ setting });
    if (dryRun) return { dryRun: true, action: "getUserSettings", setting: clean.setting };

    const env = minimalWindowsEnvironment(process.env, {
      ORACLE_SETTINGS_SCOPE: clean.setting
    });
    const raw = await runFixedPowerShellCapture(
      spawner, powershellPath, POWERSHELL_USER_SETTINGS_SCRIPT, env, timeoutMs, maxOutputBytes, "Windows settings lookup"
    );
    const parsed = parseJsonPayload(raw, null);
    if (!parsed || typeof parsed !== "object") {
      throw new ActionError("NOT_ALLOWED", "Windows user settings returned an unreadable response.");
    }
    return parsed;
  }

  return Object.freeze({
    sendNotification,
    audioControl,
    getUserSettings,
    metadata: SYSTEM_CONTROLS_METADATA
  });
}
