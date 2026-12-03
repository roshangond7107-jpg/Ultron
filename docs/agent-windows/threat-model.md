# Threat Model

## What this helper is designed to protect against

- **LAN/internet exposure:** the listener binds only to IPv4 loopback; Host headers are checked; no CORS permission headers are sent; the helper contains no outbound network client.
- **Unauthenticated local requests:** all routes except health require a random pairing token; token comparisons use a constant-time comparison; repeated failures trigger temporary lockout.
- **Accidental command execution:** actions are allow-listed, dispatched centrally, use argument arrays with `shell: false`, and default to blocked unless configured.
- **Path traversal:** absolute local Windows paths are normalized; UNC/device paths are rejected; approved-folder containment is checked case-insensitively; canonical paths are checked to catch symlink/junction escapes.
- **Unreviewed actions:** `ask` actions enter an in-memory approval queue with plain-language read-back, expiry and a cancel window.
- **Accidental sensitive-data exposure:** clipboard reads and writes require per-request approval; secret-like clipboard text is refused; clipboard contents are never logged or kept as history.
- **Audit tampering:** JSON-lines records are chained with SHA-256 hashes and can be verified; logs are rotated with a bounded archive count.
- **Emergency operation:** an emergency-stop file disables all actions.

## What it cannot guarantee

- It cannot protect against malware or another process already running as the same Windows user, especially if that process can read the pairing token or control the user's desktop.
- A local administrator or compromised Windows account can change files, ACLs, processes or the helper itself.
- Hash chaining detects edits to retained records when the chain is not also rewritten; it is not a signed or remotely anchored audit system. Once old archives are deleted by retention, verification covers only the retained chain.
- Filesystem checks can have time-of-check/time-of-use races. Keep approved folders narrow and do not use folders writable by untrusted programs.
- Screenshots can capture private material visible on screen. Per-request approval cannot determine whether the screen contains secrets.
- Clipboard secret detection is heuristic and cannot recognize every possible password. Do not send sensitive material to clipboard actions.
- Windows clipboard history is a Windows setting. The helper stores no history but cannot guarantee the operating system's global clipboard-history setting is off.
- The helper is not a substitute for Windows security controls, antivirus, backups or user review.

## Safety defaults

No configured allow-list means no actions. Missing action-level entries are blocked. Clipboard reads are `ask` by default. No action is exposed unless startup successfully loads the policy and dispatcher.
