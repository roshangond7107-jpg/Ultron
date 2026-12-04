# Last known-good main commit

- Commit: `4f7d3f3503852353ef6ef71530d5d8da24d82dd6`
- Tree: `8421f38652adae1b728507637acd66f4e6def674`
- Date: 2026-12-04
- Branch: `main`
- Test evidence: Windows `npm test` passed on this exact main commit: 100 tests passed, 0 failed. Service-worker cache fingerprint and cross-platform line-ending tests passed.
- App-load evidence: the six-check B-002 fresh-profile Playwright smoke passed locally on PR #139's branch, based on this main commit. CI is pending.
- Previous recorded last-good: `2f54eac93368ea1ff23a7de4d4ebbf2c82a6e5cb`.
- Scope: current verified main before the recovered A-042/A-044/A-045 and B-002 smoke changes; excludes unmerged feature branches.

Update this file to the verified main commit immediately before each merge. Never record an untested feature branch as the last-good commit.
