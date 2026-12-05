# Last known-good main commit

- Commit: `e43185be9bd9e27941c77269ca3e6ea786db32de`
- Date: 2026-12-05
- Branch: `main`
- Scope: PR #180 added stacked-pull-request CI and pinned secret scanning; PR #179 integrated local knowledge search and ingestion into the current Study Hub without replacing the newer voice HUD or service-worker behavior.
- Required test evidence: PR #179 checks passed on head `69a7776fbc89e078b01f33e9adea20df3ce485ff`: Node 20 and Node 22 each passed 386/386 tests; service-worker cache check, PWA readiness, Gitleaks and stable `test` job passed (run `47502607446`).
- Browser and Windows evidence: Playwright smoke run `47502607442` and Windows laptop startup smoke run `47502607452` passed on the same PR head.
- Post-merge verification: main push run `47502726828` passed ULTRON checks. GitHub Pages deployment run `47502726876` was still running when this record was prepared.
- Previous recorded last-good: `863a25ce28aa5731d70936a57a7e88a9101d1b78` (PR #180 merge).

