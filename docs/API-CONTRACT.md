# Current local API contract

This documents the current server routes and in-process runtime security APIs. New routes or runtime interfaces must update this document.

## Shared behavior

- The server defaults to `127.0.0.1:3000`; `HOST` and `PORT` can override the bind address and port.
- Requests with an `Origin` whose host differs from the request `Host` are rejected with HTTP 403. Invalid origins are also rejected.
- JSON responses use `Content-Type: application/json; charset=utf-8`, `Cache-Control: no-store`, and `X-Content-Type-Options: nosniff`.
- Request JSON is capped at 48,000 bytes. Invalid JSON returns HTTP 400; oversized JSON returns HTTP 413.
- Unknown static paths return HTTP 404. Non-GET/HEAD static methods return HTTP 405. Dot-prefixed path segments and `node_modules` are not served.
- There is no API token authentication yet. A-006 will add it and this contract must be revised.

## `GET /api/health`

No request body.

Success: HTTP 200

```json
{"ok":true,"aiConfigured":false}
```

`aiConfigured` is true only when the server has a complete HTTPS provider configuration (`AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL`). The endpoint does not expose the key or model value.

## `GET /api/audit`

No request body. This route is available only when the socket peer is an IPv4 or IPv6 loopback address. It ignores forwarding headers such as `X-Forwarded-For`. The server reads `.oracle-local/audit.jsonl`; if the file does not exist, it returns an empty list. Reads are capped at 1 MiB and do not create or modify the file.

Success: HTTP 200

```json
{"entries":[{"time":"2026-12-03T10:00:00.000Z","actor":"user","tool":"notes.read","argsSummary":"one note","result":"allowed"}]}
```

Known errors:

| HTTP | Response | Cause |
| --- | --- | --- |
| 403 | `{"error":"Audit log is available only to local clients."}` | Socket peer is not loopback. |
| 405 | `{"error":"Method not allowed."}` | Method other than GET. |
| 413 | `{"error":"Audit log is too large."}` | Audit file exceeds 1 MiB. |
| 500 | `{"error":"Audit log could not be read."}` | File access, UTF-8 decoding or JSONL parsing failed. |

The route does not support `HEAD`. Responses use the shared JSON headers and `Cache-Control: no-store`.

## `POST /api/audit/events`

Accepts one local audit event and appends it to the private JSONL file. The socket peer must be loopback, and any supplied Origin must match the request Host. The browser client sends only an allowlisted summary; the server stamps the time and applies the audit logger's redaction. This write route is separate from the read-only `GET /api/audit` route. Per-install tokens are not yet required; that is tracked by A-006.

Request `Content-Type: application/json`. The body is limited to 4 KiB and must contain exactly these string fields:

```json
{"actor":"assistant","tool":"notes.read","argsSummary":"input=object; fieldCount=1","result":"execution-started"}
```

- `actor`: `assistant`, `user` or `system`.
- `tool`: a tool-style identifier, or `unknown` for a blocked invalid name.
- `argsSummary`: at most 500 UTF-8 bytes; raw input values are not accepted from the runtime client.
- `result`: a status such as `approval-granted`, `approval-denied`, `execution-started`, `execution-succeeded` or `execution-failed`, at most 160 UTF-8 bytes.

Success: HTTP 201 `{"ok":true}`. Invalid events return 400, non-JSON content types return 415, oversized bodies return 413, non-loopback peers return 403, and write failures return 500. The route does not support GET or HEAD.

## Task progress events

The in-process runtime exposes `runtime.tasks.start(plan, { approved })`, `approve(id)`, `deny(id)`, `approveStep(id, stepId, approved)`, `pause(id)`, `resume(id)`, `cancel(id)`, `get(id)`, `list()` and `wait(id)`. Plans keep the existing tool allow-list and may include `{ "type":"approval", "id":"confirm-send", "message":"Confirm this step." }`. The orchestrator waits at that step until the matching approval decision arrives. Pause takes effect at the next tool boundary; cancellation passes an `AbortSignal` to the tool handler as its second argument. Task snapshots omit tool inputs and results.

The browser runtime posts progress to `/api/tasks/{taskId}/events`, and local clients can subscribe to the same path using Server-Sent Events.

### `POST /api/tasks/{taskId}/events`

The socket peer must be loopback and any supplied Origin must match the request Host. The JSON body is limited to 4 KiB and accepts only `type`, `status`, `totalSteps`, and optional `step` and `tool` fields. Task IDs and tool names are validated; raw inputs, results, approval messages and extra fields are rejected. Progress is kept in memory only, with a 100-event replay window per task and a bounded 128-task hub.

```json
{"type":"step-started","status":"running","step":1,"totalSteps":2,"tool":"notes.read"}
```

