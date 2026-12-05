# ORACLE branch cleanup inventory

**Snapshot:** 2026-12-04. This is an approval inventory, not a deletion record.

## Summary

| Category | Count | Action |
| --- | ---: | --- |
| Branch refs in repository | 152 | Inventory reviewed |
| Open pull requests | 95 | Preserve all branches until each PR is integrated or explicitly closed |
| Merged pull requests | 38 | Candidate for branch deletion after owner approval; merged commits remain reachable from main |
| Closed without merge | 11 | Preserve pending diff review; do not delete automatically |
| Branches without an associated PR (excluding main) | 7 | Preserve pending last-commit and dependency review |

## Candidate branches: merged PRs

These PRs are merged. Deleting the listed branch refs does not delete commits already reachable from main. Delete only after the owner approves this inventory.

| PR | Branch | Merged work |
| ---: | --- | --- |
| #141 | `codex/b-018-emergency-lock-ui` | feat(ui): add confirmed emergency lock controls |
| #140 | `codex/agents-rules` | docs: add repository rules and priorities |
| #139 | `codex/b002-browser-smoke` | test(e2e): verify B-002 runtime and offline behavior |
| #138 | `codex/a042-044-045-freeze` | feat(tasks): recover task controls and progress events |
| #137 | `a/A-027-077-errors-clipboard` | feat(actions): add safe errors and approval-gated clipboard |
| #136 | `a/A-023-language-detection` | feat(language): add standalone language detection |
| #135 | `a/A-004-audit-hooks` | feat(audit): wire tool and approval events |
| #130 | `a/A-003-audit-log` | feat(audit): add append-only JSONL server logger |
| #126 | `a/A-001-secret-scanning` | ci: add Gitleaks checks and history scan |
| #122 | `b/B-100-service-worker-cache-automation` | build(sw): automate cache-version generation and CI checks |
| #121 | `b/B-099-low-end-performance-budget` | build: define performance budget and automate cache versioning |
| #120 | `b/B-098-behavior-test-replacements` | test(quality): replace feature-presence checks with behavior tests |
| #118 | `b/B-097-playwright-smoke-tests` | test(e2e): add Playwright Chromium smoke coverage |
| #117 | `a/S-01-last-good-refresh` | docs: refresh verified last-good commit for S-01 |
| #116 | `b/B-096-beginner-testing-guide` | docs(testing): add beginner browser verification guide |
| #115 | `b/B-095-readme-current-main` | docs(readme): rewrite project overview for current main |
| #104 | `b/B-094-backlog-maintenance` | docs(backlog): record completed B-071 through B-078 and blockers |
| #28 | `b/S-STATUS-post-merge` | docs: record S-task integration and current B-lane progress |
| #27 | `a/A-018-dry-run` | feat(agents): add dry-run plan execution |
| #25 | `b/S-06-12-docs-refresh` | docs: refresh ORACLE status, backlog and archived phase reports |
| #24 | `a/A-011-emergency-lock` | feat(security): add emergency lock |
| #22 | `a/A-005-audit-api` | feat(server): add localhost-only audit endpoint |
| #21 | `a/S-shared-phase0` | docs(platform): record shared phase zero state |
| #20 | `b/B-002-esm-split` | refactor: split inline application into ES modules |
| #17 | `agent/chatgpt2/security-core` | Add ORACLE security core and offline network gate |
| #16 | `agent/chatgpt1/group-j` | Complete Windows helper docs, CI and integration review (Group J) |
| #15 | `agent/chatgpt1/group-i` | Add startup safety and reliability controls (Group I) |
| #14 | `agent/chatgpt1/group-h` | Add deny-by-default action approval flow (Group H) |
| #13 | `agent/chatgpt1/group-g` | Add tamper-evident local audit logging (Group G) |
| #12 | `agent/chatgpt1/group-f` | Add privacy-guarded clipboard actions (Group F) |
| #11 | `agent/chatgpt1/group-e` | Add approval-gated screenshot action (Group E) |
| #10 | `agent/chatgpt1/group-d` | Add allow-listed Windows desktop actions (Group D) |
| #9 | `agent/chatgpt1/group-c` | Add Windows helper allow-lists and path safety (Group C) |
| #8 | `agent/chatgpt1/group-b` | Add pairing and authentication to Windows helper (Group B) |
| #7 | `agent/chatgpt1/group-a` | Add Windows helper foundation (Group A) |
| #6 | `feature/complete-33-task-build` | ORACLE v0.8.0 — 33-task integrated build |
| #3 | `feature/premium-offline-student-dashboard` | Build premium offline ORACLE / ULTRON student dashboard |
| #1 | `phase-4-9/mega-build` | Merge ORACLE / ULTRON development into main |

