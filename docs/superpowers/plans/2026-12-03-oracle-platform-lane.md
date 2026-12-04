# ORACLE ChatGPT-A platform lane plan

## Goal and boundaries

Complete the shared Phase 0 tasks, then the 13 unblock-B tasks, then continue the platform list in order through at least task A-034 (50 total task IDs including the eight S tasks). Do not edit ChatGPT-B-owned UI, Study Hub, file/document intelligence, knowledge-brain, communication UI, README, STATUS or BACKLOG files. Request B-owned changes in `docs/HANDOFF.md`. Do not add paid services or dependencies without approval. Preserve existing features and data.

## Work groups and checkpoints

1. **Shared Phase 0 — S-01, S-02, S-03, S-04, S-05, S-09, S-10, S-11.** Establish the verified main baseline; confirm the v0.8 merge; triage open PRs; document ownership, handoffs and API shapes; inventory current server/Windows code; verify root ignores and require CI for main. Record the prior main commit before every merge. Do not merge a PR until its checks pass, it is conflict-free, and the app opens without errors.
2. **Unblock-B interfaces — A-005, A-011, A-018, A-023, A-027, A-042, A-044, A-045, A-047, A-077, A-091, A-102, A-103.** Implement backend contracts first. Keep audit reads local-only; emergency lock must deny tools and revoke sessions; dry-run must have no side effects; language helpers must not own UI; task controls and progress must be bounded and cancellable; scheduled and communication work must remain approval-gated; clipboard access must never log or retain content; contacts must be encrypted and consent-tagged. Open B handoff rows for UI or product decisions.
3. **Security — A-001–A-004, A-006–A-010, A-012–A-015.** Add secret scanning without printing secret values; scan history and report only redacted identifiers; append-only bounded audit records; token authentication, request limits, CORS/CSP/headers, scrypt-based at-rest encryption, encrypted backup, tool permission manifests, CI audit/pinning, threat model and route validation.
4. **Tools and command engine — A-016–A-030.** Define and test tool manifests/registry, confirmation tokens, intent-to-tool pipeline, rule fallback, language utilities, redacted replay history, reversible-action undo, error taxonomy and a manifest-only plugin loader with approval gating. Do not execute arbitrary plugin code at install time.
5. **Orchestration — A-031–A-034.** Define bounded task and step schemas, a local atomic persistent queue, a deterministic plan builder and a loop that selects only registered agents, executes only approved steps, verifies outcomes and reports them.

## Verification and review

- For behavior changes, add a `node:test` case first and confirm it fails for the expected reason. Implement the smallest change that passes, then run focused and full tests.
- Keep tests offline by injecting provider, filesystem and process dependencies. Network-facing tests use loopback only; provider calls are mocked.
- Run `git diff --check`, current Node test suite and the app-load smoke check for each merge candidate. Stop merges on any failed check or conflict.
- Append one task row to `docs/HANDOFF.md` after each task. Use short feature branches in the `a/A-006-api-token` style; never force-push.
- Before the first merge, verify GitHub main protection requires passing CI. Record the then-current verified main commit in `docs/LAST-GOOD.md` before every merge.

## Review focus

- Token files, key derivation and encrypted backup metadata must not leak secrets or trust unchecked paths.
- Audit entries must exclude raw command arguments, clipboard text, tokens, contacts and provider payloads.
- CORS and localhost restrictions must be enforced server-side even if UI checks are bypassed.
- Cancellation, approval expiry, task persistence and scheduler shutdown must have behavior tests.
- No A-lane change may directly edit B-owned UI or file/document-intelligence files.
