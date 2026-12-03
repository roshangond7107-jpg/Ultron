@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 20 LTS or newer is required. Run SETUP-ORACLE.bat first.
  pause
  exit /b 1
)
echo Starting ORACLE / ULTRON on this laptop only...
echo Keep this window open while using the assistant.
start "" /min cmd /c "timeout /t 3 /nobreak >nul & start http://127.0.0.1:3000"
call npm start
pause
