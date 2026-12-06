# Last known-good main commit

- Commit: `244fe68f7eecc620d4475b02beaf349d54d78785`
- Date: 2026-12-06
- Branch: `main`
- Scope: PR #216 delivers the ORACLE 3.0 conversation workspace on top of UI 2.0 (#215) and the premium command-surface pass (#213), with the existing voice, AI-routing/consent, approval, PWA, Study Hub, knowledge-search and local document-reader features.
- Required test evidence: main ULTRON checks run `47558833857` passed Node 20/22 tests, service-worker cache verification, PWA readiness, pinned Gitleaks scan and the stable `test` job. Pages deploy run `47558833784` and Pages build run `47558833492` succeeded.
- PR evidence: #216 head `e8614ab0` passed ULTRON checks `47558557823`, Browser smoke (Playwright) `47558557870` and Windows laptop startup smoke `47558557820`. The preceding UI commits `e5e9815` and `e562853` also have successful ULTRON checks and Pages deployments.
- Local verification on 2026-12-06: `npm.cmd test` 489/489; `npm.cmd run sw:cache:check` passed with `oracle-1b76dd009e85`; `npm.cmd run pwa:check` 17/17; PDF.js 4.10.38 and JSZip 3.10.1 vendor checks passed.
- Owner device check: CI does not prove the owner's physical Windows laptop, Android hardware, microphone quality or provider credentials. Those remain manual.
- Outstanding: `@xmldom/xmldom@0.8.11` has high-severity advisories (fix available at `0.8.15`); no `package-lock.json` is tracked, so `npm ci` fails; 80 open PRs (52 draft, 31 conflicting) are mostly the superseded old `b/...` stack. Branch deletion and PR-close decisions need owner approval. The local Windows helper pairing token should be rotated by the owner.
- Previous recorded last-good: `e3a95920f57482ef8f27e0f7837b65f66e495074`.
