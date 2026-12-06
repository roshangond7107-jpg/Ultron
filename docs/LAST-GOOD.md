# Last known-good main commit

- Commit: `f596bd52fc8798c87cfeb790cca47ec286a7527c`
- Date: 2026-12-06
- Branch: `main`
- Scope: PR #223 adds local document summary and explain-selection study aids (`src/study/document-insights.js`, Study Hub actions) with page/slide/section labels. It sits on the docs-triage commit `b311764` (PR #222), the SHA-pinned CI commit `9689465` (PR #221), the dependency-hygiene commit `a5177ed` (PR #219) and the ORACLE 3.0 app checkpoint `244fe68` (PR #216).
- Required test evidence: main ULTRON checks run `47618936796`, Pages build `47618936017` and Pages deploy `47618936772` (including the Lighthouse audit) passed on this commit. PR #223 head `ba00dae` passed ULTRON checks `47618827210` (Node 22/24 + `test` + secret scan), Browser smoke `47618827327` and Windows startup `47618827298`.
- Local verification on 2026-12-06: `npm.cmd ci` from clean succeeds; `npm.cmd test` **506/506**; `npm.cmd run sw:cache:check` passes with `oracle-16a7421d4061`; `npm.cmd run pwa:check` 17/17; PDF.js 4.10.38 and JSZip 3.10.1 vendor checks pass; `npm audit` reports 0 vulnerabilities.
- Owner device check: CI does not prove the owner's physical Windows laptop, Android hardware, microphone quality or provider credentials. Those remain manual.
- Outstanding: 1 open PR (#23) held for an owner decision; the 79 superseded PRs were closed on 2026-12-06 with branches retained. Branch deletion still needs the approved inventory. No `LICENSE` file. The local Windows helper pairing token should be rotated by the owner.
- Previous recorded last-good: `b311764829e63e09cf80753ef71d4e9cf7037e4e`.
