# ORACLE / ULTRON

A browser-based personal assistant prototype with two operating identities:

- **ORACLE** — calm, conversational everyday and study helper.
- **ULTRON** — concise, execution-oriented advanced identity.

Both modes share the same local data and command engine. Switching modes changes the identity profile and interface accent; it does not change the underlying AI model.

## Current capabilities

- Study Workspace API and Study Hub: priority/due-date tasks, tagged notes, editable timetable, next class, editable/snoozable/repeating reminders, exam countdowns, spaced-repetition flashcards, mistake notebook, lesson records, quiz history, daily/weekly analytics, focus presets, searchable study data and versioned backup/restore.
- PDF library metadata supports page resume and bookmarks. PDFs remain local user-selected files and are not copied into browser storage; read-aloud depends on browser speech support.
- Privacy/data status is local-first. No cloud sync is enabled.


- Text commands and browser speech recognition/synthesis where supported, with selectable English (India) and Hindi (India) voice language.
- Local notes, tasks, timetable, study questions, saved links, routines and reminders.
- Offline contacts with confirmation-gated call, SMS, and WhatsApp handoff; the user reviews and sends/calls themselves.
- Multi-part lesson builder, question/answer lesson mode, weak-part repetition, and a built-in sample lesson.
- Subject-based study sessions with daily/weekly totals and weak-topic summaries.
- Google Calendar event links, explicit notification permission, and screen wake-lock controls.
- Local conversation history (last 100 user/assistant messages).
- Read-only searchable dashboard for existing saved information on this device.
- ORACLE / ULTRON mode toggle.
- Browser capability detection without requesting permissions at startup.
- Explicit allow-listed runtime tools with approval-gated multi-step agent execution.
- Provider-neutral AI conversation engine with bounded history, cancellation/timeout handling and mode-specific instructions; no provider is enabled by default.
- Opt-in, bounded retrieval of matching local memory for configured AI providers.
- Strictly read-only runtime diagnostics and service-worker cache v10.
- Responsive premium black-and-red dashboard, slide-out Live Systems / Memory / Settings / Diagnostics panels, and student quick actions.
- Responsive offline dashboard assets precached by service-worker cache v10.

## Run locally (Windows 11)

1. Install Node.js 20 LTS or newer from the official Node.js website.
2. Double-click `SETUP-ORACLE.bat` once. It checks Node.js, installs project dependencies and runs automated tests.
3. Double-click `START-ORACLE.bat` whenever you want to launch the assistant. Keep its terminal window open while using ORACLE.
4. The launcher opens `http://127.0.0.1:3000` in your browser. Alternatively, use PowerShell commands `npm test` and `npm start` manually.

The server binds to your laptop only by default; it is not exposed to your local network. The AI gateway remains disabled until you deliberately configure server environment variables. For local command, memory, UI and voice testing, no API key is needed. Do not create or share API keys in browser code or chat.

For a later hosted deployment, set `HOST=0.0.0.0` and configure `AI_BASE_URL`, `AI_API_KEY`, and `AI_MODEL` privately in the hosting platform's environment settings. The base URL must use HTTPS and expose an OpenAI-compatible `/chat/completions` endpoint. Never commit real secrets.

## Local data and privacy

The app stores its current notes, tasks, conversation history and other saved items in browser localStorage on this device. The memory dashboard only reads and displays saved entries; it does not upload or delete them. Clearing browser site data can remove this information. Do not save passwords, payment details or other secrets in the assistant.

## Important limitations

- The current command engine is primarily rule-based. A same-origin Node.js API gateway and OpenAI-compatible provider adapter are implemented. No provider is configured by default; generative responses require a compatible HTTPS endpoint and server-side environment settings.
- Agent execution is allow-listed and requires explicit approval; autonomous background agents are not implemented.
- Cloud sync and login are not implemented.
- No paid AI service or API key is enabled by default. Provider usage may incur charges depending on the endpoint configured by the operator.
- Voice, camera, notifications, Bluetooth, USB and serial features depend on browser/device support and user permissions.
- Camera and notification permissions are not requested automatically at startup.
- The GitHub Actions test suite covers source syntax and feature-presence checks; real browser/device testing is still required before treating this as a release.
- The app is offline-first and uses no AI API key for the added student features. External links such as Google Calendar, phone, SMS and WhatsApp require their respective apps or internet connection.

## Development status

Active work is on `feature/premium-offline-student-dashboard` in draft PR #3. `main` remains unchanged until the owner approves the PR. See the phase audit reports for implemented work and outstanding browser/device verification.
