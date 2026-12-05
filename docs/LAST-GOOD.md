# Last known-good main commit

- Commit: `ffc9ebbc404b7ffc9cd93d1fb8ff6a10b35faa36`
- Date: 2026-12-05
- Branch: `main`
- Scope: PR #170 merged CI cache verification, test-gated GitHub Pages deployment, and cache-only hosted offline behavior.
- Required test evidence: ULTRON checks run `47456728501` passed on PR #170 head `cfb5911a294cfbb116d7371ecfc44c61553aa864`, including cache fingerprint, PWA checks, and Node 20/22 test suites.
- Browser evidence: Chromium smoke run `47456728490` passed; Windows startup run `47456728480` passed.
- This is the last verified main commit before the current security-hardening task. The current task is not part of this baseline until its own checks pass and it is merged.
- Previous recorded last-good: `a6c773d059d301503923a828080f2ca765a00b60`.
