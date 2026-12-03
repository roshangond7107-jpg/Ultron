# ORACLE / ULTRON — Prioritized Backlog

**Backlog version:** 1.1  
**Source of truth:** [Master Project Brief v2.0](MASTER-BRIEF-v2.0.md)  
**Experience lane:** ChatGPT-B owns UI, voice/language UI, Study Hub UI, document intelligence UI, knowledge-brain UI, communication UI, README and user-facing docs/tests.  
**Dependency rule:** Items marked `needs A-xxx` wait for the corresponding ChatGPT-A backend task. Build UI against a clearly labeled mock only when the task list permits it. Do not edit A-owned files.

## Priority model

- **P0 — Baseline and release hygiene:** required before broad feature development.
- **P1 — Core Experience:** foundational UI, accessibility, Study Hub preservation and everyday interaction.
- **P2 — Document and knowledge capabilities:** substantial user-facing capabilities with storage, performance and privacy dependencies.
- **P3 — Advanced integrations and automation UX:** only after dependencies, permissions and safe confirmation flows are ready.

Task checkboxes below reflect the latest inspected PR/repository state on 2026-12-03. A checked box means the task deliverable is implemented and documented, not necessarily merged; merge and manual verification are tracked separately. The order below preserves the owner's requested sequence: complete S tasks first, then B tasks in order.

## P0 — S tasks (do first, in order)

- [x] **S-06** Consolidate all `PHASE*.md` and `PHASE*.txt` reports into `docs/STATUS.md`; archive originals under `docs/archive/`, never delete them.
- [x] **S-07** Inventory the 67 baseline tests and distinguish behavior tests from feature-presence/source checks.
- [x] **S-08** Create a 13-section feature inventory marked Done / Partial / Stub / Missing with file references.
- [x] **S-12** Maintain this prioritized, versioned backlog from the owner task list.

## P1 — Core Experience (B-001 to B-045)

