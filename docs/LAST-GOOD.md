# Last known-good main commit

- Commit: `fa8cee4562b019476900c03466c8353b0f75000d`
- Date: 2026-12-07
- Branch: `main`
- Scope: PR #248 (`W-010`) adds bounded Windows app/process/window discovery (`listWindows`), foreground focus (`focusWindow`), and confirmation-gated graceful `CloseMainWindow` (`closeWindow`) via shared PowerShell helpers (`agents/windows/src/util/powershell.js`, `agents/windows/src/actions/window-control.js`, `src/runtime/windows-agent-client.js`), sitting on `e043b2e` (PR #247, Study Hub `v2` backups, migration, pre-restore snapshot/rollback, streaks, CSV timetable import & neutralized analytics CSV export for `B-041`/`B-042`/`B-043`/`B-045`), `e730427` (PR #244, `docs/ORACLE-HUMAN-LIKE-ASSISTANT-REQUIREMENTS.md`), `98cb59e` (PR #243, Windows-native personal assistant direction in `docs/ORACLE-MASTER-ROADMAP.md` & `docs/BACKLOG.md`), and `02e59dd` (PR #242, handover refresh).
- Required test evidence: PR #248 head `79e49fb` passed `agent-windows`, `chromium-smoke`, `secret-scan`, `test`, `test-runtime (22)`, `test-runtime (24)`, and `windows-startup`. PR #247 passed `chromium-smoke`, `secret-scan`, `test`, `test-runtime (22)`, `test-runtime (24)`, and `windows-startup`.
- Local verification on 2026-12-07: `npm.cmd test` **549/549**; `npm.cmd run sw:cache:check` passes with `oracle-0b00e2e765bb`; `npm.cmd run pwa:check` 17/17; PDF.js 4.10.38, JSZip 3.10.1, and Tesseract OCR vendor checks pass; `npm audit` reports 0 vulnerabilities.
- Owner device check: CI does not prove live Windows tray/GUI foreground behavior on the owner's physical laptop, microphone quality, or external provider credentials. Those remain manual.
- Outstanding: 2 open Dependabot PRs (#245 `tesseract.js-core`, #246 `tesseract.js` 7.0.0 failing tests). Closed-unmerged branches await a fresh inventory before deletion. No `LICENSE` file. Rotate the local Windows helper pairing token.
- Previous recorded last-good: `93604a991773a617e65b3d1a0486f07301028127`.
