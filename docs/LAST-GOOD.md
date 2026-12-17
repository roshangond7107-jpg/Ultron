# Last known-good main commit

- Commit: `8548b97645fa81254be4d8e3a339602bce7ed9c7`
- Date: 2026-12-17
- Branch: `main`
- Scope: PR #260 (`W-002`) adds the native Windows tray/background host (`agents/windows/src/host-lifecycle.js`, `agents/windows/START-TRAY.ps1`, `agents/windows/START-TRAY.bat`) with single-instance tray controls, loopback `checkHelperHealth`, `createHostSupervisor` graceful shutdown/restart/signals, and no-shell HKCU Run login startup (`reg.exe`), validated in `.github/workflows/windows-startup.yml`. It sits on `b9a8ad5` (PR #259, `W-013` `searchPhotos` header dimension/date/orientation filtering in `agents/windows/src/actions/file-ops.js` + Windows panel UI), `2b055e5` (PR #258, docs refresh), and `1e492b1` (PR #257, `W-012`/`W-014`).
- Required test evidence: PR #260 (`9c31cf3`) and PR #259 (`9c42d22`) each passed `agent-windows`, `chromium-smoke`, `secret-scan`, `test`, `test-runtime (22)`, `test-runtime (24)`, and `windows-startup`.
- Local verification on 2026-12-17: `npm.cmd test` **574/574**; PowerShell syntax check passes for `scripts/start-oracle.ps1` and `agents/windows/START-TRAY.ps1`; `npm.cmd run sw:cache:check` passes with `oracle-aff3a6763d99`; `npm.cmd run pwa:check` 17/17; PDF.js 4.10.38, JSZip 3.10.1, and Tesseract OCR vendor checks remain green on `main` (`8548b97`).
- Owner device check: CI parses `START-TRAY.ps1` and tests HKCU commands/supervision, but does not interact with the live Windows Forms system-tray GUI popup, microphone quality, or external provider credentials on the owner's physical laptop.
- Outstanding: 3 open PRs (#254 docs PR `automation/portable-agent-ownership`, #245 `tesseract.js-core`, #246 `tesseract.js` 7.0.0 failing tests). Closed-unmerged branches await owner approval of inventory before deletion. No `LICENSE` file. Rotate the local Windows helper pairing token.
- Previous recorded last-good: `1e492b127a256b7be8a148b34baa609a5dda64a0`.
