# Last known-good main commit

- Commit: `7abd81227f64b07ca7e567caac5369381b5c05d0` (PR #294 squash-merge into `main`; verified PR head `520a892`)
- Date: 2026-12-31
- Branch: `main`
- Scope: PR #294 (`feat(ui): remove classic theme, fix Compact HUD menu toggle, and send no-cache headers`), on top of `aee787e` (PR #293 full-bleed ChatGPT-class workspace), `f35f41d` (PR #292), and `99f2948` (PR #291). Removes the legacy `classic` skin and `#themeToggle` completely (auto-clearing old `oracle-ui-theme=classic` preferences), keeps the `☰` Menu button visible and smoothly expandable inside `Compact HUD`, swaps the right-dock slot to `Quick Palette`, and sends `Cache-Control: no-cache` on local static assets.
- Required test evidence: PR #294 passed all 6 CI checks (`chromium-smoke`, `secret-scan`, `test`, `test-runtime (22)`, `test-runtime (24)`, `windows-startup`).
- Local verification on 2026-12-31: `npm.cmd test` **661/661**; `npm.cmd run sw:cache:check` passes with `oracle-0599def9e376`; `npm.cmd run pwa:check` **17/17**; live Chromium verification on `1280x800` passed with 0 console/network errors.
- Owner device check: CI parses `START-TRAY.ps1` and tests Windows action dispatchers/validation with controlled test doubles, but does not exercise interactive WinForms tray popups, live WinRT OCR, physical CoreAudio endpoints, live microphone capture, or external provider credentials on the owner's physical laptop (`docs/agent-windows/manual-checklist.md`).
- Outstanding: 3 older own open docs PRs (#272 `docs: add private phone access guide for ULTRON`, #269 `Document Ollama as fully local model`, #254 `automation/portable-agent-ownership`) plus 3 Dependabot PRs (#282, #246, #245). Closed-unmerged branches await owner approval of inventory before deletion. No `LICENSE` file. Rotate the local Windows helper pairing token.
- Previous recorded last-good: `aee787e2ef11f111901ae368b77f6dd61c4ec991` (PR #293, 2026-12-31; local baseline `npm.cmd test` 661/661, `oracle-15410cfaf986`, PWA 17/17), before that `f35f41db0decc0d4d06d2215942b349be0efe061` (PR #292).
