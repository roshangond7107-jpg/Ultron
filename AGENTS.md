# Repository instructions

At the start of every session, read this file and the relevant project handoff and backlog documents. The owner has assigned ChatGPT in the current conversation as primary developer; this supersedes the old ChatGPT-A / ChatGPT-B lane split. Keep one writer per task branch and use other assistants only as isolated, reviewable helpers. Treat the user's current instructions as authoritative when they update an earlier instruction. Do not remove requirements or invent backlog tasks.

## RULES

- Use one short branch per task, named `agent/<task-id>-name`, and delete it after merge.
- Add behavior tests, not feature-presence checks. Mark a task complete only with evidence that names the file path and a test proving the behavior.
- Merge only after required CI is green and the app loads. Never force-push. If a check fails, do not merge; after two failed fix attempts, ask the user.
- Update `docs/LAST-GOOD.md` before each merge and `docs/HANDOFF.md` after each task. Keep `docs/STATUS.md` and the README accurate to `main`.
- Do not put secrets or keys in source. Do not use paid APIs, subscriptions, or purchases without approval. Keep the app light for the owner's laptop; prefer free and open-source tools.
- **Ollama is a fully local computer-hosted language model, not a cloud provider or Gemini proxy.** Ultron must call the Ollama service running on the owner's own PC (loopback by default, e.g. `http://127.0.0.1:11434`), and model inference/prompt processing must stay on that machine. Never route Ollama conversations through Gemini, another cloud API, or a remote server. Gemini is a separate optional online provider for explicitly online tasks; provider routing must clearly identify local vs cloud and respect user choice/consent. Ollama works offline after the model is installed and downloaded; do not claim it is available unless the local service and selected model are present. Do not silently download models or expose Ollama's local endpoint to the network.
- Preserve existing features and user data, especially Study Hub. Add regression tests before changing study code. Never delete or migrate user data without an export backup first.
- Verify earlier agents' claims by checking files and running tests before building on them.
- Keep sensitive actions (sending messages, calls, deletion, purchases, and external communication) behind a preview and explicit confirmation.
- Do not merge a draft, conflicting, or failing PR. Keep no more than five of your own PRs open. Push after each task.

## PRIORITIES

### Integration before new features

- Integrate one PR at a time. Rebase on `main`, wait for the required test job and Playwright smoke to pass, update `docs/LAST-GOOD.md`, merge, and delete the branch.
- Integration order: docs and CI; tests; the `boot.js` initialization-order fix; Windows agent PRs #7–#17 in number order; then related B-lane PRs in small groups by files changed.
- Rebase B-lane work onto the B-002 module structure. Watch for conflicts in `index.html`, `sw.js`, and `README.md`.
- Batch tiny related tasks only when safe. Keep the work reviewable.
- For PR #131, retain only its emergency-lock UI and `boot.js` init-order fix. The runtime must publish `window.ULTRON` before optional UI panels mount, and one failed panel must not prevent the runtime API from loading. Remove the duplicate session/tool revocation backend already covered by A-011.
- Close PR #133 unless its all-branch CI change is needed. PR #61 and #62 have failing checks; #88 is a duplicate; #77 maps to obsolete B-060. PRs #7–#17 contain unmerged A-070 through A-082 work. A-010 depends on #101.
- Hold PR #23 until the user decides. Recommendation: allow only if decisions store scope, decision, and timestamp and there is a confirmed “clear all” action.
- Do not delete branches until the user approves the inventory table. After approval, delete only MERGED and DUPLICATE branches, in groups of at most 20.

### Backlog after integration

1. Finish A-042, A-044, A-045, A-047, A-091, A-102, and A-103. For A-103, encrypt new contacts only; do not auto-encrypt existing contacts without an export backup; warn about passphrase loss; keep encrypted export working.
2. Finish the partial A tasks, cheapest first: A-008, A-010, A-012, A-015, A-016, A-017, A-019, A-020, A-025, A-031, A-034, A-045, A-050, A-054, A-056, A-057, A-064, A-065, A-068, A-070, A-071, A-073, A-076, A-078, A-079, A-082, A-106 (add Node 22 to CI), and A-108.
3. Connect B UI to real backends: B-004, B-006, B-007, B-008, B-009, B-018, B-019, B-021 (use `src/core` language detection and remove the duplicate UI detector), B-079, B-080, B-081, B-084, B-088, and B-089.
4. Security basics: A-006 per-install API token, A-007 rate limits, A-009 encryption at rest, A-013 npm audit and pinned versions, and A-014 threat model.
5. Build orchestrator core A-032 through A-035, then AI providers A-056 through A-068 (Anthropic, Gemini, xAI, local/Ollama adapters, router, fallback, and spend caps with approval before any paid use).
6. Defer until the user says otherwise: sync A-083 through A-095, Android and Telegram/WhatsApp A-096 through A-105, and auto-update A-081.
7. Continue remaining B tasks for study, files/OCR, knowledge brain, and quality using `docs/BACKLOG.md` and `docs/HANDOFF.md`.

Task wording is in `oracle-platform-audit-118.md` for A tasks and `docs/BACKLOG.md` for B tasks. Keep the backlog updated and versioned.

## ASK-ME LIST

Stop and ask only for paid services or purchases; deleting user data or files; changing authentication or encryption defaults; force-push; a CI failure that remains after two fix attempts; PR #23; approval of the branch-deletion table; or missing GitHub access.

## CHECKPOINT RULE

Push after every task. If nearing a usage limit, push all work, then put `RESUME HERE` at the top of `docs/HANDOFF.md` with the current task, branch, completed work, next action, and anything unpushed. Then stop.

## REPORTING

- Keep ordinary session reports to at most five lines: complete/partial/pending counts for the 118 A tasks and B tasks, open PR count, next three tasks, and decisions needed.
- For Steps 0–4 of the consolidation brief, follow the report sizes requested there. Step 3 browser results must be six lines, one for each check.
- Report evidence and limits plainly. Do not count unmerged work as complete.
