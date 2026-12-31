# Current verified baseline — 2026-12-31 (after PR #295; ORACLE / ULTRON UI workspace polish)

This checkpoint supersedes the earlier 2026-12-31 notes below. For the short developer handover, see [HANDOVER.md](HANDOVER.md).

- Verified `main`: `117e4c3fe4833697da946624ff4b408a7cbb930d` (PR #295 squash-merge, `feat(windows): wire W-003..W-006 local voice and W-018 browser session end-to-end`), on top of `7abd812` (PR #294), `aee787e` (PR #293), `f35f41d` (PR #292), and `99f2948` (PR #291).
- Current branch `agent/ui-workspace-polish`: Polishes the ORACLE / ULTRON workspace across desktop (`1280×800`) and mobile (`390×844`) — single-line `38px` `<select>` dropdowns, single-row scrollable drawer tab bar with frosted scrim and `100vw` mobile sheet, 2×2 Study Hub KPI grid, clean secondary `Details ▾` telemetry ribbon without top-bar overflow, monochrome `⟡` rail icon & automatic `Core` active-state reset, structured `help` section badges with dynamic contextual follow-up pills and top scroll fade, and pure crimson ULTRON voice orb & mobile prompt glyph. Local verification: `npm.cmd test` **665/665**, `sw:cache:check` `oracle-22fb04a5c386`, `pwa:check` **17/17**.
- Open PRs alongside this branch: 3 own docs PRs (#272, #269, #254) plus 3 Dependabot PRs (#282, #246, #245). Closed-unmerged branches await owner inventory approval. No `LICENSE` file. Rotate the local Windows helper pairing token.

---

# Historical baseline — 2026-12-31 (after PR #294; W-003..W-006 & W-018 end-to-end integration)

This checkpoint supersedes the earlier 2026-12-31 notes below. For the short developer handover, see [HANDOVER.md](HANDOVER.md).

- Verified `main`: `7abd81227f64b07ca7e567caac5369381b5c05d0` (PR #294 squash-merge, `feat(ui): remove classic theme, fix Compact HUD menu toggle, and send no-cache headers`; PR head `520a892`), on top of `aee787e` (PR #293), `f35f41d` (PR #292), and `99f2948` (PR #291). PR #294 passed all 6 CI checks.
- Current branch `agent/w-voice-browser-integration`: Wires `W-003`–`W-006` (offline local voice pipeline) and `W-018` (safe existing-profile browser-session automation) end-to-end through `capability-broker.js` (`browser` + `voice` scopes), `dispatcher.js`, `adapter.js`, `approval-manager.js`, `approval-levels.json`, `windows-agent-client.js`, and the `Live Systems` UI panel (`windows-agent-panel.js`).
- Open PRs after this merge: 3 own docs PRs (#272, #269, #254) plus 3 Dependabot PRs (#282, #246, #245). Closed-unmerged branches await owner inventory approval. No `LICENSE` file. Rotate the local Windows helper pairing token.

---

# Historical baseline — 2026-12-31 (after PR #293; classic theme removed & Compact HUD Menu fixed)

This checkpoint supersedes the earlier 2026-12-31 notes below. For the short developer handover, see [HANDOVER.md](HANDOVER.md).

- Verified `main`: `aee787e2ef11f111901ae368b77f6dd61c4ec991` (PR #293 squash-merge, `feat(ui): full-bleed ChatGPT-class ORACLE workspace with single top bar and unclipped Home`; PR head `d8a7f49`), on top of `f35f41d` (PR #292) and `99f2948` (PR #291). PR #293 passed all 6 CI checks.
- Current branch `agent/ui-remove-classic-fix-compact-menu`: Removes the legacy `classic` skin and `#themeToggle` completely (auto-clearing any old `oracle-ui-theme=classic` preference), fixes the `Compact HUD` sidebar so the `☰` Menu button remains visible and smoothly opens/closes the `232px` labeled menu inside Compact HUD, and adds `cache-control: no-cache` on static file responses in `server/index.js`.
- Open PRs after this merge: 3 own docs PRs (#272, #269, #254) plus 3 Dependabot PRs (#282, #246, #245). Closed-unmerged branches await owner inventory approval. No `LICENSE` file. Rotate the local Windows helper pairing token.

---

# Historical baseline — 2026-12-31 (after PR #292; full-bleed UI PR ready)

This checkpoint supersedes the earlier 2026-12-31 and older notes below. For the short developer handover, see [HANDOVER.md](HANDOVER.md).

- Verified `main`: `f35f41db0decc0d4d06d2215942b349be0efe061` (PR #292 squash-merge, `feat(windows): W-003..W-006 local voice pipeline, W-018 browser session, W-039 rollback planner, W-040 checklist`; PR head `8cd211e`), sitting on `99f2948` (PR #291 flagship Home/Chat UI + `src/ai/local-assistant-reply.js`). PR #292 passed all 7 CI checks.
- Current branch `agent/ui-fullscreen-chatgpt`: Full-bleed ChatGPT-class desktop workspace redesign built from zero over the open canvas — single unified `50px` top bar, flush full-height labeled sidebar (`232px`), zero nested wireframe boxes, editorial unboxed assistant replies, quiet bottom voice/mic row with custom sliding toggle switch (`#hands`), unclipped 3×2 Bento Home View with subtitles, purposeful `Compact HUD` / `Expand HUD` focus mode, ChatGPT-first history hydration, XSS-safe inline code rendering (`` `code` ``), and full smart greeting routing for `hi`/`hello`/`hey`.
- Local verification: `npm.cmd test` **661/661**, `npm.cmd run pwa:check` **17/17**, live Chromium verification across `1280x800` (single top row, zero bottom clipping, Compact/Expand HUD) and `360x640` mobile (zero overflow, `#log` above `#f`) with 0 console/network errors.
- Open PRs after this merge: 3 own docs PRs (#272, #269, #254) plus 3 Dependabot PRs (#282, #246, #245). Closed-unmerged branches await owner inventory approval. No `LICENSE` file. Rotate the local Windows helper pairing token.
- Next (owner approval/device required): `W-037`/`A-009` encryption at rest, `A-006` per-install API token, and physical laptop checks in `docs/agent-windows/manual-checklist.md` (`W-040`).

---

# Historical baseline — 2026-12-31 (after PR #291; PR #292 ready)

This checkpoint supersedes the 2026-12-19 and older notes below. For the short developer handover, see [HANDOVER.md](HANDOVER.md).

- Verified `main`: `99f2948d0264233fdaf5ff1b0f19c5a4f8cc2374` (PR #291 squash-merge, `feat(ui): Home redesign with greeting hero, tile quick-actions and live right dock`; PR head `1c9b9a0`), on top of `a5a446b` (PR #290) and PRs #285–#289. PR #291 passed all 6 CI checks (`chromium-smoke`, `secret-scan`, `test`, `test-runtime (22)`, `test-runtime (24)`, `windows-startup`).
- New on `main` (PR #291): 2-state Home View ↔ full-height Gemini/ChatGPT-style Chat View (`src/ui/shell/home-experience.js`), background-only luminous eclipse neural core (`src/ui/shell/intelligence-core.js`), capture-phase chat auto-scroll fix, `Ctrl+K` Quick Command Palette, contextual follow-up chips, persisted accent color swatches (`Cyan`/`Violet`/`Emerald`/`Amber`), expanded left-rail profile/status card, frosted drawer polish, and bilingual English/Hindi/Hinglish local assistant brain (`src/ai/local-assistant-reply.js`) with XSS-safe bold rendering.
- Integration PR #292 (`agent/w-003-006-018-039-runtime`, synced cleanly with `origin/main` `99f2948`): adds `W-003`–`W-006` headless local voice pipeline (`agents/windows/src/voice/local-voice-pipeline.js`), `W-018` safe browser-session automation (`agents/windows/src/actions/browser-session.js`), `W-039` release manifest/rollback verifier (`agents/windows/src/installer-rollback.js`), and refreshes `docs/agent-windows/manual-checklist.md` (`W-040`, owner physical laptop checks remain `UNTESTED`).
- Local verification (combined PR #291 + PR #292 tree): `npm.cmd test` **660/660**, `npm.cmd run sw:cache:check` `oracle-9131e25251e5`, `npm.cmd run pwa:check` **17/17**.
- Open PRs after PR #292 merges: 3 own docs PRs (#272, #269, #254) plus 3 Dependabot PRs (#282, #246, #245). Closed-unmerged branches await the owner's approved inventory before deletion. No `LICENSE` file. Rotate the local Windows helper pairing token.
- Next (owner approval/device required): `W-037`/`A-009` encryption at rest, `A-006` per-install API token, and physical laptop checks in `docs/agent-windows/manual-checklist.md` (`W-040`).

---

# Historical baseline — 2026-12-19 (after PR #280)

This checkpoint supersedes the 2026-12-18 and older notes below. For the short developer handover, see [HANDOVER.md](HANDOVER.md).

- Verified `main`: `35292f790ac3c3630ab930b36a1d7345299d7213` (PR #280 squash-merge, `feat(ui): Jarvis holographic HUD as default skin with classic fallback`; PR head `c1b6b7c`), on top of `16035aa` (PR #279, W-031 proactive scheduler) and `22c38a4` (PR #278 cinematic neural core). PR #280 passed `chromium-smoke`, `secret-scan`, `test`, `test-runtime (22)`, `test-runtime (24)` and `windows-startup`.
- New in `main`: Jarvis-style holographic HUD default shell (`src/ui/jarvis-hud.css`) covering header/HUD status, reactor core, chat, drawer, Study Hub, Windows, approval, memory and Neural Universe panels; persisted `oracle-ui-theme` toggle (`src/ui/theme-controller.js`) with the prior look available as `classic`. ORACLE/ULTRON dual identity, English/Hindi/Hinglish voice, Study Hub data and every existing feature remain intact.
- Local verification: `npm.cmd test` **620/620**, `npm.cmd run sw:cache:check` `oracle-d1bdef687fe5`, `npm.cmd run pwa:check` 17/17, browser check of default/persisted/classic/ULTRON skin states with no console errors.
- Open PRs: 4 own (#274, #272, #269, #254) plus 2 Dependabot (#245, #246). Closed-unmerged branches await the owner's approved inventory before deletion. No `LICENSE` file. Rotate the local Windows helper pairing token.
- Next: Windows local speech/wake pipeline (`W-003`–`W-006`); browser session automation & web research (`W-018`–`W-022`); auth/encryption owner decision (`A-006`, `A-009`).

---

# Historical verified baseline — 2026-12-18 (after PR #275)

Superseded by the 2026-12-19 block above; retained for history.

- Verified `main`: `882647031a56a78efc410644a4659e145c0aa75e` ("feat(ui): complete Project ORACLE Spatial Living Intelligence redesign", PR #275), sitting on `45d931f` (PR #273, `W-034`/`W-035`/`W-038`), `dca02c8` (PR #271, `W-029`/`W-030`/`W-036`), `e18931c` (PR #270, `W-025`/`W-026`), `0d2960d` (PR #268, docs refresh to `d7f676e`), and `d7f676e` (PR #266, `W-016`). PRs #266–#275 passed required CI workflows (`agent-windows` where triggered, `chromium-smoke`, `secret-scan`, `test`, `test-runtime (22)`, `test-runtime (24)`, `windows-startup`).
- Local verification on 2026-12-18: `npm.cmd test` **610/610**, `sw:cache:check` `oracle-f71cce3dcdcc`, `pwa:check` 17/17.
- Main now includes: Complete Project ORACLE Spatial Living Intelligence Command Center (`src/ui/shell/themes.css`, `intelligence-core.js`, `nav-rail.js` with Projects/Research/Automation workspaces, `status-layer.js` with real AI/Task pills, `context-detector.js` including `coding` workspace, `neural-universe.js` with real `personalMemory` + Project clusters, `task-dashboard.js`, and expandable conversation history + `thinking` state in `src/app/main.js`) preserving ORACLE/ULTRON dual identities, pause-on-hidden/reduced-motion/low-power animations, live Tasks dashboard with restart-recovery acknowledgement & idempotent retry/verification (`W-027`, `W-028`, `B-006`/`B-007`), and responsive zero-overflow `360/390/414px` mobile layouts; personal & adaptive preference memory (`W-025`, `W-026`); autonomy profiles, standing permissions & 6-sensor indicators (`W-029`, `W-030`, `W-036`); local intent router, priority resource scheduler & offline capability matrix (`W-034`, `W-035`, `W-038`); voice assistant with global hotkey & tray wake fallback (`W-008`); multi-provider AI gateway with per-model consent & online-vision disclosure (`W-016`); bounded API rate limiting and threat model; approvals with scoped decision history; emergency lock; Windows helper with native tray/login-startup host & supervisor (`W-002`), typed capability broker & scope revocation (`W-009`), window discovery/focus/graceful close (`W-010`), validated UI Automation & controlled input (`W-011`), approved file search (`W-012`), header-parsed local photo/gallery search (`W-013`), previewable/reversible file copy/move/rename/undo ops (`W-014`), screenshot/clipboard controls (`W-015`), local WinRT OCR/screen context (`W-016`), and notifications/CoreAudio/user settings (`W-017`); Study Hub with exam planner, focus timer, streaks, quiet-hours reminders (`B-044`), CSV import/export, non-destructive DOCX/XLSX/printable PDF report exports (`B-065`), `v2` backup migration/rollback, PDF/DOCX/PPTX/XLSX/TXT readers, bilingual OCR, approved folder search, extractive aids, knowledge search, and tracked lockfile/CI.
- Still missing or unverified: Windows offline wake-word/STT/TTS pipelines (`W-003`–`W-007`), browser session automation & web research (`W-018`–`W-022`), per-install API token (`A-006`), encryption at rest (`A-009`), Android companion, wearables, live external provider calls, and physical owner-device GUI/tray/WinRT interaction checks.
- Open PRs: 6 (#274, #272, #269, #254 `automation/portable-agent-ownership`, #245 `tesseract.js-core`, #246 `tesseract.js` 7.0.0 failing tests). Approved merged refs `b/B-100-service-worker-cache-automation` and `phase-4-9/mega-build` were deleted; closed-unmerged branches await a fresh inventory audit.
- Risks: the owner should rotate the local Windows helper token; no `LICENSE` file; `W-001`–`W-040` defines the Windows-native first target (22/40 W tasks complete, 67/102 B tasks complete).
- Next: Windows local speech/wake pipeline (`W-003`–`W-006`); browser session automation & web research (`W-018`–`W-022`); auth/encryption owner decision (`A-006`, `A-009`).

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

# Current repository review — 2026-12-05 (after PR #191)

**Verified main commit:** `95ee5365e367208496efe77a3966948fa1b0573c`  
**Current delivery:** PR #191 merged and deployed; local CSV/TSV table import and CSV/XLSX export are available in Study Hub. General document extraction remains incomplete.

## Current priority decisions

1. **Document readers (#61–#78):** do not merge the historical stack wholesale. Its prerequisite chain #54–#59 is blocked at #54, which is dirty against current main. PR #61 is a reasonable first isolated port, but its generated PDF.js assets must be present in the Pages artifact. The existing Pages build currently uploads the root without running npm install; simply adding a postinstall hook is insufficient. Preserve the existing Node 20/22 test matrix, service-worker cache check, PWA readiness and pinned secret scan. Continue #62–#77 only after the PDF.js asset and offline extraction path pass. Reconcile #78 with the already merged #191 table workflow.
2. **Windows launcher (#145):** keep held. Current main already includes Node version validation, dependency installation, app/helper health polling, service reuse, optional helper startup and no-helper fallback. Current main also contains the helper's explicit loopback-origin/CORS preflight allowlist and offline fetch allowlist. PR #145 is dirty/non-mergeable; no wholesale merge is justified.
3. **Security/reliability:** PR #190 task-journal runtime integration is also dirty against main. Audit and port only isolated, non-conflicting changes; do not label the journal as durable background execution or allow automatic task resumption.
4. **Regression/deployment:** require the current CI matrix, PWA/cache checks, secret scan, browser smoke where applicable, and Pages/Lighthouse deployment checks on each implementation slice. Repository connector inspection does not constitute local or physical-device testing.
5. **Documentation:** this checkpoint supersedes older notes below where they say #191 is unmerged or main lacks the table workflow. Keep historical entries for audit trail, but do not treat them as current status.

## Document-reader dependency map

- #61 local PDF.js vendoring; #62 cancellable batched PDF extraction; #63 IndexedDB text persistence; #64 page-referenced chunks; #65 citations; #66 reading positions/bookmarks.
- #67 DOCX; #68 PPTX; #69 XLSX/CSV reader; #70 TXT/Markdown; #71 local English/Hindi OCR; #72 OCR quality/progress.
- #73 and #74 are overlapping paragraph-explainer approaches; #75 and #76 are overlapping summary approaches. Choose one approach after reviewing current AI-composer contracts and avoid duplicate UI.
- #77 read-aloud; #78 table export. #78 overlaps #191's safe CSV/XLSX export core and must be reconciled.
- The #54–#59 prerequisite branch chain is not safe to merge wholesale; #54 is dirty against current main. Rebuild required document-reader dependencies on current main rather than pulling unrelated stacked Study Hub changes.

# ORACLE / ULTRON — Project Status

**Master brief:** [MASTER-BRIEF-v2.0.md](MASTER-BRIEF-v2.0.md)  
**Repository:** roshangond7107-jpg/Ultron  
**Reviewed branch:** main  
**Reviewed commit:** 244fe68f7eecc620d4475b02beaf349d54d78785
**Application version in package/runtime:** 0.8.0  
**Review date:** 2026-12-06

## Executive status

The current main branch contains a modular browser-based PWA, a Node.js same-origin AI gateway with OpenAI/Claude/Gemini/Grok adapters, task-aware routing and explicit per-provider opt-in, a local-first Study Hub, an approval centre for task/device actions, per-command allow/ask-first/block controls, a temporary offline-by-default network gate, and a confirmation-gated emergency lock. The Windows helper browser bridge and Windows 11 one-click launcher are integrated. PR #151 merged provider-specific consent, PR #152 merged the device-readiness panel, PR #180 consolidated CI, PR #179 added local knowledge search, PR #183 hardened speech queue completion, and PR #185 hardened permission and static-file boundaries. The final PR #185 head passed 391/391 tests on Node 20/22, service-worker cache verification, PWA readiness 17/17, Gitleaks, Chromium smoke and Windows startup smoke. PR #150 adds the multi-provider router, approval-centre integration and passive device profiles. Device profiles are readiness metadata only: account pairing, encrypted sync, Android agents, wearable pairing and task handoff are not implemented. Live external provider calls are not validated because no provider credentials are configured. Durable background recovery, universal document parsing/OCR, embedding-model generation, source-grounded answer generation and specialised agents remain unimplemented or partial.

The historical 67/67 test baseline is inventoried in [TEST-INVENTORY.md](TEST-INVENTORY.md); the current CI suite is 391 tests. PR #146's Windows launcher checks Node.js 20+, starts/reuses the app and helper, and waits for health endpoints. A native Windows CI workflow has tested the launcher on a GitHub-hosted Windows runner. The owner confirmed the latest UI opens and tested buttons respond on the Windows laptop; Android buttons and several features also work. This is a limited manual smoke test, not exhaustive verification of microphone/camera permissions, provider credentials or wearable hardware. No claim is made that all project requirements are complete.

## Current continuation review — 2026-12-05

- PR #179 (knowledge search) and #180 (stacked-PR CI/Gitleaks) are merged; predecessor drafts #177 and #174 are closed as superseded. The current main tree contains the five knowledge modules and Study Hub integration.
- PR #183/#185 speech and security fixes are merged. The task pause/resume race fix is also on main at the reviewed commit above.
- CSV/XLSX table export remains deliberately unmerged: PR #78 is stacked on the unmerged document-reader chain; PR #79 is closed/unmerged. The current main tree has no export module. Do not transplant the export UI alone; first reconcile its document-store/JSZip dependencies and retain CSV formula-injection and XML-control protections.
- PR #145 (Windows launcher hardening) remains open and held for conflict/dependency review. PR #175 is an optional task-journal foundation only; it is not wired into the runtime and must not be described as durable background execution.
- Repository snapshot: 154 branch refs and 85 open PRs. Branch deletion was not performed; the connected GitHub actions available in this workflow do not expose a safe branch-delete operation.

## Verified repository baseline

- `main` points to `e3a95920f57482ef8f27e0f7837b65f66e495074`. PR #185 remains the security baseline; the latest commit also fixes a task pause/resume checkpoint race and refreshes the service-worker cache fingerprint (`oracle-6ccabe6e174d`). The latest main push passed the Node 20/22 runtime matrix, service-worker cache check, PWA readiness, and Gitleaks (run `47506047138`). PR #183 made the speech watchdog race-safe; PR #185 hardened sensitive permission aliases and static-file symlink containment. The final PR #185 head passed 391/391 tests on Node 20 and Node 22, the service-worker cache check (`oracle-886274154deb`), PWA readiness (17/17), Gitleaks, Chromium smoke and Windows startup smoke.
- The root contains `index.html`, `src/`, `server/`, `agents/windows/`, `tests/`, `sw.js`, `package.json`, and GitHub workflows.
- `package.json` reports version `0.8.0`, uses ES modules, and defines `npm test` as `node --test`.
- `index.html` loads the modular app entry point in `src/app/main.js` and runtime modules in `src/runtime/boot.js`.
- Core Study Hub data remains local-first in `localStorage` through `src/study/study-workspace.js`; the separate knowledge index uses IndexedDB through `src/study/knowledge-store.js`. Neither provides cross-device sync.
- The server-side AI gateway is optional. No provider or paid API is enabled by default; each configured provider requires a browser-local, model-bound opt-in before chat requests are sent.
- GitHub Actions runtime/security checks run on pull requests to all target branches; Chromium smoke runs on pull requests to `main`, and PR #147's native Windows startup smoke workflow is present on `main`.
- `docs/LAST-GOOD.md`, `docs/OWNERSHIP.md`, `docs/HANDOFF.md`, `docs/API-CONTRACT.md`, `docs/STATUS.md`, `docs/BACKLOG.md`, `docs/TEST-INVENTORY.md`, and the consolidated archive are present on main.

## Consolidated historical phase record

### Phase 1 — baseline audit and ORACLE / ULTRON modes
The historical audit describes a lightweight single-page HTML/CSS/JS app, localStorage, speech APIs, runtime helpers and a service worker. It identified UI layout, data-backup validation, command coverage, cache-versioning and browser-permission gaps. The phase report records a persistent mode manager, UI toggle, natural-language mode commands and shared existing data. It also records the safe arithmetic parser and localStorage reliability work.

### Phase 2 — dashboard
The historical UI report records a red/black premium dashboard, a slide-out workspace with Live Systems, Memory, Settings and Diagnostics, quick actions, improved chat layout, mobile/laptop styling, focus states and reduced-motion support. It reports a successful historical GitHub Actions run. Actual viewport, screen-reader and device walkthroughs were not verified in the report.

### Phases 3–7 — student features, offline support and backup
The historical report records contact commands and confirmation-gated call/SMS/WhatsApp handoffs; calendar and notification commands; lesson mode; study-session tracking; weak-topic summaries; versioned backup/restore; and a service-worker cache update. It reports historical successful GitHub Actions runs, while explicitly leaving real browser, voice, notification, wake-lock and handoff checks outstanding.

### Phase 3 foundation — modular scaffolding
The foundation report records a mode manager, namespaced memory adapter and allow-listed tool registry. It explicitly says these modules were scaffolding and were not imported into the active legacy page at the time of that report. Current tree inspection shows a newer modular runtime entry point in `src/runtime/boot.js`; this older report is historical, not a description of the entire current tree.

### Phases 4–9 — modular runtime and AI gateway
The historical integration report records `src/runtime/boot.js`, local conversation history, read-only memory dashboard, identity profiles, provider-neutral AI engine, same-origin Node gateway, opt-in local memory retrieval, approval-gated tool orchestration, diagnostics and browser capability detection. It explicitly states that cloud sync, login, autonomous background agents and default AI-provider configuration were not implemented. It also contains older UI/cache claims that conflict with later phase reports (for example accent colors and cache versions). Treat those details as historical and defer to current source for present behavior.

## Feature inventory against Master Brief v2.0

Status meanings: **Partial** = a useful subset exists, but material requirements remain; **Stub** = scaffolding only; **Missing** = no meaningful implementation found in the reviewed tree.

| # | Requirement | Status | Evidence and gaps |
|---|---|---|---|
| 1 | Identity and modes | Partial | `src/ai/identity-profiles.js`, `src/core/mode-manager.js`, `src/runtime/boot.js`, `index.html`. ORACLE/ULTRON profiles and mode persistence exist; mode sharing is local to the current browser, not a multi-device shared configuration. |
| 2 | Multi-device ecosystem | Partial (readiness only) | `src/runtime/device-profile.js` passively classifies desktop, phone and tablet roles. The Live Systems panel reports local session state and explicitly shows remote devices as not paired. Account pairing, encrypted sync, Android companion app, wearable pairing and task handoff are not implemented. |
| 3 | App and device control | Partial | `index.html`, `src/runtime/device-capabilities.js`, `src/tools/tool-registry.js`, `agents/windows/src/`. Some browser commands and explicit handoffs exist; no general supported-app automation or full Windows/Android control. |
| 4 | Communication | Partial | `index.html` includes contact and confirmation-gated handoff flows. No verified official WhatsApp/Telegram API integration or direct message delivery is present. |
| 5 | AI intelligence | Partial (multi-provider routing integrated) | `src/ai/provider-router.js`, `src/ai/provider-consent.js`, `server/ai-provider-registry.js`, `server/index.js`. OpenAI, Claude, Gemini and Grok adapters, task routing, manual selection and model-bound per-provider opt-in/revocation are implemented. No provider is configured by default; live external calls and local LLM inference are not validated. Bilingual English/Hindi/Hinglish voice commands and replies are implemented in `src/app/command-language.js`, `src/app/reply-language.js`, `src/app/voice-session.js` and `src/app/speech-output.js`; installed voices and recognition quality remain browser/device-dependent. |
| 6 | File/document intelligence | Partial | `src/ui/premium-dashboard.js`, `src/study/study-workspace.js`, `index.html`, `sw.js`. User-selected PDF viewing and page/bookmark metadata are present. General PDF text extraction, text search and read-aloud are unavailable in the current app, consistent with the README. DOCX/PPTX/XLSX parsing, OCR, source/page-grounded answers and cross-device approved-folder search are not implemented. |
| 7 | Background agent system | Stub | `src/agents/agent-orchestrator.js`. Plans execute synchronously after approval; no persistent queue, pause/resume/cancel, restart recovery or completion notifications. |
| 8 | Personal knowledge brain | Partial | `src/memory/memory-store.js`, `src/memory/context-retrieval.js`, `src/study/knowledge-schema.js`, `src/study/knowledge-store.js`, `src/study/knowledge-chunker.js`, `src/study/knowledge-retrieval.js`, `src/ui/study-hub-panel.js`. Local source-backed chunk and optional embedding storage, BM25 retrieval, and hybrid scoring when a query vector is explicitly supplied are present. No embedding model is installed or generated, no source-grounded answer generation or knowledge graph is integrated, and no cloud sync exists. |
| 9 | Study and productivity | Partial (substantial foundation) | `src/study/study-workspace.js`, `src/ui/premium-dashboard.js`, `tests/study-workspace.test.mjs`. Tasks, notes, timetable, reminders, exams, flashcards, mistakes, lessons, quiz results, sessions, PDF metadata, planner, revision schedule, analytics and backups exist. Preserve and regression-test these features; richer import/export, content generation and migration coverage remain. |
| 10 | Security and privacy | Partial | `server/index.js`, `src/tools/tool-registry.js`, `src/agents/agent-orchestrator.js`, `src/ui/approval-center.js`, `src/security/permissions.js`. Server-side secrets, same-origin checks, input limits, per-command allow/ask-first/block settings, explicit task/device approvals and local audit controls exist. Device authentication, encrypted sync/storage, full revocation, sandboxing and a complete emergency-disconnect protocol remain incomplete. |
| 11 | Task orchestrator and specialised agents | Stub / Partial | `src/agents/agent-orchestrator.js`, `src/tools/tool-registry.js`. A bounded allow-listed plan executor exists; specialised research/file/browser/study/communication agents and result verification pipeline do not. |
| 12 | Recommended additional features | Partial | Some quick actions, local search, permission prompts, device capability reporting and approval-gated tools exist. Device locator, universal search, routine builder, task dashboard, persistent history and cross-device clipboard are not complete. |
| 13 | User experience | Partial | `index.html`, `src/ui/premium-dashboard.js`, `src/ui/premium-dashboard.css`, `src/ui/approval-center.js`, `src/runtime/boot.js`. Responsive dashboard, mode toggle, bilingual voice panel with wake phrase, command review and per-mode voice profiles, approval centre, provider consent controls and passive device readiness state exist. Physical laptop/Android accessibility, real provider credentials and wearable pairing still require validation. |

## Validation and release gates

- No new application code was changed in this documentation consolidation.
- Historical validation for the superseded docs PR #18 passed in run `47131401044`; this refreshed branch must receive its own CI result. PR #20's latest recorded `npm test` passed 83/83 (run `47133235372`), while PR #23's latest recorded run passed 83/83 (run `47140665259`). These do not replace required browser/device checks.
- Browser smoke is automated by the Playwright workflow on pull requests; the latest voice merge evidence is recorded in `LAST-GOOD.md` and `HANDOFF.md`. Physical-device accessibility and microphone/voice quality checks still require the owner's hardware.
- The existing workflow and branch triggers should be rechecked against current CI configuration before claiming branch push coverage. See [BACKLOG.md](BACKLOG.md) and [HANDOFF.md](HANDOFF.md).
- Do not merge until required tests pass, the app is verified to load, and the owner confirms the last-good commit.
- See `docs/LAST-GOOD.md` for the current verified main commit and its Node 20/22 and Chromium evidence. Historical PR #22/#24 notes do not describe the current release baseline.

## Archived source reports

Original root reports are preserved verbatim under [archive/](archive/):
- `PHASE1-AUDIT.md`
- `PHASE1-REPORT.txt`
- `PHASE2-UI-REPORT.md`
- `PHASE3-7-REPORT.md`
- `PHASE3-FOUNDATION-REPORT.txt`
- `PHASE4-9-STATUS.md`

This consolidated file supersedes them as the current status summary, but the archived reports remain historical evidence and have not been deleted.


## Recent integration status — 2026-12-04

- PRs #7–#17 are merged to `main` in dependency order. PR #17 is `b81d0318258f7f4a2f8f3114fa7f67d541a7e48c`.
- B-002 fresh-context Playwright checks passed for mode switching, denied microphone, Study Hub persistence, settings, 390px layout and offline reload; PR #17's browser run also passed network-gate and emergency-lock behavior.
- PR #138 carries recovered A-042, A-044 and A-045 task controls, progress streaming and per-step approval. It is synchronized with PR #17; local Windows behavior tests and browser smoke pass, while fresh GitHub checks and merge remain pending.
- See [HANDOFF.md](HANDOFF.md) for check run identifiers and the staged integration record.

## Current release safety

- Last known-good main is `3a2ca8d96f4b366e8c6ad0780422d0d95f34d645` (PR #185); see [LAST-GOOD.md](LAST-GOOD.md) for exact checks.
- Keep the branch inventory and remote branches preserved until the owner approves the inventory table.
- The user has a low-end Windows laptop; keep modules lightweight and avoid mandatory heavyweight dependencies.
- No user data has been modified by this documentation work.


## Primary developer update — 2026-12-04

A browser bridge is under development in PR `agent/windows-helper-browser-bridge`. It connects the existing loopback Windows helper to ORACLE's LIVE SYSTEMS panel using a session-only pairing token and exact-origin CORS. It exposes approval-gated open-app, approved-file and approved-folder actions, plus natural commands for Notepad/Calculator and approved paths. This is not yet merged or physically verified on the owner's Windows laptop. Do not describe the Windows bridge as release-ready until CI, browser smoke and the owner's local helper pairing are verified.


## Windows laptop startup — 2026-12-04

- **Integrated:** PR #144 connects the local Windows helper to the browser UI; PR #146 adds the root one-click launcher and setup instructions.
- **Automated evidence:** PR #146's required tests and Chromium smoke passed. PR #147's Windows runner parsed the PowerShell launcher, passed the project and helper test suites, and ran the actual launcher with both local health endpoints responding.
- **Not yet verified:** the owner's physical Windows 11 laptop, its Node/npm installation, local security software, browser launch, and manual pairing. Keep these marked UNTESTED until the owner completes `docs/agent-windows/manual-checklist.md`.

## Current integration update — 2026-12-05

The earlier dated progress sections below this executive summary are historical records. The following is the current integration state:

- PR #149 merged ORACLE/ULTRON identity polish, dashboard stability and service-worker cache handling.
- PR #150 merged the consent-aware multi-provider router, server adapters for OpenAI/Claude/Gemini/Grok, task/device approval inbox, per-command permission controls and passive device profiles.
- PR #151 merged per-provider, exact-model opt-in/revocation. No configured provider is enabled by default. Node 20/22, service-worker/PWA and Chromium Playwright checks passed on the merged PR head.
- PR #152 merged the honest local-active / remote-not-paired status panel and more accurate iPad/Android-tablet detection. It does not implement account pairing, encrypted sync, Android agent software or wearable connections; keep those marked incomplete until a later integration.
- PR #153 aligned the status and last-known-good documentation with the merged device-readiness baseline.
- PR #154 added browser-level checks proving per-command permission changes, sensitive-action hard blocks and persistence after reload.
- PR #155 aligned the project status and last-known-good records with the verified permission-centre baseline.
- PR #156 removed unsupported image/vision capability claims from the text-only AI gateway. PR #158 corrected a test-fixture input-length mistake and reran the full suite successfully. PR #159 aligned status and last-known-good documentation with that verified baseline. PR #157 then merged the dashboard/Study Hub UI overhaul; its Node 20/22, PWA, service-worker and Chromium checks passed. PR #160 finalized the verified project-status and last-known-good baseline; its Node 20/22, PWA, service-worker and Chromium checks passed.
- Automated browser checks use mocked provider responses. Real provider API calls remain untested until an operator configures credentials and explicitly enables a provider. Physical Windows/Android/wearable validation remains manual.


## Security and release updates — 2026-12-05

- PR #170 merged the CI cache-fingerprint verification, test-gated GitHub Pages deployment, and cache-only hosted offline behavior. Node 20/22 tests, PWA checks, Windows startup smoke and Chromium smoke passed.
- PR #171 merged strict static-file allow-listing, exact loopback Host-header validation, and request-level error handling with malformed-body/path regression tests. Node 20/22 tests and Chromium smoke passed.
- The Windows helper's previous pairing token may have been exposed before PR #171. The owner must delete the local `agents/windows/pairing-token` file and restart the helper to generate a new token; repository CI cannot perform this local step.
- The server now serves only `index.html`, `sw.js`, `manifest.json`, `icon-192.png`, `icon-512.png`, and files contained within `src/`. The API rejects Host headers other than `127.0.0.1:<port>` and `localhost:<port>`.
- The historical phase reports remain preserved in both their original root locations and `docs/archive/` per the repository's S-06 preservation rule. No branch deletion was performed; the branch inventory still requires owner approval.
- No LICENSE was added because the repository owner has not selected a license. Public visibility alone does not grant reuse permission.


## Current integration and branch inventory — 2026-12-05

- PR #183 merged the speech watchdog race fix; PR #185 merged permission-alias hardening and real-path containment for static assets. Current verified baseline: 391/391 Node 20 and Node 22 tests, service-worker cache `oracle-886274154deb`, PWA readiness 17/17, Gitleaks, Chromium smoke and Windows startup smoke.
- The owner confirmed the current app opens and one laptop mode-toggle button responds; Android buttons and several features also work. This remains a limited manual smoke check.
- Current inventory snapshot: 152 branches, 85 open pull requests, 66 branches without an open PR. Of those 66, 31 have merged PRs, 28 are associated with closed-unmerged PRs, and 7 have no associated PR found. Branch heads may contain later work than their PR merge; inspect before cleanup.
- No branch refs were deleted. The available GitHub connector does not expose a safe GitHub branch-delete action. Preserve orphan and closed-unmerged branches until their contents are reviewed.
- CSV/XLSX table export remains unintegrated. PR #78 is stacked on the legacy document-reader chain, while current main has no document store or JSZip dependency. A review comment records the missing CSV formula-prefix cases and XML control-character hardening required before a clean mainline port.


## Verified integration update — 2026-12-05

- Main baseline `51534539657cecec81cb69b2a9c901f64aacb4d4` includes local PDF.js, cancellable batched PDF text extraction, IndexedDB page text/chunks/citations, and locally persisted PDF reading positions/bookmarks.
- PR #204 merged successfully. Its Node 20/22 runtime tests, PWA/cache checks, secret scan, Chromium smoke and Windows startup smoke passed. Mainline ULTRON checks and Pages deployment passed on the exact merge commit.
- Study Hub already supports local CSV/TSV table workflows and XLSX export; arbitrary XLSX workbook import remains a separate capability.
- DOCX/PPTX text extraction is being integrated on clean branch `agent/office-readers-after-bookmarks`. It is not on main yet. The integration includes local JSZip vendoring, XML parsing, file-type-aware citations, offline precache wiring, reader tests and a launcher repair check for missing generated assets. Wait for all CI checks before merge.
- PR #205 is not safe to merge as-is because it was based on the pre-#204 mainline and became dirty after #204 merged. Its changes are being ported rather than merged wholesale.
- PR #145 is held for review: its branch is diverged and behind main; the current mainline already has the Windows helper runtime/UI and newer launcher behavior. Do not merge #145 wholesale.
- No owner-machine Windows verification is claimed. No Android behavior was changed.


## Final verified reader integration — 2026-12-05

- Main commit `6fe9aca73a9edc80315ed4ee02e968dc9280145c` includes local PDF.js, cancellable extraction/progress, IndexedDB page text/chunks/citations, local reading positions/bookmarks, DOCX and PPTX text extraction, file-type-aware citations, and local JSZip assets.
- PR #206 passed Node 20/22, PWA/cache, secret scan, Chromium smoke and Windows startup smoke before merge. Windows startup also verified repair of missing generated JSZip assets. Mainline ULTRON checks passed after merge; Pages build succeeded and deployment is being checked on this commit.
- The local server now serves assets under `vendor/` only when their real paths remain inside the repository's vendor directory. Regression tests reject traversal and symlink escapes; root files and other repository directories remain blocked.
- PR #205 is closed as superseded by #206. PR #203 was closed as a duplicate of #197. Neither should be reopened or merged.
- Arbitrary XLSX workbook import, TXT/Markdown, OCR, document explanation/summaries and read-aloud remain pending. Existing CSV/TSV table import/export and XLSX export are already integrated.
- PR #145 remains on hold due to divergence; current mainline has newer Windows helper and launcher integration. No owner-machine verification is claimed.

- GitHub Pages build and deployment both succeeded for main commit `6fe9aca73a9edc80315ed4ee02e968dc9280145c` (runs `47530304791` and `47530305589`).


## XLSX workbook import in progress — 2026-12-05

- Clean branch `agent/local-xlsx-workbook-import` is implementing multi-sheet XLSX import into the existing local Study Hub table store.
- It uses pinned local JSZip, strict worksheet path checks, hardened XML parsing, bounded decompression/cell/text limits, and cached formula values only (no formula execution).
- CSV/TSV import and CSV/XLSX export remain unchanged. The XLSX workbook import is not on main until all CI checks pass.


## XLSX workbook import merged — 2026-12-05

- Main commit `375ee0959e1ea9244c0d75e918d77ac203b209b9` includes multi-sheet local XLSX import in Study Hub. Each non-empty worksheet is stored as a separate local table; batch persistence is atomic.
- PR #209 passed Node 20/22, PWA/cache, secret scan, Chromium (including a real XLSX import via local JSZip), and Windows startup smoke.
- Formula cells are never evaluated; cached values only. No macros, embedded objects or external links are executed/fetched. XML/ZIP dimensions and extracted text are bounded; unsafe worksheet paths and DTD/entity declarations are rejected.
- TXT/Markdown, OCR, paragraph explanation, summaries and read-aloud remain pending. The historical #69 implementation was not merged wholesale.
- Pages deployment is being verified on this main commit; no owner-machine test is claimed.
