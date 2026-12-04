# Self-review — Windows Helper

Reviewed all helper source, configuration examples, batch files, tests and docs against the requested path, shell, network and logging constraints.

## Scope

Changes are confined to:
- `agents/windows/`
- `tests/agent-windows-*.test.mjs`
- `docs/agent-windows/`
- The single permitted workflow `.github/workflows/agent-windows.yml`

No app core, security core, package scripts, or existing root application files were changed.

## Security review

- All helper server listeners are hard-bound to `127.0.0.1`; server construction rejects any other bind host.
- No outbound network client is used in helper source. The network-usage verifier excludes only `server.js`, which uses Node's HTTP server API.
- Process launches use `spawn` with argument arrays and `shell: false`. No command shell string is executed.
- Apps are checked against the app allow-list; file/folder paths are checked against approved folders and canonical paths.
- UNC/device paths and path traversal outside approved roots are refused.
- Screenshot uses one fixed PowerShell script and fixed arguments; the destination is inside approved folders and requires explicit approval.
- Clipboard read/write/clear require approval. Reads are size-capped and reject common secret-like patterns before returning text; clipboard text is not logged or retained in the approval queue.
- The audit logger records only fixed metadata fields and never accepts arbitrary action payloads.
- Pairing tokens and local configuration are Git-ignored. Token values are not printed, and direct server construction requires an explicit token (there is no predictable default credential).
- Emergency stop is checked before each dispatcher action; unknown filesystem errors fail closed.
- Approval queue data is memory-only and bounded.

## Known limitations / manual work

- Windows ACLs for the token/log files need owner verification.
- Real Windows PowerShell, Explorer, screenshot, clipboard and batch-file behavior remain UNTESTED.
- Windows clipboard history is controlled by Windows; the helper does not store a history and does not modify the OS-wide setting.
- The future Claude command-contract integration is not implemented. `adapter.js` exposes plain handlers only and does not invent a registration interface.
