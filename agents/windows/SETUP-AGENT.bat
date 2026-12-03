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
if not exist apps.json echo []>apps.json
if not exist approved-folders.json echo []>approved-folders.json
echo Local configuration files created.
echo Edit apps.json and approved-folders.json with paths you approve.
echo Keep approval levels set to ask. Clipboard reading is disabled.
echo No administrator rights are required.
