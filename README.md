# ORACLE / ULTRON

A browser-based personal assistant prototype with two operating identities:

- **ORACLE** — calm, conversational everyday and study helper.
- **ULTRON** — concise, execution-oriented advanced identity.

Both modes share the same local data and command engine. Switching modes changes the identity profile and interface accent; it does not change the underlying AI model.

## Current capabilities

- Text commands and browser speech recognition/synthesis where supported, with selectable English (India) and Hindi (India) voice language.
- Local notes, tasks, timetable, study questions, saved links, routines and reminders.
- Local conversation history (last 100 user/assistant messages).
- Read-only searchable dashboard for existing saved information on this device.
- ORACLE / ULTRON mode toggle.
- Browser capability detection without requesting permissions at startup.
- Explicit allow-listed runtime tools with approval-gated multi-step agent execution.
- Provider-neutral AI conversation engine with bounded history, cancellation/timeout handling and mode-specific instructions; no provider is enabled by default.
- Opt-in, bounded retrieval of matching local memory for configured AI providers.
- Read-only runtime diagnostics and service-worker cache v8.
- Responsive HUD styling and a service-worker cache for supported offline assets.

## Run locally

Use Node.js 18 or newer for tests:

```sh
npm test
```

Serve the folder over localhost (for example, with Python):

```sh
python -m http.server 8000
```

Then open `http://localhost:8000`. Microphone and device APIs vary by browser; production use generally requires HTTPS.

## Local data and privacy

The app stores its current notes, tasks, conversation history and other saved items in browser localStorage on this device. The memory dashboard only reads and displays saved entries; it does not upload or delete them. Clearing browser site data can remove this information. Do not save passwords, payment details or other secrets in the assistant.

## Important limitations

- The current command engine is primarily rule-based. The AI provider interface is ready for an adapter, but no live provider is configured; a compatible model endpoint/backend is still required for generative responses.
- Agent execution is allow-listed and requires explicit approval; autonomous background agents are not implemented.
- Cloud sync and login are not implemented.
- No paid AI service or API key is enabled.
- Voice, camera, notifications, Bluetooth, USB and serial features depend on browser/device support and user permissions.
- Camera and notification permissions are not requested automatically at startup.
- Browser/device testing is still required before treating this as a release.

## Development status

Active work is on `phase-4-9/mega-build`. Keep `main` unchanged until the Phase 10 browser/device test pass and review are complete. See [PHASE4-9-STATUS.md](PHASE4-9-STATUS.md) for the integration checklist.
