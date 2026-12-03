# B-001 — index.html audit and safe module-split plan

**Task:** B-001  
**Reviewed ref:** `main` at `d6160f4659204ca9de8eaa10093d207221dea19b`  
**Reviewed file:** `index.html`, blob `802d09ef29da5024583e3eeeeaa550cd13e5bd14`  
**Date:** 2026-12-03  
**Scope:** Audit and plan only. No application behavior or source code changed.

## 1. Size and structure

| Measure | Observed |
|---|---:|
| Total file size | 55,873 characters |
| Total lines | 883 |
| Inline JavaScript | 50,533 characters / 813 lines |
| Inline JavaScript function declarations | 33 |
| Inline arrow-function declarations (approximate top-level scan) | 10 |
| Inline event-listener registrations | 6 |
| `setInterval` calls | 2 |
| `setTimeout` calls | 2 |
| Direct localStorage references | 10 |
| Legacy store keys referenced | 12 |
| Inline style blocks | 2 (3,286 characters total) |
| External stylesheet links | 2 |
| External JavaScript modules | 2 |
| Explicit DOM IDs | 14 |

The page contains one large classic inline application script (about 50.5 KB), a small inline service-worker registration script, and two external ES modules:
- `src/ui/premium-dashboard.js`
- `src/runtime/boot.js`

The main inline script currently owns multiple concerns in one closure:
- localStorage compatibility adapter and legacy data keys;
- ORACLE / ULTRON mode state and rendering;
- voice language and reply-language preferences;
- command normalization, aliases, intent rules and follow-up handling;
- chat rendering and speech synthesis;
- contacts, reminders, timetable, lessons, quizzes, study sessions and backup/restore commands;
- safe calculator parsing;
- browser speech-recognition setup and voice-provider adapters;
- chat-history bridge to `window.ULTRON`;
- event binding, command chips and clock updates.

## 2. Current coupling and risks

1. **One large command dispatcher:** `run()` contains many unrelated command families and reads/writes shared state. Extracting it wholesale would make regressions hard to isolate.
2. **Shared mutable state:** `pending`, `quiz`, `lessonSession`, `lastCommandContext`, `follow`, `voice`, `listening`, and `speaking` are shared across functions. Module boundaries must pass explicit state/adapters rather than silently duplicating state.
3. **Legacy storage compatibility:** keys include `notes`, `tasks`, `timetable`, `quiz`, `links`, `name`, `events`, `routines`, `contacts`, `lessons`, `studySessions`, and `lessonResults`. Preserve key names, shapes, backup version 2 and restore compatibility.
4. **DOM contract:** the inline script and the dashboard/runtime modules share IDs and dynamically inserted elements. Keep all current IDs and event behavior until an explicit UI task changes them.
5. **Runtime bridge ordering:** `src/runtime/boot.js` defines `window.ULTRON` and dispatches `ultron:ready`; the current page listens for that event to attach the conversation store. Preserve this event contract and ensure the listener is installed before the event can fire.
6. **Voice API variability:** browser SpeechRecognition and the optional `window.claude.use('dictation')` adapter have different lifecycle/error behavior. Keep the existing fallback and permission-denied behavior.
7. **Timers and cleanup:** the page has clock/reminder intervals and voice retry timeouts. Do not accidentally create duplicate intervals or retry loops during module initialization.
8. **Existing source tests are brittle:** some tests inspect literal strings in `index.html`; moving code will require replacing those assertions with behavior-oriented tests, not simply deleting them.
9. **Offline cache:** `sw.js` currently caches the app's existing assets. Any extracted JS module must be added to the cache list and the cache version must be bumped.
10. **A/B ownership boundary:** do not change `server/`, `agents/`, AI provider/orchestrator internals, tool registry, security, sync, native agents, or CI workflows as part of the UI split. Keep the existing `window.ULTRON` integration surface unless ChatGPT-A agrees to a contract change.

## 3. Proposed target structure

This is a target shape, not a mandate to create every file in one change. Prefer a sequence of small extractions with tests between them.

