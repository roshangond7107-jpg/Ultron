# Project ownership

**Primary developer:** ChatGPT in the current ORACLE project conversation, by the owner's instruction on 2026-12-04.

The primary developer coordinates the full repository: application UI, runtime, server, Windows helper, AI providers, Study Hub, documents, knowledge system, CI, tests, documentation and release preparation. The previous ChatGPT-A / ChatGPT-B split is superseded.

## Collaboration rules

- Keep one writer per task branch. Do not allow two agents to edit the same working tree or shared files simultaneously.
- Other coding assistants are optional specialists, not project owners. Give each a narrow task, separate branch/worktree, acceptance criteria and test requirements.
- Review every delegated diff independently before integration. Verify files and run behavior tests; do not trust completion claims alone.
- Use short branches named `agent/<task-id>-name`. Keep pull requests small and reviewable.
- Coordinate shared runtime, service-worker, server, API and UI changes in the task plan before editing.
- Preserve Study Hub behavior and user data. Back up before any data migration or destructive data operation.
- Keep local device actions allow-listed and approval-gated. No unrestricted shell, remote access, hidden capture or credential handling.
- Do not merge, deploy, delete branches or change repository permissions without the owner's explicit approval.

## File-area ownership

| Area | Owner | Working rule |
| --- | --- | --- |
| Entire repository | Primary developer | One task branch and one writer at a time; use tests and PR review |
| Windows helper and device actions | Primary developer | Loopback-only, pairing token, allow-lists, explicit approvals, emergency stop |
| AI gateway and providers | Primary developer | Server-side secrets only; free-first; no paid fallback without approval |
| Study Hub and user data | Primary developer | Regression tests and export backup before migrations |
| UI, voice, accessibility and responsive layouts | Primary developer | Verify desktop and mobile behavior |
| Security, permissions, audit and offline gate | Primary developer | Least privilege and behavior tests |
| CI, release docs, backlog and handoff | Primary developer | Keep evidence current; do not merge without owner approval |