Success: HTTP 202 `{"ok":true}`. Invalid JSON or fields return 400, non-JSON content types return 415, oversized bodies return 413, non-loopback peers return 403, and exhausted in-memory capacity returns 429.

### `GET /api/tasks/{taskId}/events`

Requires a loopback socket peer and returns `Content-Type: text/event-stream`. An optional numeric `Last-Event-ID` header resumes after that event. Events use the `task-progress` event name and include a server-assigned event ID, task ID, timestamp, and the allowlisted progress fields. Streams remain open until the client disconnects; no polling or heartbeat timer is used. The route does not support HEAD. Event history is in memory and is cleared when the server restarts.

## `POST /api/chat`

Request `Content-Type: application/json`.

```json
{
  "mode": "ORACLE",
  "messages": [{"role":"user","content":"Hello"}],
  "language": "en",
  "preferences": {"humour":"off","responseLength":"balanced"}
}
```

- `mode`: required; `ORACLE` or `ULTRON`.
- `messages`: required array of 1–14 entries. Each entry has role `user` or `assistant` and non-empty string `content` up to 8,000 characters. Client `system` messages are rejected.
- `language`: optional; `en`, `hi` or `hinglish`. Unknown values fall back to `en`.
- `preferences`: optional. `humour` is `off`, `low` or `high`; `responseLength` is `short`, `balanced` or `detailed`. Unknown values fall back to `off` and `balanced`.

Success: HTTP 200

```json
{"text":"Assistant response"}
```

Known errors:

| HTTP | Response | Cause |
| --- | --- | --- |
| 400 | `{"error":"Invalid chat request."}` | Invalid mode, messages, role or content. |
| 403 | `{"error":"Cross-origin request rejected."}` or `{"error":"Invalid request origin."}` | Origin check failed. |
| 405 | `{"error":"Method not allowed."}` | Method other than POST. |
| 413 | `{"error":"Request too large"}` | JSON body exceeds 48,000 bytes. |
| 429 | `{"error":"Rate limit reached. Try again shortly."}` | More than 12 requests from one IP in a rolling 60-second window. |
| 502 | `{"error":"AI provider request failed."}`, `{"error":"AI provider returned an invalid response."}` or `{"error":"AI provider is temporarily unavailable."}` | Provider error, invalid response or timeout. |
| 503 | `{"error":"AI provider is not configured on the server."}` | No valid provider configuration. |

The server sends one system message derived from the selected mode, language and validated preferences. Provider credentials remain server-side. Provider calls time out after 30 seconds.

## Static content

`GET` and `HEAD` serve files beneath the repository root. The root URL serves `index.html`. Hidden paths, `.env` files, `.git` metadata and `node_modules` are not served. Static responses include `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer` and `X-Frame-Options: DENY`.

## In-process emergency lock

The runtime object exposes `emergencyLock()` and `isEmergencyLocked()`, intended to be available as `window.ULTRON.emergencyLock()` and `window.ULTRON.isEmergencyLocked()` after `src/runtime/boot.js` initializes. These methods make no network request. On the A-011 local browser check, the main page rendered without console errors, but `window.ULTRON` was undefined despite the module URL returning HTTP 200 with a JavaScript content type. Live browser availability remains unresolved until the runtime initialization issue is diagnosed.

- `emergencyLock()` permanently locks the current runtime's tool registry, hides tools from `listTools()`, rejects new registrations and invocations, and revokes every active session handle. It returns `{ "locked": true, "revokedSessions": 1 }` for the runtime session (or the number of active handles in an injected registry). The implementation and Node behavior tests pass; browser reachability is still pending the initialization diagnosis above.
- Repeated calls are idempotent. `isEmergencyLocked()` reports the current runtime's lock state. There is no unlock API in this task.
- The lock and session registry are in memory. Reloading the page starts a new runtime and clears this lock; durable cross-reload locking requires a later storage/session policy.
- After revocation, `runTool()` rejects and `ai.ask()` returns `{ "ok": false, "code": "session-revoked", ... }` without invoking a provider.

## Agent plan dry-run

`runtime.agents.execute(plan, { dryRun: true })` returns registered effect descriptions without invoking any tool handler. Dry-run takes precedence over `approved: true`; `completed` is always zero and `results` is empty. Raw step inputs are never included in the response.

For a plan with descriptions, the result is:

```json
{
  "status": "dry-run",
  "completed": 0,
  "results": [],
  "planned": [{"tool":"notes.create","effect":"Would: Create a local note."}]
}
```

Each `effect` is the tool's registered description prefixed with `Would:`. If any step is unregistered, hidden by the emergency lock, or has no non-empty description of at most 500 characters, the response fails closed with `status: "dry-run-unavailable"`, an empty `results` list, and one-based `unavailableSteps`. It does not return partial plans or step inputs.
