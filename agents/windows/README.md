# ORACLE Windows Helper

A small, local-only Windows helper for explicitly approved desktop actions. It is being built in small, reviewable stages. The first stage is only the safe HTTP foundation; it does not launch programs or access personal files.

## Safety defaults

- Binds to IPv4 loopback only: `127.0.0.1`.
- Has no outbound network client and uses only Node.js built-in modules.
- `GET /health` is the only route in this foundation stage.
- Configuration is validated before the server starts.
- Local configuration, pairing tokens and logs are ignored by Git.

## Folder map

```text
agents/windows/
├── README.md
├── .gitignore
├── config.example.json
└── src/
    ├── server.js       # Local HTTP server and health route
    ├── config.js       # Safe defaults and config validation/loading
    ├── actions/        # Future allow-listed desktop actions
    ├── security/       # Future authentication and path checks
    └── util/           # Shared response and utility helpers
```

## Requirements

Node.js 20 or newer. No npm installation is needed.

## Start the foundation

1. Copy `config.example.json` to `config.json`.
2. From the repository root, run:

   ```powershell
   node agents/windows/src/server.js
   ```

3. Open `http://127.0.0.1:4317/health`.

The server prints a short startup message. It must never be exposed on your Wi-Fi/LAN. Do not change the bind address; later stages will keep this restriction enforced in code.

## Tests

Run the focused tests from the repository root:

```powershell
node --test tests/agent-windows-*.test.mjs
```

The Windows-only behavior will be covered by a separate manual checklist in a later stage.

## Pairing and authentication

On first start, the helper creates `agents/windows/pairing-token`. This file is ignored by Git. Treat it like a password: do not share it, paste it into screenshots, or commit it. On Windows, the helper requests owner-only file permissions where Node supports them; verify the file's Windows Security permissions on your machine.

Every route except `GET /health` requires:

```http
Authorization: Bearer YOUR_LOCAL_PAIRING_TOKEN
```

The token can be rotated with an authenticated `POST /auth/rotate`. The response contains the replacement token once. Save it safely; the previous token is invalid immediately. Repeated failed attempts cause a temporary lockout. Request bodies are capped at 8 KiB, Host headers must be loopback, and the server sends no CORS permission headers.

The helper has no outbound network client. The local HTTP listener is for loopback requests only.

## Full helper guide

- Setup: `docs/agent-windows/setup.md`
- Manual Windows checklist (UNTESTED until performed): `docs/agent-windows/manual-checklist.md`
- Threat model: `docs/agent-windows/threat-model.md`
- API reference: `docs/agent-windows/api-reference.md`
- Approval flow: `docs/agent-windows/approval-flow.md`
- Audit format: `docs/agent-windows/audit-format.md`

Run `agents/windows/SETUP-AGENT.bat` to create ignored local settings, then `agents/windows/START-AGENT.bat` to start. The sample apps list contains Notepad and Calculator. Create an approved-folders list yourself using folders that already exist.

## Security defaults

No local allow-list or approval policy means no action can run. All missing action levels are blocked. Screenshot and clipboard actions require per-request approval. Clipboard reads return only bounded text that passes secret-like pattern checks; contents are not logged or retained as history. The helper's audit log and local settings are ignored by Git.
