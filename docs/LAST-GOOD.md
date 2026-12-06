# Last known-good main commit

- Commit: `c883faf6931d1e0ff9a6527dc382e606784f2620`
- Date: 2026-12-06
- Branch: `main`
- Scope: PR #229 adds local Study Hub document/selection read-aloud (`src/study/document-read-aloud.js`, Study Hub controls, `sw.js` cache `oracle-840a1134b1d4`, `tests/document-read-aloud.test.mjs`). It sits on `80b32bd` (PR #225, Dependabot config for npm and GitHub Actions SHA pins), `d19f501` (PR #224, handover refresh), `f596bd5` (PR #223, local document summary/explain), `b311764` (PR #222, docs triage), `9689465` (PR #221, SHA-pinned CI), `a5177ed` (PR #219, dependency hygiene), and `244fe68` (PR #216, ORACLE 3.0).
- Required test evidence: PR #229 head `6c97634` passed `test-runtime (22)`, `test-runtime (24)`, `test`, `secret-scan`, `chromium-smoke`, and `windows-startup`. PR #225 head `1ca462d` passed `test-runtime (22)`, `test-runtime (24)`, `test`, `secret-scan`, and `chromium-smoke`.
- Local verification on 2026-12-06: `npm.cmd ci` from clean succeeds; `npm.cmd test` **511/511**; `npm.cmd run sw:cache:check` passes with `oracle-840a1134b1d4`; `npm.cmd run pwa:check` 17/17; PDF.js 4.10.38 and JSZip 3.10.1 vendor checks pass.
- Owner device check: CI does not prove the owner's physical Windows laptop, Android hardware, microphone quality or provider credentials. Those remain manual.
- Outstanding: PR #23 was closed as superseded (`b/B-003-permission-prompt` preserved); Dependabot opened PRs #226-#228. Branch deletion still needs the approved inventory. No `LICENSE` file. The local Windows helper pairing token should be rotated by the owner.
- Previous recorded last-good: `f596bd52fc8798c87cfeb790cca47ec286a7527c`.
