# Developer handover — ORACLE / ULTRON

**Snapshot date:** 2026-12-06
**Repository:** `roshangond7107-jpg/Ultron`
**Branch:** `main`
**Verified commit:** `9689465...` ("ci: pin actions to commit SHAs and test Node 22/24", PR #221)
**Baseline app checkpoint:** `244fe68f...` ("Deliver ORACLE 3.0 conversation workspace", PR #216)
**App version:** `0.8.0`

This is the short, current handover. The dated sections in [`HANDOFF.md`](HANDOFF.md) are a historical log; when they disagree with this file, this file and the top of [`STATUS.md`](STATUS.md) win.

## 1. Verified state

Local verification on 2026-12-06:

| Check | Result |
|---|---|
| `npm.cmd ci --no-audit --no-fund` | **pass** — clean install, 17 packages, postinstall regenerates vendor assets |
| `npm.cmd test` | **494 passed, 0 failed** |
| `npm.cmd run sw:cache:check` | **pass** — `oracle-1b76dd009e85` |
| `npm.cmd run pwa:check` | **17/17 pass** |
| `npm.cmd run vendor:pdfjs:check` | **pass** — PDF.js 4.10.38 |
| `npm.cmd run vendor:jszip:check` | **pass** — JSZip 3.10.1 |
| `npm.cmd audit` | **0 vulnerabilities** |

GitHub evidence on the current main:

- `9689465`: ULTRON checks run `47614970557`, Pages deploy `47614970596` (including the Lighthouse audit) and Pages build `47614969838` passed using the new SHA-pinned actions.
- `a5177ed`: ULTRON checks run `47614214754`, Pages deploy `47614214828` and Pages build `47614214342` passed.
- PR #221 head `8e3325b`: ULTRON checks `47614875676` (Node 22/24 + `test` + secret scan), Browser smoke `47614875725`, Windows startup `47614875735` and Windows helper `47614875695` passed.
- PR #219 head `9bebb14`: ULTRON checks `47614113667` and Browser smoke `47614113649` passed.
- PR #218 (`7cdaf9c`, roadmap docs) and PR #217 (`04eb907`, handover docs) also passed ULTRON checks and Pages deployments.

What is **not** verified: the owner's physical Windows laptop, Android hardware, microphone/voice quality, real provider credentials, and provider bills. CI is not a substitute for those checks.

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

- ORACLE/ULTRON identities, mode switching, approval centre, emergency lock and per-command permissions.
- Bilingual English/Hindi/Hinglish voice commands and replies, wake phrase, barge-in, command review, per-mode voices.
- Optional AI gateway with OpenAI-compatible, Anthropic, Gemini and Grok adapters, task routing, per-provider model-bound consent. No live provider call has been validated.
- PWA shell, offline mode, content-fingerprinted service-worker cache, Pages deployment and Lighthouse workflow.
- Study Hub with tasks, notes, timetable, reminders, exams, flashcards/SM-2, mistakes, quizzes, sessions, planning, analytics and backups.
- Local readers for PDF (text extraction, progress, cancellation, citations, bookmarks), DOCX/PPTX text, multi-sheet XLSX, CSV/TSV and TXT/Markdown. No OCR.
- Local knowledge search (BM25 lexical plus optional embeddings), source/truth-state schema, and a knowledge dashboard integration.
- Task journal and bounded progress events; the task orchestrator is still synchronous and approval-gated.
- Optional Windows helper bridge and Windows 11 launcher; pairing is manual and session-only.
- ORACLE 3.0 conversation workspace CSS (PR #216) on top of UI 2.0 (PR #215) and the premium command-surface pass (PR #213).
- Reproducible install: tracked `package-lock.json`, `npm ci` in all workflows, patched `@xmldom/xmldom@0.8.15`, and a regression test that fails if CI bypasses the lockfile (PR #219).

## 6. Open pull requests — do not merge the old stack wholesale

Snapshot on 2026-12-06: **80 open PRs** — 52 draft, 28 ready. GitHub reports mergeability lazily, so the API may show `UNKNOWN`; re-check a specific PR before acting.

The full audit is in [`PR-TRIAGE-2026-12-06.md`](PR-TRIAGE-2026-12-06.md). In short: **76 of 80 are the 2026-12-03 `b/...` stacked chain** rooted at PR #54. Twenty-nine of them target `main` and carry the whole accumulated chain (`+1392/-914` up to `+3735/-932`); the other 47 target another `b/...` branch, so "mergeable" only means clean against their parent. Do not merge any of them.

The four current-main PRs and the visibly useful stack heads are assessed individually:

| PR | State | Triage result |
|---|---|---|
| #214 | draft | Premature: gates for an unimplemented Android companion. Hold or close. |
| #212 | draft | Real missing feature, but built on the retired PDF UI/cache layout. Rebuild fresh if wanted. |
| #189 | ready | Duplicate: CSV/XLSX export already ships in `study-hub-panel.js` + `spreadsheet-export.js`. Close. |
| #142 | ready | OpenCode workflow docs conflict with the roadmap constitution. Likely close. |
| #19 | draft | Obsolete plan against the pre-ORACLE-3.0 `index.html`. Close. |
| #128 | draft | Changelog automation is genuinely absent, but the workflow needs rebasing and SHA pins first. |
| #129 | draft | Obsolete handoff request. Close. |
| #132 | draft | Patches the retired `premium-dashboard.js` PDF UI. Idea is worth a fresh port; close as-is. |

Recommended PR policy:

1. Audit each candidate against current `main` before touching it; the detailed evidence is in [`PR-TRIAGE-2026-12-06.md`](PR-TRIAGE-2026-12-06.md).
2. Close superseded PRs with a one-line note; do not delete their branches until the owner approves the branch inventory.
3. For missing features (OCR, paragraph explainer/summary, read-aloud, update prompt, changelog), write a fresh clean-mainline branch instead of merging the old stack.
4. Never merge a draft, conflicting or failing PR.

## 7. Known gaps and risks

- **Not implemented:** local OCR for images/scanned PDFs, document summary/explain-selected-paragraph, read-aloud, durable background task queue with restart recovery, account pairing/sync, Android companion, wearables, live external provider validation.
- **CI hardening:** every workflow action is pinned to a full commit SHA with a `# vX.Y.Z` comment, enforced by `tests/ci-action-pinning.test.mjs`. The unit matrix runs Node 22 and 24. Remaining follow-up: enable Dependabot (or a scheduled job) to refresh pinned action SHAs, because pins do not update themselves.
- **Security follow-up:** the owner must delete any old local `agents/windows/pairing-token` and restart the helper to generate a fresh token. Repository CI cannot do this.
- **Branch cleanup:** 80 open PRs and many stale branches; branch deletion still requires explicit owner approval under `AGENTS.md`.
- **Docs drift:** `BACKLOG.md` and much of `HANDOFF.md` predate the reader/knowledge/UI merges. Treat them as history unless refreshed.
- **License:** no `LICENSE` file; the owner has not chosen one.

## 8. Next three tasks

1. **Get owner approval on the close list.** The audit in [`PR-TRIAGE-2026-12-06.md`](PR-TRIAGE-2026-12-06.md) recommends closing the 76-PR `b/...` stack plus superseded singles (#189, #129, #19, #212, #142, #214 if not wanted). Close with a note only after approval; do not delete branches.
2. **Automate pin refresh.** Enable Dependabot for npm and GitHub Actions (or a scheduled bump job) so SHA pins and the lockfile do not silently age; keep the workflow-install check green.
3. **Next feature, cleanly ported.** Choose either local OCR (English/Hindi, with size/page limits) or document summary/explain/read-aloud. Build on current `main`, add behavior tests, and keep the old PRs closed as superseded.

## 9. Decisions needed from the owner

- Approve the close list in [`PR-TRIAGE-2026-12-06.md`](PR-TRIAGE-2026-12-06.md) (76 `b/...` PRs plus superseded singles), and later the branch-deletion inventory.
- Choose the next feature: OCR vs. summary/explain/read-aloud.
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
