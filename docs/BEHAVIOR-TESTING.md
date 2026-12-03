# Behavior-focused regression testing

B-098 replaces source-string assertions for dashboard features with tests that exercise the real Study Workspace API and a browser-level user flow.

## What is now exercised

- Study task and note creation, completion, persistence across workspace recreation and search.
- Timetable, reminder snooze/due behavior and exam countdown.
- Study-session and quiz analytics.
- Backup/restore round-trip and rejection of invalid backup collections.
- Playwright interaction with the actual Study Hub UI: open the panel, create a task, mark it complete and verify the persisted state through the public workspace API.

## Static checks that remain

The inline-script syntax test intentionally reads `index.html` and parses its inline scripts. It is a syntax/packaging check, not proof that a feature works. The Pages workflow test checks deployment configuration, which is a repository contract rather than a runtime feature test.

## Run

```powershell
npm test
```

The separate Playwright workflow installs its pinned test runner and Chromium, starts the local server, and runs `tests/e2e/smoke.mjs`. See [the Playwright guide](PLAYWRIGHT-E2E.md).

A passing test suite does not replace manual checks for mobile layout, screen readers, offline behavior, permissions, voice hardware or low-end-device performance.
