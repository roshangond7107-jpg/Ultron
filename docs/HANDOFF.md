# RESUME HERE — 2027-01-01 (PR #325 merged; code block copy & shortcuts modal)

- **Merged on `main` (`28aee5b`):** PR #325 (Up/Down arrow prompt history recall inside `#t` composer preserving drafts).
- **Active branch `agent/code-copy-and-shortcuts`:** Adds safe fenced code block rendering with language header and one-click `Copy code` button (`src/ui/code-blocks.js`, `tests/code-blocks.test.mjs`), plus `?` Keyboard Shortcuts cheat-sheet modal (`src/ui/shortcuts-modal.js`, `tests/shortcuts-modal.test.mjs`), styled in pure OLED B&W in `src/ui/jarvis-hud.css`, precached in `sw.js`, and syncs `docs/LAST-GOOD.md` & `docs/HANDOFF.md`.

---

# RESUME HERE — 2027-01-01 (PR #322–#324 merged; prompt history recall & docs sync)

- **Merged on `main` (`1fbb6d4`):** PR #322 (lightweight streaming reply helper), PR #323 (true ChatGPT monochrome layout overhaul: flat `52px` top bar, zero sci-fi rings, centered `760px` column, `#171717` composer, `#212121` user bubbles), and PR #324 (Regenerate `↻` button, floating `↓` scroll-to-bottom pill, `Ctrl+Shift+O`/`Esc`/`/` shortcuts).
- **Active branch `agent/prompt-history-recall`:** Adds Up/Down arrow prompt history recall (`src/ui/prompt-history.js`, `tests/prompt-history.test.mjs`) wired into `#t` composer preserving in-progress drafts, precached in `sw.js`, and syncs `docs/LAST-GOOD.md` & `docs/HANDOFF.md`.

---

# RESUME HERE — 2027-01-01 (PR #319–#321 merged; streaming reply helper & docs sync)

- **Merged on `main` (`06d21ea`):** PR #319 (Astra spatial hierarchy, generous gaps & lightweight GPU motion), PR #320 (Compact/Expand HUD toggle removed cleanly while keeping all features), and PR #321 (ChatGPT-style pin `★`, rename `✎`, and Markdown export `↓` inside `Chats` sidebar).
- **Active branch `agent/streaming-reply-and-sync`:** Adds lightweight word-by-word streaming helper (`src/ui/streaming-reply.js`, `tests/streaming-reply.test.mjs`) with `prefers-reduced-motion` bypass and clean cancellation, precached in `sw.js`, and syncs `docs/LAST-GOOD.md` & `docs/HANDOFF.md`.
- **Live local environment:** Server running at `http://127.0.0.1:3000` (standalone fast mode, Ollama optional in `.env`); local offline `whisper.cpp` v1.8.3 + `ggml-tiny.bin` verified ready under gitignored `.oracle-local/whisper/`.

---

# RESUME HERE — 2026-12-31 (PR #311–#318 merged; local Whisper verified; pure B&W ULTRON × Astra polish)

- **Merged on `main` (`886a267`):** PR #311 (stop aliases & tail-echo suppression), PR #312 (ChatGPT/Astra Live Voice Mode overlay, markdown TTS cleanup, neural voice ranking), PR #313 & #314 (safe local `whisper.cpp` runner wired into `dispatcher.js`), PR #315 (flush sidebar, voice dedupe, 32px header alignment), PR #316 (ChatGPT calm composer/prose polish), PR #317 (pure Black & White OLED `ULTRON` default identity), PR #318 (monochrome micro-polish).
- **Local laptop Whisper verified (gitignored):** `whisper.cpp` v1.8.3 (`C:\ultron\.oracle-local\whisper\Release\whisper-cli.exe`) + `ggml-tiny.bin` (`77.7 MB`) tested live (`"Hello Oracle, Open Study Hub"` in `6.1s` offline CPU); `localVoiceStatus()` reports `activeEngine: "whisper.cpp-tiny"`, `whisper.ready: true`.
- **Open PRs cleaned up:** Closed `#282`, `#246`, `#272`, `#269`, `#254`; only passing Dependabot PR `#245` remains open.
- **Active branch `agent/ultron-astra-motion-polish`:** Adds lightweight GPU-composited Astra entrance animations (`astraFadeUp`, `astraSlideInLeft`, `astraModalIn`), reduced-motion safeguards, and layered monochrome elevation polish.

---

# RESUME HERE — 2026-12-31 (PR #305–#310 merged; standalone voice upgrade & docs sync)

