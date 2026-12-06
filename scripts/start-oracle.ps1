param(
  [switch]$NoBrowser,
  [switch]$NoPause
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$AppUrl = "http://127.0.0.1:3000"
$HelperUrl = "http://127.0.0.1:4317/health"

function Test-Endpoint([string]$Url) {
  try {
    $response = Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec 2
    if ($response.StatusCode -lt 200 -or $response.StatusCode -ge 300) { return $false }
    try {
      $body = $response.Content | ConvertFrom-Json
      return ($body.ok -eq $true)
    } catch {
      return $false
    }
  } catch {
    return $false
  }
}

function Wait-ForEndpoint([string]$Url, [int]$Seconds) {
  $deadline = (Get-Date).AddSeconds($Seconds)
  while ((Get-Date) -lt $deadline) {
    if (Test-Endpoint $Url) { return $true }
    Start-Sleep -Milliseconds 500
  }
  return (Test-Endpoint $Url)
}

Set-Location $Root
Write-Host ""
Write-Host "ORACLE / ULTRON laptop launcher" -ForegroundColor Cyan
Write-Host "Project: $Root"

$node = Get-Command node -ErrorAction SilentlyContinue
$npm = Get-Command npm.cmd -ErrorAction SilentlyContinue
if (-not $node -or -not $npm) {
  Write-Host "Node.js 20 LTS or newer (including npm) is required. Install it from https://nodejs.org/ and reopen this launcher." -ForegroundColor Red
  if (-not $NoPause) { Read-Host "Press Enter to close" }
  exit 1
}
$nodeMajor = [int]((& node --version).Trim().TrimStart("v").Split(".")[0])
if ($nodeMajor -lt 20) {
  Write-Host "Node.js 20 or newer is required. Detected: $(& node --version)" -ForegroundColor Red
  if (-not $NoPause) { Read-Host "Press Enter to close" }
  exit 1
}

$RequiredRuntimeAssets = @(
  "node_modules/pdfjs-dist/package.json",
  "node_modules/jszip/package.json",
  "vendor/pdfjs/4.10.38/pdf.min.mjs",
  "vendor/pdfjs/4.10.38/pdf.worker.min.mjs",
  "vendor/jszip/jszip.min.js",
  "vendor/jszip/LICENSE.markdown",
  "vendor/tesseract/tesseract.min.js",
  "vendor/tesseract/worker.min.js",
  "vendor/tesseract/lang/eng.traineddata.gz",
  "vendor/tesseract/lang/hin.traineddata.gz"
)
$MissingRuntimeAssets = @($RequiredRuntimeAssets | Where-Object { -not (Test-Path (Join-Path $Root $_)) })
if ($MissingRuntimeAssets.Count -gt 0) {
  Write-Host "Installing or repairing project dependencies and local reader assets..."
  $MissingRuntimeAssets | ForEach-Object { Write-Host "  Missing: $_" -ForegroundColor Yellow }
  & npm.cmd install --no-audit --no-fund
  if ($LASTEXITCODE -ne 0) {
    Write-Host "Dependency installation failed. No project files were deleted." -ForegroundColor Red
    if (-not $NoPause) { Read-Host "Press Enter to close" }
    exit 1
  }
  $StillMissing = @($RequiredRuntimeAssets | Where-Object { -not (Test-Path (Join-Path $Root $_)) })
  if ($StillMissing.Count -gt 0) {
    Write-Host "Required local runtime assets are still missing after npm install:" -ForegroundColor Red
    $StillMissing | ForEach-Object { Write-Host "  $_" }
    if (-not $NoPause) { Read-Host "Press Enter to close" }
    exit 1
  }
}

if (-not (Test-Endpoint "$AppUrl/api/health")) {
  Write-Host "Starting the local ORACLE server..."
  $escapedRoot = $Root.Replace("'", "''")
  $serverArguments = "-NoExit -NoProfile -Command `"Set-Location -LiteralPath '$escapedRoot'; npm.cmd start`""
  Start-Process -FilePath "powershell.exe" -ArgumentList $serverArguments -WorkingDirectory $Root -WindowStyle Minimized
  if (-not (Wait-ForEndpoint "$AppUrl/api/health" 30)) {
    Write-Host "ORACLE did not become ready at $AppUrl within 30 seconds." -ForegroundColor Red
    Write-Host "Check the minimized ORACLE Server window for the error. If port 3000 is already used, close the other local server and retry."
    if (-not $NoPause) { Read-Host "Press Enter to close" }
    exit 1
  }
} else {
  Write-Host "ORACLE server is already running."
}

$helperDirectory = Join-Path $Root "agents\windows"
$helperConfig = Join-Path $helperDirectory "config.json"
$helperPolicy = Join-Path $helperDirectory "approval-levels.json"
$helperApps = Join-Path $helperDirectory "apps.json"
if (Test-Path (Join-Path $helperDirectory "src\server.js")) {
  if (-not (Test-Path $helperConfig) -or -not (Test-Path $helperPolicy) -or -not (Test-Path $helperApps)) {
    Write-Host "Creating the Windows helper's local configuration..."
    & (Join-Path $helperDirectory "SETUP-AGENT.bat")
    if ($LASTEXITCODE -ne 0) {
      Write-Host "Windows helper setup did not complete. ORACLE itself is still available." -ForegroundColor Yellow
    }
  }

  if (-not (Test-Endpoint $HelperUrl)) {
    Write-Host "Starting the local Windows operating helper..."
    $escapedRoot = $Root.Replace("'", "''")
    $helperArguments = "-NoExit -NoProfile -Command `"Set-Location -LiteralPath '$escapedRoot'; & '.\agents\windows\START-AGENT.bat'`""
    Start-Process -FilePath "powershell.exe" -ArgumentList $helperArguments -WorkingDirectory $Root -WindowStyle Minimized
    if (-not (Wait-ForEndpoint $HelperUrl 15)) {
      Write-Host "Windows helper did not become ready. ORACLE chat and Study Workspace can still run; check the minimized helper window." -ForegroundColor Yellow
    } else {
      Write-Host "Windows helper is ready at http://127.0.0.1:4317."
    }
  } else {
    Write-Host "Windows helper is already running."
  }
} else {
  Write-Host "Windows helper files are missing. ORACLE will start without desktop actions." -ForegroundColor Yellow
}

Write-Host ""
Write-Host "ORACLE is ready: $AppUrl" -ForegroundColor Green
Write-Host "Keep the ORACLE Server and Windows Helper windows open while using desktop actions."
if (-not $NoBrowser) { Start-Process $AppUrl }
if (-not $NoPause) { Read-Host "Press Enter to close this launcher" }
