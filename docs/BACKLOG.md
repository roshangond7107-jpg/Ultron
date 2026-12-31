# ORACLE / ULTRON — Prioritized Backlog

**Backlog version:** 1.7  
**Source of truth:** [ORACLE Master Roadmap](ORACLE-MASTER-ROADMAP.md), with implementation facts governed by [STATUS](STATUS.md) and [HANDOVER](HANDOVER.md).  
**Ownership:** ChatGPT in the current project conversation is the primary developer for all lanes, by the owner's instruction on 2026-12-04. A/B labels below remain historical task/dependency labels only; they no longer assign separate owners.  
**Dependency rule:** Items marked `needs A-xxx` wait for the corresponding backend task to be integrated and verified. Build UI against a clearly labeled mock only when the task list permits it.

## Priority model

- **P0 — Baseline and release hygiene:** required before broad feature development.
- **P1 — Core Experience:** foundational UI, accessibility, Study Hub preservation and everyday interaction.
- **P2 — Document and knowledge capabilities:** substantial user-facing capabilities with storage, performance and privacy dependencies.
- **P3 — Advanced integrations and automation UX:** only after dependencies, permissions and safe confirmation flows are ready.

The legacy A/B/S task checkboxes below are historical and have not been fully reconciled against the 2026-12-06 main branch in this vision update. Do not infer current completion from an old note; verify each task against current code, tests and PR state before starting it. A checked legacy box is not proof of release readiness. The new W-series below is the current Windows-first priority.



## Owner vision update — Windows-native personal assistant (2026-12-06)

This priority block is the current product direction and takes precedence over older backlog sequencing that treats Android, cloud sync or third-party integrations as early prerequisites.

**Product outcome:** ORACLE runs on the owner's existing Windows laptop as a native background assistant. It wakes locally, speaks naturally, understands multi-turn requests, researches the web, and operates the owner's own files, applications, browser session and user-level Windows environment. The browser PWA remains a dashboard/fallback, not a required always-open host.

**No-integration default:** Do not require a service API, cloud account, paid provider, second device or custom hardware for the core assistant. Prefer Windows-native APIs, filesystem/process APIs, Windows UI Automation and controlled visible input. Use the owner's already signed-in app/browser session when asked to work in a website or application. Optional provider/app adapters may be added only when they materially improve a task and the owner chooses them.

### P0 — Windows runtime and always-available voice

