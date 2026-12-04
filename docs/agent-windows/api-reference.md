# Windows Helper API Reference

The server listens only on `127.0.0.1`. Every route except `GET /health` requires:

```http
Authorization: Bearer <pairing-token>
```

The helper accepts only loopback Host headers, caps request bodies at 8 KiB, and permits browser CORS only for the exact HTTP loopback `appOrigin` in `config.json` (default `http://127.0.0.1:3000`). Preflight permits GET/POST and Authorization/Content-Type only; wildcard origins and credentials are never enabled. Requests without an Origin header remain available to local CLI tools. The helper uses the response envelope:

```json
{
  "ok": true,
  "code": "OK",
  "message": "Short status message",
  "data": {}
}
```

## Routes

| Method | Route | Authentication | Purpose |
|---|---|---|---|
| GET | `/health` | No | Status and version only |
| POST | `/auth/rotate` | Yes | Replace pairing token; response contains the new token once |
| POST | `/actions/:action` | Yes | Submit an action through allow/ask/blocked policy |
| GET | `/approvals` | Yes | List pending/cancel-window requests |
| POST | `/approve/:id` | Yes | Approve a request; action runs after the cancel window |
| POST | `/deny/:id` | Yes | Deny or cancel a request |
| GET | `/status` | Yes | Counts only; no paths, token values or action arguments |

The server returns `UNAVAILABLE` for action routes unless startup successfully configured the allow-lists, dispatcher and approval manager. An `ask` action returns HTTP 202 and an approval id. A blocked action returns HTTP 403.

## Action submission

All action requests are JSON objects. The action name is the final URL segment.

| Action | Required fields | Result |
|---|---|---|
| `openApp` | `id` | Launches only the matching app allow-list entry |
| `openFolder` | `path` | Opens an existing folder inside an approved folder |
| `openFile` | `path` | Opens an existing approved file with its default app |
| `listFolder` | `path` | Returns at most 100 names, types and sizes |
| `fileInfo` | `path` | Returns only file size and modified time |
| `takeScreenshot` | `approved: true` | Captures to the configured approved screenshots folder; returns path only |
| `clipboardRead` | `approved: true` | Reads bounded text after approval; secret-like content is refused and clipboard text is not logged or retained |
| `clipboardWrite` | `text`, `approved: true` | Copies bounded, non-secret-like text; text is never returned or logged |
| `clipboardClear` | `approved: true` | Clears clipboard contents |

All actions accept optional `dryRun: true` where supported. Dry-run still validates allow-lists and approval requirements but does not launch a process, read the clipboard, or alter the clipboard.

### Example: request Notepad

```json
POST /actions/openApp
{
  "id": "notepad"
}
```

If policy is `ask`, the response includes `data.id` and `data.readBack`. Review the read-back, then call `POST /approve/<id>` or `POST /deny/<id>`.

### Example: file information

```json
POST /actions/fileInfo
{
  "path": "C:\\Safe\\Documents\\notes.txt",
  "dryRun": true
}
```

## Structured error codes

- `NOT_ALLOWED`: action or path is not approved.
- `NOT_FOUND`: requested item does not exist.
- `TIMEOUT`: operation exceeded its time limit.
- `BLOCKED`: policy, emergency stop or privacy guard refused the action.
- `EXPIRED`: approval expired.
- `UNAUTHORIZED` / `LOCKED`: pairing authentication failed or is temporarily locked.
- `REQUEST_TOO_LARGE`: request body exceeds the 8 KiB cap.
- `AUDIT_TAMPERED`: audit verification failed; action execution is refused.

Clipboard reading requires an `ask` approval by default and an explicit per-request approval before the helper reads text. Only bounded, valid UTF-8 text is considered; common six-digit codes, long digit runs, card-like number runs and credential labels cause a `BLOCKED` response without returning the clipboard contents. The helper never writes clipboard contents to logs or history. These checks are heuristic and do not prove that arbitrary text is safe, so do not copy secrets before approving a read.
