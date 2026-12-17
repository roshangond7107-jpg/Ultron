param(
  [switch]$NoBalloon
)

$ErrorActionPreference = "Stop"

$HelperRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$RepoRoot = Split-Path -Parent (Split-Path -Parent $HelperRoot)
$ServerScript = Join-Path $HelperRoot "src\server.js"
$LifecycleScript = Join-Path $HelperRoot "src\host-lifecycle.js"
$SetupScript = Join-Path $HelperRoot "SETUP-AGENT.bat"

$nodeCmd = Get-Command node -ErrorAction SilentlyContinue
if (-not $nodeCmd) {
  throw "Node.js 20 or newer is required to run the ORACLE Windows tray host."
}
$NodeExe = $nodeCmd.Source
$nodeMajor = [int]((& $NodeExe --version).Trim().TrimStart("v").Split(".")[0])
if ($nodeMajor -lt 20) {
  throw "Node.js 20 or newer is required. Detected: $(& $NodeExe --version)"
}

Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
[System.Windows.Forms.Application]::EnableVisualStyles()

$createdNew = $false
$mutex = New-Object System.Threading.Mutex($true, "Local\ORACLEWindowsTrayHost", [ref]$createdNew)
if (-not $createdNew) {
  $mutex.Dispose()
  return
}

$HelperHost = "127.0.0.1"
$HelperPort = 4317
$AppOrigin = "http://127.0.0.1:3000"
$configPath = Join-Path $HelperRoot "config.json"
if (Test-Path $configPath) {
  try {
    $cfg = Get-Content -Path $configPath -Raw | ConvertFrom-Json
    if ($cfg.host -eq "127.0.0.1") { $HelperHost = "127.0.0.1" }
    if ($cfg.port -and ([int]$cfg.port -ge 1) -and ([int]$cfg.port -le 65535)) {
      $HelperPort = [int]$cfg.port
    }
    if ($cfg.appOrigin -and ($cfg.appOrigin -match '^http://(127\.0\.0\.1|localhost)(:\d+)?$')) {
      $AppOrigin = [string]$cfg.appOrigin
    }
  } catch { }
}

$HealthUrl = "http://${HelperHost}:${HelperPort}/health"
$script:HelperProcess = $null
$script:ManagedByTray = $false
$script:notifyIcon = $null

function Show-TrayMessage([string]$Title, [string]$Text, [System.Windows.Forms.ToolTipIcon]$Icon = [System.Windows.Forms.ToolTipIcon]::Info) {
  if ($NoBalloon -or $null -eq $script:notifyIcon) { return }
  $script:notifyIcon.ShowBalloonTip(2500, $Title, $Text, $Icon)
}

function Set-TrayTooltip([string]$Text) {
  if ($null -eq $script:notifyIcon) { return }
  if ($Text.Length -gt 63) {
    $script:notifyIcon.Text = $Text.Substring(0, 63)
  } else {
    $script:notifyIcon.Text = $Text
  }
}

function Get-HelperHealth {
  try {
    $response = Invoke-WebRequest -Uri $HealthUrl -UseBasicParsing -TimeoutSec 2
    if ($response.StatusCode -ne 200) {
      return @{ ok = $false; status = "HTTP $($response.StatusCode)" }
    }
    $body = $response.Content | ConvertFrom-Json
    if ($body.ok -eq $true) {
      return @{ ok = $true; version = [string]$body.version; status = "Healthy" }
    }
    return @{ ok = $false; status = "Unhealthy" }
  } catch {
    return @{ ok = $false; status = "Offline" }
  }
}

function Wait-HelperReady([int]$Seconds = 10) {
  $deadline = (Get-Date).AddSeconds($Seconds)
  while ((Get-Date) -lt $deadline) {
    $health = Get-HelperHealth
    if ($health.ok) { return $health }
    if ($null -ne $script:HelperProcess -and $script:HelperProcess.HasExited) {
      break
    }
    Start-Sleep -Milliseconds 300
  }
  return (Get-HelperHealth)
}

