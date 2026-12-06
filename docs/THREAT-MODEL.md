# ORACLE / ULTRON Threat Model

This document summarizes the security boundaries, threats, and implemented controls across the browser PWA, local app server, and optional Windows helper.

## 1. Trust boundaries

1. **Browser PWA (`index.html`, `src/`):** Untrusted user input (chat, voice transcripts, uploaded PDF/Office/image documents, local storage) runs in the browser origin. No API keys are stored or embedded in browser code.
2. **Optional local app server (`server/index.js`):** Binds to loopback only (`127.0.0.1`), validates `Host` and `Origin` headers, serves an explicit static allow-list (`index.html`, `manifest.json`, `sw.js`, icons, `src/`, `vendor/`), and holds optional provider credentials in environment variables.
3. **Optional Windows helper (`agents/windows/`):** Separate local process bound to `127.0.0.1:4317`, authenticated via per-install rotated pairing token with constant-time comparison and failed-attempt lockout.
4. **External AI providers:** Disabled by default (`offline-gate`, `fetch-gate`, `provider-consent`). Requests leave the device only when server credentials are configured, online mode is explicitly enabled, and exact provider+model consent is granted.

## 2. Threats and mitigations

| Threat | Mitigation | Where enforced |
|---|---|---|
| Cross-site / DNS-rebinding access to local server | Loopback bind, strict `Host` check (`127.0.0.1:port` / `localhost:port`), strict `Origin` check, no CORS headers | `server/index.js` |
| Static path traversal or symlink escape | Explicit path allow-list, realpath prefix checks for `src/` and `vendor/`, blocks `.env`, `.git`, `node_modules` | `server/index.js` |
| Flood / runaway requests on local APIs | Bounded sliding-window rate limiters with `429` + `Retry-After` on `/api/chat`, `/api/audit*`, and `/api/tasks/*/events` | `server/rate-limit.js`, `server/index.js` |
| Unauthorized or sensitive commands | Deny-by-default (`ask-first`) command policy, immutable sensitive-action blocklist (banking, OTP, passwords, credentials), scoped decision log, confirmed emergency lock | `src/security/permissions.js`, `src/security/emergency-lock.js`, `src/ui/approval-center.js` |
| Secret leakage in code or logs | Gitleaks secret scan in CI, audit log redaction & payload omission, helper secret detector on clipboard reads | `.github/workflows/test.yml`, `src/security/audit-log.js`, `agents/windows/` |
| Untrusted document / macro / XML attacks | Local-only PDF.js (`isEvalSupported: false`), JSZip XML entity/DTD rejection, entry/size/page/pixel caps, plain-text Markdown (no HTML execution) | `src/study/`, `src/study/ocr-reader.js` |
| Unauthorized folder access | File System Access API requested read-only (`mode: "read"`), per-folder revocation, bounded scan depth/files/bytes | `src/study/approved-folders.js` |

## 3. Residual risks and planned hardening

- **Local storage encryption at rest (`A-009`)** and **per-install API token on the local gateway (`A-006`)** remain queued and require explicit owner approval before changing authentication or encryption defaults.
- **Physical device security:** Local browser storage (`localStorage`, IndexedDB) and `.oracle-local/` files rely on OS user account isolation.
- **Live provider credentials & Windows helper token rotation:** Must be managed locally by the owner; CI validates offline/mock paths only.
