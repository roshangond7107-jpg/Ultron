# Manual Windows Test Checklist

**UNTESTED — must be completed by the owner on Windows.**

Automated Node/helper tests and the native Windows CI smoke run on GitHub-hosted runners. The hosted Windows workflow validates PowerShell parsing, runs both test suites, invokes the actual launcher, and checks both loopback health endpoints. It still does not prove your laptop's Node installation, security software, local permissions, browser behavior, pairing or desktop actions. Those remain owner-only manual checks.

- [ ] Confirm Node.js 20+ is installed.
- [ ] Double-click the repository-root `START-ORACLE.bat`; confirm the browser opens only after `/api/health` responds.
- [ ] Confirm the launcher reuses an already-running local server instead of starting a duplicate.
- [ ] Confirm the Windows helper starts in a separate minimized window and `http://127.0.0.1:4317/health` responds.
- [ ] Run `SETUP-AGENT.bat`; confirm local config files are created and ignored by Git.
- [ ] Confirm no token is printed in the terminal.
- [ ] Inspect `agents/windows/pairing-token` Windows Security permissions. Restrict it to your Windows user.
- [ ] Start with `START-AGENT.bat`; confirm it does not request administrator rights.
- [ ] Open `http://127.0.0.1:4317/health`; confirm the JSON health response.
- [ ] Confirm an attempt to use a non-loopback Host header is rejected.
- [ ] Confirm missing/wrong tokens are rejected on protected routes.
- [ ] Confirm token rotation invalidates the old token.
- [ ] Confirm the configured app list contains only harmless apps you trust.
- [ ] Confirm approved folders exist and are not broad system folders.
- [ ] Submit a Notepad request; read the approval text; approve it; confirm Notepad opens.
- [ ] Submit another harmless request and deny it; confirm it does not execute.
- [ ] Test dry-run behavior before any folder/file action.
- [ ] Confirm an outside-folder path, UNC path and traversal path are refused.
- [ ] Create `agents/windows/EMERGENCY_STOP`; confirm all actions are refused; remove it afterward.
- [ ] Confirm `/status` shows counts only and does not reveal paths or tokens.
- [ ] Run the audit CLI `verify`, `view` and export commands.
- [ ] Confirm Ctrl+C shuts down cleanly.
- [ ] If you deliberately test screenshots, use a clean desktop with no private windows visible; approve one capture and verify it is saved only in the approved screenshots folder.
- [ ] If you deliberately test clipboard read/write/clear, use harmless text only and approve each request; verify `dryRun` does not access the clipboard.
- [ ] Confirm a safe clipboard read returns its text once, secret-like sample values are refused by automated tests, and clipboard contents are not retained in the queue or written to the audit log.
- [ ] Confirm the helper does not store clipboard history. Do not test by copying real passwords, OTPs, card numbers or banking details.
- [ ] **W-003/W-004 (Headless Voice & Privacy):** Confirm local wake-word detection works with the browser closed, mic mute/deny stops recording immediately, and silence ends the recording window.
- [ ] **W-005/W-006 (Local STT/TTS & Barge-In):** Confirm Hindi/English/Hinglish typed fallback works when no local STT runtime is installed, and speaking/interrupting stops active TTS replies cleanly.
- [ ] **W-018 (Browser Session Automation):** Confirm URL opens use your existing signed-in browser profile only after explicit approval, reject `javascript:`/`file:`/credentialed URLs, and never attempt login or CAPTCHA bypass.
- [ ] **W-039 (Update/Rollback & Login Startup):** Confirm `planUpdate` skips `config.json`, `pairing-token`, and `.oracle-local`, creates a verified SHA-256 rollback snapshot before applying updates, and HKCU Run login startup starts/stops cleanly without admin rights.

Do not mark an item complete unless you personally performed it on Windows. Anything not checked remains UNTESTED.
