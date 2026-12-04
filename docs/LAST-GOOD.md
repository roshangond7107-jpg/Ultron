# Last known-good main commit

- Commit: `c1f13bb273e76e757bd2483d0441b8e8d0b9d286`
- Tree: `ba986947f868036b1f7484b5c4ff0fde2db9e0dc`
- Date: 2026-12-04
- Branch: `main`
- Test evidence: PR #8's required `test` check passed (run `47319605618`) on head `82cde4db9422d0e76c84c026d92d6543e62cdd5a`; its tree matches this main commit exactly.
- App-load evidence: PR #8's Chromium smoke passed (run `47319605608`) on the same tree. Fresh-context Playwright also passed locally on Windows.
- Previous recorded last-good: `69c554f7d94c76d7bba8106819b78a6e535139b0`.
- Scope: verified main after merging PR #8, before PR #9 path-safety work.

Update this file to the verified main commit immediately before each merge. Never record an untested feature branch as the last-good commit.