### UI / UX
- [x] **B-001** Audit `index.html` size/structure and propose a safe module-splitting plan.
- [ ] **B-002** Split `index.html` into ES modules without changing behavior. *(PR #20 open; CI previously passed; browser/device and Study Hub regression checks pending.)*
- [ ] **B-003** Permission prompt with approve, deny and remembered scope. *(PR #23 open, stacked on #20; CI previously passed 83/83; browser checks and A-owned runtime enforcement pending.)*
- [ ] **B-004** Device connection status panel (**needs A-091**).
- [ ] **B-005** Persistent ORACLE/ULTRON switch, accent and voice profile. *(PR #26 open, stacked on #23/#20; separate voice language/speed profiles and behavior tests added; CI/browser checks pending.)*
- [ ] **B-006** Task dashboard for running / queued / done tasks (**needs A-044**).
- [ ] **B-007** Background task manager with pause / resume / cancel (**needs A-042**).
- [ ] **B-008** Activity history with filters and export (**needs A-005**). *(A-005 audit endpoint merged in PR #22; UI task still open.)*
- [ ] **B-009** Error components with suggested fixes (**needs A-027**).
- [ ] **B-010** Offline / online status banner.
- [ ] **B-011** Five-step beginner onboarding wizard.
- [ ] **B-012** Accessibility pass.
- [ ] **B-013** Themes and font-size controls.
- [ ] **B-014** Phone layouts at 360 / 390 / 414 px with no horizontal overflow.
- [ ] **B-015** Settings panel.
- [ ] **B-016** Settings import / export.
- [ ] **B-017** Permission center with revoke.
- [ ] **B-018** Emergency lock button (**needs A-011**). *(A-011 backend core merged in PR #24; UI wiring waits on runtime exposure fix and owner browser check.)*
- [ ] **B-019** Task approval inbox (**needs A-045**).
- [ ] **B-020** Notification preferences.

### Voice and language
- [ ] **B-021** UI language-detection module (**needs A-023**).
- [ ] **B-022** Voice input with live transcript and cancel.
- [ ] **B-023** Voice-to-text preview.
- [ ] **B-024** Voice picker and saved speech speed.
- [ ] **B-025** Hinglish test set of 100 commands.
- [ ] **B-026** Push-to-talk default and optional wake phrase.
- [ ] **B-027** Per-message reply-language override.
- [ ] **B-028** Mixed-script tests.
- [ ] **B-029** Microphone-denied fallback UI.
- [ ] **B-030** Voice-command help sheet.

### Study Hub — preserve existing features
- [ ] **B-031** Add regression tests pinning every existing Study Hub feature before modifying study code.
- [ ] **B-032** Move study logic into `src/study/` modules without data loss.
- [ ] **B-033** Study overview.
- [ ] **B-034** Exam planner that auto-schedules from countdowns.
- [ ] **B-035** SM-2 spaced repetition and safe data migration.
- [ ] **B-036** Generate flashcards from selected notes.
- [ ] **B-037** Generate flashcards from PDF selection (**needs B-049**).
- [ ] **B-038** Link mistake notebook entries to topics and flashcards.
- [ ] **B-039** Weak-topic chart.
- [ ] **B-040** Quiz generator from notes (rules-first; AI optional).
- [ ] **B-041** Focus timer with logs and streaks.
- [ ] **B-042** Next-class widget and CSV timetable import.
- [ ] **B-043** Study analytics CSV export.
- [ ] **B-044** Reminders with snooze, repeat and quiet hours.
- [ ] **B-045** Versioned backups with migration tests.

## P2 — Documents and knowledge (B-046 to B-077)

### Document intelligence
- [ ] **B-046** Bundle PDF.js locally and remove CDN dependency.
- [ ] **B-047** Remove the 500-page extraction ceiling using chunked extraction and progress reporting; protect low-end devices.
- [ ] **B-048** Store extracted text in IndexedDB instead of localStorage.
- [ ] **B-049** Chunk PDF text with page references.
- [ ] **B-050** Define source/page citation format for document answers.
- [ ] **B-051** Reading-position and bookmark sync-ready schema.
- [ ] **B-052** Local DOCX reader.
- [ ] **B-053** PPTX reader.
- [ ] **B-054** XLSX / CSV reader with table extraction.
- [ ] **B-055** TXT / Markdown readers.
- [ ] **B-056** Local Tesseract.js OCR for scanned PDFs/images in Hindi and English.
- [ ] **B-057** OCR progress and quality score.
- [ ] **B-058** Explain a selected paragraph simply.
- [ ] **B-059** Summarize a document or section.
- [ ] **B-060** Extract tables to CSV / XLSX.
- [ ] **B-061** Compare documents by section.
- [ ] **B-062** Search approved folders through the File System Access API.
- [ ] **B-063** Folder approval UI with revoke.
- [ ] **B-064** Evaluate local semantic-search size and speed; report before adoption.
- [ ] **B-065** Export notes/reports to PDF / DOCX / XLSX without modifying originals.

### Personal knowledge brain
- [ ] **B-066** Schema for source, type, verified, inferred and unknown.
- [ ] **B-067** Ingest notes, PDFs, study records and links.
- [ ] **B-068** Chunk and embedding store in IndexedDB.
- [ ] **B-069** Hybrid keyword / semantic retrieval.
- [ ] **B-070** Answers with citations only from saved sources.
- [ ] **B-071** Verified / inferred / unknown labels.
- [ ] **B-072** Per-collection permissions.
- [ ] **B-073** Related-items graph.
- [ ] **B-074** “Why this answer?” source panel.
- [ ] **B-075** Forget / delete source with cascade and explicit confirmation.
- [ ] **B-076** Knowledge export / import.
- [ ] **B-077** 50-question retrieval evaluation set.

## P3 — Advanced automation and communication UX (B-078 to B-092)

### App control and automation UX
- [ ] **B-078** Command palette.
- [ ] **B-079** Multi-step routine builder UI (**needs A-047**).
- [ ] **B-080** Routine templates for morning study and exam week.
- [ ] **B-081** Routine history and dry-run preview (**needs A-018**).
- [ ] **B-082** Preview-only form-fill helper.
- [ ] **B-083** Opt-in screen-understanding flow (UI only).
- [ ] **B-084** Clipboard-sharing UI between devices (**needs A-077, A-091**).
- [ ] **B-085** Customizable quick actions.
- [ ] **B-086** YouTube search command with selectable results.
- [ ] **B-087** Browser search command with provider choice.

### Communication UI
- [ ] **B-088** Contact picker with consent flags (**needs A-103**).
- [ ] **B-089** Message compose preview and explicit send confirmation (**needs A-102**).
- [ ] **B-090** Draft history.
- [ ] **B-091** Voice dictation for messages.
- [ ] **B-092** Call / SMS handoff confirmation dialog.

## P0/P1 — Documentation and quality (B-093 to B-102)

- [ ] **B-093** Keep `docs/STATUS.md` current after every merge.
- [ ] **B-094** Maintain `docs/BACKLOG.md` priorities and versions.
- [ ] **B-095** Rewrite README to reflect the true state of `main`.
- [ ] **B-096** Beginner testing guide.
- [ ] **B-097** Playwright end-to-end smoke tests.
- [ ] **B-098** Replace B-lane feature-presence checks with behavior tests.
- [ ] **B-099** Define a performance budget for a low-end laptop.
- [ ] **B-100** Automate service-worker cache-version bumps.
- [ ] **B-101** Lighthouse PWA CI check (coordinate with ChatGPT-A through HANDOFF).
- [ ] **B-102** Changelog automation from merged tasks.

## Dependency and safety gates

1. Complete S tasks before starting B feature work.
2. Keep one short branch per task or genuinely small group; do not force-push.
3. If an A dependency is not merged, build only the permitted mock UI and mark the dependency as waiting in HANDOFF.
4. Run `npm test` and relevant targeted checks before proposing a merge. A failed or unavailable check blocks merge.
5. Check `docs/LAST-GOOD.md` before every merge. If it is missing, request an owner-approved value in HANDOFF.
6. Preserve existing Study Hub data and all original files. Any migration must be tested with backup/restore and rollback coverage.
7. No paid API, subscription or purchase without owner approval. Keep secrets out of source.
8. Assess feasibility, dependencies, privacy, security, cost and low-end-device compatibility before implementation.


## Progress notes — 2026-12-03

- S-06, S-07, S-08 and S-12 are merged to main in PR #25 (merge commit `68a6ac9ebde89a411b30e6fefa65c04661742be0`).
- B-001 audit deliverable is complete in PR #19; PR remains open.
- B-002 and B-003 are implemented on open PRs #20 and #23, respectively, but remain release-gated by browser checks and dependency order. B-005 is implemented on stacked PR #26; CI and browser checks are pending.
- A-005 (audit API) and A-011 (emergency-lock core) are merged in PRs #22 and #24. Their Experience UI tasks remain open.
- B-031 must precede Study Hub refactoring or feature changes. No Study Hub data migration should be attempted before regression coverage is added.
- Continue in small branches; do not mark tasks complete based only on static source checks.
