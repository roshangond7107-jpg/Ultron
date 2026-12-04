@echo off
setlocal
cd /d "%~dp0"
echo ========================================
echo ORACLE / ULTRON - Windows setup
echo ========================================

where node >nul 2>nul
if errorlevel 1 (
  echo ERROR: Node.js is not installed.
  echo Install Node.js 20 LTS or newer from https://nodejs.org/
  goto :failed
)

for /f "delims=" %%A in ('node -p "process.versions.node.split('.')[0]"') do set "NODE_MAJOR=%%A"
if not defined NODE_MAJOR (
  echo ERROR: Could not detect the installed Node.js version.
  goto :failed
)
if %NODE_MAJOR% LSS 20 (
  echo ERROR: Node.js 20 LTS or newer is required. Current version:
  node --version
  goto :failed
)

echo Node:
node --version

echo.
echo [1/3] Installing project dependencies...
call npm install --no-audit --no-fund --no-progress
if errorlevel 1 (
  echo ERROR: Dependency installation failed.
  goto :failed
)

echo.
echo [2/3] Verifying the committed service-worker cache...
call npm run sw:cache:check
if errorlevel 1 (
  echo ERROR: The service-worker cache check failed. No files were changed.
  echo If precached assets were edited, review the diff after running npm run sw:cache.
  goto :failed
)

echo.
echo [3/3] Running automated tests...
call npm test
if errorlevel 1 (
  echo ERROR: Automated tests failed. Review the failing test output above.
  goto :failed
)

echo.
echo Setup complete. Double-click START-ORACLE.bat to launch.
if not "%ORACLE_SETUP_NO_PAUSE%"=="1" pause
exit /b 0

:failed
echo.
echo SETUP FAILED. Share the error output above if you need help.
if not "%ORACLE_SETUP_NO_PAUSE%"=="1" pause
exit /b 1