## Preserve: closed without merge

These branches are not approved for deletion. A closed PR does not prove its work is obsolete; compare with the replacement PR or backlog before any cleanup.

| PR | Branch | Closed work |
| ---: | --- | --- |
| #131 | `b/B-018-emergency-lock-ui` | feat(runtime): expose emergency lock and resilient runtime controls |
| #124 | `b/B-101-lighthouse-pwa-handoff` | docs(handoff): request cross-lane contracts and Lighthouse review |
| #123 | `b/B-102-changelog-automation` | build(changelog): record merged tasks automatically |
| #119 | `b/B-095-readme-rewrite` | docs(readme): rewrite guide to reflect current main branch |
| #113 | `b/B-090-local-draft-history` | feat(ui): add local draft history |
| #110 | `b/B-087-browser-search-provider` | feat(ui): add provider-selectable browser search command |
| #85 | `b/B-063-folder-approval-revoke` | feat(folders): add explicit approval and saved-access revocation |
| #60 | `chore/ci-all-branches` | ci: run automated checks for all branches and pull requests |
| #5 | `feature/automatic-reply-language` | Add automatic English, Hindi and Hinglish replies |
| #4 | `fix/responsive-390px-laptop` | Fix responsive layout at 390px and laptop widths |
| #2 | `feature/hindi-hinglish-replies` | Add Hindi and Hinglish reply language support |

## Preserve: open PR branches

There are 95 open PRs. Preserve every open head branch, including draft and stacked PRs, until its dependency chain is reviewed.

## Preserve: branches without a PR

These refs were not linked to any open or closed PR in the inspected first-page PR inventories. They need separate commit/dependency inspection; none is approved for deletion.

- `b/B-041-focus-logs-streaks`
- `b/B-062-approved-folder-search`
- `b/B-079-081-routine-ui-mock`
- `b/B-092-call-sms-handoff-confirmation`
- `b/B-098-behavior-tests`
- `fix/phase1-hardening`
- `phase-1/oracle-ultron-modes`

## Approval boundary

- No remote branches have been deleted by this inventory.
- The only cleanup currently proposed in PR #143 is removal of six root-level report duplicates whose archived copies remain byte-identical in `docs/archive/`.
- To proceed with branch cleanup, the owner must approve deletion of the merged-PR branch list above. Closed-unmerged and no-PR branches require a separate review and will not be deleted under this approval.


## Current snapshot — 2026-12-05

- Branch refs: **154** (both pages of the repository branch listing).
- Open pull requests: **85**.
- This is a fresh count only; it does not reclassify each ref as merged, closed-unmerged, or orphaned. The older 2026-12-04 classification above is historical and should not be treated as current.
- No branch refs were deleted. The connected GitHub toolset in this workflow does not expose a safe branch-delete action. Preserve all refs until a fresh per-branch commit and dependency comparison is completed.
- Known active blockers: #78 is stacked on an unmerged document-reader chain; #145 is held for launcher conflict/dependency review; #175 is a task-journal foundation without runtime integration.
