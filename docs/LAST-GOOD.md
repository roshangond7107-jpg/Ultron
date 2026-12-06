# Last known-good main commit

- Commit: `93604a991773a617e65b3d1a0486f07301028127`
- Date: 2026-12-06
- Branch: `main`
- Scope: PR #241 adds bounded sliding-window rate limiters across server routes (`server/rate-limit.js`, `server/index.js`, `tests/server-rate-limit.test.mjs`) and the repository threat model (`docs/THREAT-MODEL.md`). It sits on `5b9063a` (PR #240, read-only approved folder search & revocation), `8f29e1c` (PR #239, PWA update prompt banner), `4bcbc20` (PR #238, changelog workflow fix), `1764099` (PR #237), `65f04ec` (PR #236), `94874e9` (PR #235), `ca7ea51` (PR #234), `d8f8081` (PR #233), `f17e1b0` (PR #232), `7af198c` (PR #231), `c883faf` (PR #229), and `80b32bd` (PR #225).
- Required test evidence: PR #241 head `3da36a0` passed `test-runtime (22)`, `test-runtime (24)`, `test`, `secret-scan`, and `chromium-smoke`. PR #240 (`638c9dd`) and PR #239 (`07a229d`) also passed `windows-startup`.
- Local verification on 2026-12-06: `npm.cmd test` **540/540**; `npm.cmd run sw:cache:check` passes with `oracle-6064f105d11e`; `npm.cmd run pwa:check` 17/17; PDF.js 4.10.38, JSZip 3.10.1, and Tesseract OCR vendor checks pass; `npm audit` reports 0 vulnerabilities.
- Owner device check: CI does not prove the owner's physical Windows laptop, Android hardware, microphone quality or provider credentials. Those remain manual.
- Outstanding: 0 open PRs. The two remaining approved merged branches from `docs/BRANCH-CLEANUP-INVENTORY.md` (`b/B-100-service-worker-cache-automation`, `phase-4-9/mega-build`) were deleted after owner approval. Closed-unmerged branches require a fresh inventory before deletion. No `LICENSE` file. Rotate the local Windows helper pairing token.
- Previous recorded last-good: `65f04eca6abbc1c0f1a70b81eb2326de7c4de9b5`.
