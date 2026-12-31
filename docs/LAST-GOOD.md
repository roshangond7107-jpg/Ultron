# Last known-good main commit

- Commit: `df03118` (PR #310 wake-word aliases, adaptive VAD noise floor & optional Ollama; PR #309 `ee6c5dd` 60s/65s AI timeout & narrow sidebar offset; PR #308 `95bb3ac` ChatGPT/Gemini-style multi-thread chat history; PR #307 `2036752` loopback offline gateway allowance; PR #306 `35d4cce` CLI `.env` auto-loader; PR #305 `ec1daa8` B-064 semantic-search eval & BACKLOG v1.7). Next candidate: `agent/voice-commands-and-docs-sync`.
- Previous: `75f26cd` (PR #303 backlog reconciliation + PR #304 `4a550e5` B-079/B-080 routine builder & study templates).
- Earlier: `117e4c3fe4833697da946624ff4b408a7cbb930d` (PR #295 squash-merge into `main`)
- Date: 2026-12-31
- Branch: `main`
- Scope: PR #295 (`feat(windows): wire W-003..W-006 local voice and W-018 browser session end-to-end`), on top of `7abd812` (PR #294), `aee787e` (PR #293), `f35f41d` (PR #292), and `99f2948` (PR #291). Wires `W-003`–`W-006` local voice pipeline and `W-018` safe browser-session launcher end-to-end across capability broker, dispatcher, adapter, approval policy, client, and Live Systems UI.
- Required test evidence: PR #295 passed required CI checks; local verification on 2026-12-31 passed `npm.cmd test` **664/664** (665/665 on `agent/ui-workspace-polish`), `npm.cmd run sw:cache:check` (`oracle-a2ef5174e8c8` on `main`, `oracle-22fb04a5c386` on `agent/ui-workspace-polish`), and `npm.cmd run pwa:check` **17/17**.
- Owner device check: CI parses `START-TRAY.ps1` and tests Windows action dispatchers/validation with controlled test doubles, but does not exercise interactive WinForms tray popups, live WinRT OCR, physical CoreAudio endpoints, live microphone capture, or external provider credentials on the owner's physical laptop (`docs/agent-windows/manual-checklist.md`).
- Outstanding: 3 older own open docs PRs (#272 `docs: add private phone access guide for ULTRON`, #269 `Document Ollama as fully local model`, #254 `automation/portable-agent-ownership`) plus 3 Dependabot PRs (#282, #246, #245). Closed-unmerged branches await owner approval of inventory before deletion. No `LICENSE` file. Rotate the local Windows helper pairing token.
- Previous recorded last-good: `7abd81227f64b07ca7e567caac5369381b5c05d0` (PR #294, 2026-12-31; local baseline `npm.cmd test` 661/661, `oracle-0599def9e376`, PWA 17/17), before that `aee787e2ef11f111901ae368b77f6dd61c4ec991` (PR #293).
