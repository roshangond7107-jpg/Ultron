@echo off
setlocal
cd /d "%~dp0"
where powershell.exe >nul 2>nul
if errorlevel 1 (
  echo Windows PowerShell is required to start ORACLE.
  pause
  exit /b 1
)
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\start-oracle.ps1"
if errorlevel 1 (
  echo ORACLE launcher stopped with an error. Review the message above.
  pause
  exit /b 1
)