- [x] **W-001** Record the Windows-native architecture decision; preserve the current PWA/Node application and avoid a wholesale rewrite. *(PR #243 & #244)*
- [x] **W-002** Build a native Windows background host with login startup, system-tray controls, health state, graceful shutdown and restart. *(`agents/windows/src/host-lifecycle.js`, `agents/windows/START-TRAY.ps1`, `agents/windows/START-TRAY.bat`)*
- [x] **W-003** Add configurable local wake-word detection that works while the browser is closed. *(`agents/windows/src/voice/local-voice-pipeline.js`, `tests/agent-windows-voice-pipeline.test.mjs`; physical mic check UNTESTED)*
- [x] **W-004** Add microphone privacy controls, visible listening states, local VAD and wake-triggered recording. *(`agents/windows/src/voice/local-voice-pipeline.js`, `tests/agent-windows-voice-pipeline.test.mjs`; physical mic check UNTESTED)*
- [x] **W-005** Evaluate and add local Hindi/English/Hinglish speech-to-text with typed fallback. *(`agents/windows/src/voice/local-voice-pipeline.js`, `LOCAL_STT_PROFILES`, `tests/agent-windows-voice-pipeline.test.mjs`; local STT binary download deferred until owner chooses)*
- [x] **W-006** Add local text-to-speech, natural turn-taking, interruption and barge-in. *(`agents/windows/src/voice/local-voice-pipeline.js`, `tests/agent-windows-voice-pipeline.test.mjs`; physical audio check UNTESTED)*
- [x] **W-007** Add adaptive conversation context: follow-up references, clarification, response depth/style changes and natural session continuity. *(`src/ai/conversation-context.js`, `src/app/main.js`, `tests/conversation-context.test.mjs`)*
- [x] **W-008** Add a global hotkey and tray entry as wake-word fallbacks. *(`agents/windows/src/hotkey.js`, `agents/windows/START-TRAY.ps1`, `src/app/wake-trigger.js`)*

### P0 — Native laptop control and local content

- [x] **W-009** Create a typed Windows capability broker with least-privilege scopes, risk classes, audit and revocation. *(PR #253)*
- [x] **W-010** Add app/process/window discovery, launch, focus, switch and close operations. *(PR #248, bounded `listWindows`, `focusWindow`, confirmation-gated `closeWindow` in `agents/windows/` + client)*
- [x] **W-011** Add validated Windows UI Automation and controlled keyboard/mouse actions. *(`agents/windows/src/actions/ui-automation.js`, capability scope `ui`)*
- [x] **W-012** Add natural-language file search across user-selected folders, with index controls and cancellation.
- [x] **W-013** Add local gallery/photo search by filename, date, metadata and optional local visual similarity.
- [x] **W-014** Add previewable file open/copy/move/rename/organize operations with recovery.
- [x] **W-015** Add permissioned clipboard and screenshot workflows with visible activation. *(PR #253)*
- [x] **W-016** Add local OCR and screen-context understanding; optional online vision must disclose what leaves the laptop. *(`agents/windows/src/actions/screen-context.js`, `src/study/screen-context.js`)*
- [x] **W-017** Add safe Windows notifications, audio controls and supported user-level settings. *(`agents/windows/src/actions/system-controls.js`, capability scope `system`)*

### P0 — Browser, internet research and natural-language task execution

- [x] **W-018** Add browser automation over the owner's existing browser profile/session, without bypassing login or site controls. *(`agents/windows/src/actions/browser-session.js`, `tests/agent-windows-browser-session.test.mjs`; dry-run/approval/no-shell/no-bypass verified; physical browser launch UNTESTED)*
- [x] **W-019** Add web search, page reading, source extraction, freshness checks, comparison and citations. *(`src/research/web-research.js`, `src/runtime/boot.js`, `tests/web-research.test.mjs`)*
- [x] **W-020** Add multi-source research plans and structured reports for broad topics. *(`src/research/web-research.js`, `src/app/main.js`, `tests/web-research.test.mjs`)*
- [x] **W-021** Add spoken news briefings and spoken research results with follow-up deep dives. *(`src/research/briefings-and-handoff.js`, `src/app/main.js`, `tests/briefings-and-handoff.test.mjs`)*
- [x] **W-022** Add optional "ask ChatGPT" browser handoff using an already signed-in session; do not require API access. *(`src/research/briefings-and-handoff.js`, `src/runtime/boot.js`, `tests/briefings-and-handoff.test.mjs`)*
- [x] **W-023** Add app-agnostic workflows for installed applications through local UI Automation; service APIs are optional, not required. *(`src/agents/app-workflows.js`, `src/runtime/boot.js`, `tests/app-workflows.test.mjs`)*
- [x] **W-024** Add local communication-app workflows for locating an attachment, drafting a message and previewing the exact recipient/content before confirmed send. *(`src/agents/app-workflows.js`, `src/runtime/boot.js`, `tests/app-workflows.test.mjs`)*

### P1 — Memory, autonomy and resilient background tasks

- [x] **W-025** Add inspectable, editable, exportable and deletable local personal memory. *(`src/memory/personal-memory.js`, `src/ui/memory-dashboard.js`, `src/runtime/boot.js`)*
- [x] **W-026** Add adaptive preference memory for language, answer depth, explanation style and ongoing projects. *(`src/memory/personal-memory.js`, `src/ai/conversation-engine.js`, `src/ui/memory-dashboard.js`)*
- [x] **W-027** Add durable background task queue, checkpoints, progress, pause/resume/cancel and restart recovery. *(`src/agents/task-manager.js`, `src/agents/task-journal.js`, `src/agents/task-recovery.js`, `src/ui/shell/task-dashboard.js`)*
- [x] **W-028** Add result verification, bounded retries, duplicate-action protection and recovery reports. *(`src/agents/agent-orchestrator.js`, `src/agents/task-manager.js`, `src/agents/task-recovery.js`)*
- [x] **W-029** Add user-defined autonomy profiles and standing permission for reversible, low-risk local actions. *(`src/security/autonomy-policy.js`, `src/ui/approval-center.js`)*
- [x] **W-030** Require fresh confirmation for sending/sharing, deletion/overwrite, purchases, publishing and privileged system changes. *(`src/security/autonomy-policy.js`)*
- [x] **W-031** Add opt-in scheduled research/reminders and proactive notifications with pause/revoke controls. *(`src/runtime/proactive-scheduler.js`, `src/runtime/boot.js`, `tests/proactive-scheduler.test.mjs`)*
- [x] **W-032** Add local knowledge search across approved documents and research archives with provenance. *(`src/study/local-knowledge-search.js`, `src/runtime/boot.js`, `tests/local-knowledge-search.test.mjs`)*

### P1 — Local intelligence, privacy and release readiness

- [x] **W-033** Benchmark local language models against actual tasks and the owner's laptop; no GPU or large-model requirement. *(`src/ai/local-model-benchmark.js`, `scripts/benchmark-local-models.mjs`, `tests/local-model-benchmark.test.mjs`)*
- [x] **W-034** Route deterministic actions locally, use local reasoning where practical, and use browser research for fresh internet facts. *(`src/ai/local-router.js`, `src/runtime/boot.js`)*
- [x] **W-035** Keep provider APIs/subscriptions optional; no external provider is required for wake word, local files or basic Windows control. *(`src/ai/local-router.js`, `src/runtime/capability-matrix.js`)*
- [x] **W-036** Add separate permissions and visible indicators for microphone, screen, clipboard, folders, browser and network. *(`src/security/autonomy-policy.js`, `src/ui/shell/status-layer.js`, `src/ui/approval-center.js`)*
- [x] **W-037** Add encrypted local task/memory storage, backup/export and restore verification. *(Opt-in only; no defaults changed and no existing data is re-encrypted. `src/security/encrypted-backup.js` AES-256-GCM + PBKDF2-SHA256, `src/ui/encrypted-backup-panel.js` Memory-panel "Encrypted export" (verified round-trip before saving) and read-only "Verify backup file"; tests `tests/encrypted-backup.test.mjs`, `tests/encrypted-backup-panel.test.mjs`. Automatic at-rest encryption of live storage (A-009) and one-click restore remain owner decisions. A lost passphrase cannot be recovered.)*
- [x] **W-038** Add lightweight resource scheduling and an honest offline capability matrix. *(`src/ai/local-router.js`, `src/runtime/capability-matrix.js`, `src/runtime/boot.js`)*
- [x] **W-039** Add installer/update/rollback and reliable login startup. *(`agents/windows/src/installer-rollback.js`, `agents/windows/src/host-lifecycle.js`, `tests/agent-windows-installer-rollback.test.mjs`; manifest checksums, protected user-data skips, rollback snapshot verification)*
- [ ] **W-040** Complete automated Windows behavior tests and the owner's physical-laptop acceptance checklist before declaring V1.0. *(Automated suites added and passing; physical laptop checklist in `docs/agent-windows/manual-checklist.md` remains owner-only UNTESTED)*

**Autonomy boundary:** low-risk, reversible, owner-authorised local actions may run without asking every time once the owner grants a standing policy. External communication, sharing, destructive changes and privileged operations still require a fresh preview and confirmation. Never bypass Windows security/UAC, extract credentials, hide activity or expose arbitrary shell execution to model output.

**Deferred until Windows V1.0 is proven:** Android companion, account-based sync, wearables, ORACLE Desk/Pocket hardware, remote control and cloud-hosted orchestration. These are future options, not requirements for the current laptop-only project.


## P0 — S tasks (do first, in order)

- [x] **S-06** Consolidate all `PHASE*.md` and `PHASE*.txt` reports into `docs/STATUS.md`; archive originals under `docs/archive/`, never delete them.
- [x] **S-07** Inventory the 67 baseline tests and distinguish behavior tests from feature-presence/source checks.
- [x] **S-08** Create a 13-section feature inventory marked Done / Partial / Stub / Missing with file references.
- [x] **S-12** Maintain this prioritized, versioned backlog from the owner task list.

## P1 — Core Experience (B-001 to B-045)

### UI / UX
- [x] **B-001** Audit `index.html` size/structure and propose a safe module-splitting plan.
- [x] **B-002** Split `index.html` into ES modules without changing behavior. *(Verified on `main`: `src/app/main.js`, `src/ui/premium-dashboard.js`, `src/runtime/boot.js`, `src/ui/theme-controller.js`; `tests/html-structure.test.mjs`, `tests/app-foundation.test.mjs`.)*
- [ ] **B-003** Permission prompt with approve, deny and remembered scope. *(PR #23 open, stacked on #20; CI previously passed 83/83; browser checks and A-owned runtime enforcement pending.)*
- [ ] **B-004** Device connection status panel (**needs A-091**).
- [x] **B-005** Persistent ORACLE/ULTRON switch, accent and voice profile.
- [x] **B-006** Task dashboard for running / queued / done tasks (**needs A-044**). *(PR #253)*
- [x] **B-007** Background task manager with pause / resume / cancel (**needs A-042**). *(PR #253)*
- [x] **B-008** Activity history with filters and export (**needs A-005**). *(A-005 audit endpoint merged in PR #22; UI task still open.)*
- [x] **B-009** Error components with suggested fixes (**needs A-027**). *(`src/ui/error-guidance.js`, `tests/error-guidance.test.mjs`, wired to `#mountErrorBanner` in `src/ui/premium-dashboard.js`)*
- [x] **B-010** Offline / online status banner.
- [x] **B-011** Five-step beginner onboarding wizard.
- [x] **B-012** Accessibility pass.
- [x] **B-013** Themes and font-size controls.
- [x] **B-014** Phone layouts at 360 / 390 / 414 px with no horizontal overflow.
- [x] **B-015** Settings panel. *(Verified on `main`: `#workspace-panel-settings` in `src/ui/premium-dashboard.js` + `src/ui/theme-controller.js`; `tests/theme-controller.test.mjs`, `tests/voice-ui-integration.test.mjs`.)*
- [x] **B-016** Settings import / export.
- [x] **B-017** Permission center with revoke. *(Verified on `main`: `src/ui/approval-center.js`, `src/security/permissions.js`, `src/security/autonomy-policy.js`; `tests/approval-center.test.mjs`, `tests/autonomy-policy.test.mjs`, `tests/security-core.test.mjs`.)*
- [x] **B-018** Emergency lock button (**needs A-011**). *(PR #131, stacked on PR #36; runtime API publication is now resilient to optional UI mount failures and a confirmation-gated lock control is wired. Browser verification pending; GitHub Actions run #47242593725 passed.)*
- [x] **B-019** Task approval inbox (**needs A-045**). *(Verified on `main`: `src/ui/shell/task-dashboard.js` `AWAITING APPROVAL` KPI + `APPROVE STEP`/`DENY STEP` controls; `tests/task-dashboard.test.mjs`.)*
- [x] **B-020** Notification preferences.

### Voice and language
- [x] **B-021** UI language-detection module (**needs A-023**). *(`src/app/reply-language.js` delegates directly to `src/core/language-detection.js`)*
- [x] **B-022** Voice input with live transcript and cancel.
- [x] **B-023** Voice-to-text preview.
- [x] **B-024** Voice picker and saved speech speed.
- [x] **B-025** Hinglish test set of 100 commands.
- [x] **B-026** Push-to-talk default and optional wake phrase.
- [x] **B-027** Per-message reply-language override.
- [x] **B-028** Mixed-script tests.
- [x] **B-029** Microphone-denied fallback UI.
- [x] **B-030** Voice-command help sheet.

### Study Hub — preserve existing features
- [x] **B-031** Add regression tests pinning every existing Study Hub feature before modifying study code.
- [x] **B-032** Move study logic into `src/study/` modules without data loss.
- [x] **B-033** Study overview.
- [x] **B-034** Exam planner that auto-schedules from countdowns.
- [x] **B-035** SM-2 spaced repetition and safe data migration.
- [x] **B-036** Generate flashcards from selected notes.
- [x] **B-037** Generate flashcards from PDF selection (**needs B-049**). *(PR #132, stacked on PR #64; selected extracted PDF text creates a local flashcard with document/page provenance when available. Browser verification pending; CI does not run on stacked PR bases.)*
- [x] **B-038** Link mistake notebook entries to topics and flashcards.
- [x] **B-039** Weak-topic chart.
- [x] **B-040** Quiz generator from notes (rules-first; AI optional).
- [x] **B-041** Focus timer with logs and streaks. *(PR #247 adds `studyStreak()` and Overview streak stat)*
- [x] **B-042** Next-class widget and CSV timetable import. *(PR #247)*
- [x] **B-043** Study analytics CSV export. *(PR #247)*
- [x] **B-044** Reminders with snooze, repeat and quiet hours.
- [x] **B-045** Versioned backups with migration tests. *(PR #247)*

## P2 — Documents and knowledge (B-046 to B-077)

### Document intelligence
- [x] **B-046** Bundle PDF.js locally and remove CDN dependency. *(Verified on `main`: `scripts/copy-pdfjs.mjs`, `docs/PDFJS-VENDORING.md`, zero CDN URLs in `index.html`; `tests/copy-pdfjs.test.mjs`.)*
- [x] **B-047** Remove the 500-page extraction ceiling using chunked extraction and progress reporting; protect low-end devices. *(Verified on `main`: `src/study/pdf-extraction.js`; `tests/pdf-extraction.test.mjs`.)*
- [x] **B-048** Store extracted text in IndexedDB instead of localStorage. *(Verified on `main`: `src/study/document-store.js`; `tests/document-store.test.mjs`.)*
- [x] **B-049** Chunk PDF text with page references. *(Verified on `main`: `src/study/pdf-chunker.js`; `tests/pdf-chunker.test.mjs`.)*
- [x] **B-050** Define source/page citation format for document answers. *(Verified on `main`: `src/study/document-citations.js`, `docs/DOCUMENT-CITATIONS.md`; `tests/document-citations.test.mjs`.)*
- [x] **B-051** Reading-position and bookmark sync-ready schema. *(Verified on `main`: `src/study/document-store.js`, `docs/READING-POSITION-BOOKMARKS.md`; `tests/document-store.test.mjs`.)*
- [x] **B-052** Local DOCX reader. *(Verified on `main`: `src/study/docx-reader.js`, `docs/OFFICE-DOCUMENT-READERS.md`; `tests/office-document-reader.test.mjs`.)*
- [x] **B-053** PPTX reader. *(Verified on `main`: `src/study/pptx-reader.js`, `docs/OFFICE-DOCUMENT-READERS.md`; `tests/office-document-reader.test.mjs`.)*
- [x] **B-054** XLSX / CSV reader with table extraction. *(Verified on `main`: `src/study/xlsx-reader.js`, `docs/SPREADSHEET-IMPORT.md`; `tests/xlsx-reader.test.mjs`.)*
- [x] **B-055** TXT / Markdown readers. *(Verified on `main`: `src/study/text-reader.js`, `docs/TEXT-MARKDOWN-READER.md`; `tests/text-reader.test.mjs`.)*
- [x] **B-056** Local Tesseract.js OCR for scanned PDFs/images in Hindi and English. *(Verified on `main`: `src/study/ocr-reader.js`, `docs/LOCAL-OCR.md`; `tests/ocr-reader.test.mjs`.)*
- [x] **B-057** OCR progress and quality score. *(Verified on `main`: `src/study/ocr-quality.js`, `src/study/ocr-reader.js`; `tests/ocr-reader.test.mjs`.)*
- [x] **B-058** Explain a selected paragraph simply. *(Verified on `main`: `src/study/document-insights.js`; `tests/document-insights.test.mjs`.)*
- [x] **B-059** Summarize a document or section. *(Verified on `main`: `src/study/document-insights.js`; `tests/document-insights.test.mjs`.)*
- [x] **B-060** Extract tables to CSV / XLSX. *(Verified on `main`: `src/study/document-table-store.js`, `src/study/spreadsheet-export.js`; `tests/document-table-store.test.mjs`, `tests/spreadsheet-export.test.mjs`.)*
- [x] **B-061** Compare documents by section. *(Verified on `main`: `src/study/document-compare.js`; `tests/document-compare.test.mjs`.)*
- [x] **B-062** Search approved folders through the File System Access API. *(PR #240)*
- [x] **B-063** Folder approval UI with revoke. *(PR #240)*
- [x] **B-064** Evaluate local semantic-search size and speed; report before adoption. *(Measured in `scripts/benchmark-semantic-search.mjs`, reported in `docs/SEMANTIC-SEARCH-EVAL.md`, verified by `tests/semantic-search-eval.test.mjs`.)*
- [x] **B-065** Export notes/reports to PDF / DOCX / XLSX without modifying originals.

### Personal knowledge brain
- [x] **B-066** Schema for source, type, verified, inferred and unknown. *(Verified on `main`: `src/study/knowledge-schema.js`; `tests/knowledge-schema.test.mjs`.)*
- [x] **B-067** Ingest notes, PDFs, study records and links. *(Verified on `main`: `src/study/knowledge-ingest.js`, `docs/KNOWLEDGE-INGESTION.md`; `tests/knowledge-ingest.test.mjs`.)*
- [x] **B-068** Chunk and embedding store in IndexedDB. *(Verified on `main`: `src/study/knowledge-chunker.js`, `src/study/knowledge-store.js`, `docs/KNOWLEDGE-CHUNKS-EMBEDDINGS.md`; `tests/knowledge-chunker.test.mjs`, `tests/knowledge-chunk-store.test.mjs`, `tests/knowledge-embedding-schema.test.mjs`.)*
- [x] **B-069** Hybrid keyword / semantic retrieval. *(Verified on `main`: `src/study/knowledge-retrieval.js`, `docs/KNOWLEDGE-RETRIEVAL.md`; `tests/knowledge-retrieval.test.mjs`, `tests/knowledge-dashboard-integration.test.mjs`.)*
- [x] **B-070** Answers with citations only from saved sources. *(Verified on `main`: `src/study/knowledge-retrieval.js`, `docs/KNOWLEDGE-RETRIEVAL.md`; `tests/knowledge-retrieval.test.mjs`, `tests/knowledge-dashboard-integration.test.mjs`.)*
- [x] **B-071** Verified / inferred / unknown labels.
- [x] **B-072** Per-collection permissions.
- [x] **B-073** Related-items graph.
- [x] **B-074** “Why this answer?” source panel.
- [x] **B-075** Forget / delete source with cascade and explicit confirmation.
- [x] **B-076** Knowledge export / import.
- [x] **B-077** 50-question retrieval evaluation set.

## P3 — Advanced automation and communication UX (B-078 to B-092)

### App control and automation UX
- [x] **B-078** Command palette.
- [x] **B-079** Multi-step routine builder UI (**needs A-047**). *(Merged in PR #304: `src/agents/routine-builder.js`, `src/ui/routine-builder-panel.js`, mounted in `src/ui/shell/task-dashboard.js`; `tests/routine-builder.test.mjs`.)*
- [x] **B-080** Routine templates for morning study and exam week. *(Merged in PR #304: `ROUTINE_TEMPLATES` `morning-study` & `exam-week` in `src/agents/routine-builder.js` + template buttons in `src/ui/routine-builder-panel.js`; `tests/routine-builder.test.mjs`.)*
- [x] **B-081** Routine history and dry-run preview (**needs A-018**). *(PR #134, stacked on B-018 PR #131; routine runs are logged locally and registered-tool effects are previewed through the A-018 dry-run API without execution. CI run #47244461696 passed; browser verification pending.)*
- [x] **B-082** Preview-only form-fill helper.
- [x] **B-083** Opt-in screen-understanding flow (UI only).
- [ ] **B-084** Clipboard-sharing UI between devices (**needs A-077, A-091**).
- [x] **B-085** Customizable quick actions.
- [x] **B-086** YouTube search command with selectable results.
- [x] **B-087** Browser search command with provider choice.

### Communication UI
- [ ] **B-088** Contact picker with consent flags (**needs A-103**).
- [ ] **B-089** Message compose preview and explicit send confirmation (**needs A-102**).
- [x] **B-090** Draft history.
- [x] **B-091** Voice dictation for messages.
- [x] **B-092** Call / SMS handoff confirmation dialog.

## P0/P1 — Documentation and quality (B-093 to B-102)

- [x] **B-093** Keep `docs/STATUS.md` current after every merge. *(Updated against main `c2934944` in the Windows launcher quality sprint; physical laptop verification remains separate.)*
- [x] **B-094** Maintain `docs/BACKLOG.md` priorities and versions.
- [x] **B-095** Rewrite README to reflect the true state of `main`.
- [x] **B-096** Beginner testing guide.
- [x] **B-097** Playwright end-to-end smoke tests.
- [x] **B-098** Replace B-lane feature-presence checks with behavior tests.
- [x] **B-099** Define a performance budget for a low-end laptop.
- [x] **B-100** Automate service-worker cache-version bumps.
- [x] **B-101** Lighthouse/PWA CI check. *(Implemented in the quality sprint: custom manifest/service-worker readiness audit plus Lighthouse 13 performance, accessibility, best-practices and SEO budgets after Pages deployment. Lighthouse 12+ removed the legacy PWA category, so PWA-specific checks are implemented as project-owned audits. Merge and first deployment run remain pending.)*
- [x] **B-102** Changelog automation from merged tasks.

## Dependency and safety gates

## Progress notes — 2026-12-04 (recovered task controls)

- Recovered A-042, A-044 and A-045 work is in PR #138: task pause/resume/cancel, bounded progress events, and explicit per-step approval. The PR is synchronized with PR #17. Local Windows behavior tests (205/205), service-worker cache verification and fresh-context Playwright passed; fresh GitHub checks and merge are pending. Keep these A tasks pending until the PR merges.
- The A-044/A-042/A-045 backends will unblock B-006, B-007 and B-019 after PR #138 merges; those B tasks remain open because their UI work is not implemented here.

1. Complete S tasks before starting B feature work.
2. Keep one short branch per task or genuinely small group; do not force-push.
3. If an A dependency is not merged, build only the permitted mock UI and mark the dependency as waiting in HANDOFF.
4. Run `npm test` and relevant targeted checks before proposing a merge. A failed or unavailable check blocks merge.
5. Check `docs/LAST-GOOD.md` before every merge. If it is missing, request an owner-approved value in HANDOFF.
6. Preserve existing Study Hub data and all original files. Any migration must be tested with backup/restore and rollback coverage.
7. No paid API, subscription or purchase without owner approval. Keep secrets out of source.
8. Assess feasibility, dependencies, privacy, security, cost and low-end-device compatibility before implementation.


## Progress notes — 2026-12-03 (quality and communications continuation)

- B-090, B-091 and B-092 are implemented in PRs #111, #112 and #114: local draft history, opt-in browser voice dictation, and explicit call/SMS handoff confirmation. All three latest CI runs passed; actual device/browser permission and protocol-handler checks remain manual.
- B-095–B-100 are implemented in stacked PRs #115, #116, #118, #120, #121 and #122: README refresh, beginner test guide, Chromium Playwright smoke, behavior-focused tests, low-end laptop performance budget and content-aware service-worker cache automation. PR #122 was rebase-merged into its existing parent branch (#121) as commit `70fcdececffb9e70503eb220b5c70ca52086fd94`; B-099 and B-100 are carried by PR #121 for main integration. Automated checks passed where applicable; PR #116 is documentation-only.
- B-102 is implemented in PR #123. The unit and Chromium smoke workflows passed; the actual changelog write path is intentionally exercised only after a future PR is merged into main.
- B-101 Lighthouse CI remains blocked pending the required ChatGPT-A handoff/coordination. No workflow was invented without that dependency.
- B-079/B-080 still wait for A-047; B-081 waits for A-018; B-084 waits for A-077/A-091; B-088/B-089 wait for A-103/A-102.
- Duplicate PRs #110, #113 and #119 were closed in favor of #109, #111 and #115 respectively. No Experience-lane implementation has landed on main; #122 is merged only into its existing parent branch (#121) and remains unshipped. Keep merged-to-parent distinct from merged-to-main.

## Progress notes — 2026-12-03 (Quick Tools continuation)

- B-082, B-083, B-085, B-086 and B-087 are implemented and documented in draft PRs #105–#109. Latest CI runs passed; manual browser verification remains pending.
- B-082 adds preview-only field/value mapping; it does not type into or submit external forms and rejects credential/payment fields.
- B-083 adds a user-selected screenshot preview with explicit opt-in, in-memory object URL revocation, and no capture/upload/analysis.
- B-085 adds up to 12 local navigation shortcuts; B-086 opens official YouTube search and lets users manually paste/select video URLs; B-087 opens provider-selected search URLs for Google, Bing, DuckDuckGo and Brave.
- PR #110 was closed as a duplicate of #109; #109 is the retained, rebased browser-search implementation. PRs #105–#109 remain draft and unmerged.
- B-079 and B-080 still wait for A-047; B-081 waits for A-018/PR #27; B-084 waits for A-077 and A-091; B-088 and B-089 wait for A-103 and A-102. No fake provider integrations were added.
- Next independent Experience tasks include B-090 draft history, B-091 browser voice dictation and B-092 call/SMS handoff confirmation; these still require explicit user actions and must not send anything automatically.

## Progress notes — 2026-12-03 (Experience-lane continuation)

- B-071 through B-078 are implemented and documented in stacked draft PRs #96–#103. Each latest PR head passed the `ULTRON checks` GitHub Actions job; all remain unmerged and require owner browser/device verification.
- B-071–B-078 implementation details: truth-state labels (#96); collection permission enforcement and revocation (#97); related-item graph (#98); source provenance panel (#99); explicit source deletion cascade (#100); JSON knowledge backup/import (#101); 50-query bilingual retrieval evaluation (#102); keyboard command palette (#103).
- B-072 search and answer paths now use collection-filtered reads; source moves cascade to linked items. B-075 removes chunks, embeddings and source-owned items, and downgrades claims that lose evidence. B-076 imports are ID-merge-only and reset collection permissions to denied unless the user opts in to restoring them.
- B-077's synthetic lexical baseline retrieves all 50 fixture questions within the top five. This is a regression fixture, not a real-world accuracy claim.
- B-079 and B-080 are waiting for A-047; B-081 is waiting for A-018/PR #27 to become mergeable and the runtime API to be browser-verified. B-084 is waiting for A-077 and A-091; B-088 and B-089 are waiting for A-103 and A-102. Do not build fake integrations for these blocked tasks.
- B-082, B-083, B-085, B-086 and B-087 remain independent Experience-lane candidates, subject to the task order and existing permission/confirmation rules.
- No PRs #96–#103 have been merged. Manual browser testing, screen-reader checks, low-end-device performance and IndexedDB migration verification remain outstanding.

## Progress notes — 2026-12-03

- S-06, S-07, S-08 and S-12 are completed in this documentation branch; do not count them as integrated until this PR merges.
- B-001 audit deliverable is complete in PR #19; PR remains open.
- B-002 and B-003 are implemented on open PRs #20 and #23, respectively, but remain release-gated by browser checks and dependency order.
- A-005 (audit API) and A-011 (emergency-lock core) are merged in PRs #22 and #24. Their Experience UI tasks remain open.
- B-031 must precede Study Hub refactoring or feature changes. No Study Hub data migration should be attempted before regression coverage is added.
- Continue in small branches; do not mark tasks complete based only on static source checks.


## Progress notes — 2026-12-04 (runtime and PDF study continuation)

- B-018 is implemented in draft PR #131, stacked on B-017 PR #36. It publishes `window.ULTRON` before optional telemetry mounting, reports UI mount failures, and adds a confirmation-gated emergency-lock control. The session/tool revocation backend hunks are handed to ChatGPT-A; B-lane will keep the boot initialization-order fix and UI wiring. The lock is in-memory and resets on page reload; browser verification remains pending.
- B-037 is implemented in draft PR #132, stacked on B-049 PR #64. A student can select text in the local extracted/pasted PDF text editor, supply a flashcard question, and save the selected passage as the answer. Document ID/name and page provenance are retained when a matching page chunk is available.
- PRs #131 and #132 remain draft and unmerged. PR #132 passed CI run #47242593725; PR #131 passed #47243625285; PR #133 passed #47242773901 and is handed to ChatGPT-A as recorded in HANDOFF. PR #60 was closed as superseded.


- B-081 implementation is in draft PR #134, stacked on PR #131. A-018 dry-run support is synchronized into the B-018 branch; preview history is local-only and stores tool names/effect descriptions, not raw inputs or command output.


## Progress notes — 2026-12-04 (Windows launch and PWA quality sprint)

- PR #146 is merged to main as `c2934944a57ded6b749a0116e6892921308b6aaa`. The one-click Windows launcher and local helper startup are integrated; the owner's physical Windows laptop remains untested.
- PR #147 adds a native Windows runner that parses PowerShell, runs the project/helper suites, and invokes the actual launcher with health checks. The initial run passed; its final head is being revalidated after adding non-interactive launcher flags.
- The 30-task quality sprint is currently delivering B-093 and B-101 plus Node 20/22 CI coverage. Do not count any branch-only work as merged or release-ready.


## Progress notes — 2026-12-04 (25 previously implemented Experience tasks audited)

The following existing task PRs were checked against their exact head commits. Each listed `ULTRON checks` run completed successfully. The tasks are marked implemented in this backlog, but **none of these PRs is merged to main by this update**; dependency order, integration, and owner browser/device verification remain separate release gates.

| Task | PR | Successful CI run |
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

The 25 audited deliverables cover mode-specific voice profiles, activity history, online/offline status, onboarding, accessibility, themes/text size, mobile layouts, safe settings backup, notification preferences, live voice transcript/cancel, transcript preview, voice picker, Hinglish evaluation corpus, push-to-talk/wake phrase, per-message language override, mixed-script command support, microphone fallback, voice help, Study Hub regression tests/module boundary, SM-2, flashcards from notes, mistake-to-flashcard links, weak-topic analytics and rule-based quizzes. PR #36 (B-017) was excluded because no successful check run was found. Stacked PRs #55–#59 were excluded because no checks were found on their current heads.


## Major product requirement — Human-Like Digital Assistant (2026-12-06)

**Status:** Requirement accepted and documented; implementation not started by this documentation change. See [ORACLE-HUMAN-LIKE-ASSISTANT-REQUIREMENTS.md](ORACLE-HUMAN-LIKE-ASSISTANT-REQUIREMENTS.md).

Add the following dependency-aware work to future backlog grooming; do not mark complete until behavior tests and device evidence exist:

- [ ] **HL-001 — Unified intelligence contract:** one provider-neutral core for identity, context, memory, planner, task manager, tools and outcome verification.
- [ ] **HL-002 — Natural interaction:** interruptible voice, Hindi/English/Hinglish turn-taking and consistent personality across text/voice.
- [ ] **HL-003 — Local runtime architecture:** design a dedicated Windows runtime that operates the owner's authorized laptop through legitimate OS interfaces; keep it separate from the PWA and enforce permissions at the runtime boundary.
- [ ] **HL-004 — Broad computer operation:** support scoped application navigation, approved file/folder workflows, browser workflows, clipboard and screen context with visible activation and revocation.
- [ ] **HL-005 — Autonomy controls:** implement assist, prepare, supervised, scoped-autonomous and background modes with preview, checkpoints, cancellation, emergency stop and audit history.
- [ ] **HL-006 — API-independent core:** local wake word, local commands, memory and computer automation must not require a paid API; online/cloud reasoning remains optional and approval-gated.
- [ ] **HL-007 — Local model and speech benchmarks:** measure memory, latency, accuracy and thermal/resource use on the owner's actual laptop before selecting runtimes/models.
- [ ] **HL-008 — Durable agent execution:** persistent multi-step task state, restart recovery, bounded retries and verified outcomes.
- [ ] **HL-009 — Trust and safety tests:** prompt injection, permission escalation, unauthorized file/app access, repeated actions, destructive actions and revocation tests.
- [ ] **HL-010 — Human-like assistant acceptance suite:** end-to-end scenarios covering natural conversation, memory, planning, multi-app workflows, offline operation and honest failure reporting.

**Priority/dependency note:** HL-001, HL-003 and HL-005 are architectural prerequisites. Do not attempt unrestricted OS takeover or a large rewrite. Preserve the current JavaScript PWA/Node.js stack, Study Hub and existing security boundaries; introduce the local runtime incrementally after design and behavior tests. No paid API, subscription or purchase without owner approval.
