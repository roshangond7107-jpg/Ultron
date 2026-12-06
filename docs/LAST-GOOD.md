# Last known-good main commit

- Commit: `9689465364baf1c2aab7568dd78a8eb44f77b181`
- Date: 2026-12-06
- Branch: `main`
- Scope: PR #221 pins every workflow action to a full commit SHA on Node-24-based majors and moves the unit matrix to Node 22/24. It sits on the dependency-hygiene commit `a5177ed` (PR #219) and the ORACLE 3.0 app checkpoint `244fe68` (PR #216). No application runtime behavior changed.
- Required test evidence: main ULTRON checks run `47614970557`, Pages deploy `47614970596` (build, deploy and Lighthouse audit) and Pages build `47614969838` passed on this commit.
- PR evidence: #221 head `8e3325b` passed ULTRON checks `47614875676` (Node 22/24, `test`, secret scan), Browser smoke `47614875725`, Windows startup `47614875735` and Windows helper `47614875695`.
- Local verification on 2026-12-06: `npm.cmd ci` from clean succeeds; `npm.cmd test` **494/494**; `npm.cmd run sw:cache:check` passes with `oracle-1b76dd009e85`; `npm.cmd run pwa:check` 17/17; PDF.js 4.10.38 and JSZip 3.10.1 vendor checks pass; `npm audit` reports 0 vulnerabilities.
- Owner device check: CI does not prove the owner's physical Windows laptop, Android hardware, microphone quality or provider credentials. Those remain manual.
- Outstanding: 80 open PRs; the audit in `docs/PR-TRIAGE-2026-12-06.md` recommends closing the 76-PR superseded `b/...` stack plus superseded singles, pending owner approval. Branch deletion still needs the approved inventory. No `LICENSE` file. The local Windows helper pairing token should be rotated by the owner.
- Previous recorded last-good: `a5177ed41160b517bfc2720e47a3e15d0f990239`.
