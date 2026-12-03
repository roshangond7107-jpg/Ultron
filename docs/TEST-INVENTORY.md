# Automated Test Inventory

**Reviewed ref:** `main` at `d6160f4659204ca9de8eaa10093d207221dea19b`  
**Package command:** `npm test` → `node --test`  
**Review date:** 2026-12-03

## Classification summary

The owner-reported baseline is 67/67. The current test files contain **66 named `node:test` cases plus one standalone safe-calculator assertion script**. The classification below treats that standalone script as one test-suite entry because it is executed by the test runner and performs real assertions.

- **43 behavior-oriented checks:** exercise functions, storage adapters, API routes, validation, permission boundaries or state transitions.
- **24 source/configuration/syntax checks:** inspect source strings, markup labels, workflow configuration, cache declarations or JavaScript parseability. These are useful regression tripwires but do not prove the UI feature works end-to-end.
- The 67 total is a static inventory count from the reviewed files, not a fresh test execution. The exact runner summary must be confirmed by CI.

## Behavior-oriented checks (43)

| File | Count | What is exercised |
|---|---:|---|
| `tests/agent-orchestrator.test.mjs` | 2 | Approval blocks tool execution; registered-tool and plan-size validation. |
| `tests/context-retrieval.test.mjs` | 2 | Opt-in retrieval state and bounded matching results. |
| `tests/conversation-engine.test.mjs` | 5 | Provider-off default, input/history bounds, identity profile, reset, invalid output/errors, preference validation. |
| `tests/conversation-store.test.mjs` | 2 | Append/list/clear and role/content/history validation. |
| `tests/identity-profiles.test.mjs` | 2 | ORACLE/ULTRON profiles and safe fallback. |
| `tests/memory-dashboard.test.mjs` | 3 | Read-only local memory mapping, malformed-entry handling and search behavior. |
| `tests/reply-language.test.mjs` | 3 | Server language prompt and conversation-engine language forwarding using a mock provider. |
| `tests/runtime-capabilities.test.mjs` | 4 | Read-only capability detection and storage diagnostics without requesting permissions or mutating storage. |
| `tests/runtime-diagnostics.test.mjs` | 1 | Diagnostics report browser capabilities without invoking permission APIs. |
| `tests/server.test.mjs` | 8 | Health/provider-disabled behavior, credential gate, prompt injection boundary, CORS, history envelope, insecure provider rejection, hidden-file blocking and preference prompt validation. |
| `tests/study-workspace.test.mjs` | 10 | Task/note/search, timetable/reminders, exams/flashcards/mistakes, quiz/session analytics, PDF metadata, backup/restore, focus plan, planner/revision and repeat reminders. |
| `tests/safe-calculator.test.cjs` | 1 suite | Standalone functional assertions: six arithmetic results and seven rejected expressions. |

## Source/configuration/syntax checks (24)

| File | Count | What is inspected | Limitation |
|---|---:|---|---|
| `tests/command-language.test.mjs` | 14 | Hindi/Hinglish command aliases, dashboard labels, service-worker cache strings, voice controls, Study Hub control labels, offline guard, PDF extraction labels and version strings. | Primarily regex/string presence; does not dispatch UI events or prove flows complete. |
| `tests/index-script-syntax.test.mjs` | 2 | Parses inline scripts; checks source for a persisted-turn guard. | Syntax parse is a static parse check, not runtime/browser execution; second check is source-pattern based. |
| `tests/pages-workflow.test.mjs` | 1 | Pages workflow branch, permissions and deploy action declarations. | Does not deploy or verify the published site. |
| `tests/student-dashboard.test.mjs` | 7 | Commands, backup keys, controls, styles, language options, service-worker asset names, responsive CSS declarations and HTML closing tag. | Does not operate the UI, inspect real viewport overflow or verify browser storage behavior. |

## Recommended replacement order

1. Keep all behavior tests; add regression tests before changing Study Hub storage or UI.
2. Replace source-presence checks with DOM/browser interaction tests where practical.
3. Keep static checks only for invariants that are genuinely source-level (syntax, forbidden external URLs, cache manifest consistency, no secrets).
4. Add Playwright only after an owner-approved lightweight setup and CI compatibility check.
5. Keep the 390px/mobile, laptop, keyboard, screen-reader, voice, offline and device permission checks in the beginner manual guide until automated browser coverage exists.
