# Last known-good main commit

- Commit: `882647031a56a78efc410644a4659e145c0aa75e`
- Date: 2026-12-18
- Branch: `main`
- Scope: PR #275 (`feat(ui): complete Project ORACLE Spatial Living Intelligence redesign`), sitting on `45d931f` (PR #273, `W-034`/`W-035`/`W-038` local intent router, priority resource scheduler & offline capability matrix), `dca02c8` (PR #271, `W-029`/`W-030`/`W-036` autonomy profiles, standing permissions & 6-sensor indicators), `e18931c` (PR #270, `W-025`/`W-026` personal & adaptive preference memory), `0d2960d` (PR #268, docs refresh to `d7f676e`), and `d7f676e` (PR #266, `W-016` local OCR screen context).
- Required test evidence: PRs #270, #271, #273, and #275 each passed `chromium-smoke`, `secret-scan`, `test`, `test-runtime (22)`, `test-runtime (24)`, and `windows-startup` (and `agent-windows` where Windows helper files changed).
- Local verification on 2026-12-18: `npm.cmd test` **610/610**; `npm.cmd run sw:cache:check` passes with `oracle-f71cce3dcdcc`; `npm.cmd run pwa:check` 17/17; PDF.js 4.10.38, JSZip 3.10.1, and Tesseract OCR vendor checks remain green.
- Owner device check: CI parses `START-TRAY.ps1` and tests Windows action dispatchers/validation with controlled test doubles, but does not exercise interactive WinForms tray popups, live WinRT OCR, physical CoreAudio endpoints, live microphone capture, or external provider credentials on the owner's physical laptop.
- Outstanding: 6 open PRs (#274 `fix(ui): polish study document insights and compare layout`, #272 `docs: add private phone access guide for ULTRON`, #269 `Document Ollama as fully local model`, #254 docs PR `automation/portable-agent-ownership`, #245 `tesseract.js-core`, #246 `tesseract.js` 7.0.0 failing tests). Closed-unmerged branches await owner approval of inventory before deletion. No `LICENSE` file. Rotate the local Windows helper pairing token.
- Previous recorded last-good: `d7f676eda12ca754b6c4730ba76554898f6cbacc`.