function Ensure-HelperConfig {
  $needsSetup = (-not (Test-Path (Join-Path $HelperRoot "config.json"))) -or
    (-not (Test-Path (Join-Path $HelperRoot "approval-levels.json"))) -or
    (-not (Test-Path (Join-Path $HelperRoot "apps.json")))
  if ($needsSetup -and (Test-Path $SetupScript)) {
    & cmd.exe /d /c "`"$SetupScript`"" | Out-Null
  }
}

function Start-ManagedHelper {
  $existing = Get-HelperHealth
  if ($existing.ok) {
    $script:ManagedByTray = $false
    Set-TrayTooltip "ORACLE Helper: Healthy ($HelperPort)"
    return $existing
  }

  Ensure-HelperConfig
  $psi = New-Object System.Diagnostics.ProcessStartInfo
  $psi.FileName = $NodeExe
  $psi.Arguments = "`"$ServerScript`""
  $psi.WorkingDirectory = $RepoRoot
  $psi.UseShellExecute = $false
  $psi.CreateNoWindow = $true
  $script:HelperProcess = [System.Diagnostics.Process]::Start($psi)
  $script:ManagedByTray = $true

  $health = Wait-HelperReady 10
  if ($health.ok) {
    Set-TrayTooltip "ORACLE Helper: Healthy ($HelperPort)"
  } else {
    Set-TrayTooltip "ORACLE Helper: Offline"
  }
  return $health
}

function Stop-ManagedHelper {
  if ($null -ne $script:HelperProcess) {
    try {
      if (-not $script:HelperProcess.HasExited) {
        Stop-Process -Id $script:HelperProcess.Id -ErrorAction SilentlyContinue
        [void]$script:HelperProcess.WaitForExit(3000)
        if (-not $script:HelperProcess.HasExited) {
          $script:HelperProcess.Kill()
        }
      }
    } catch { } finally {
      $script:HelperProcess.Dispose()
      $script:HelperProcess = $null
      $script:ManagedByTray = $false
    }
  }
  Set-TrayTooltip "ORACLE Helper: Stopped"
}

function Get-StartupStatus {
  try {
    $raw = & $NodeExe $LifecycleScript --startup-status 2>$null
    if ($LASTEXITCODE -eq 0 -and $raw) {
      return ($raw | ConvertFrom-Json)
    }
  } catch { }
  return @{ enabled = $false }
}

function Set-StartupEnabled([bool]$Enable) {
  $flag = if ($Enable) { "--enable-startup" } else { "--disable-startup" }
  $raw = & $NodeExe $LifecycleScript $flag 2>&1
  if ($LASTEXITCODE -ne 0) {
    throw "Failed to update login startup: $raw"
  }
  return ($raw | ConvertFrom-Json)
}

try {
  $script:notifyIcon = New-Object System.Windows.Forms.NotifyIcon
  $script:notifyIcon.Icon = [System.Drawing.SystemIcons]::Application
  $script:notifyIcon.Visible = $true
  Set-TrayTooltip "ORACLE Windows Helper"

  $menu = New-Object System.Windows.Forms.ContextMenuStrip
  $statusItem = New-Object System.Windows.Forms.ToolStripMenuItem("Helper: Checking...")
  $statusItem.Enabled = $false

  $openAppItem = New-Object System.Windows.Forms.ToolStripMenuItem("Open ORACLE App")
  $healthItem = New-Object System.Windows.Forms.ToolStripMenuItem("Check Health")
  $restartItem = New-Object System.Windows.Forms.ToolStripMenuItem("Restart Helper")
  $startupItem = New-Object System.Windows.Forms.ToolStripMenuItem("Start at Windows Login")
  $exitItem = New-Object System.Windows.Forms.ToolStripMenuItem("Exit & Stop Helper")

  [void]$menu.Items.Add($statusItem)
  [void]$menu.Items.Add((New-Object System.Windows.Forms.ToolStripSeparator))
  [void]$menu.Items.Add($openAppItem)
  [void]$menu.Items.Add($healthItem)
  [void]$menu.Items.Add($restartItem)
  [void]$menu.Items.Add($startupItem)
  [void]$menu.Items.Add((New-Object System.Windows.Forms.ToolStripSeparator))
  [void]$menu.Items.Add($exitItem)

  $refreshMenu = {
    $health = Get-HelperHealth
    if ($health.ok) {
      $statusItem.Text = "Helper: Healthy (${HelperHost}:${HelperPort})"
      Set-TrayTooltip "ORACLE Helper: Healthy ($HelperPort)"
    } else {
      $statusItem.Text = "Helper: Offline (${HelperHost}:${HelperPort})"
      Set-TrayTooltip "ORACLE Helper: Offline"
    }
    $startup = Get-StartupStatus
    $startupItem.Checked = [bool]$startup.enabled
  }

  $menu.Add_Opening($refreshMenu)

  $openAppItem.Add_Click({
    Start-Process $AppOrigin
  })

  $healthItem.Add_Click({
    $health = Get-HelperHealth
    if ($health.ok) {
      Set-TrayTooltip "ORACLE Helper: Healthy ($HelperPort)"
      Show-TrayMessage "ORACLE Windows Helper" "Healthy at ${HealthUrl} (v$($health.version))."
    } else {
      Set-TrayTooltip "ORACLE Helper: Offline"
      Show-TrayMessage "ORACLE Windows Helper" "Helper is offline ($($health.status)). Click Restart Helper to start it." ([System.Windows.Forms.ToolTipIcon]::Warning)
    }
  })

  $restartItem.Add_Click({
    if ($script:ManagedByTray) {
      Stop-ManagedHelper
      $health = Start-ManagedHelper
    } elseif ((Get-HelperHealth).ok) {
      Show-TrayMessage "ORACLE Windows Helper" "Helper was started externally; stop that window first to let the tray manage restarts." ([System.Windows.Forms.ToolTipIcon]::Warning)
      return
    } else {
      $health = Start-ManagedHelper
    }

    if ($health.ok) {
      Show-TrayMessage "ORACLE Windows Helper" "Restarted cleanly on ${HelperHost}:${HelperPort}."
    } else {
      Show-TrayMessage "ORACLE Windows Helper" "Restart failed ($($health.status))." ([System.Windows.Forms.ToolTipIcon]::Error)
    }
  })

  $startupItem.Add_Click({
    try {
      $next = -not [bool]$startupItem.Checked
      $result = Set-StartupEnabled $next
      $startupItem.Checked = [bool]$result.enabled
      $stateLabel = if ($result.enabled) { "enabled" } else { "disabled" }
      Show-TrayMessage "ORACLE Windows Helper" "Windows login startup ${stateLabel} (HKCU Run)."
    } catch {
      Show-TrayMessage "ORACLE Windows Helper" "$($_.Exception.Message)" ([System.Windows.Forms.ToolTipIcon]::Error)
    }
  })

  $exitItem.Add_Click({
    Stop-ManagedHelper
    $script:notifyIcon.Visible = $false
    [System.Windows.Forms.Application]::ExitThread()
  })

  $script:notifyIcon.ContextMenuStrip = $menu
  $script:notifyIcon.Add_DoubleClick({
    Start-Process $AppOrigin
  })

  $initialHealth = Start-ManagedHelper
  if ($initialHealth.ok) {
    Show-TrayMessage "ORACLE Windows Helper" "Running silently on ${HelperHost}:${HelperPort}."
  } else {
    Show-TrayMessage "ORACLE Windows Helper" "Tray ready, helper offline. Use Check Health or Restart Helper." ([System.Windows.Forms.ToolTipIcon]::Warning)
  }

  [System.Windows.Forms.Application]::Run()
} finally {
  Stop-ManagedHelper
  if ($null -ne $script:notifyIcon) {
    $script:notifyIcon.Visible = $false
    $script:notifyIcon.Dispose()
  }
  if ($null -ne $mutex) {
    try { $mutex.ReleaseMutex() } catch { }
    $mutex.Dispose()
  }
}
