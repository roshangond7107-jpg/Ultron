# Developer handover — ORACLE / ULTRON

**Snapshot date:** 2026-12-31
**Repository:** `roshangond7107-jpg/Ultron`
**Branch:** `main`
**Verified commit:** `55681f5` (PR #300 loopback-only local Ollama adapter, on top of PR #299 B-009 error guidance + changelog fix, PR #298 W-037 opt-in encrypted backup, PR #297 flagship UI v2, PR #296 UI workspace polish, PR #295 W-003..W-006 & W-018 wiring)
**App version:** `0.8.0`

This is the short, current handover. The dated sections in [`HANDOFF.md`](HANDOFF.md) are a historical log; when they disagree with this file, this file and the top of [`STATUS.md`](STATUS.md) win.

## 1. Verified state

Local verification on 2026-12-19:

| Check | Result |
|---|---|
| `npm.cmd test` | **620 passed, 0 failed** |
| `npm.cmd run sw:cache:check` | **pass** — `oracle-d1bdef687fe5` |
| `npm.cmd run pwa:check` | **17/17 pass** |
| PowerShell/C# checks (`START-TRAY.ps1`, UIA, CoreAudio, Win32Context) | **pass** |
| `npm.cmd run vendor:pdfjs:check` | **pass** — PDF.js 4.10.38 |
| `npm.cmd run vendor:jszip:check` | **pass** — JSZip 3.10.1 |
| `npm.cmd run vendor:ocr:check` | **pass** — Tesseract.js 6.0.1 + eng/hin traineddata |

GitHub evidence on the current main:

- `35292f7` (PR #280, Jarvis holographic HUD default skin with persisted classic fallback), `16035aa` (PR #279, W-031 proactive scheduler), `22c38a4` (PR #278 cinematic neural core), `8826470` (PR #275, Project ORACLE Spatial Living Intelligence UI redesign), `45d931f` (PR #273, `W-034`/`W-035`/`W-038` local intent router, scheduler & offline capability matrix), `dca02c8` (PR #271, `W-029`/`W-030`/`W-036` autonomy profiles & 6-sensor indicators), `e18931c` (PR #270, `W-025`/`W-026` personal & adaptive preference memory), `d7f676e` (PR #266, `W-016` local OCR/screen context & vision disclosure), `63010ce` (PR #265), `22afb29` (PR #264), `ac661c6` (PR #263), `08f57bd` (PR #262), `8548b97` (PR #260), and `b9a8ad5` (PR #259): all passed required CI workflows (`agent-windows` where triggered, `chromium-smoke`, `secret-scan`, `test`, `test-runtime (22)`, `test-runtime (24)`, and `windows-startup`).
- `1e492b1` (PR #257), `bd799e0` (PR #256), `61d428e` (PR #255), `681e1be` (PR #253), & `1fa2451` (PR #251): passed all required CI workflows cleanly.

`main` now defaults to the Jarvis holographic HUD (`src/ui/jarvis-hud.css`); the header theme toggle persists `oracle-ui-theme` and `classic` restores the previous look. ORACLE/ULTRON identities and bilingual voice are unchanged.

What is **not** verified: the owner's physical Windows laptop (interactive WinForms tray GUI, live WinRT OCR, physical CoreAudio device, & HKCU Run login test), Android hardware, microphone/voice quality, real provider credentials, and provider bills. CI is not a substitute for those checks.

## 2. Read these first

1. [`AGENTS.md`](../AGENTS.md) — repository rules, approval gates, reporting format.
2. [`docs/ORACLE-MASTER-ROADMAP.md`](ORACLE-MASTER-ROADMAP.md) — long-range product direction, 200 milestones, cross-AI protocol. It is direction, not current fact.
3. [`docs/LAST-GOOD.md`](LAST-GOOD.md) — the commit that may be treated as known-good.
4. [`docs/STATUS.md`](STATUS.md) — feature inventory and current integration notes.
5. [`docs/BACKLOG.md`](BACKLOG.md) — task wording, but it is dated 2026-12-04 and is behind main.
6. [`docs/API-CONTRACT.md`](API-CONTRACT.md) — current local server routes.
7. [`docs/BRANCH-CLEANUP-INVENTORY.md`](BRANCH-CLEANUP-INVENTORY.md) — branch cleanup still needs owner approval.
8. [`docs/HANDOFF.md`](HANDOFF.md) — historical task log and prior evidence.

## 3. Run it on Windows

PowerShell may block `npm.ps1` under the default execution policy. Use `npm.cmd`:

```powershell
npm.cmd ci              # tracked lockfile; postinstall regenerates vendor/pdfjs and vendor/jszip
npm.cmd test
npm.cmd run sw:cache:check
npm.cmd run pwa:check
npm.cmd start           # http://127.0.0.1:3000
```

Or use `SETUP-ORACLE.bat` once and then `START-ORACLE.bat`. Node.js 22 or 24 is the CI baseline; a local Node 26 run also passed the suite. `package-lock.json` is tracked; after intentional dependency changes run `npm.cmd install` and commit the updated lockfile.

## 4. Architecture map

| Path | Responsibility |
|---|---|
| `index.html` | App shell and panel markup |
| `src/app/` | Chat commands, voice session, reply language, speech output, wiring |
| `src/runtime/` | `boot.js`, runtime publication (`window.ULTRON`), diagnostics |
| `src/ai/` | Provider router, consent, identity profiles, prompt building |
| `src/study/` | Study Hub, document store, PDF/DOCX/PPTX/XLSX/TXT readers, citations, knowledge retrieval |
| `src/ui/` | Dashboard, Study Hub panel, approval centre, Windows panel, ORACLE 3.0 CSS |
| `src/security/` | Permission contract, aliases, sensitive-action blocks |
| `src/agents/` | Task manager, orchestrator, task journal, event sink |
| `server/` | Same-origin AI gateway, audit log, task events, static allow-list |
| `agents/windows/` | Optional local Windows helper (separate process, pairing token) |
| `scripts/` | Vendor asset generation, service-worker fingerprint, PWA readiness checks |
| `tests/` | Node behavior tests; `tests/e2e/smoke.mjs` is the Chromium smoke |
| `docs/` | Status, handover, roadmap, API contract, reader/security notes |

The app is static and local-first. The server is optional for AI chat and is loopback-only. External AI providers are disabled until server credentials exist and the browser explicitly opts in to the exact provider/model.

## 5. Merged feature scope

Currently in `main`:

- ORACLE/ULTRON identities, mode switching, approval centre, scoped permission decision log (`action`, `scope`, `decision`, `timestamp`) with two-step confirmed clear-all, emergency lock, and per-command permissions.
- Bilingual English/Hindi/Hinglish voice commands and replies, wake phrase, barge-in, command review, per-mode voices.
- Optional AI gateway with OpenAI-compatible, Anthropic, Gemini and Grok adapters, task routing, per-provider model-bound consent. No live provider call has been validated.
- PWA shell, offline mode, content-fingerprinted service-worker cache, explicit update-available banner (`ORACLE_SKIP_WAITING`), Pages deployment and Lighthouse workflow.
- Study Hub with tasks, notes, timetable (manual + CSV import), reminders with snooze/repeat & quiet hours (`B-044`), exams & countdown planner, flashcards/SM-2, mistakes, quizzes, sessions, focus timer, study streaks, analytics CSV export, non-destructive DOCX/XLSX/printable PDF report export (`B-065`), and `v2` backups with v1/unversioned migration, pre-restore safety snapshot, and transactional rollback.
- Local readers for PDF (text extraction, progress, cancellation, citations, bookmarks), DOCX/PPTX text, multi-sheet XLSX, CSV/TSV, TXT/Markdown, local bilingual Tesseract OCR (English & Hindi for images <=10 MB and scanned PDF pages <=1.5x / 8 MP with heuristic quality indicator), and read-only approved folder search/revocation (`B-062`/`B-063`).
- Local document study aids: extractive five-sentence summary, explain-selection (key terms, definition sentences, related sentences) with page labels, selection-to-flashcard creation with provenance, section-by-section document comparison, and local document/selection read-aloud with speed control (`0.85x`-`1.5x`) and pause/resume/stop, computed entirely on-device with no AI model.
- Local knowledge search (BM25 lexical plus optional embeddings), source/truth-state schema, Neural Universe knowledge graph (`src/ui/shell/neural-universe.js`), and live Tasks dashboard (`src/ui/shell/task-dashboard.js`, `B-006`/`B-007`).
- Task journal (`src/agents/task-journal.js`), bounded retries & result verification (`src/agents/agent-orchestrator.js`), idempotent queueing (`src/agents/task-manager.js`), and restart-recovery reporting (`src/agents/task-recovery.js`, `W-027`/`W-028`); active task execution drives the Living Intelligence Core state cleanly.
- Optional Windows helper bridge (`agents/windows/`) with native tray/login startup & lifecycle supervisor (`W-002`, `agents/windows/src/host-lifecycle.js`, `agents/windows/START-TRAY.ps1`), global `Ctrl+Alt+O` hotkey & tray wake fallback (`W-008`), typed capability broker & scope revocation (`W-009`), window discovery/focus/graceful close (`W-010`), validated UI Automation & controlled keyboard/mouse input (`W-011`), allow-listed app launch, approved file search (`W-012`), local photo/gallery search (`W-013`), previewable/reversible copy/move/rename/undo ops (`W-014`), screenshot/clipboard controls (`W-015`), local WinRT OCR/screen context with online vision disclosure (`W-016`), and notifications/CoreAudio/user settings (`W-017`); pairing is manual and session-only.
- ORACLE 3.0 conversation workspace CSS (PR #216) on top of UI 2.0 (PR #215) and the premium command-surface pass (PR #213).
- Reproducible install: tracked `package-lock.json`, `npm ci` in all workflows, patched `@xmldom/xmldom@0.8.15`, and a regression test that fails if CI bypasses the lockfile (PR #219).

## 6. Open pull requests

Snapshot on 2026-12-17: **3 open PRs** (`#254` `automation/portable-agent-ownership`, `#245` `tesseract.js-core` 6.1.2, `#246` `tesseract.js` 7.0.0 with failing tests). Approved merged refs `b/B-100-service-worker-cache-automation` and `phase-4-9/mega-build` from [`BRANCH-CLEANUP-INVENTORY.md`](BRANCH-CLEANUP-INVENTORY.md) were deleted; remaining closed-unmerged branches await a fresh inventory audit.

The audit that drove the closures is [`PR-TRIAGE-2026-12-06.md`](PR-TRIAGE-2026-12-06.md). In short: 76 of the former 80 were the 2026-12-03 `b/...` stacked chain rooted at PR #54, with cumulative diffs up to `+3735/-932`; merging any would have imported the whole chain.

PR policy:

1. Audit any new candidate against current `main` before touching it.
2. Close superseded PRs with a one-line note; do not delete branches until the owner approves the branch inventory.
3. For missing features (OCR, read-aloud, update prompt, changelog), write a fresh clean-mainline branch instead of reopening the old stack.
4. Never merge a draft, conflicting or failing PR.

## 7. Known gaps and risks

- **Not implemented:** durable background task queue with restart recovery, account pairing/sync, Android companion, wearables, live external provider validation, per-install gateway token (`A-006`), local storage encryption at rest (`A-009`). Document summary/explain is local and extractive; it does not paraphrase or answer questions.
- **CI hardening:** every workflow action is pinned to a full commit SHA with a `# vX.Y.Z` comment, enforced by `tests/ci-action-pinning.test.mjs`. The unit matrix runs Node 22 and 24. Remaining follow-up: enable Dependabot (or a scheduled job) to refresh pinned action SHAs, because pins do not update themselves.
- **Security follow-up:** the owner must delete any old local `agents/windows/pairing-token` and restart the helper to generate a fresh token. Repository CI cannot do this.
- **Branch cleanup:** 1 open PR (#23, decision pending) and many stale branches; branch deletion still requires explicit owner approval under `AGENTS.md`.
- **Docs drift:** `BACKLOG.md` and much of `HANDOFF.md` predate the reader/knowledge/UI merges. Treat them as history unless refreshed.
- **License:** no `LICENSE` file; the owner has not chosen one.

## 8. Next three tasks

1. **Personal/preference memory & autonomy profiles (`W-025`, `W-026`, `W-029`, `W-030`, `W-036`).** Inspectable/editable/exportable personal & preference memory, autonomy profile controls, and per-sensor permission indicators.
2. **Auth/encryption decisions (`A-006`, `A-009`).** Owner approval before enabling a per-install API token on the local gateway or local storage encryption at rest.
3. **Offline local wake-word / speech runtime (`W-003`–`W-006`) & browser/web research (`W-018`–`W-020`).** Always-on wake detection when the browser is closed and local multi-source research workflows.

## 9. Decisions needed from the owner

- Approve the branch-deletion inventory. The PR close list was already approved and executed on 2026-12-06 (79 closed, #23 held).
- Choose the next reader feature: local OCR vs. read-aloud. Summary/explain is now delivered.
- Provide provider credentials only if live AI validation is required; paid API use needs explicit approval.
- Rotate the local Windows helper pairing token.
- Choose a license if the repository is to grant reuse rights.

## 10. Working agreement

- One short branch per task: `agent/<task-id>-name`; delete it after merge.
- Behavior tests, not source-presence checks; name the file path and test in the completion evidence.
- Update `docs/LAST-GOOD.md` before a merge and `docs/HANDOFF.md` after a task; keep `docs/STATUS.md` and the README accurate to `main`.
- No force-push. Do not merge draft, conflicting or failing PRs. Stop after two failed fix attempts and ask.
- Keep sensitive actions behind preview and explicit confirmation. Preserve Study Hub and user data; never delete or migrate user data without an export backup.
- Push after every task. If ending a session, leave a `RESUME HERE` note at the top of `docs/HANDOFF.md`.
