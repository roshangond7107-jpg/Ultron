# Last known-good main commit

- Commit: `3580a76b3fc9698e7ff536230b2ac61670dd8e3b`
- Tree: `53451285ddb9d1ee89331ed984c1c88dff20b8f5`
- Date: 2026-12-04
- Branch: `main`
- Test evidence: The A-004 rebased pull request must pass the repository test and browser smoke workflows before merge; those workflows cover this main snapshot plus A-004. The last standalone `npm test` pass on main was run `47244155417` for the code at `43b266dd4669859c9cf68226acf2febffb679dab`. Main has since added the browser smoke workflow and related checks.
- App-load evidence: The deployed ORACLE page rendered its title, dashboard, and command field with no browser console errors during the pre-merge check. The rebased pull request's browser smoke check remains a merge gate.
- Previous recorded last-good: `52779aaf92193ec7d9f1d05393c92c25b1054265`.
- Scope: records the main snapshot immediately before A-004 integration and excludes the A-004 feature branch.

Update this file to the verified main commit immediately before each merge. Never record an untested feature branch as the last-good commit.
