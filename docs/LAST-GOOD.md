# Last known-good main commit

- Commit: `b81d0318258f7f4a2f8f3114fa7f67d541a7e48c`
- Tree: `a5b2e59d297bf68eae3de6b915ddd32a244476ad`
- Date: 2026-12-04
- Branch: `main`
- Scope: PR #17 (security core and offline network gate) merged on main.
- Test evidence: required `test` run `47328268043` passed on PR #17 head `2f48a057ba958875eddc66dca4bad7cd41fd3dab`.
- Browser evidence: Chromium smoke run `47328268102` passed on that head, including denied microphone, Study Hub persistence, 390px layout, offline reload, online/offline network gate and emergency lock. Local Windows suite passed 191/191; service-worker cache check passed.
- Previous recorded last-good: `140eb8862fa6963b0905e611b99e40ef85d5b82d`.

Update this file to the verified main commit immediately before each merge. Never record an untested feature branch as the last-good commit.
