# Last known-good main commit

- Commit: `e6a0f0367e9f30c27893c4f212603e19a2f47988`
- Date: 2026-12-05
- Branch: `main`
- Scope: PR #172 refreshes project status and removes duplicate root reports on top of the verified multi-provider AI routing, execution approvals, device profiles, Windows helper, PWA release gates, Study Hub and ORACLE/ULTRON HUD work.
- Required test evidence: ULTRON checks run `47486209533` passed on `e6a0f0367e9f30c27893c4f212603e19a2f47988`, with Node 20/22 service-worker cache checks, PWA readiness checks and the full test suite. Pages deploy run `47486209565` passed Node 20/22 pre-deploy tests, build, deploy and the Lighthouse release audit; `pages-build-deployment` run `47486208699` succeeded.
- Browser evidence: Browser smoke (Playwright) run `47483166679` passed on PR #172 head `2020cbbcf4c26e957ede8ddc41cb12de612a7d07`, which was merged as `e6a0f0367e9f30c27893c4f212603e19a2f47988`.
- The preceding text-only AI routing, provider consent, permission centre and device readiness changes remain in the verified baseline. Real provider calls, live web search, image understanding, physical Windows/Android behavior, account pairing, encrypted sync and wearable hardware remain untested or unimplemented.
- Previous recorded last-good: `bbbc381644bc11e4da08e5a8ec7d49b603432fe5`.
