# Phase 1 — Baseline audit

## Repository baseline
- Audited the main-branch tree at `d3d23e6d320bf5087c73231c2c1cfb0e2bda6bf2`.
- Existing app is a lightweight single-page HTML/CSS/JS app with localStorage data, speech APIs, modular runtime helpers, and a service worker.
- Existing test command: `npm test` (Node's built-in test runner).
- No external AI API is required for the current local command engine.

## Existing test status
- The project setup script and its automated test suite were previously run successfully on the user's extracted copy of this repository (reported in this conversation).
- This audit has not yet rerun the suite in a browser or local checkout. A branch CI run will be used for a fresh repository-side test result after the draft PR is opened.
- 390px and laptop browser screenshots cannot be captured from the GitHub connector environment; responsive review here is static source inspection only.

## Bugs / gaps found by source inspection
1. The Live Systems telemetry is injected above the command chips and remains permanently visible, reducing the conversation area.
2. The reactor/core and settings-like controls are placed in the main vertical flow; there are no slide-out panels for Live Systems, memory, settings, or diagnostics.
3. The page has a 920px maximum width but the chat is not deliberately allocated the dominant viewport height; the stage and controls compete with the transcript.
4. ULTRON currently changes the accent to purple in `src/ui/futuristic.css`, conflicting with the requested black-and-red theme in both modes.
5. There is no dedicated quick-action strip for Tasks, Reminders, Lessons, Study, and Calendar.
6. Existing data backup covers only the legacy keys (`notes`, `tasks`, `timetable`, `quiz`, `links`, `name`, `events`, `routines`); new contacts, lessons, and study sessions need schema-aware backup/restore.
7. Existing restore validation accepts any JSON containing at least one array under a legacy key; it does not validate a complete versioned schema.
8. No contacts, lesson-part/repetition flow, or study-session tracking commands are present in the baseline command engine.
9. The existing service-worker cache is `oracle-v9`; it must be bumped when new app assets are added.
10. Browser support for speech, notifications, and screen wake lock varies; permission and unsupported states need clear user feedback.

## Phase 1 conclusion
Baseline source audit completed. Browser viewport checks, offline runtime checks, and fresh automated test execution remain pending CI/device verification. No existing user data or main-branch files were modified.
