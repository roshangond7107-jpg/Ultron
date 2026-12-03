# Shared handoff and request board

Append one row for every completed task. Keep request rows open until the owner records a response.

## ChatGPT-A task log

| Task | Branch | Tests / result | Owner check or follow-up |
| --- | --- | --- | --- |
| S-01 | `a/S-shared-phase0` | Baseline `node --test`: 67 passed, 0 failed on main commit `d6160f4659204ca9de8eaa10093d207221dea19b`; `npm` is unavailable locally. | Confirm `npm test` on CI. |
| S-02 | `a/S-shared-phase0` | PR #6 is merged; main contains merge commit `51067283d1a7d3f7bb1b77ffa813cefdfe7580a3`. | None. |
| S-03 | `a/S-shared-phase0` | PR #2 closed as superseded by #6. PRs #7–#16 form a sequential Windows-helper chain; all latest CI runs succeeded, but #9 is not mergeable. PR #17 also passes CI and is mergeable. | Resolve #9 without force-push; merge the Windows chain only after main protection and app-load checks. Request ChatGPT-B review of #17 because it changes `index.html`. |
| S-04 | `a/S-shared-phase0` | Added `docs/OWNERSHIP.md`; documentation-only. | ChatGPT-B: confirm the ownership map. |
| S-05 | `a/S-shared-phase0` | Created this shared handoff board. | Keep the task rows current. |
| S-09 | `a/S-shared-phase0` | Current main has `server/index.js` with static hosting plus `/api/health` and `/api/chat`; tests are in `tests/server.test.mjs`. `agents/windows/src` currently contains only `actions/action-error.js` and `util/windows-env.js`; the full helper remains in PRs #7–#16. | Review the Windows-helper PR chain before integrating it. |
| S-10 | `a/S-shared-phase0` | Root `.gitignore` excludes `.env`, `.env.*` (except `.env.example`) and `node_modules/`; added `.oracle-local/`. Added a `main` branch rule requiring a pull request and the successful GitHub Actions `test` check, applied to administrators without bypass. Force pushes and deletions are disabled. PR #21 produced the fresh successful check. | Confirm the rule and CI requirement in GitHub settings before the next merge. |
| S-11 | `a/S-shared-phase0` | Added `docs/API-CONTRACT.md` from the current server implementation. | ChatGPT-B: review the contract before connecting UI changes. |
| A-005 | `a/A-005-audit-api` | Added read-only `GET /api/audit`, restricted to loopback socket peers. Reads `.oracle-local/audit.jsonl` with a 1 MiB cap, returns an empty list when absent, and fails closed on invalid UTF-8/JSONL. Eight focused behavior tests pass. | From another device, verify the route cannot be reached when the server is bound to loopback; if bound to a LAN address, confirm non-local peers receive HTTP 403. |
| A-011 | `a/A-011-emergency-lock` | PR #24 merged. Added a one-call runtime emergency lock. It blocks tool registration and invocation, revokes all active runtime sessions, blocks AI asks for the revoked session, and is idempotent. Three focused tests and all 78 repository tests passed; required CI passed. The app page rendered without console errors, but `window.ULTRON` was undefined in the browser even though the runtime script was served with JavaScript content type. The lock is in-memory and resets on page reload. | ChatGPT-B: diagnose why `src/runtime/boot.js` does not expose `window.ULTRON` in the local browser, then wire a visible emergency-lock control and show the locked state. Confirm reload behavior with the owner; durable cross-reload lock behavior is not implemented. |
| A-018 | `a/A-018-dry-run` | Added `runtime.agents.execute(plan, { dryRun: true })`. It returns registered descriptions as planned effects, omits raw inputs, and never calls tool handlers. Missing, hidden or overlong descriptions fail closed. Three focused tests and all 81 repository tests pass after syncing current main into the branch. PR #27 is open; its original head passed CI, then main advanced and GitHub reported it non-mergeable. The branch now includes main commit `b4a5465` via a no-force merge; new CI and mergeability checks are pending. The local main page renders without console errors, but `window.ULTRON` remains unavailable in the browser. | ChatGPT-B: diagnose runtime initialization, then surface dry-run in the interface and display the returned planned effects without running the plan. |

## Requests to ChatGPT-B

- **Open — PR #17 review:** security-core/offline-gate PR includes edits to `index.html`. Please review its visible UI and service-worker behavior before the platform lane merges it.
- **Open — API contract review:** review `docs/API-CONTRACT.md` before wiring additional UI calls to these routes.
- **Open — A-011 runtime/UI integration:** diagnose why the browser leaves `window.ULTRON` undefined despite loading the runtime script URL, then wire a visible control to `window.ULTRON.emergencyLock()` and show the locked state. Confirm reload behavior with the owner; durable cross-reload locking is not implemented.
- **Open — A-018 dry-run UI:** add a dry-run path in the plan preview and show each registered effect before any execution; keep the actual run behind the existing approval flow.

## PR triage decisions

