# Windows Helper API — approval routes

All routes except `GET /health` require a valid pairing-token Bearer header. Requests must use a loopback Host header. No CORS headers are sent.

## Routes

| Method | Route | Purpose |
|---|---|---|
| GET | `/health` | Public status and version only |
| POST | `/auth/rotate` | Rotate the pairing token |
| POST | `/actions/:action` | Submit an action under the configured allow/ask/blocked policy |
| GET | `/approvals` | List pending and cancel-window approvals |
| POST | `/approve/:id` | Approve a pending request; execution waits through the cancel window |
| POST | `/deny/:id` | Deny a pending request or cancel an approved-waiting request |

Action submission accepts a small JSON object and is capped by the server request-size limit. An `ask` action returns HTTP 202 with an approval id and plain-language read-back. A `blocked` action returns HTTP 403. The approval manager is not active unless the app startup supplies a configured dispatcher and policy.

## Action names

`openApp`, `openFolder`, `openFile`, `listFolder`, `fileInfo`, `takeScreenshot`, `clipboardRead`, `clipboardWrite`, and `clipboardClear`.

Clipboard read is intentionally disabled. Screenshot and clipboard write/clear require per-request approval in addition to the action policy.
