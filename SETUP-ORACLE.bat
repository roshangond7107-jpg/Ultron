@echo off
setlocal
cd /d "%~dp0"
echo ========================================
echo ORACLE / ULTRON - Windows setup
echo ========================================
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed.
  echo Install Node.js 20 LTS or newer from https://nodejs.org/
  pause
  exit /b 1
)
for /f "tokens=1 delims=v." %%A in ('node --version') do set NODE_MAJOR=%%A
if %NODE_MAJOR% LSS 20 (
  echo Node.js 20 LTS or newer is required. Current version:
  node --version
  pause
  exit /b 1
)
echo Node:
node --version
echo Installing project dependencies...
call npm install
if errorlevel 1 (
  echo Dependency installation failed.
  pause
  exit /b 1
)
echo Running automated tests...
call npm test
if errorlevel 1 (
  echo Tests failed. Please share this terminal output.
  pause
  exit /b 1
)
echo.
echo Setup complete. Double-click START-ORACLE.bat to launch.
pause
