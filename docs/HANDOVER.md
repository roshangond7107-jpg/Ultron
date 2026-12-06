# Developer handover — ORACLE / ULTRON

**Snapshot date:** 2026-12-06
**Repository:** `roshangond7107-jpg/Ultron`
**Branch:** `main`
**Verified commit:** `93604a9...` ("feat(security): add bounded API rate limiting and threat model (A-007, A-014)", PR #241)
**Baseline app checkpoint:** `244fe68f...` ("Deliver ORACLE 3.0 conversation workspace", PR #216)
**App version:** `0.8.0`

This is the short, current handover. The dated sections in [`HANDOFF.md`](HANDOFF.md) are a historical log; when they disagree with this file, this file and the top of [`STATUS.md`](STATUS.md) win.

## 1. Verified state

Local verification on 2026-12-06:

| Check | Result |
|---|---|
| `npm.cmd ci --no-audit --no-fund` | **pass** — clean install, 17 packages, postinstall regenerates vendor assets |
| `npm.cmd test` | **540 passed, 0 failed** |
| `npm.cmd run sw:cache:check` | **pass** — `oracle-6064f105d11e` |
| `npm.cmd run pwa:check` | **17/17 pass** |
| `npm.cmd run vendor:pdfjs:check` | **pass** — PDF.js 4.10.38 |
| `npm.cmd run vendor:jszip:check` | **pass** — JSZip 3.10.1 |
| `npm.cmd run vendor:ocr:check` | **pass** — Tesseract.js 6.0.1 + eng/hin traineddata |
| `npm.cmd audit` | **0 vulnerabilities** |

GitHub evidence on the current main:

- `f596bd5`: ULTRON checks run `47618936796`, Pages deploy `47618936772` (including the Lighthouse audit) and Pages build `47618936017` passed (PR #223, local document summary/explain).
- `b311764`: ULTRON checks `47615474328`, Pages deploy `47615474366` (including Lighthouse) and Pages build `47615473914` passed (PR #222, docs triage).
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

- ORACLE/ULTRON identities, mode switching, approval centre, scoped permission decision log (`action`, `scope`, `decision`, `timestamp`) with two-step confirmed clear-all, emergency lock, and per-command permissions.
- Bilingual English/Hindi/Hinglish voice commands and replies, wake phrase, barge-in, command review, per-mode voices.
- Optional AI gateway with OpenAI-compatible, Anthropic, Gemini and Grok adapters, task routing, per-provider model-bound consent. No live provider call has been validated.
- PWA shell, offline mode, content-fingerprinted service-worker cache, explicit update-available banner (`ORACLE_SKIP_WAITING`), Pages deployment and Lighthouse workflow.
- Study Hub with tasks, notes, timetable, reminders, exams, flashcards/SM-2, mistakes, quizzes, sessions, planning, analytics and backups.
- Local readers for PDF (text extraction, progress, cancellation, citations, bookmarks), DOCX/PPTX text, multi-sheet XLSX, CSV/TSV, TXT/Markdown, local bilingual Tesseract OCR (English & Hindi for images <=10 MB and scanned PDF pages <=1.5x / 8 MP with heuristic quality indicator), and read-only approved folder search/revocation (`B-062`/`B-063`).
- Local document study aids: extractive five-sentence summary, explain-selection (key terms, definition sentences, related sentences) with page labels, selection-to-flashcard creation with provenance, section-by-section document comparison, and local document/selection read-aloud with speed control (`0.85x`-`1.5x`) and pause/resume/stop, computed entirely on-device with no AI model.
- Local knowledge search (BM25 lexical plus optional embeddings), source/truth-state schema, and a knowledge dashboard integration.
- Task journal and bounded progress events; the task orchestrator is still synchronous and approval-gated.
- Optional Windows helper bridge and Windows 11 launcher; pairing is manual and session-only.
- ORACLE 3.0 conversation workspace CSS (PR #216) on top of UI 2.0 (PR #215) and the premium command-surface pass (PR #213).
- Reproducible install: tracked `package-lock.json`, `npm ci` in all workflows, patched `@xmldom/xmldom@0.8.15`, and a regression test that fails if CI bypasses the lockfile (PR #219).

## 6. Open pull requests

Snapshot on 2026-12-06: **0 open PRs**. Approved merged refs `b/B-100-service-worker-cache-automation` and `phase-4-9/mega-build` from [`BRANCH-CLEANUP-INVENTORY.md`](BRANCH-CLEANUP-INVENTORY.md) were deleted; remaining closed-unmerged branches await a fresh inventory audit.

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

1. **Auth/encryption decisions (`A-006`, `A-009`).** Review whether to enable a per-install API token on the local gateway and local storage encryption at rest.
2. **Study Hub polish (`B-033`, `B-034`, `B-045`).** Study overview, exam planner auto-scheduling, and versioned backup migration tests.
3. **Orchestrator & providers (`A-032`–`A-035`, `A-056`–`A-068`).** Multi-step async orchestrator and provider validation (live API use requires owner keys/approval).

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