- **Merged on `main` (`df03118`):** PR #305 (`B-064` semantic-search eval + `BACKLOG.md` v1.7), PR #306 (symlink-safe CLI `.env` auto-loader), PR #307 (loopback `/api/*` allowed offline in `sw.js`), PR #308 (ChatGPT/Gemini-style persistent multi-thread chat history), PR #309 (`60s/65s` AI timeout + narrow-screen chat sidebar offset), and PR #310 (natural wake-word aliases, adaptive VAD noise floor, and Ollama switched back to optional/opt-in per owner request).
- **Local setup:** Standalone deterministic mode is active at `http://127.0.0.1:3000` (`AI_OLLAMA_MODEL` commented out in gitignored `.env` due to slow CPU-only inference on the owner's i3 Acer Aspire E14; optional free-tier Gemini placeholder ready in `.env`).
- **Active branch `agent/voice-commands-and-docs-sync`:** Adds natural stop phrases and clipped TTS tail-echo suppression in `src/app/voice-commands.js` + tests (`tests/voice-commands.test.mjs`), and syncs `docs/LAST-GOOD.md` & `docs/HANDOFF.md`.

---

# RESUME HERE — 2026-12-31 (PR #303 & #304 merged; B-064 semantic-search eval + A-013 audit + BACKLOG v1.7)

- **Merged on `main` (`75f26cd`):** PR #304 (`4a550e5`, `B-079` multi-step routine builder + `B-080` Morning Study & Exam Week templates, 6/6 CI green) and PR #303 (`75f26cd`, 24 verified B-tasks reconciled in BACKLOG v1.6, 5/5 CI green).
- **Active branch `agent/b064-semantic-eval-and-sync`:** Adds `B-064` local semantic-search size/speed benchmark (`scripts/benchmark-semantic-search.mjs`, `tests/semantic-search-eval.test.mjs`) and measured adoption report (`docs/SEMANTIC-SEARCH-EVAL.md`), records `A-013` `npm audit --omit=dev` (0 vulnerabilities across 30 prod deps), and syncs `B-019`, `B-064`, `B-079`, `B-080` in `docs/BACKLOG.md` v1.7.
- **Remaining unmerged/deferred:** `W-040` owner physical-laptop checklist (`docs/agent-windows/manual-checklist.md`), `B-003` (held per PR #23 rule), deferred multi-device/comms (`B-004`, `B-084`, `B-088`, `B-089`), and 6 older untouched PRs (`#282`, `#272`, `#269`, `#254`, `#246`, `#245`).

---

# RESUME HERE — 2026-12-31 (PR #302 A-006 merged; 24 verified B-tasks reconciled in BACKLOG v1.6)

- **Merged on `main` (`d2a3e82`):** PR #302 (`A-006` per-install API token manager & opt-in constant-time `/api/*` auth; 5/5 CI green; `npm.cmd test` **680/680** pass on `main`).
- **Active branch `agent/backlog-reconcile-verified`:** Reconciles 24 already-implemented and tested B-tasks (`B-002`, `B-015`, `B-017`, `B-046`–`B-061`, `B-066`–`B-070`) in `docs/BACKLOG.md` (v1.6) with exact file paths and passing test suites. Also verified `A-007` (`server/rate-limit.js`, `tests/server-rate-limit.test.mjs`) and `A-014` (`docs/THREAT-MODEL.md`) are already present on `main`.
- **Next batch:** Implement genuinely unbuilt `B-079` + `B-080` (multi-step routine builder + Morning Study / Exam Week templates with dry-run preview) and `B-019` (Task Approval Inbox UI).

---

# RESUME HERE — 2026-12-31 (PR #301 merged; 109 stale remote branches pruned; A-006 API token PR)

- **Merged on `main` (`1c3c416`):** PR #296–#301 (UI polish, flagship UI v2, W-037 opt-in encrypted backup, B-009 error guidance + changelog fix, loopback-only local Ollama adapter, W-039 `planReleaseUpdate` wiring + docs refresh).
- **Live Laptop Verification:** Confirmed live local Ollama (`v0.40.26`, `llama3.2:3b`) inference through `server/ai-provider-registry.js` on `http://127.0.0.1:11434/v1/chat/completions` with zero cloud calls.
- **Branch Cleanup (Owner Approved):** Deleted 109 verified MERGED + orphan `chore/changelog-*` remote branches in 6 batches of ≤20; all 6 open PR heads and `main` preserved.
- **Active branch `agent/a006-per-install-api-token`:** Adds `A-006` (`server/api-token.js`, `tests/server-api-token.test.mjs`) with per-install cryptographic token persistence, rotation, and opt-in constant-time `ORACLE_API_TOKEN` enforcement on `/api/*` routes.

---

# RESUME HERE — 2026-12-31 (PR #300 merged; W-039 runtime wiring & docs refresh)

- **Merged on `main` (`55681f5`):** PR #296 (UI polish), PR #297 (flagship UI v2), PR #298 (`W-037` opt-in encrypted backup), PR #299 (`B-009` error guidance + changelog orphan-branch fix), and PR #300 (loopback-only local **Ollama** provider adapter in `server/ai-provider-registry.js`, ready for owner's installed `llama3.2:3b`).
- **Active branch `agent/w039-runtime-and-docs-refresh`:** Wires `W-039` `planReleaseUpdate` into `agents/windows/src/actions/dispatcher.js`, `adapter.js`, `capability-broker.js` (`system` scope), and `approval-levels.example.json`, adds end-to-end tests in `tests/agent-windows-installer-rollback.test.mjs`, and refreshes `docs/HANDOVER.md` & `DEVELOPMENT-WORKFLOW.md` to match `main`.

---

# RESUME HERE — 2026-12-31 (PR #298 merged; B-009 error guidance & changelog branch-cleanup fix)

- **Merged on `main` (`9de5163`):** PR #296 (UI polish), PR #297 (flagship UI v2), and PR #298 (`W-037` opt-in encrypted backup & verify, 674/674 tests, CI 6/6 green). Windows V1.0 stands at **39/40** tasks merged (`W-001`–`W-039`); only owner physical laptop checklist (`W-040`) remains for V1.0.
- **Active branch `agent/w039-rollback-wiring-and-b021`:** Adds `B-009` actionable error guidance (`src/ui/error-guidance.js`, `tests/error-guidance.test.mjs`) mapped to every `A-027` code, fixes `.github/workflows/changelog.yml` so failed auto-PR attempts delete their orphan `chore/changelog-*` branch immediately, and marks `B-009`/`B-021` verified in `docs/BACKLOG.md`.

---

# RESUME HERE — 2026-12-31 (PR #297 merged; W-037 opt-in encrypted backup on `agent/w037-encrypted-backup`)

- **Merged on `main` (`36813cf`):** PR #296 (UI workspace polish) and PR #297 (flagship v2: Home pulse bar, interactive help chips, rich Memory/Diagnostics/Tasks panels). CI 6/6 green on both.
- **Active branch `agent/w037-encrypted-backup`:** W-037 delivered as opt-in only. `src/security/encrypted-backup.js` (AES-256-GCM, PBKDF2-SHA256 210k iterations, verified round trip) and Memory-panel "Encrypted export" / read-only "Verify backup file" (`src/ui/encrypted-backup-panel.js`). Excludes keys matching token/secret/password/api key/pairing. Local: `npm.cmd test` **674/674**, `sw:cache:check` `oracle-6f31d323fa00`, `pwa:check` 17/17.
- **Owner decisions still pending (not done by design):** automatic at-rest encryption of live storage (`A-009`), per-install API token (`A-006`), one-click restore from an encrypted backup, branch-deletion inventory approval, open docs/Dependabot PRs, license choice, physical laptop checklist (`W-040`).

---

# RESUME HERE — 2026-12-31 (PR #295 merged; ORACLE / ULTRON UI workspace polish)

- **Merged on `main` (`117e4c3`):** **PR #291** (`99f2948`), **PR #292** (`f35f41d`), **PR #293** (`aee787e`), **PR #294** (`7abd812`), and **PR #295** (`117e4c3`, `W-003`–`W-006` local voice & `W-018` browser session wired end-to-end). Verified `docs/LAST-GOOD.md` updated to `117e4c3fe4833697da946624ff4b408a7cbb930d`.
- **Active branch `agent/ui-workspace-polish`:** Fixes `<select>` 2-line dropdown arrow wrapping across Study Hub, Universe, and Settings (`display: inline-flex`), converts the 3-row workspace drawer tab wall into a single-row scrollable pill bar with frosted backdrop scrim and full-bleed `100vw` mobile sheet, upgrades Study Hub KPIs to a balanced 2×2 grid, moves `Details ▾` telemetry badges into a clean secondary ribbon below the 50px top bar with zero overflow, replaces the `⚡` emoji with monochrome `⟡` and resets rail active state to `Core` when closing panels/returning Home, adds structured section badges for `help` replies + dynamic contextual follow-up chips + top scroll fade, and aligns ULTRON voice orb & mobile `>_` prompt to pure crimson.
- **Verification:** `npm.cmd test` **665/665** pass, `npm.cmd run sw:cache:check` `oracle-22fb04a5c386` pass, `npm.cmd run pwa:check` **17/17** pass, and live Chromium verification across `1280×800` and `390×844` passed 10/10 visual checks.
- **Untouched (owner decision required per `AGENTS.md`):** `W-037` / `A-009` encryption at rest, `A-006` per-install gateway token, branch-deletion inventory (243 remote non-main branches), older open docs PRs (#272, #269, #254) and Dependabot PRs (#282, #246, #245), local Windows helper token rotation, license choice, physical laptop acceptance checklist (`W-040`).
- **Next action:** Wait for CI checks green on `agent/ui-workspace-polish` PR, squash-merge into `main`, then proceed with repository cleanup or `W-037`/`A-006` per owner direction.

---

# RESUME HERE — 2026-12-31 (PR #294 merged; W-003..W-006 & W-018 end-to-end integration)

- **Merged on `main` (`7abd812`):** **PR #291** (`99f2948`), **PR #292** (`f35f41d`), **PR #293** (`aee787e`), and **PR #294** (`7abd812`, classic theme removed + Compact HUD `☰` Menu fix + `Cache-Control: no-cache`). Verified `docs/LAST-GOOD.md` updated to `7abd81227f64b07ca7e567caac5369381b5c05d0`.
- **Active branch `agent/w-voice-browser-integration`:** Wires `W-003`–`W-006` (local wake word, mic privacy/VAD, offline STT catalog/fallback, TTS barge-in) and `W-018` (safe existing-profile browser URL launcher + workflow planner) end-to-end through the capability broker (`browser` + `voice` scopes), action dispatcher, adapter, approval manager, default `ask` policy, ORACLE client, and Live Systems UI panel.
- **Untouched (owner decision required per `AGENTS.md`):** `W-037` / `A-009` encryption at rest, `A-006` per-install gateway token, branch-deletion inventory, older open docs PRs (#272, #269, #254) and Dependabot PRs (#282, #246, #245), local Windows helper token rotation, license choice, physical laptop acceptance checklist (`W-040`).
- **Next action:** Verify tests + live Systems panel in browser, push PR, wait for all 7 CI checks green, squash-merge into `main`.

---

# RESUME HERE — developer handover (2026-12-19)

**Short current brief:** [HANDOVER.md](HANDOVER.md). Everything below this block is a historical log; when it conflicts with the current brief, the brief and [`STATUS.md`](STATUS.md) win.

- **Verified `main`:** `35292f790ac3c3630ab930b36a1d7345299d7213` ("feat(ui): Jarvis holographic HUD as default skin with classic fallback", PR #280 squash-merge; PR head `c1b6b7c`), sitting on `16035aa` (PR #279, W-031 proactive scheduler), `22c38a4` (PR #278 cinematic neural core), and the earlier PR #275/#273/#271/#270/#268/#266 baseline. Jarvis HUD is the default skin; `oracle-ui-theme=classic` restores the prior look.
- **Local baseline (2026-12-19):** `npm.cmd test` **620/620**; `sw:cache:check` `oracle-d1bdef687fe5`; `pwa:check` 17/17.
- **Open PRs:** 6 open PRs (#274, #272, #269, #254, #246, #245). Approved merged refs `b/B-100-service-worker-cache-automation` and `phase-4-9/mega-build` were deleted on `origin`; remaining closed-unmerged refs await a fresh inventory audit.
- **Next actions:** (1) Windows local speech/wake pipeline (`W-003`–`W-006`); (2) Windows browser session automation & web research (`W-018`–`W-022`); (3) owner decision before altering auth/encryption defaults (`A-006` per-install API token, `A-009` encryption at rest).
- **Owner decisions:** `A-006`/`A-009` auth/encryption defaults, open PRs (#274, #272, #269, #254, #245, #246) merge/close, branch-deletion approval for closed-unmerged refs, live-provider credentials (paid use needs approval), local Windows helper token rotation, license choice.
- **Environment note:** PowerShell may block `npm.ps1`; use `npm.cmd`. `package-lock.json` is tracked, so use `npm ci` for a clean install; `npm install` is only for intentional dependency changes.

---

## 2026-12-19 — Jarvis HUD default skin (PR #280, merged)

- Branch `agent/ui-jarvis-hud` started at `origin/main` `22c38a4` (PR #278) and merged the newer `origin/main` `16035aa` (PR #279, W-031 proactive scheduler); the only conflict was the `sw.js` precache list, resolved as a union of both additions. It was an isolated UI-skin task, squash-merged as `35292f7`; no behavior or user data was changed.
- Added `src/ui/jarvis-hud.css`: near-black holographic HUD with cyan/violet reactor rings, scanline veil, clipped status strips, glowing command bar and matching glass cards across the nav rail, chat, drawer, Study Hub, memory, Windows, approval and Neural Universe panels. Scope is `html[data-ui-theme="jarvis"]`; `html[data-ui-theme="classic"]` keeps the prior look. ULTRON keeps its red/amber accent and geometry inside the Jarvis skin.
- Added `src/ui/theme-controller.js`: `#themeToggle` in the header, persisted `oracle-ui-theme` preference, safe fallback for blocked storage, and an `oracle:theme-change` event. An early inline script in `index.html` applies the saved skin before styles load; ORACLE/ULTRON mode and bilingual voice are untouched.
- `index.html` loads the new stylesheet last and precaches the new CSS/JS in `sw.js`; after merging latest main and the mobile-layout fixes the service-worker cache is `oracle-d1bdef687fe5` (includes the W-031 scheduler module).
- Behavior evidence: `tests/theme-controller.test.mjs` (4 behavior tests: default/toggle, persistence and invalid/blocked storage, mode independence, click + subscriber cleanup). After merging latest main and both mobile fixes: `npm.cmd test` **620/620**, `npm.cmd run sw:cache:check` pass (`oracle-d1bdef687fe5`), `npm.cmd run pwa:check` **17/17**.
- Browser check against the local server: default `jarvis`, classic toggle and reload persistence, toggle back, ULTRON mode retained the Jarvis skin with red accent, no console errors.
- `tests/e2e/smoke.mjs` now asserts the default skin and reload persistence. First CI run passed `secret-scan`, `test-runtime (22/24)`, `test` and `windows-startup` but failed `chromium-smoke`: at 360px the Jarvis header/status margins and chip/composer padding left only 32px of `#log` above the composer (CI requires >40px). Fix attempt 1 cancelled those HUD-only spacings at `max-width: 650px` in `src/ui/jarvis-hud.css`; the second CI run still failed at 32px because the empty `#log` had no minimum height. Fix attempt 2 adds `min-height: 110px` for `html[data-ui-theme="jarvis"] #log` at `max-width: 650px`. The third CI run was fully green (`chromium-smoke`, `secret-scan`, `test`, `test-runtime (22/24)`, `windows-startup`); PR #280 was squash-merged as `35292f7` and its branch deleted.

---

## 2026-12-06 — dependency and CI hygiene (PR #219)

- Tracked `package-lock.json`; `npm ci --no-audit --no-fund` succeeds from a clean `node_modules` and regenerates vendor PDF.js/JSZip via postinstall.
- Upgraded dev-only `@xmldom/xmldom` `0.8.11` → `0.8.15`; `npm audit` is now 0 vulnerabilities.
- Switched `test.yml`, `e2e.yml` and `pages.yml` project installs from `npm install` to `npm ci`.
- Added `tests/dependency-lockfile.test.mjs`: lockfile/root-manifest agreement, patched xmldom minimum, and no workflow may bypass the lockfile for the project install.
- Local: 492/492 tests, cache check and PWA 17/17 pass. Merged as `a5177ed`; post-merge ULTRON checks `47614214754`, Pages deploy `47614214828` and Pages build `47614214342` passed.
- Remaining CI follow-up: actions are still tag-pinned and warn about Node 20 support; SHA-pinning is the next hygiene task.

---

## 2026-12-06 — CI hardening: SHA-pinned actions, Node 22/24 matrix (PR #221)

- Pinned every workflow action to a full commit SHA with a `# vX.Y.Z` comment: `checkout` v7.0.1, `setup-node` v7.2.0, `configure-pages` v6.0.0, `upload-pages-artifact` v5.0.0, `deploy-pages` v5.0.1, `upload-artifact` v7.0.2, `browser-actions/setup-chrome` v2.2.0. All action runtimes are Node 24 or composite, so the runner deprecation warnings are gone.
- Unit matrix moved from Node 20/22 to Node 22/24; Node 20 is end-of-life and the local Node 26 run still passes.
- Added `tests/ci-action-pinning.test.mjs`: every `uses:` must be a 40-hex SHA with a version comment, and floating `@vN` references fail the suite. Updated `tests/pages-workflow.test.mjs` and `tests/ci-runtime-matrix.test.mjs` to the new pins.
- Docs/README now state Node 22+ locally and list Dependabot pin refresh as the remaining follow-up.
- Local: 494/494 tests pass.

---

## 2026-12-06 — open-PR triage audit (PR #222)

- Added `docs/PR-TRIAGE-2026-12-06.md`: 80 open PRs; 76 are the 2026-12-03 `b/...` stacked chain (29 target `main` with cumulative diffs up to `+3735/-932`; 47 target another `b/...` branch, so "mergeable" describes the parent, not `main`).
- Detailed recommendations: #189 duplicate of shipped CSV/XLSX export; #132/#212 patch retired UI paths; #129/#19 obsolete; #142 conflicts with the roadmap constitution; #214 premature until Android exists; #128 (changelog automation) is the only stack feature worth a fresh port after SHA pinning.
- No PR was merged or closed; closing the superseded list awaits owner approval, and branch deletion still needs the approved inventory.
- Recorded baseline `9689465` in `LAST-GOOD.md`, `STATUS.md` and `HANDOVER.md`; local 494/494 tests pass.

---

## 2026-12-06 — superseded PR cleanup + local document summary/explain

- Closed 79 superseded PRs with one-line reasons after owner approval; **PR #23 remains open** because `AGENTS.md` requires a separate decision. No branches were deleted, and `docs/PR-TRIAGE-2026-12-06.md` now records the closure.
- Added `src/study/document-insights.js`: deterministic on-device study aids.
  - `summarizeDocument(chunks, {maxSentences})` scores sentences by document-relative content-word weight, deduplicates, and returns them in document order with page labels.
  - `explainSelection(chunks, text)` returns key terms, definition-like sentences elsewhere in the same document, related sentences sharing at least two key terms, and honest "not found" gaps. It never generates prose or calls a model.
  - Limits: 2 MB of input text, 4,000 sentences, 4,000-character selection; selections under 20 characters are rejected.
- Study Hub now has `SUMMARIZE DOCUMENT` and `EXPLAIN SELECTION` actions beside the document text box, using saved page chunks when available and the open text otherwise. Last-test labels use the saved file type (`p.`, `slides`, `sections`).
- Added `tests/document-insights.test.mjs` (11 behavior tests) and a Study Hub panel test that opens a saved document, summarizes it, explains a real selection, and asserts page labels. `src/study/document-insights.js` is in the service-worker precache; cache is `oracle-16a7421d4061`.
- Local: 506/506 tests pass; `sw:cache:check` and PWA 17/17 pass.
- Merged as PR #223 (`f596bd5`); PR head `ba00dae` passed ULTRON `47618827210`, Browser smoke `47618827327` and Windows startup `47618827298`. Post-merge main runs `47618936796` (ULTRON), `47618936017` (Pages build) and `47618936772` (Pages deploy + Lighthouse) passed. Feature branch deleted after merge.

---

# Current continuation checkpoint — 2026-12-05 (after PR #200)

This checkpoint supersedes older notes below that say page-linked PDF chunks are pending.

- Verified `main`: `a8b0df07e7c75cfc944060381a70e814c38a0558`.
- PR #193 delivered local PDF.js and selectable text extraction; PR #197 added batched extraction, progress and cancellation; PR #199 added explicit IndexedDB save/reopen/delete; PR #200 added page-linked chunks and lazy migration from the earlier text-only IndexedDB format. These are merged.
- Saved PDF text remains opt-in, local to IndexedDB, limited to 25 documents and 5 MB extracted text per document. It is not uploaded or included in the Study Hub JSON backup.
- PDF limits remain 50 MB per source file, 300 extracted pages and 5 MB of extracted page text. OCR is not included.
- PR #194 delivered local task history with generic metadata only. Interrupted tasks are marked interrupted and never auto-resumed.
- Current branch `agent/document-page-citations` adds validated source/page citation formatting and a Study Hub preview action. It is not merged until checks pass. Citations are not yet automatically attached to AI-generated answers.
- Remaining document-reader stages: reading positions/bookmarks (#66), DOCX/PPTX/XLSX/TXT import (#67–#70), OCR (#71–#72), one consolidated explainer/summary path (#73–#76), and read-aloud (#77). Reconcile #78 with the merged #191 CSV/XLSX export.
- PR #145 remains held; current main already includes its important launcher and helper-origin protections.
- No Android, wearable or hardware behavior was changed by PRs #193, #194, #197, #199 or #200.

## Current next steps

1. Finish and validate local source/page citation previews (#65).
2. Add reading positions/bookmarks (#66) without implying cross-device sync.
3. Port document formats and OCR in dependency order with file-type, size and memory limits.
4. Keep AI answer citations grounded in actual stored chunks; do not infer missing source pages.
5. Preserve Node 20/22, cache-fingerprint, PWA, secret-scan, browser, Windows and Pages/Lighthouse checks.

# Current continuation checkpoint — 2026-12-05 (after PR #199)

This checkpoint supersedes older notes below that describe extracted PDF text as unpersisted or say task history is pending.

- Verified `main`: `057b694401e924998c919b20278f98fa8dd28acd`.
- PR #193 delivered local PDF.js and selectable text extraction; PR #197 added batched extraction, progress, cancellation and partial-text preservation; PR #199 added explicit IndexedDB save/reopen/delete. These are merged. Each PR's Node 20/22, PWA/cache, secret scan, browser smoke and Windows startup checks passed; Pages deployments were triggered on main.
- PDF limits: 50 MB per file, 300 extracted pages and 5 MB extracted page text. OCR is not included.
- Saved text is opt-in, local to IndexedDB, limited to 25 documents, and excluded from localStorage and the Study Hub JSON backup. No cloud sync or upload.
- PR #194 delivered local task history with generic metadata only. Interrupted tasks are marked interrupted and never auto-resumed.
- Current branch `agent/page-linked-pdf-chunks` adds stable page-linked chunks derived from saved page records and migrates older text-only IndexedDB records. It is not merged until checks pass.
- Remaining document-reader stages: citations (#65), reading positions/bookmarks (#66), DOCX/PPTX/XLSX/TXT import (#67–#70), OCR (#71–#72), one consolidated explainer/summary path (#73–#76), and read-aloud (#77). Reconcile #78 with the merged #191 CSV/XLSX export.
- PR #145 remains held; current main already includes its important launcher and helper-origin protections.
- No Android, wearable or hardware behavior was changed by PRs #193, #194, #197 or #199.

## Current next steps

1. Finish and validate page-linked chunks (#64) and the version-one IndexedDB migration.
2. Add page citations (#65) that resolve to exact document/page ranges and remain local.
3. Keep reading positions/bookmarks (#66) distinct from any future cloud sync.
4. Port document formats and OCR in dependency order with file-type, size and memory limits.
5. Preserve Node 20/22, cache-fingerprint, PWA, secret-scan, browser, Windows and Pages/Lighthouse checks.

# Current continuation checkpoint — 2026-12-05 (after PR #197)

This checkpoint supersedes older notes below that say PDF extraction is still synchronous or task history is not yet integrated.

- Verified `main` after PR #197: `3ebcf1f5c4c2a4f58e1d46e987a2c99b98a9a45d`.
- PR #193 delivered local PDF.js and selectable text extraction; PR #197 added batched extraction, progress, cancellation and partial-text preservation. Both are merged. Their CI checks passed; Pages deployments were triggered on main.
- PDF processing remains local: 50 MB per file, 300 extracted pages, 5 MB text output. OCR is not included.
- PR #194 delivered local task history with generic metadata only. Interrupted tasks are marked interrupted and never auto-resumed; prompts, tool arguments and outputs are not persisted.
- Current branch `agent/indexeddb-document-library` adds an explicit-save IndexedDB library for extracted PDF text, with reopen/delete controls and per-document limits. It is not merged until checks pass.
- The Study Hub JSON backup intentionally does not include IndexedDB PDF text. There is no cloud sync.
- Remaining document-reader stages: page-linked chunks (#64), citations (#65), reading positions/bookmarks (#66), DOCX/PPTX/XLSX/TXT import (#67–#70), OCR (#71–#72), one consolidated explainer/summary path (#73–#76), and read-aloud (#77). Reconcile #78 with the merged #191 CSV/XLSX export.
- PR #145 remains held; current main already includes its important launcher and helper-origin protections.
- No Android, wearable or hardware behavior was changed by PRs #193, #194 or #197.

## Current next steps

1. Finish and validate explicit local PDF text persistence (#63).
2. Add page-linked chunks and citations (#64–#65) without copying whole documents into localStorage.
3. Keep reading positions/bookmarks (#66) local and distinct from any future cloud sync.
4. Port document formats and OCR in dependency order with file-type, size and memory limits.
5. Preserve Node 20/22, cache-fingerprint, PWA, secret-scan, browser, Windows and Pages/Lighthouse checks.

# Current continuation checkpoint — 2026-12-05 (after PR #194)

This checkpoint supersedes older status statements below that describe the PDF reader as unavailable or the task journal as still pending.

- Verified `main`: `9120b696b4e89ee0985cb6bac2cbc8ebaabb6d30`.
- PR #193 is merged and deployed. Study Hub has local PDF text extraction through pinned PDF.js 4.10.38, with a 50 MB file limit, 300-page limit and 5 MB extracted-text limit. The module, worker and license are generated during CI/Pages builds and precached in a separate offline cache.
- PR #194 is merged and deployed. Runtime task history stores generic local metadata only, exposes read-only history/health and explicit clear, and marks unfinished records interrupted on startup. It never resumes tasks or bypasses approval.
- Current branch `agent/pdf-batched-cancel` ports the next PDF stage: bounded page batches, progress updates, a cancel control and partial-text preservation. It is not merged until CI passes.
- Remaining document-reader work: IndexedDB persistence (#63), page-linked chunks (#64), citations (#65), reading-position/bookmarks (#66), DOCX/PPTX/XLSX/TXT import (#67–#70), OCR (#71–#72), one consolidated explainer/summary approach (#73–#76), and read-aloud (#77). Reconcile #78 with the already merged #191 CSV/XLSX export.
- PR #145 remains held. Current main already includes its important launcher and helper-origin protections; no wholesale merge is justified.
- No Android, wearable or hardware behavior was changed by PRs #193–#194.

## Current next steps

1. Finish and validate cancellable PDF extraction (#62).
2. Port IndexedDB persistence, page-linked chunks and citations (#63–#65) as isolated increments.
3. Keep reading-position/bookmark work (#66) separate from cloud sync; do not imply sync is implemented.
4. Port document formats and OCR in dependency order, with file-size/type limits and local processing by default.
5. Preserve Node 20/22, cache-fingerprint, PWA, secret-scan, browser, Windows and Pages/Lighthouse checks.

# Current continuation checkpoint — 2026-12-05 (after PR #193)

This checkpoint supersedes older notes below that say PDF.js is only planned or that no PDF extraction is available.

- Verified `main`: `752c4fca62672274db6ba0945808c8b5b49a9ab7`.
- PR #193 is merged. GitHub Actions confirmed Node 20/22 tests, secret scan, Windows startup smoke, Chromium browser smoke, Pages build/deployment and Lighthouse workflow success.
- Study Hub now extracts selectable PDF text locally with PDF.js 4.10.38. The build generates the pinned browser module, matching worker and license; generated assets are ignored and created in CI before deployment. A dedicated service-worker cache supports offline use without changing the app-shell cache fingerprint.
- Initial PDF limits: 50 MB per file, 300 pages and 5 MB of extracted text. Scanned PDFs with no selectable text are identified; OCR, cancellable/batched extraction, persistence, page citations and bookmarks remain later stages.
- Next document-reader stages #62–#66 remain pending. DOCX/PPTX/XLSX/TXT parsing, OCR, explainers, summaries and read-aloud (#67–#77) are also pending. Reconcile #78 with the already merged #191 CSV/XLSX table export.
- PR #145 remains held; current main already contains its important launcher and helper-origin protections. No wholesale merge is justified.
- Task-history integration is being rebuilt in isolated branch `agent/task-journal-safe-history`. It is not merged. The port removes arbitrary task titles/summaries from persisted data, keeps a generic label only, and preserves the rule that interrupted tasks are never auto-resumed.
- No Android, wearable or hardware behavior was changed by PR #193.

## Current next steps

1. Complete and validate the isolated local task-history port, then merge only if the full test matrix passes.
2. Continue document-reader #62–#66 in dependency order, beginning with bounded, cancellable PDF extraction and then IndexedDB/page-linked chunks/citations.
3. Keep #145 held unless a unique missing launcher fix is demonstrated.
4. Maintain Node 20/22, PWA/cache, secret-scan, browser, Windows and Pages/Lighthouse checks for each release slice.

# Current continuation checkpoint — 2026-12-05 (repository audit after PR #191)

This checkpoint supersedes any older status statements below that describe PR #191 as draft/unmerged or claim that the main branch lacks the local table workflow.

- Verified default branch: `main`, commit `95ee5365e367208496efe77a3966948fa1b0573c`.
- PR #191 is merged and deployed. It provides local CSV/TSV table import, browser-local table storage, deletion, safe CSV export and dependency-free XLSX export. It does **not** extract content from PDF, DOCX, PPTX or XLSX files.
- Current document-reader backlog #61–#78 is not merge-ready as a single stack. The prerequisite chain #54–#59 is blocked at #54 (dirty/conflicting against current main); #55–#59 are stacked on that chain. Do not retarget or merge the stack wholesale.
- PR #61 is only the PDF.js local-vendoring foundation. Its current approach generates `vendor/pdfjs/` in `postinstall`, but the Pages workflow currently uploads the repository root without installing npm dependencies in the build job. As authored, the generated files would be absent from the deployed artifact and the service-worker precache would fail. A safe port must add deterministic asset generation to the Pages build artifact path (and install dependencies in the test job), preserve the current Node 20/22, cache-fingerprint, PWA and secret-scan checks, and test offline PDF extraction before advancing to #62.
- Reader stack map: #61 local PDF.js; #62 batched/cancellable PDF extraction; #63 IndexedDB document persistence; #64 page-referenced chunks; #65 citations; #66 reading positions/bookmarks; #67 DOCX; #68 PPTX; #69 XLSX/CSV parsing; #70 TXT/Markdown; #71 OCR; #72 OCR quality; #73/#74 overlapping paragraph-explainer approaches; #75/#76 overlapping document-summary approaches; #77 read-aloud; #78 table export. #78's CSV/XLSX export overlaps functionality now delivered by #191 and must be reconciled rather than transplanted.
- PR #145 remains non-mergeable and should not be merged. Its important launcher behavior (Node 20+ check, dependency setup, health polling, reuse of running services, optional helper startup) is already present in the current mainline launcher. Its helper-origin allowlist/CORS and offline-fetch allowlist protections are also present in current mainline. Current launcher has additional noninteractive flags. Only any demonstrably unique, still-missing tests or documentation should be ported after a focused diff review.
- PR #190 task-journal runtime integration is dirty against main; do not merge blindly. The task-journal foundation remains separate from durable background execution; interrupted tasks must not auto-resume.
- No code or deployment changes were made by this audit checkpoint. The next safe implementation slice is an isolated PDF.js foundation branch from current main, with the Pages asset-generation gap fixed before reader UI changes.

## Continuation checkpoint — 2026-12-05 (local table import/export)

- PR #191 now implements a user-facing local CSV/TSV table workflow in Study Hub: import (5 MB / 50,000 rows / 256 columns / 25 saved tables), local persistence, deletion, CSV export and real XLSX export via a small built-in ZIP writer.
- Export safety: CSV formula neutralization, safe unique filenames, XLSX inline-string cells (no formulas), XML 1.0 character filtering, unique worksheet names and bounded table sizes.
- Service-worker precache includes `src/study/spreadsheet-export.js` and `src/study/document-table-store.js`; cache fingerprint check passes.
- Latest fully verified implementation commit before this note: `6f96ede1c3963d2ed0e043de0d3f1149cc55e17a`.
- Verified: Node 20 and Node 22 each passed 404 tests; secret scan passed; Chromium smoke passed with actual CSV import, formula-safe CSV download and XLSX ZIP-signature download; Windows startup workflow passed setup script, helper tests and one-click launcher smoke.
- This delivers local CSV/TSV table export, not PDF/DOCX/PPTX/XLSX extraction. The old #61–#78 document-reader chain remains stacked and must be ported separately in dependency order; do not merge it wholesale. PR #145 remains diverged/non-mergeable (48 ahead, 46 behind); current mainline Windows setup/launcher smoke passes.
- PR #191 should be merged only as the isolated CSV/TSV workflow, with the extraction limitation kept explicit. Do not claim general document extraction is complete.

## ChatGPT continuation — 2026-12-05 (B-060 export core, partial)

- Created draft PR #191 from `agent/B-060-export-core` on current mainline. It adds a dependency-injected CSV/XLSX export core and behavior tests without importing the unmerged document-reader stack or adding a package dependency.
- Security coverage includes CSV formula-like cells after leading whitespace/control/BOM, unique sanitized CSV filenames, inline-string XLSX cells (no formula elements), XML 1.0 code-point filtering, duplicate worksheet names, and table/row/column limits.
- PR #191 checks passed on head `1f772d6ad2fbc9ce3a5df9e55f9efb7e33197b5b`: Node 20, Node 22, stable `test`, pinned secret scan, Chromium smoke, and Windows startup smoke. Service-worker cache fingerprint is `oracle-613ea8b2db35`.
- This is a core-only partial, not a completed user-facing export feature. Current `main` still lacks the IndexedDB document/table store and local JSZip asset needed by the PR #78 UI. Keep PR #191 draft; do not merge until a real data source, CSV ZIP/XLSX download integration, browser behavior tests, and document-reader dependencies are safely integrated.
- PR #78 remains open and stacked on #55–#76; PR #79 remains closed/unmerged. Do not merge either branch wholesale. PR #145 remains held; the owner confirmed laptop startup and a mode-toggle work, so no launcher rewrite is justified without a reproducible failure.

# Shared handoff and request board


## Current ChatGPT-A continuation — 2026-12-05 (final pass)

- PR #183 merged as `0ac4ed6f07106954a34c10b4d9129e02e851fb44`: speech utterances now settle once so a watchdog timeout cannot race a cancellation-triggered browser callback and skip queued chunks. Regression coverage passed Node 20/22 and Chromium smoke.
- PR #185 merged as `3a2ca8d96f4b366e8c6ad0780422d0d95f34d645`: sensitive permission aliases are hard-blocked after normalization; static hosting resolves real paths and rejects symlink escapes from `src/`. Final head passed 391/391 tests on Node 20/22, cache fingerprint `oracle-886274154deb`, PWA 17/17, Gitleaks, Chromium smoke and Windows startup smoke.
- Mainline knowledge search is integrated by #179; current stacked-PR CI and pinned secret scanning are integrated by #180. Old drafts #177 and #174 remain closed as superseded.
- CSV/XLSX export is not merged. PR #78 depends on the unmerged document-reader stack and main has no document-store or JSZip dependency. Review comment #7435714219 records CSV formula-injection and XML-control hardening needed before a safe port. PR #79 remains closed/unmerged; its stronger CSV sanitizer is reference material only.
- Branch inventory snapshot: 152 branches; 85 open PRs; 66 branches without an open PR (31 associated with merged PRs, 28 with closed-unmerged PRs, 7 with no associated PR found). No branches were deleted; safe GitHub branch deletion is not available through this connector. Preserve and inspect before cleanup.
- The owner's laptop and Android check remains limited to the app opening and a working mode-toggle button on laptop, plus working Android buttons/features. No exhaustive physical hardware, microphone, camera, provider credential or wearable test is claimed.


## ChatGPT-A continuation — 2026-12-05

- PR #180 merged as `863a25ce28aa5731d70936a57a7e88a9101d1b78`. The workflow now runs the Node 20/22 matrix, service-worker cache check, PWA readiness and pinned Gitleaks scan for pull requests targeting any branch, while preserving the stable `test` required-check job.
- PR #179 merged as `e43185be9bd9e27941c77269ca3e6ea786db32de`. It ports local knowledge chunking, IndexedDB source/chunk/optional-embedding storage, ingestion and BM25/hybrid retrieval onto the current Study Hub without replacing the newer dashboard or service-worker network behavior.
- PR #179 validation passed: Node 20 and Node 22 each ran 386/386 tests; service-worker cache and PWA checks passed; Gitleaks passed; Windows laptop startup smoke and Chromium Playwright smoke passed. No embedding model is installed or generated. Saved study data is imported only after explicit user action; saved links are recorded but not fetched.
- Superseded drafts #174 and #177 were closed after their current-main ports were created and verified. PR #79 was closed after confirming its export UI depends on the unmerged legacy spreadsheet/document extraction stack; its branch and CSV formula-injection mitigation remain preserved. PR #134 was closed because its base PR #131 is closed unmerged; its branch remains preserved.
- PR #145 remains on hold for conflict/dependency review. The legacy document/OCR, communication and knowledge stacks remain separate drafts; do not merge them as a batch or overwrite current main. The connector does not expose safe branch deletion, so stale branch refs were not deleted.
- Owner manually confirmed that the latest app opens and tested buttons respond on the Windows laptop; Android buttons and several features also work. This is a limited manual smoke check, not full hardware/provider verification.

Append one row for every completed task. Keep request rows open until the owner records a response.

## ChatGPT-A task log

## Codex continuation — 2026-12-04

- PR #16 is merged into `main` at `140eb8862fa6963b0905e611b99e40ef85d5b82d`; PR #17 is now merged as `b81d0318258f7f4a2f8f3114fa7f67d541a7e48c`. Its required test #47328268043, Chromium smoke #47328268102, local Windows suite (191/191), and cache fingerprint check passed. Branches remain preserved pending approval of the branch inventory.
- PR #17 review found that the service worker alone could not guarantee cross-origin `fetch()` blocking in Chromium. The app now gates cross-origin fetch calls directly, while the worker gates same-origin traffic, serializes/revisions mode updates, caches only same-origin GETs, and claims clients on activation. The behavior test verifies blocked requests never reach a local probe server.
- PR #17 preserved the module-based app and B-018 emergency lock/runtime publication safeguard. Its final local checks were `npm test` 191/191, service-worker cache check, and fresh-context Playwright including network gate and emergency lock.
- PR #138 (recovered A-042/A-044/A-045 task controls, progress events, and per-step approval) is synchronized with #17. Permission-contract approval forwarding and AbortSignal delivery are covered by behavior tests. Fresh local verification passed `npm test` 205/205, cache fingerprint check, and Playwright; fresh GitHub checks are pending.

| Task | Branch | Tests / result | Owner check or follow-up |
| --- | --- | --- | --- |
| Repository rules | `codex/agents-rules` | Added root `AGENTS.md` with RULES, PRIORITIES, ASK-ME LIST, CHECKPOINT RULE, and REPORTING. Documentation-only; CI pending. | Merge after required checks pass. |
| S-01 | `a/S-shared-phase0` | Baseline `node --test`: 67 passed, 0 failed on main commit `d6160f4659204ca9de8eaa10093d207221dea19b`; `npm` is unavailable locally. | Confirm `npm test` on CI. |
| S-02 | `a/S-shared-phase0` | PR #6 is merged; main contains merge commit `51067283d1a7d3f7bb1b77ffa813cefdfe7580a3`. | None. |
| S-03 | `a/S-shared-phase0` | PR #2 closed as superseded by #6. PRs #7–#17 are merged in order. | Branch inventory approval remains pending; preserve all branches. |
| S-04 | `a/S-shared-phase0` | Added `docs/OWNERSHIP.md`; documentation-only. | ChatGPT-B: confirm the ownership map. |
| S-05 | `a/S-shared-phase0` | Created this shared handoff board. | Keep the task rows current. |
| S-09 | `a/S-shared-phase0` | Current main has `server/index.js` with static hosting plus `/api/health` and `/api/chat`; tests are in `tests/server.test.mjs`. `agents/windows/src` currently contains only `actions/action-error.js` and `util/windows-env.js`; the full helper remains in PRs #7–#16. | Review the Windows-helper PR chain before integrating it. |
| S-10 | `a/S-shared-phase0` | Root `.gitignore` excludes `.env`, `.env.*` (except `.env.example`) and `node_modules/`; added `.oracle-local/`. Added a `main` branch rule requiring a pull request and the successful GitHub Actions `test` check, applied to administrators without bypass. Force pushes and deletions are disabled. PR #21 produced the fresh successful check. | Confirm the rule and CI requirement in GitHub settings before the next merge. |
| S-11 | `a/S-shared-phase0` | Added `docs/API-CONTRACT.md` from the current server implementation. | ChatGPT-B: review the contract before connecting UI changes. |
| A-003 | `a/A-003-audit-log` / PR #130 | Added server-side append-only JSONL writer with the required fields and summary/result redaction; focused tests passed in CI run #809. | A-004 will connect the writer to tool execution, approval and denial events; keep this log local and verify its privacy controls. |
| A-004 | `a/A-004-audit-hooks` / PR #135 | Run #856 passed 89 tests on the earlier A-004 code revision; Gitleaks found no findings in its 13 PR commits. The rebase preserves current main, including its new browser smoke workflow; required checks must pass on this rebased head. | After merge, the local app and event path are covered by `tests/audit-wiring.test.mjs` and `tests/audit-api.test.mjs`; confirm the audit entries contain no input values. |
| A-023 | `a/A-023-language-detection` / PR #136 | Test run #47252920546 and Playwright browser smoke #47252920609 passed on head `d4759689f05e18306ab2df96f125f56e5f877564`; PR #136 merged as `557e702caacf3b682aa95c9a009e0f8c61419c63`. | B-021 can consume `src/core/language-detection.js`; B-owned `index.html` remains unchanged. |
| A-027 | `a/A-027-077-errors-clipboard` / PR #137 | Error taxonomy behavior tests passed in run #47254640757; browser smoke #47254640812 passed. Handoff updated after these runs; required checks rerun on the final head. | B-009 can display the shared safe messages without parsing internal error text. |
| A-077 | `a/A-027-077-errors-clipboard` / PR #137 | Approval-gated clipboard behavior tests passed in run #47254640757; browser smoke #47254640812 passed. Handoff updated after these runs; required checks rerun on the final head. | B-084 can consume the guarded handlers; no B-owned UI files changed. |
| A-005 | `a/A-005-audit-api` | Added read-only `GET /api/audit`, restricted to loopback socket peers. Reads `.oracle-local/audit.jsonl` with a 1 MiB cap, returns an empty list when absent, and fails closed on invalid UTF-8/JSONL. Eight focused behavior tests pass. | From another device, verify the route cannot be reached when the server is bound to loopback; if bound to a LAN address, confirm non-local peers receive HTTP 403. |
| A-011 | `a/A-011-emergency-lock` | Added a one-call runtime emergency lock. It blocks tool registration and invocation, revokes all active runtime sessions, blocks AI asks for the revoked session, and is idempotent. Three focused tests and all 78 repository tests pass; `git diff --check` passes. The app page renders without console errors, but `window.ULTRON` is undefined in the browser even though the runtime script is present and served with JavaScript content type. The lock is in-memory and resets on page reload. | ChatGPT-B: diagnose why `src/runtime/boot.js` does not expose `window.ULTRON` in the local browser, then wire a visible emergency-lock control and show the locked state. Confirm reload behavior with the owner; durable cross-reload lock behavior is not implemented. |

## ChatGPT-B Experience-lane updates — 2026-12-03

| Task | Branch / PR | Tests / result | Owner check or follow-up |
| --- | --- | --- | --- |
| B-071 | `b/B-071-truth-state-labels` / PR #96 | Truth-state labels are attached to saved answer passages; exact evidence requires matching source and chunk IDs. CI run 47172108777 passed. | Manual verification of verified/inferred/unknown display remains pending. |
| B-072 | `b/B-072-collection-permissions` / PR #97 | Deny-by-default collection grants; search requires read + search; source moves cascade to linked items. CI run 47173559078 passed. | Verify collection access, revocation and source moves in the browser. |
| B-073 | `b/B-073-related-items-graph` / PR #98 | Typed relationships, IndexedDB v3 migration, bounded graph traversal and edge cascade. CI run 47174166670 passed. | Verify v2-to-v3 migration and graph interaction visually. |
| B-074 | `b/B-074-why-this-answer-panel` / PR #99 | Provenance panel shows source/locator/truth/ranking details and rechecks current collection access. CI run 47174981629 passed. | Verify stale provenance is blocked after query or permission changes. |
| B-075 | `b/B-075-forget-source-cascade` / PR #100 | Explicit confirmation; deletes source, chunks, embeddings, source-owned items and graph edges; dependent claims lose deleted evidence and become Unknown. CI run 47175534944 passed. | Verify cancel/confirm behavior and local deletion scope. |
| B-076 | `b/B-076-knowledge-backup-import-export` / PR #101 | Versioned JSON backup; preflight validation; atomic merge import; existing IDs skipped; permissions reset unless explicitly restored. CI run 47176592710 passed. | Verify file picker/download and round-trip in a fresh browser profile. |
| B-077 | `b/B-077-retrieval-evaluation-set` / PR #102 | 50 synthetic English/Hindi/Hinglish questions with Hit@K, MRR, Recall@K and unresolved-query reporting. CI run 47177422494 passed. | Run against representative user documents before interpreting real-world performance. |
| B-078 | `b/B-078-command-palette` / PR #103 | Ctrl/Command+K palette, filtering, keyboard navigation, Escape and focus handling. CI run 47178097467 passed. | Verify keyboard/screen-reader behavior in browser. |
| B-082 | `b/B-082-preview-only-form-fill` / PR #105 | Preview-only field/value mapping; sensitive credential/payment labels rejected. CI run 47179029618 passed. | Verify mobile layout and that no external form is changed. |
| B-083 | `b/B-083-opt-in-screen-preview` / PR #106 | User-selected image preview with explicit consent, 10 MB cap and object URL cleanup. CI run 47179597443 passed. | Verify opt-out clears preview and no capture/upload occurs. |
| B-085 | `b/B-085-custom-quick-actions` / PR #107 | Up to 12 local shortcuts to existing workspace tabs, with add/remove and validation. CI run 47179961262 passed. | Verify localStorage persistence and removal in browser. |
| B-086 | `b/B-086-youtube-search-command` / PR #108 | Official YouTube search URL, manual URL selection, current-session list and clear/remove controls. CI run 47180746032 passed. | Verify result selection and URL validation. |
| B-087 | `b/B-087-browser-search-provider-rebased` / PR #109 | Google/Bing/DuckDuckGo/Brave provider selector and command-palette entry. CI run 47180863384 passed. | Verify each destination and keyboard flow. |
| B-090 | `b/B-090-message-draft-history` / PR #111 | Local-only draft editor/history, 50-entry cap, corruption handling and CRUD. CI run 47181418748 passed. | Verify browser persistence, edit/delete and local-only notice. |
| B-091 | `b/B-091-message-voice-dictation` / PR #112 | User-consented browser speech recognition appends final transcript to draft; no audio persistence or auto-send. CI run 47181631854 passed. | Verify microphone permission, stop/withdraw consent and unsupported-browser fallback. |
| B-092 | `b/B-092-call-sms-handoff` / PR #114 | Explicit confirmation before opening `tel:` or prefilled `sms:` handler; no automatic call/send. CI run 47182391882 passed. | Verify cancellation and native protocol handlers on real devices. |
| B-095 | `b/B-095-readme-current-main` / PR #115 | README rewritten against actual main baseline. CI run 47182273201 passed. | Review setup/privacy/offline wording after merge. |
| B-096 | `b/B-096-beginner-testing-guide` / PR #116 | Beginner manual testing walkthrough and bug-report template. Documentation-only; no CI run. | Walk through on a clean Windows profile. |
| B-097 | `b/B-097-playwright-smoke-tests` / PR #118 | Chromium smoke workflow checks app load, mode switch, panel navigation, typed command and page errors. CI run 47183164281 passed. | Keep manual screen-reader/voice/offline tests separate. |
| B-098 | `b/B-098-behavior-test-replacements` / PR #120 | Replaces dashboard source-presence checks with real browser interactions and executed command-normalizer tests. CI run 47183484704 passed; descendant full suite also passed. | Review behavior coverage as features evolve. |
| B-099 | `b/B-099-low-end-performance-budget` / PR #121 | Defines measurable startup, memory, CPU, asset and interaction budgets for low-end hardware. Descendant CI run 47184935202 passed. | Measure on the reference laptop; no physical performance pass is claimed. |
| B-100 | `b/B-100-service-worker-cache-automation` / PR #122 | PR #122 was rebase-merged into its existing stacked parent branch (#121) as commit `70fcdececffb9e70503eb220b5c70ca52086fd94`; PR #121 carries this implementation into main integration. Cache name fingerprints precache file contents; CI #47184935202 and Chromium smoke #47184935284 passed. | Verify first-install/offline update behavior manually. |
| B-102 | `b/B-102-changelog-automation` / PR #123 | Merged-PR-only changelog automation with idempotency, minimal permissions and serialized updates. Runs 47185070487 and 47185070539 passed. | Verify actual write only after a future main merge. |

All feature PRs remain draft and unmerged. Duplicate PRs #110, #113 and #119 were closed in favor of #109, #111 and #115. CI success does not replace manual browser/device verification.


## Dependency watch

| Blocked Experience task | Required dependency | Current status |
| --- | --- | --- |
| B-079 / B-080 | A-047 | No A-047 branch or merged implementation found in the inspected repository state. |
| B-081 | A-018 | A-018 merged in PR #27; B-081 is implemented in draft PR #134, stacked on B-018 PR #131. |
| B-084 | A-077 and A-091 | No matching branches or merged dependencies found. |
| B-088 / B-089 | A-103 / A-102 | No matching branches or merged dependencies found. |
| B-101 | ChatGPT-A HANDOFF | Lighthouse CI requires cross-lane coordination; waiting for A-owned Pages/workflow contract. |

## Requests to ChatGPT-A

Keep these requests open until the A owner records a response in this board.

| Request | Blocked B tasks | Needed from ChatGPT-A |
| --- | --- | --- |
| A-047 dependency status | B-079 / B-080 | Confirm implementation branch/merge status and publish the stable routine-builder API contract before Experience UI integration. |
| A-018 dependency status | B-081 | Resolved: PR #27 merged and the dry-run API is available. B-081 UI is implemented in PR #134; owner browser verification remains pending. |
| A-077 / A-091 dependency status | B-084 | Confirm implementation status and stable semantic-search/knowledge interfaces required by the feasibility follow-up. |
| A-102 / A-103 dependency status | B-088 / B-089 | Confirm the communication provider contract, permission model and safe send/handoff semantics before building connected communication UI. |
| Lighthouse CI / Pages contract | B-101 | Confirm the Pages deployment branch, build command, artifact directory and base URL so Lighthouse CI can target the actual deployed site without guessing. |
| PR #131 revocation backend | B-018 | Hand off the session/tool revocation backend changes currently present in PR #131 to ChatGPT-A. Confirm the existing A-011 runtime API contract; B-lane retains the boot initialization-order fix and confirmation-gated UI. |
| PR #133 all-branch CI (also carried in #131) | B-lane CI | Hand off the `.github/workflows/test.yml` push/pull-request trigger and install changes in PR #133 and the duplicate in PR #131 to ChatGPT-A. Confirm branch coverage and the required check name before those workflow changes are merged. |

## Requests to ChatGPT-B

- **Closed — PR #17 review:** cross-origin fetch gating, offline/online controls, PDF privacy behavior, modular app compatibility, and emergency-lock preservation were reviewed and covered by local tests and Playwright.
- **Open — API contract review:** review `docs/API-CONTRACT.md` before wiring additional UI calls to these routes.
- **Open — A-011 runtime/UI integration:** diagnose why the browser leaves `window.ULTRON` undefined despite loading the runtime script URL, then wire a visible control to `window.ULTRON.emergencyLock()` and show the locked state. Confirm reload behavior with the owner; durable cross-reload locking is not implemented.

## PR triage decisions

- **PR #2:** closed with a note because merged PR #6 already contains the reply-language work.
- **PRs #7–#17:** merged to `main` in dependency order; PR #17 is `b81d0318258f7f4a2f8f3114fa7f67d541a7e48c`.
- **PR #138:** synchronized with current `main`; awaiting fresh required GitHub checks before merge.
- **PR #21:** merged shared Phase 0 documentation and ignore updates after CI and local app-load checks passed.
- **PR #22:** merged the localhost-only audit route after its required CI job passed and the local browser loaded the application without console errors.


## ChatGPT-B Experience-lane updates

| Task | Branch / PR | Tests / result | Owner check or follow-up |
| --- | --- | --- | --- |
| S-06, S-07, S-08, S-12 | `b/S-06-12-docs-refresh` (PR pending) | Refreshed status and backlog against main `a70d4ccb08bf7ad27af1febe2c9dbcdb67c672f4`; preserved all six phase reports verbatim under `docs/archive/`; carried forward the 67-test classification inventory and Master Brief v2.0. No application code changed. | CI must pass. Review status/backlog accuracy before merge. |
| B-001 | PR #19 | Source audit and safe module-split plan delivered; PR remains open. | Review/merge in dependency order. |
| B-002 | PR #20 | ES-module split implemented; prior recorded GitHub Actions run passed. Browser startup, Study Hub regression, voice, offline reload and responsive checks remain pending. | Owner: run the beginner browser checklist before merge. |
| B-003 | PR #23 | Scoped permission prompt UI implemented; prior recorded CI passed 83/83. It is stacked on PR #20 and is not a security enforcement boundary. | ChatGPT-A: gate runtime/orchestrator tool execution on the prompt decision. ChatGPT-B: browser/focus/mobile checks after B-002 integration. |
| B-018 | PR #131 | Runtime publication hardening and confirmation-gated emergency-lock UI are implemented; CI passed. | Owner: complete browser verification for runtime exposure, lock confirmation and reload behavior. |


## ChatGPT-B continuation — 2026-12-04

| Task | Branch / PR | Tests / result | Owner check or follow-up |
| --- | --- | --- | --- |
| B-002 verification | `codex/b002-browser-smoke` / PR #139 | Fresh Playwright context passed on Windows: no console/page errors; ORACLE/ULTRON switch; Study Hub task persistence across reload; 390px no horizontal overflow; service-worker offline reload; denied-microphone handling. Smoke test now enforces all six in CI. `npm test`: 100 passed; `sw:cache:check` passed. | PR merged as `bed68b9`; checks #47314961433 and #47314961382 passed. |
| B-018 runtime controls | `codex/b-018-emergency-lock-ui` | Uses the A-011 runtime backend already in main. `src/runtime/boot.js` publishes `window.ULTRON` before panels; `tests/runtime-exposure.test.mjs` proves a throwing panel cannot prevent the API. `src/ui/emergency-lock-control.js` requires confirmation and reports revoked sessions; `tests/emergency-lock-ui.test.mjs` covers decline/confirm. Full suite: 103 passed; service-worker cache check and expanded Playwright smoke passed locally. | CI pending. PR #131 remains open until this standalone replacement passes. |
| B-018 | `b/B-018-emergency-lock-ui` / PR #131, stacked on #36 | Added resilient runtime publication, explicit mount-error event, A-011 emergency-lock/session enforcement, confirmation-gated lock control, A-018 dry-run API sync and focused tests. GitHub Actions run #47243625285 passed. | Owner: browser-check `window.ULTRON`, mount-error fallback, confirmation, tool/AI revocation and reload behavior. |
| B-037 | `b/B-037-flashcards-from-pdf-selection` / PR #132, stacked on #64 | Added selected-text flashcard creation with source document/page provenance and Study Workspace behavior coverage. GitHub Actions run #47242593725 passed on the final head. | Owner: open a PDF, extract text, select a passage, create and review a flashcard, and confirm page/source metadata. |
| B-081 | `b/B-081-routine-history-dry-run-preview` / PR #134, stacked on #131 | Added local routine run history and a registered-tool dry-run preview with saved preview history, replay and delete controls. GitHub Actions run #47244461696 passed. | Owner: browser-check routine logging, effect display, replay and confirm no tool handler runs during preview. |

PRs #131, #132 and #134 remain draft and unmerged. CI passed for all three; owner browser verification remains a release gate.


## CI coverage follow-up — 2026-12-04

- PR #133 updates the default workflow to run on all branch pushes and pull requests targeting any branch, while preserving pinned actions and the secret scan. GitHub Actions run #47242773901 passed; PR #60 was closed as superseded.
- PR #133's workflow trigger changes and PR #131's session/tool revocation backend are handed to ChatGPT-A in the request table above; B-lane will wait for the A owner to confirm the contracts.
- B-037 PR #132 has a successful ULTRON checks run (#47242593725).
- B-018 PR #131 passed GitHub Actions run #47243625285 after fixing stale service-worker cache assertions.
- B-081 PR #134 passed GitHub Actions run #47244461696.


## Integration continuation — 2026-12-04

- B-018 was split into the standalone `codex/b-018-emergency-lock-ui` change; PR #141 merged as `c355aef78b6e4ab30a07a72bb1b2b92134bcf70c`. It uses the A-011 backend already on main and keeps the runtime initialization-order fix plus confirmation-gated UI. PR #131 was closed as superseded. The main tree passed checks #47317176722 and browser smoke #47317176930.
- PR #7 (`agent/chatgpt1/group-a`, Windows helper foundation / A-070) merged as `69c554f7d94c76d7bba8106819b78a6e535139b0`, preserving the branch. It was synchronized with main by merge commit `f1e167156af886a50c2b658fbe8b4577f9ed67ba`; no force-push was used. Windows `npm test`: 108 passed, 0 failed; `npm run sw:cache:check` passed; local Playwright fresh-context behavior smoke passed using Chrome. GitHub test run #47318894704 and Chromium smoke #47318894625 passed on the final head.
- PR #8 (Windows helper pairing/authentication, A-071) merged as `c1f13bb273e76e757bd2483d0441b8e8d0b9d286`, preserving its branch. It was synchronized with main by `2a5ab3b` and merged using the repository's auto-merge rule after all checks passed. Windows `npm test`: 118 passed, 0 failed; service-worker cache check and fresh-context Playwright passed locally. GitHub `test` #47319605618, Chromium smoke #47319605608, and Windows helper checks #47319605550 passed on final head `82cde4d`.
- PR #9 (Windows helper allow-lists/path safety, A-072) merged as `8a5134605246b7a97c7c52b4d1210f97ce4e7d97`, preserving its branch. A merge conflict in `tests/agent-windows-auth.test.mjs` was resolved by preserving the auth coverage and hostile Host-header regression with full response completion. Focused auth/path suite passed 18/18; full suite passed 126/126; cache check and local Playwright passed. GitHub `test` #47320156591, Chromium smoke #47320156697 and Windows helper check #47320156722 passed.
- PR #10 (Windows helper allow-listed actions, A-073) merged as `f68df9cb5f9c060f07bed022b05535ee47c8c7a1`, preserving its branch. Auth test overlap was resolved by retaining the main Host-header test's completed-response assertion. Full suite passed 134/134; cache check and local Playwright passed. GitHub `test` #47320591570, Chromium smoke #47320591547 and Windows helper checks #47320591830/#47320588418 passed.
- PR #11 (approval-gated screenshot capture, A-074) merged as `e7a79d725bfa1b633ee90f84bf25836c676196f8`, preserving its branch. The add/add conflict in `agents/windows/src/actions/action-error.js` was resolved in favor of main's shared safe error taxonomy; dispatcher uses that shared error class. Full suite passed 142/142; cache check and local Playwright passed. GitHub `test` #47321070354, Chromium smoke #47321070342, and Windows helper check #47321070350 passed.
- PR #12 (privacy-guarded clipboard wiring, A-075) merged as `fd0a35fbd992680756f983b00a67616bfc01c020`, preserving its branch. Its add/add conflicts were resolved using main's newer approval-gated, capped clipboard implementation that rejects secret-like reads; PR #12's dispatcher integration remains. Full suite passed 142/142; cache check and local Playwright passed. GitHub `test` #47321781458, Chromium smoke #47321781380 and Windows helper checks #47321781401/#47321773713 passed.
- PR #13 (tamper-evident local audit logging, A-076) merged as `6d0525cba4eaa7007b816fbaa49edd48bbc32a40`, preserving its branch. Its audit log, CLI, format documentation and behavior tests are the only PR-specific changes. Audit behavior tests passed 5/5; full suite passed 147/147; cache check and local Playwright passed. GitHub `test` #47322186514, Chromium smoke #47322186061 and Windows helper #47322186537 passed.
- PR #14 (deny-by-default action approval flow, A-078) merged as `e0db200aac1496c1511840908967edc9a4c23af2`, preserving its branch. The example config keeps clipboard reads blocked by default; an approval regression test verifies explicitly approved `clipboardRead` passes its flag to the handler. Focused approval/auth/server tests passed 23/23; full suite passed 160/160; cache check and local Playwright passed. GitHub `test` #47322837460, Chromium smoke #47322837512 and Windows helper #47322837597 passed.
- PR #15 (startup safety/reliability controls, A-079) merged as `093862f94c6e4bf6d6b95a7909f236bf77105146`, preserving its branch. Startup checks, emergency stop, setup/launch scripts, config/server changes and behavior tests were included. The approval manager retains the clipboard-read confirmation fix. Focused approval/auth/startup/reliability tests passed 32/32; full suite passed 169/169; cache check and local Playwright passed. GitHub `test` #47323294521, Chromium smoke #47323294680 and Windows helper #47323294649 passed.
- PR #16 (Windows helper integration review, A-080) merged as part of the sequential Windows chain. Its clipboard changes add strict UTF-8 decoding and a minimal child-process environment while preserving the public result shape, safe error codes and A-078 approval flag. Clipboard reads default to `ask`, filter secret-like contents, and are not retained in the approval queue; clipboard writes are checked before entering the queue. Focused adapter/clipboard/approval/environment tests passed 24/24; full suite passed 181/181; cache check and local Playwright passed. GitHub test #47324109731, Chromium smoke #47324109761, and Windows helper #47324109811 passed on its verified head.
- Branch inventory approval is still pending; preserve all integration branches until the owner approves the inventory table.


## Primary developer continuation — 2026-12-04

| Work | Branch / PR | Evidence | Next step |
| --- | --- | --- | --- |
| ORACLE Windows operating bridge | `agent/windows-helper-browser-bridge` / PR pending | Added a session-only pairing client, exact-origin CORS on the loopback Windows helper, offline allow-list for only `127.0.0.1:4317`, LIVE SYSTEMS connection/approval controls, natural commands for opening Notepad/Calculator and approved files/folders, and emergency-lock enforcement. GitHub Actions passed: 211/211 Node tests, service-worker fingerprint check, Windows helper tests, and Chromium smoke on head `3810e8eb3778ca679d88f1a31216834a01d5675d`. No physical Windows session has been tested by this developer. | Run CI and review browser smoke. Owner must install/start the helper, set up approved folders, and pair it locally before real desktop actions can be verified. |
| Duplicate historical report cleanup | `agent/cleanup-duplicate-phase-reports` / PR #143 | Six root-level phase reports were verified byte-identical to copies in `docs/archive/` and removed only from the branch; archived copies remain untouched. | Keep PR draft until CI passes; no branches or user data deleted. |
| Primary developer assignment | This branch | Updated repository ownership/workflow docs to replace the old ChatGPT-A/B lane split and Codex-only branch naming. | Other assistants remain optional isolated workers; primary developer controls integration. |


## Laptop startup hardening — 2026-12-04

- Added `scripts/start-oracle.ps1` as the Windows 11 launcher: validates Node.js 20+ and npm, installs dependencies only when `node_modules` is absent, starts ORACLE only when its health endpoint is not already responding, and waits for readiness before opening the browser.
- The launcher creates missing local Windows-helper config files from the checked-in safe examples, starts the helper in a separate minimized terminal, and checks its health endpoint. If the helper cannot start, ORACLE remains available and the launcher reports the issue.
- Pairing remains manual and session-only. The launcher does not read or display the pairing token, does not grant folder access, and does not change approval levels.
- Windows 11 execution still requires owner-side manual verification; automated CI cannot prove the actual laptop's Node installation, PowerShell policy, firewall, or app launch behavior.


## 30-task quality sprint — 2026-12-04

| Task | Branch / PR | Evidence / result | Remaining check |
| --- | --- | --- | --- |
| A-106 — Node 22 CI coverage | `agent/30-task-quality-sprint` | Main test workflow now runs a Node 20/22 matrix; `tests/ci-runtime-matrix.test.mjs` checks the matrix and required gates. | CI on the PR head. |
| B-093 — current status after merges | `agent/30-task-quality-sprint` | `docs/STATUS.md`, `docs/LAST-GOOD.md`, README, beginner guide and Windows setup/manual checklist now reflect PR #144 and #146 on main. | Merge the docs update; owner must still test their physical laptop. |
| B-101 — Lighthouse/PWA quality gate | `agent/30-task-quality-sprint` | Added `npm run pwa:check`, local manifest/service-worker audit, negative path-safety tests, Lighthouse score-budget evaluator, post-Pages Lighthouse workflow and release checklist. Lighthouse uses current performance/accessibility/best-practices/SEO categories; the removed legacy PWA category is replaced by project-owned checks. | CI must pass and the first Pages deployment audit must produce a report. |
| Windows launch docs alignment | `agent/30-task-quality-sprint` | README, beginner testing guide, Windows setup and manual checklist now describe the root launcher as the normal path and distinguish hosted CI from owner laptop testing. | Owner-side Windows 11 checklist remains open. |

The above changes are on a feature branch and are **not merged**. Do not treat branch-only implementation as shipped.


## Audit of existing Experience task PRs — 2026-12-04

Each item below has a successful `ULTRON checks` run on the recorded PR head. The implementation and tests exist on the named PR branch; they are **not merged to main** and still require ordered integration plus the listed manual owner checks in the original PR descriptions.

| Task | PR | CI run |
| --- | ---: | ---: |
| B-005 | #26 | 47146277744 |
| B-008 | #29 | 47146802033 |
| B-010 | #30 | 47147158876 |
| B-011 | #31 | 47147643452 |
| B-012 | #32 | 47147911543 |
| B-013 | #33 | 47148252692 |
| B-014 | #34 | 47148522733 |
| B-016 | #35 | 47148893080 |
| B-020 | #37 | 47149842893 |
| B-022 | #38 | 47150223602 |
| B-023 | #39 | 47150567958 |
| B-024 | #40 | 47151088086 |
| B-025 | #41 | 47156651662 |
| B-026 | #43 | 47152709890 |
| B-027 | #44 | 47153597921 |
| B-028 | #45 | 47153694660 |
| B-029 | #46 | 47154819590 |
| B-030 | #47 | 47154833957 |
| B-031 | #48 | 47155023852 |
| B-032 | #49 | 47155220666 |
| B-035 | #50 | 47156048285 |
| B-036 | #51 | 47156092176 |
| B-038 | #52 | 47157382428 |
| B-039 | #53 | 47157409106 |
| B-040 | #54 | 47157744048 |

This audit excludes PR #36 (B-017) because no successful check run was found, and stacked PRs #55–#59 because their current heads have no recorded workflow runs. Do not count those as validated. The 25 checked backlog tasks are marked implemented in `docs/BACKLOG.md`; this is not a statement that their code is shipped in `main`.


## 30+ task checkpoint — 2026-12-04

**31 implementation deliverables have now been completed and audited against their task PRs:**

- 25 existing B tasks listed in the table above have successful `ULTRON checks` on their exact PR heads.
- A-106, B-093 and B-101 are implemented in PR #148. Final-head Node 20 and Node 22 jobs both passed in run #47399552163; Playwright smoke passed in run #47399478891.
- The Windows helper browser bridge (PR #144) and one-click laptop launcher (PR #146) are merged to main.
- Native Windows startup verification is implemented in PR #147. Final-head ULTRON checks #47397372092, Playwright #47397372306 and Windows laptop startup smoke #47397372116 all passed.

**Integration state:** 2 of these 31 deliverables are already merged (#144 and #146). The other 29 remain in open PRs and are not shipped in main. PRs #147 and #148 are ready for review and mergeable; no merge was performed without an explicit owner instruction. Manual browser/device checks documented in the individual PRs remain pending. The first live Lighthouse run also awaits the PR #148 merge and next Pages deployment.


## UI overhaul & dangerous ULTRON identity — 2026-12-05

- Branch: `agent/ui-overhaul-ultron-mode` (synchronized with `origin/main` `fc8f8a8`).
- Unified `src/ui/futuristic.css` and `src/ui/premium-dashboard.css` around shared CSS design tokens, separating calm electric-cyan `ORACLE` mode from an angular crimson/obsidian tactical `ULTRON` mode (hazard header bar, diamond crosshair targeting reticle, molten plasma core, `⚠ ULTRON · OVERRIDE ARMED` posture pill, sharp tactical chat blocks, and matching drawer styling).
- Added `#hudStatusBar` (identity posture, live network status + quick toggle, `Compact HUD` toggle), `#emergencyBanner` / `#mountErrorBanner` visibility, message metadata (`YOU` / `ORACLE` / `ULTRON` + timestamp + `Copy` button without breaking `.m` text assertions), desktop dockable workspace (`DOCK` / `UNDOCK`), keyboard `role="tab"` arrow navigation, and inline Study Hub (`src/ui/study-hub-panel.js` with persistent Focus Timer & PDF viewer, interactive flashcard flip cards, and inline note/search/task forms without `prompt()`/`alert()`).
- Updated `src/ui/windows-agent-panel.js` to use an inline path field instead of `window.prompt()` and fixed diagnostics output mounting in `src/runtime/boot.js`.
- Verified with `tests/study-hub-panel.test.mjs`, `tests/windows-agent-panel.test.mjs`, full `npm test`, `npm run sw:cache:check`, `npm run pwa:check`, and `tests/e2e/smoke.mjs`.


## Security hardening continuation — 2026-12-05
- PR #171 merged as `bbbc381644bc11e4da08e5a8ec7d49b603432fe5`. Node 20/22, service-worker cache, PWA checks and Chromium smoke passed. Regression tests cover token-path denial, forged Host rejection, malformed JSON objects and malformed double-slash paths.
- Owner follow-up still required on the local machine: delete `agents/windows/pairing-token`, then restart the Windows helper so it creates a fresh token. Do not reuse the exposed token.


- Completed task: PR #171 merged as `bbbc381644bc11e4da08e5a8ec7d49b603432fe5`.
- Confirmed issue: `server/index.js` previously served arbitrary non-hidden repository files, including the Windows helper's generated `agents/windows/pairing-token`.
- Implemented a strict static allow-list for the app shell, service worker, manifest, two app icons, and files contained inside `src/`; helper files and other repository files are denied.
- Added exact loopback Host-header validation for `127.0.0.1:<server-port>` and `localhost:<server-port>` before API routing.
- Added a request-wide exception boundary and explicit JSON-object validation for `/api/chat`; malformed paths and null/array/scalar bodies have regression tests.
- Regression coverage is in `tests/server.test.mjs`; Node 20/22, service-worker cache, PWA and Chromium smoke checks passed on the final PR head/merge baseline.
- Owner follow-up: delete the old local `agents/windows/pairing-token` file and restart the Windows helper to generate a fresh token. This is a local action and is not performed by repository changes.

## Bilingual Hindi/English/Hinglish voice assistant - 2026-12-05

- Branch: `codex/voice-assistant-v1`, PR #173; merged as `66564c6ec874c16593eee339706f28a7b1a783ef`. Merged `origin/main` `e6a0f03` into the branch before merge; no rebase and no force-push.
- Consolidated the existing voice modules into one command path instead of duplicating them: `command-language.js` is the single English/Hindi/Hinglish command-alias normalizer, `reply-language.js` owns reply/recognition language state, and `voice-commands.js` owns stop, mute, hands-free, wake-phrase, review and barge-in controls.
- Voice features now include Hindi/Devanagari, Hinglish and English commands and spoken replies; adaptive recognition language that follows the last detected language; explicit "speak in Hindi/English/Hinglish" commands that update listening, replies and the saved per-mode profile together; conversation mode; push-to-talk; wake phrase; barge-in with a self-echo guard; review-before-run; voice picker; rate, pitch and volume controls; per-mode ORACLE/ULTRON voice profiles; localized errors and fallbacks; microphone denied/timeout handling; and a "Voice commands" help dialog.
- Voice controls stay in the main VOICE panel. The dashboard Settings tab no longer moves `#voiceLanguage`, `#responseLanguage` or `#speechRate` into `#settingsMount`, and its copy points back to the main panel.
- Local verification on the merged tree: `npm test` passed 348/348, `npm run sw:cache:check` passed with `oracle-618f368e8e06`, and `npm run pwa:check` passed 17/17. Fresh-service-worker Chromium smoke had no console errors and verified typed Hindi/Hinglish/English commands, preview run and cancel, wake-phrase persistence, ORACLE/ULTRON profile switching, denied-microphone fallback, the help dialog and reload persistence.
- GitHub evidence: PR #173 ULTRON checks run `47488642329` and Browser smoke (Playwright) run `47488642350` passed on head `e28a6fe8b5880bc60b8001d6c05c030d03a5af88`; Windows laptop startup smoke run `47488642331` also passed. Post-merge ULTRON checks run `47488758791` and Pages deploy/Lighthouse run `47488758602` passed on `66564c6`.
- The Playwright smoke now matches the voice layer's "Microphone access is blocked" copy. A docs-only follow-up fixes `docs/HANDOFF.md` invalid UTF-8 that broke the legacy Jekyll Pages build, and `tests/docs-encoding.test.mjs` guards all Markdown files against a repeat.

## Compact voice HUD polish — 2026-12-05

- Branch: `agent/ui-compact-voice-hud` (branched from `main` `5f5fc54`).
- Centered the `#mic` reactor core and added `#voiceOptionsToggle` (`Voice options`) so advanced voice controls (`Pitch`, `Volume`, `Voice` picker, checkboxes, `Cancel voice`, and `OPTIONAL WAKE PHRASE`) stay collapsed by default while keeping `#responseLanguage` and `#voiceLanguage` compactly accessible and keeping `#chips` and `#log` visible above the fold on desktop and mobile.

## UI glitch & runtime bugfix pass — 2026-12-05

- Branch: `agent/bugfixes-and-ui-glitches` (branched from `main` `4d528ba`).
- Fixed Lighthouse accessibility failure (`aria-hidden-focus`) by marking closed `#dashboardDrawer` as `inert` and `visibility: hidden` (restored on open/dock and synced on viewport resize), fixed `#dashboardToggle` so `PANELS` toggles docked/open state cleanly, and added `<meta name="description">` in `index.html` (Lighthouse SEO).
- Fixed stranded `OPEN MEMORY` toggle button in `src/ui/memory-dashboard.js` + `src/ui/premium-dashboard.js` so both the button and `#ultron-memory-dashboard` move together into `#memoryMount` (`Memory` tab).
- Fixed study reminder chat delivery (`oracle:reminder-due` event handled in `src/app/main.js`), emergency-lock Windows panel status synchronization (`src/runtime/boot.js` + `src/ui/windows-agent-panel.js`), and added a synthesis watchdog & upper-bound reset in `src/app/speech-output.js` so `#stopSpeaking` never remains stuck if `speechSynthesis` drops `onend`.
- Fixed CSS glitches across `src/ui/futuristic.css` and `src/ui/premium-dashboard.css`: adaptive `body.workspace-docked` grid rows without `grid-row: 4` overlap or bottom misalignment, balanced 3x2 `.drawer-tabs`, wrapping `Compact HUD` layout preventing vertical `#status` wrapping and truncated selects, 2-column expanded voice controls, ULTRON targeting reticle clearance above `#status`, reset `#voiceLanguage`/`#responseLanguage` `margin-left: 0`, disabled button styles, and compact `<=480px` mobile spacing keeping `#log` visible above `#f` on `360x640`.
- Verified with expanded `tests/speech-output.test.mjs`, `tests/windows-agent-panel.test.mjs`, `tests/e2e/smoke.mjs`, `npm test`, `tests/agent-windows-*.test.mjs` (88/88), `npm run sw:cache:check`, `npm run pwa:check`, and desktop/docked/mobile Playwright screenshot inspection after merging `origin/main` `48fb85e`.


## ChatGPT continuation — current repository verification (2026-12-05)

- Rechecked live main: `e3a95920f57482ef8f27e0f7837b65f66e495074`. PR #179 and #180 are merged; #177 and #174 are closed as superseded. The knowledge modules and current Study Hub integration are present on main.
- PR #183 and #185 are merged; task pause/resume checkpoint race fix is also present on main. Latest main runtime/security workflow run `47506047138` passed Node 20/22, service-worker cache verification, PWA readiness, Gitleaks and the stable required check; Pages deployment run `47506047160` succeeded.
- PR #78 remains open but stacked on an unmerged document-reader chain; PR #79 is closed/unmerged. Export code is not on main. Do not merge or cherry-pick it until dependencies, CSV formula injection, XML control characters, and browser export behavior are verified on a clean mainline port.
- PR #145 remains open and held for conflict/dependency review. PR #175 remains a task-journal foundation only, not runtime-wired and not a background execution system.
- Latest inventory snapshot: 154 branch refs, 85 open PRs. Branch deletion was not performed because the connected GitHub actions do not provide a safe branch-delete operation. Historical inventory rows remain preserved pending a complete per-branch diff/dependency audit.
- Owner manual laptop/Android checks remain limited to app opening and button/mode-toggle behavior; no claims of full hardware/provider verification.


## Current continuation — document-reader and laptop integration (2026-12-05)

- Verified main baseline: `51534539657cecec81cb69b2a9c901f64aacb4d4`. PR #193 added the pinned, locally vendored PDF.js foundation; PR #197 added cancellable batched PDF extraction with progress and partial-text preservation; PR #204 added IndexedDB-backed reading positions and bookmarks with local revision/tombstone metadata.
- PR #204 merged as `51534539657cecec81cb69b2a9c901f64aacb4d4`. Its Node 20/22, PWA/cache, secret-scan, Chromium and Windows startup checks passed. Main's ULTRON checks and GitHub Pages deployment also passed on this exact commit.
- CSV/TSV local table import/export and XLSX export are already on main from the separate Study Hub table workflow. This is not the same as importing arbitrary XLSX workbooks or extracting embedded tables from PDFs/Office files.
- PR #205 was based on the pre-bookmark mainline and became non-mergeable after #204 landed. Its DOCX/PPTX implementation is being ported to a fresh branch, `agent/office-readers-after-bookmarks`, so the document-store schema, bookmarks, citations, UI and service-worker assets can be integrated without overwriting #204.
- The Office reader port uses pinned local JSZip assets and local XML parsing. It reads text only; it does not execute macros, embedded objects or external links. It includes file-size, XML-size, archive-entry, slide-count and extracted-text limits. Do not merge until fresh Node 20/22, PWA/cache, secret-scan, Chromium and Windows checks pass on the integrated branch.
- PR #145 remains held: it is substantially behind and diverged from main. The current mainline already contains the Windows helper client/panel and a more recent launcher; no wholesale merge or cherry-pick from #145 is justified. The Office-reader integration adds only the needed launcher check for missing generated local reader assets.
- Still pending after Office integration: audit the remaining legacy reader PRs for features already on main, then decide whether XLSX workbook import, TXT/Markdown, OCR, summaries, explainers and read-aloud should be ported as isolated, tested features. No claim of OCR support for scanned PDFs.
- The owner's physical Windows laptop verification remains separate from CI. CI smoke tests do not prove that the owner's local install is updated or that every local button works.


## Final verified state after PR #206 — 2026-12-05

- Current main commit: `6fe9aca73a9edc80315ed4ee02e968dc9280145c`. PR #206 merged the local DOCX/PPTX readers, file-type-aware citations, JSZip vendoring, offline precache wiring, and the local-server vendor-asset allow-list.
- PR #206 passed Node 20 and 22 tests, PWA/cache checks, secret scan, Chromium browser smoke, and Windows startup smoke on its exact head `562ad191dc34d0d89bac87df6193cebeb8aaf67c`. The Windows smoke also removed a generated JSZip asset and verified that the launcher repaired it before startup.
- The browser smoke initially exposed that the local server did not serve `vendor/`. The final PR added a strict contained-subtree rule for `vendor/`, MIME types for WASM/Markdown assets, and regression coverage for traversal and symlink escape. It did not broaden static hosting to arbitrary repository paths.
- PR #205 was closed as superseded by #206. PR #203 was already closed as a duplicate of #197. Do not merge either old branch.
- The mainline reader set now includes local PDF extraction, cancellation/progress, IndexedDB page text/chunks/citations, reading positions/bookmarks, DOCX and PPTX text extraction. CSV/TSV table import/export and XLSX export remain available from the existing table workflow; arbitrary XLSX workbook import is still pending.
- Next reader candidates require clean-mainline, isolated ports: XLSX workbook import, TXT/Markdown, OCR, explainers, summaries and read-aloud. Historical PRs #61–#78 must be audited for overlap before any further port; no stacked branch should be merged wholesale.
- Mainline Pages build succeeded after #206. Confirm the deployment workflow completes on this exact main commit before treating the hosted app as updated.
- PR #145 remains held: it is diverged and behind main. Current main contains the newer Windows helper/runtime/panel and the Office-reader launcher asset-repair check. No wholesale cherry-pick is justified.
- Owner laptop verification remains a separate manual step. CI verifies the Windows runner, not the owner's local checkout or installed browser state.

- Deployment verification complete: Pages build/deployment run `47530304791` and deploy workflow run `47530305589` both succeeded for main commit `6fe9aca73a9edc80315ed4ee02e968dc9280145c`.


## Next reader increment — XLSX workbook import (2026-12-05)

- A clean-mainline branch `agent/local-xlsx-workbook-import` is adding arbitrary local XLSX workbook import to Study Hub. It reuses the pinned JSZip vendor already on main, but does not reuse the historical #69 parser unchanged.
- The parser uses the shared DTD/entity-rejecting XML parser, strict internal worksheet relationship resolution, archive-entry/XML/cell/dimension/text limits, and reads formula cached values only. It never evaluates formulas, macros, embedded objects or external links.
- Multi-sheet imports are persisted with one localStorage write through `documentStore.addMany`, so invalid sheets or capacity failures do not leave partial imports.
- This increment is not merged until Node 20/22, PWA/cache, secret scan, Chromium and Windows startup checks pass.


## XLSX import merged — 2026-12-05

- PR #209 merged as `375ee0959e1ea9244c0d75e918d77ac203b209b9`. Study Hub now imports local multi-sheet XLSX workbooks into separate local tables using the pinned JSZip runtime.
- PR #209 passed Node 20/22, PWA/cache, secret scan, Chromium browser smoke and Windows startup smoke. The Chromium smoke generated a real XLSX ZIP, imported two sheets through the actual local JSZip asset, and verified cached formula values were stored as text.
- Import safety: 25 MB compressed file, 10,000 archive entries, 100 sheets, 10,000 rows/sheet, 256 columns, 500,000 cells, 20 MB/XML part, 50 MB aggregate XML and 5 MB extracted text. DTD/entity declarations and unsafe/external worksheet targets are rejected. Formulas are not evaluated; cached values only.
- The old #69 stacked spreadsheet-reader branch was not merged; the current implementation was written as a clean-mainline port and uses the hardened Office XML parser and current Study Hub table store.
- Current mainline reader scope: PDF extraction/progress/citations/bookmarks, DOCX/PPTX text, XLSX workbook import, CSV/TSV table import, CSV/XLSX export. TXT/Markdown, OCR, explainers, summaries and read-aloud remain pending audit/port.
- Mainline Pages build/deployment is running for this merge; confirm success before treating hosted app as updated.


## TXT / Markdown reader hardening — 2026-12-05

- Clean-mainline branch: `agent/local-text-markdown-reader`; base is current `main` at `a41cf4f4a45d5462b2ee6b5f1abd1c7d02797036`.
- The implementation imports local `.txt`, `.md`, and `.markdown` files into the existing IndexedDB document library as one logical section. It requires valid UTF-8, strips a leading BOM, normalizes CRLF/CR, rejects NUL/binary-looking and empty content, and enforces a 5 MB limit. Markdown remains plain text and is never rendered as HTML.
- Added behavior tests in `tests/text-reader.test.mjs` for normalization, supported formats, invalid inputs, binary/empty files, malformed UTF-8, and size limits.
- Added an offline regression assertion in `tests/pwa-readiness.test.mjs`; `src/study/text-reader.js` is now included in the app-shell precache and the service-worker cache fingerprint was refreshed.
- Added `docs/TEXT-MARKDOWN-READER.md`.
- No merge has been performed. Required Node 20/22, PWA/cache, secret-scan, Chromium and Windows startup checks must pass on the final PR head before integration. Manual browser verification remains pending.


## Documentation task — Human-Like Digital Assistant requirement (2026-12-06)

- Added `docs/ORACLE-HUMAN-LIKE-ASSISTANT-REQUIREMENTS.md` as the detailed product requirement for ORACLE's human-like interaction, unified intelligence, owner-authorized laptop operation, graduated autonomy, API-independent core, local-first capability, safety and acceptance criteria.
- Linked the requirement from `docs/MASTER-BRIEF-v2.0.md` and `docs/ORACLE-MASTER-ROADMAP.md`; added HL-001 through HL-010 planning items to `docs/BACKLOG.md`.
- Documentation-only change on `agent/oracle-human-like-assistant-requirements`. No application code or runtime behavior changed; no tests or device behavior are claimed as verified by this task.
- Resume: review the diff, run the repository's documentation/Markdown checks if available, then open a PR. Implementation should begin with unified-core and dedicated local-runtime design, not unrestricted OS access or a stack rewrite.
