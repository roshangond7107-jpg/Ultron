# Last known-good main commit

- Commit: `f35f41db0decc0d4d06d2215942b349be0efe061` (PR #292 squash-merge into `main`; verified PR head `8cd211ee12e6a1c06104ab2e14a324d7f955d2cf`)
- Date: 2026-12-31
- Branch: `main`
- Scope: PR #292 (`feat(windows): W-003..W-006 local voice pipeline, W-018 browser session, W-039 rollback planner, W-040 checklist`), merged cleanly on top of `99f2948` (PR #291 flagship Home/Chat UI + `src/ai/local-assistant-reply.js`). ORACLE/ULTRON dual identities, bilingual voice, Study Hub, and all user-data behavior remain intact.
- Required test evidence: PR #292 passed all 7 CI checks (`agent-windows`, `chromium-smoke`, `secret-scan`, `test`, `test-runtime (22)`, `test-runtime (24)`, `windows-startup`).
- Local verification on 2026-12-31: `npm.cmd test` **660/660**; `npm.cmd run sw:cache:check` passes with `oracle-9131e25251e5`; `npm.cmd run pwa:check` **17/17**; live Chromium verification on `1280x800` passed with 0 console/network errors.
- Owner device check: CI parses `START-TRAY.ps1` and tests Windows action dispatchers/validation with controlled test doubles, but does not exercise interactive WinForms tray popups, live WinRT OCR, physical CoreAudio endpoints, live microphone capture, or external provider credentials on the owner's physical laptop (`docs/agent-windows/manual-checklist.md`).
- Outstanding: 3 older own open docs PRs (#272 `docs: add private phone access guide for ULTRON`, #269 `Document Ollama as fully local model`, #254 `automation/portable-agent-ownership`) plus 3 Dependabot PRs (#282, #246, #245). Closed-unmerged branches await owner approval of inventory before deletion. No `LICENSE` file. Rotate the local Windows helper pairing token.
- Previous recorded last-good: `99f2948d0264233fdaf5ff1b0f19c5a4f8cc2374` (PR #291, 2026-12-31; local baseline `npm.cmd test` 650/650, `oracle-9131e25251e5`, PWA 17/17), before that `35292f790ac3c3630ab930b36a1d7345299d7213` (PR #280).
