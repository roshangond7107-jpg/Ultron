# Automated Test Inventory

**Reviewed branch:** current B-098 test-quality branch  
**Package command:** `npm test` → `node --test`  
**Test counts:** CI's runner summary is authoritative; do not reuse the historical 67-test count without a fresh run.

## Test strategy

Tests are classified by what they actually execute:

- **Behavior tests** call the real module APIs and assert state changes, validation, persistence, permission boundaries and error handling.
- **Browser behavior tests** launch Chromium and interact with the running app. They cover visible controls and browser persistence, not just source strings.
- **Structural/configuration checks** remain only for properties that are inherently static, such as parsing inline JavaScript, a single final HTML close tag and deployment workflow declarations.

## Retired feature-presence checks

The former `tests/student-dashboard.test.mjs` contained seven source-presence checks for command names, backup-key strings, labels, CSS declarations, service-worker asset names and HTML structure. It has been removed.

The former `tests/command-language.test.mjs` contained source-pattern assertions for Hindi/Hinglish aliases, dashboard labels, UI controls, cache strings and version declarations. Those checks have been replaced with tests that extract and execute the app's real `natural()` command-normalization function and assert its outputs for Hindi, Hinglish, English and unknown input.

The HTML closing-tag invariant was retained as one dedicated structural test in `tests/html-structure.test.mjs`.

## Behavior coverage

| Area | Test file | What is exercised |
|---|---|---|
| Command normalization | `tests/command-language.test.mjs` | Real Hindi, Hinglish and English normalization results, polite prefixes, unknown input and empty input. |
| Study Workspace | `tests/study-workspace.test.mjs` | Task/note CRUD, timetable/reminders, exams/flashcards/mistakes, quiz/session analytics, PDF metadata, backup/restore, focus plan, planner/revision and repeat reminders. |
| Runtime and permissions | `tests/runtime-capabilities.test.mjs`, `tests/runtime-diagnostics.test.mjs`, `tests/emergency-lock.test.mjs` | Capability reporting, permission non-escalation, diagnostics and lock state transitions. |
| Server and security | `tests/server.test.mjs`, `tests/audit-api.test.mjs`, `tests/agent-orchestrator.test.mjs`, `tests/dry-run.test.mjs` | HTTP behavior, audit boundaries, approval gating, validation and dry-run behavior. |
| Memory and conversation | `tests/memory-dashboard.test.mjs`, `tests/conversation-store.test.mjs`, `tests/conversation-engine.test.mjs`, `tests/context-retrieval.test.mjs` | Stored conversation behavior, bounded context, provider-off defaults and read-only display. |
| Browser UI | `tests/e2e/smoke.mjs` via `Browser smoke (Playwright)` | Real page load, identity switching, panel navigation, Study Hub task creation and persistence, language controls, typed command submission, 390px overflow and uncaught page errors. |

## Remaining static checks

- `tests/index-script-syntax.test.mjs`: JavaScript syntax and a source-level persisted-turn invariant.
- `tests/html-structure.test.mjs`: one final closing HTML tag and no trailing duplicate content.
- `tests/pages-workflow.test.mjs`: GitHub Pages workflow declaration checks.

These are intentional structural/configuration checks, not claims that a UI feature works.

## Known manual coverage gaps

Playwright does not replace physical-device or accessibility testing. Still perform manual checks for screen readers, mobile touch interaction, browser speech recognition and synthesis, notification permission, offline reload, PDF rendering across real documents, native `tel:`/`sms:` handoffs and low-end-device performance.
