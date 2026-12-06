# Last known-good main commit

- Commit: `b311764829e63e09cf80753ef71d4e9cf7037e4e`
- Date: 2026-12-06
- Branch: `main`
- Scope: PR #222 adds `docs/PR-TRIAGE-2026-12-06.md` and refreshes the verified baseline. It sits on the SHA-pinned CI commit `9689465` (PR #221), the dependency-hygiene commit `a5177ed` (PR #219) and the ORACLE 3.0 app checkpoint `244fe68` (PR #216). No application runtime behavior changed.
- Required test evidence: main ULTRON checks run `47615474328`, Pages deploy `47615474366` (build, deploy and Lighthouse audit) and Pages build `47615473914` passed on this commit. PR #222 head also passed the same required jobs.
- Local verification on 2026-12-06: `npm.cmd ci` from clean succeeds; `npm.cmd test` **506/506** on the current feature branch; `npm.cmd run sw:cache:check` passes with `oracle-16a7421d4061`; `npm.cmd run pwa:check` 17/17; PDF.js 4.10.38 and JSZip 3.10.1 vendor checks pass; `npm audit` reports 0 vulnerabilities.
- Owner device check: CI does not prove the owner's physical Windows laptop, Android hardware, microphone quality or provider credentials. Those remain manual.
- Outstanding: 1 open PR (#23) plus the `agent/document-summary-explain-local` feature branch in review; the 79 superseded PRs were closed on 2026-12-06 with branches retained. Branch deletion still needs the approved inventory. No `LICENSE` file. The local Windows helper pairing token should be rotated by the owner.
- Previous recorded last-good: `9689465364baf1c2aab7568dd78a8eb44f77b181`.
