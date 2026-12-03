# ORACLE / ULTRON

**ORACLE** is a browser-based personal assistant prototype with a local-first Study Hub and an optional Node.js AI gateway. **ULTRON** is its concise, execution-oriented identity. Both modes share the same browser-local data and command engine.

> This repository is an incremental prototype, not a complete universal assistant. Read the limitations below before assuming a capability is available.

## What is in the current `main` branch

- ORACLE / ULTRON identity switching and mode-specific response profiles.
- A responsive browser dashboard with Live Systems, Memory, Settings and Diagnostics panels.
- Local-first study and productivity features, including tasks, notes, timetable, reminders, exam countdowns, flashcards, mistake records, lesson records, focus sessions and study analytics.
- Local conversation history and a read-only memory dashboard.
- Text commands and browser speech recognition/synthesis where the browser supports them.
- Browser capability reporting, permission prompts and read-only diagnostics.
- An allow-listed tool registry and approval-gated multi-step execution scaffolding.
- An optional same-origin Node.js gateway for an OpenAI-compatible chat endpoint. No AI provider is configured by default.
- A service worker that caches the core application shell for repeat/offline loading.

Features described in open pull requests or roadmap documents are not necessarily part of `main`. Treat the checked-out source as the authority for what is currently available.

## Quick start

<badge color="success">Windows 11</badge>

**Requirements:** Node.js 20 LTS or newer and a modern browser.

1. Clone or download this repository.
2. Open the project folder.
3. Double-click `SETUP-ORACLE.bat` once. It checks Node.js, installs dependencies and runs the automated tests.
4. Double-click `START-ORACLE.bat` to start the local server.
5. Keep the terminal window open and visit <http://127.0.0.1:3000>.

### Run from PowerShell

```powershell
node --version
npm install
npm test
npm start
```

The server defaults to `127.0.0.1:3000`, so it listens on the local machine only. Set `PORT` to change the port. Do not change `HOST` to a network-facing address unless you understand the security implications.

There is no frontend build step in the current package scripts. The application is served directly from the repository files.

## Optional AI provider configuration

The app works without an AI API key for its local command, dashboard and study features. Generative replies through the gateway require all three server-side environment variables:

- `AI_BASE_URL` — an HTTPS base URL for an OpenAI-compatible API.
- `AI_API_KEY` — the provider key.
- `AI_MODEL` — the model name supported by that endpoint.

The gateway rejects non-HTTPS provider URLs. Keep secrets in the server environment; never put API keys in browser JavaScript, HTML, committed files or chat messages. Provider use may incur charges according to the provider's pricing. No provider is enabled by default.

For a local setup, configure environment variables only in your private terminal/session or a private, ignored environment file. Do not commit real secrets.

## Privacy and local data

- Study and assistant data is stored in the current browser profile on this device. Clearing site data or changing browser profiles can remove or hide it.
- The optional server writes local audit data under `.oracle-local/`; that directory is ignored by Git.
- No account, cloud sync or cross-device synchronisation is enabled in the current main-branch baseline.
- Camera, microphone, notification and other browser permissions should be requested only after an explicit user action. Browser speech recognition may process audio through the browser or its configured provider; check the browser's own privacy behavior before enabling it.
- External destinations such as calendar, search, phone or messaging apps require their own app/browser support and may require an internet connection.
- Do not store passwords, payment details, one-time codes or other secrets in notes or drafts.

## Offline behavior and browser support

The service worker caches the application shell for repeat visits. The first visit and initial cache installation require the app files to be available; an offline reload cannot work before the shell has been cached successfully.

Offline availability does not make every feature offline-capable. External websites, configured AI providers, calendar links and some browser speech services may require an internet connection. Browser APIs vary by device and browser; unsupported capabilities should remain unavailable rather than being simulated as successful.

A current Chromium-based browser (Chrome or Edge) is the recommended starting point. Test speech, notifications, wake lock and external app handoffs on the actual target device before relying on them.

## Project layout

| Path | Purpose |
| --- | --- |
| `index.html` | Browser application entry point and primary dashboard shell |
| `src/runtime/` | Boot, browser capability and diagnostics helpers |
| `src/ai/` | ORACLE / ULTRON identity profiles and provider-neutral conversation engine |
| `src/memory/` | Local memory and conversation history |
| `src/tools/` | Allow-listed runtime tool registry |
| `src/study/` | Study workspace and learning/productivity features |
| `src/ui/` | Dashboard panels, styles and UI helpers |
| `server/` | Optional same-origin Node.js API gateway |
| `agents/windows/` | Early Windows-agent scaffolding; not general OS automation |
| `tests/` | Automated Node.js tests |
| `docs/` | Project brief, backlog, handoff and development notes |

## Development and tests

- Node.js 20 LTS or newer.
- `npm test` runs the Node built-in test runner (`node --test`).
- `npm start` runs the local gateway and static file server.
- There is no dependency on a frontend bundler in the current package scripts.

Before proposing a change, run the focused test for the changed module and then the full test suite. For UI changes, also verify the app loads in a real browser at narrow and desktop widths. Automated tests do not replace keyboard, screen-reader, permission, offline and target-device checks.

Use a short feature branch per task. Preserve user data and original files. Do not merge a draft PR or bypass a failed check. Review `docs/BACKLOG.md`, `docs/HANDOFF.md` and `docs/LAST-GOOD.md` before starting or merging work.

## Known limitations

The current `main` branch is a foundation, not a finished universal assistant. In particular:

- No account system, cloud sync or paired Android companion.
- No general-purpose Windows/Android operating-system control.
- No unrestricted browser automation or permission bypass.
- No durable autonomous background-agent service.
- No default AI provider or built-in paid API subscription.
- No guarantee that every browser speech, notification or device API is supported.
- No claim of complete end-to-end verification on every target device.

The master brief describes the intended long-term direction; it must not be read as a list of already-shipped features.

## Project direction

See [the Master Brief](docs/MASTER-BRIEF-v2.0.md), [the backlog](docs/BACKLOG.md), [the handoff board](docs/HANDOFF.md) and [the current status report](docs/STATUS.md) for requirements, task ownership and known gaps.
