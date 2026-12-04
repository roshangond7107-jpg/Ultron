# Windows Helper — Beginner Setup

This helper is local-only. It listens on `127.0.0.1`, uses Node.js built-ins, and does not connect to the internet. It does not need administrator rights.

## 1. Install/check Node.js

Install Node.js 20 or newer from the official Node.js website. Open PowerShell and run:

```powershell
node --version
```

The version should be `v20` or newer.

## 2. Create local configuration

From the repository folder, double-click `agents/windows/SETUP-AGENT.bat` or run it from Command Prompt.

It creates ignored local files:
- `agents/windows/config.json`
- `agents/windows/approval-levels.json`

The generated `config.json` defaults `appOrigin` to `http://127.0.0.1:3000`. Keep this exact unless ORACLE is intentionally opened at a different HTTP loopback origin.
- `agents/windows/apps.json`

The sample app list contains only Notepad and Calculator. The approved-folders file is intentionally not created automatically: create a folder you own, then create `agents/windows/approved-folders.json` containing its exact absolute path. For example:

```json
[
  "C:\\Safe\\Documents"
]
```

The example path above is illustrative. Replace it with a folder that actually exists on your PC. Do not approve your Windows folder, the whole drive, banking folders, password-manager folders, or authenticator folders.

If you want screenshots, set `screenshotsFolder` in `config.json` to a folder inside one of your approved folders.

## 3. Keep approval levels safe

The example policy sets supported actions to `ask`, including clipboard reading. Missing entries are blocked. Do not change actions to `allow` until you understand the consequences.

Clipboard reading requires explicit per-request approval. The helper refuses text that exceeds its size limit or resembles a one-time code, credential or payment-card number. This screening is heuristic; do not use clipboard reading while secrets are copied.

## 4. Start the helper

For the normal laptop workflow, double-click the repository-root `START-ORACLE.bat`. It starts ORACLE, checks that the local API is responding, creates missing helper config files from safe examples, starts the Windows helper, checks its health route, and opens the browser. Keep both minimized terminal windows open. If you only want the browser app, you can still start it with `npm start`.


Use `agents/windows/START-AGENT.bat` only when you want to run the helper without the root launcher. Do not start a second helper if the root launcher already started it. The terminal prints the local address but never prints your pairing token.

Open:

```text
http://127.0.0.1:4317/health
```

You should see a small JSON health response.

## 5. Use the local API from PowerShell

Open a second PowerShell window in the repository root:

```powershell
$token = (Get-Content .\agents\windows\pairing-token -Raw).Trim()
$headers = @{ Authorization = "Bearer $token" }
Invoke-RestMethod -Uri "http://127.0.0.1:4317/status" -Headers $headers
```

A harmless Notepad approval example:

```powershell
$body = @{ id = "notepad" } | ConvertTo-Json
$pending = Invoke-RestMethod -Method Post -Uri "http://127.0.0.1:4317/actions/openApp" -Headers $headers -ContentType "application/json" -Body $body
$pending.data.readBack
$id = $pending.data.id
Invoke-RestMethod -Method Post -Uri "http://127.0.0.1:4317/approve/$id" -Headers $headers
```

The helper asks before executing actions. You can deny a pending request with `POST /deny/:id`. A short cancel window follows approval.

## 6. Connect from ORACLE

1. Keep the ORACLE app open at `http://127.0.0.1:3000`.
2. Start the Windows helper in its own terminal window.
3. Copy the token from `agents/windows/pairing-token` into ORACLE's **LIVE SYSTEMS → WINDOWS OPERATING LAYER** password field.
4. Select **CONNECT WINDOWS HELPER**. The token stays in page memory only and is cleared when you disconnect or reload the page.
5. Try `open notepad` or `open calculator`, or use the panel buttons. Review and approve/deny every request in the panel.

The helper allows browser requests only from the exact configured loopback `appOrigin`; it does not allow wildcard CORS or LAN origins.

## 7. Stop and emergency-stop

Press Ctrl+C in the helper window for graceful shutdown.

To refuse all actions immediately, create an empty file named:

```text
agents/windows/EMERGENCY_STOP
```

Remove that file to allow actions again.

## 8. Audit log

From the repository root:

```powershell
node agents/windows/src/audit-cli.js verify
node agents/windows/src/audit-cli.js view 20
node agents/windows/src/audit-cli.js export .\agent-audit-export.jsonl
```

The audit log and local export should be treated as private. The helper redacts known secret-like strings and does not record clipboard contents.

## Important limitations

- Real Windows app launching, screenshot capture, clipboard read/write/clear, file permissions and batch-file behavior are marked UNTESTED until you complete the manual checklist.
- Never test using passwords, OTP codes, payment-card numbers, banking apps, password managers or authenticator apps.
- The helper is not a remote-access server. Do not change its loopback binding or forward its port.
