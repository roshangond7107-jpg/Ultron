# ORACLE / ULTRON

ORACLE / ULTRON is a **browser-based personal assistant prototype** with two operating identities:

- **ORACLE** — conversational everyday and study helper.
- **ULTRON** — concise, execution-oriented assistant identity.

Both identities share the current browser's local workspace and command engine. Switching modes changes the assistant profile and presentation; it does not switch the underlying AI model.

> **Project status:** this README describes what is present on the repository's `main` branch. Features in open or draft pull requests are not part of the main-branch release baseline until they are merged. See [Project status](docs/STATUS.md), [Prioritized backlog](docs/BACKLOG.md), and [Shared handoff](docs/HANDOFF.md).

## What is currently in main

### Assistant and runtime
- Browser-based chat and rule-based command handling.
- ORACLE / ULTRON identity profiles and mode switching.
- Bilingual English/Hindi/Hinglish voice commands and spoken replies with adaptive listening, conversation mode, an optional wake phrase, barge-in, command review, and per-mode ORACLE/ULTRON voice profiles; browser speech recognition and synthesis are used where supported.
- Optional same-origin Node.js AI gateway. No external AI provider is configured by default.
- Allow-listed tool registry and approval-gated plan execution; this is not unrestricted desktop automation.
- Runtime commands share an explicit permission contract (`allowed`, `ask-first`, `blocked`) and a bounded, local-only audit log. Unknown commands ask first; banking, OTP and password actions are blocked.
- Read-only browser capability diagnostics, passive desktop/phone/tablet profiles, and an explicit local-active / remote-not-paired device status panel; this is not device pairing or sync.
- Permission-on-action behavior and a unified task/device approval centre with per-command allow, ask-first and block controls.
- Network access starts blocked. Saying `go online` grants temporary access for 15 minutes; `go offline` closes the window sooner. The app blocks cross-origin `fetch()` calls while offline, and its service worker gates same-origin network requests.

### Study and productivity
- Local Study Workspace for tasks, notes, timetable, reminders, exams and countdowns.
- Flashcards and spaced-repetition review, mistake records, lesson records, quiz history and study-session tracking.
- Revision planning, daily/weekly summaries and local backup/restore.
- User-selected PDF viewing with locally vendored PDF.js, selectable-text extraction, progress and page bookmarks, source/page citations, and cancellation/partial-text handling. Read-aloud and OCR are not implemented.
- Local import of DOCX, PPTX, multi-sheet XLSX, CSV/TSV and TXT/Markdown files into the local document library, plus table import/export and local knowledge search.
- Local document study aids: an extractive summary and an explain-selection view (key terms, definition sentences, related sentences) with page labels. Both run on-device with no AI model; summary is extractive, not paraphrased.
- Study data is stored locally in this browser profile. It is not synced across devices.

### Privacy and offline behavior
- Local-first storage; cloud login and sync are not implemented.
- The app does not request camera or notification permission automatically at startup.
- The local server binds to the current laptop by default. The optional AI gateway requires private server-side configuration. The root `START-ORACLE.bat` launcher starts the separate Windows helper when its files are present; pairing still requires manually entering the local token, and the helper accepts only the exact configured ORACLE loopback origin.
- A service worker caches the static app shell and assets; availability of uncached resources still depends on network access.

## What is not complete

ORACLE is **not yet a finished universal personal assistant**. In particular, the main branch does not provide:
- Account-based device pairing or cross-device synchronization.
- A persistent background-job queue with restart recovery and pause/resume/cancel.
- General-purpose control of Android or arbitrary installed applications. A separate local Windows helper can open allow-listed apps and approved files/folders, list approved folders and expose consent-gated clipboard/screenshot actions; it must be started and paired separately.
- An always-on autonomous agent or unrestricted shell/browser automation. The Windows helper does not provide a general-purpose shell.
- A complete semantic knowledge system with verified source-grounded answers.
- A fully integrated communication platform or direct message delivery.
- A release-verified experience across all browsers, phones and assistive technologies.

Some of these capabilities are being developed in separate pull requests. Review the backlog and pull-request dependency chain rather than assuming a draft feature is already available in `main`.

## Run locally on Windows

**Requirements:** Node.js 22 LTS or newer and npm.

1. Download or clone this repository into a normal folder in your Windows user profile (avoid `Program Files` and cloud-synced folders while testing).
2. Install Node.js 22 LTS or newer (Node 22 and Node 24 are what CI tests).
3. Double-click `SETUP-ORACLE.bat` once to install dependencies and run the automated tests.
4. Double-click `START-ORACLE.bat`. It starts the local ORACLE server, then starts the local Windows helper when its files are present, waits for their health checks, and opens the browser.
5. Keep the minimized **ORACLE Server** and **Windows Helper** windows open while using the app.

Open [http://127.0.0.1:3000](http://127.0.0.1:3000) if the browser does not open automatically. The helper pairing token still needs to be entered manually in LIVE SYSTEMS; the launcher never reads or displays it.

### Run manually

From the repository directory:

```powershell
npm ci
npm test
npm start
```

The server is intended for local use and binds to loopback by default. Do not expose it to a network unless you have reviewed and deliberately configured the server security settings.

## Optional AI provider

The AI gateway is disabled until an operator configures a compatible HTTPS endpoint and server-side environment variables. Even after configuration, every provider requires a separate opt-in in the local AI Provider Consent panel before any chat is sent; consent is bound to the exact provider model and can be revoked there. The panel warns that messages may be shared with the selected provider and usage may incur charges. Never place API keys in browser code, commit them to the repository, or paste them into chat. Local study and command features do not require an AI API key.

## Local data and privacy

Saved study and assistant data lives in the current browser profile. Clearing site data can remove it. Back up important information before clearing browser data or moving to another device. Local browser storage is not encrypted vault storage; do not use it for passwords, payment-card data or other secrets.

External links and browser speech services may send the information needed for that specific action to the selected external provider. Review the provider's privacy terms before using those features.

## Tests and release checks

- Run the automated suite with `npm test`.
- GitHub Actions runs the `ULTRON checks` workflow for pull requests and main pushes, plus the Playwright browser smoke on pull requests.
- Automated tests do not replace browser testing, screen-reader checks, phone-size layout checks, permission testing, offline reload testing or low-end-device performance measurements.
- Before merging, follow [the last-good commit procedure](docs/LAST-GOOD.md) and the merge gates in [the backlog](docs/BACKLOG.md).

## Project documentation

- [Master Project Brief v2.0](docs/MASTER-BRIEF-v2.0.md)
- [ORACLE Master Roadmap and Cross-AI Development Constitution](docs/ORACLE-MASTER-ROADMAP.md)
- [Current project status and feature inventory](docs/STATUS.md)
- [Beginner manual testing guide](docs/BEGINNER-TESTING.md)
- [Private phone access over Tailscale (dashboard preview; not full pairing)](docs/PHONE-ACCESS.md)
- [Prioritized task backlog](docs/BACKLOG.md)
- [Branch cleanup inventory (approval required)](docs/BRANCH-CLEANUP-INVENTORY.md)
- [Developer handover brief (current)](docs/HANDOVER.md)
- [Historical task log and handoff evidence](docs/HANDOFF.md)
- [API contract](docs/API-CONTRACT.md)
- [Ownership boundaries](docs/OWNERSHIP.md)
- [Test inventory](docs/TEST-INVENTORY.md)
- [Last known-good main commit](docs/LAST-GOOD.md)

