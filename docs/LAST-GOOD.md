# Last known-good main commit

- Commit: `a5177ed41160b517bfc2720e47a3e15d0f990239`
- Date: 2026-12-06
- Branch: `main`
- Scope: PR #219 tracks `package-lock.json`, upgrades the dev-only `@xmldom/xmldom` to patched `0.8.15`, and makes CI install with `npm ci`. It sits on top of the ORACLE 3.0 conversation workspace (`244fe68`, PR #216) and the master roadmap/handoff constitution (`7cdaf9c`, PR #218). No application runtime behavior changed.
- Required test evidence: main ULTRON checks run `47614214754` passed Node 20/22 tests, service-worker cache verification, PWA readiness, pinned Gitleaks scan and the stable `test` job. Pages deploy run `47614214828` and Pages build run `47614214342` succeeded.
- PR evidence: #219 head `9bebb14` passed ULTRON checks `47614113667` (Node 20/22, `test`, secret scan) and Browser smoke (Playwright) `47614113649`. #217 head passed ULTRON `47613594165` and Browser smoke `47613594215`.
- Local verification on 2026-12-06: `npm.cmd ci --no-audit --no-fund` succeeds from a clean install and regenerates the vendored assets; `npm.cmd test` **492/492**; `npm.cmd run sw:cache:check` passes with `oracle-1b76dd009e85`; `npm.cmd run pwa:check` 17/17; PDF.js 4.10.38 and JSZip 3.10.1 vendor checks pass; `npm audit` reports 0 vulnerabilities.
- Owner device check: CI does not prove the owner's physical Windows laptop, Android hardware, microphone quality or provider credentials. Those remain manual.
- Outstanding: 80 open PRs (52 draft) are mostly the superseded old `b/...` stacked chain; branch deletion and PR-close decisions need owner approval. GitHub Actions remain tag-pinned rather than SHA-pinned, and the runs emit Node 20 deprecation warnings for `actions/checkout@v4` / `actions/setup-node@v4`. No `LICENSE` file. The local Windows helper pairing token should be rotated by the owner.
- Previous recorded last-good: `244fe68f7eecc620d4475b02beaf349d54d78785`.