```text
src/
  app/
    main.js                 # page bootstrap and composition root
    legacy-store.js         # compatibility adapter for existing oracle_* keys
    app-state.js            # explicit shared state and context helpers
    command-normalizer.js   # text cleanup, aliases and language-aware parsing
    command-router.js       # command dispatch; delegates to command modules
    commands/
      general.js            # help, greeting, calculation, conversion, search/open
      reminders.js          # reminder/event commands
      timetable.js          # timetable and calendar commands
      contacts.js           # contact selection and confirmed handoffs
      lessons.js             # lesson session and answer checking
      study.js               # study tracking and study commands
      routines.js            # routine creation and execution preview
  ui/
    chat-view.js             # transcript rendering and message links
    speech-output.js         # speech synthesis and stop controls
    voice-input.js           # recognition lifecycle and fallback states
    language-controls.js     # voice/reply language preferences
    mode-controls.js         # ORACLE / ULTRON UI binding
    command-chips.js         # quick command buttons
    clock.js                 # clock display lifecycle
  runtime/
    boot.js                  # existing runtime; do not alter in B-only work
```

Existing files such as `src/core/mode-manager.js`, `src/ai/identity-profiles.js`, and `src/study/study-workspace.js` should be inspected before creating overlapping modules. Reuse existing supported APIs where possible; do not duplicate core or A-owned logic.

## 4. Safe extraction sequence for B-002 and follow-up tasks

### Stage 0 — establish a behavior baseline
- Run the current `npm test` suite and save the exact TAP summary.
- Add/identify real behavior tests for storage round-trip, mode switching, command dispatch, follow-up mutation, lesson repetition, reminders, voice permission fallback, and chat-history persistence.
- Add a small manual smoke checklist for first load, typing, voice denial, mode switch, backup/restore and offline reload.
- Record the current service-worker cache name and asset list.

### Stage 1 — move the inline script intact
- Copy the application logic into `src/app/main.js` without reorganizing it.
- Replace the large inline script with a module script reference.
- Keep the small service-worker registration inline or move it in a separately tested change.
- Preserve the current DOM IDs, localStorage names, command phrases, message order, event timing and `ultron:ready` listener.
- Update the syntax test to validate the external module file (for example, using Node's `--check`) instead of requiring all application code to remain inline.
- Add `src/app/main.js` to the service-worker cache and bump the cache version.
- Run the complete suite and compare the manual smoke checklist before proceeding.

### Stage 2 — extract leaf modules first
Extract low-coupling functions with explicit inputs/outputs: safe calculator, text normalizer, date/time helpers, language preference persistence, and chat rendering. Keep adapters thin and avoid changing command matching behavior.

### Stage 3 — extract voice and UI lifecycle
Move speech output and speech recognition into separate controllers with explicit `start`, `stop`, `dispose` and status callbacks. Preserve browser fallback, optional dictation adapter, permission-denied copy, push-to-talk behavior and conversation-mode retry semantics.

### Stage 4 — split command families
Move one command family per small branch. Pass a shared context object containing storage, message output, confirmation, time helpers and state. Keep command precedence unchanged; add tests for ambiguous commands and follow-up context.

### Stage 5 — simplify composition root
Only after the extracted modules are stable should `main.js` become a small bootstrap that creates adapters, binds UI and registers the router. Do not rewrite the runtime bridge or A-owned services.

## 5. Acceptance criteria for B-002

- All existing Study Hub features and data keys remain intact.
- No command aliases, matching precedence, response wording, confirmations or follow-up behavior change unintentionally.
- ORACLE / ULTRON switching still works and preserves shared data.
- Voice start/stop, permission-denied fallback and speech stop work in supported browsers; unsupported browsers retain text input.
- Conversation history still attaches after `ultron:ready` and does not duplicate the current user turn.
- Backup version 2 export and legacy restore behavior remain compatible.
- Extracted assets load offline after a service-worker update.
- No duplicate timer loops or event handlers are introduced.
- `npm test` and relevant behavior tests pass; app load is manually verified before merge.

## 6. Recommendation

Proceed with Stage 0, then Stage 1 as the smallest behavior-preserving B-002 change. Do not attempt a full command-router rewrite in the same branch. The main risk is shared mutable state and timing, not file size alone. The goal is to reduce coupling while retaining the current stable behavior and low-end-device footprint.
