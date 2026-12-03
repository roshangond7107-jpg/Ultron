# Last known-good main commit

- Commit: `d6160f4659204ca9de8eaa10093d207221dea19b`
- Date: 2026-12-03
- Branch: `main`
- Baseline: `node --test --test-reporter=dot` passed 67 tests, 0 failed, from a clean feature branch created at this main commit. The repository's `npm test` script is exactly `node --test`; `npm` is unavailable in this local shell.
- Scope: this records the main commit before the platform-lane changes. PR #17 remains separate and is not included.
- Pre-merge record for PR #21: `main` is still `d6160f4659204ca9de8eaa10093d207221dea19b`; local tests passed 67/67, GitHub Actions `test` passed for PR head `84eeeb5fb9f571ae94412519ee9a15eaa23bfc10`, and the local Chrome app-load smoke check rendered the main screen without an error page.

Update this file to the verified main commit immediately before each merge. Never record an untested feature branch as the last-good commit.
