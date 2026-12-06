# Last known-good main commit

- Commit: `65f04eca6abbc1c0f1a70b81eb2326de7c4de9b5`
- Date: 2026-12-06
- Branch: `main`
- Scope: PR #236 adds SHA-pinned automated `CHANGELOG.md` generation (`scripts/update-changelog.mjs`, `.github/workflows/changelog.yml`, `tests/changelog.test.mjs`). It sits on `94874e9` (PR #235, scoped permission decision log & two-step confirmed clear-all), `ca7ea51` (PR #234, `speech-output.test.mjs` timer polling fix), `d8f8081` (PR #233, section-by-section document comparison), `f17e1b0` (PR #232, Study Hub selection flashcards), `7af198c` (PR #231, local English/Hindi Tesseract OCR), `6978afc` (PR #230), `c883faf` (PR #229, Study Hub read-aloud), and `80b32bd` (PR #225, Dependabot config).
- Required test evidence: PR #236 head `6c67601` passed `test-runtime (22)`, `test-runtime (24)`, `test`, `secret-scan`, and `chromium-smoke`; `main` ULTRON checks `47634068237` passed on `65f04ec`. PR #231 (`7af198c`) passed ULTRON checks `47624176115`, Pages deploy `47624176098` (including Lighthouse), and `pages-build-deployment` `47624175083`.
- Local verification on 2026-12-06: `npm.cmd test` **530/530**; `npm.cmd run sw:cache:check` passes with `oracle-68c5a2b257b7`; `npm.cmd run pwa:check` 17/17; PDF.js 4.10.38, JSZip 3.10.1, and Tesseract OCR vendor checks pass; `npm audit` reports 0 vulnerabilities.
- Owner device check: CI does not prove the owner's physical Windows laptop, Android hardware, microphone quality or provider credentials. Those remain manual.
- Outstanding: 0 open PRs (PR #23 closed as superseded; Dependabot #226-#228 closed as vendor-pinned/failing CI). Branch deletion still needs the approved inventory. No `LICENSE` file. The local Windows helper pairing token should be rotated by the owner.
- Previous recorded last-good: `c883faf6931d1e0ff9a6527dc382e606784f2620`.
