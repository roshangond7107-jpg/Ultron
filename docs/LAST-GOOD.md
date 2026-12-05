# Last known-good main commit

- Commit: `3a2ca8d96f4b366e8c6ad0780422d0d95f34d645`
- Date: 2026-12-05
- Branch: `main`
- Scope: PR #179 integrated local knowledge search and ingestion into the current Study Hub; PR #180 added all-branch stacked-PR CI and pinned secret scanning; PR #182 corrected dashboard, accessibility, memory-tab, reminder and speech-stall issues; PR #183 made speech watchdog completion race-safe; PR #185 hardened sensitive permission aliases and static-file symlink boundaries.
- Required test evidence: PR #185 final head `d16fe282b9d088ccb13d86d0f2c348afe34049ea` passed 391/391 tests on Node 20 and Node 22, the service-worker cache check (`oracle-886274154deb`), PWA readiness (17/17), and Gitleaks. Post-merge main run `47505428973` passed the Node 20/22 matrix and stable `test` job.
- Browser and Windows evidence: Chromium Playwright smoke run `47505300227` and Windows laptop startup smoke run `47505300180` passed on the final PR #185 head. PR #183's speech queue race regression test also passed in its Node 20/22 and browser checks before merge.
- Deployment gate: main run `47505428997` passed the Node 20 and Node 22 pre-deployment tests.
- Owner device check: the owner confirmed the latest app opened and tested a working laptop mode-toggle button; Android buttons and several features also work. This is a limited manual check, not a complete microphone, camera, provider-credential, or wearable test.
- Previous recorded last-good: `e43185be9bd9e27941c77269ca3e6ea786db32de` (PR #179/#180 integration baseline).