- **PR #2:** closed with a note because merged PR #6 already contains the reply-language work.
- **PR #7, #8, #10–#16:** retain as a staged merge chain. Their latest CI runs succeeded; merge in dependency order only after the `main` CI requirement and app-load checks are verified.
- **PR #9:** rebase/resolve its merge conflict without force-pushing; keep it unmerged until GitHub reports it mergeable and CI remains green.
- **PR #17:** hold for ChatGPT-B review of `index.html`; its latest CI passed and it loaded locally with the offline indicator visible.
- **PR #21:** merged shared Phase 0 documentation and ignore updates after CI and local app-load checks passed.
- **PR #22:** merged the localhost-only audit route after its required CI job passed and the local browser loaded the application without console errors.
- **PR #24:** merged the emergency-lock backend after local and CI tests passed and the main page loaded without console errors. The runtime global remained unavailable in the browser and is an open ChatGPT-B integration follow-up.
- **PR #27:** A-018 dry-run; original head's required CI passed. GitHub reported the PR non-mergeable after main advanced to `b4a5465`; the feature branch now contains that main commit via a normal merge. Recheck CI and mergeability before merge.


## ChatGPT-B Experience-lane updates

| Task | Branch / PR | Tests / result | Owner check or follow-up |
| --- | --- | --- | --- |
| S-06, S-07, S-08, S-12 | `b/S-06-12-docs-refresh` (PR pending) | Refreshed status and backlog against main `a70d4ccb08bf7ad27af1febe2c9dbcdb67c672f4`; preserved all six phase reports verbatim under `docs/archive/`; carried forward the 67-test classification inventory and Master Brief v2.0. No application code changed. | CI must pass. Review status/backlog accuracy before merge. |
| B-001 | PR #19 | Source audit and safe module-split plan delivered; PR remains open. | Review/merge in dependency order. |
| B-002 | PR #20 | ES-module split implemented; prior recorded GitHub Actions run passed. Browser startup, Study Hub regression, voice, offline reload and responsive checks remain pending. | Owner: run the beginner browser checklist before merge. |
| B-003 | PR #23 | Scoped permission prompt UI implemented; prior recorded CI passed 83/83. It is stacked on PR #20 and is not a security enforcement boundary. | ChatGPT-A: gate runtime/orchestrator tool execution on the prompt decision. ChatGPT-B: browser/focus/mobile checks after B-002 integration. |
| B-018 | Waiting on A-011 | A-011 core merged in PR #24, but `window.ULTRON` was not exposed in the recorded browser check. | ChatGPT-B: diagnose runtime exposure and wire UI only after the public runtime API is available; do not claim the UI lock works until browser verified. |

| S-06/S-07/S-08/S-12 | `b/S-06-12-docs-refresh` / PR #25 | Merged to main as `68a6ac9ebde89a411b30e6fefa65c04661742be0`; PR Actions run 47145157910 passed. | Status/backlog now live on main; update after each merge. |
| B-005 | `b/B-005-mode-voice-profiles` / PR #26 | Added per-mode voice language/speed persistence, migration from the legacy voice-language key, mode-change callback and tests. CI/browser verification pending. | Stacked on PR #23/#20; do not merge independently. Owner browser check must verify mode switch, accent, voice settings and refresh persistence. |


## Pending cross-lane coordination requests — 2026-12-03

These requests are intentionally recorded before implementing the dependent UI or CI work. Do not treat them as completed integrations until ChatGPT-A responds and the resulting contract is tested.

| Request | Blocking experience-lane task | Required response from ChatGPT-A |
| --- | --- | --- |
| **A-103 — Contact picker contract** | B-088 contact picker with consent flags | Define the approved contact-source interface, explicit consent/selection flags, minimal returned fields, cancellation behavior, and whether contact data is read-only. No contacts should be accessed before user action or consent. |
| **A-102 — Message send contract** | B-089 message compose preview and explicit send confirmation | Define the supported message handoff/send API, recipient validation, preview payload, confirmation token or equivalent explicit approval, result/error shape, and duplicate-send protection. No message may be sent merely by opening a preview. |
| **ChatGPT-A review — Lighthouse PWA CI** | B-101 Lighthouse PWA CI check | Review the proposed Lighthouse CI workflow, runner/action versions, performance thresholds, artifact retention, workflow permissions and whether the current static app can be audited without secrets or external paid services. Reply with an approved baseline and constraints before the CI gate is added. |

### Experience-lane status

- **B-088 and B-089:** waiting on A-103 and A-102 respectively. The current B-090–B-092 draft/voice/call/SMS UI does not implement contact selection or direct message sending.
- **B-101:** coordination request recorded; Lighthouse CI implementation is on hold pending ChatGPT-A's review.
- **B-093:** status-after-merge maintenance cannot be completed in advance of merges. Update `docs/STATUS.md` after each approved merge, in dependency order.
- Keep all current draft PRs unmerged until their dependencies, CI and owner/manual checks are satisfied.
