# Last known-good main commit

- Commit: `bbbc381644bc11e4da08e5a8ec7d49b603432fe5`
- Date: 2026-12-05
- Branch: `main`
- Scope: PR #171 closes the local server's pairing-token static-file exposure, rejects non-loopback Host headers before API routing, and prevents malformed requests from terminating the server.
- Required test evidence: ULTRON checks run `47482865896` passed on merge commit `bbbc381644bc11e4da08e5a8ec7d49b603432fe5`, including cache fingerprint, PWA readiness, and Node 20/22 test suites.
- Browser evidence: Chromium smoke run `47482771352` passed on PR #171 head `5d48a1497258c946db5e0c6a39d39f6e1938c11f`.
- Security boundary: static hosting allows only the app shell, service worker, manifest, app icons, and `src/` assets. The helper pairing token is no longer a public static asset.
- Physical Windows helper restart and old-token deletion are owner-side follow-up steps and have not been performed by CI.
- Previous recorded last-good: `ffc9ebbc404b7ffc9cd93d1fb8ff6a10b35faa36`.
