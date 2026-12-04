@echo off
setlocal
cd /d "%~dp0"
if not exist config.json (
  copy /y config.example.json config.json >nul
  if errorlevel 1 exit /b 1
)
if not exist approval-levels.json (
  copy /y approval-levels.example.json approval-levels.json >nul
  if errorlevel 1 exit /b 1
)
if not exist apps.json (
  copy /y apps.example.json apps.json >nul
  if errorlevel 1 exit /b 1
)
echo Local configuration files created.
echo Edit apps.json and approved-folders.json with paths you approve.
echo Keep approval levels set to ask. Clipboard reads require approval and secret checks.
echo No administrator rights are required.
