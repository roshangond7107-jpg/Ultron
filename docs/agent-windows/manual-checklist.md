# Manual Windows Test Checklist

<badge>UNTESTED — must be completed by the owner on Windows</badge>

Automated tests run on Linux with test doubles. They do not prove Windows PowerShell, Explorer, ACL or batch-file behavior.

- [ ] Confirm Node.js 20+ is installed.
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
- [ ] If you deliberately test clipboard write/clear, use harmless text only. Clipboard reading must remain disabled.
- [ ] Confirm no helper action stores clipboard history or writes clipboard contents to the audit log.

Do not mark an item complete unless you personally performed it on Windows. Anything not checked remains UNTESTED.
